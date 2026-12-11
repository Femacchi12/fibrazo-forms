window.FIBRAZO_FORM_LAB=({token})=>{
  const root=document.createElement("section");root.className="admin-form-card";root.innerHTML='<h3>Formulario prueba</h3><p>Laboratorio privado · no envía respuestas ni afecta indicadores.</p><button type="button" class="primary-button" data-open>Editar formulario prueba</button><div data-editor hidden></div>';
  const host=root.querySelector("[data-editor]");let revision=0,questions=[],loaded=false;
  const el=(tag,text)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;return x;};
  const button=(text,fn)=>{const b=el("button",text);b.type="button";b.className="secondary-button";b.onclick=fn;return b;};
  const request=async(action,extra={})=>{const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await token()},body:JSON.stringify({labAction:action,...extra})});const j=await r.json();if(!r.ok)throw Error(j.error||"Error del laboratorio");return j.lab;};
  function render(){
    host.replaceChildren();
    const notice=el("p","Versión "+revision+" · Cambios locales hasta guardar.");host.append(notice);
    const editor=el("div"),preview=el("div");preview.className="nested-config";
    function drawPreview(){
      preview.replaceChildren(el("h3","Vista previa — Formulario prueba"));
      for(const q of questions){
        const card=el("div");card.className="field-card";card.append(el("h4",q.label+(q.required?" *":"")));
        if(q.type==="radio"||q.type==="checkbox"){for(const o of q.options){const label=el("label");label.className="choice";const i=el("input");i.type=q.type;i.name="lab-preview-"+q.id;label.append(i,document.createTextNode(o));card.append(label);}}
        else if(q.type==="select"){const s=el("select");s.append(el("option","Seleccionar…"));for(const o of q.options)s.append(el("option",o));card.append(s);}
        else {const i=el(q.type==="textarea"?"textarea":"input");card.append(i);}
        preview.append(card);
      }
    }
    function field(label,control,fn){const l=el("label",label);l.style.display="block";l.append(control);control.addEventListener("input",()=>{fn();drawPreview();});return l;}
    questions.forEach((q,i)=>{
      const panel=el("div");panel.className="nested-config";panel.append(el("h4","Pregunta "+(i+1)));
      const title=el("input");title.value=q.label;title.maxLength=300;panel.append(field("Texto",title,()=>q.label=title.value));
      const type=el("select");for(const t of ["text","textarea","radio","checkbox","select"]){const o=el("option",t);o.value=t;type.append(o);}type.value=q.type;panel.append(field("Tipo",type,()=>q.type=type.value));
      const required=el("input");required.type="checkbox";required.checked=q.required;panel.append(field("Obligatoria",required,()=>q.required=required.checked));
      const opts=el("textarea");opts.value=q.options.join("\n");panel.append(field("Opciones (una por línea)",opts,()=>q.options=opts.value.split("\n").map(x=>x.trim()).filter(Boolean)));
      panel.append(button("↑ Subir",()=>{if(i>0){[questions[i-1],questions[i]]=[questions[i],questions[i-1]];render();}}),button("↓ Bajar",()=>{if(i<questions.length-1){[questions[i+1],questions[i]]=[questions[i],questions[i+1]];render();}}),button("Quitar",()=>{questions.splice(i,1);render();}));editor.append(panel);
    });
    host.append(editor,button("Agregar pregunta",()=>{questions.push({id:crypto.randomUUID(),label:"Nueva pregunta",type:"text",required:false,options:[]});render();}));
    const save=button("Guardar formulario prueba",async()=>{save.disabled=true;try{const lab=await request("save",{lab:{questions},expectedRevision:revision});revision=lab.revision;questions=lab.questions;render();}catch(e){notice.textContent=e.message==="LAB_VERSION_CONFLICT"?"Hay una versión más reciente. Copia tus cambios antes de recargar.":"No guardado: "+e.message;}finally{save.disabled=false;}});
    host.append(save,preview);drawPreview();
  }
  root.querySelector("[data-open]").onclick=async()=>{host.hidden=false;if(loaded)return;host.textContent="Cargando…";try{const lab=await request("read");revision=lab?.revision||0;questions=lab?.questions||[{id:"q1",label:"Pregunta de prueba",type:"radio",required:false,options:["Sí","No"]}];loaded=true;render();}catch(e){host.textContent="No se pudo cargar: "+e.message;}};
  return root;
};
