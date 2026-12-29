const {google}=require("googleapis");
const {
  invalidateConfiguration,gauth,verifyUser,loadForms,loadUsers,loadFormPermissions,userCapabilities,permissionFor,isBaseAdmin,
  sanitizeForm,httpError,splitEmails,splitDomains,clampInt,clampNum,SHEET_ID
}=require("./_core");

function cleanContent(input){
  if(!input||typeof input!=="object"||Array.isArray(input))throw httpError("INVALID_CONTENT",400);
  const out={sections:{},fields:{}};
  for(const [group,keys] of [["sections",["title","description"]],["fields",["label","help"]]]){
    const entries=input[group]||{};
    if(typeof entries!=="object"||Array.isArray(entries)||Object.keys(entries).length>250)throw httpError("INVALID_CONTENT",400);
    for(const [id,entry] of Object.entries(entries)){
      if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||["__proto__","constructor","prototype"].includes(id)||!entry||typeof entry!=="object"||Array.isArray(entry))throw httpError("INVALID_CONTENT",400);
      const clean={};
      for(const key of keys){if(!Object.hasOwn(entry,key))continue;const v=entry[key];if(typeof v!=="string"||v.length>2000||(["title","label"].includes(key)&&!v.trim()))throw httpError("INVALID_CONTENT",400);clean[key]=v.trim();}
      if(group==="fields"&&Object.hasOwn(entry,"options")){
        if(!Array.isArray(entry.options)||entry.options.length>150)throw httpError("INVALID_OPTIONS",400);
        const seen=new Set();
        clean.options=entry.options.map(o=>{
          if(!o||typeof o.value!=="string"||typeof o.label!=="string"||!o.label.trim()||o.label.length>300||o.value.length>500||seen.has(o.value))throw httpError("INVALID_OPTIONS",400);
          seen.add(o.value);return {value:o.value,label:o.label.trim()};
        });
      }
      if(Object.keys(clean).length)out[group][id]=clean;
    }
  }
  if(JSON.stringify(out).length>40000)throw httpError("CONTENT_TOO_LARGE",400);
  return out;
}
const toBool=(value,fallback=false)=>{
  if(typeof value==="boolean")return value;
  if(value===undefined||value===null||value==="")return fallback;
  return String(value).toUpperCase()==="TRUE"||String(value)==="1";
};
const validEmail=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value||"").trim());

async function listAdminUsers(auth,forms){
  const [users,permissions]=await Promise.all([loadUsers(auth),loadFormPermissions(auth)]);
  const map=new Map(users.filter(u=>u.status==="ACTIVO"&&["ADMIN","COLABORADOR"].includes(u.role)).map(u=>[u.email,u]));
  for(const email of ["eduardo@fibrazo.com","fernandoemacchi@gmail.com"]){
    if(!map.has(email))map.set(email,{email,role:"ADMIN",status:"ACTIVO",notes:"Administrador base",canCreateForms:true,canManageUsers:true});
  }
  return [...map.values()].map(u=>({
    email:u.email,
    base:isBaseAdmin(u.email),
    notes:u.notes||"",
    canCreateForms:isBaseAdmin(u.email)||!!u.canCreateForms,
    canManageUsers:isBaseAdmin(u.email)||!!u.canManageUsers,
    permissions:(forms||[]).map(form=>({
      formId:form.id,
      ...permissionFor(permissions,u.email,form.id,isBaseAdmin(u.email))
    }))
  })).sort((a,b)=>Number(b.base)-Number(a.base)||a.email.localeCompare(b.email));
}

