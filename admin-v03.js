(() => {
  const $=id=>document.getElementById(id);
  const nav=$("adminNavButton"),view=$("adminView"),host=$("adminForms"),globalHost=$("adminGlobal"),status=$("adminStatus");
  let items=[],admins=[],openId=null,adminMeta={baseAdmin:false,canCreateForms:false,canManageUsers:false};
  let loadInFlight=false,loadOwner="",retryNeeded=true,lastAttempt=0;
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  const current=()=>window.firebase?.auth?.().currentUser||null;
  async function tok(){const u=current();if(!u)throw new Error("AUTH_REQUIRED");return u.getIdToken();}
  function msg(t,type=""){status.textContent=t;status.className="save-status"+(type?" "+type:"");}
  function normalizeDomain(v){let d=String(v||"").trim().toLowerCase();if(!d)return"";return d.startsWith("@")?d:"@"+d;}
  function validEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v||"").trim());}

  function forceForms(){
    const wasOpen=!view.hidden;
    nav.hidden=true;view.hidden=true;host.innerHTML="";if(globalHost)globalHost.innerHTML="";
    items=[];admins=[];openId=null;adminMeta={baseAdmin:false,canCreateForms:false,canManageUsers:false};
    if(wasOpen&&window.FIBRAZO_SET_VIEW)window.FIBRAZO_SET_VIEW("forms");
  }

  async function load(){
    const user=current();if(!user||loadInFlight)return;
    if(!navigator.onLine){restoreAdminNavigation();return;}
    const owner=user.uid||user.email;
    loadInFlight=true;loadOwner=owner;lastAttempt=Date.now();
    let timer;
    try{
      const controller=new AbortController();
      const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error("ADMIN_TIMEOUT"));},12000);});
      const {r,j}=await Promise.race([(async()=>{
        const token=await user.getIdToken();
        if(controller.signal.aborted)throw new Error("ADMIN_TIMEOUT");
        const r=await fetch("/api/admin",{headers:{Authorization:"Bearer "+token},cache:"no-store",signal:controller.signal});
        const j=await r.json();return {r,j};
      })(),deadline]);
      if((current()?.uid||current()?.email)!==owner)return;
      if(r.status===403){retryNeeded=false;forceForms();return;}
      if(!r.ok)throw new Error(j.error||"No se pudo cargar administración.");
      retryNeeded=false;
      nav.hidden=false;items=j.forms||[];admins=j.admins||[];adminMeta={baseAdmin:!!j.baseAdmin,canCreateForms:!!j.canCreateForms,canManageUsers:!!j.canManageUsers};renderGlobal();renderForms();
    }catch(_){
      if((current()?.uid||current()?.email)!==owner)return;
      retryNeeded=true;
      const meta=window.FIBRAZO_ACCESS_META;
      nav.hidden=!(meta?.email===String(user.email||"").toLowerCase()&&meta.admin);
      msg("No se pudo actualizar Administración por conexión. Se reintentará automáticamente.","warning");
    }finally{clearTimeout(timer);if(loadOwner===owner)loadInFlight=false;}
  }

  /* VIS-019: Help text is informational, never a substitute for security warnings. */
  const helpButton=(topic,copy)=>'<button type="button" class="fz-help-button" data-admin-help="'+esc(copy)+'" aria-label="Ayuda: '+esc(topic)+'" aria-expanded="false" title="Ayuda: '+esc(topic)+'">?</button>';
  let activeHelpTrigger=null;
  function closeAdminHelp(restoreFocus=false){
    const panel=document.getElementById("fzHelpPopover");
    if(panel)panel.hidden=true;
    if(activeHelpTrigger?.isConnected){
      activeHelpTrigger.setAttribute("aria-expanded","false");
      if(restoreFocus)activeHelpTrigger.focus();
    }
    activeHelpTrigger=null;
  }
  function showAdminHelp(trigger){
    if(activeHelpTrigger===trigger){closeAdminHelp();return;}
    closeAdminHelp();
    let panel=document.getElementById("fzHelpPopover");
    if(!panel){
      panel=document.createElement("div");panel.id="fzHelpPopover";
      panel.className="fz-help-popover";panel.setAttribute("role","dialog");
      panel.setAttribute("aria-modal","false");panel.setAttribute("aria-label","Ayuda contextual");
      panel.innerHTML='<div class="fz-help-popover-top"><strong>Ayuda</strong><button type="button" class="fz-help-close" aria-label="Cerrar ayuda">×</button></div><p class="fz-help-popover-text"></p>';
      document.body.appendChild(panel);
    }
    panel.querySelector(".fz-help-popover-text").textContent=trigger.getAttribute("data-admin-help")||"";
    panel.hidden=false;trigger.setAttribute("aria-expanded","true");
    activeHelpTrigger=trigger;
    if(window.innerWidth>700){
      const rect=trigger.getBoundingClientRect();
      const left=Math.max(12,Math.min(rect.left-155,window.innerWidth-350));
      const top=Math.min(window.innerHeight-panel.offsetHeight-12,rect.bottom+8);
      panel.style.left=left+"px";panel.style.right="auto";panel.style.top=Math.max(12,top)+"px";panel.style.bottom="auto";
    }else{
      panel.style.removeProperty("left");panel.style.removeProperty("right");
      panel.style.removeProperty("top");panel.style.removeProperty("bottom");
    }
    panel.querySelector(".fz-help-close").focus();
  }
  document.addEventListener("click",event=>{
    const target=event.target instanceof Element?event.target:null;
    if(!target)return;
    const trigger=target.closest("[data-admin-help]");
    if(trigger){event.preventDefault();showAdminHelp(trigger);return;}
    if(target.closest(".fz-help-close")){closeAdminHelp(true);return;}
    if(activeHelpTrigger&&!target.closest("#fzHelpPopover"))closeAdminHelp();
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&activeHelpTrigger){event.preventDefault();closeAdminHelp(true);}
  });
  window.addEventListener("resize",()=>{if(activeHelpTrigger)closeAdminHelp();});
  window.addEventListener("scroll",()=>{if(activeHelpTrigger)closeAdminHelp();},true);

  function renderGlobal(){
    if(!globalHost)return;
    if(!adminMeta.canManageUsers){
      globalHost.hidden=true;globalHost.innerHTML="";return;
    }
    globalHost.hidden=false;
    const expandedPeople=new Set([...globalHost.querySelectorAll(".admin-person-permissions[open]")].map(e=>e.dataset.adminEmail));
    const expandedForms=new Set([...globalHost.querySelectorAll(".admin-permission-row[open]")].map(e=>e.dataset.email+"|"+e.dataset.formId));
    const rows=admins.map(a=>{
      const permissionMap=Object.fromEntries((a.permissions||[]).map(p=>[p.formId,p]));
      const formRows=items.map(f=>{
        const p=permissionMap[f.id]||{canView:false,canEditForm:false,canManagePermissions:false,canViewDatabase:false};
        const disabled=a.base?" disabled":"";
        const count=["canView","canEditForm","canManagePermissions","canViewDatabase"].filter(key=>!!p[key]).length;
        const expanded=expandedForms.has(a.email+"|"+f.id)?" open":"";
        return '<details class="admin-permission-row" data-permission-row data-email="'+esc(a.email)+'" data-form-id="'+esc(f.id)+'"'+expanded+'>'+
          '<summary class="admin-permission-row-summary"><div class="admin-permission-form"><strong>'+esc(f.name)+'</strong><small>'+esc(f.id)+'</small></div>'+
          '<span class="admin-permission-count">'+count+'/4 permisos</span><span class="admin-permission-arrow" aria-hidden="true">▾</span></summary>'+
          '<div class="admin-permission-options" role="group" aria-label="Permisos de '+esc(f.name)+'">'+
          '<label><input type="checkbox" data-perm="canView" '+(p.canView?"checked ":"")+disabled+'> Ver</label>'+
          '<label><input type="checkbox" data-perm="canEditForm" '+(p.canEditForm?"checked ":"")+disabled+'> Editar</label>'+
          '<label><input type="checkbox" data-perm="canManagePermissions" '+(p.canManagePermissions?"checked ":"")+disabled+'> Permisos</label>'+
          '<label><input type="checkbox" data-perm="canViewDatabase" '+(p.canViewDatabase?"checked ":"")+disabled+'> Base de datos</label>'+
          '</div></details>';
      }).join("");
      return '<details class="admin-person-permissions" data-admin-email="'+esc(a.email)+'"'+(expandedPeople.has(a.email)?" open":"")+'>'+
        '<summary><div class="admin-person-identity"><strong>'+esc(a.email)+'</strong><small>'+(a.base?"Administrador base · permisos fijos":"Administrador por permisos")+'</small></div>'+
          (a.base?'<span class="base-badge">BASE</span>':'<span class="count-badge">'+(a.permissions||[]).filter(p=>p.canView).length+' formularios</span>')+
          '<span class="admin-person-arrow" aria-hidden="true">▾</span></summary>'+
        '<div class="admin-person-permission-body">'+
          '<div class="compact-toggle-row admin-create-toggle"><div class="admin-create-label"><strong>Crear formularios</strong>'+
          helpButton("Crear formularios","Permite crear nuevos formularios cuando el constructor esté disponible. No modifica los permisos de acceso a los formularios actuales.")+
          '</div><label class="admin-create-control" aria-label="Permitir crear formularios"><span class="switch"><input type="checkbox" data-user-create="'+esc(a.email)+'" '+(a.canCreateForms?"checked ":"")+(a.base?"disabled":"")+'><i></i></span></label></div>'+
          '<div class="admin-permission-grid">'+formRows+'</div>'+
          (a.base?"":'<button type="button" class="icon-action danger" data-remove-admin="'+esc(a.email)+'">Quitar administrador</button>')+
        '</div></details>';
    }).join("");

    globalHost.innerHTML=
      '<details class="admin-system-card" open>'+
        '<summary><div><span>ADMINISTRADORES</span><strong>Permisos por formulario</strong></div><div class="summary-right"><b>'+admins.length+' activos</b><i>⌄</i></div></summary>'+
        '<div class="admin-system-body">'+
          '<div class="admin-list-compact admin-permission-list">'+rows+'</div>'+
          '<div class="compact-add-row admin-add-row"><input id="newAdminEmail" type="email" placeholder="nuevo.admin@empresa.com" aria-label="Correo del nuevo administrador"><div class="admin-add-actions"><button id="addAdminButton" type="button" class="secondary-button compact">Agregar administrador</button>'+
          helpButton("Agregar administrador","Agregar un administrador no le otorga acceso automático. Configura los permisos de cada formulario: Ver, Editar, Permisos y Base de datos.")+
          '</div></div>'+
        '</div>'+
      '</details>';

    globalHost.querySelector("#addAdminButton")?.addEventListener("click",addAdmin);
    globalHost.querySelector("#newAdminEmail")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addAdmin();}});
    globalHost.querySelectorAll("[data-remove-admin]").forEach(btn=>btn.addEventListener("click",()=>removeAdmin(btn.dataset.removeAdmin)));
    globalHost.querySelectorAll("[data-user-create]").forEach(input=>input.addEventListener("change",()=>updateUserSetting(input.dataset.userCreate,input.checked)));
    globalHost.querySelectorAll("[data-permission-row] input[data-perm]").forEach(input=>input.addEventListener("change",()=>updateFormPermission(input.closest("[data-permission-row]"))));
  }
  async function adminMutation(action,email){
    const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await tok()},body:JSON.stringify({adminAction:action,email})});
    const j=await r.json();if(!r.ok)throw new Error(j.error||"No se pudo actualizar administradores.");
    admins=j.admins||[];renderGlobal();
  }
  async function updateUserSetting(email,canCreateForms){
    const currentAdmin=admins.find(a=>a.email===email);
    msg("Actualizando permisos de usuario…");
    try{
      const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await tok()},body:JSON.stringify({
        userSettingsAction:"set",email,canCreateForms,canManageUsers:!!currentAdmin?.canManageUsers
      })});
      const j=await r.json();if(!r.ok)throw new Error(j.error||"No se pudo actualizar el usuario.");
      admins=j.admins||[];renderGlobal();msg("Permiso global actualizado.","success");
    }catch(e){msg(e.message||"No se pudo actualizar.","error");renderGlobal();}
  }

  async function updateFormPermission(row){
    if(!row)return;
    const email=row.dataset.email,formId=row.dataset.formId;
    const read=key=>!!row.querySelector('[data-perm="'+key+'"]')?.checked;
    let canView=read("canView"),canEditForm=read("canEditForm"),canManagePermissions=read("canManagePermissions"),canViewDatabase=read("canViewDatabase");
    if(canEditForm||canManagePermissions||canViewDatabase)canView=true;
    if(canManagePermissions)canViewDatabase=true;
    msg("Actualizando permiso de "+formId+"…");
    try{
      const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await tok()},body:JSON.stringify({
        permissionAction:"set",email,formId,canView,canEditForm,canManagePermissions,canViewDatabase
      })});
      const j=await r.json();if(!r.ok)throw new Error(j.error||"No se pudo actualizar el permiso.");
      admins=j.admins||[];renderGlobal();msg("Permisos de "+formId+" actualizados.","success");
    }catch(e){msg(e.message||"No se pudo actualizar.","error");renderGlobal();}
  }

  async function addAdmin(){
    const input=globalHost?.querySelector("#newAdminEmail"),email=String(input?.value||"").trim().toLowerCase();
    if(!validEmail(email)){msg("Ingresa un correo válido para el nuevo administrador.","error");return;}
    msg("Agregando administrador…");
    try{await adminMutation("add",email);msg("Administrador agregado correctamente.","success");}
    catch(e){msg(e.message||"No se pudo agregar.","error");}
  }
  async function removeAdmin(email){
    msg("Actualizando administradores…");
    try{await adminMutation("remove",email);msg("Administrador desactivado.","success");}
    catch(e){msg(e.message||"No se pudo quitar.","error");}
  }

  function accessSummary(f){
    const parts=[];
    if(f.domains?.length)parts.push(f.domains.length+" dominio"+(f.domains.length===1?"":"s"));
    if(f.allowedEmails?.length)parts.push(f.allowedEmails.length+" correo"+(f.allowedEmails.length===1?"":"s"));
    if(f.publicEnabled)parts.push("público");
    if(!parts.length)parts.push("solo administradores");
    return parts.join(" · ");
  }
  function experienceSummary(f){
    const parts=[f.collectEmail?"correo verificado":"anónimo"];
    if(f.shuffleQuestions)parts.push("orden aleatorio");
    if(f.showProgress)parts.push("progreso");
    return parts.join(" · ");
  }

  function renderForms(){
    const previousLab=host.querySelector(":scope > .fz-lab");
    const reuseLab=adminMeta.baseAdmin&&previousLab&&previousLab.dataset.owner===String(current()?.uid||current()?.email||"");
    if(reuseLab)previousLab.remove();
    host.innerHTML=
      '<details class="admin-status-group active-group" open><summary><div><span>FORMULARIOS</span><strong>Activos</strong></div><b data-active-count></b></summary><div class="admin-status-list" data-active-list></div></details>'+
      '<details class="admin-status-group inactive-group"><summary><div><span>FORMULARIOS</span><strong>Inactivos</strong></div><b data-inactive-count></b></summary><div class="admin-status-list" data-inactive-list></div></details>';
    if(adminMeta.baseAdmin&&window.FIBRAZO_FORM_LAB){const lab=reuseLab?previousLab:window.FIBRAZO_FORM_LAB({token:tok});lab.dataset.owner=String(current()?.uid||current()?.email||"");host.prepend(lab);}
    const activeList=host.querySelector("[data-active-list]");
    const inactiveList=host.querySelector("[data-inactive-list]");
    const activeItems=items.filter(f=>String(f.status).toLowerCase()==="activo");
    const inactiveItems=items.filter(f=>String(f.status).toLowerCase()!=="activo");
    host.querySelector("[data-active-count]").textContent=activeItems.length+" activo"+(activeItems.length===1?"":"s");
    host.querySelector("[data-inactive-count]").textContent=inactiveItems.length+" inactivo"+(inactiveItems.length===1?"":"s");

    items.forEach(f=>{
      const card=document.createElement("article");card.className="admin-form-card accordion compact";card.dataset.formId=f.id;
      card._domains=[...(f.domains||[])];card._emails=[...(f.allowedEmails||[])];card.dataset.savedPublic=String(!!f.publicEnabled);
      const publicUrl=location.origin+"/form/"+f.slug;
      const databaseHtml=f.canViewDatabase&&f.databaseUrl?'<a class="secondary-button compact admin-db-link" href="'+esc(f.databaseUrl)+'" target="_blank" rel="noopener">↗ Base de datos</a>':"";
      const isActive=String(f.status).toLowerCase()==="activo";
      const photoCap=f.id==="IMPACTO_SOCIAL"?6:f.id==="INTELIGENCIA_OPERADOR"?5:3;
      card.dataset.savedStatus=isActive?"activo":"inactivo";
      card.dataset.photoCap=String(photoCap);
      card.innerHTML=
        '<button type="button" class="admin-accordion-head compact-head" data-toggle>'+
          '<div><span>'+esc(f.id)+'</span><h3>'+esc(f.name)+'</h3><div class="admin-summary-chips"><span class="form-status-chip '+(isActive?"active":"inactive")+'">'+(isActive?"Activo":"Inactivo")+'</span><span>'+esc(accessSummary(f))+'</span><span>'+esc(experienceSummary(f))+'</span></div></div>'+
          '<b class="accordion-chevron">⌄</b>'+
        '</button>'+
        '<div class="admin-accordion-body compact-body" hidden>'+
          '<div class="form-status-control" data-admin-scope="edit"><div><span>ESTADO</span><strong>Formulario '+(isActive?"activo":"inactivo")+'</strong><small>'+(isActive?"Acepta respuestas según los permisos configurados.":"Bloqueado para todos: usuarios, enlace público y administradores.")+'</small></div><label class="switch status-switch" title="Activar o desactivar formulario"><input type="checkbox" data-field="formActive" '+(isActive?"checked":"")+'><i></i></label></div>'+
          '<details class="admin-compact-section" data-admin-scope="permissions">'+
            '<summary><div><span>ACCESOS</span><strong>Dominios y correos autorizados</strong></div><b data-access-summary>'+esc(accessSummary(f).replace(" · público",""))+'</b></summary>'+
            '<div class="compact-section-body access-columns">'+
              '<div class="compact-permission-box"><div class="compact-box-head"><div class="admin-box-title"><strong>Dominios autorizados</strong>'+helpButton("Dominios autorizados","Quien tenga un correo de estos dominios podrá entrar al dashboard y a este formulario, según los permisos establecidos.")+'</div><span class="count-badge" data-domain-count>'+card._domains.length+'</span></div><div class="domain-list compact-list" data-domain-list></div><div class="compact-add-row"><input data-domain-input type="text" placeholder="@fibrazo.com"><button type="button" class="secondary-button compact" data-add-domain>Agregar</button></div></div>'+
              '<div class="compact-permission-box"><div class="compact-box-head"><div class="admin-box-title"><strong>Correos específicos</strong>'+helpButton("Correos específicos","Autoriza personas puntuales sin habilitar todo su dominio. Los cambios se aplican cuando guardas la configuración del formulario.")+'</div><span class="count-badge" data-email-count>'+card._emails.length+'</span></div><div class="email-chip-list compact-list" data-email-list></div><div class="compact-add-row"><input data-email-input type="email" placeholder="persona@empresa.com"><button type="button" class="secondary-button compact" data-add-email>Agregar</button></div></div>'+
            '</div>'+
          '</details>'+

          '<details class="admin-compact-section public-section" data-admin-scope="permissions">'+
            '<summary><div><span>PUBLICACIÓN</span><strong>Acceso por enlace</strong></div><b class="section-status" data-public-status></b></summary>'+
            '<div class="compact-section-body">'+
              '<div class="compact-toggle-row admin-help-toggle"><div class="admin-toggle-title"><strong>Permitir acceso por enlace</strong>'+helpButton("Acceso por enlace","El enlace sigue siendo el mismo. Al activar el acceso público, cualquier persona que tenga el enlace podrá responder. Si se desactiva, se exigirá inicio de sesión y permisos. Antes de guardar, verifica que la publicación sea la deseada.")+'</div><label class="admin-toggle-control" aria-label="Permitir acceso por enlace"><span class="switch"><input type="checkbox" data-field="publicEnabled" '+(f.publicEnabled?"checked":"")+'><i></i></span></label></div>'+
              '<div class="compact-public-row" data-public-details><input readonly value="'+esc(publicUrl)+'"><button type="button" class="secondary-button compact" data-copy>Copiar</button><label><span>Límite / 10 min</span><input data-field="rateLimit" type="number" min="1" max="100" value="'+esc(f.rateLimit)+'"></label></div>'+
              '<div class="public-link-state compact-state"></div>'+
            '</div>'+
          '</details>'+

          '<details class="admin-compact-section" data-admin-scope="edit">'+
            '<summary><div><span>EXPERIENCIA</span><strong>Presentación y comportamiento</strong></div><b>'+esc(experienceSummary(f))+'</b></summary>'+
            '<div class="compact-section-body">'+
              '<details class="nested-config"><summary>Mensajes de la encuesta</summary><div class="message-grid compact-messages"><label><span>Mensaje inicial</span><textarea data-field="introMessage" placeholder="Mensaje opcional al iniciar">'+esc(f.introMessage||"")+'</textarea></label><label><span>Mensaje final</span><textarea data-field="completionMessage" placeholder="Mensaje después de enviar">'+esc(f.completionMessage||"")+'</textarea></label></div></details>'+
              '<div class="compact-toggle-grid">'+
                toggleRow("collectEmail","Recopilar correo verificado","Muestra y guarda el correo de Google.",!!f.collectEmail)+
                toggleRow("shuffleQuestions","Aleatorizar preguntas","Cambia el orden dentro de cada sección.",!!f.shuffleQuestions)+
                toggleRow("showProgress","Mostrar progreso","Muestra etapas y avance.",!!f.showProgress)+
                toggleRow("allowMultipleResponses","Múltiples respuestas","Permite responder más de una vez con la misma cuenta.",!!f.allowMultipleResponses)+
              '</div>'+
            '</div>'+
          '</details>'+

          '<details class="admin-compact-section" data-admin-scope="edit">'+
            '<summary><div><span>EVIDENCIA</span><strong>Fotos y archivos</strong></div><b data-evidence-summary>'+photoSummary(f.maxPhotos,f.maxPhotoMb)+'</b></summary>'+
            '<div class="compact-section-body evidence-row"><label><span>Máximo de fotos</span><input data-field="maxPhotos" type="number" min="0" max="'+photoCap+'" value="'+esc(Number.isFinite(f.maxPhotos)?f.maxPhotos:3)+'"><small data-photo-state></small></label><label data-photo-size><span>Máximo por foto (MB)</span><input data-field="maxPhotoMb" type="number" min=".25" max="2" step=".25" value="'+esc(f.maxPhotoMb)+'"></label></div>'+
          '</details>'+

          '<div class="admin-card-actions compact-actions"><small>Última actualización: '+esc(f.updatedAt||"—")+(f.updatedBy?" · "+esc(f.updatedBy):"")+'</small>'+databaseHtml+'<button type="button" class="primary-button compact-save" data-save>Guardar cambios</button></div>'+
        '</div>';

      if(f.canEditForm&&window.FIBRAZO_FORMS?.[f.id]){
        const editor=document.createElement("details");editor.className="admin-compact-section";
        editor.innerHTML='<summary><div><span>CONTENIDO</span><strong>Editar formulario</strong></div></summary><div class="compact-section-body"><label>Nombre visible<input data-content-name maxlength="160"></label><label>Descripción<textarea data-content-description maxlength="2000" rows="4"></textarea></label><button type="button" class="primary-button compact" data-content-publish>Publicar contenido</button><p role="status" data-content-status></p></div>';
        const name=editor.querySelector("[data-content-name]"),description=editor.querySelector("[data-content-description]"),button=editor.querySelector("[data-content-publish]"),note=editor.querySelector("[data-content-status]");
        name.value=f.name||window.FIBRAZO_FORMS[f.id].name;description.value=f.description??window.FIBRAZO_FORMS[f.id].description??"";
        const base=window.FIBRAZO_FORMS[f.id],controls=[],optionEditors=[];
        const addText=(host,group,id,key,title,original)=>{
          const label=document.createElement("label"),input=document.createElement("textarea");label.textContent=title;input.rows=2;input.maxLength=2000;
          input.value=f.content?.[group]?.[id]?.[key]??original??"";label.append(input);host.append(label);
          controls.push({group,id,key,input,original:String(original??"")});
        };
        const structure=document.createElement("div");
        for(const section of base.sections||[]){
          const panel=document.createElement("details");panel.className="nested-config";
          const summary=document.createElement("summary");summary.textContent=f.content?.sections?.[section.id]?.title||section.title;panel.append(summary);
          addText(panel,"sections",section.id,"title","Título de sección",section.title);
          addText(panel,"sections",section.id,"description","Descripción de sección",section.description);
          for(const field of base.fields.filter(x=>x.section===section.id)){
            const item=document.createElement("details");item.className="nested-config";const title=document.createElement("summary");title.textContent=f.content?.fields?.[field.key]?.label||field.label;item.append(title);
            addText(item,"fields",field.key,"label","Pregunta",field.label);
            addText(item,"fields",field.key,"help","Ayuda",field.help);
            if(["radio","checkbox","select"].includes(field.type)&&Array.isArray(field.options)&&field.options.every(o=>typeof o==="string")&&new Set(field.options).size===field.options.length){
              const list=document.createElement("div");list.className="nested-config";
              const heading=document.createElement("p");heading.textContent="Opciones: etiqueta visible y orden (valor original fijo)";item.append(heading,list);
              const original=field.options.map(value=>({value,label:value}));
              const saved=f.content?.fields?.[field.key]?.options||[];
              const known=new Map(original.map(o=>[o.value,o]));
              const ordered=saved.filter(o=>known.has(o.value)).map(o=>({value:o.value,label:o.label}));
              for(const o of original)if(!ordered.some(x=>x.value===o.value))ordered.push(o);
              for(const o of ordered){
                const row=document.createElement("div");row.className="compact-section-body";row.dataset.optionValue=o.value;
                const label=document.createElement("label");label.textContent="Valor interno: "+o.value;
                const input=document.createElement("input");input.type="text";input.maxLength=300;input.value=o.label;input.dataset.optionLabel="1";label.append(input);
                const up=document.createElement("button"),down=document.createElement("button");up.type=down.type="button";up.textContent="↑ Subir";down.textContent="↓ Bajar";
                up.addEventListener("click",()=>{if(row.previousElementSibling)list.insertBefore(row,row.previousElementSibling);});
                down.addEventListener("click",()=>{if(row.nextElementSibling)list.insertBefore(row.nextElementSibling,row);});
                row.append(label,up,down);list.append(row);
              }optionEditors.push({key:field.key,list,original});
            }
            panel.append(item);
          }structure.append(panel);
        }
        button.before(structure);
        const collectContent=()=>{const content={sections:{},fields:{}};for(const x of controls){if(x.input.value===x.original)continue;(content[x.group][x.id]??={})[x.key]=x.input.value;}for(const x of optionEditors){const options=[...x.list.children].map(row=>({value:row.dataset.optionValue,label:row.querySelector("[data-option-label]").value}));if(JSON.stringify(options)!==JSON.stringify(x.original))(content.fields[x.key]??={}).options=options;}return content;};
        button.addEventListener("click",async()=>{
          if(!name.value.trim()){note.textContent="Ingresa un nombre.";return;}
          if(!window.confirm("¿Publicar el contenido visible del formulario?"))return;
          button.disabled=true;note.textContent="Guardando…";
          try{
            const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await tok()},body:JSON.stringify({formId:f.id,contentAction:"publish",name:name.value,description:description.value,content:collectContent()})});
            const j=await r.json();if(!r.ok)throw Error(j.error||"No se pudo publicar");
            f.name=j.name;f.description=j.description;f.content=j.content;
            if(window.FIBRAZO_FORM_POLICIES?.[f.id])Object.assign(window.FIBRAZO_FORM_POLICIES[f.id],{name:j.name,description:j.description,content:j.content});
            card.querySelector(".admin-accordion-head h3").textContent=j.name;
            const liveCard=document.querySelector('.form-card[data-form-id="'+CSS.escape(f.id)+'"]');if(liveCard){const title=liveCard.querySelector("h3");if(title)title.textContent=j.name;const summary=liveCard.querySelector(".form-card-details-body p");if(summary)summary.textContent=j.description;}
            note.textContent="Publicado. Los cambios se cargarán en nuevas aperturas.";
          }catch(e){note.textContent=e.message||"No se pudo publicar";}
          finally{button.disabled=false;}
        });
        card.querySelector(".admin-accordion-body").prepend(editor);
      }
      card.querySelectorAll('[data-admin-scope="permissions"]').forEach(el=>{el.hidden=!f.canManagePermissions;});
      card.querySelectorAll('[data-admin-scope="edit"]').forEach(el=>{el.hidden=!f.canEditForm;});
      const saveButton=card.querySelector("[data-save]");
      if(saveButton)saveButton.hidden=!(f.canEditForm||f.canManagePermissions);
      card.querySelector("[data-toggle]").addEventListener("click",()=>toggleCard(card));
      card.querySelectorAll('input[data-field],textarea[data-field]').forEach(el=>el.addEventListener("input",()=>{markDirty(card);refresh(card);}));
      card.querySelectorAll('input[type="checkbox"][data-field]').forEach(el=>el.addEventListener("change",()=>{markDirty(card);refresh(card);}));
      card.querySelector("[data-add-domain]").addEventListener("click",()=>addDomain(card));
      card.querySelector("[data-domain-input]").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addDomain(card);}});
      card.querySelector("[data-add-email]").addEventListener("click",()=>addEmail(card));
      card.querySelector("[data-email-input]").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addEmail(card);}});
      card.querySelector("[data-copy]").addEventListener("click",()=>copyLink(card));
      card.querySelector("[data-save]").addEventListener("click",()=>save(card));
      renderDomains(card);renderEmails(card);refresh(card);
      (isActive?activeList:inactiveList).appendChild(card);
      if(openId===f.id){
        openCard(card);
        (isActive?host.querySelector(".active-group"):host.querySelector(".inactive-group")).open=true;
      }
    });
    renderFocusPublication();
    renderOpinionPublication();
  }

  async function renderFocusPublication(){
    if(!adminMeta.baseAdmin)return;
    const container=document.createElement("details");
    container.className="admin-form-card accordion compact";
    container.dataset.formId="FOCUS_GROUP_2026";
    container.innerHTML=
      '<summary class="admin-accordion-head compact-head" style="list-style:none;cursor:pointer">'+
        '<div><span>FOCUS_GROUP_2026</span><h3>Focus Group · Tu hogar, tu voz</h3><div class="admin-summary-chips"><span class="form-status-chip" data-focus-badge>Consultando…</span><span>Invitación pública · Cartagena</span></div></div>'+
        '<b class="accordion-chevron">⌄</b>'+
      '</summary>'+
      '<div class="admin-accordion-body compact-body" style="display:block">'+
       '<div class="form-status-control"><div><span>PUBLICACIÓN</span><strong>Habilitar inscripciones por enlace</strong><small>Activado: cualquier persona con el enlace puede inscribirse. Desactivado: se muestra convocatoria cerrada y el servidor no acepta respuestas. Los registros anteriores se conservan.</small></div>'+
        '<label class="switch status-switch" aria-label="Publicar Focus Group"><input type="checkbox" data-focus-public disabled><i></i></label></div>'+
       '<div class="compact-public-row"><input aria-label="Enlace Focus Group" readonly value="'+esc(location.origin+"/focus-group")+'"><button type="button" class="copy-private-link" data-focus-copy>Copiar</button></div>'+
       '<div class="form-actions"><button type="button" class="primary-button compact" data-focus-save disabled>Guardar publicación</button></div>'+
       '<p data-focus-message role="status" aria-live="polite" class="field-help">Consultando el estado actual…</p>'+
      '</div>';
    host.querySelector("[data-active-list]").appendChild(container);
    const toggle=container.querySelector("[data-focus-public]"),save=container.querySelector("[data-focus-save]"),badge=container.querySelector("[data-focus-badge]"),message=container.querySelector("[data-focus-message]");
    const setStatus=enabled=>{toggle.checked=enabled;badge.textContent=enabled?"Público":"Cerrado";badge.classList.toggle("active",enabled);badge.classList.toggle("inactive",!enabled);};
    container.querySelector("[data-focus-copy]").addEventListener("click",async event=>{
      const button=event.currentTarget,prev=button.textContent;try{
        await navigator.clipboard.writeText(location.origin+"/focus-group");
        button.textContent="✓ Copiado";button.classList.add("copied");
      }catch(_){message.textContent="No se pudo copiar automáticamente; seleccioná el enlace.";}
      setTimeout(()=>{button.textContent=prev;button.classList.remove("copied");},1600);
    });
    try{
      const response=await fetch("/api/focus-group?config=1",{cache:"no-store"});
      if(!response.ok)throw new Error("No fue posible consultar el estado.");
      const data=await response.json();if(!container.isConnected)return;
      setStatus(data.publicEnabled===true);toggle.disabled=false;message.textContent="Elegí el estado y guardá para aplicar el cambio.";
      toggle.addEventListener("change",()=>{save.disabled=false;message.textContent="Hay cambios sin guardar.";});
      save.addEventListener("click",async()=>{
        save.disabled=true;toggle.disabled=true;message.textContent="Guardando estado…";
        try{
          const response=await fetch("/api/focus-group?manage=1",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await tok()},body:JSON.stringify({publicEnabled:toggle.checked})});
          const result=await response.json();
          if(!response.ok)throw new Error(result.error||"No se pudo actualizar la publicación.");
          setStatus(result.publicEnabled);message.textContent=result.publicEnabled?"Convocatoria pública habilitada.":"Convocatoria cerrada; no se aceptan nuevas respuestas.";
        }catch(e){message.textContent=e.message||"Error al guardar.";save.disabled=false;}finally{toggle.disabled=false;}
      });
    }catch(e){message.textContent=e.message||"No se pudo comprobar el estado del formulario.";toggle.disabled=true;}
  }

  async function renderOpinionPublication(){
    if(!adminMeta.baseAdmin)return;
    const container=document.createElement("details");
    container.className="admin-form-card accordion compact";
    container.dataset.formId="ESTUDIO_OPINION_2026";
    container.innerHTML=
      '<summary class="admin-accordion-head compact-head" style="list-style:none;cursor:pointer">'+
        '<div><span>ESTUDIO_OPINION_2026</span><h3>Focus Group · Estratos 2 y 3+</h3><div class="admin-summary-chips"><span class="form-status-chip" data-opinion-badge>Consultando…</span><span>Invitación pública · Cartagena</span></div></div>'+
        '<b class="accordion-chevron">⌄</b>'+
      '</summary>'+
      '<div class="admin-accordion-body compact-body" style="display:block">'+
       '<div class="form-status-control"><div><span>PUBLICACIÓN</span><strong>Habilitar inscripciones por enlace</strong><small>Activado: cualquier persona con el enlace puede inscribirse. Desactivado: se muestra convocatoria cerrada y el servidor no acepta respuestas. Los registros anteriores se conservan.</small></div>'+
        '<label class="switch status-switch" aria-label="Publicar Estudio de opinión"><input type="checkbox" data-opinion-public disabled><i></i></label></div>'+
       '<div class="compact-public-row"><input aria-label="Enlace Estudio de opinión" readonly value="'+esc("https://estudios-de-opinion.vercel.app/")+'"><button type="button" class="copy-private-link" data-opinion-copy>Copiar</button></div>'+
       '<div class="form-actions"><button type="button" class="primary-button compact" data-opinion-save disabled>Guardar publicación</button></div>'+
       '<p data-opinion-message role="status" aria-live="polite" class="field-help">Consultando el estado actual…</p>'+
      '</div>';
    host.querySelector("[data-active-list]").appendChild(container);
    const toggle=container.querySelector("[data-opinion-public]"),save=container.querySelector("[data-opinion-save]"),badge=container.querySelector("[data-opinion-badge]"),message=container.querySelector("[data-opinion-message]");
    const setStatus=enabled=>{toggle.checked=enabled;badge.textContent=enabled?"Público":"Cerrado";badge.classList.toggle("active",enabled);badge.classList.toggle("inactive",!enabled);};
    container.querySelector("[data-opinion-copy]").addEventListener("click",async event=>{
      const button=event.currentTarget,prev=button.textContent;try{
        await navigator.clipboard.writeText("https://estudios-de-opinion.vercel.app/");
        button.textContent="✓ Copiado";button.classList.add("copied");
      }catch(_){message.textContent="No se pudo copiar automáticamente; seleccioná el enlace.";}
      setTimeout(()=>{button.textContent=prev;button.classList.remove("copied");},1600);
    });
    try{
      const response=await fetch("/api/estudio-opinion?config=1",{cache:"no-store"});
      if(!response.ok)throw new Error("No fue posible consultar el estado.");
      const data=await response.json();if(!container.isConnected)return;
      setStatus(data.publicEnabled===true);toggle.disabled=false;message.textContent="Elegí el estado y guardá para aplicar el cambio.";
      toggle.addEventListener("change",()=>{save.disabled=false;message.textContent="Hay cambios sin guardar.";});
      save.addEventListener("click",async()=>{
        save.disabled=true;toggle.disabled=true;message.textContent="Guardando estado…";
        try{
          const response=await fetch("/api/estudio-opinion?manage=1",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await tok()},body:JSON.stringify({publicEnabled:toggle.checked})});
          const result=await response.json();
          if(!response.ok)throw new Error(result.error||"No se pudo actualizar la publicación.");
          setStatus(result.publicEnabled);message.textContent=result.publicEnabled?"Convocatoria pública habilitada.":"Convocatoria cerrada; no se aceptan nuevas respuestas.";
        }catch(e){message.textContent=e.message||"Error al guardar.";save.disabled=false;}finally{toggle.disabled=false;}
      });
    }catch(e){message.textContent=e.message||"No se pudo comprobar el estado del formulario.";toggle.disabled=true;}
  }

  function toggleRow(key,title,copy,checked){
    return '<div class="compact-toggle-row admin-help-toggle"><div class="admin-toggle-title"><strong>'+esc(title)+'</strong>'+helpButton(title,copy)+'</div><label class="admin-toggle-control" aria-label="'+esc(title)+'"><span class="switch"><input type="checkbox" data-field="'+key+'" '+(checked?"checked":"")+'><i></i></span></label></div>';
  }
  function photoSummary(count,mb){
    const n=Number(count||0);return n===0?"Fotos desactivadas":n+" foto"+(n===1?"":"s")+" · "+String(mb||1.5).replace(".",",")+" MB";
  }
  function toggleCard(card){
    const isOpen=!card.querySelector(".admin-accordion-body").hidden;
    document.querySelectorAll(".admin-form-card.accordion").forEach(closeCard);
    if(!isOpen){openId=card.dataset.formId;openCard(card);}else openId=null;
  }
  function openCard(card){card.classList.add("open");card.querySelector(".admin-accordion-body").hidden=false;}
  function closeCard(card){card.classList.remove("open");card.querySelector(".admin-accordion-body").hidden=true;}

  function renderDomains(card){
    const list=card.querySelector("[data-domain-list]");list.innerHTML="";
    card._domains.forEach(domain=>{
      const chip=document.createElement("span");chip.className="domain-chip";
      chip.innerHTML='<b>'+esc(domain)+'</b><button type="button" aria-label="Quitar '+esc(domain)+'">×</button>';
      chip.querySelector("button").addEventListener("click",()=>{card._domains=card._domains.filter(d=>d!==domain);renderDomains(card);markDirty(card);refresh(card);});
      list.appendChild(chip);
    });
    if(!card._domains.length)list.innerHTML='<span class="domain-empty">Sin dominios autorizados.</span>';
    const count=card.querySelector("[data-domain-count]");if(count)count.textContent=String(card._domains.length);
  }
  function renderEmails(card){
    const list=card.querySelector("[data-email-list]");list.innerHTML="";
    card._emails.forEach(email=>{
      const chip=document.createElement("span");chip.className="domain-chip email-chip";
      chip.innerHTML='<b>'+esc(email)+'</b><button type="button" aria-label="Quitar '+esc(email)+'">×</button>';
      chip.querySelector("button").addEventListener("click",()=>{card._emails=card._emails.filter(v=>v!==email);renderEmails(card);markDirty(card);refresh(card);});
      list.appendChild(chip);
    });
    if(!card._emails.length)list.innerHTML='<span class="domain-empty">Sin correos específicos.</span>';
    const count=card.querySelector("[data-email-count]");if(count)count.textContent=String(card._emails.length);
  }
  function addDomain(card){
    const input=card.querySelector("[data-domain-input]"),d=normalizeDomain(input.value);
    if(!d)return;
    if(!/^@[a-z0-9.-]+\.[a-z]{2,}$/i.test(d)){msg("Ingresa un dominio válido, por ejemplo @fibrazo.com.","error");return;}
    if(!card._domains.includes(d))card._domains.push(d);
    input.value="";renderDomains(card);markDirty(card);refresh(card);
  }
  function addEmail(card){
    const input=card.querySelector("[data-email-input]"),email=String(input.value||"").trim().toLowerCase();
    if(!validEmail(email)){msg("Ingresa un correo válido.","error");return;}
    if(!card._emails.includes(email))card._emails.push(email);
    input.value="";renderEmails(card);markDirty(card);refresh(card);
  }
  function markDirty(card){card.classList.add("dirty");}

  function refresh(card){
    const activeNow=!!card.querySelector('[data-field="formActive"]')?.checked;
    const savedActive=card.dataset.savedStatus==="activo";
    const statusBox=card.querySelector(".form-status-control");
    if(statusBox){
      statusBox.classList.toggle("inactive",!activeNow);
      const strong=statusBox.querySelector("strong"),small=statusBox.querySelector("small");
      if(strong)strong.textContent=activeNow?"Formulario activo":"Formulario inactivo";
      if(small)small.textContent=activeNow
        ?(savedActive?"Acepta respuestas según los permisos configurados.":"Se activará cuando guardes los cambios.")
        :(savedActive?"Seguirá activo hasta que guardes este cambio.":"Bloqueado para todos: usuarios, enlace público y administradores.");
    }

    const publicOn=!!card.querySelector('[data-field="publicEnabled"]')?.checked;
    const saved=card.dataset.savedPublic==="true";
    const statusEl=card.querySelector("[data-public-status]");
    const state=card.querySelector(".public-link-state");
    const details=card.querySelector("[data-public-details]");
    if(statusEl){
      if(!activeNow){
        statusEl.textContent=publicOn?"Configurado · formulario inactivo":"Desactivado";
        statusEl.className="section-status inactive";
      }else{
        statusEl.textContent=saved?(publicOn?"Activo":"Activo · cambio pendiente"):(publicOn?"Pendiente":"Desactivado");
        statusEl.className="section-status "+(saved?"active":publicOn?"pending":"");
      }
    }
    if(state){
      if(!activeNow&&publicOn)state.textContent="El enlace está configurado, pero no acepta respuestas mientras el formulario esté inactivo.";
      else if(saved&&publicOn)state.textContent="El enlace está activo y acepta respuestas.";
      else if(saved&&!publicOn)state.textContent="El enlace sigue activo hasta que guardes este cambio.";
      else if(!saved&&publicOn)state.textContent="El enlace se activará al guardar.";
      else state.textContent="El enlace público está desactivado.";
    }
    if(details)details.classList.toggle("muted",!saved&&!publicOn);
    card.querySelector("[data-copy]").disabled=!saved;

    const access=card.querySelector("[data-access-summary]");
    if(access){
      const p=[];if(card._domains.length)p.push(card._domains.length+" dominio"+(card._domains.length===1?"":"s"));
      if(card._emails.length)p.push(card._emails.length+" correo"+(card._emails.length===1?"":"s"));
      access.textContent=p.length?p.join(" · "):"Sin accesos autorizados";
    }

    const collect=!!card.querySelector('[data-field="collectEmail"]')?.checked;
    const multiple=card.querySelector('[data-field="allowMultipleResponses"]');
    if(multiple)multiple.closest(".compact-toggle-row").classList.toggle("not-applicable",!collect);

    const photoInput=card.querySelector('[data-field="maxPhotos"]');
    const photoSize=card.querySelector("[data-photo-size]");
    const photoState=card.querySelector("[data-photo-state]");
    const evidence=card.querySelector("[data-evidence-summary]");
    const count=Math.max(0,Math.min(Number(card.dataset.photoCap||3),Number(photoInput?.value||0)));
    const mb=card.querySelector('[data-field="maxPhotoMb"]')?.value||1.5;
    if(photoSize)photoSize.hidden=count===0;
    if(photoState)photoState.textContent=count===0?"Fotos desactivadas.":"Hasta "+count+" foto"+(count===1?"":"s")+".";
    if(evidence)evidence.textContent=photoSummary(count,mb);
  }

  async function copyLink(card){
    if(card.dataset.savedPublic!=="true")return;
    const input=card.querySelector(".compact-public-row input");
    try{await navigator.clipboard.writeText(input.value);msg("Enlace público copiado.","success");}
    catch(_){input.select();document.execCommand("copy");}
  }

  async function save(card){
    const checkbox=k=>!!card.querySelector('[data-field="'+k+'"]')?.checked;
    const value=k=>card.querySelector('[data-field="'+k+'"]')?.value??"";
    const btn=card.querySelector("[data-save]");btn.disabled=true;msg("Guardando configuración…");
    try{
      const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await tok()},body:JSON.stringify({
        formId:card.dataset.formId,status:checkbox("formActive")?"Activo":"Inactivo",publicEnabled:checkbox("publicEnabled"),domains:card._domains,allowedEmails:card._emails,
        introMessage:value("introMessage"),completionMessage:value("completionMessage"),collectEmail:checkbox("collectEmail"),
        shuffleQuestions:checkbox("shuffleQuestions"),showProgress:checkbox("showProgress"),allowMultipleResponses:checkbox("allowMultipleResponses"),
        rateLimit:value("rateLimit"),maxPhotos:value("maxPhotos"),maxPhotoMb:value("maxPhotoMb")
      })});
      const j=await r.json();if(!r.ok)throw new Error(j.error||"No se pudo guardar.");
      const i=items.findIndex(x=>x.id===j.form.id);if(i>=0)items[i]=j.form;
      openId=card.dataset.formId;renderForms();msg("Configuración guardada correctamente.","success");
    }catch(e){msg(e.message||"No se pudo guardar.","error");}
    finally{btn.disabled=false;}
  }

  nav.addEventListener("click",()=>load());
  function recover(){if(retryNeeded&&document.visibilityState!=="hidden"&&Date.now()-lastAttempt>=30000)load();}
  function restoreAdminNavigation(){
    const meta=window.FIBRAZO_ACCESS_META,user=current();
    if(user&&meta?.email===String(user.email||"").toLowerCase())nav.hidden=!meta.admin;
  }
  window.addEventListener("online",()=>{lastAttempt=0;recover();});
  window.addEventListener("focus",recover);
  document.addEventListener("visibilitychange",recover);
  window.addEventListener("fibrazo:access-ready",()=>{restoreAdminNavigation();retryNeeded=true;recover();});
  setInterval(recover,30000);
  window.firebase?.auth?.().onAuthStateChanged(u=>{retryNeeded=true;lastAttempt=0;if(u)setTimeout(load,150);else forceForms();});
})();
