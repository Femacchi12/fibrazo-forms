window.FIBRAZO_FORM_LAB=({token,standalone=false})=>{
  const root=document.createElement("section");root.className="admin-form-card fz-lab";
  root.innerHTML='<div class="lab-heading"><div><span class="lab-kicker">LABORATORIO PRIVADO</span><h3>Formulario prueba</h3><p>No envía respuestas ni afecta indicadores.</p></div><button type="button" class="lab-primary" data-open>Editar formulario prueba</button></div><div data-editor hidden></div>';
  const host=root.querySelector("[data-editor]"),open=root.querySelector("[data-open]");
  let revision=0,name="Formulario prueba",questions=[],loaded=false,loading=false,dirty=false,saving=false;
  const types={text:"Texto corto",textarea:"Texto largo",radio:"Selección única",checkbox:"Selección múltiple",select:"Lista desplegable"};
  const choiceType=t=>["radio","checkbox","select"].includes(t);
  const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
  const button=(text,fn,cls="lab-secondary")=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();if(!saving)fn();});return b;};
  const request=async(action,extra={})=>{const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await token()},body:JSON.stringify({labAction:action,...extra})});const j=await r.json();if(!r.ok)throw Error(j.error||"Error del laboratorio");return j.lab;};
  function render(message=""){
    host.replaceChildren();host.className="lab-editor";
    const notice=el("p","","lab-status");notice.setAttribute("role","status");
    const status=msg=>{notice.textContent=msg||("Versión "+revision+" · "+(dirty?"Cambios sin guardar":"Sin cambios pendientes"));};
    status(message);host.append(notice);
    const information=el("section",null,"lab-panel");information.append(el("h4","1. Información general"));
    const editor=el("section",null,"lab-question-list"),preview=el("section",null,"lab-preview lab-panel");
    function mark(){dirty=true;status();drawPreview();}
    function field(title,control,fn,help){const l=el("label",null,"lab-field");l.append(el("span",title),control);if(help)l.append(el("small",help));control.addEventListener("input",()=>{fn();mark();});return l;}
    const formTitle=el("input");formTitle.type="text";formTitle.value=name;formTitle.maxLength=160;information.append(field("Título del formulario",formTitle,()=>name=formTitle.value));
    host.append(information,el("h4","2. Preguntas del formulario","lab-section-title"),editor);
    function drawPreview(){
      preview.replaceChildren(el("span","3. VISTA PREVIA","lab-kicker"),el("h3",name.trim()||"Sin título"));
      if(!questions.length)preview.append(el("p","Agrega una pregunta para ver cómo se mostrará."));
      for(const q of questions){
        const card=el("div",null,"lab-preview-question"),title=el("div",null,"lab-preview-label");title.append(el("span","•","lab-dot"),el("span",q.label.trim()||"Pregunta sin título"));if(q.required)title.append(el("span","*","lab-required"));card.append(title);
        if(q.type==="radio"||q.type==="checkbox"){const choices=el("div",null,"lab-choices");for(const o of q.options){const label=el("label",null,"lab-choice");const i=el("input");i.type=q.type;i.name="lab-preview-"+q.id;label.append(i,el("span",o));choices.append(label);}card.append(choices);}
        else if(q.type==="select"){const s=el("select");const placeholder=el("option","Seleccionar…");placeholder.value="";s.append(placeholder);for(const o of q.options)s.append(el("option",o));card.append(s);}
        else {const i=el(q.type==="textarea"?"textarea":"input");i.placeholder="Escribe tu respuesta";if(q.type==="textarea")i.rows=3;else i.type="text";card.append(i);}
        preview.append(card);
      }
    }
    questions.forEach((q,i)=>{
      const panel=el("article",null,"lab-panel lab-question"),heading=el("div",null,"lab-question-head");
      heading.append(el("h4","Pregunta "+(i+1)),el("span",types[q.type],"lab-type-label"));panel.append(heading);
      const title=el("input");title.type="text";title.value=q.label;title.maxLength=300;panel.append(field("Texto de la pregunta",title,()=>q.label=title.value));
      const type=el("select");for(const [key,label] of Object.entries(types)){const o=el("option",label);o.value=key;type.append(o);}type.value=q.type;
      const typeField=field("Tipo de respuesta",type,()=>{q.type=type.value;heading.lastElementChild.textContent=types[q.type];optionsField.hidden=!choiceType(q.type);},"Selecciona cómo responderá el usuario.");
      panel.append(typeField);
      const opts=el("textarea");opts.rows=3;opts.value=q.options.join("\n");const optionsField=field("Opciones de respuesta",opts,()=>q.options=opts.value.split("\n").map(x=>x.trim()).filter(Boolean),"Una opción por línea.");optionsField.hidden=!choiceType(q.type);panel.append(optionsField);
      const required=el("input");required.type="checkbox";required.checked=q.required;const req=el("label",null,"lab-check");req.append(required,el("span","Pregunta obligatoria"));required.addEventListener("change",()=>{q.required=required.checked;mark();});panel.append(req);
      const actions=el("div",null,"lab-actions");
      const up=button("↑ Subir",()=>{if(i>0){[questions[i-1],questions[i]]=[questions[i],questions[i-1]];dirty=true;render();}});up.disabled=i===0;
      const down=button("↓ Bajar",()=>{if(i<questions.length-1){[questions[i+1],questions[i]]=[questions[i],questions[i+1]];dirty=true;render();}});down.disabled=i===questions.length-1;
      actions.append(up,down,button("Quitar pregunta",()=>{if(window.confirm("¿Quitar esta pregunta del laboratorio?")){questions.splice(i,1);dirty=true;render();}},"lab-remove"));panel.append(actions);editor.append(panel);
    });
    if(!questions.length)editor.append(el("p","Todavía no hay preguntas."));
    host.append(preview);drawPreview();
    const footer=el("div",null,"lab-footer");
    const add=button("+ Agregar pregunta",()=>{if(questions.length>=50){status("Máximo 50 preguntas.");return;}questions.push({id:crypto.randomUUID(),label:"Nueva pregunta",type:"text",required:false,options:[]});dirty=true;render();host.querySelector(".lab-question:last-child input")?.focus();});
    const save=button("Guardar formulario de prueba",async()=>{
      if(!name.trim()||questions.some(q=>!q.label.trim()||(choiceType(q.type)&&!q.options.length))){status("Completa el título, las preguntas y las opciones antes de guardar.");return;}
      saving=true;save.disabled=add.disabled=true;const controls=[...host.querySelectorAll("input,textarea,select,button")].filter(x=>!x.disabled);controls.forEach(x=>x.disabled=true);status("Guardando configuración…");
      try{const lab=await request("save",{lab:{name,questions},expectedRevision:revision});revision=lab.revision;name=lab.name;questions=lab.questions;dirty=false;render("Guardado correctamente · Versión "+revision);}
      catch(e){status(e.message==="LAB_VERSION_CONFLICT"?"Hay una versión más reciente. Copia tus cambios antes de recargar.":"No guardado: "+e.message);}
      finally{saving=false;save.disabled=add.disabled=false;controls.forEach(x=>x.disabled=false);}
    },"lab-primary");
    footer.append(add,save);host.append(footer);const bottom=el("p","Los cambios se conservan al guardar. La vista previa no registra respuestas.","lab-hint");host.append(bottom);
  }
  open.addEventListener("click",async e=>{
    e.preventDefault();e.stopPropagation();if(loading||saving)return;host.hidden=false;if(loaded){host.scrollIntoView({block:"nearest"});return;}loading=true;open.disabled=true;host.textContent="Cargando…";
    try{const lab=await request("read");revision=lab?.revision||0;name=lab?.name||"Formulario prueba";questions=lab?.questions||[{id:"q1",label:"Pregunta de prueba",type:"radio",required:false,options:["Sí","No"]}];loaded=true;render();}
    catch(e){host.textContent="No se pudo cargar: "+e.message;}finally{loading=false;open.disabled=false;}
  });
  if(standalone){open.hidden=true;root.classList.remove("admin-form-card");root.classList.add("lab-standalone");queueMicrotask(()=>open.click());}
  root.hasUnsavedChanges=()=>dirty||saving;
  root.isSaving=()=>saving;
  return root;
};

