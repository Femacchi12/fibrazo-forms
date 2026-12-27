window.FIBRAZO_FORM_LAB=({token,standalone=false})=>{
  const root=document.createElement("section");root.className="admin-form-card fz-lab";
  root.innerHTML='<div class="lab-heading"><div><span class="lab-kicker">LABORATORIO PRIVADO</span><h3>Formulario prueba</h3><p>No envía respuestas ni afecta indicadores.</p></div><button type="button" class="lab-primary" data-open>Editar formulario prueba</button></div><div data-editor hidden></div>';
  const host=root.querySelector("[data-editor]"),open=root.querySelector("[data-open]");
  let revision=0,name="Formulario prueba",sections=[{id:"s1",title:"Sección 1",next:""}],questions=[],loaded=false,loading=false,dirty=false,saving=false;
  const types={text:"Texto corto",textarea:"Texto largo",radio:"Selección única",checkbox:"Selección múltiple",select:"Lista desplegable",image:"Carga de imágenes",phone:"Número de teléfono móvil"};
  const choiceType=t=>["radio","checkbox","select"].includes(t);
  const routeType=t=>["radio","select"].includes(t);
  const normalize=lab=>{sections=lab?.sections?.length?lab.sections:[{id:"s1",title:"Sección 1",next:""}];questions=(lab?.questions||[{id:"q1",label:"Pregunta de prueba",type:"radio",required:false,options:["Sí","No"]}]).map(q=>({...q,sectionId:sections.some(s=>s.id===q.sectionId)?q.sectionId:sections[0].id,routes:q.routes||[],phone:q.phone||{country:"CO",showPrefix:false}}));};
  let previewIndex=0,answers=Object.create(null),testMode=false;
  function normalizeRoutes(){for(const [i,s] of sections.entries())if(s.next&&s.next!=="end"&&sections.findIndex(x=>x.id===s.next)<=i)s.next="";for(const q of questions){const i=sections.findIndex(s=>s.id===q.sectionId);q.routes=(q.routes||[]).filter(r=>routeType(q.type)&&q.options.includes(r.option)&&(r.target==="end"||sections.findIndex(s=>s.id===r.target)>i));}}
  function targetOptions(select,source){for(const s of [{id:"",title:"Siguiente sección"},...sections.slice(source+1),{id:"end",title:"Finalizar formulario"}]){const o=el("option",s.title);o.value=s.id;select.append(o);}}
  const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
  const button=(text,fn,cls="lab-secondary")=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();if(!saving)fn();});return b;};
  const request=async(action,extra={})=>{const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await token()},body:JSON.stringify({labAction:action,...extra})});const j=await r.json();if(!r.ok)throw Error(j.error||"Error del laboratorio");return j.lab;};
  function render(message=""){
    host.replaceChildren();host.className="lab-editor";
    const notice=el("p","","lab-status");notice.setAttribute("role","status");
    const footerStatus=el("p","","lab-status lab-footer-status");footerStatus.setAttribute("role","status");
    const status=msg=>{const text=msg||("Versión "+revision+" · "+(dirty?"Cambios sin guardar":"Sin cambios pendientes"));notice.textContent=text;footerStatus.textContent=text;};
    status(message);host.append(notice);
    const information=el("section",null,"lab-panel");information.append(el("h4","INFORMACIÓN GENERAL","lab-kicker"));
    const editor=el("section",null,"lab-question-list"),preview=el("section",null,"lab-preview lab-panel");
    function mark(){dirty=true;status();drawPreview();}
    function field(title,control,fn,help){const l=el("label",null,"lab-field");l.append(el("span",title),control);if(help)l.append(el("small",help));control.addEventListener("input",()=>{fn();mark();});return l;}
    const formTitle=el("input");formTitle.type="text";formTitle.value=name;formTitle.maxLength=160;information.append(field("Título del formulario",formTitle,()=>name=formTitle.value));
    host.append(information);
    const sectionPanel=el("section",null,"lab-panel");sectionPanel.append(el("h4","SECCIONES DEL FORMULARIO","lab-kicker"));
    sections.forEach((s,i)=>{const title=el("input");title.value=s.title;title.maxLength=160;const row=el("div",null,"lab-panel");row.append(field("Sección "+(i+1),title,()=>s.title=title.value));
      title.addEventListener("change",()=>{if(s.title.trim())render();});
      const next=el("select");targetOptions(next,i);next.value=s.next||"";row.append(field("Al terminar esta sección",next,()=>s.next=next.value));
      if(sections.length>1)row.append(button("Quitar sección",()=>{if(questions.some(q=>q.sectionId===s.id)){status("Mueve primero las preguntas de esta sección.");return;}if(!window.confirm("¿Quitar esta sección y sus rutas de llegada?"))return;sections.splice(i,1);normalizeRoutes();previewIndex=0;dirty=true;render();},"lab-remove"));
      sectionPanel.append(row);});
    sectionPanel.append(button("+ Agregar sección",()=>{if(sections.length>=20){status("Máximo 20 secciones.");return;}sections.push({id:crypto.randomUUID(),title:"Sección "+(sections.length+1),next:""});dirty=true;render();}));
    host.append(sectionPanel,el("h4","PREGUNTAS DEL FORMULARIO","lab-kicker"),editor);
    function drawPreview(){
      preview.replaceChildren(el("span",testMode?"PRUEBA DEL FORMULARIO":"VISTA PREVIA","lab-kicker"),el("h3",name.trim()||"Sin título"));
      if(testMode){preview.prepend(button("← Volver a editar",()=>{testMode=false;preview.classList.remove("lab-test-overlay");previewIndex=0;answers=Object.create(null);drawPreview();}));}
      if(previewIndex>=sections.length){preview.append(el("p","Fin de la prueba. No se registraron respuestas."),button("Reiniciar prueba",()=>{previewIndex=0;answers=Object.create(null);drawPreview();}));return;}
      const section=sections[previewIndex];preview.append(el("h4","Sección "+(previewIndex+1)+" de "+sections.length+" · "+section.title));
      const visible=questions.filter(q=>q.sectionId===section.id);
      if(!visible.length)preview.append(el("p","Esta sección no tiene preguntas."));
      const validators=[];
      for(const q of visible){
        const card=el("div",null,"lab-preview-question"),title=el("div",null,"lab-preview-label");card.append(el("span","Pregunta "+(questions.indexOf(q)+1),"lab-kicker"));title.append(el("span","•","lab-dot"),el("span",q.label.trim()||"Pregunta sin título"));if(q.required)title.append(el("span","*","lab-required"));card.append(title);
        if(q.type==="radio"||q.type==="checkbox"){const choices=el("div",null,"lab-choices");for(const o of q.options){const label=el("label",null,"lab-choice");const i=el("input");i.type=q.type;i.name="lab-preview-"+q.id;i.value=o;i.checked=q.type==="radio"?answers[q.id]===o:(Array.isArray(answers[q.id])&&answers[q.id].includes(o));i.onchange=()=>{answers[q.id]=q.type==="radio"?o:[...choices.querySelectorAll("input:checked")].map(x=>x.value);};label.append(i,el("span",o));choices.append(label);}validators.push(()=>!q.required||!!choices.querySelector("input:checked"));card.append(choices);}
        else if(q.type==="select"){const s=el("select");const placeholder=el("option","Seleccionar…");placeholder.value="";s.append(placeholder);for(const o of q.options)s.append(el("option",o));s.value=answers[q.id]||"";s.onchange=()=>answers[q.id]=s.value;validators.push(()=>!q.required||!!s.value);card.append(s);}
        else if(q.type==="phone"){const i=el("input");i.type="tel";i.inputMode="numeric";i.autocomplete="tel-national";i.maxLength=10;const country=q.phone?.country==="AR"?"AR":"CO";i.placeholder=country==="CO"?"3XXXXXXXXX":"Código de área y número";i.value=typeof answers[q.id]==="string"?answers[q.id]:"";const row=el("div",null,"lab-phone-row"),hint=el("small",country==="CO"?"10 dígitos, comenzando con 3.":"10 dígitos, código de área y número, sin 0 ni 15.");if(q.phone?.showPrefix)row.append(el("span",country==="CO"?"+57":"+54 9","lab-phone-prefix"));row.append(i);const valid=()=>country==="CO"?/^3[0-9]{9}$/.test(i.value):/^[1-9][0-9]{9}$/.test(i.value);i.oninput=()=>{i.value=i.value.replace(/[^0-9]/g,"").slice(0,10);answers[q.id]=i.value;i.setCustomValidity(i.value&&!valid()?"Número inválido":"");};validators.push(()=>!i.value?!q.required:valid());card.append(row,hint);}
        else if(q.type==="image"){const i=el("input");i.type="file";i.accept="image/png,image/jpeg,image/webp";i.multiple=true;const gallery=el("div",null,"lab-image-gallery"),hint=el("small","Vista previa local: hasta 6 imágenes JPG, PNG o WebP de 5 MB. No se envían ni guardan.");let valid=false;i.onchange=()=>{gallery.replaceChildren();const files=[...i.files];valid=files.length>0&&files.length<=6&&files.every(f=>["image/png","image/jpeg","image/webp"].includes(f.type)&&f.size<=5*1024*1024);if(!valid){hint.textContent="Selecciona hasta 6 imágenes válidas de máximo 5 MB.";return;}hint.textContent=files.length+" imagen(es) seleccionada(s) · solo prueba local.";for(const file of files){const img=el("img");img.alt=file.name;const url=URL.createObjectURL(file);img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;gallery.append(img);}};validators.push(()=>q.required?valid:!i.files.length||valid);card.append(i,hint,gallery);}
        else {const i=el(q.type==="textarea"?"textarea":"input");i.placeholder="Escribe tu respuesta";if(q.type==="textarea")i.rows=3;else i.type="text";i.value=typeof answers[q.id]==="string"?answers[q.id]:"";i.oninput=()=>answers[q.id]=i.value;validators.push(()=>!q.required||!!i.value.trim());card.append(i);}
        const validate=validators.pop();validators.push(()=>validate()?null:{q,card});
        preview.append(card);
      }
      const nav=el("div",null,"lab-actions"),feedback=el("p");feedback.setAttribute("role","alert");nav.append(button("Reiniciar prueba",()=>{previewIndex=0;answers=Object.create(null);drawPreview();}),button("Continuar →",()=>{const invalid=validators.map(fn=>fn()).find(Boolean);if(invalid){const {q,card}=invalid;feedback.textContent=(q.label.trim()||"Pregunta sin título")+": "+(q.type==="phone"?(q.phone?.country==="AR"?"Ingresa 10 dígitos, sin 0 ni 15.":"Ingresa 10 dígitos comenzando con 3."):q.type==="image"?"Selecciona imágenes válidas (hasta 6, máximo 5 MB cada una).":"Completa esta pregunta obligatoria.");card.querySelector("input,textarea,select")?.focus();return;}const route=visible.flatMap(q=>(q.routes||[]).filter(r=>r.option===answers[q.id]))[0];const target=route?.target||section.next||"";previewIndex=target==="end"?sections.length:target?sections.findIndex(s=>s.id===target):previewIndex+1;drawPreview();},"lab-primary"));preview.append(nav,feedback);
    }
    questions.forEach((q,i)=>{
      const panel=el("article",null,"lab-panel lab-question"),heading=el("div",null,"lab-question-head");
      heading.append(el("h4","Pregunta "+(i+1)),el("span",types[q.type],"lab-type-label"));panel.append(heading);
      const title=el("input");title.type="text";title.value=q.label;title.maxLength=300;panel.append(field("Texto de la pregunta",title,()=>q.label=title.value));
      const type=el("select");for(const [key,label] of Object.entries(types)){const o=el("option",label);o.value=key;type.append(o);}type.value=q.type;
      const typeField=field("Tipo de respuesta",type,()=>{q.type=type.value;heading.lastElementChild.textContent=types[q.type];},"Selecciona cómo responderá el usuario.");
      panel.append(typeField);
      const sectionSelect=el("select");for(const s of sections){const o=el("option",s.title);o.value=s.id;sectionSelect.append(o);}sectionSelect.value=q.sectionId;panel.append(field("Sección de la pregunta",sectionSelect,()=>{q.sectionId=sectionSelect.value;normalizeRoutes();dirty=true;render();}));
      const optionsField=el("div",null,"lab-option-editor");
      const routePanel=el("div",null,"lab-actions");
      let routing=(q.routes||[]).length>0;
      const routeToggle=el("input");routeToggle.type="checkbox";routeToggle.checked=routing;
      const routeLabel=el("label",null,"lab-check");routeLabel.append(routeToggle,el("span","Ir a la sección según la respuesta"));routePanel.append(routeLabel);
      const phonePanel=el("div",null,"lab-panel");
      q.phone=q.phone||{country:"CO",showPrefix:false};
      const country=el("select");for(const [id,label] of [["CO","Colombia (+57)"],["AR","Argentina (+54)"]]){const o=el("option",label);o.value=id;country.append(o);}country.value=q.phone.country;
      phonePanel.append(field("País del número móvil",country,()=>{q.phone.country=country.value;delete answers[q.id];}));
      const prefix=el("input");prefix.type="checkbox";prefix.checked=q.phone.showPrefix;const prefixLabel=el("label",null,"lab-check");prefixLabel.append(prefix,el("span","Mostrar prefijo internacional"));prefix.onchange=()=>{q.phone.showPrefix=prefix.checked;mark();};phonePanel.append(prefixLabel);
      function drawOptions(){optionsField.replaceChildren();optionsField.hidden=!choiceType(q.type);routePanel.hidden=!routeType(q.type);phonePanel.hidden=q.type!=="phone";if(!choiceType(q.type))return;optionsField.append(el("h4","Opciones de respuesta"));
        q.options.forEach((option,j)=>{const row=el("div",null,"lab-option-row"),input=el("input");input.type="text";input.value=option;input.maxLength=160;input.placeholder="Opción "+(j+1);input.setAttribute("aria-label","Opción "+(j+1));input.addEventListener("input",()=>{const old=q.options[j];q.options[j]=input.value;for(const r of q.routes)if(r.option===old)r.option=input.value;delete answers[q.id];mark();});row.append(input);
          if(routing&&routeType(q.type)){const target=el("select");targetOptions(target,sections.findIndex(s=>s.id===q.sectionId));target.options[0].textContent="Usar destino de la sección";target.setAttribute("aria-label","Destino de opción "+(j+1));target.value=q.routes.find(r=>r.option===q.options[j])?.target||"";target.onchange=()=>{q.routes=q.routes.filter(r=>r.option!==q.options[j]);if(target.value)q.routes.push({option:q.options[j],target:target.value});mark();};row.append(target);}
          row.append(button("×",()=>{const old=q.options[j];q.options.splice(j,1);q.routes=q.routes.filter(r=>r.option!==old);delete answers[q.id];drawOptions();mark();},"lab-remove"));optionsField.append(row);
        });optionsField.append(button("+ Agregar opción",()=>{if(q.options.length>=30){status("Máximo 30 opciones.");return;}let n=q.options.length+1;while(q.options.includes("Opción "+n))n++;q.options.push("Opción "+n);drawOptions();mark();}));
      }
      routeToggle.onchange=()=>{routing=routeToggle.checked;if(!routing)q.routes=[];drawOptions();mark();};
      type.addEventListener("change",()=>{delete answers[q.id];normalizeRoutes();drawOptions();drawPreview();});panel.append(routePanel,optionsField,phonePanel);drawOptions();
      const required=el("input");required.type="checkbox";required.checked=q.required;const req=el("label",null,"lab-check");req.append(required,el("span","Pregunta obligatoria"));required.addEventListener("change",()=>{q.required=required.checked;mark();});panel.append(req);
      const actions=el("div",null,"lab-actions");
      const up=button("↑ Subir",()=>{if(i>0){[questions[i-1],questions[i]]=[questions[i],questions[i-1]];dirty=true;render();}});up.disabled=i===0;
      const down=button("↓ Bajar",()=>{if(i<questions.length-1){[questions[i+1],questions[i]]=[questions[i],questions[i+1]];dirty=true;render();}});down.disabled=i===questions.length-1;
      actions.append(up,down,button("Quitar pregunta",()=>{if(window.confirm("¿Quitar esta pregunta del laboratorio?")){questions.splice(i,1);dirty=true;render();}},"lab-remove"));panel.append(actions);editor.append(panel);
    });
    if(!questions.length)editor.append(el("p","Todavía no hay preguntas."));
    host.append(preview);drawPreview();
    const footer=el("div",null,"lab-footer");
    const add=button("+ Agregar pregunta",()=>{if(questions.length>=50){status("Máximo 50 preguntas.");return;}questions.push({id:crypto.randomUUID(),label:"Nueva pregunta",type:"text",required:false,options:[],sectionId:sections[0].id,routes:[]});dirty=true;render();host.querySelector(".lab-question:last-child input")?.focus();});
    const save=button("Guardar borrador",async()=>{
      if(!dirty&&revision>0){status("Borrador guardado · Versión "+revision);return;}
      if(!name.trim()||sections.some(s=>!s.title.trim())||questions.some(q=>!q.label.trim()||q.options.some(o=>!o.trim())||new Set(q.options.map(o=>o.trim())).size!==q.options.length)){status("Completa el título, las preguntas y las opciones antes de guardar.");return;}
      saving=true;save.disabled=add.disabled=true;const controls=[...host.querySelectorAll("input,textarea,select,button")].filter(x=>!x.disabled);controls.forEach(x=>x.disabled=true);status("Guardando configuración…");
      try{const lab=await request("save",{lab:{name,sections,questions},expectedRevision:revision});revision=lab.revision;name=lab.name;normalize(lab);dirty=false;render("Borrador guardado correctamente · Versión "+revision);window.dispatchEvent(new CustomEvent("fibrazo:lab-saved",{detail:{name,revision}}));}
      catch(e){status(e.message==="LAB_VERSION_CONFLICT"?"Hay una versión más reciente. Copia tus cambios antes de recargar.":"No guardado: "+e.message);}
      finally{saving=false;save.disabled=add.disabled=false;controls.forEach(x=>x.disabled=false);}
    },"lab-primary");
    const test=button("Probar formulario",()=>{if(!name.trim()||sections.some(s=>!s.title.trim())||questions.some(q=>!q.label.trim()||(choiceType(q.type)&&(!q.options.length||q.options.some(o=>!o.trim())||new Set(q.options.map(o=>o.trim())).size!==q.options.length)))){status("Completa los títulos y opciones para probar.");return;}testMode=true;previewIndex=0;answers=Object.create(null);drawPreview();preview.classList.add("lab-test-overlay");preview.scrollIntoView({block:"start"});},"lab-secondary");
    test.dataset.labTest="1";footer.append(add,test,save);host.append(footer,footerStatus);const bottom=el("p","Los cambios se conservan al guardar. La vista previa no registra respuestas.","lab-hint");host.append(bottom);
  }
  open.addEventListener("click",async e=>{
    e.preventDefault();e.stopPropagation();if(loading||saving)return;host.hidden=false;if(loaded){host.scrollIntoView({block:"nearest"});return;}loading=true;open.disabled=true;host.textContent="Cargando…";
    try{const lab=await request("read");revision=lab?.revision||0;name=lab?.name||"Formulario prueba";normalize(lab);loaded=true;render();}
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
  window.FIBRAZO_OPEN_BUILDER=(mode="edit")=>{
    if(!allowed())return;
    const u=user(),id=String(u.uid||u.email);
    if(owner!==id){clear();owner=id;}
    if(!lab){lab=window.FIBRAZO_FORM_LAB({standalone:true,token:async()=>{if(!allowed()||String(user()?.uid||user()?.email)!==owner)throw Error("AUTH_REQUIRED");return user().getIdToken();}});host.append(lab);}
    if(!dialog.open)dialog.showModal();if(mode==="test"){const startTest=()=>{const b=lab?.querySelector("[data-lab-test]");if(b){b.click();return true;}return false;};if(!startTest()){const obs=new MutationObserver(()=>{if(!dialog.open||startTest())obs.disconnect();});obs.observe(host,{childList:true,subtree:true});setTimeout(()=>obs.disconnect(),15000);}}
  };
  window.addEventListener("fibrazo:access-ready",()=>{if(!allowed()||(owner&&String(user()?.uid||user()?.email)!==owner))clear();});
  window.firebase?.auth?.().onAuthStateChanged(u=>{if(!u||(owner&&String(u.uid||u.email)!==owner))clear();});
})();