async function mutateAdmin(auth,actor,body){
  const action=String(body.adminAction||"").toLowerCase();
  const email=String(body.email||"").trim().toLowerCase();
  if(!["add","remove"].includes(action))throw httpError("INVALID_ADMIN_ACTION",400);
  if(!validEmail(email))throw httpError("INVALID_EMAIL",400);
  if(action==="remove"&&isBaseAdmin(email))throw httpError("BASE_ADMIN_PROTECTED",400);
  if(action==="remove"&&email===String(actor||"").toLowerCase())throw httpError("CANNOT_REMOVE_SELF",400);

  const sheets=google.sheets({version:"v4",auth});
  const users=await loadUsers(auth);
  const existing=users.find(u=>u.email===email);
  const now=new Date().toISOString();

  if(action==="add"){
    const note="Administrador agregado por "+actor;
    if(existing){
      await sheets.spreadsheets.values.update({
        spreadsheetId:SHEET_ID,range:`USUARIOS!A${existing.row}:H${existing.row}`,
        valueInputOption:"RAW",requestBody:{values:[[
          email,"ADMIN","ACTIVO",note,!!existing.canCreateForms,!!existing.canManageUsers,actor,now
        ]]}
      });
    }else{
      await sheets.spreadsheets.values.append({
        spreadsheetId:SHEET_ID,range:"USUARIOS!A:H",valueInputOption:"RAW",insertDataOption:"INSERT_ROWS",
        requestBody:{values:[[email,"ADMIN","ACTIVO",note,false,false,actor,now]]}
      });
    }
  }else if(existing){
    await sheets.spreadsheets.values.update({
      spreadsheetId:SHEET_ID,range:`USUARIOS!C${existing.row}:H${existing.row}`,
      valueInputOption:"RAW",requestBody:{values:[[
        "INACTIVO","Administrador desactivado por "+actor,false,false,actor,now
      ]]}
    });
  }
}

async function setUserSettings(auth,actor,body){
  const email=String(body.email||"").trim().toLowerCase();
  if(!validEmail(email))throw httpError("INVALID_EMAIL",400);
  if(isBaseAdmin(email))return;
  const users=await loadUsers(auth);
  const existing=users.find(u=>u.email===email);
  if(!existing)throw httpError("ADMIN_NOT_FOUND",404);
  const sheets=google.sheets({version:"v4",auth});
  await sheets.spreadsheets.values.update({
    spreadsheetId:SHEET_ID,range:`USUARIOS!E${existing.row}:H${existing.row}`,
    valueInputOption:"RAW",requestBody:{values:[[
      toBool(body.canCreateForms,false),toBool(body.canManageUsers,false),actor,new Date().toISOString()
    ]]}
  });
}

async function setFormPermission(auth,actor,body){
  const email=String(body.email||"").trim().toLowerCase();
  const formId=String(body.formId||"").trim().toUpperCase();
  if(!validEmail(email))throw httpError("INVALID_EMAIL",400);
  const forms=await loadForms(auth);
  if(!forms.some(f=>f.id===formId))throw httpError("FORM_NOT_FOUND",404);
  if(isBaseAdmin(email))return;
  const users=await loadUsers(auth);
  if(!users.some(u=>u.email===email&&u.status==="ACTIVO"))throw httpError("ADMIN_NOT_FOUND",404);

  let canView=toBool(body.canView,false);
  const canEditForm=toBool(body.canEditForm,false);
  const canManagePermissions=toBool(body.canManagePermissions,false);
  let canViewDatabase=toBool(body.canViewDatabase,false);
  if(canEditForm||canManagePermissions||canViewDatabase)canView=true;
  if(canManagePermissions)canViewDatabase=true;

  const permissions=await loadFormPermissions(auth);
  const existing=permissions.find(p=>p.email===email&&p.formId===formId);
  const row=[email,formId,canView,canEditForm,canManagePermissions,canViewDatabase,actor,new Date().toISOString()];
  const sheets=google.sheets({version:"v4",auth});
  if(existing){
    await sheets.spreadsheets.values.update({
      spreadsheetId:SHEET_ID,range:`PERMISOS_FORMULARIO!A${existing.row}:H${existing.row}`,
      valueInputOption:"RAW",requestBody:{values:[row]}
    });
  }else{
    await sheets.spreadsheets.values.append({
      spreadsheetId:SHEET_ID,range:"PERMISOS_FORMULARIO!A:H",valueInputOption:"RAW",insertDataOption:"INSERT_ROWS",
      requestBody:{values:[row]}
    });
  }
}