(()=>{
  const dialog=document.getElementById("formBuilderDialog"),host=document.getElementById("formBuilderHost"),close=document.getElementById("closeFormBuilder");
  if(!dialog||!host||!close)return;
  let owner="",lab=null;
  const user=()=>window.firebase?.auth?.().currentUser;
  const allowed=()=>{const u=user(),m=window.FIBRAZO_ACCESS_META;return !!(u&&m?.baseAdmin&&m?.canCreateForms&&String(u.email||"").toLowerCase()===String(m.email||"").toLowerCase());};
  function clear(){if(dialog.open)dialog.close();host.replaceChildren();lab=null;owner="";}
  function requestClose(){if(lab?.isSaving?.())return;if(lab?.hasUnsavedChanges?.()&&!window.confirm("Hay cambios sin guardar. ¿Volver al catálogo? El borrador seguirá abierto durante esta sesión."))return;dialog.close();}
  close.addEventListener("click",requestClose);
  dialog.addEventListener("cancel",e=>{e.preventDefault();requestClose();});
  window.FIBRAZO_OPEN_BUILDER=()=>{
    if(!allowed())return;
    const u=user(),id=String(u.uid||u.email);
    if(owner!==id){clear();owner=id;}
    if(!lab){lab=window.FIBRAZO_FORM_LAB({standalone:true,token:async()=>{if(!allowed()||String(user()?.uid||user()?.email)!==owner)throw Error("AUTH_REQUIRED");return user().getIdToken();}});host.append(lab);}
    if(!dialog.open)dialog.showModal();
  };
  window.addEventListener("fibrazo:access-ready",()=>{if(!allowed()||(owner&&String(user()?.uid||user()?.email)!==owner))clear();});
  window.firebase?.auth?.().onAuthStateChanged(u=>{if(!u||(owner&&String(u.uid||u.email)!==owner))clear();});
})();
