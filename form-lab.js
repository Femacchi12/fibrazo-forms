window.FIBRAZO_FORM_LAB=({token,standalone=false})=>{
  const root=document.createElement("section");root.className="admin-form-card fz-lab";
  root.innerHTML='<div class="lab-heading"><div><span class="lab-kicker">LABORATORIO PRIVADO</span><h3>Formulario prueba</h3><p>No envía respuestas ni afecta indicadores.</p></div><button type="button" class="lab-primary" data-open>Editar formulario prueba</button></div><div data-editor hidden></div>';
  const host=root.querySelector("[data-editor]"),open=root.querySelector("[data-open]");
  let labSlot="general",revision=0,name="Formulario prueba",nameFormat=[],sections=[{id:"s1",title:"Sección 1",next:""}],questions=[],loaded=false,loading=false,dirty=false,saving=false;
  const types={text:"Texto corto",textarea:"Texto largo",letters:"Solo texto (letras)",email:"Correo electrónico",number:"Número",radio:"Selección única",checkbox:"Selección múltiple",select:"Lista desplegable",image:"Carga de imágenes",phone:"Número de teléfono móvil"};
  const numberRules={any:"Cualquier número",between:"Entre (incluye límites)",gt:"Mayor que",gte:"Mayor o igual que",lt:"Menor que",lte:"Menor o igual que"};
  function numericConfig(q){return q.numeric||{rule:"any",whole:false};}
  function numericConfigValid(n){return Object.hasOwn(numberRules,n.rule)&&(n.rule==="any"||typeof n.a==="number"&&Number.isFinite(n.a))&&(n.rule!=="between"||typeof n.b==="number"&&Number.isFinite(n.b)&&n.a<=n.b);}
  function numericValueValid(value,n){if(!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value.trim())||!numericConfigValid(n))return false;const x=Number(value.trim().replace(",","."));return Number.isFinite(x)&&(!n.whole||Number.isInteger(x))&&({any:()=>true,between:()=>x>=n.a&&x<=n.b,gt:()=>x>n.a,gte:()=>x>=n.a,lt:()=>x<n.a,lte:()=>x<=n.a}[n.rule]());}
  function numericHint(n){if(!numericConfigValid(n))return "Configura límites numéricos válidos.";return (n.whole?"Número entero":"Número")+({any:"",between:" entre "+n.a+" y "+n.b,gt:" mayor que "+n.a,gte:" mayor o igual que "+n.a,lt:" menor que "+n.a,lte:" menor o igual que "+n.a}[n.rule])+".";}
  const choiceType=t=>["radio","checkbox","select"].includes(t);
  const routeType=choiceType;
  const normalize=lab=>{nameFormat=lab?.nameFormat||[];sections=lab?.sections?.length?lab.sections:[{id:"s1",title:"Sección 1",next:""}];questions=(lab?.questions||[{id:"q1",label:"Pregunta de prueba",type:"radio",required:false,options:["Sí","No"]}]).map(q=>({...q,sectionId:sections.some(s=>s.id===q.sectionId)?q.sectionId:sections[0].id,routes:q.routes||[],phone:q.phone||{country:"CO",showPrefix:false},labelFormat:q.labelFormat||[],optionFormats:q.options.map((_,i)=>q.optionFormats?.[i]||[])}));};
  let previewIndex=0,answers=Object.create(null),testMode=false;
  let activeSectionId="",activeQuestionId="";
  const collapsed=new Set(),routingEnabled=new Set();
  let indexCollapsed=false;
  const orderedQuestions=()=>sections.flatMap(s=>questions.filter(q=>q.sectionId===s.id));
  const emojiChoices=["😀","😊","🙂","👍","👎","✅","❌","⚠️","⭐","❤️","💚","🎉","📍","🏠","🏢","📞","📧","👤","👥","📝","📋","📅","⏰","📷","📎","💬","💡","🌐","📶","🚀","💰","🔧","🔍","🎯","📊","➡️","🇨🇴","🇦🇷"];
  let closeEmoji=()=>{};
  root.addEventListener("pointerdown",e=>{if(!e.target.closest(".lab-emoji-wrap"))closeEmoji();});
  function normalizeRoutes(){for(const [i,s] of sections.entries())if(s.next&&s.next!=="end"&&sections.findIndex(x=>x.id===s.next)<=i)s.next="";for(const q of questions){const i=sections.findIndex(s=>s.id===q.sectionId);q.routes=(q.routes||[]).filter(r=>routeType(q.type)&&q.options.includes(r.option)&&(r.target==="end"||sections.findIndex(s=>s.id===r.target)>i));}}
  function routeName(id){if(id==="end")return "Finalizar formulario";const i=sections.findIndex(s=>s.id===id);return i<0?"Finalizar formulario":"Sección "+(i+1)+" · "+(sections[i].title.trim()||"Sin título");}
  function defaultTarget(source){const i=sections.findIndex(s=>s.id===source);return sections[i]?.next||sections[i+1]?.id||"end";}
  function refreshRouteLabels(root){root.querySelectorAll("select[data-route-source]").forEach(select=>{const idx=sections.findIndex(s=>s.id===select.dataset.routeSource);for(const o of select.options){if(!o.value)o.textContent=select.dataset.routeMode==="answer"?"Usar destino de la sección → "+routeName(defaultTarget(select.dataset.routeSource)):"Siguiente sección → "+routeName(sections[idx+1]?.id||"end");else if(o.value!=="end")o.textContent="Ir a "+routeName(o.value);}});}
  function targetOptions(select,source,answer=false){select.dataset.routeSource=sections[source].id;select.dataset.routeMode=answer?"answer":"section";for(const s of [{id:"",title:""},...sections.slice(source+1),{id:"end",title:"Finalizar formulario"}]){const o=el("option",s.title);o.value=s.id;select.append(o);}refreshRouteLabels({querySelectorAll:()=>[select]});}
  const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
  // Formatting is stored as non-overlapping UTF-16 ranges [start,end,mask].
  // Only B/I/U bits are supported; text remains plain for validation and routing.
  const formatMasks=(text,runs)=>{
    const masks=Array(text.length).fill(0);
    for(const r of Array.isArray(runs)?runs:[])if(Array.isArray(r)&&r.length===3&&Number.isInteger(r[0])&&Number.isInteger(r[1])&&Number.isInteger(r[2])&&r[0]>=0&&r[1]<=text.length&&r[0]<r[1]&&r[2]>=1&&r[2]<=7)masks.fill(r[2],r[0],r[1]);
    return masks;
  };
  const formatRuns=masks=>{
    const runs=[];for(let i=0;i<masks.length;){const mask=masks[i];let end=i+1;while(end<masks.length&&masks[end]===mask)end++;if(mask)runs.push([i,end,mask]);i=end;}return runs;
  };
  const rich=(node,text,runs)=>{
    node.replaceChildren();const masks=formatMasks(text,runs);
    for(let i=0;i<text.length;){const mask=masks[i];let end=i+1;while(end<text.length&&masks[end]===mask)end++;const part=text.slice(i,end);
      if(mask){const span=el("span",part);if(mask&1)span.style.fontWeight="700";if(mask&2)span.style.fontStyle="italic";if(mask&4)span.style.textDecoration="underline";node.append(span);}
      else node.append(document.createTextNode(part));i=end;
    }return node;
  };
  function routeForSection(visible,values){
    // First question in display order; within checkboxes, first option in option order.
    for(const q of visible){
      if(!routeType(q.type))continue;
      const selected=Array.isArray(values[q.id])?values[q.id]:[values[q.id]];
      for(const option of q.options){if(!selected.includes(option))continue;const route=(q.routes||[]).find(r=>r.option===option&&r.target);if(route)return route;}
    }return null;
  }
  const button=(text,fn,cls="lab-secondary")=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();if(!saving)fn();});return b;};
  const request=async(action,extra={})=>{const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await token()},body:JSON.stringify({labAction:action,labSlot,...extra})});const j=await r.json();if(!r.ok)throw Error(j.error||"Error del laboratorio");return j.lab;};
  function render(message=""){
    closeEmoji();host.replaceChildren();host.className="lab-editor";
    if(!sections.some(s=>s.id===activeSectionId))activeSectionId=sections[0].id;
    if(!questions.some(q=>q.id===activeQuestionId&&q.sectionId===activeSectionId))activeQuestionId="";
    rich(root.querySelector(".lab-heading h3"),name||"Formulario sin título",nameFormat);
    const notice=el("p","","lab-status");notice.setAttribute("role","status");
    const footerStatus=el("p","","lab-status lab-footer-status");footerStatus.setAttribute("role","status");
    const status=msg=>{const text=msg||("Versión "+revision+" · "+(dirty?"Cambios sin guardar":"Sin cambios pendientes"));notice.textContent=text;footerStatus.textContent=text;};
    status(message);host.append(notice);
    const switcher=el("div",null,"lab-draft-switch"),draft=el("select");
    for(const [id,label] of [["general","Formulario prueba"],["social","Impacto Social · Inscripción de colegios"]]){const o=el("option",label);o.value=id;draft.append(o);}draft.value=labSlot;
    draft.setAttribute("aria-label","Borrador de laboratorio");
    draft.onchange=async()=>{const changed=draft.value;if(dirty&&!window.confirm("¿Descartar los cambios sin guardar de este borrador?")){draft.value=labSlot;return;}const prev=labSlot;labSlot=changed;saving=true;const controls=[...host.querySelectorAll("input,textarea,select,button")].filter(x=>!x.disabled);controls.forEach(x=>x.disabled=true);
      try{const lab=await request("read");revision=lab?.revision||0;name=lab?.name||(labSlot==="social"?"Impacto Social · prueba":"Formulario prueba");normalize(lab);dirty=false;activeSectionId="";activeQuestionId="";collapsed.clear();routingEnabled.clear();testMode=false;previewIndex=0;answers=Object.create(null);render();}
      catch(e){labSlot=prev;draft.value=prev;status("No se pudo abrir el borrador: "+e.message);}finally{saving=false;controls.forEach(x=>x.disabled=false);}
    };switcher.append(el("label","Borrador privado"),draft);host.append(switcher);
    const information=el("section",null,"lab-panel lab-information");information.append(el("h4","Información general","lab-kicker"));
    const editor=el("section",null,"lab-panel lab-questions-workspace"),groups=el("div",null,"lab-question-list"),preview=el("section",null,"lab-preview lab-panel");
    const summaries=new Map(),sectionGroups=new Map(),questionPanels=new Map(),toolbarTitle=el("strong"),toolbarQuestion=el("small");
    let duplicateBtn;
    function mark(){dirty=true;status();refreshQuestionSummaries();drawPreview();}
    function refreshQuestionSummaries(){
      for(const q of questions){const summary=questionPanels.get(q.id)?.querySelector(".lab-question-summary");if(!summary)continue;
        rich(summary.querySelector(".lab-question-summary-title"),q.label||"Pregunta sin título",q.labelFormat);
        const note=summary.querySelector(".lab-question-summary-note");
        note.textContent=[q.required?"Obligatoria":"",q.routes?.length?"Salto configurado":""].filter(Boolean).join(" · ");note.hidden=!note.textContent;
      }
    }
    function emojiField(control,label,format){
      const wrapper=el("div",null,"lab-emoji-wrap"),picker=el("div",null,"lab-emoji-picker"),tools=el("div",null,"lab-format-tools"),formatted=el("div",null,"lab-formatted-text");
      let previous=control.value,masks=formatMasks(previous,format?.get()),typingMask=null,start=null,end=null,beforeEdit=null;
      const remember=()=>{start=control.selectionStart;end=control.selectionEnd;};
      const atCaret=()=>typingMask??(masks[Math.max(0,(control.selectionStart||0)-1)]||0);
      const buttons=[];
      const showFormat=()=>{
        const runs=formatRuns(masks);formatted.hidden=!runs.length;
        if(runs.length)rich(formatted,control.value,runs);
        const a=control.selectionStart??0,b=control.selectionEnd??a;
        for(const [bit,btn] of buttons)btn.setAttribute("aria-pressed",String(b>a?masks.slice(a,b).every(v=>v&bit):!!(atCaret()&bit)));
      };
      const writeFormat=()=>{format?.set(formatRuns(masks));showFormat();};
      control.addEventListener("beforeinput",e=>{beforeEdit={start:control.selectionStart,end:control.selectionEnd,type:e.inputType};});
      control.addEventListener("input",()=>{
        const next=control.value;let left=0,right=0;
        while(left<previous.length&&left<next.length&&previous[left]===next[left])left++;
        while(right<previous.length-left&&right<next.length-left&&previous[previous.length-1-right]===next[next.length-1-right])right++;
        // Prefer the browser's actual edit range over ambiguous repeated-character diffs.
        if(beforeEdit&&Number.isInteger(beforeEdit.start)&&Number.isInteger(beforeEdit.end)){
          let a=beforeEdit.start,b=beforeEdit.end;
          if(a===b&&next.length<previous.length&&beforeEdit.type?.startsWith("delete")){
            const removed=previous.length-next.length;if(beforeEdit.type.endsWith("Backward"))a=Math.max(0,a-removed);else b=Math.min(previous.length,b+removed);
          }
          const insertedLength=next.length-(previous.length-(b-a));
          if(insertedLength>=0&&next.slice(0,a)===previous.slice(0,a)&&next.slice(a+insertedLength)===previous.slice(b)){left=a;right=previous.length-b;}
        }beforeEdit=null;
        const inserted=next.length-left-right,mask=typingMask??(masks[Math.max(0,left-1)]||0);
        masks=[...masks.slice(0,left),...Array(inserted).fill(mask),...(right?masks.slice(-right):[])];previous=next;remember();writeFormat();
      });
      control.addEventListener("select",()=>{remember();showFormat();});
      control.addEventListener("keyup",e=>{if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key))typingMask=null;remember();showFormat();});
      control.addEventListener("pointerup",()=>{typingMask=null;remember();showFormat();});control.addEventListener("blur",remember);
      if(format){
        for(const [bit,glyph,title] of [[1,"B","Negrita"],[2,"I","Cursiva"],[4,"U","Subrayado"]]){
          const btn=button(glyph,()=>{
            const a=start??control.selectionStart??control.value.length,b=end??a;
            if(b>a){const all=masks.slice(a,b).every(v=>v&bit);for(let k=a;k<b;k++)masks[k]=all?masks[k]&~bit:masks[k]|bit;typingMask=null;writeFormat();format.changed?.();mark();}
            else{typingMask=atCaret()^bit;showFormat();}
            control.focus();control.setSelectionRange(a,b);remember();showFormat();
          },"lab-format-button");
          btn.dataset.formatBit=String(bit);btn.title=title;btn.setAttribute("aria-label",title+" en "+label);btn.addEventListener("pointerdown",e=>{remember();e.preventDefault();});buttons.push([bit,btn]);tools.append(btn);
        }
        formatted.setAttribute("aria-label","Vista del texto con formato");
      }
      picker.hidden=true;picker.id="emoji-"+crypto.randomUUID();picker.setAttribute("role","group");picker.setAttribute("aria-label","Elegir emoji");
      const toggle=button("😊",()=>{if(!picker.hidden){closeEmoji();return;}closeEmoji();picker.hidden=false;toggle.setAttribute("aria-expanded","true");closeEmoji=()=>{picker.hidden=true;toggle.setAttribute("aria-expanded","false");};},"lab-emoji-toggle");
      toggle.setAttribute("aria-label","Agregar emoji a "+label);toggle.title="Agregar emoji";toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-controls",picker.id);
      toggle.addEventListener("pointerdown",e=>{remember();e.preventDefault();});
      emojiChoices.forEach(emoji=>{const choice=button(emoji,()=>{
        const a=start??control.value.length,b=end??a;
        if(control.maxLength>=0&&control.value.length-(b-a)+emoji.length>control.maxLength){status("El texto alcanzó el máximo de caracteres.");return;}
        beforeEdit={start:a,end:b,type:"insertText"};control.setRangeText(emoji,a,b,"end");control.dispatchEvent(new Event("input",{bubbles:true}));closeEmoji();control.focus();remember();
      },"lab-emoji-choice");choice.setAttribute("aria-label","Insertar "+emoji);picker.append(choice);});
      wrapper.addEventListener("keydown",e=>{if(e.key==="Escape"&&!picker.hidden){e.preventDefault();e.stopPropagation();closeEmoji();toggle.focus();}});
      tools.append(toggle);wrapper.append(control,tools,picker);if(format)wrapper.append(formatted);showFormat();return wrapper;
    }
    function field(title,control,fn,help,emoji=false,format=null){
      const l=el("div",null,"lab-field"),label=el("label",title);control.id="lab-field-"+crypto.randomUUID();label.htmlFor=control.id;
      l.append(label,emoji?emojiField(control,title,format):control);if(help)l.append(el("small",help));
      control.addEventListener("input",()=>{fn();mark();});return l;
    }
    const formTitle=el("input");formTitle.type="text";formTitle.value=name;formTitle.maxLength=160;
    information.append(field("Título del formulario",formTitle,()=>{name=formTitle.value;rich(root.querySelector(".lab-heading h3"),name||"Formulario sin título",nameFormat);},null,true,{get:()=>nameFormat,set:v=>nameFormat=v,changed:()=>rich(root.querySelector(".lab-heading h3"),name||"Formulario sin título",nameFormat)}));
    host.append(information);
    const sectionPanel=el("section",null,"lab-panel lab-section-index");
    const sectionIndexHead=el("div",null,"lab-index-head");sectionIndexHead.append(el("h4","Secciones del formulario","lab-kicker"));
    const indexToggle=button(indexCollapsed?"Ver índice":"Ocultar índice",()=>{indexCollapsed=!indexCollapsed;indexList.hidden=indexCollapsed;indexToggle.textContent=indexCollapsed?"Ver índice":"Ocultar índice";indexToggle.setAttribute("aria-expanded",String(!indexCollapsed));},"lab-link");
    indexToggle.setAttribute("aria-expanded",String(!indexCollapsed));sectionIndexHead.append(indexToggle);sectionPanel.append(sectionIndexHead);
    const indexList=el("div",null,"lab-index-list");indexList.hidden=indexCollapsed;sectionPanel.append(indexList);
    function sectionName(s){return s.title.trim()||"Sección sin título";}
    function syncSelection(){
      const current=sections.find(s=>s.id===activeSectionId)||sections[0];
      toolbarTitle.textContent=sectionName(current);
      const currentQuestion=questions.find(q=>q.id===activeQuestionId&&q.sectionId===current.id);
      toolbarQuestion.textContent=currentQuestion?"Pregunta "+(orderedQuestions().indexOf(currentQuestion)+1):"Sección "+(sections.indexOf(current)+1)+" de "+sections.length;
      if(duplicateBtn)duplicateBtn.disabled=!currentQuestion||questions.length>=120;
      for(const [id,row] of summaries){if(id===activeSectionId)row.setAttribute("aria-current","true");else row.removeAttribute("aria-current");}
      for(const [id,group] of sectionGroups)group.classList.toggle("is-active",id===activeSectionId);
      for(const [id,panel] of questionPanels){
        const active=id===activeQuestionId;panel.classList.toggle("is-active",active);
        panel.querySelector(".lab-question-details").hidden=!active;if(!active){const menu=panel.querySelector(".lab-question-menu");if(menu)menu.open=false;}
        panel.querySelector(".lab-question-summary").setAttribute("aria-expanded",String(active));
      }
    }
    function selectSection(id,questionId=""){activeSectionId=id;activeQuestionId=questionId;syncSelection();}
    function expandSection(id){collapsed.delete(id);const group=sectionGroups.get(id);if(group){group.querySelector(".lab-section-content").hidden=false;group.querySelector(".lab-section-toggle").setAttribute("aria-expanded","true");}}
    function goToSection(id,questionId="",focus=false){
      expandSection(id);selectSection(id,questionId);
      const target=questionId?questionPanels.get(questionId):sectionGroups.get(id);
      if(target){target.scrollIntoView({block:"start",behavior:"auto"});if(focus)target.querySelector("input[type=text]")?.focus({preventScroll:true});}
    }
    function updateSectionTitle(s){
      const label=summaries.get(s.id)?.querySelector(".lab-index-name");if(label)rich(label,s.title||"Sección sin título",s.titleFormat);
      host.querySelectorAll("option[data-section-title]").forEach(o=>{if(o.dataset.sectionTitle===s.id)o.textContent=sectionName(s);});
      refreshRouteLabels(host);syncSelection();
    }
    function addSection(){
      if(sections.length>=20){status("Máximo 20 secciones.");return;}
      const newSection={id:crypto.randomUUID(),title:"Sección "+(sections.length+1),next:""};sections.push(newSection);activeSectionId=newSection.id;activeQuestionId="";dirty=true;render();
      host.querySelector('[data-lab-section="'+newSection.id+'"] input[type=text]')?.focus();
    }
    function addQuestion(sectionId,afterId=""){
      if(questions.length>=120){status("Máximo 120 preguntas.");return;}
      const q={id:crypto.randomUUID(),label:"Nueva pregunta",type:"text",required:false,options:[],labelFormat:[],optionFormats:[],sectionId,routes:[],phone:{country:"CO",showPrefix:false}};
      const after=questions.findIndex(x=>x.id===afterId&&x.sectionId===sectionId);
      if(after>=0)questions.splice(after+1,0,q);else questions.push(q);
      collapsed.delete(sectionId);activeSectionId=sectionId;activeQuestionId=q.id;dirty=true;render();
      host.querySelector('[data-lab-question="'+q.id+'"] input[type=text]')?.focus();
    }
    function duplicateQuestion(){
      const original=questions.find(q=>q.id===activeQuestionId&&q.sectionId===activeSectionId);
      if(!original||questions.length>=120)return;
      const q={...original,id:crypto.randomUUID(),options:[...original.options],labelFormat:structuredClone(original.labelFormat||[]),optionFormats:structuredClone(original.optionFormats||[]),routes:original.routes.map(r=>({...r})),phone:{...original.phone},numeric:original.numeric?{...original.numeric}:undefined};
      if(routingEnabled.has(original.id))routingEnabled.add(q.id);
      questions.splice(questions.indexOf(original)+1,0,q);activeQuestionId=q.id;collapsed.delete(q.sectionId);dirty=true;render();
      host.querySelector('[data-lab-question="'+q.id+'"] input[type=text]')?.focus();
    }
    sections.forEach((section,i)=>{
      const count=questions.filter(q=>q.sectionId===section.id).length;
      const row=button("",()=>goToSection(section.id),"lab-index-row");row.dataset.labIndex=section.id;
      row.append(el("span",String(i+1).padStart(2,"0"),"lab-index-number"),rich(el("span",null,"lab-index-name"),section.title||"Sección sin título",section.titleFormat),el("small",count+" "+(count===1?"pregunta":"preguntas"),"lab-index-count"),el("span","→","lab-index-arrow"));
      summaries.set(section.id,row);indexList.append(row);
    });
    sectionPanel.append(button("+ Agregar sección",addSection,"lab-link lab-add-section"));host.append(sectionPanel);
    editor.append(el("h4","Preguntas del formulario","lab-kicker"));
    const workGrid=el("div",null,"lab-workspace-grid"),toolbar=el("aside",null,"lab-context-tools");toolbar.setAttribute("aria-label","Acciones de edición");
    toolbar.append(el("span","EDITANDO","lab-kicker"),toolbarTitle,toolbarQuestion);
    const toolbarAdd=button("+ Pregunta",()=>addQuestion(activeSectionId,activeQuestionId),"lab-tool lab-tool-primary");
    const toolbarSection=button("+ Sección",addSection,"lab-tool");
    duplicateBtn=button("Duplicar pregunta",duplicateQuestion,"lab-tool");
    toolbar.append(toolbarAdd,toolbarSection,duplicateBtn);
    workGrid.append(groups,toolbar);editor.append(workGrid);host.append(editor);
    sections.forEach((section,i)=>{
      const group=el("article",null,"lab-section-group");group.dataset.labSection=section.id;sectionGroups.set(section.id,group);
      const head=el("div",null,"lab-section-heading"),count=questions.filter(q=>q.sectionId===section.id).length;
      const toggle=button("",()=>{
        if(collapsed.has(section.id)){expandSection(section.id);selectSection(section.id);}
        else{collapsed.add(section.id);group.querySelector(".lab-section-content").hidden=true;toggle.setAttribute("aria-expanded","false");selectSection(section.id);}
      },"lab-section-toggle");
      toggle.append(el("span","Sección "+(i+1)+" de "+sections.length,"lab-section-tab"),el("small",count+" "+(count===1?"pregunta":"preguntas")),el("span","⌄","lab-section-chevron"));
      toggle.setAttribute("aria-expanded",String(!collapsed.has(section.id)));
      head.append(toggle);
      if(sections.length>1)head.append(button("Quitar sección",()=>{
        if(questions.some(q=>q.sectionId===section.id)){status("Mueve primero las preguntas de esta sección.");return;}
        if(!window.confirm("¿Quitar esta sección y sus rutas de llegada?"))return;
        sections.splice(i,1);collapsed.delete(section.id);normalizeRoutes();previewIndex=0;dirty=true;render();
      },"lab-text-remove"));
      const body=el("div",null,"lab-section-content");body.hidden=collapsed.has(section.id);
      const title=el("input");title.type="text";title.value=section.title;title.maxLength=160;
      body.append(field("Título de la sección",title,()=>{section.title=title.value;updateSectionTitle(section);},null,true,{get:()=>section.titleFormat,set:v=>section.titleFormat=v,changed:()=>updateSectionTitle(section)}));
      const list=el("div",null,"lab-section-questions");list.dataset.labQuestionList=section.id;body.append(list);
      if(!count)list.append(el("p","Esta sección todavía no tiene preguntas.","lab-empty"));
      body.append(button("+ Agregar pregunta en esta sección",()=>addQuestion(section.id),"lab-link lab-add-question"));
      const next=el("select");targetOptions(next,i);next.value=section.next||"";
      const nextRow=el("div",null,"lab-section-next");nextRow.append(field("Al terminar esta sección",next,()=>{section.next=next.value;refreshRouteLabels(host);}));body.append(nextRow);
      const selectFrom=e=>{if(!e.target.closest(".lab-question")&&!e.target.closest(".lab-context-tools"))selectSection(section.id);};
      group.addEventListener("focusin",selectFrom);group.addEventListener("pointerdown",selectFrom);group.append(head,body);groups.append(group);
    });
    function drawPreview(){
      preview.replaceChildren(el("span",testMode?"PRUEBA DEL FORMULARIO":"VISTA PREVIA","lab-kicker"),rich(el("h3"),name||"Sin título",nameFormat));
      if(testMode){preview.prepend(button("← Volver a editar",()=>{testMode=false;preview.classList.remove("lab-test-overlay");previewIndex=0;answers=Object.create(null);drawPreview();}));}
      if(previewIndex>=sections.length){preview.append(el("p","Fin de la prueba. No se registraron respuestas."),button("Reiniciar prueba",()=>{previewIndex=0;answers=Object.create(null);drawPreview();}));return;}
      const section=sections[previewIndex];const sectionHeading=el("h4","Sección "+(previewIndex+1)+" de "+sections.length+" · ");sectionHeading.append(rich(el("span"),section.title,section.titleFormat));preview.append(sectionHeading);
      const visible=questions.filter(q=>q.sectionId===section.id);
      if(!visible.length)preview.append(el("p","Esta sección no tiene preguntas."));
      const validators=[];
      for(const q of visible){
        const card=el("div",null,"lab-preview-question"),title=el("div",null,"lab-preview-label");card.append(el("span","Pregunta "+(orderedQuestions().indexOf(q)+1),"lab-kicker"));title.append(el("span","•","lab-dot"),rich(el("span"),q.label||"Pregunta sin título",q.labelFormat));if(q.required)title.append(el("span","*","lab-required"));card.append(title);
        if(q.type==="radio"||q.type==="checkbox"){const choices=el("div",null,"lab-choices");for(const o of q.options){const label=el("label",null,"lab-choice");const i=el("input");i.type=q.type;i.name="lab-preview-"+q.id;i.value=o;i.checked=q.type==="radio"?answers[q.id]===o:(Array.isArray(answers[q.id])&&answers[q.id].includes(o));i.onchange=()=>{answers[q.id]=q.type==="radio"?o:[...choices.querySelectorAll("input:checked")].map(x=>x.value);};label.append(i,rich(el("span"),o,q.optionFormats?.[q.options.indexOf(o)]));choices.append(label);}validators.push(()=>!q.required||!!choices.querySelector("input:checked"));card.append(choices);}
        else if(q.type==="select"){const s=el("select");const placeholder=el("option","Seleccionar…");placeholder.value="";s.append(placeholder);for(const o of q.options)s.append(el("option",o));s.value=answers[q.id]||"";const chosen=el("div",null,"lab-formatted-text");const updateChosen=()=>{const idx=q.options.indexOf(s.value);const runs=q.optionFormats?.[idx];chosen.hidden=!runs?.length;if(runs?.length)rich(chosen,s.value,runs);};s.onchange=()=>{answers[q.id]=s.value;updateChosen();};validators.push(()=>!q.required||!!s.value);card.append(s,chosen);updateChosen();}
        else if(q.type==="phone"){const i=el("input");i.type="tel";i.inputMode="numeric";i.autocomplete="tel-national";i.maxLength=10;const country=q.phone?.country==="AR"?"AR":"CO";i.placeholder=country==="CO"?"3XXXXXXXXX":"Código de área y número";i.value=typeof answers[q.id]==="string"?answers[q.id]:"";const row=el("div",null,"lab-phone-row"),hint=el("small",country==="CO"?"10 dígitos, comenzando con 3.":"10 dígitos, código de área y número, sin 0 ni 15.");if(q.phone?.showPrefix)row.append(el("span",country==="CO"?"+57":"+54 9","lab-phone-prefix"));row.append(i);const valid=()=>country==="CO"?/^3[0-9]{9}$/.test(i.value):/^[1-9][0-9]{9}$/.test(i.value);i.oninput=()=>{i.value=i.value.replace(/[^0-9]/g,"").slice(0,10);answers[q.id]=i.value;i.setCustomValidity(i.value&&!valid()?"Número inválido":"");};validators.push(()=>!i.value?!q.required:valid());card.append(row,hint);}
        else if(q.type==="image"){const i=el("input");i.type="file";i.accept="image/png,image/jpeg,image/webp";i.multiple=true;const gallery=el("div",null,"lab-image-gallery"),hint=el("small","Vista previa local: hasta 6 imágenes JPG, PNG o WebP de 5 MB. No se envían ni guardan.");let valid=false;i.onchange=()=>{gallery.replaceChildren();const files=[...i.files];valid=files.length>0&&files.length<=6&&files.every(f=>["image/png","image/jpeg","image/webp"].includes(f.type)&&f.size<=5*1024*1024);if(!valid){hint.textContent="Selecciona hasta 6 imágenes válidas de máximo 5 MB.";return;}hint.textContent=files.length+" imagen(es) seleccionada(s) · solo prueba local.";for(const file of files){const img=el("img");img.alt=file.name;const url=URL.createObjectURL(file);img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;gallery.append(img);}};validators.push(()=>q.required?valid:!i.files.length||valid);card.append(i,hint,gallery);}
        else if(["number","letters","email"].includes(q.type)){const i=el("input");i.type=q.type==="email"?"email":"text";if(q.type==="number")i.inputMode=q.numeric?.whole?"numeric":"decimal";if(q.type==="email")i.autocomplete="email";i.value=typeof answers[q.id]==="string"?answers[q.id]:"";i.placeholder=q.type==="email"?"nombre@ejemplo.com":"Escribe tu respuesta";i.oninput=()=>answers[q.id]=i.value;
          const hint=q.type==="number"?numericHint(numericConfig(q)):q.type==="letters"?"Solo letras, espacios, guiones y apóstrofos.":"Ingresa una dirección de correo válida.";
          validators.push(()=>!i.value.trim()?!q.required:q.type==="number"?numericValueValid(i.value,numericConfig(q)):q.type==="email"?/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value.trim()):/^[\p{L}\p{M}]+(?:[\p{L}\p{M}\s'’\-]*[\p{L}\p{M}])?$/u.test(i.value.trim()));card.append(i,el("small",hint));}
        else {const i=el(q.type==="textarea"?"textarea":"input");i.placeholder="Escribe tu respuesta";if(q.type==="textarea")i.rows=3;else i.type="text";i.value=typeof answers[q.id]==="string"?answers[q.id]:"";i.oninput=()=>answers[q.id]=i.value;validators.push(()=>!q.required||!!i.value.trim());card.append(i);}
        const validate=validators.pop();validators.push(()=>validate()?null:{q,card});
        preview.append(card);
      }
      const nav=el("div",null,"lab-actions"),feedback=el("p");feedback.setAttribute("role","alert");nav.append(button("Reiniciar prueba",()=>{previewIndex=0;answers=Object.create(null);drawPreview();}),button("Continuar →",()=>{const invalid=validators.map(fn=>fn()).find(Boolean);if(invalid){const {q,card}=invalid;feedback.textContent=(q.label.trim()||"Pregunta sin título")+": "+(q.type==="phone"?(q.phone?.country==="AR"?"Ingresa 10 dígitos, sin 0 ni 15.":"Ingresa 10 dígitos comenzando con 3."):q.type==="image"?"Selecciona imágenes válidas (hasta 6, máximo 5 MB cada una)." :q.type==="number"?numericHint(numericConfig(q)):q.type==="email"?"Ingresa un correo válido.":q.type==="letters"?"Ingresa solo letras.":"Completa esta pregunta obligatoria.");card.querySelector("input,textarea,select")?.focus();return;}const route=routeForSection(visible,answers);const target=route?.target||section.next||"";previewIndex=target==="end"?sections.length:target?sections.findIndex(s=>s.id===target):previewIndex+1;drawPreview();},"lab-primary"));preview.append(nav,feedback);
    }
    orderedQuestions().forEach((q,i)=>{
      const panel=el("article",null,"lab-question"),details=el("div",null,"lab-question-details");
      panel.dataset.labQuestion=q.id;questionPanels.set(q.id,panel);
      const summary=button("",()=>{const next=activeQuestionId===q.id?"":q.id;selectSection(q.sectionId,next);if(next)summary.scrollIntoView({block:"nearest"});},"lab-question-summary");
      details.id="lab-question-details-"+q.id;summary.setAttribute("aria-controls",details.id);
      summary.append(el("span","Pregunta "+(i+1),"lab-question-summary-number"),el("span",q.label,"lab-question-summary-title"),el("small","","lab-question-summary-note"),el("span","⌄","lab-question-summary-chevron"));
      panel.append(summary,details);details.addEventListener("focusin",()=>selectSection(q.sectionId,q.id));details.addEventListener("pointerdown",()=>selectSection(q.sectionId,q.id));
      const title=el("input");title.type="text";title.value=q.label;title.maxLength=300;const fields=el("div",null,"lab-question-fields");fields.append(field("Texto de la pregunta",title,()=>q.label=title.value,null,true,{get:()=>q.labelFormat,set:v=>q.labelFormat=v}));
      const type=el("select");for(const [key,label] of Object.entries(types)){const o=el("option",label);o.value=key;type.append(o);}type.value=q.type;
      const typeField=field("Tipo de respuesta",type,()=>{q.type=type.value;});
      fields.append(typeField);details.append(fields);
      const sectionSelect=el("select");for(const s of sections){const o=el("option",sectionName(s));o.value=s.id;o.dataset.sectionTitle=s.id;sectionSelect.append(o);}sectionSelect.value=q.sectionId;
      const moveField=field("Mover a sección",sectionSelect,()=>{});sectionSelect.addEventListener("change",()=>{q.sectionId=sectionSelect.value;normalizeRoutes();collapsed.delete(q.sectionId);activeSectionId=q.sectionId;activeQuestionId=q.id;dirty=true;render();host.querySelector('[data-lab-question="'+q.id+'"]')?.scrollIntoView({block:"nearest"});});
      const optionsField=el("div",null,"lab-option-editor");
      const routePanel=el("div",null,"lab-menu-routing");
      let routing=routingEnabled.has(q.id)||(q.routes||[]).length>0;
      const routeToggle=el("input");routeToggle.type="checkbox";routeToggle.checked=routing;
      const routeLabel=el("label",null,"lab-check");routeLabel.append(routeToggle,el("span","Ir a la sección según la respuesta"));routePanel.append(routeLabel,el("small","Si varias preguntas coinciden, manda la primera en el orden de esta sección. En selección múltiple, manda la primera opción marcada con destino. Si no hay salto explícito, se usa la salida configurada en la sección."));
      const phonePanel=el("div",null,"lab-phone-config");
      q.phone=q.phone||{country:"CO",showPrefix:false};
      const country=el("select");for(const [id,label] of [["CO","Colombia (+57)"],["AR","Argentina (+54)"]]){const o=el("option",label);o.value=id;country.append(o);}country.value=q.phone.country;
      phonePanel.append(field("País del número móvil",country,()=>{q.phone.country=country.value;delete answers[q.id];}));
      const prefix=el("input");prefix.type="checkbox";prefix.checked=q.phone.showPrefix;const prefixLabel=el("label",null,"lab-check");prefixLabel.append(prefix,el("span","Mostrar prefijo internacional"));prefix.onchange=()=>{q.phone.showPrefix=prefix.checked;mark();};phonePanel.append(prefixLabel);
      const numericPanel=el("div",null,"lab-numeric-config");q.numeric=numericConfig(q);
      const rule=el("select");for(const [id,label] of Object.entries(numberRules)){const o=el("option",label);o.value=id;rule.append(o);}rule.value=q.numeric.rule;
      const a=el("input"),b=el("input");for(const control of [a,b]){control.type="number";control.step="any";}a.value=q.numeric.a??"";b.value=q.numeric.b??"";
      const whole=el("input");whole.type="checkbox";whole.checked=q.numeric.whole;const wholeLabel=el("label",null,"lab-check");wholeLabel.append(whole,el("span","Solo números enteros"));
      function refreshNumeric(){numericPanel.hidden=q.type!=="number";aField.hidden=rule.value==="any";bField.hidden=rule.value!=="between";}
      numericPanel.append(field("Validación numérica",rule,()=>{q.numeric.rule=rule.value;refreshNumeric();}));
      const aField=field("Límite / mínimo",a,()=>{if(a.value==="")delete q.numeric.a;else q.numeric.a=a.valueAsNumber;});
      const bField=field("Máximo",b,()=>{if(b.value==="")delete q.numeric.b;else q.numeric.b=b.valueAsNumber;});
      whole.onchange=()=>{q.numeric.whole=whole.checked;mark();};numericPanel.append(aField,bField,wholeLabel);
      function drawOptions(){closeEmoji();optionsField.replaceChildren();optionsField.hidden=!choiceType(q.type);routePanel.hidden=!routeType(q.type);phonePanel.hidden=q.type!=="phone";refreshNumeric();if(!choiceType(q.type))return;optionsField.append(el("h4","Opciones de respuesta"));
        q.options.forEach((option,j)=>{const row=el("div",null,"lab-option-row"),input=el("input");input.type="text";input.value=option;input.maxLength=160;input.placeholder="Opción "+(j+1);input.setAttribute("aria-label","Opción "+(j+1));q.optionFormats=q.optionFormats||[];row.append(emojiField(input,"opción "+(j+1),{get:()=>q.optionFormats[j],set:v=>q.optionFormats[j]=v}));input.addEventListener("input",()=>{const old=q.options[j];q.options[j]=input.value;for(const r of q.routes)if(r.option===old)r.option=input.value;delete answers[q.id];mark();});
          if(routing&&routeType(q.type)){const target=el("select");targetOptions(target,sections.findIndex(s=>s.id===q.sectionId),true);target.setAttribute("aria-label","Destino de opción "+(j+1));target.value=q.routes.find(r=>r.option===q.options[j])?.target||"";target.onchange=()=>{q.routes=q.routes.filter(r=>r.option!==q.options[j]);if(target.value)q.routes.push({option:q.options[j],target:target.value});mark();};row.append(target);}
          row.append(button("×",()=>{const old=q.options[j];q.options.splice(j,1);q.optionFormats?.splice(j,1);q.routes=q.routes.filter(r=>r.option!==old);delete answers[q.id];drawOptions();mark();},"lab-remove"));optionsField.append(row);
        });optionsField.append(button("+ Agregar opción",()=>{if(q.options.length>=30){status("Máximo 30 opciones.");return;}let n=q.options.length+1;while(q.options.includes("Opción "+n))n++;q.options.push("Opción "+n);q.optionFormats=q.optionFormats||[];q.optionFormats[q.options.length-1]=[];drawOptions();mark();}));
      }
      routeToggle.onchange=()=>{routing=routeToggle.checked;if(routing)routingEnabled.add(q.id);else{routingEnabled.delete(q.id);q.routes=[];}drawOptions();mark();};
      type.addEventListener("change",()=>{delete answers[q.id];if(choiceType(q.type)&&!q.options.length)q.options.push("Opción 1");if(!routeType(q.type)){routing=false;routingEnabled.delete(q.id);routeToggle.checked=false;}normalizeRoutes();drawOptions();mark();});details.append(optionsField,phonePanel,numericPanel);drawOptions();
      const required=el("input");required.type="checkbox";required.checked=q.required;const req=el("label",null,"lab-check");req.append(required,el("span","Pregunta obligatoria"));required.addEventListener("change",()=>{q.required=required.checked;mark();});const actions=el("div",null,"lab-question-menu-actions");
      const siblings=questions.filter(item=>item.sectionId===q.sectionId),position=siblings.indexOf(q);
      function shift(delta){const other=siblings[position+delta];if(!other)return;const from=questions.indexOf(q),to=questions.indexOf(other);[questions[from],questions[to]]=[questions[to],questions[from]];activeSectionId=q.sectionId;activeQuestionId=q.id;dirty=true;render();}
      const up=button("↑ Subir",()=>shift(-1),"lab-link");up.disabled=position===0;
      const down=button("↓ Bajar",()=>shift(1),"lab-link");down.disabled=position===siblings.length-1;
      actions.append(routePanel,req,moveField,up,down,button("Quitar pregunta",()=>{if(window.confirm("¿Quitar esta pregunta del laboratorio?")){questions.splice(questions.indexOf(q),1);delete answers[q.id];routingEnabled.delete(q.id);if(activeQuestionId===q.id)activeQuestionId="";dirty=true;render();}},"lab-text-remove"));
      const menu=el("details",null,"lab-question-menu");const menuTitle=el("summary","⚙ Opciones de pregunta");menu.append(menuTitle,actions);details.append(menu);sectionGroups.get(q.sectionId).querySelector(".lab-section-questions").append(panel);
    });
    syncSelection();refreshQuestionSummaries();
    host.append(preview);drawPreview();
    const footer=el("div",null,"lab-footer");
    const save=button("Guardar borrador",async()=>{
      if(!dirty&&revision>0){status("Borrador guardado · Versión "+revision);return;}
      if(questions.some(q=>q.type==="number"&&!numericConfigValid(numericConfig(q)))){status("Configura los límites de las preguntas numéricas antes de guardar.");return;}if(!name.trim()||sections.some(s=>!s.title.trim())||questions.some(q=>!q.label.trim()||q.options.some(o=>!o.trim())||new Set(q.options.map(o=>o.trim())).size!==q.options.length)){status("Completa el título, las preguntas y las opciones antes de guardar.");return;}
      saving=true;save.disabled=true;const controls=[...host.querySelectorAll("input,textarea,select,button")].filter(x=>!x.disabled);controls.forEach(x=>x.disabled=true);status("Guardando configuración…");
      try{const lab=await request("save",{lab:{name,nameFormat,sections,questions},expectedRevision:revision});revision=lab.revision;name=lab.name;normalize(lab);dirty=false;render("Borrador guardado correctamente · Versión "+revision);window.dispatchEvent(new CustomEvent("fibrazo:lab-saved",{detail:{name,revision}}));}
      catch(e){status(e.message==="LAB_VERSION_CONFLICT"?"Hay una versión más reciente. Copia tus cambios antes de recargar.":"No guardado: "+e.message);}
      finally{saving=false;save.disabled=false;controls.forEach(x=>x.disabled=false);}
    },"lab-primary");
    const test=button("Probar formulario",()=>{if(questions.some(q=>q.type==="number"&&!numericConfigValid(numericConfig(q)))){status("Configura los límites numéricos antes de probar.");return;}if(!name.trim()||sections.some(s=>!s.title.trim())||questions.some(q=>!q.label.trim()||(choiceType(q.type)&&(!q.options.length||q.options.some(o=>!o.trim())||new Set(q.options.map(o=>o.trim())).size!==q.options.length)))){status("Completa los títulos y opciones para probar.");return;}testMode=true;previewIndex=0;answers=Object.create(null);drawPreview();preview.classList.add("lab-test-overlay");preview.scrollIntoView({block:"start"});},"lab-secondary");
    test.dataset.labTest="1";footer.append(test,save);host.append(footer,footerStatus);const bottom=el("p","Los cambios se conservan al guardar. La vista previa no registra respuestas.","lab-hint");host.append(bottom);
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