module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  try{
    const auth=gauth();
    const user=await verifyUser(req);
    const caps=await userCapabilities(auth,user.email);
    if(!caps.adminActive)throw httpError("ADMIN_REQUIRED",403);

    if(req.method==="GET"){
      const forms=await loadForms(auth);
      const visible=forms.filter(form=>{
        const p=permissionFor(caps.permissions,user.email,form.id,caps.base);
        return caps.base||p.canView||p.canEditForm||p.canManagePermissions||p.canViewDatabase;
      }).map(form=>{
        const p=permissionFor(caps.permissions,user.email,form.id,caps.base);
        return {...sanitizeForm(form),...p,databaseUrl:p.canViewDatabase||p.canManagePermissions?(form.databaseUrl||""):""};
      });
      const admins=caps.canManageUsers?await listAdminUsers(auth,forms):[];
      return res.status(200).json({
        admin:true,baseAdmin:caps.base,canCreateForms:caps.canCreateForms,canManageUsers:caps.canManageUsers,
        admins,forms:visible
      });
    }
    if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});

    const body=req.body||{};
    // Private sandbox, never registered as an operational form or submission target.
    if(body.labAction){
      if(!caps.base)throw httpError("FORM_EDIT_REQUIRED",403);
      const sheets=google.sheets({version:"v4",auth});
      const slot=body.labSlot||"general";
      if(!["general","social"].includes(slot))throw httpError("INVALID_LAB_SLOT",400);
      const tab=slot==="social"?"LAB_IMPACTO_SOCIAL_PRUEBA":"LAB_FORMULARIO_PRUEBA";
      const range=tab+"!A2:E";
      const readLab=async()=>{
        const r=await sheets.spreadsheets.values.get({spreadsheetId:SHEET_ID,range});
        const rows=(r.data.values||[]).filter(row=>row[0]&&row[1]);
        if(!rows.length)return null;
        const row=rows[rows.length-1];
        return {revision:Number(row[0]),name:row[1],...(()=>{const data=JSON.parse(row[2]);return Array.isArray(data)?{sections:[{id:"s1",title:"Sección 1",next:""}],questions:data.map(q=>({...q,sectionId:"s1",routes:[]}))}:data;})(),updatedBy:row[3],updatedAt:row[4]};
      };
      if(body.labAction==="read"){
        return res.status(200).json({ok:true,lab:await readLab()});
      }
      if(body.labAction!=="save")throw httpError("INVALID_LAB_ACTION",400);
      const raw=body.lab;
      if(!raw||!Array.isArray(raw.questions)||raw.questions.length>120)throw httpError("INVALID_LAB",400);
      // Optional formatting ranges are plain metadata; no HTML is accepted.
      const cleanFormat=(text,runs)=>{
        if(runs===undefined||runs===null)return [];
        if(!Array.isArray(runs)||runs.length>text.length)throw httpError("INVALID_LAB_FORMAT",400);
        const left=text.length-text.trimStart().length,right=text.trimEnd().length,out=[];let last=0;
        for(const run of runs){
          if(!Array.isArray(run)||run.length!==3||!run.every(Number.isInteger)||run[0]<last||run[0]>=run[1]||run[1]>text.length||run[2]<1||run[2]>7)throw httpError("INVALID_LAB_FORMAT",400);
          last=run[1];const a=Math.max(left,run[0])-left,b=Math.min(right,run[1])-left;
          if(a<b)out.push([a,b,run[2]]);
        }return out;
      };
      const rawName=typeof raw.name==="string"?raw.name:"Formulario prueba";
      const name=rawName.trim(),nameFormat=cleanFormat(rawName,raw.nameFormat);
      if(!name||name.length>160)throw httpError("INVALID_LAB_NAME",400);
      const sections=raw.sections||[{id:"s1",title:"Sección 1",next:""}];
      if(!Array.isArray(sections)||!sections.length||sections.length>20)throw httpError("INVALID_LAB_SECTIONS",400);
      const sectionIds=new Set();
      const cleanSections=sections.map(s=>{if(!s||typeof s.id!=="string"||!/^[a-zA-Z0-9_-]{1,80}$/.test(s.id)||s.id==="end"||sectionIds.has(s.id)||typeof s.title!=="string"||!s.title.trim()||s.title.length>160)throw httpError("INVALID_LAB_SECTION",400);sectionIds.add(s.id);const titleFormat=cleanFormat(s.title,s.titleFormat);return {id:s.id,title:s.title.trim(),next:s.next||"",...(titleFormat.length?{titleFormat}:{})};});
      for(const [i,s] of cleanSections.entries())if(s.next&&s.next!=="end"&&cleanSections.findIndex(x=>x.id===s.next)<=i)throw httpError("INVALID_LAB_ROUTE",400);
      const ids=new Set();
      const questions=raw.questions.map(q=>{
        if(!q||typeof q.id!=="string"||!/^[a-zA-Z0-9_-]{1,80}$/.test(q.id)||ids.has(q.id)||typeof q.label!=="string"||!q.label.trim()||q.label.length>300||!["text","textarea","letters","email","number","radio","checkbox","select","image","phone"].includes(q.type))throw httpError("INVALID_LAB_QUESTION",400);
        ids.add(q.id);
        const options=Array.isArray(q.options)?q.options:[];
        if(options.length>30||options.some(o=>typeof o!=="string"||!o.trim()||o.length>160))throw httpError("INVALID_LAB_OPTIONS",400);
        const sectionId=q.sectionId||cleanSections[0].id;
        if(!sectionIds.has(sectionId))throw httpError("INVALID_LAB_SECTION",400);
        const sourceIndex=cleanSections.findIndex(s=>s.id===sectionId);
        const cleanOptions=options.map(o=>o.trim());
        if(new Set(cleanOptions).size!==cleanOptions.length)throw httpError("INVALID_LAB_OPTIONS",400);
        // Unfinished choices are permitted in private drafts.
        const routes=[];
        if(["radio","checkbox","select"].includes(q.type)){
          if(q.routes!==undefined&&!Array.isArray(q.routes))throw httpError("INVALID_LAB_ROUTE",400);
          const seen=new Set();
          for(const route of q.routes||[]){
            const option=typeof route?.option==="string"?route.option.trim():"";
            if(!route||!cleanOptions.includes(option)||seen.has(option))throw httpError("INVALID_LAB_ROUTE",400);
            if(route.target!=="end"&&cleanSections.findIndex(s=>s.id===route.target)<=sourceIndex)throw httpError("INVALID_LAB_ROUTE",400);
            seen.add(option);routes.push({option,target:route.target});
          }
        }
        const phone=q.type==="phone"?{country:q.phone?.country==="AR"?"AR":"CO",showPrefix:q.phone?.showPrefix===true}:undefined;
        let numeric;
        if(q.type==="number"){
          const n=q.numeric||{rule:"any",whole:false};
          if(!["any","between","gt","gte","lt","lte"].includes(n.rule)||n.rule!=="any"&&(typeof n.a!=="number"||!Number.isFinite(n.a))||n.rule==="between"&&(typeof n.b!=="number"||!Number.isFinite(n.b)||n.a>n.b))throw httpError("INVALID_LAB_NUMBER_RULE",400);
          numeric={rule:n.rule,whole:n.whole===true,...(n.rule!=="any"?{a:n.a}:{}),...(n.rule==="between"?{b:n.b}:{})};
        }
        const labelFormat=cleanFormat(q.label,q.labelFormat);
        if(q.optionFormats!=null&&(!Array.isArray(q.optionFormats)||q.optionFormats.length>options.length))throw httpError("INVALID_LAB_FORMAT",400);
        const optionFormats=options.map((o,i)=>cleanFormat(o,q.optionFormats?.[i]));
        return {id:q.id,label:q.label.trim(),type:q.type,required:!!q.required,options:cleanOptions,sectionId,routes,...(phone?{phone}:{}),...(numeric?{numeric}:{}),...(labelFormat.length?{labelFormat}:{}),...(optionFormats.some(r=>r.length)?{optionFormats}:{})};
      });
      const previous=await readLab(),revision=previous?.revision||0;
      if(Number(body.expectedRevision)!==revision)throw httpError("LAB_VERSION_CONFLICT",409);
      const lab={name,...(nameFormat.length?{nameFormat}:{}),sections:cleanSections,questions,revision:revision+1,updatedBy:user.email,updatedAt:new Date().toISOString()};
      const serialized=JSON.stringify({...(nameFormat.length?{nameFormat}:{}),sections:cleanSections,questions});
      if(serialized.length>40000)throw httpError("LAB_CONTENT_TOO_LARGE",400);
      await sheets.spreadsheets.values.append({spreadsheetId:SHEET_ID,range:tab+"!A:E",valueInputOption:"RAW",insertDataOption:"INSERT_ROWS",requestBody:{values:[[lab.revision,lab.name,serialized,lab.updatedBy,lab.updatedAt]]}});
      return res.status(200).json({ok:true,lab});
    }

    if(body.adminAction){
      if(!caps.canManageUsers)throw httpError("USER_ADMIN_REQUIRED",403);
      await mutateAdmin(auth,user.email,body);
      invalidateConfiguration();
      const forms=await loadForms(auth);
      return res.status(200).json({ok:true,admins:await listAdminUsers(auth,forms)});
    }
    if(body.userSettingsAction){
      if(!caps.canManageUsers)throw httpError("USER_ADMIN_REQUIRED",403);
      await setUserSettings(auth,user.email,body);
      invalidateConfiguration();
      const forms=await loadForms(auth);
      return res.status(200).json({ok:true,admins:await listAdminUsers(auth,forms)});
    }
    if(body.permissionAction){
      if(!caps.canManageUsers)throw httpError("USER_ADMIN_REQUIRED",403);
      await setFormPermission(auth,user.email,body);
      invalidateConfiguration();
      const forms=await loadForms(auth);
      return res.status(200).json({ok:true,admins:await listAdminUsers(auth,forms)});
    }

    const formId=String(body.formId||"").toUpperCase();
    const forms=await loadForms(auth);
    const form=forms.find(item=>item.id===formId);
    if(!form)throw httpError("FORM_NOT_FOUND",404);
    const permission=permissionFor(caps.permissions,user.email,formId,caps.base);
    const mayEdit=caps.base||permission.canEditForm;
    const mayManage=caps.base||permission.canManagePermissions;
    if(!mayEdit&&!mayManage)throw httpError("FORM_ADMIN_REQUIRED",403);

    if(body.contentAction==="publish"){
      if(!mayEdit)throw httpError("FORM_EDIT_REQUIRED",403);
      if(typeof body.name!=="string"||typeof body.description!=="string")throw httpError("INVALID_FORM_CONTENT",400);
      const name=body.name.trim(),description=body.description.trim();
      const content=Object.hasOwn(body,"content")?cleanContent(body.content):form.content||{};
      if(!name||name.length>160||description.length>2000)throw httpError("INVALID_FORM_CONTENT",400);
      const sheets=google.sheets({version:"v4",auth});
      await sheets.spreadsheets.values.batchUpdate({spreadsheetId:SHEET_ID,requestBody:{valueInputOption:"RAW",data:[
        {range:`FORMULARIOS!B${form.row}:C${form.row}`,values:[[name,description]]},
        {range:`FORMULARIOS!AC${form.row}`,values:[[JSON.stringify(content)]]},
        {range:`FORMULARIOS!O${form.row}:P${form.row}`,values:[[user.email,new Date().toISOString()]]}
      ]}});
      invalidateConfiguration();
      return res.status(200).json({ok:true,name,description,content});
    }
    const data=[];
    const now=new Date().toISOString();

    if(mayEdit){
      const requestedStatus=String(body.status??form.status??"Activo").trim().toUpperCase();
      if(!["ACTIVO","INACTIVO"].includes(requestedStatus))throw httpError("INVALID_FORM_STATUS",400);
      const status=requestedStatus==="ACTIVO"?"Activo":"Inactivo";
      const introMessage=String(body.introMessage??form.introMessage??"").trim().slice(0,2000);
      const completionMessage=String(body.completionMessage??form.completionMessage??"").trim().slice(0,2000);
      const collectEmail=toBool(body.collectEmail,form.collectEmail);
      const shuffleQuestions=toBool(body.shuffleQuestions,form.shuffleQuestions);
      const showProgress=toBool(body.showProgress,form.showProgress);
      const allowMultipleResponses=toBool(body.allowMultipleResponses,form.allowMultipleResponses);
      const rateLimit=clampInt(body.rateLimit,1,100,form.rateLimit||5);
      const photoCap=form.id==="IMPACTO_SOCIAL"?6:form.id==="INTELIGENCIA_OPERADOR"?5:3;
      const maxPhotos=clampInt(body.maxPhotos,0,photoCap,Number.isFinite(form.maxPhotos)?form.maxPhotos:photoCap);
      const maxPhotoMb=clampNum(body.maxPhotoMb,0.25,2,form.maxPhotoMb||1.5);
      data.push(
        {range:`FORMULARIOS!D${form.row}`,values:[[status]]},
        {range:`FORMULARIOS!L${form.row}:P${form.row}`,values:[[rateLimit,maxPhotos,maxPhotoMb,user.email,now]]},
        {range:`FORMULARIOS!T${form.row}:Y${form.row}`,values:[[
          introMessage,completionMessage,collectEmail,shuffleQuestions,showProgress,allowMultipleResponses
        ]]}
      );
    }

    if(mayManage){
      const publicEnabled=toBool(body.publicEnabled,form.publicEnabled);
      const allowedEmails=splitEmails(body.allowedEmails||"");
      const domains=splitDomains(body.domains||"");
      const emailsEnabled=allowedEmails.length>0;
      const domainsEnabled=domains.length>0;
      if(allowedEmails.length>100)throw httpError("TOO_MANY_EMAILS",400);
      if(domains.length>20)throw httpError("TOO_MANY_DOMAINS",400);
      if(domains.some(d=>!/^@[a-z0-9.-]+\.[a-z]{2,}$/i.test(d)))throw httpError("INVALID_DOMAIN",400);
      const legacyAccess=publicEnabled?"PUBLICO":domainsEnabled?"DOMINIO":emailsEnabled?"CORREOS":"PRIVADO";
      data.push(
        {range:`FORMULARIOS!I${form.row}:K${form.row}`,values:[[legacyAccess,allowedEmails.join(", "),domains.join(", ")]]},
        {range:`FORMULARIOS!O${form.row}:P${form.row}`,values:[[user.email,now]]},
        {range:`FORMULARIOS!Q${form.row}:S${form.row}`,values:[[publicEnabled,domainsEnabled,emailsEnabled]]}
      );
    }

    const sheets=google.sheets({version:"v4",auth});
    if(data.length)await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId:SHEET_ID,requestBody:{valueInputOption:"RAW",data}
    });

    invalidateConfiguration();
    const updated=(await loadForms(auth)).find(item=>item.id===formId);
    const updatedCaps=permissionFor((await loadFormPermissions(auth)),user.email,formId,caps.base);
    return res.status(200).json({ok:true,form:{...sanitizeForm(updated),...updatedCaps,databaseUrl:updatedCaps.canViewDatabase||updatedCaps.canManagePermissions?(updated.databaseUrl||""):""}});
  }catch(error){
    const status=error.status||500;
    return res.status(status).json({error:status===500?"No se pudo actualizar la configuración.":error.message});
  }
};