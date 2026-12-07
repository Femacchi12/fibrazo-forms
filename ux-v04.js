(() => {
  const forms=window.FIBRAZO_FORMS||{};
  const $=id=>document.getElementById(id);
  const publicMode=document.body.classList.contains("public-mode");
  const state={form:null,policy:null,sectionIndex:0,gps:null,photos:[],startedAt:0,detectedCity:"",citySource:"",ispOptions:[],geoController:null,geoLookupId:0,geoLookupCancelled:false,locationBusy:false,maxSectionReached:0,locationValidated:false,geoPromise:null,editId:"",existingPhotoFields:{},serverHistory:[],isTest:null,qaReference:null,territorialProgress:null};
  const pending=window.FIBRAZO_PENDING||[];
  const pendingOwnedByApp=document.querySelector(".pending-hub")?.dataset.pendingOwner==="app";

  function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));}
  function css(v){return window.CSS&&CSS.escape?CSS.escape(v):String(v).replace(/["\\]/g,"\\$&");}
  function currentUser(){return window.FIBRAZO_PUBLIC_USER||window.firebase?.auth?.().currentUser||null;}

  function backgroundTerritoryEnabled(){
    return !publicMode&&!state.editId&&!!window.FIBRAZO_OFFLINE?.territoryEnabled&&window.FIBRAZO_BACKGROUND_TERRITORY?.FORMS.includes(state.form?.id);
  }
  function territorialCityHint(){
    return String(fieldValue("municipio")||state.detectedCity||(state.gps&&(detectAmbMunicipalityOffline(state.gps.lat,state.gps.lng)||detectConfiguredCityOffline(state.gps.lat,state.gps.lng)))||"");
  }
  function pendingTerritory(){
    return backgroundTerritoryEnabled()&&(!state.locationValidated||!!state.geoPromise||state.locationBusy);
  }
  window.addEventListener("fibrazo:queue-change",event=>{
    const detail=event.detail||{};
    if(detail.id!==state.queuedCompletionId||$("successWorkspace")?.hidden)return;
    if(detail.result)paintCompletionStatus(detail.result);
    else if($("successStatusDetail"))$("successStatusDetail").textContent=detail.status==="enriching"
      ?"Buscando barrio y estrato en segundo plano. Ya puedes completar otra respuesta."
      :detail.status==="syncing"?"Enviando la respuesta en segundo plano. Ya puedes continuar."
      :detail.lastError?"La respuesta sigue guardada. Se reintentará la sincronización; revisa el estado En línea / Pendientes."
      :"Respuesta guardada y pendiente. Ya puedes completar otra respuesta.";
  });

  function mayIdentifyTest(){
    return !publicMode&&String(currentUser()?.email||"").trim().toLowerCase()==="eduardo@fibrazo.com";
  }
  function socialQaActive(){return state.form?.id==="IMPACTO_SOCIAL"&&mayIdentifyTest()&&state.isTest===true;}
  function qaNavigationActive(){return !!state.form&&!state.editId&&mayIdentifyTest()&&state.isTest===true;}
  function renderSocialQaToggle(){
    let bar=$("impactoSocialQaToggle");
    const anchor=$("sectionStepper");
    if(!anchor)return;
    if(!bar)return;
    if(!bar.dataset.bound){
      bar.dataset.bound="1";
      bar.querySelector("input").addEventListener("change",ev=>{
        if(!state.form||state.editId||!mayIdentifyTest()){ev.target.checked=false;return;}
        state.isTest=ev.target.checked;
        if(!ev.target.checked){state.sectionIndex=0;state.maxSectionReached=0;}
        clearValidation();renderSection();
      });
    }
    bar.hidden=!(state.form&&!state.editId&&mayIdentifyTest()&&!publicMode);
    const input=bar.querySelector("input");if(input)input.checked=qaNavigationActive();
  }
  function updateTestReview(){
    const permitted=mayIdentifyTest();
    // No default selection: real and QA are an explicit decision.
    const box=$("formTestFlag");
    if(!box)return;
    const sections=activeSections();
    const isLastSection=!!state.form&&sections.length>0&&state.sectionIndex===sections.length-1;
    box.hidden=!(permitted&&isLastSection&&state.form?.id!=="IMPACTO_SOCIAL");
    box.querySelectorAll('input[type="radio"]').forEach(input=>{
      input.checked=state.isTest!==null&&input.value===(state.isTest?"Sí":"No");
    });
  }
  $("formTestFlag")?.addEventListener("change",event=>{
    if(!mayIdentifyTest()||!event.target.matches('input[type="radio"]'))return;
    const wasTest=state.isTest===true;
    state.isTest=event.target.value==="Sí";
    if(wasTest&&!state.isTest){state.sectionIndex=0;state.maxSectionReached=0;renderSection();}
    $("formTestChoiceError")?.setAttribute("hidden","");
    updateTestReview();
    refreshQaStratumAutofill();
    refreshQaNeighborhood();
  });

  function renderPending(){
    const count=$("pendingCount"),list=$("pendingList"),hub=document.querySelector(".pending-hub"); if(!count||!list)return;
    count.textContent=String(pending.length);
    if(hub)hub.hidden=pending.length===0;
    list.innerHTML=pending.length?pending.map(x=>'<article class="pending-item"><div><strong>'+esc(x.title)+'</strong><p>'+esc(x.description||"")+'</p></div><span>'+esc(x.status||"Pendiente")+'</span></article>').join(""):'<div class="pending-empty">No hay pendientes registrados.</div>';
  }
  function togglePending(force){
    const pop=$("pendingPopover"),btn=$("pendingToggle");if(!pop||!btn)return;
    const show=typeof force==="boolean"?force:pop.hidden;
    pop.hidden=!show;btn.setAttribute("aria-expanded",String(show));
  }
  if(!pendingOwnedByApp){
    $("pendingToggle")?.addEventListener("click",e=>{e.stopPropagation();togglePending();});
    $("pendingClose")?.addEventListener("click",()=>togglePending(false));
    document.addEventListener("click",e=>{if(!e.target.closest(".pending-hub"))togglePending(false);});
    renderPending();
  }

  document.addEventListener("click",e=>{
    const btn=e.target.closest(".form-card .form-open-button");if(!btn)return;
    const form=forms[btn.closest(".form-card")?.dataset.formId];if(!form)return;
    e.preventDefault();e.stopImmediatePropagation();openForm(form.id);
  },true);

  $("dynamicForm")?.addEventListener("submit",e=>{e.preventDefault();e.stopImmediatePropagation();},true);
  $("closeForm")?.addEventListener("click",e=>{e.preventDefault();e.stopImmediatePropagation();exitForm();},true);
  $("backToForms")?.addEventListener("click",exitForm);
  $("prevSection")?.addEventListener("click",prev);
  $("nextSection")?.addEventListener("click",next);
  $("reviewForm")?.addEventListener("click",review);
  $("editForm")?.addEventListener("click",edit);
  $("editFormBottom")?.addEventListener("click",edit);
  $("confirmSubmit")?.addEventListener("click",submit);
  $("newResponse")?.addEventListener("click",()=>{if(state.form)openForm(state.form.id);});

  function policyFor(id){
    return publicMode?(window.FIBRAZO_PUBLIC_POLICY||{}):(window.FIBRAZO_FORM_POLICIES?.[id]||{});
  }
  function shuffledFields(form,enabled){
    if(!enabled)return [...form.fields];
    const out=[];
    for(const section of (form.sections||[])){
      const fields=form.fields.filter(f=>f.section===section.id);
      const byParent=new Map();
      fields.filter(f=>f.showWhen).forEach(f=>{
        const key=f.showWhen.field;if(!byParent.has(key))byParent.set(key,[]);byParent.get(key).push(f);
      });
      const roots=fields.filter(f=>!f.showWhen);
      const groups=roots.map(root=>{
        const group=[root],seen=new Set([root.key]);
        const addChildren=key=>{
          for(const child of (byParent.get(key)||[])){
            if(seen.has(child.key))continue;seen.add(child.key);group.push(child);addChildren(child.key);
          }
        };
        addChildren(root.key);return group;
      });
      for(let i=groups.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[groups[i],groups[j]]=[groups[j],groups[i]];}
      groups.flat().forEach(f=>out.push(f));
      fields.filter(f=>!out.includes(f)).forEach(f=>out.push(f));
    }
    return out;
  }
  function collapseFormHistory(){
    document.querySelectorAll(".form-history").forEach(panel=>{panel.open=false;panel.classList.remove("intelligence-detail-open");});
  }
  document.addEventListener("click",event=>{if(!event.target.closest(".form-history"))collapseFormHistory();},true);
  document.addEventListener("keydown",event=>{if(event.key==="Escape")collapseFormHistory();});
  document.addEventListener("focusin",event=>{if(!event.target.closest(".form-history"))collapseFormHistory();});

  function openForm(id){
    collapseFormHistory();
    const baseForm=forms[id];if(!baseForm)return;
    if(!publicMode&&window.FIBRAZO_ACCESS&&window.FIBRAZO_ACCESS[id]===false)return;
    const policy=policyFor(id);
    const content=policy.content||{};
    const form={...baseForm,name:policy.name||baseForm.name,description:policy.description??baseForm.description,
      sections:(baseForm.sections||[]).map(s=>{const x=content.sections?.[s.id]||{};return {...s,title:typeof x.title==="string"&&x.title.trim()?x.title:s.title,description:typeof x.description==="string"?x.description:s.description};}),
      fields:baseForm.fields.map(f=>{const x=content.fields?.[f.key]||{};const original=Array.isArray(f.options)?f.options:null;
        const allowed=original&&["radio","checkbox","select"].includes(f.type)&&original.every(o=>typeof o==="string");
        const ordered=allowed&&Array.isArray(x.options)?x.options.filter(o=>o&&original.includes(o.value)&&typeof o.label==="string"&&o.label.trim()):[];
        const labels=Object.fromEntries(ordered.map(o=>[o.value,o.label]));
        const options=ordered.length?[...new Set([...ordered.map(o=>o.value),...original])]:f.options;
        return {...f,label:typeof x.label==="string"&&x.label.trim()?x.label:f.label,help:typeof x.help==="string"?x.help:f.help,options,optionLabels:labels};})};
    state.cancelGpsCapture?.();state.cancelGpsCapture=null;
    state.socialSchool=null;state.queuedCompletionId="";state.submissionQueued=false;state.form=form;window.FIBRAZO_ACTIVE_FORM_ID=form.id;state.policy=policy;state.sectionIndex=0;state.isTest=id==="IMPACTO_SOCIAL"?false:null;state.qaReference=null;state.territorialProgress=null;state.gps=null;state.photos=[];state.editId="";state.existingPhotoFields={};state.startedAt=Date.now();state.detectedCity="";state.citySource="";state.ispOptions=[];state.geoController?.abort();state.geoController=null;state.geoLookupId=0;state.geoLookupCancelled=false;state.locationBusy=false;state.gpsCapturePending=false;state.maxSectionReached=0;state.locationValidated=false;state.geoPromise=null;
    document.body.classList.add("form-mode");
    document.body.classList.toggle("impacto-social-mode",form.id==="IMPACTO_SOCIAL");
    $("formTitle").textContent=form.name;
    $("formDescription").textContent=form.description||"";
    $("formEyebrow").textContent=form.eyebrow||"FORMULARIO";
    const formInfo=$("formDescriptionDetails");
    if(formInfo){formInfo.open=false;formInfo.hidden=!String(form.description||"").trim()&&!String(policy.introMessage||"").trim();}

    const collect=policy.collectEmail!==false;
    const email=String(currentUser()?.email||"").trim();
    const who=collect?(email||"Correo pendiente"):"Respuesta anónima";
    if($("formUserEmail"))$("formUserEmail").textContent=who;
    if($("reviewUserEmail"))$("reviewUserEmail").textContent=who;
    if($("formIdentityBadge"))$("formIdentityBadge").textContent=collect?(email?"✉ "+email:"✉ Correo pendiente"):"◌ Respuesta anónima";
    if($("successEmail"))$("successEmail").textContent=who;

    const intro=$("formIntroMessage");
    if(intro){intro.textContent=policy.introMessage||"";intro.hidden=!policy.introMessage;}
    const databaseLink=$("formDatabaseLink");
    if(databaseLink){
      const showDatabase=!publicMode&&!!policy.canViewDatabase&&!!policy.databaseUrl;
      databaseLink.hidden=!showDatabase;
      databaseLink.href=showDatabase?policy.databaseUrl:"#";
    }

    $("dynamicFields").innerHTML="";
    shuffledFields(form,!!policy.shuffleQuestions).forEach(field=>$("dynamicFields").appendChild(renderField(field)));
    if(form.id==="INTELIGENCIA_OPERADOR"){
      const pairs=[["modelo_caja","foto_modelo_caja"],["nomenclatura_caja","foto_nomenclatura_caja"],["marquilla","foto_marquilla"],["marquilla_drop","foto_marquilla_drop"],["tipo_tensor","foto_tipo_tensor"],["tensor_acometida","foto_tensor_acometida"]];
      for(const [key,photo] of pairs){
        const main=$("dynamicFields").querySelector('[data-key="'+key+'"]');
        const companion=$("dynamicFields").querySelector('[data-key="'+photo+'"]');
        if(!main||!companion)continue;
        const group=document.createElement("div");group.className="operator-element-group";group.dataset.section="elementos";
        main.before(group);group.append(main,companion);companion.dataset.photoCompanion="1";companion.classList.add("field-dependent");
      }
    }
    // Qualities belong to the corresponding ISP rather than another top-level question.
    if(form.id==="EXPLORACION_PRESENCIAL"||form.id==="EXPLORACION"){
      $("dynamicFields").querySelectorAll('.field[data-key^="isp_"]').forEach(field=>field.classList.remove("field-dependent"));
      $("dynamicFields").querySelectorAll('.field[data-key*="calidad"]').forEach(field=>{
        if(/isp[_ ]?[1-4]|tendido/i.test(field.dataset.key||""))field.classList.add("field-dependent");
      });
    }
    $("formWorkspace").hidden=false;$("reviewWorkspace").hidden=true;$("successWorkspace").hidden=true;
    updateTerritorialProgress();
    updateTestReview();
    const stepper=$("sectionStepper"),counter=$("formStepCounter");
    if(stepper)stepper.hidden=policy.showProgress===false;
    if(counter)counter.hidden=policy.showProgress===false;
    clearValidation();loadLocalIsps();loadSharedIsps();renderSection();if(form.id==="INTELIGENCIA_OPERADOR")loadIntelligenceHistory();
    if(form.id==="EXPLORACION_PRESENCIAL"){requestAnimationFrame(()=>{restoreLastInfrastructure();restoreLastOperators();});}
    if(form.id==="INTELIGENCIA_OPERADOR")requestAnimationFrame(restoreLastOperatorTendidoQuality);
    window.FIBRAZO_OFFLINE?.refreshUi?.();
    const mapPreset=window.FIBRAZO_MAP_COORDINATE_PRESET;
    if(mapPreset){
      window.FIBRAZO_MAP_COORDINATE_PRESET=null;
      setTimeout(()=>applyMapCoordinatePreset(mapPreset),120);
    }else if(form.id==="CHURN"){
      setTimeout(captureChurnGpsAutomatically,250);
    }else if(form.id==="EXPLORACION_PRESENCIAL"||form.id==="INTELIGENCIA_OPERADOR"){
      setTimeout(()=>{
        const field=document.querySelector('[data-key="coordenadas"]');
        const value=field?.querySelector(".gps-value");
        const button=field?.querySelector(".gps-box > button");
        if(form.id==="INTELIGENCIA_OPERADOR"){setTimeout(()=>showCoordinateModeChoice(value,button),40);}
        else if(value&&button&&!state.gps&&form.id!=="EXPLORACION_PRESENCIAL")captureGps(value,button,"coordenadas");
        if(form.id==="EXPLORACION_PRESENCIAL"){setTimeout(()=>showCoordinateModeChoice(value,button),40);}
      },250);
    }
    window.scrollTo({top:0,behavior:"smooth"});
  }
  window.FIBRAZO_UX_OPEN_FORM=openForm;

  async function loadIntelligenceHistory(){
    const host=$("formHistoryList");if(!host||state.form?.id!=="INTELIGENCIA_OPERADOR"||publicMode)return;
    host.innerHTML='<div class="pending-empty">Cargando historial…</div>';
    try{
      const token=await currentUser()?.getIdToken?.();
      const r=await fetch("/api/submissions?form=INTELIGENCIA_OPERADOR&limit=250",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
      const result=await r.json();if(!r.ok)throw new Error(result.error||"HISTORY_ERROR");
      state.serverHistory=result.rows||[];renderIntelligenceHistory();
    }catch(_){host.innerHTML='<div class="pending-empty">No se pudo cargar el historial del servidor.</div>';}
  }
  function normalizeOperatorName(value){return normalizeCityName(value).replace(/[^a-z0-9]+/g,"");}
  function renderIntelligenceHistory(){
    const host=$("formHistoryList");if(!host)return;
    const operators=[...new Set(state.serverHistory.map(r=>String(r.data?.operador||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es"));
    const selected=host.querySelector("[data-intel-operator-filter]")?.value||"all";
    const photoFilter=host.querySelector("[data-intel-photo-filter]")?.value||"all";
    const missingFilter=host.querySelector("[data-intel-missing-filter]")?.value||"all";
    const rows=state.serverHistory.filter(r=>(selected==="all"||normalizeOperatorName(r.data?.operador)===normalizeOperatorName(selected))&&(photoFilter==="all"||(photoFilter==="without"?!Object.values(r.photoFields||{}).some(Boolean):Object.values(r.photoFields||{}).some(Boolean))));
    const filteredRows=rows.filter(r=>missingFilter==="all"||!r.photoFields?.[missingFilter]);
    const dateTime=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?String(value||""):d.toLocaleString("es-CO",{day:"2-digit",month:"2-digit",year:"numeric",hour:"numeric",minute:"2-digit"});};
    host.closest(".form-history")?.classList.remove("intelligence-detail-open");
    host.innerHTML='<div class="intelligence-history-tools"><select data-intel-operator-filter><option value="all">Todos los operadores</option>'+operators.map(x=>'<option value="'+esc(x)+'"'+(x===selected?' selected':'')+'>'+esc(x)+'</option>').join("")+'</select><select data-intel-photo-filter><option value="all">Todas las evidencias</option><option value="without"'+(photoFilter==="without"?" selected":"")+'>Sin Fotos</option><option value="with"'+(photoFilter==="with"?" selected":"")+'>Con Fotos</option></select><select data-intel-missing-filter><option value="all">Todos los elementos</option><option value="foto_modelo_caja">Falta caja</option><option value="foto_nomenclatura_caja">Falta nomenclatura</option><option value="foto_marquilla">Falta marquilla despliegue</option><option value="foto_marquilla_drop">Falta marquilla drop</option><option value="foto_tipo_tensor">Falta tensor despliegue</option><option value="foto_tensor_acometida">Falta tensor acometida</option></select></div>'+
      '<div class="intelligence-history-scroll"><div class="intelligence-history-table"><div class="intelligence-history-head"><span>Fecha y hora</span><span>Operador</span><span>Municipio</span><span></span></div>'+
      (filteredRows.length?filteredRows.map(r=>'<button type="button" class="intelligence-history-row" data-history-id="'+esc(r.id)+'"><span>'+esc(dateTime(r.timestamp))+'</span><strong>'+esc(r.data?.operador||"Sin operador")+'</strong><span>'+esc(r.data?.municipio||"")+'</span><span>Ver →</span></button>').join(""):'<div class="pending-empty">No hay registros para este operador.</div>')+'</div></div>';
    host.querySelector("[data-intel-operator-filter]")?.addEventListener("change",renderIntelligenceHistory);
    host.querySelector("[data-intel-photo-filter]")?.addEventListener("change",renderIntelligenceHistory);
    const missingSelect=host.querySelector("[data-intel-missing-filter]");if(missingSelect){missingSelect.value=missingFilter;missingSelect.addEventListener("change",renderIntelligenceHistory);}
    host.querySelectorAll("[data-history-id]").forEach(b=>b.addEventListener("click",()=>showIntelligenceSummary(b.dataset.historyId)));
  }
  function showIntelligenceSummary(id){
    const r=state.serverHistory.find(x=>x.id===id);if(!r)return;
    const d=r.data||{},photos=r.photoFields||{};
    const labels={operador:"Operador",modelo_caja:"Modelo / tipo de caja",nomenclatura_caja:"Nomenclatura",marquilla:"Marquilla despliegue",marquilla_drop:"Marquilla drop",tipo_tensor:"Tensor de despliegue",tensor_acometida:"Tensor de acometida",calidad_tendido:"Calidad del tendido",calidad_servicio_percibida:"Calidad percibida",precio_solo_internet:"Precio solo Internet",precio_internet_tv:"Precio Internet + TV",incluye_tv:"Incluye TV",grilla_tv:"Grilla TV",observaciones:"Observaciones",municipio:"Municipio",sector_barrio:"Barrio",estrato:"Estrato automático",estrato_observado:"Estrato observado en campo",estado_fotos:"Estado de fotografías"};
    const detail=Object.entries(labels).filter(([k])=>d[k]!==undefined&&d[k]!=="").map(([k,l])=>'<div><span>'+esc(l)+'</span><strong>'+esc(d[k])+'</strong></div>').join("");
    const photoLabels={foto_modelo_caja:"Modelo / caja",foto_nomenclatura_caja:"Nomenclatura",foto_marquilla:"Marquilla despliegue",foto_marquilla_drop:"Marquilla drop",foto_tipo_tensor:"Tensor de despliegue",foto_tensor_acometida:"Tensor de acometida"};
    const missingEvidence=Object.entries(photoLabels).filter(([key])=>!photos[key]).map(([,label])=>label);
    const evidenceChecklist="<div class=\"intelligence-summary-evidence\"><span>CONTROL DE EVIDENCIAS · "+(Object.keys(photoLabels).length-missingEvidence.length)+"/"+Object.keys(photoLabels).length+" FOTOS</span><div>"+(missingEvidence.length?"Pendientes: "+esc(missingEvidence.join(", ")):"Todas las categorías tienen evidencia")+"</div></div>";
    const related=state.serverHistory.filter(x=>x.id!==r.id&&normalizeOperatorName(x.data?.operador)===normalizeOperatorName(d.operador));
    const relatedSummary=related.length?'<div class="intelligence-summary-evidence"><span>OTROS RELEVAMIENTOS DEL MISMO OPERADOR · '+related.length+'</span><div class="intelligence-history-scroll">'+related.map(x=>'<button type="button" class="intelligence-history-row" data-related-id="'+esc(x.id)+'"><span>'+esc(new Date(x.timestamp).toLocaleDateString("es-CO"))+'</span><strong>'+esc(x.data?.municipio||"Sin municipio")+'</strong><span>'+esc(x.data?.sector_barrio||"")+'</span><span>Ver →</span></button>').join("")+'</div></div>':"";
    const operatorRecords=[r,...related];
    const operatorPhotoCount=operatorRecords.reduce((total,item)=>total+Object.values(item.photoFields||{}).filter(Boolean).length,0);
    const operatorLocations=operatorRecords.filter(item=>{const lat=item.location?.lat,lng=item.location?.lng;if(lat==null||lng==null||String(lat).trim()===""||String(lng).trim()==="")return false;const a=Number(lat),b=Number(lng);return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180&&(a!==0||b!==0);});
    const archivePhotos=operatorRecords.flatMap(item=>Object.entries(item.photoFields||{}).filter(entry=>Boolean(entry[1])).map(entry=>({item,key:entry[0],url:entry[1]})));
    const archiveCoordinates="<div class=\"intelligence-summary-evidence\"><span>UBICACIONES REGISTRADAS</span><div class=\"intelligence-summary-photos\">"+operatorLocations.map(item=>'<a class="intelligence-photo-button" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(item.location.lat+","+item.location.lng)+'"><span>'+esc(item.data?.municipio||"Sin municipio")+' · '+esc(String(item.timestamp||"").slice(0,10))+'</span><strong>📍 '+esc(Number(item.location.lat).toFixed(6)+", "+Number(item.location.lng).toFixed(6))+' ↗</strong></a>').join("")+"</div></div>";
    const archiveGallery="<div class=\"intelligence-summary-evidence\"><span>FOTOGRAFÍAS DE TODOS LOS RELEVAMIENTOS</span><div class=\"intelligence-summary-photos\">"+(archivePhotos.length?archivePhotos.map(photo=>'<a class="intelligence-photo-button" target="_blank" rel="noopener" href="'+esc(photo.url)+'"><span>'+esc(photo.item.data?.municipio||"Sin municipio")+' · '+esc(String(photo.item.timestamp||"").slice(0,10))+'</span><strong>📷 '+esc(photo.key.replace(/^foto_/,"").replaceAll("_"," "))+'</strong></a>').join(""):"<span>Sin fotos registradas</span>")+"</div></div>";
    const noPhotosLabel=operatorPhotoCount===0?" · Sin Fotos":"";
    const archiveSummary="<div class=\"intelligence-archive-summary\">Ficha acumulada: "+operatorRecords.length+" relevamientos · "+operatorLocations.length+" coordenadas · "+operatorPhotoCount+" fotos"+noPhotosLabel+"</div>";
    const imgs=Object.entries(photos).filter(([,url])=>Boolean(url)).map(([key,url])=>'<a class="intelligence-photo-button" href="'+esc(url)+'" target="_blank" rel="noopener"><span>'+esc(photoLabels[key]||"Evidencia")+'</span><strong>📷 Ver foto ↗</strong></a>').join("");
    const host=$("formHistoryList");
    host.closest(".form-history")?.classList.add("intelligence-detail-open");
    host.innerHTML='<div class="intelligence-summary"><div class="intelligence-summary-top"><button type="button" class="secondary-button compact" data-history-back>← Historial</button><strong>'+esc(d.operador||"Operador")+'</strong></div><div class="intelligence-summary-grid">'+detail+'</div>'+evidenceChecklist+archiveSummary+archiveCoordinates+archiveGallery+(imgs?'<div class="intelligence-summary-evidence"><span>EVIDENCIA FOTOGRÁFICA</span><div class="intelligence-summary-photos">'+imgs+'</div></div>':'')+relatedSummary+'<button type="button" class="primary-button" data-history-new>+ Nuevo relevamiento de este ISP</button><button type="button" class="secondary-button" data-history-edit>Editar registro existente</button></div>';
    host.querySelector("[data-history-back]")?.addEventListener("click",renderIntelligenceHistory);
    host.querySelector("[data-history-edit]")?.addEventListener("click",()=>editIntelligenceRecord(r));
    host.querySelector("[data-history-new]")?.addEventListener("click",()=>{const name=String(d.operador||"").trim();openForm("INTELIGENCIA_OPERADOR");setFieldValue("operador",name);rememberIspName(name);state.editId="";state.existingPhotoFields={};state.photos=[];const input=document.querySelector('[name="operador"]');if(input)input.dispatchEvent(new Event("change",{bubbles:true}));});
    host.querySelectorAll("[data-related-id]").forEach(button=>button.addEventListener("click",()=>showIntelligenceSummary(button.dataset.relatedId)));
  }
  function historyCoordinate(value){
    const text=String(value??"").trim();return text?Number(text.replace(",",".")):null;
  }
  function editIntelligenceRecord(r){
    state.cancelGpsCapture?.();state.cancelGpsCapture=null;state.gpsCapturePending=false;
    state.geoController?.abort();state.geoController=null;state.geoLookupId++;
    state.editId=r.id;state.existingPhotoFields={...(r.photoFields||{})};
    const point={lat:historyCoordinate(r.location?.lat),lng:historyCoordinate(r.location?.lng)};
    state.gps=window.FIBRAZO_BACKGROUND_TERRITORY.validPoint(point)?{...point,accuracy:historyCoordinate(r.location?.accuracy),cityDetected:r.data?.municipio||"",citySource:"history"}:null;
    for(const [key,value] of Object.entries(r.data||{}))setFieldValue(key,value);
    const gps=document.querySelector('[data-key="coordenadas"] .gps-value');if(gps&&state.gps)gps.textContent=state.gps.lat.toFixed(6)+", "+state.gps.lng.toFixed(6)+(state.gps.accuracy?" · ±"+Math.round(state.gps.accuracy)+" m":"");
    if(gps&&!state.gps)gps.textContent="Sin coordenada registrada · ingresa la ubicación original del punto.";
    state.sectionIndex=0;state.maxSectionReached=(state.form.sections||[]).length-1;updateVisibility();renderSection();
    document.querySelector(".form-history")?.removeAttribute("open");
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function setFieldValue(key,value){
    const node=document.querySelector('[name="'+css(key)+'"]');if(!node)return;
    if(node.type==="radio"){document.querySelectorAll('[name="'+css(key)+'"]').forEach(x=>x.checked=String(x.value)===String(value));return;}
    if(node.type==="checkbox"){const vals=Array.isArray(value)?value:String(value||"").split(",").map(x=>x.trim());document.querySelectorAll('[name="'+css(key)+'"]').forEach(x=>x.checked=vals.includes(x.value));return;}
    if(node.type==="hidden"){
      if(node.closest(".segmented-control")){paintSegmentedValue(key,value);return;}
      node.value=value||"";const holder=node.closest(".segmented-control,.binary-toggle");
      if(holder?.classList.contains("binary-toggle")){paintBinaryToggle(holder,node.value);return;}
      holder?.querySelectorAll(".segment-option").forEach(b=>{const on=normalizeCityName(b.textContent)===normalizeCityName(value);b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));});
      return;
    }
    node.value=value??"";node.dispatchEvent(new Event("change",{bubbles:true}));
  }

  async function applyMapCoordinatePreset(preset){
    if(!state.form)return;
    const lat=Number(preset?.lat),lng=Number(preset?.lng);
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<-90||lat>90||lng<-180||lng>180)return;
    const text=lat.toFixed(6)+", "+lng.toFixed(6);
    const direct=document.querySelector('[name="coordenadas"]');
    if(direct){
      direct.value=text;
      direct.dispatchEvent(new Event("input",{bubbles:true}));
      direct.focus({preventScroll:true});
      return;
    }

    const field=document.querySelector('[data-key="coordenadas"]');
    const value=field?.querySelector(".gps-value");
    const manual=field?.querySelector(".gps-manual-editor input");
    state.gps={lat,lng,accuracy:null,cityDetected:"",citySource:"map-selection"};
    if(value)value.textContent=text+" · seleccionado en mapa";
    if(manual)manual.value=text;

    if(state.form?.id==="CHURN"){
      const fallback=detectConfiguredCityOffline(lat,lng);
      if(fallback)applyDetectedCity(fallback,"map-selection");
      const territorialSummary=document.querySelector('[data-territorial-summary="1"]');
      if(territorialSummary){
        const layerRow=(label,status,assigned,nearby,distance)=>{
          const exact=status==="DENTRO",outside=status==="FUERA";
          const value=exact?assigned:(outside?nearby:"");
          const meters=distanceNumber(distance);
          const detail=exact?"Dentro del polígono":outside?("Fuera del polígono"+(meters!==null?" · "+Math.round(meters)+" m":"")):(status==="SIN_CAPA_CANONICA"?"Sin capa canónica":"Sin capa disponible");
          const cls=exact?"inside":outside?"outside":"missing";
          return '<div class="territorial-summary-row '+cls+'"><b>'+esc(label)+'</b><span>'+esc(value||"No disponible")+'</span><small>'+esc(detail)+'</small></div>';
        };
        territorialSummary.innerHTML=
          '<span class="territorial-summary-title">LECTURA TERRITORIAL</span>'+
          layerRow("Municipio",data.cityStatus,data.city,data.cityNearby,data.cityDistanceM)+
          layerRow("Barrio",data.barrioStatus,data.barrio,data.barrioNearby,data.barrioDistanceM)+
          layerRow("Estrato",data.estratoStatus,data.estrato,data.estratoNearby,data.estratoDistanceM)+
          layerRow("Troncal",data.troncalStatus,data.troncal,data.troncalNearby,data.troncalDistanceM);
        territorialSummary.hidden=false;
      }
      const cityStatus=document.querySelector('[data-gps-city-for="coordenadas"]');
      if(cityStatus&&!fallback)cityStatus.textContent=navigator.onLine?"Ciudad GPS: identificando…":"Ciudad GPS: sin conexión · selección manual disponible";
      if(navigator.onLine){
        try{
          const resolved=await reverseGeocodeCity(lat,lng);
          if(resolved)applyDetectedCity(resolved,"map-selection");
        }catch(_){}
      }
    }else if(isExplorationForm()){
      await resolveExplorationMunicipality(lat,lng,"coordenadas");
    }
    clearError("coordenadas");
  }

  function exitForm(){
    collapseFormHistory();
    if(publicMode){location.reload();return;}
    if(/^\/form\//i.test(location.pathname))history.replaceState({},"","/");
    document.body.classList.remove("form-mode","impacto-social-mode");
    $("formWorkspace").hidden=true;$("reviewWorkspace").hidden=true;$("successWorkspace").hidden=true;
    state.cancelGpsCapture?.();state.cancelGpsCapture=null;
    state.geoController?.abort();state.geoController=null;state.form=null;window.FIBRAZO_ACTIVE_FORM_ID="";state.policy=null;state.territorialProgress=null;updateTerritorialProgress();state.gps=null;state.photos=[];state.detectedCity="";state.citySource="";state.ispOptions=[];window.scrollTo({top:0,behavior:"smooth"});
  }


  // FO-CHG-173 · Impacto Social: GPS y consulta territorial canónica.
  function socialCoordinatesInput(field){
    const box=document.createElement("div");box.className="social-coordinate-control";
    const input=document.createElement("input");input.name=field.key;input.type="text";input.inputMode="decimal";input.autocomplete="off";input.placeholder="11.240234, -74.206781";
    const actions=document.createElement("div");actions.className="social-coordinate-actions";
    const gps=document.createElement("button");gps.type="button";gps.textContent="⌖ Tomar mis coordenadas actuales";gps.className="primary-button compact";
    const manual=document.createElement("button");manual.type="button";manual.textContent="⌨ Cargar coordenadas manualmente";manual.className="secondary-button compact";
    input.hidden=true;
    const improve=document.createElement("button");improve.type="button";improve.textContent="◎ Mejorar precisión";improve.className="secondary-button compact";improve.hidden=true;
    const paste=document.createElement("button");paste.type="button";paste.textContent="Validar coordenada manual";paste.className="secondary-button compact";paste.hidden=true;
    const accuracy=document.createElement("small");accuracy.className="social-coordinate-accuracy";accuracy.textContent="Sin ubicación capturada";accuracy.hidden=true;
    const coverage=document.createElement("div");coverage.className="social-troncal-result";coverage.setAttribute("role","status");coverage.setAttribute("aria-live","polite");coverage.textContent="La cobertura se consultará al registrar una coordenada.";coverage.hidden=true;
    let requestId=0,fixId=0,watch=null;
    const paint=(text,status="pending")=>{coverage.textContent=text;coverage.dataset.status=status};
    const parse=()=>{const parts=input.value.trim().split(/\s*[,;]\s*/);if(parts.length!==2||!parts.every(v=>/^[+-]?\d+(?:\.\d+)?$/.test(v)))return null;const [lat,lng]=parts.map(Number);return lat>=-90&&lat<=90&&lng>=-180&&lng<=180?{lat,lng}:null};
    async function assess(point){
      const id=++requestId,session=state.startedAt,form=state.form;
      paint("Consultando troncales de FIBRAZO…");
      if(!navigator.onLine){paint("Cobertura no verificable sin conexión.","unknown");return;}
      try{
        const user=currentUser();if(!user)throw Error("AUTH_REQUIRED");
        const token=await user.getIdToken();
        const response=await fetch("/api/exploration?lat="+encodeURIComponent(point.lat)+"&lng="+encodeURIComponent(point.lng),{cache:"no-store",headers:{Authorization:"Bearer "+token}});
        if(!response.ok)throw Error("TERRITORY_UNAVAILABLE");
        const data=await response.json();
        if(id!==requestId||state.form!==form||state.startedAt!==session||state.gps?.lat!==point.lat||state.gps?.lng!==point.lng)return;
        const status=String(data.troncalStatus||""),name=String(data.troncal||"").trim(),nearest=String(data.troncalNearby||"").trim(),meters=data.troncalDistanceM==null?NaN:Number(data.troncalDistanceM);
        Object.assign(state.gps,{troncalStatus:status,troncal:status==="DENTRO"?name:"",troncalNearby:nearest,troncalDistanceM:Number.isFinite(meters)&&meters>=0?meters:null,troncalSource:data.troncalSource||""});
        if(status==="DENTRO"&&name)paint("Dentro de cobertura · Troncal "+name,"inside");
        else if(status==="FUERA"&&nearest&&Number.isFinite(meters)&&meters>=0)paint("Fuera de cobertura · a "+Math.round(meters).toLocaleString("es-CO")+" m de Troncal "+nearest,"outside");
        else if(status==="FUERA")paint("Fuera de los polígonos registrados · troncal o distancia no disponible.","outside");
        else paint("Cobertura no verificable: no existe una capa de troncales disponible para esta ubicación.","unknown");
      }catch(_){if(id===requestId&&state.form===form)paint("No se pudo consultar la cobertura. La coordenada sigue registrada; reintenta con conexión.","unknown");}
    }
    function store(p,source){
      state.gps={lat:p.lat,lng:p.lng,accuracy:source==="gps"?p.accuracy:null,citySource:source==="gps"?"social-gps":"manual-coordinate"};
      input.value=p.lat.toFixed(6)+", "+p.lng.toFixed(6);input.hidden=false;accuracy.hidden=false;coverage.hidden=false;
      accuracy.textContent=source==="gps"?"Precisión estimada GPS: ±"+Math.round(p.accuracy)+" m":"Coordenada manual · sin precisión GPS";
      improve.hidden=source!=="gps";clearError(field.key);assess(state.gps);
    }
    function stop(){if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null}}
    function locate(refine){
      if(!navigator.geolocation){setError(field.key,"GPS no disponible. Puedes pegar las coordenadas.");return;}
      const id=++fixId;stop();gps.disabled=improve.disabled=true;accuracy.textContent=refine?"Buscando una lectura más precisa…":"Buscando ubicación…";
      let best=null,completed=false,timer=null;
      const finish=()=>{
        if(completed||id!==fixId)return;completed=true;stop();clearTimeout(timer);gps.disabled=improve.disabled=false;
        if(!box.isConnected||state.form?.id!=="IMPACTO_SOCIAL")return;
        if(best){
          if(refine&&state.gps?.accuracy!=null&&Number(state.gps.accuracy)<=Number(best.accuracy))accuracy.textContent="No se obtuvo una lectura mejor; se conserva la precisión anterior de ±"+Math.round(state.gps.accuracy)+" m.";
          else store(best,"gps");
        }else{accuracy.textContent="Sin lectura GPS; revisa permisos o pega las coordenadas.";setError(field.key,"No se pudo obtener la ubicación.");}
      };
      watch=navigator.geolocation.watchPosition(pos=>{
        if(id!==fixId||!box.isConnected){stop();return;}
        const point={lat:pos.coords.latitude,lng:pos.coords.longitude,accuracy:pos.coords.accuracy};
        if(!Number.isFinite(point.lat)||!Number.isFinite(point.lng))return;
        if(!best||point.accuracy<best.accuracy)best=point;
        if(best.accuracy<=(refine?10:35))finish();
      },finish,{enableHighAccuracy:true,maximumAge:0,timeout:18000});
      timer=setTimeout(finish,refine?20000:14000);
    }
    gps.addEventListener("click",()=>{accuracy.hidden=false;coverage.hidden=false;locate(false)});improve.addEventListener("click",()=>locate(true));
    manual.addEventListener("click",()=>{input.hidden=false;paste.hidden=false;accuracy.hidden=false;coverage.hidden=false;improve.hidden=true;input.focus();});
    paste.addEventListener("click",()=>{const point=parse();if(!point){setError(field.key,"Pega una latitud y longitud válidas, separadas por coma.");paint("Coordenada inválida.","unknown");return;}store(point,"manual")});
    input.addEventListener("input",()=>{++requestId;state.gps=null;improve.hidden=true;accuracy.textContent="Coordenada editada · pulsa «Usar coordenada pegada»";paint("Cobertura pendiente de verificación.");clearError(field.key)});
    input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();paste.click()}});
    input.addEventListener("blur",()=>{if(input.value.trim()&&parse()&&!state.gps)paste.click()});
    actions.append(gps,manual,improve,paste);box.append(actions,input,accuracy,coverage);return box;
  }


  // FO-CHG-177 · Escuelas/sedes consultadas desde la base maestra, sin escritura.
  function schoolDirectoryInput(field){
    const box=document.createElement("div");box.className="social-school-directory";
    const search=document.createElement("input");search.type="search";search.placeholder="Buscar escuela o sede…";search.autocomplete="off";search.setAttribute("aria-label","Buscar institución y sede");
    const selection=document.createElement("select");selection.name=field.key;
    selection.innerHTML='<option value="">Selecciona una sede registrada</option>';
    const status=document.createElement("small");status.textContent="Conectando con la base de instituciones…";status.setAttribute("role","status");
    let list=[],fetched=false;
    const notice=text=>status.textContent=text;
    async function getToken(){const u=currentUser();if(!u)throw Error("LOGIN_REQUIRED");return u.getIdToken();}
    async function listSchools(){
      if(fetched)return;
      fetched=true;
      try{
        const token=await getToken(),response=await fetch("/api/social-schools",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
        if(!response.ok)throw Error("SCHOOL_LIST_UNAVAILABLE");
        const result=await response.json();list=result.schools||[];
        showResults();notice("Fuente: Base_Esc-Fund. · "+list.length+" sedes disponibles");
      }catch(_){fetched=false;notice("No fue posible consultar la base operativa. Comprueba la conexión y vuelve a tocar el campo.");}
    }
    function showResults(){
      const q=search.value.trim().toLocaleLowerCase("es"),previous=selection.value;
      const matches=list.filter(item=>item.label.toLocaleLowerCase("es").includes(q));
      selection.innerHTML='<option value="">Selecciona una sede registrada</option>';
      for(const item of matches){
        const option=document.createElement("option");option.value=item.id;option.textContent=item.label;selection.append(option);
      }
      if(matches.some(x=>x.id===previous))selection.value=previous;
      notice(matches.length+" sedes coincidentes · Fuente: Base_Esc-Fund.");
    }
    search.addEventListener("focus",listSchools);
    search.addEventListener("input",showResults);
    selection.addEventListener("focus",listSchools);
    selection.addEventListener("change",async()=>{
      const id=selection.value;
      state.socialSchool=null;
      if(!id){clearError(field.key);return;}
      notice("Cargando datos actuales de la sede seleccionada…");
      try{
        const token=await getToken();
        const response=await fetch("/api/social-schools?row="+encodeURIComponent(id),{headers:{Authorization:"Bearer "+token},cache:"no-store"});
        if(!response.ok)throw Error("SCHOOL_READ_UNAVAILABLE");
        const result=await response.json();const school=result.school;
        state.socialSchool=school;
        window.dispatchEvent(new CustomEvent("social:school-selected",{detail:school}));
        const values={
          soc_identificacion_nombre:school.school,
          soc_identificacion_sede:school.site,
          soc_identificacion_nit:school.fields.nit,
          soc_identificacion_dane:school.fields.dane
        };
        for(const [key,value] of Object.entries(values)){
          const control=document.querySelector('[name="'+css(key)+'"]');if(control)control.value=value||"";
        }
        document.querySelectorAll("[data-school-current]").forEach(el=>{
          const key=el.dataset.schoolCurrent;el.textContent="Dato actual: "+String(school.fields[key]||"No registrado en la base");
        });
        for(const role of ["rector","coordinador"]){
          const el=document.querySelector('[data-school-contact="'+role+'"]');
          if(el){const contact=school.contacts[role]||{};el.textContent="Registro actual: "+[contact.nombre,contact.celular,contact.correo].filter(Boolean).join(" · ")||"Sin registro";}
        }
        document.querySelectorAll('[name^="soc_confirmar_"]').forEach(n=>{n.checked=false;});
        clearError(field.key);notice("Institución: "+school.school+" · Sede: "+school.site+" · Consulta de solo lectura");
      }catch(_){state.socialSchool=null;selection.value="";setError(field.key,"No se pudo consultar la sede seleccionada.");notice("No fue posible cargar los datos actuales; no se pueden confirmar valores sin referencia.");}
    });
    box.append(search,selection,status);return box;
  }


  // FO-CHG-177 · Comparador compacto de todos los datos institucionales excepto contactos.
  function institutionCompareInput(field){
    const host=document.createElement("div");host.className="social-institution-compare";
    const hidden=document.createElement("input");hidden.type="hidden";hidden.name=field.key;
    const summary=document.createElement("p");summary.className="social-compare-summary";summary.textContent="Selecciona una institución y sede en el paso anterior para consultar sus datos actuales.";
    const panels=document.createElement("div");panels.className="social-compare-panels";
    const chosen=new Map();
    function sync(){
      const data=Object.fromEntries(chosen);
      hidden.value=chosen.size?JSON.stringify(data):"";
      summary.textContent=chosen.size+" dato"+(chosen.size===1?"":"s")+" revisado"+(chosen.size===1?"":"s")+". Los cambios no sobrescriben la fuente original.";
      clearError(field.key);
    }
    function renderSchool(school){
      panels.innerHTML="";chosen.clear();hidden.value="";
      const entries=school?.allFields||[];
      if(!entries.length){summary.textContent="No se encontraron datos actuales de la institución; vuelve a consultar la base.";return;}
      summary.textContent="Revisa los datos de "+school.school+" · "+school.site+". Selecciona Confirmar o Modificar en cada dato necesario.";
      const groups=[
        {name:"Identificación, sede y estado",predicate:x=>Number(x.key.slice(7))<=20},
        {name:"Territorio, contactos institucionales y ubicación",predicate:x=>Number(x.key.slice(7))>20&&Number(x.key.slice(7))<=37},
        {name:"Educación, infraestructura y conectividad",predicate:x=>Number(x.key.slice(7))>37}
      ];
      for(const group of groups){
        const items=entries.filter(group.predicate);if(!items.length)continue;
        const details=document.createElement("details");details.className="social-compare-group";details.open=group===groups[0];
        const title=document.createElement("summary");title.textContent=group.name+" · "+items.length+" campos";details.appendChild(title);
        for(const item of items){
          const card=document.createElement("div");card.className="social-compare-row";
          const label=document.createElement("strong");label.textContent=item.label;
          const current=document.createElement("div");current.className="social-current-value";current.textContent="Valor actual: "+(item.value||"Sin información");
          const controls=document.createElement("div");controls.className="social-compare-actions";
          const confirm=document.createElement("button");confirm.type="button";confirm.textContent="✓ Confirmar";confirm.className="secondary-button compact";
          const modify=document.createElement("button");modify.type="button";modify.textContent="✎ Modificar";modify.className="secondary-button compact";
          const editor=document.createElement("textarea");editor.rows=2;editor.placeholder="Escribe el valor actualizado";editor.hidden=true;
          const note=document.createElement("small");note.className="social-compare-note";note.textContent="Pendiente de revisión";
          const select=(mode)=>{
            confirm.classList.toggle("selected",mode==="Confirmar");
            modify.classList.toggle("selected",mode==="Modificar");
            editor.hidden=mode!=="Modificar";
            chosen.set(item.key,{label:item.label,actual:item.value||"",decision:mode,propuesto:mode==="Modificar"?editor.value.trim():""});
            note.textContent=mode==="Confirmar"?"Confirmado para revisión":"Escribe el nuevo dato para solicitar su modificación.";
            sync();
          };
          confirm.addEventListener("click",()=>select("Confirmar"));
          modify.addEventListener("click",()=>{select("Modificar");editor.focus()});
          editor.addEventListener("input",()=>{
            chosen.set(item.key,{label:item.label,actual:item.value||"",decision:"Modificar",propuesto:editor.value.trim()});
            sync();
          });
          controls.append(confirm,modify);card.append(label,current,controls,editor,note);details.append(card);
        }
        panels.append(details);
      }
    }
    window.addEventListener("social:school-selected",e=>{
      if(state.form?.id==="IMPACTO_SOCIAL"&&host.isConnected)renderSchool(e.detail);
    });
    host.append(summary,panels,hidden);
    if(state.socialSchool)queueMicrotask(()=>renderSchool(state.socialSchool));
    return host;
  }

  function renderField(field){
    const wrap=document.createElement("div");wrap.className="field"+(field.full?" full":"");wrap.dataset.key=field.key;wrap.dataset.section=field.section||"default";if(state.form?.id==="IMPACTO_SOCIAL")wrap.classList.add("social-field-card");
    const label=document.createElement("label");label.className="field-label";const simpleGps=field.key==="coordenadas"&&field.type==="gps"&&isExplorationForm();label.innerHTML=esc(simpleGps?"Coordenadas · ingresa manualmente o utiliza el GPS":field.label)+(field.required?'<span class="required">*</span>':"");wrap.appendChild(label);
    if(field.help&&!simpleGps&&field.section!=="operadores"&&!(state.form?.id==="INTELIGENCIA_OPERADOR"&&["identificacion","elementos","calidad","validacion"].includes(field.section))){const h=document.createElement("span");h.className="field-help field-help-top";h.textContent=field.help;wrap.appendChild(h);}

    if(field.type==="text"){wrap.appendChild(textInput(field));}
    else if(field.type==="editable-options"){wrap.appendChild(editableOptionsInput(field));}
    else if(field.type==="numeric"||field.type==="currency"){wrap.appendChild(numericInput(field));}
    else if(field.type==="date-flex"){wrap.appendChild(dateInput(field));}
    else if(field.type==="select"){wrap.appendChild(selectInput(field));}
    else if(field.type==="segmented"){wrap.appendChild(segmentedInput(field));}
    else if(field.type==="toggle"){wrap.appendChild(toggleInput(field));}
    else if(field.type==="textarea"){const t=document.createElement("textarea");t.name=field.key;t.addEventListener("input",()=>clearError(field.key));wrap.appendChild(t);}
    else if(field.type==="radio"||field.type==="checkbox"){wrap.appendChild(choiceInput(field));}
    else if(field.type==="gps"){wrap.appendChild(gpsInput(field));}
    else if(field.type==="coordinates"){wrap.appendChild(coordinatesInput(field));}
    else if(field.type==="coordinates-social"){wrap.appendChild(socialCoordinatesInput(field));}
    else if(field.type==="school-directory"){wrap.appendChild(schoolDirectoryInput(field));}
    else if(field.type==="institution-compare"){wrap.appendChild(institutionCompareInput(field));}
    else if(field.type==="isp-autocomplete"){wrap.appendChild(ispAutocompleteInput(field));}
    else if(field.type==="photos"){wrap.appendChild(photoInput(field));}
    else if(field.type==="photo-single"){wrap.appendChild(singlePhotoInput(field));}
    else if(field.type==="info"){const info=document.createElement("div");info.className="social-info-text";info.textContent=field.help||"";if(field.key==="soc_correo_identificado")info.textContent="✉ "+(currentUser()?.email||"Sesión no verificada");wrap.appendChild(info);}

    if(["municipio","sector_barrio","estrato"].includes(field.key)){
      const tools=document.createElement("div");tools.className="field-quick-tools";
      const copy=document.createElement("button");copy.type="button";copy.setAttribute("aria-label","Copiar "+field.label);copy.textContent="⧉ Copiar";copy.addEventListener("click",async()=>{const v=fieldValue(field.key);if(v){try{await navigator.clipboard.writeText(String(v));copy.textContent="✓ Copiado";setTimeout(()=>copy.textContent="⧉ Copiar",1000);}catch(_){}}});
      const control=wrap.querySelector(":scope > input, :scope > select, :scope > .editable-options");
      if(control){const row=document.createElement("div");row.className="field-value-row";control.before(row);row.append(control,tools);tools.appendChild(copy);}
    }

    if(field.key==="sector_barrio"||field.key==="estrato"){
      const info=document.createElement("div");info.className="field-geo-info";info.dataset.geoInfoFor=field.key;info.hidden=true;wrap.appendChild(info);
      if(field.key==="estrato"){
        const summary=document.createElement("div");summary.className="territorial-layer-summary";summary.dataset.territorialSummary="1";summary.hidden=true;wrap.appendChild(summary);
      }
    }
    const err=document.createElement("div");err.className="field-error";err.dataset.errorFor=field.key;err.hidden=true;wrap.appendChild(err);
    if(field.key.startsWith("soc_confirmar_")){
      const current=document.createElement("div");current.className="social-current-value";current.dataset.schoolCurrent=field.sourceKey||field.key.replace("soc_confirmar_","");
      current.textContent="Dato actual: selecciona primero una institución y sede.";wrap.querySelector(".field-label")?.after(current);
    }
    if(/^soc_contacto_(rector|coordinador)_nombre$/.test(field.key)){
      const current=document.createElement("div");current.className="social-current-value";
      current.dataset.schoolContact=field.key.includes("rector")?"rector":"coordinador";
      current.textContent="Contacto actual: selecciona primero la institución.";wrap.querySelector(".field-label")?.after(current);
    }
    if(field.key==="coordenadas"&&field.type==="gps")wrap.classList.add("gps-unified-field");
    if(field.default!==undefined)queueMicrotask(()=>{const n=document.querySelector('[name="'+css(field.key)+'"]');if(n&&!n.value)n.value=String(field.default);});
    return wrap;
  }

  function editableOptionsInput(field){
    const holder=document.createElement("div");holder.className="editable-options";
    const input=document.createElement("input");input.type="text";input.name=field.key;input.autocomplete="off";input.placeholder="Selecciona o escribe una opción";input.setAttribute("aria-haspopup","listbox");input.setAttribute("aria-expanded","false");
    const menu=document.createElement("div");menu.className="editable-options-menu";menu.setAttribute("role","listbox");menu.hidden=true;
    const storageKey="fibrazo:field-options:"+field.key;
    let custom=[];try{custom=JSON.parse(localStorage.getItem(storageKey)||"[]");if(!Array.isArray(custom))custom=[];}catch(_){}
    const generalOption=value=>/^(sin (marquilla|isp|operador|informaci[oó]n|foto|dato|datos)|no aplica|ninguno|ninguna|sin servicio)$/i.test(String(value||"").trim());
    const options=[...new Set([...(field.options||[]),...custom])];
    // FO-CHG-075: put the general shortcut first without changing stored values.
    options.sort((a,b)=>Number(generalOption(b))-Number(generalOption(a)));
    const hide=()=>{menu.hidden=true;input.setAttribute("aria-expanded","false");holder.querySelector(".editable-options-arrow")?.setAttribute("aria-expanded","false");};
    const save=()=>{const value=input.value.trim();if(!value)return;clearError(field.key);if(!options.some(x=>x.toLowerCase()===value.toLowerCase())){options.push(value);custom.push(value);try{localStorage.setItem(storageKey,JSON.stringify([...new Set(custom)]));}catch(_){}}};
    const paint=()=>{
      menu.innerHTML="";
      const q=input.value.trim().toLocaleLowerCase("es");
      const matching=options.filter(x=>generalOption(x)||!q||x.toLocaleLowerCase("es").includes(q));
      for(const name of matching){
        const option=document.createElement("button");option.type="button";option.className="editable-options-choice";option.setAttribute("role","option");option.textContent=name;
        option.addEventListener("pointerdown",e=>e.preventDefault());
        option.addEventListener("click",()=>{input.value=name;save();hide();clearError(field.key);input.dispatchEvent(new Event("change",{bubbles:true}));});
        menu.appendChild(option);
      }
      if(!matching.length){const hint=document.createElement("div");hint.className="editable-options-hint";hint.textContent="Escribe tu opción nueva y continúa";menu.appendChild(hint);}
      menu.hidden=false;input.setAttribute("aria-expanded","true");holder.querySelector(".editable-options-arrow")?.setAttribute("aria-expanded","true");
    };
    input.addEventListener("focus",paint);
    input.addEventListener("input",()=>{paint();clearError(field.key);});
    input.addEventListener("change",save);
    input.addEventListener("keydown",e=>{if(e.key==="Escape")hide();if(e.key==="Enter"&&!menu.hidden){e.preventDefault();save();hide();input.blur();}});
    input.addEventListener("blur",()=>{save();setTimeout(hide,150);});
    const arrow=document.createElement("button");arrow.type="button";arrow.className="editable-options-arrow";arrow.textContent="▴";arrow.setAttribute("aria-label","Mostrar opciones de "+field.label);arrow.setAttribute("aria-expanded","false");
    arrow.addEventListener("pointerdown",e=>e.preventDefault());
    arrow.addEventListener("click",()=>{if(menu.hidden){paint();input.focus();}else hide();});
    holder.append(input,arrow,menu);return holder;
  }
  function textInput(field){
    const i=document.createElement("input");i.type=field.format==="email"?"email":field.format==="celular-co"?"tel":"text";i.name=field.key;
    if(field.format==="celular-co"||field.format==="email")i.addEventListener("blur",()=>{const v=String(i.value||"").trim();if(!v)return;const invalid=field.format==="celular-co"?!/^3[0-9]{9}$/.test(v):!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);if(invalid)setError(field.key,field.format==="celular-co"?"Celular inválido: debe tener 10 dígitos, comenzar en 3 y no incluir +57.":"Correo electrónico inválido.");else clearError(field.key);});
    if(field.format==="celular-co"){i.inputMode="numeric";i.maxLength=10;i.autocomplete="tel-national";i.placeholder="3XXXXXXXXX";i.pattern="3[0-9]{9}";}
    if(field.format==="email"){i.inputMode="email";i.maxLength=254;i.autocomplete="email";i.autocapitalize="off";i.spellcheck=false;i.placeholder="nombre@institucion.edu.co";}
    i.addEventListener("input",()=>{
      if(field.autoGeo&&i.dataset.geoWriting!=="1")i.dataset.geoManual="1";
      if((state.form?.id==="EXPLORACION_PRESENCIAL"||state.form?.id==="INTELIGENCIA_OPERADOR")&&field.key==="municipio"){
        i.dataset.geoManual="1";
        const city=String(i.value||"").trim();
        state.detectedCity=city;state.citySource="manual";
        if(state.gps){state.gps.cityDetected=city;state.gps.citySource="manual";}
        const status=document.querySelector('[data-gps-city-for="coordenadas"]');
        if(status)status.textContent=city?"Municipio: "+city+" · corregido manualmente":"Municipio: pendiente";
      }
      clearError(field.key);updateVisibility();
    });return i;
  }
  function rememberIspName(name){
    const v=String(name||"").trim();if(!v||v==="Sin ISP"||v==="Sin Identificar")return;
    if(!(state.ispOptions||[]).some(x=>normalizeCityName(x)===normalizeCityName(v)))state.ispOptions=[...(state.ispOptions||[]),v].sort((a,b)=>a.localeCompare(b,"es"));
    try{const saved=JSON.parse(localStorage.getItem("fibrazo:confirmed-isps-v103")||"[]");const next=[...new Set([...saved,v])];localStorage.setItem("fibrazo:confirmed-isps-v103",JSON.stringify(next));}catch(_){}
  }
  // FO-CHG-104: global catalogue is independent of GPS and survives form resets.
  const ispCatalogFlights=new Map();
  const ispCatalogFresh=new Map();
  const ispEmail=()=>String(currentUser()?.email||"").trim().toLowerCase();
  const ispCatalogKey=email=>"fibrazo:shared-isps-v104:"+email;
  function mergeIspOptions(names){
    const normalized=new Map();
    for(const name of [...(Array.isArray(names)?names:[]),...(state.ispOptions||[])]){
      const value=String(name||"").trim();
      if(value&&!["Sin ISP","Sin Identificar"].includes(value))normalized.set(normalizeCityName(value),value);
    }
    state.ispOptions=[...normalized.values()].sort((a,b)=>a.localeCompare(b,"es"));
  }
  function loadLocalIsps(){
    const email=ispEmail();if(publicMode||!email)return;
    if(state.ispOptionsEmail!==email){state.ispOptions=[];state.ispOptionsEmail=email;}
    try{const cached=JSON.parse(localStorage.getItem(ispCatalogKey(email))||"null");if(cached?.email===email)mergeIspOptions(cached.names);}catch(_){}
    try{const saved=JSON.parse(localStorage.getItem("fibrazo:confirmed-isps-v103")||"[]");mergeIspOptions(saved);}catch(_){}
  }
  function loadSharedIsps(){
    if(publicMode)return Promise.resolve();
    const user=currentUser(),email=ispEmail();if(!user||!email)return Promise.resolve();
    loadLocalIsps();refreshIspSuggestions();
    if((ispCatalogFresh.get(email)||0)>Date.now())return Promise.resolve();
    if(ispCatalogFlights.has(email))return ispCatalogFlights.get(email);
    const controller=new AbortController();let timer;
    const work=(async()=>{
      const token=await user.getIdToken();
      if(controller.signal.aborted||ispEmail()!==email)return;
      const response=await fetch("/api/isps",{headers:{Authorization:"Bearer "+token},cache:"no-store",signal:controller.signal});
      if(ispEmail()!==email||controller.signal.aborted)return;
      if(!response.ok){
        if(response.status===401||response.status===403){try{localStorage.removeItem(ispCatalogKey(email));}catch(_){}state.ispOptions=[];refreshIspSuggestions();}
        return;
      }
      const result=await response.json();
      if(ispEmail()!==email||controller.signal.aborted||!Array.isArray(result.isps))return;
      mergeIspOptions(result.isps);
      try{localStorage.setItem(ispCatalogKey(email),JSON.stringify({email,names:result.isps,updatedAt:Date.now()}));}catch(_){}
      ispCatalogFresh.set(email,Date.now()+60000);
      refreshIspSuggestions();
    })();
    const task=Promise.race([work,new Promise(resolve=>{timer=setTimeout(()=>{controller.abort();resolve();},10000);})]).catch(()=>{}).finally(()=>{clearTimeout(timer);if(ispCatalogFlights.get(email)===task)ispCatalogFlights.delete(email);});
    ispCatalogFlights.set(email,task);return task;
  }
  window.addEventListener("fibrazo:access-ready",()=>{loadLocalIsps();loadSharedIsps();});
  window.addEventListener("online",()=>loadSharedIsps());
  queueMicrotask(()=>loadSharedIsps());
  function clearOperators(){
    ["tigo_hfc","tigo_ftth","claro_hfc","claro_ftth","movistar"].forEach(key=>setFieldValue(key,"No"));
    ["isp_1","isp_2","isp_3","isp_4"].forEach(key=>{const n=document.querySelector('[name="'+css(key)+'"]');if(n)n.value="Sin ISP";});
    for(let i=1;i<=4;i++)paintSegmentedValue("isp_"+i+"_calidad","");
    document.querySelectorAll(".isp-field-state").forEach(el=>{el.classList.add("isp-none");el.classList.remove("isp-known","isp-unknown");});
    updateVisibility();
  }
  const operatorTendidoQualityKey="fibrazo:last-operator-tendido-quality";
  function saveLastOperatorTendidoQuality(){
    if(state.form?.id!=="INTELIGENCIA_OPERADOR"||state.editId)return;
    const value=String(fieldValue("calidad_tendido")||"");
    if(!["1","2","3","4","5"].includes(value))return;
    try{localStorage.setItem(operatorTendidoQualityKey,value);}catch(_){}
  }
  function restoreLastOperatorTendidoQuality(){
    if(state.form?.id!=="INTELIGENCIA_OPERADOR"||state.editId)return;
    let value="";try{value=localStorage.getItem(operatorTendidoQualityKey)||"";}catch(_){}
    if(["1","2","3","4","5"].includes(value))paintSegmentedValue("calidad_tendido",value);
  }
  const infraMemoryKey="fibrazo:last-infrastructure";
  function paintSegmentedValue(key,value){
    const n=document.querySelector('[name="'+css(key)+'"]');if(!n)return;
    n.value=String(value||"");
    const holder=n.closest(".segmented-control");
    holder?.querySelectorAll(".segment-option").forEach(b=>{const on=String(b.textContent||"").trim()===String(value||"");b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));});
    const field=state.form?.fields?.find(f=>f.key===key);
    const detail=n.closest(".segmented-shell")?.querySelector(".segment-detail");
    if(detail){const description=field?.details?.[String(value)]||"";detail.textContent=description?"Puntuación "+String(value)+"/5 · "+description:"";detail.hidden=!description;}
    clearError(key);updateVisibility();
  }
  function saveLastInfrastructure(){
    if(state.form?.id!=="EXPLORACION_PRESENCIAL")return;
    const data={tipo_despliegue:String(fieldValue("tipo_despliegue")||"Aéreo"),condicion_ocupacion_tendido:String(fieldValue("condicion_ocupacion_tendido")||""),condicion_fisica_posteria:String(fieldValue("condicion_fisica_posteria")||""),tipo_terreno:String(fieldValue("tipo_terreno")||""),nivel_seguridad:String(fieldValue("nivel_seguridad")||""),barrio_asentamiento_informal:String(fieldValue("barrio_asentamiento_informal")||"No")};
    try{localStorage.setItem(infraMemoryKey,JSON.stringify(data));}catch(_){}
  }
  function restoreLastInfrastructure(){
    if(state.form?.id!=="EXPLORACION_PRESENCIAL")return;
    let data=null;try{data=JSON.parse(localStorage.getItem(infraMemoryKey)||"null");}catch(_){}
    if(!data)return;
    const type=document.querySelector('[name="tipo_despliegue"]');if(type){type.value=data.tipo_despliegue||"Aéreo";type.dispatchEvent(new Event("change",{bubbles:true}));}
    paintSegmentedValue("condicion_ocupacion_tendido",data.condicion_ocupacion_tendido);
    paintSegmentedValue("condicion_fisica_posteria",data.condicion_fisica_posteria);
    paintSegmentedValue("tipo_terreno",data.tipo_terreno);
    paintSegmentedValue("nivel_seguridad",data.nivel_seguridad);
    setFieldValue("barrio_asentamiento_informal",data.barrio_asentamiento_informal||"No");
  }
  function clearInfrastructure(){
    const type=document.querySelector('[name="tipo_despliegue"]');if(type){type.value="Aéreo";type.dispatchEvent(new Event("change",{bubbles:true}));}
    paintSegmentedValue("condicion_ocupacion_tendido","");
    paintSegmentedValue("condicion_fisica_posteria","");
    paintSegmentedValue("tipo_terreno","");
    paintSegmentedValue("nivel_seguridad","");
    setFieldValue("barrio_asentamiento_informal","No");
  }
  function operatorSectionTools(){
    if(state.form?.id!=="EXPLORACION_PRESENCIAL")return;
    const section=document.querySelector('[data-section-id="operadores"],.form-section[data-section="operadores"]')||document.querySelector('[data-key="tigo_hfc"]')?.parentElement;
    if(!section||section.querySelector(".operator-memory-tools"))return;
    const bar=document.createElement("div");bar.className="operator-memory-tools";
    const reuse=document.createElement("button");reuse.type="button";reuse.textContent="↻ Usar última selección";reuse.addEventListener("click",restoreLastOperators);
    const clear=document.createElement("button");clear.type="button";clear.textContent="✕ Limpiar operadores";clear.addEventListener("click",clearOperators);
    bar.append(reuse,clear);section.prepend(bar);
  }
  function ispAutocompleteInput(field){
    const shell=document.createElement("div");shell.className="isp-autocomplete isp-field-state";
    const updateIspState=()=>{const v=String(input?.value||"").trim();shell.classList.toggle("isp-none",!v||v==="Sin ISP");shell.classList.toggle("isp-unknown",v==="Sin Identificar");shell.classList.toggle("isp-known",!!v&&v!=="Sin ISP"&&v!=="Sin Identificar");};
    const input=document.createElement("input");input.type="text";input.name=field.key;input.autocomplete="off";
    input.value=String(field.default??(field.key==="operador"?"":"Sin ISP"));input.placeholder=field.key==="operador"?"Seleccionar o escribir operador":"Sin ISP";queueMicrotask(updateIspState);
    const list=document.createElement("div");list.className="isp-suggestion-list";list.hidden=true;
    const options=()=>{
      const query=normalizeCityName(input.value==="Sin ISP"?"":input.value);
      const all=field.key==="operador"?[...(state.ispOptions||[])]:["Sin ISP","Sin Identificar",...(state.ispOptions||[])];
      return [...new Set(all)].filter((name,index)=>index<2||!query||normalizeCityName(name).includes(query));
    };
    const qualityKey=/^isp_[1-4]$/.test(field.key)?field.key+"_calidad":null;
    let previousName=String(input.value||"").trim();
    const clearQualityIfChanged=()=>{const next=String(input.value||"").trim();if(qualityKey&&next!==previousName)paintSegmentedValue(qualityKey,"");previousName=next;};
    const choose=name=>{
      input.value=name;clearQualityIfChanged();
      rememberIspName(name);updateIspState();
      list.hidden=true;
      clearError(field.key);
      updateVisibility();
      input.dispatchEvent(new Event("change",{bubbles:true}));
    };
    const paint=()=>{
      list.innerHTML="";
      for(const name of options()){
        const b=document.createElement("button");b.type="button";b.className="isp-suggestion";
        b.textContent=name;
        b.addEventListener("click",e=>{e.preventDefault();choose(name);});
        list.appendChild(b);
      }
      const custom=String(input.value||"").trim();
      if(custom&&custom!=="Sin ISP"&&custom!=="Sin Identificar"&&!(state.ispOptions||[]).some(x=>normalizeCityName(x)===normalizeCityName(custom))){
        const note=document.createElement("div");note.className="isp-custom-note";note.textContent='Usar "'+custom+'" como operador nuevo';list.appendChild(note);
      }
      list.hidden=false;
    };
    input.addEventListener("focus",()=>{if(input.value==="Sin ISP")input.select();paint();});
    input.addEventListener("input",()=>{clearQualityIfChanged();paint();updateIspState();clearError(field.key);updateVisibility();});
    // Remember explicit choices or submitted names, never intermediate typing.
    input.addEventListener("change",refreshIspSuggestions);
    input.addEventListener("blur",()=>setTimeout(()=>{list.hidden=true;},220));
    const clear=document.createElement("button");clear.type="button";clear.className="isp-clear-button";clear.textContent="×";clear.title="Borrar selección";clear.setAttribute("aria-label","Borrar selección de ISP");
    clear.addEventListener("pointerdown",e=>e.preventDefault());
    clear.addEventListener("click",e=>{e.preventDefault();const position=Number(field.key.match(/^isp_([1-4])$/)?.[1]);if(position&&isExplorationForm()){removeExplorationIsp(position);list.hidden=true;return;}input.value="";clearQualityIfChanged();updateIspState();input.focus();paint();clearError(field.key);updateVisibility();});
    input.refreshIspOptions=()=>{if(!list.hidden)paint();};
    shell.append(input,clear,list);return shell;
  }

  function removeExplorationIsp(position){
    const entries=[];
    for(let i=1;i<=4;i++){
      const name=String(fieldValue("isp_"+i)||"").trim();
      if(i===position||!name||name==="Sin ISP")continue;
      entries.push({name,quality:String(fieldValue("isp_"+i+"_calidad")||"")});
    }
    for(let i=1;i<=4;i++){
      const item=entries[i-1];
      setFieldValue("isp_"+i,item?.name||"Sin ISP");
      paintSegmentedValue("isp_"+i+"_calidad",item?.quality||"");
    }
    updateVisibility();
  }
  function refreshIspSuggestions(){
    document.querySelectorAll(".isp-autocomplete input").forEach(input=>{
      input.refreshIspOptions?.();
      if(input.value==="Sin ISP"||!String(input.value||"").trim())input.placeholder=(state.ispOptions||[]).length?"Busca o escribe un ISP":"Escribe un ISP";
    });
  }

  function numericInput(field){
    const shell=document.createElement("div");shell.className="input-affix";
    if(field.type==="currency"){const p=document.createElement("span");p.className="input-prefix";p.textContent="$";shell.appendChild(p);}
    const i=document.createElement("input");i.type="text";i.name=field.key;i.inputMode="numeric";i.autocomplete="off";if(field.maxLength)i.maxLength=field.maxLength;if(field.max!==undefined)i.dataset.max=String(field.max);
    i.addEventListener("input",()=>{i.value=i.value.replace(/\D/g,"");clearError(field.key);updateVisibility();});shell.appendChild(i);
    if(field.suffix){const s=document.createElement("span");s.className="input-suffix";s.textContent=field.suffix;shell.appendChild(s);}return shell;
  }
  function dateInput(field){
    const holder=document.createElement("div"),hidden=document.createElement("input");hidden.type="hidden";hidden.name=field.key;
    const shell=document.createElement("div");shell.className="date-flex";
    const a=document.createElement("div");a.className="date-option";const al=document.createElement("small");al.textContent="Calendario";const picker=document.createElement("input");picker.type="date";
    const b=document.createElement("div");b.className="date-option";const bl=document.createElement("small");bl.textContent="Escribir fecha";const manual=document.createElement("input");manual.type="text";manual.inputMode="numeric";manual.placeholder="DD/MM/AAAA";manual.maxLength=10;
    picker.addEventListener("change",()=>{hidden.value=picker.value;manual.value=picker.value?isoToDmy(picker.value):"";clearError(field.key);});
    manual.addEventListener("input",()=>{manual.value=maskDate(manual.value);const iso=dmyToIso(manual.value);hidden.value=iso||"";picker.value=iso||"";clearError(field.key);});
    a.append(al,picker);b.append(bl,manual);shell.append(a,b);holder.append(hidden,shell);return holder;
  }
  function selectInput(field){
    const s=document.createElement("select");s.name=field.key;const first=document.createElement("option");first.value="";first.textContent="Seleccionar…";s.appendChild(first);
    (field.options||[]).forEach(o=>{const x=document.createElement("option");x.value=o;x.textContent=Object.hasOwn(field.optionLabels||{},o)?field.optionLabels[o]:o;s.appendChild(x);});
    s.addEventListener("change",()=>{
      if(field.autoGeo&&s.dataset.geoWriting!=="1")s.dataset.geoManual="1";
      if(field.key==="estrato"&&s.dataset.qaAuto==="1"&&s.dataset.geoWriting!=="1"){
        delete s.dataset.qaAuto;
        if(state.gps){state.gps.estratoStatus="QA_SELECCION_MANUAL";state.gps.estratoMatch="qa_manual";state.gps.estratoQaSelected=String(s.value||"");}
      }
      const isManualCity=(state.form?.id==="CHURN"&&field.key==="ciudad")||((state.form?.id==="EXPLORACION_PRESENCIAL"||state.form?.id==="INTELIGENCIA_OPERADOR")&&field.key==="municipio");
      if(isManualCity&&s.dataset.autoGps!=="1"){
        const city=String(s.value||"").trim();
        state.detectedCity=city;state.citySource="manual";
        if(state.gps){state.gps.cityDetected=city;state.gps.citySource="manual";}
        const status=document.querySelector('[data-gps-city-for="coordenadas"]');
        if(status)status.textContent=city?"Municipio: "+city+" · corregido manualmente":"Municipio: pendiente";
      }
      clearError(field.key);updateVisibility();
      if(field.key==="estrato"&&s.dataset.qaSession==="1")refreshQaStratumAutofill();
    });return s;
  }
  function segmentedInput(field){
    const shell=document.createElement("div");shell.className="segmented-shell";
    const holder=document.createElement("div");holder.className="segmented-control";holder.setAttribute("role","radiogroup");
    const hidden=document.createElement("input");hidden.type="hidden";hidden.name=field.key;hidden.value="";
    const detail=document.createElement("div");detail.className="segment-detail";detail.hidden=false;
    if(field.details){detail.classList.add("segment-scale-legend");detail.hidden=true;}
    (field.options||[]).forEach(o=>{
      const b=document.createElement("button");b.type="button";b.className="segment-option";b.textContent=o;b.setAttribute("aria-pressed","false");
      b.addEventListener("click",()=>{
        hidden.value=String(o);
        holder.querySelectorAll(".segment-option").forEach(x=>{const on=x===b;x.classList.toggle("selected",on);x.setAttribute("aria-pressed",String(on));});
        const text=field.details?.[String(o)]||"";
        detail.textContent=text?"Puntuación "+String(o)+"/5 · "+text:"";detail.hidden=!text;
        clearError(field.key);updateVisibility();
      });
      holder.appendChild(b);
    });
    holder.prepend(hidden);shell.append(holder,detail);return shell;
  }
  function paintBinaryToggle(holder,value){
    const b=holder?.querySelector(".binary-toggle-button");
    if(!b)return;
    const yes=normalizeCityName(value)==="si";
    b.classList.toggle("is-yes",yes);
    b.setAttribute("aria-pressed",String(yes));
    b.textContent=yes?"Sí":"No";
    b.setAttribute("aria-label",(b.dataset.label||"Opción")+": "+(yes?"Sí":"No")+". Cambiar a "+(yes?"No":"Sí"));
    b.title="Cambiar a "+(yes?"No":"Sí");
  }
  function toggleInput(field){
    const holder=document.createElement("div");holder.className="binary-toggle";
    const brand=field.key.startsWith("tigo_")?"brand-tigo":field.key.startsWith("claro_")?"brand-claro":field.key==="movistar"?"brand-movistar":"";
    if(brand){holder.classList.add(brand);queueMicrotask(()=>holder.closest(".field")?.classList.add(brand,"operator-brand-field"));}
    const hidden=document.createElement("input");hidden.type="hidden";hidden.name=field.key;hidden.value=String(field.default??"No");
    const b=document.createElement("button");b.type="button";b.className="binary-toggle-button";b.dataset.label=field.label;
    const paint=()=>paintBinaryToggle(holder,hidden.value);
    b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();hidden.value=hidden.value==="Sí"?"No":"Sí";paint();clearError(field.key);updateVisibility();});
    holder.append(hidden,b);paint();return holder;
  }
  function choiceInput(field){
    const grid=document.createElement("div");grid.className="choice-grid";
    (field.options||[]).forEach(o=>{const l=document.createElement("label");l.className="choice";const i=document.createElement("input");i.type=field.type;i.name=field.key;i.value=o;i.addEventListener("change",()=>{clearError(field.key);updateVisibility();if(state.form?.id==="IMPACTO_SOCIAL"&&["soc_gestion","soc_actualizacion_tipo","soc_1588036715"].includes(field.key))renderSection();});l.append(i,document.createTextNode(Object.hasOwn(field.optionLabels||{},o)?field.optionLabels[o]:o));grid.appendChild(l);});return grid;
  }
  function showCoordinateModeChoice(value,btn){
    const box=value?.closest(".gps-box");if(!box||box.classList.contains("gps-executive")||box.querySelector(".coordinate-mode-choice"))return;
    const choice=document.createElement("div");choice.className="coordinate-mode-choice";
    choice.innerHTML='<b>¿Cómo quieres cargar la ubicación?</b><small>La búsqueda territorial continuará mientras completas el resto del formulario.</small>';
    const auto=document.createElement("button");auto.type="button";auto.textContent="📍 Automática por GPS";
    const manual=document.createElement("button");manual.type="button";manual.textContent="⌨ Manual";
    auto.addEventListener("click",()=>{choice.remove();captureGps(value,btn,"coordenadas");});
    manual.addEventListener("click",()=>{choice.remove();box.querySelector(".gps-manual-editor input")?.focus();});
    choice.append(auto,manual);box.prepend(choice);
  }

  // FBZ-GPS-EXECUTIVE-20261010-10
  // Unified coordinate display + direct actions. Existing captureGps and
  // territorial-resolution functions remain the single source of behavior.
  // FBZ-GPS-ONE-FIELD-20261011-11 / FO-CHG-010
  // Single editable coordinate field. Search applies typed coordinates and
  // resolves territory; GPS refresh replaces it only on a successful fix.
  function invalidateTerritorialOnCoordinateChange(lat,lng){
    if(!isExplorationForm())return;
    if(state.gps&&Number(state.gps.lat)===Number(lat)&&Number(state.gps.lng)===Number(lng))return;
    // A re-positioned point cannot inherit barrio/estrato from the last point.
    for(const key of ["estrato","sector_barrio"]){
      const control=document.querySelector('[name="'+key+'"]');
      if(!control)continue;
      for(const prop of ["geoManual","qaAuto","qaSession","qaBarrioSession"])delete control.dataset[prop];
    }
    state.qaReference=null;
    state.locationValidated=false;
  }

  function gpsInputExecutive(field){
    const box=document.createElement("div");box.className="gps-box gps-executive gps-one-field";
    const top=document.createElement("div");top.className="gps-exec-top";
    const input=document.createElement("input");input.type="text";input.inputMode="decimal";input.autocomplete="off";
    input.className="gps-value gps-exec-coordinate";input.setAttribute("aria-label","Coordenadas: latitud, longitud");
    input.placeholder="Latitud, longitud";input.spellcheck=false;
    const format=point=>point.lat.toFixed(6)+", "+point.lng.toFixed(6);
    const isGpsFix=()=>!!state.gps&&Number.isFinite(Number(state.gps.accuracy))&&state.gps.accuracy!==null&&state.gps.citySource!=="manual-coordinate";
    if(state.gps)input.value=format(state.gps);
    input.dataset.coordinateDirty="0";
    const feedback=document.createElement("small");feedback.className="gps-exec-feedback";feedback.hidden=true;
    const quick=document.createElement("div");quick.className="gps-quick-tools gps-exec-quick";
    const copy=document.createElement("button");copy.type="button";copy.textContent="⧉ Copiar";
    copy.addEventListener("click",async()=>{
      if(!state.gps||input.dataset.coordinateDirty==="1")return;
      try{
        await navigator.clipboard.writeText(format(state.gps));
        copy.textContent="✓ Copiado";setTimeout(()=>copy.textContent="⧉ Copiar",1200);
      }catch(_){feedback.textContent="No se pudo copiar la coordenada";feedback.hidden=false;}
    });
    const maps=document.createElement("button");maps.type="button";maps.textContent="↗ Ir";maps.setAttribute("aria-label","Ir a la coordenada en Google Maps");;
    maps.addEventListener("click",()=>{
      if(!state.gps||input.dataset.coordinateDirty==="1")return;
      window.open("https://www.google.com/maps?q="+state.gps.lat+","+state.gps.lng,"_blank","noopener");
    });
    quick.append(copy,maps);top.append(input,quick,feedback);box.appendChild(top);
    const actions=document.createElement("div");actions.className="gps-exec-actions";
    const auto=document.createElement("button");auto.type="button";auto.className="primary-button gps-exec-auto";
    const search=document.createElement("button");search.type="button";search.className="secondary-button gps-exec-search";
    search.textContent="⌕ Buscar coordenada";
    const gpsLabel=()=>isGpsFix()&&input.dataset.coordinateDirty!=="1"?"◎ Mejorar precisión":"📍 Automático por GPS";
    const sync=()=>{
      const valid=parseCoordinateText(input.value);
      const dirty=input.dataset.coordinateDirty==="1";
      search.disabled=!valid||state.locationBusy;
      copy.disabled=maps.disabled=!state.gps||dirty;
      if(!auto.disabled){auto.textContent=gpsLabel();auto.dataset.gpsOriginalLabel=auto.textContent;}
    };
    input.addEventListener("input",()=>{
      input.dataset.coordinateDirty="1";
      input._continueAfterGps=false;
      auto.dataset.gpsOriginalLabel="📍 Automático por GPS";
      input.setCustomValidity("");
      feedback.hidden=true;
      sync();
    });
    input._onGpsStatus=message=>{
      if(String(message).includes("GPS no disponible"))input._continueAfterGps=false;
      feedback.textContent=message;feedback.hidden=false;
    };
    input._onGpsCaptured=point=>{
      input.value=format(point);input.dataset.coordinateDirty="0";
      auto.dataset.gpsOriginalLabel="◎ Mejorar precisión";
      input.setCustomValidity("");feedback.hidden=true;
      const accuracy=box.querySelector("[data-gps-accuracy]");
      if(accuracy){accuracy.textContent="Precisión GPS: ±"+Math.round(point.accuracy)+" m";accuracy.hidden=false;}
      sync();
      if(input._continueAfterGps){
        input._continueAfterGps=false;
        queueMicrotask(()=>{
          if(input.isConnected&&currentSection()?.id==="coordenada"&&state.gps)next();
        });
      }
    };
    input._onGpsSettled=()=>{
      if(!state.gps)input._continueAfterGps=false;
      sync();
    };
    auto.textContent=gpsLabel();auto.dataset.gpsOriginalLabel=auto.textContent;
    auto.addEventListener("click",()=>{search.disabled=true;captureGps(input,auto,field.key);});
    const applyManualCoordinate=()=>{
      const parsed=parseCoordinateText(input.value);
      if(!parsed){
        const message="Ingresá las coordenadas como latitud, longitud (por ejemplo 2.9252688, -75.2738189).";
        input.setCustomValidity(message);
        input.reportValidity();
        feedback.textContent=message;feedback.hidden=false;
        setError(field.key,message);
        return false;
      }
      input.setCustomValidity("");
      if(input.dataset.coordinateDirty!=="1"&&state.gps&&
        Number(state.gps.lat)===parsed.lat&&Number(state.gps.lng)===parsed.lng)return true;
      input.dataset.coordinateDirty="0";
      state.cancelGpsCapture?.();
      invalidateTerritorialOnCoordinateChange(parsed.lat,parsed.lng);
      state.gps={lat:parsed.lat,lng:parsed.lng,accuracy:null,cityDetected:"",citySource:"manual-coordinate"};
      state.detectedCity="";state.locationValidated=false;state.locationBusy=true;
      setTerritorialProgress("territorial");
      input.value=format(parsed);
      const accuracy=box.querySelector("[data-gps-accuracy]");
      if(accuracy){accuracy.textContent="Coordenada manual · sin precisión GPS";accuracy.hidden=false;}
      const city=box.querySelector('[data-gps-city-for="'+field.key+'"]');
      if(city)city.textContent="Municipio: identificando…";
      clearError(field.key);
      feedback.hidden=true;
      sync();
      const promise=Promise.resolve().then(()=>resolveExplorationMunicipality(parsed.lat,parsed.lng,field.key));
      state.geoPromise=promise;
      promise.catch(()=>{feedback.textContent="No se pudo consultar el municipio; puedes continuar y revisarlo al final.";feedback.hidden=false;})
        .finally(()=>{if(state.geoPromise===promise){state.locationBusy=false;state.geoPromise=null;}sync();});
      return true;
    };
    input._applyManualCoordinate=applyManualCoordinate;
    search.addEventListener("click",applyManualCoordinate);
    input.addEventListener("keydown",event=>{
      if(event.key==="Enter"){event.preventDefault();if(!search.disabled)search.click();}
    });
    actions.append(auto,search);
    const info=document.createElement("div");info.className="gps-exec-status";
    const city=document.createElement("div");city.className="gps-city";city.dataset.gpsCityFor=field.key;
    city.textContent="Municipio: "+(state.detectedCity||"pendiente");
    const accuracy=document.createElement("div");accuracy.className="gps-accuracy-notice";accuracy.dataset.gpsAccuracy="1";
    accuracy.textContent=state.gps?.accuracy!=null?"Precisión GPS: ±"+Math.round(state.gps.accuracy)+" m":"Coordenada manual · sin precisión GPS";
    accuracy.hidden=!state.gps;
    info.append(city,accuracy);box.appendChild(info);box.appendChild(actions);
    const geo=document.createElement("div");geo.className="geo-enrichment";geo.dataset.geoEnrichment="1";geo.hidden=true;
    const txt=document.createElement("span");txt.dataset.geoEnrichmentText="1";
    const stop=document.createElement("button");stop.type="button";stop.className="secondary-button compact";
    stop.textContent="Detener búsqueda";stop.dataset.geoStop="1";stop.addEventListener("click",handleGeoAction);
    geo.append(txt,stop);box.appendChild(geo);
    sync();
    return box;
  }

  function gpsInput(field){
    if(field.key==="coordenadas"&&isExplorationForm())return gpsInputExecutive(field);
    const box=document.createElement("div");box.className="gps-box";const value=document.createElement("div");value.className="gps-value";value.textContent="Ubicación pendiente";
    const btn=document.createElement("button");btn.type="button";btn.className="secondary-button";btn.textContent="📍 Captar GPS";btn.addEventListener("click",()=>captureGps(value,btn,field.key));
    box.append(value,btn);
    const quick=document.createElement("div");quick.className="gps-quick-tools";
    const copyGps=document.createElement("button");copyGps.type="button";copyGps.textContent="⧉ Copiar";copyGps.addEventListener("click",async()=>{if(!state.gps)return;const v=state.gps.lat.toFixed(6)+", "+state.gps.lng.toFixed(6);try{await navigator.clipboard.writeText(v);}catch(_){}});
    const mapsGps=document.createElement("button");mapsGps.type="button";mapsGps.textContent="↗ Ir";mapsGps.setAttribute("aria-label","Ir a la coordenada en Google Maps");mapsGps.addEventListener("click",()=>{if(!state.gps)return;window.open("https://www.google.com/maps?q="+state.gps.lat+","+state.gps.lng,"_blank","noopener");});
    quick.append(copyGps,mapsGps);const copyRow=document.createElement("div");copyRow.className="field-value-row gps-copy-row";value.before(copyRow);copyRow.append(value,quick);
    if(field.key==="coordenadas"&&state.form?.id==="EXPLORACION_PRESENCIAL"){
      const improve=document.createElement("button");improve.type="button";improve.className="secondary-button compact gps-improve-button";improve.textContent="◎ Mejorar precisión";
      improve.addEventListener("click",()=>captureGps(value,btn,field.key));
      box.appendChild(improve);
    }
    if(field.key==="coordenadas"&&(state.form?.id==="CHURN"||isExplorationForm())){
      const city=document.createElement("div");city.className="gps-city";city.dataset.gpsCityFor=field.key;
      city.textContent=state.form?.id==="CHURN"?"Ciudad GPS: pendiente":"Municipio: pendiente";
      box.appendChild(city);
    }
    if(field.manualEdit){
      const editor=document.createElement("div");editor.className="gps-manual-editor";
      const label=document.createElement("small");label.textContent="Coordenadas · ingresa manualmente o utiliza el GPS";
      const row=document.createElement("div");row.className="gps-manual-row";
      const input=document.createElement("input");input.type="text";input.inputMode="decimal";input.placeholder="7.10485, -73.10280";
      const apply=document.createElement("button");apply.type="button";apply.className="secondary-button compact";apply.textContent="Aplicar";
      apply.addEventListener("click",async()=>{
        const parsed=parseCoordinateText(input.value);
        if(!parsed){input.setCustomValidity("Coordenada inválida");input.reportValidity();return;}
        input.setCustomValidity("");
        invalidateTerritorialOnCoordinateChange(parsed.lat,parsed.lng);state.gps={lat:parsed.lat,lng:parsed.lng,accuracy:null,cityDetected:"",citySource:"manual-coordinate"};
        value.textContent=parsed.lat.toFixed(6)+", "+parsed.lng.toFixed(6)+" · corrección manual";
        const accuracyNotice=box.querySelector("[data-gps-accuracy]");if(accuracyNotice)accuracyNotice.textContent="Coordenada manual · sin precisión GPS";
        state.locationBusy=true;state.locationValidated=false;state.geoPromise=resolveExplorationMunicipality(parsed.lat,parsed.lng,field.key);state.geoPromise.finally(()=>{state.locationBusy=false;state.geoPromise=null;});
        clearError(field.key);
      });
      row.append(input,apply);editor.append(label,row);box.prepend(editor);
    }
    if(field.key==="coordenadas"){
      const accuracy=document.createElement("div");accuracy.className="gps-accuracy-notice";accuracy.dataset.gpsAccuracy="1";accuracy.textContent="Precisión GPS: pendiente";box.appendChild(accuracy);
    }
    if(isExplorationForm()&&field.key==="coordenadas"){
      const geo=document.createElement("div");geo.className="geo-enrichment";geo.dataset.geoEnrichment="1";geo.hidden=true;
      const txt=document.createElement("span");txt.dataset.geoEnrichmentText="1";
      const stop=document.createElement("button");stop.type="button";stop.className="secondary-button compact";stop.textContent="Detener búsqueda";
      stop.dataset.geoStop="1";stop.addEventListener("click",handleGeoAction);
      geo.append(txt,stop);box.appendChild(geo);
    }
    return box;
  }
  function coordinatesInput(field){
    const box=document.createElement("div");box.className="coordinate-box";
    const input=document.createElement("input");input.type="text";input.name=field.key;input.inputMode="decimal";input.autocomplete="off";
    input.placeholder="7.10485, -73.10280";
    const status=document.createElement("div");status.className="gps-city";status.dataset.gpsCityFor=field.key;status.textContent="Municipio: pendiente";
    let timer=null;
    input.addEventListener("input",()=>{
      clearError(field.key);clearTimeout(timer);
      const raw=String(input.value||"").trim(),parsed=parseCoordinateText(raw);
      if(!raw){state.gps=null;state.detectedCity="";state.citySource="";status.textContent="Municipio: pendiente";return;}
      if(!parsed){state.gps=null;state.detectedCity="";state.citySource="";status.textContent="Formato esperado: latitud, longitud";return;}
      invalidateTerritorialOnCoordinateChange(parsed.lat,parsed.lng);state.gps={lat:parsed.lat,lng:parsed.lng,accuracy:null,cityDetected:"",citySource:"manual-coordinate"};state.locationValidated=false;
      status.textContent="Municipio: identificando…";
      timer=setTimeout(()=>{state.locationBusy=true;state.geoPromise=resolveExplorationMunicipality(parsed.lat,parsed.lng,field.key);state.geoPromise.finally(()=>{state.locationBusy=false;state.geoPromise=null;});},350);
    });
    const geo=document.createElement("div");geo.className="geo-enrichment";geo.dataset.geoEnrichment="1";geo.hidden=true;
    const txt=document.createElement("span");txt.dataset.geoEnrichmentText="1";
    const stop=document.createElement("button");stop.type="button";stop.className="secondary-button compact";stop.textContent="Detener búsqueda";stop.dataset.geoStop="1";
    stop.addEventListener("click",handleGeoAction);
    geo.append(txt,stop);
    const quick=document.createElement("div");quick.className="gps-quick-tools";
    const copy=document.createElement("button");copy.type="button";copy.textContent="⧉ Copiar";copy.setAttribute("aria-label","Copiar coordenada");copy.addEventListener("click",async()=>{if(state.gps)try{await navigator.clipboard.writeText(state.gps.lat.toFixed(6)+", "+state.gps.lng.toFixed(6));}catch(_){}});
    const maps=document.createElement("button");maps.type="button";maps.textContent="↗ Ir";maps.setAttribute("aria-label","Ir a la coordenada en Google Maps");maps.addEventListener("click",()=>{if(state.gps)window.open("https://www.google.com/maps?q="+state.gps.lat+","+state.gps.lng,"_blank","noopener");});
    quick.append(copy,maps);box.append(input,quick,status,geo);return box;
  }
  function showPhotoPreview(src){
    if(!src)return;
    const dialog=document.createElement("dialog");dialog.className="fibrazo-photo-lightbox";
    const image=document.createElement("img");image.src=src;image.alt="Vista ampliada de la fotografía";
    const close=document.createElement("button");close.type="button";close.textContent="✕ Cerrar vista previa";close.addEventListener("click",()=>dialog.close());
    dialog.addEventListener("close",()=>dialog.remove());
    dialog.append(close,image);document.body.appendChild(dialog);dialog.showModal();
  }
  function singlePhotoInput(field){
    const holder=document.createElement("div");holder.className="single-photo-field";
    const preview=document.createElement("div");preview.className="single-photo-preview";
    const actions=document.createElement("div");actions.className="photo-slot-actions";
    const camera=document.createElement("input");camera.type="file";camera.accept="image/*";camera.capture="environment";camera.hidden=true;
    const gallery=document.createElement("input");gallery.type="file";gallery.accept="image/*";gallery.hidden=true;
    const take=document.createElement("button");take.type="button";take.className="photo-add-button";
    const choose=document.createElement("button");choose.type="button";choose.className="photo-add-button secondary-photo";
    const remove=document.createElement("button");remove.type="button";remove.className="secondary-button compact";remove.textContent="Eliminar";
    const setPhoto=async file=>{
      if(!file)return;
      try{
        const data=await compressImage(file,1280,publicMode?.68:.72);
        state.photos=state.photos.filter(p=>p.fieldKey!==field.key);
        state.photos.push({fieldKey:field.key,name:file.name||"foto.jpg",data});
        render();clearError(field.key);
      }catch(_){}
    };
    const render=()=>{
      const photo=state.photos.find(p=>p.fieldKey===field.key);
      preview.innerHTML=photo?'<img src="'+photo.data+'" alt="'+esc(field.label)+'" title="Toca para ampliar">':'<span>Sin foto</span>';
      const thumb=preview.querySelector("img");if(thumb)thumb.addEventListener("click",()=>showPhotoPreview(photo.data));
      take.textContent=photo?"📷 Tomar otra":"📷 Tomar foto";
      choose.textContent=photo?"▣ Elegir otra":"▣ Elegir de galería";
      remove.hidden=!photo;
    };
    take.addEventListener("click",()=>camera.click());
    choose.addEventListener("click",()=>gallery.click());
    remove.addEventListener("click",()=>{state.photos=state.photos.filter(p=>p.fieldKey!==field.key);render();});
    camera.addEventListener("change",async()=>{await setPhoto(camera.files?.[0]);camera.value="";});
    gallery.addEventListener("change",async()=>{await setPhoto(gallery.files?.[0]);gallery.value="";});
    actions.append(take,choose,remove,camera,gallery);
    holder.append(preview,actions);render();return holder;
  }
  function photoInput(field){
    const holder=document.createElement("div");holder.className="photo-sequence";
    const limit=publicMode?Math.max(0,Math.min(3,Number(window.FIBRAZO_PUBLIC_POLICY?.maxPhotos??3))):3;
    const slots=document.createElement("div");slots.className="photo-slots";
    const makePicker=(capture,onFile)=>{
      const picker=document.createElement("input");picker.type="file";picker.accept="image/*";if(capture)picker.capture="environment";else picker.multiple=true;picker.hidden=true;
      picker.addEventListener("change",async()=>{
        const files=[...(picker.files||[])];if(!files.length)return;
        const available=Math.max(0,limit-state.photos.length+(capture?0:0));
        const selected=capture?files.slice(0,1):files.slice(0,Math.max(1,available));
        try{
          const photos=[];
          for(const file of selected){const data=await compressImage(file,1280,publicMode?.68:.72);photos.push({name:file.name||"foto.jpg",data});}
          if(capture)onFile(photos[0]);
          else{
            for(const photo of photos){if(state.photos.length<limit)state.photos.push(photo);}
            render();
          }
          clearError(field.key);
        }catch(_){}
        picker.value="";
      });
      return picker;
    };
    const render=()=>{
      slots.innerHTML="";
      for(let index=0;index<limit;index++){
        if(index>state.photos.length)break;
        const card=document.createElement("div");card.className="photo-slot";
        const title=document.createElement("strong");title.textContent="Foto "+(index+1);
        const actions=document.createElement("div");actions.className="photo-slot-actions";
        const apply=photo=>{if(index<state.photos.length)state.photos[index]=photo;else state.photos.push(photo);render();};
        if(index<state.photos.length){
          const img=document.createElement("img");img.src=state.photos[index].data;img.alt="Vista previa foto "+(index+1);img.title="Toca para ampliar";img.addEventListener("click",()=>showPhotoPreview(state.photos[index].data));
          const camera=makePicker(true,apply),gallery=makePicker(false,apply);
          const take=document.createElement("button");take.type="button";take.className="secondary-button compact";take.textContent="Tomar otra";take.addEventListener("click",()=>camera.click());
          const choose=document.createElement("button");choose.type="button";choose.className="secondary-button compact";choose.textContent="Elegir otra";choose.addEventListener("click",()=>gallery.click());
          const remove=document.createElement("button");remove.type="button";remove.className="secondary-button compact";remove.textContent="Eliminar";remove.addEventListener("click",()=>{state.photos.splice(index,1);render();});
          actions.append(take,choose,remove,camera,gallery);card.append(title,img,actions);
        }else{
          const camera=makePicker(true,apply),gallery=makePicker(false,apply);
          const take=document.createElement("button");take.type="button";take.className="photo-add-button";take.textContent="📷 Tomar foto "+(index+1);take.addEventListener("click",()=>camera.click());
          const choose=document.createElement("button");choose.type="button";choose.className="photo-add-button secondary-photo";choose.textContent="▣ Elegir de galería";choose.addEventListener("click",()=>gallery.click());
          actions.append(take,choose,camera,gallery);card.append(title,actions);
        }
        slots.appendChild(card);
      }
    };
    render();holder.appendChild(slots);return holder;
  }

  function fieldValue(key){
    const nodes=Array.from(document.querySelectorAll('[name="'+css(key)+'"]'));if(!nodes.length)return"";
    if(nodes[0].type==="radio")return nodes.find(n=>n.checked)?.value||"";
    if(nodes[0].type==="checkbox")return nodes.filter(n=>n.checked).map(n=>n.value);
    return nodes[0].value;
  }
  function socialCondition(rule){
    if(!rule)return true;
    if(Array.isArray(rule.all))return rule.all.every(socialCondition);
    if(Array.isArray(rule.any))return rule.any.some(socialCondition);
    const v=fieldValue(rule.field),txt=String(v||"");
    if(rule.notEmpty===true)return Array.isArray(v)?v.length>0:txt.trim()!=="";
    if(Array.isArray(rule.notValues))return !rule.notValues.includes(txt.trim());
    if(rule.notEquals!==undefined)return txt!==rule.notEquals;
    if(Array.isArray(rule.in))return rule.in.includes(txt);
    return rule.equals!==undefined?(Array.isArray(v)?v.includes(rule.equals):txt===rule.equals):true;
  }
  function conditionMet(field){
    const section=(state.form?.sections||[]).find(s=>s.id===field.section);
    return socialCondition(section?.when)&&socialCondition(field.showWhen);
  }
  function activeSections(){
    if(!state.form)return[];
    return (state.form.sections||[]).filter(section=>socialQaActive()||(
      socialCondition(section.when)&&state.form.fields.some(field=>field.section===section.id&&conditionMet(field))
    ));
  }
  function currentSection(){return activeSections()[state.sectionIndex]||null;}
  function updateVisibility(){
    const section=currentSection(),map=Object.fromEntries((state.form?.fields||[]).map(f=>[f.key,f]));
    document.querySelectorAll("#dynamicFields .field").forEach(el=>{const f=map[el.dataset.key];el.hidden=!(f&&section&&f.section===section.id&&(socialQaActive()||conditionMet(f)));});
  }
  function renderSection(){
    const sections=activeSections();if(!sections.length)return;
    renderSocialQaToggle();
    if(state.sectionIndex>=sections.length)state.sectionIndex=sections.length-1;
    const section=sections[state.sectionIndex];
    const sectionInfo=$("sectionDescriptionDetails");
    const sectionInfoText=(section.id==="coordenada"&&isExplorationForm())?"":(section.description||"");
    if(sectionInfo){sectionInfo.open=state.form?.id==="IMPACTO_SOCIAL";sectionInfo.hidden=!sectionInfoText.trim();}
    $("sectionTitle").textContent=section.title;$("sectionDescription").textContent=sectionInfoText;$("sectionEyebrow").textContent="SECCIÓN "+(state.sectionIndex+1);$("formStepCounter").textContent=(state.sectionIndex+1)+" de "+sections.length;
    const stepper=$("sectionStepper");stepper.innerHTML="";
    stepper.style.gridTemplateColumns="repeat("+sections.length+",minmax(0,1fr))";
    let activeStep=null;
    sections.forEach((s,i)=>{
      const x=document.createElement("button");
      x.type="button";
      x.className="step"+(i===state.sectionIndex?" active":i<state.sectionIndex?" complete":" future");
      x.innerHTML="<span>"+(i+1)+"</span><small>"+esc(s.title)+"</small>";
      x.disabled=i>state.maxSectionReached&&!qaNavigationActive();
      x.setAttribute("aria-current",i===state.sectionIndex?"step":"false");
      if(i!==state.sectionIndex&&(i<=state.maxSectionReached||qaNavigationActive())){
        x.title="Ir a "+s.title;
        x.addEventListener("click",()=>{state.sectionIndex=i;renderSection();});
      }
      if(i===state.sectionIndex)activeStep=x;
      stepper.appendChild(x);
    });
    stepper.hidden=state.policy?.showProgress===false;
    if(activeStep)requestAnimationFrame(()=>{if(activeStep.parentElement!==stepper||!window.matchMedia("(max-width:680px)").matches)return;stepper.scrollLeft=Math.max(0,activeStep.offsetLeft-(stepper.clientWidth-activeStep.offsetWidth)/2);});
    $("formStepCounter").hidden=state.policy?.showProgress===false;
    const nextPreview=$("nextSectionPreview"),nextTitle=sections[state.sectionIndex+1]?.title;
    if(nextPreview){
      nextPreview.hidden=!nextTitle||state.policy?.showProgress===false;
      nextPreview.textContent=nextPreview.hidden?"":"Siguiente sección · "+nextTitle;
    }
    $("prevSection").hidden=state.sectionIndex===0;const last=state.sectionIndex===sections.length-1;$("nextSection").hidden=last;$("reviewForm").hidden=!last;updateTestReview();
    document.querySelectorAll(".operator-memory-inline").forEach(el=>el.remove());
    document.querySelectorAll(".territorial-coordinate-summary").forEach(el=>el.remove());
    clearValidation();updateVisibility();updateTerritorialProgress();
    if(isExplorationForm()&&state.qaReference){
      refreshQaStratumAutofill();
      refreshQaNeighborhood();
    }
    if((state.form?.id==="EXPLORACION_PRESENCIAL"&&section.id==="ubicacion")||(state.form?.id==="INTELIGENCIA_OPERADOR"&&section.id==="validacion")){
      requestAnimationFrame(()=>{
        if(currentSection()?.id!==section.id)return;
        const first=document.querySelector('[data-key="municipio"]');
        if(first&&!document.querySelector(".territorial-coordinate-summary")){
          const box=document.createElement("div");box.className="territorial-coordinate-summary";
          const gps=state.gps;
          box.innerHTML='<strong>Coordenada relevada</strong><small>Podés corregir la ubicación antes de finalizar. El sistema actualizará la lectura territorial.</small>';
          const editRow=document.createElement("div");editRow.className="territorial-coordinate-edit";
          const editInput=document.createElement("input");editInput.type="text";editInput.inputMode="decimal";editInput.placeholder="Latitud, longitud";editInput.setAttribute("aria-label","Coordenada relevada: latitud, longitud");
          editInput.value=gps?(gps.lat.toFixed(7)+", "+gps.lng.toFixed(7)):"";
          const quick=document.createElement("div");quick.className="territorial-coordinate-quick";
          const actions=document.createElement("div");actions.className="territorial-coordinate-actions";
          const summaryValue=document.createElement("span");summaryValue.className="territorial-coordinate-value";summaryValue.textContent=gps?
            (Number.isFinite(Number(gps.accuracy))&&gps.accuracy!==null?"Precisión GPS: ±"+Math.round(Number(gps.accuracy))+" m":"Coordenada manual · sin precisión GPS"):"Coordenada pendiente";
          const applyEdit=document.createElement("button");applyEdit.type="button";applyEdit.className="secondary-button compact";applyEdit.textContent="Aplicar y recalcular";
          applyEdit.addEventListener("click",async()=>{
            const parsed=parseCoordinateText(editInput.value);
            if(!parsed){editInput.setCustomValidity("Ingresá una latitud y una longitud válidas.");editInput.reportValidity();return;}
            editInput.setCustomValidity("");
            state.cancelGpsCapture?.();
            invalidateTerritorialOnCoordinateChange(parsed.lat,parsed.lng);state.gps={lat:parsed.lat,lng:parsed.lng,accuracy:null,cityDetected:"",citySource:"manual-coordinate"};
            summaryValue.textContent="Coordenada manual · sin precisión GPS";
            editInput.value=parsed.lat.toFixed(7)+", "+parsed.lng.toFixed(7);
            editInput.dataset.coordinateDirty="0";
            syncActions();
            state.locationBusy=true;state.locationValidated=false;
            applyEdit.disabled=true;applyEdit.textContent="Recalculando…";
            try{state.geoPromise=resolveExplorationMunicipality(parsed.lat,parsed.lng,"coordenadas");await state.geoPromise;}
            finally{state.locationBusy=false;state.geoPromise=null;applyEdit.disabled=false;applyEdit.textContent="Aplicar y recalcular";}
          });
          const gpsEdit=document.createElement("button");gpsEdit.type="button";gpsEdit.className="primary-button compact";gpsEdit.textContent="📍 Actualizar por GPS";
          gpsEdit.addEventListener("click",()=>captureGps(summaryValue,gpsEdit,"coordenadas"));
          const copyCoord=document.createElement("button");copyCoord.type="button";copyCoord.className="secondary-button compact";copyCoord.textContent="⧉ Copiar";
          const mapsCoord=document.createElement("button");mapsCoord.type="button";mapsCoord.className="secondary-button compact";mapsCoord.textContent="↗ Ir";mapsCoord.setAttribute("aria-label","Ir a la coordenada en Google Maps");
          const syncActions=()=>{
            const dirty=editInput.dataset.coordinateDirty==="1";
            const ready=!!state.gps&&!dirty;
            copyCoord.disabled=!ready;mapsCoord.disabled=!ready;
          };
          editInput.addEventListener("input",()=>{editInput.dataset.coordinateDirty="1";editInput.setCustomValidity("");syncActions();});
          copyCoord.addEventListener("click",()=>{
            if(!state.gps||editInput.dataset.coordinateDirty==="1")return;
            navigator.clipboard?.writeText(state.gps.lat.toFixed(7)+", "+state.gps.lng.toFixed(7)).catch(()=>{});
          });
          mapsCoord.addEventListener("click",()=>{
            if(!state.gps||editInput.dataset.coordinateDirty==="1")return;
            window.open("https://www.google.com/maps?q="+state.gps.lat+","+state.gps.lng,"_blank","noopener");
          });
          summaryValue._onGpsCaptured=point=>{
            editInput.value=point.lat.toFixed(7)+", "+point.lng.toFixed(7);
            editInput.dataset.coordinateDirty="0";
            summaryValue.textContent="Precisión GPS: ±"+Math.round(point.accuracy)+" m";
            syncActions();
          };
          summaryValue._onGpsStatus=message=>{summaryValue.textContent=message;};
          summaryValue._onGpsSettled=syncActions;
          editRow.append(editInput,quick);
          quick.append(copyCoord,mapsCoord);
          actions.append(applyEdit,gpsEdit);
          box.append(editRow,summaryValue,actions);
          syncActions();
          first.parentElement?.insertBefore(box,first);
        }
      });
    }
    if(state.form?.id==="EXPLORACION_PRESENCIAL"&&section.id==="infraestructura"){
      requestAnimationFrame(()=>{
        const first=document.querySelector('[data-key="tipo_terreno"]');
        if(first&&!document.querySelector(".infrastructure-memory-inline")){
          const bar=document.createElement("div");bar.className="operator-memory-inline infrastructure-memory-inline";
          const reuse=document.createElement("button");reuse.type="button";reuse.textContent="↻ Recuperar datos";reuse.addEventListener("click",restoreLastInfrastructure);
          const clear=document.createElement("button");clear.type="button";clear.textContent="✕ Limpiar";clear.addEventListener("click",clearInfrastructure);
          bar.append(reuse,clear);first.parentElement?.insertBefore(bar,first);
          restoreLastInfrastructure();
        }
      });
    }
    if(state.form?.id==="EXPLORACION_PRESENCIAL"&&section.id==="operadores"){
      requestAnimationFrame(()=>{
        const first=document.querySelector('[data-key="tigo_hfc"]');
        if(first&&!document.querySelector(".operator-memory-inline")){
          const bar=document.createElement("div");bar.className="operator-memory-inline";
          const reuse=document.createElement("button");reuse.type="button";reuse.textContent="↻ Últimos operadores";reuse.addEventListener("click",restoreLastOperators);
          const clear=document.createElement("button");clear.type="button";clear.textContent="✕ Limpiar";clear.addEventListener("click",clearOperators);
          bar.append(reuse,clear);first.parentElement?.insertBefore(bar,first);
          restoreLastOperators();
        }
      });
    }
    requestAnimationFrame(()=>{
      if(activeStep&&stepper.scrollWidth>stepper.clientWidth){
        const left=Math.max(0,activeStep.offsetLeft-(stepper.clientWidth-activeStep.offsetWidth)/2);
        stepper.scrollTo({left,behavior:"smooth"});
      }
    });
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function prev(){if(state.sectionIndex>0){state.sectionIndex--;renderSection();}}
  function next(){
    // FO-CHG-066: Continuar uses a pasted coordinate, or starts GPS
    // automatically on an empty field; there is one location-lookup pipeline.
    if(isExplorationForm()&&currentSection()?.id==="coordenada"){
      const entry=document.querySelector(".gps-exec-coordinate");
      if(entry){
        const inputText=String(entry.value||"").trim();
        const noCoordinate=!inputText&&(!state.gps||entry.dataset.coordinateDirty==="1");
        if(noCoordinate){
          if(!state.gpsCapturePending){
            const gpsButton=document.querySelector(".gps-exec-auto");
            if(!gpsButton||gpsButton.disabled){
              setError("coordenadas","No es posible iniciar el GPS. Revisá los permisos del navegador.");
              return;
            }
            // Navigation is independent from the asynchronous GPS capture.
            entry._continueAfterGps=false;
            gpsButton.click();
            if(!state.gpsCapturePending){
              setError("coordenadas","No se pudo iniciar el GPS. Revisá permisos o pegá una coordenada.");
              return;
            }
          }
        }
        if(entry.dataset.coordinateDirty==="1"&&!noCoordinate){
          if(typeof entry._applyManualCoordinate!=="function"||!entry._applyManualCoordinate())return;
        }
      }
    }
    if(state.form?.id==="INTELIGENCIA_OPERADOR"&&currentSection()?.id==="calidad")saveLastOperatorTendidoQuality();
    const errors=socialQaActive()?state.form.fields.filter(f=>f.section===currentSection()?.id&&(f.format||f.key==="soc_correo_confirmado")&&String(fieldValue(f.key)||"").trim()).map(f=>({field:f,message:validateField({...f,required:false})})).filter(x=>x.message):validateSection(state.sectionIndex,true);
    if(errors.length)return showValidation(errors);
    if(state.form?.id==="EXPLORACION_PRESENCIAL"){
      if(currentSection()?.id==="infraestructura")saveLastInfrastructure();
      if(currentSection()?.id==="operadores")saveLastOperators();
    }
    state.sectionIndex++;
    state.maxSectionReached=Math.max(state.maxSectionReached,state.sectionIndex);
    renderSection();
    if(isExplorationForm()&&state.gpsCapturePending)
      setStatus("Buscando tu ubicación por GPS en segundo plano. Podés continuar el formulario.","");
  }

  function hasExplorationOperator(){
    if(!isExplorationForm())return true;
    const incumbent=["tigo_hfc","tigo_ftth","claro_hfc","claro_ftth","movistar"].some(key=>String(fieldValue(key)||"")==="Sí");
    const isp=["isp_1","isp_2","isp_3","isp_4"].some(key=>{
      const value=String(fieldValue(key)||"").trim();
      return value&&value!=="Sin ISP";
    });
    return incumbent||isp;
  }

  function validateField(field){
    if(field.type==="gps"){
      if(field.key==="coordenadas"&&isExplorationForm()&&document.querySelector(".gps-exec-coordinate[data-coordinate-dirty='1']"))return "Ingresá una coordenada válida y presioná Continuar.";
      if(field.key==="coordenadas"&&isExplorationForm()&&state.gpsCapturePending&&currentSection()?.id==="coordenada")return "";
      return field.required&&!window.FIBRAZO_BACKGROUND_TERRITORY.validPoint(state.gps)?"Ingresa una coordenada válida o utiliza el GPS.":"";
    }
    if(field.type==="coordinates")return field.required&&!window.FIBRAZO_BACKGROUND_TERRITORY.validPoint(state.gps)?"Pega una coordenada válida en formato latitud, longitud.":"";
    if(field.type==="coordinates-social")return field.required&&!window.FIBRAZO_BACKGROUND_TERRITORY.validPoint(state.gps)?"Toma tu ubicación o pega una coordenada válida y pulsa Usar coordenada pegada.":"";
    if(field.type==="info")return"";
    if(field.type==="institution-compare"){
      const value=String(fieldValue(field.key)||"").trim();
      if(!value)return field.required?"Confirma o modifica al menos un dato institucional.":"";
      try{
        const data=JSON.parse(value),items=Object.values(data);
        if(!items.length)return"Confirma o modifica al menos un dato.";
        if(items.some(x=>x.decision==="Modificar"&&!String(x.propuesto||"").trim()))return"Completa todos los valores que marcaste como Modificar.";
        if(value.length>30000)return"La solicitud de actualización es demasiado extensa.";
      }catch(_){return"Los datos de actualización no tienen un formato válido.";}
      return"";
    }
    if(field.key==="soc_correo_confirmado")return Array.isArray(fieldValue(field.key))&&fieldValue(field.key).length?"":"Confirma el correo de la sesión para continuar.";
    if(field.type==="photos"||field.type==="photo-single")return field.required&&!state.photos.some(photo=>photo.fieldKey===field.key)?"Esta fotografía es obligatoria.":"";
    const v=fieldValue(field.key),empty=Array.isArray(v)?v.length===0:String(v||"").trim()==="";
    if(field.key.endsWith("_calidad")&&/^isp_[1-4]_calidad$/.test(field.key)&&isExplorationForm()){const isp=String(fieldValue(field.key.replace("_calidad",""))||"").trim();if(isp&&isp!=="Sin ISP"&&empty)return"Selecciona la calidad del tendido de este ISP.";}
    if(field.key==="municipio"&&field.autoCity&&empty&&pendingTerritory()&&window.FIBRAZO_BACKGROUND_TERRITORY.validPoint(state.gps)&&territorialCityHint())return"";
    if(field.required&&empty)return"Este campo es obligatorio.";
    if(!empty&&field.format==="celular-co"&&!/^3[0-9]{9}$/.test(String(v)))return"Ingresa un celular colombiano de 10 dígitos, empezando con 3 y sin +57.";
    if(!empty&&field.format==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v)))return"Ingresa un correo electrónico válido.";
    if(!empty&&field.type==="text"&&String(v).length>2500)return"El texto es demasiado largo.";
    if(!empty&&(field.type==="numeric"||field.type==="currency")&&!/^\d+$/.test(String(v)))return"Ingresa únicamente números.";
    if(!empty&&field.max!==undefined&&Number(v)>Number(field.max))return"No puede ser mayor a "+field.max+".";
    if(field.type==="date-flex"&&!empty&&!/^\d{4}-\d{2}-\d{2}$/.test(String(v)))return"Ingresa una fecha válida.";
    return"";
  }
  function validateSection(index,paint){
    const section=activeSections()[index];if(!section)return[];const errors=[];
    state.form.fields.filter(f=>f.section===section.id&&conditionMet(f)).forEach(f=>{const m=validateField(f);if(m){errors.push({field:f,message:m});if(paint)setError(f.key,m);}else if(paint)clearError(f.key);});
    if(isExplorationForm()&&section.id==="operadores"&&!hasExplorationOperator()){
      const target=state.form.fields.find(f=>f.key==="isp_1")||state.form.fields.find(f=>f.section==="operadores");
      if(target){
        const message="Selecciona al menos un operador observado antes de continuar.";
        errors.push({field:target,message});
        if(paint)setError(target.key,message);
      }
    }
    if(state.form?.id==="IMPACTO_SOCIAL"&&section.id==="actualizacion_contactos"){
      let complete=0;
      for(const role of ["rector","coordinador","otro"]){
        const names=["nombre","celular","correo"].map(part=>"soc_contacto_"+role+"_"+part);
        const values=names.map(key=>String(fieldValue(key)||"").trim());
        if(values.every(Boolean))complete++;
        if(values.some(Boolean)&&!values.every(Boolean)){
          for(let i=0;i<3;i++)if(!values[i]){
            const field=state.form.fields.find(f=>f.key===names[i]);
            if(field){errors.push({field,message:"Completa nombre, celular y correo de este contacto."});if(paint)setError(field.key,"Completa los tres datos del contacto.");}
          }
        }
      }
      if(!complete&&!errors.length){
        const field=state.form.fields.find(f=>f.key==="soc_contacto_rector_nombre");
        errors.push({field,message:"Registra los tres datos de al menos un contacto: nombre, celular y correo."});
        if(paint)setError(field.key,errors[errors.length-1].message);
      }
      if(String(fieldValue("soc_contacto_otro_nombre")||"").trim()&&!String(fieldValue("soc_contacto_otro_cargo")||"").trim()){
        const field=state.form.fields.find(f=>f.key==="soc_contacto_otro_cargo");
        errors.push({field,message:"Selecciona el tipo de otro cargo."});
        if(paint)setError(field.key,errors[errors.length-1].message);
      }
    }
    return errors;
  }
  function validateAll(){return activeSections().flatMap((s,i)=>validateSection(i,false));}
  function setError(key,msg){const f=document.querySelector('[data-key="'+css(key)+'"]'),e=document.querySelector('[data-error-for="'+css(key)+'"]');f?.classList.add("invalid");if(e){e.textContent=msg;e.hidden=false;}}
  function clearError(key){const f=document.querySelector('[data-key="'+css(key)+'"]'),e=document.querySelector('[data-error-for="'+css(key)+'"]');f?.classList.remove("invalid");if(e){e.textContent="";e.hidden=true;}}
  function clearValidation(){if(!$("validationSummary"))return;$("validationSummary").hidden=true;$("validationList").innerHTML="";document.querySelectorAll("#dynamicFields .field").forEach(f=>f.classList.remove("invalid"));document.querySelectorAll(".field-error").forEach(e=>{e.hidden=true;e.textContent="";});}
  function showValidation(errors){const list=$("validationList");list.innerHTML="";errors.forEach(x=>{setError(x.field.key,x.message);const li=document.createElement("li");li.textContent=x.field.label+": "+x.message;list.appendChild(li);});$("validationSummary").hidden=false;document.querySelector("#dynamicFields .field.invalid:not([hidden])")?.scrollIntoView({behavior:"smooth",block:"center"});}

  function requireTestChoice(){
    if(!mayIdentifyTest())return true;
    if(state.form?.id==="IMPACTO_SOCIAL")return true;
    if(state.isTest===true||state.isTest===false){
      $("formTestChoiceError")?.setAttribute("hidden","");
      return true;
    }
    const message="Antes de continuar, elegí si este formulario es una prueba (QA) o un registro real.";
    const error=$("formTestChoiceError");
    if(error){error.textContent=message;error.hidden=false;}
    setStatus(message,"error");
    const box=$("formTestFlag");
    if(box){box.hidden=false;box.scrollIntoView({behavior:"smooth",block:"center"});}
    return false;
  }

  async function review(){
    if(!requireTestChoice())return;
    if(backgroundTerritoryEnabled()){
      if(state.gpsCapturePending||!window.FIBRAZO_BACKGROUND_TERRITORY.validPoint(state.gps)){
        setStatus("Primero captura la coordenada del punto o ingrésala manualmente. Barrio y estrato pueden quedar pendientes.","error");
        return;
      }
    }else{
    if(isExplorationForm()&&state.gpsCapturePending){
      setStatus("Esperando la ubicación GPS antes de revisar las respuestas…","");
      try{await state.gpsCapturePromise;}catch(_){}
    }
    if(isExplorationForm()&&state.geoPromise){
      setStatus("Terminando ubicación y datos territoriales…","");
      try{await state.geoPromise;}catch(_){}
    }
    if(isExplorationForm()&&state.gps&&!state.locationValidated){setStatus("Validando datos territoriales antes del resumen…","");try{state.geoPromise=resolveExplorationMunicipality(state.gps.lat,state.gps.lng,"coordenadas");await state.geoPromise;}catch(_){}finally{state.geoPromise=null;}}
    }
    const errors=socialQaActive()?validateSection(0,true):validateAll();if(errors.length){const sections=activeSections(),idx=sections.findIndex(s=>s.id===errors[0].field.section);state.maxSectionReached=Math.max(state.maxSectionReached,sections.length-1);if(idx>=0&&idx!==state.sectionIndex){state.sectionIndex=idx;renderSection();}showValidation(errors.filter(x=>x.field.section===currentSection().id));return;}
    $("formWorkspace").hidden=true;$("reviewWorkspace").hidden=false;$("successWorkspace").hidden=true;buildReview();setStatus("","");window.scrollTo({top:0,behavior:"smooth"});
  }
  function edit(){$("reviewWorkspace").hidden=true;$("formWorkspace").hidden=false;renderSection();}
  function buildReview(){
    const host=$("reviewContent");host.innerHTML="";
    if(mayIdentifyTest()){
      const decision=document.createElement("section");
      decision.className="review-section";
      decision.innerHTML='<div class="review-section-head"><span>CLASIFICACIÓN DEL REGISTRO</span><h2>'+
        (state.isTest===true?"PRUEBA QA · excluida del análisis":"REAL · registro operativo")+
        '</h2></div>';
      host.appendChild(decision);
    }
    if(pendingTerritory()){
      const notice=document.createElement("p");notice.className="review-territory-pending";notice.setAttribute("role","status");
      notice.textContent="Barrio y estrato se completarán en segundo plano desde esta coordenada. Al guardar puedes empezar otra respuesta.";
      host.appendChild(notice);
    }
    activeSections().forEach(section=>{const visible=state.form.fields.filter(f=>f.section===section.id&&conditionMet(f));if(!visible.length)return;const card=document.createElement("section");card.className="review-section";const rows=visible.map(f=>'<div class="review-row"><span>'+esc(f.label)+'</span><strong>'+esc(reviewValue(f))+'</strong></div>').join("");card.innerHTML='<div class="review-section-head"><span>SECCIÓN</span><h2>'+esc(section.title)+"</h2></div>"+rows;host.appendChild(card);});
  }
  function reviewValue(field){
    if(field.type==="gps"||field.type==="coordinates"||field.type==="coordinates-social"){
      if(!state.gps)return"—";
      const accuracy=Number.isFinite(Number(state.gps.accuracy))?" · ±"+Math.round(Number(state.gps.accuracy))+" m":"";
      return state.gps.lat.toFixed(6)+", "+state.gps.lng.toFixed(6)+accuracy+(state.gps.cityDetected?" · "+state.gps.cityDetected:"");
    }
    if(field.key==="estrato"&&state.gps&&String(state.gps.estratoStatus||"").startsWith("QA_")){
      const chosen=String(fieldValue("estrato")||"Sin información");
      const alternatives=(state.gps.estratoQaCandidates||[]).map(x=>"E"+x.estrato+" "+Number(x.distanceM).toFixed(1)+" m").join("; ");
      return chosen+" · sugerencia provisional QA, no canónica"+(alternatives?" · candidatos: "+alternatives:"");
    }
    if(field.key==="sector_barrio"&&state.gps?.barrioStatus==="QA_DENTRO")
      return String(fieldValue("sector_barrio")||"—")+" · coincidencia exacta QA (no canónica)";
    if((field.key==="estrato"||field.key==="sector_barrio")&&state.gps){
      const prefix=field.key==="estrato"?"estrato":"barrio";
      const geoState=String(state.gps[prefix+"Status"]||"");
      if(geoState){
        const base=String(fieldValue(field.key)||"—");
        const near=String(state.gps[prefix+"Nearby"]||"");
        const distance=distanceNumber(state.gps[prefix+"DistanceM"]);
        const baseNorm=base.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
        if(geoState==="DENTRO"){
          if(prefix==="estrato"&&baseNorm==="sin informacion")return base+" · dentro de un polígono cuyo estrato no está informado";
          return base+" · coincidencia exacta";
        }
        if(geoState==="FUERA")return base+" · fuera del polígono"+(near?" · más cercano: "+near:"")+(distance!==null?" · distancia: "+Math.round(distance)+" m":"");
        if(geoState==="SIN_CAPA_CANONICA")return base+" · sin capa canónica disponible";
        if(geoState==="SIN_CAPA")return base+" · sin capa disponible";
      }
    }
    if(field.type==="institution-compare"){
      try{const x=JSON.parse(fieldValue(field.key)||"{}");return Object.keys(x).length+" dato(s) revisado(s) · "+Object.values(x).filter(v=>v.decision==="Modificar").length+" modificación(es) propuesta(s)";}catch(_){return"Sin datos revisados";}
    }
    if(field.type==="photos")return state.photos.length?state.photos.length+" foto"+(state.photos.length===1?"":"s"):"—";
    if(field.type==="photo-single")return state.photos.some(p=>p.fieldKey===field.key)?"1 foto":"—";
    const v=fieldValue(field.key);if(Array.isArray(v))return v.length?v.join(", "):"—";if(!v)return"—";if(field.type==="currency")return"$ "+Number(v).toLocaleString("es-CO");if(field.type==="date-flex")return isoToDmy(v);if(field.suffix)return v+" "+field.suffix;return String(v);
  }

  async function submit(){
    const u=currentUser();if(!state.form||(!u&&!publicMode))return;
    if(!requireTestChoice()){
      $("reviewWorkspace").hidden=true;$("formWorkspace").hidden=false;$("successWorkspace").hidden=true;
      state.sectionIndex=activeSections().length-1;renderSection();
      requireTestChoice();
      return;
    }
    // Defense if the user returned to review while a fix is still pending.
    if(state.form.fields.some(f=>(f.type==="gps"||f.type==="coordinates")&&f.required)&&(state.gpsCapturePending||!window.FIBRAZO_BACKGROUND_TERRITORY.validPoint(state.gps))){
      $("reviewWorkspace").hidden=true;$("formWorkspace").hidden=false;
      const coordinateSection=state.form.fields.find(f=>f.type==="gps"||f.type==="coordinates")?.section;
      const index=activeSections().findIndex(section=>section.id===coordinateSection);
      if(index>=0)state.sectionIndex=index;
      renderSection();
      setStatus(state.gpsCapturePending?"El GPS sigue buscando: aguardá o ingresá una coordenada.":"No se obtuvo una coordenada. Reintentá GPS o ingresala manualmente.","error");
      return;
    }
    const btn=$("confirmSubmit");btn.disabled=true;setStatus("Guardando respuesta…","");
    if(state.form.id==="EXPLORACION_PRESENCIAL"){saveLastOperators();saveLastInfrastructure();}
    if(state.form.id==="INTELIGENCIA_OPERADOR")saveLastOperatorTendidoQuality();
    const payload={
      formId:state.form.id,
      data:collectData(),
      location:state.gps?JSON.parse(JSON.stringify(state.gps)):null,
      photos:state.form.id==="INTELIGENCIA_OPERADOR"
        ?["foto_modelo_caja","foto_nomenclatura_caja","foto_marquilla","foto_tipo_tensor","foto_marquilla_drop","foto_tensor_acometida"].map(key=>state.photos.find(p=>p.fieldKey===key)||null).filter(Boolean)
        :state.photos,
      user:{email:u?.email||""},
      isTest:mayIdentifyTest()&&state.isTest,
      clientTimestamp:new Date().toISOString(),
      startedAt:state.startedAt,
      website:$("publicWebsite")?.value||"",
      publicMode,
      editId:state.editId||"",
      existingPhotoFields:state.existingPhotoFields||{}
    };
    // Defensa: una sugerencia de QA jamás se guarda como estrato
    // operativo cuando el usuario desmarca el indicador de prueba.
    if(!payload.isTest&&String(payload.location?.estratoStatus||"").startsWith("QA_")){
      payload.data.estrato=state.qaReference?.canonicalValue||"Sin información";
      payload.location.estratoStatus=state.qaReference?.canonicalStatus||"SIN_CAPA";
      payload.location.estratoSource=state.qaReference?.canonicalSource||"";
      payload.location.estratoMatch=state.qaReference?.canonicalMatch||"";
      // Reference neighborhoods must not enter a real submission either.
      if(String(payload.location?.barrioStatus||"").startsWith("QA_")){
        payload.data.sector_barrio=state.qaReference?.canonicalBarrio||"";
        payload.location.barrioStatus=state.qaReference?.canonicalBarrioStatus||"SIN_CAPA";
        payload.location.barrioSource=state.qaReference?.canonicalBarrioSource||"";
      }
      delete payload.location.estratoQaSuggested;
      delete payload.location.estratoQaCandidates;
      delete payload.location.estratoQaSelected;
    }
    if(!payload.isTest&&String(payload.location?.barrioStatus||"").startsWith("QA_")){
      payload.data.sector_barrio=state.qaReference?.canonicalBarrio||"";
      payload.location.barrioStatus=state.qaReference?.canonicalBarrioStatus||"SIN_CAPA";
      payload.location.barrioSource=state.qaReference?.canonicalBarrioSource||"";
    }
    if(backgroundTerritoryEnabled()){
      const manualFields={};
      for(const key of ["municipio","sector_barrio","estrato"]){
        const node=document.querySelector('[name="'+key+'"]');
        manualFields[key]=node?.dataset.geoManual==="1"||(!!String(payload.data[key]||"").trim()&&node?.dataset.geoAuto!=="1"&&node?.dataset.qaAuto!=="1");
      }
      Object.assign(payload,window.FIBRAZO_BACKGROUND_TERRITORY.snapshot(payload,{pending:pendingTerritory(),manualFields,cityHint:territorialCityHint()}));
    }
    try{
      let result;
      if(publicMode){
        const headers={"Content-Type":"application/json"};
        if(state.policy?.collectEmail!==false&&u?.getIdToken)headers.Authorization="Bearer "+await u.getIdToken();
        const r=await fetch("/api/submissions",{method:"POST",headers,body:JSON.stringify(payload)});
        result=await r.json();
        if(!r.ok){
          const message=result.error==="ALREADY_RESPONDED"?"Esta cuenta ya respondió este formulario.":result.error||"No se pudo guardar la respuesta.";
          throw new Error(message);
        }
      }else if(location.hostname.endsWith("github.io")){
        const id="PREVIEW-"+Date.now(),saved=JSON.parse(localStorage.getItem("fibrazoFormsPreview")||"[]");
        saved.unshift({id,...payload});localStorage.setItem("fibrazoFormsPreview",JSON.stringify(saved.slice(0,100)));result={id,queued:false};
      }else if(window.FIBRAZO_OFFLINE){
        payload.clientSubmissionId=window.FIBRAZO_OFFLINE.createSubmissionId(state.form.id);
        result=await window.FIBRAZO_OFFLINE.submit(payload);
      }else{
        const token=await u.getIdToken();
        const r=await fetch("/api/submissions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(payload)});
        result=await r.json();
        if(!r.ok)throw new Error(result.error||"No se pudo guardar la respuesta.");
      }

      for(const key of ["operador","isp_1","isp_2","isp_3","isp_4"])rememberIspName(payload.data?.[key]);
      state.queuedCompletionId=result?.queued?result.id:"";
      if(result?.queued&&payload.backgroundTerritory){state.submissionQueued=true;state.geoLookupId++;state.geoLookupCancelled=true;state.geoController?.abort();state.geoPromise=null;}
      $("reviewWorkspace").hidden=true;$("formWorkspace").hidden=true;$("successWorkspace").hidden=false;
      const recordedWho=state.policy?.collectEmail===false?"Respuesta anónima":(u?.email||"—");
      $("successEmail").textContent=recordedWho;
      paintCompletionStatus(result);
      if(result?.queued)window.FIBRAZO_OFFLINE?.completion?.(result.id).then(completed=>{if(completed&&state.queuedCompletionId===result.id&&!$("successWorkspace").hidden)paintCompletionStatus(completed);}).catch(()=>{});
      if(payload.isTest&&$("successMessage"))$("successMessage").textContent=result?.queued?"Prueba guardada en cola. No se analizará al sincronizarse.":"Prueba registrada para QA. Excluida de estadísticas y de la base maestra.";
      window.FIBRAZO_OFFLINE?.refreshUi?.();
      if(isExplorationForm()&&!result?.queued){
        window.dispatchEvent(new CustomEvent("fibrazo:submission-saved",{detail:{formId:state.form.id,id:result?.id||""}}));
      }
      window.scrollTo({top:0,behavior:"smooth"});
    }catch(e){
      const msg=["VALID_COORDINATE_REQUIRED","GPS_REQUIRED"].includes(e.message)?"Falta una coordenada válida. Vuelve a editar la ubicación original del punto y reintenta; tus respuestas siguen en pantalla.":e.message==="Failed to fetch"?"No se pudo contactar al servidor. Tus respuestas siguen en esta pantalla; reintenta con conexión estable.":e.message||"No se pudo guardar la respuesta.";
      setStatus("🔴 "+msg+" La encuesta no se considera finalizada hasta que puedas reintentar.","error");
      const summary=$("validationSummary"),list=$("validationList");
      if(summary&&list){summary.hidden=false;list.innerHTML="<li>"+esc(msg)+"</li>";}
    }finally{btn.disabled=false;}
  }

  function paintCompletionStatus(result){
    const workspace=$("successWorkspace"),title=$("successTitle"),message=$("successMessage"),icon=$("successIcon");
    const card=$("successStatusCard"),statusTitle=$("successStatusTitle"),statusDetail=$("successStatusDetail");
    const pointWrap=$("successPointWrap"),point=$("successPoint");
    workspace?.classList.remove("status-ok","status-pending","status-error");
    card?.classList.remove("status-ok","status-pending","status-error");
    if(pointWrap)pointWrap.hidden=true;

    if(result?.queued){
      workspace?.classList.add("status-pending");card?.classList.add("status-pending");
      if(icon)icon.textContent="!";
      if(title)title.textContent=state.editId?"Edición guardada en el dispositivo":"Encuesta guardada en el dispositivo";
      if(message)message.textContent=state.editId?"Los cambios están guardados en este teléfono. El registro original se actualizará al sincronizar.":"La encuesta quedó segura localmente y todavía no llegó al servidor.";
      if(statusTitle)statusTitle.textContent=result.territorialPending?"Datos territoriales pendientes":"Pendiente de sincronización";
      if(statusDetail)statusDetail.textContent=result.territorialPending?"Se completarán barrio y estrato desde la coordenada guardada y luego se enviará. Ya puedes completar otra respuesta.":navigator.onLine?"Se está enviando en segundo plano. Ya puedes completar otra respuesta.":"Se enviará automáticamente cuando vuelva la conexión. Ya puedes completar otra respuesta.";
      return;
    }

    if(result?.competitionPending&&!result?.territorialPending){
      workspace?.classList.add("status-pending");card?.classList.add("status-pending");
      if(title)title.textContent="Encuesta recibida en Forms";
      if(statusTitle)statusTitle.textContent="Competencia pendiente de consolidar";
      if(statusDetail)statusDetail.textContent="La respuesta está guardada en el servidor. La consolidación se reintentará automáticamente desde Pendientes; ya puedes continuar.";
      return;
    }
    if(result?.territorialPending||(isExplorationForm()&&result?.masterSync&&!result.masterSync.ok)){
      workspace?.classList.add("status-pending");card?.classList.add("status-pending");
      if(icon)icon.textContent="!";
      if(title)title.textContent="Encuesta guardada";
      if(message)message.textContent="La respuesta quedó registrada correctamente en FIBRAZO Forms.";
      if(statusTitle)statusTitle.textContent="Revisión territorial pendiente";
      if(statusDetail)statusDetail.textContent="La respuesta fue recibida, pero falta completar la conciliación territorial. Revisa Pendientes. Motivo: "+friendlySyncReason(result.masterSync?.reason);
      return;
    }

    workspace?.classList.add("status-ok");card?.classList.add("status-ok");
    if(icon)icon.textContent="✓";
    if(title)title.textContent="Encuesta completada correctamente";
    if(message)message.textContent=state.policy?.completionMessage||"La información fue guardada correctamente.";
    if(statusTitle)statusTitle.textContent="Todo correcto";
    if(statusDetail){
      if(isExplorationForm()&&result?.masterSync?.scope==="GLOBAL_ONLY"){
        statusDetail.textContent="La respuesta quedó guardada correctamente en el registro general. No se asignó a un proyecto geográfico específico.";
      }else{
        statusDetail.textContent=isExplorationForm()?"La respuesta quedó guardada y procesada en el proyecto geográfico correspondiente.":"La respuesta quedó guardada correctamente.";
      }
    }
    if(isExplorationForm()&&result?.masterSync?.pointId&&pointWrap&&point){
      pointWrap.hidden=false;point.textContent=result.masterSync.pointId;
    }
  }

  function friendlySyncReason(reason){
    const map={
      MASTER_ACCESS_DENIED:"la integración no tiene acceso de edición al Sheet maestro",
      MASTER_NOT_FOUND:"no se encontró el Sheet maestro configurado",
      MASTER_RATE_LIMIT:"Google limitó temporalmente las solicitudes",
      MASTER_TIMEOUT:"la sincronización excedió el tiempo disponible",
      COMPETITION_SYNC_PENDING:"el punto maestro se creó, pero falta registrar su información de competencia; requiere conciliación sin duplicar el punto",
      OUTSIDE_STUDY_AREA:"la coordenada está fuera del área de estudio de Bucaramanga, Floridablanca, Girón y Piedecuesta",
      NO_POLYGON_DATA:"no fue posible relacionar la coordenada con la base geográfica",
      SYNC_ERROR:"se produjo un error técnico en la integración",
      PENDIENTE:"la sincronización quedó pendiente"
    };
    return map[String(reason||"")]||String(reason||"pendiente");
  }

  function collectData(){const d={};state.form.fields.forEach(f=>{if(f.type==="gps"||f.type==="coordinates"||f.type==="photos"||f.type==="photo-single"||f.type==="info"||(!socialQaActive()&&!conditionMet(f)))return;d[f.key]=fieldValue(f.key);});return d;}
  function operatorSnapshot(){
    const keys=["tigo_hfc","tigo_ftth","claro_hfc","claro_ftth","movistar","isp_1","isp_1_calidad","isp_2","isp_2_calidad","isp_3","isp_3_calidad","isp_4","isp_4_calidad"];
    return Object.fromEntries(keys.map(k=>[k,fieldValue(k)]).filter(([,v])=>v!==undefined&&v!==null&&v!==""));
  }
  function saveLastOperators(){
    if(state.form?.id!=="EXPLORACION_PRESENCIAL")return;
    try{localStorage.setItem("fibrazo:last-operators",JSON.stringify(operatorSnapshot()));}catch(_){}
  }
  function restoreLastOperators(){
    let saved={};try{saved=JSON.parse(localStorage.getItem("fibrazo:last-operators")||"{}");}catch(_){}
    for(const [key,value] of Object.entries(saved)){
      if(/^isp_[1-4]_calidad$/.test(key))continue;
      const node=document.querySelector('[name="'+css(key)+'"]');if(!node)continue;
      if(node.type==="hidden"){
        node.value=value;
        const holder=node.closest(".binary-toggle,.segmented-control");
        if(holder?.classList.contains("binary-toggle")){
          paintBinaryToggle(holder,value);
        }else{
          holder?.querySelectorAll(".segment-option").forEach(b=>{const on=normalizeCityName(b.textContent)===normalizeCityName(value);b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));});
        }
      } else {
        node.value=value;
        const shell=node.closest(".isp-field-state");
        if(shell){
          const v=String(value||"").trim();
          shell.classList.toggle("isp-none",!v||v==="Sin ISP");
          shell.classList.toggle("isp-unknown",v==="Sin Identificar");
          shell.classList.toggle("isp-known",!!v&&v!=="Sin ISP"&&v!=="Sin Identificar");
          shell.querySelector(".isp-suggestion-list")?.setAttribute("hidden","");
        }
        node.dispatchEvent(new Event("change",{bubbles:true}));
      }
    }
    for(let i=1;i<=4;i++){
      const key="isp_"+i;
      const current=String(fieldValue(key)||"").trim();
      const original=String(saved[key]||"").trim();
      const quality=String(saved[key+"_calidad"]||"");
      paintSegmentedValue(key+"_calidad",current&&current!=="Sin ISP"&&normalizeCityName(current)===normalizeCityName(original)&&["1","2","3","4","5"].includes(quality)?quality:"");
    }
    updateVisibility();
  }
  // FO-CHG-069: persistent, accessible status independent of the active section.
  // It never claims an unavailable barrio/estrato/troncal was assigned.
  function updateTerritorialProgress(){
    const box=$("territorialProgress");
    if(!box)return;
    const phase=isExplorationForm()?state.territorialProgress:null;
    const copy={
      gps:["Buscando ubicación por GPS…","Podés continuar con las otras secciones mientras se obtiene la coordenada."],
      territorial:["Consultando información territorial…","Buscando municipio, barrio, estrato y troncal para la coordenada obtenida."],
      complete:["Consulta territorial finalizada","Se actualizaron los datos disponibles. Revisá los campos antes de guardar."],
      warning:["No se completó la búsqueda territorial","Revisá los datos disponibles; podés corregir la coordenada o reintentar la consulta."]
    };
    const selected=copy[phase];
    box.hidden=!selected;
    if(!selected)return;
    box.dataset.phase=phase;
    const title=$("territorialProgressTitle"),detail=$("territorialProgressDetail");
    if(title)title.textContent=selected[0];
    if(detail)detail.textContent=selected[1];
  }
  function setTerritorialProgress(phase){
    if(!isExplorationForm())return;
    state.territorialProgress=phase;
    updateTerritorialProgress();
  }

  function setStatus(m,t){if(!$("saveStatus"))return;const warning=t!=="error"&&/segundo plano|pendiente|reintentar|sincronizando/i.test(m||"");$("saveStatus").textContent=m;$("saveStatus").className="save-status"+(t?" "+t:"")+(warning?" background-notice":"");$("saveStatus").setAttribute("role","status");}

  function captureChurnGpsAutomatically(){
    if(state.form?.id!=="CHURN"||state.gps)return;
    const field=document.querySelector('[data-key="coordenadas"]');
    const value=field?.querySelector(".gps-value");
    const btn=field?.querySelector("button");
    if(value&&btn){
      value.textContent="Obteniendo ubicación automáticamente…";
      captureGps(value,btn,"coordenadas");
    }
  }

  function captureGps(value,btn,key){
    if(!navigator.geolocation){setTerritorialProgress("warning");if(value._onGpsStatus)value._onGpsStatus("GPS no disponible en este navegador.");else value.textContent="GPS no disponible en este navegador.";return;}
    btn.disabled=true;btn.textContent="Buscando mejor señal…";state.locationBusy=isExplorationForm()&&key==="coordenadas";state.gpsCapturePending=isExplorationForm()&&key==="coordenadas";state.locationValidated=false;
    if(isExplorationForm()&&key==="coordenadas")setTerritorialProgress("gps");
    let settleCapture=()=>{};
    if(state.gpsCapturePending){
      const task=new Promise(resolve=>{
        settleCapture=success=>{
          if(state.gpsCapturePromise===task){
            state.gpsCapturePromise=null;
            state.gpsCapturePending=false;
          }
          resolve(success);
        };
      });
      state.gpsCapturePromise=task;
    }
    const captureForm=state.form,captureStartedAt=state.startedAt;
    let best=null,finished=false,watchId=null,timer=null;
    state.cancelGpsCapture=()=>{
      if(finished)return;
      finished=true;
      if(watchId!==null)navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      settleCapture(false);
      if(state.form===captureForm&&state.startedAt===captureStartedAt){
        state.locationBusy=false;
        btn.disabled=false;
        btn.textContent=btn.dataset.gpsOriginalLabel||"Actualizar ubicación";
        if(value._onGpsSettled)value._onGpsSettled();
      }
      state.cancelGpsCapture=null;
    };
    const finish=async p=>{
      if(finished)return;finished=true;if(watchId!==null)navigator.geolocation.clearWatch(watchId);clearTimeout(timer);
      if(state.form!==captureForm||state.startedAt!==captureStartedAt){settleCapture(false);return;}
      state.cancelGpsCapture=null;
      if(!p){
        settleCapture(false);
        setTerritorialProgress("warning");
        if(value._onGpsStatus)value._onGpsStatus("No se pudo obtener el GPS. Revisa el permiso del navegador.");
        else value.textContent="No se pudo obtener la ubicación. Revisa el permiso del navegador.";
        btn.disabled=false;btn.textContent=btn.dataset.gpsOriginalLabel||"Reintentar";
        state.locationBusy=false;
        if(value._onGpsSettled)value._onGpsSettled();
        setStatus("No se obtuvo el GPS. Podés volver a Coordenada para reintentar o pegar una.","error");
        return;
      }
      const advanceAfterGps=(state.form?.id==="EXPLORACION_PRESENCIAL"||state.form?.id==="INTELIGENCIA_OPERADOR")&&key==="coordenadas"&&currentSection()?.id==="coordenada"&&!state.gps&&!value.closest(".gps-executive");
      invalidateTerritorialOnCoordinateChange(p.coords.latitude,p.coords.longitude);state.gps={lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,cityDetected:"",citySource:""};
      if(value._onGpsCaptured)value._onGpsCaptured(state.gps);
      else value.textContent=state.gps.lat.toFixed(6)+", "+state.gps.lng.toFixed(6)+" · ±"+Math.round(state.gps.accuracy)+" m";
      // Register territorial enrichment BEFORE signaling GPS completion.
      // Review can now safely await the same in-flight lookup even when the
      // user advanced to another section during geolocation.
      const gpsPoint={lat:state.gps.lat,lng:state.gps.lng};
      if(isExplorationForm()&&key==="coordenadas")setTerritorialProgress("territorial");
      const territorialTask=isExplorationForm()&&key==="coordenadas"
        ?Promise.resolve().then(()=>resolveExplorationMunicipality(gpsPoint.lat,gpsPoint.lng,key))
        :null;
      if(territorialTask)state.geoPromise=territorialTask;
      settleCapture(true);
      const gpsInputNode=document.querySelector(".gps-manual-editor input");if(gpsInputNode)gpsInputNode.value=state.gps.lat.toFixed(6)+", "+state.gps.lng.toFixed(6);
      const accuracyNotice=document.querySelector("[data-gps-accuracy]");if(accuracyNotice){accuracyNotice.textContent="Precisión GPS: ±"+Math.round(state.gps.accuracy)+" m";accuracyNotice.hidden=false;}
      const summaryValue=document.querySelector(".territorial-coordinate-summary .territorial-coordinate-value");
      if(summaryValue&&summaryValue!==value){
        if(summaryValue._onGpsCaptured)summaryValue._onGpsCaptured(state.gps);
        else summaryValue.textContent="Precisión GPS: ±"+Math.round(state.gps.accuracy)+" m";
      }
      const summaryInput=document.querySelector(".territorial-coordinate-summary .territorial-coordinate-edit input");
      if(summaryInput)summaryInput.value=state.gps.lat.toFixed(7)+", "+state.gps.lng.toFixed(7);
      if(advanceAfterGps&&currentSection()?.id==="coordenada"){
        state.sectionIndex++;state.maxSectionReached=Math.max(state.maxSectionReached,state.sectionIndex);renderSection();
      }
      if(state.form?.id==="CHURN"&&key==="coordenadas"){
        const fallback=detectConfiguredCityOffline(state.gps.lat,state.gps.lng);
        if(fallback)applyDetectedCity(fallback);
        const cityStatus=document.querySelector('[data-gps-city-for="coordenadas"]');
        if(cityStatus&&!fallback)cityStatus.textContent=navigator.onLine?"Ciudad GPS: identificando…":"Ciudad GPS: sin conexión · selección manual disponible";
        if(navigator.onLine){
          const resolved=await reverseGeocodeCity(state.gps.lat,state.gps.lng);
          if(resolved)applyDetectedCity(resolved);
          else if(cityStatus&&!fallback)cityStatus.textContent="Ciudad GPS: no se pudo identificar · selección manual disponible";
        }
      }else if(territorialTask){
        try{await territorialTask;}
        catch(error){
          console.error("GPS_TERRITORIAL_BACKGROUND_ERROR",error?.message||"LOOKUP_FAILED");
          if(state.form===captureForm&&state.startedAt===captureStartedAt&&!state.submissionQueued)setStatus("Se obtuvo el GPS, pero la consulta territorial no terminó. Podés reintentarla en Validación territorial.","error");
        }finally{
          if(state.geoPromise===territorialTask)state.geoPromise=null;
        }
      }
      if(state.form!==captureForm||state.startedAt!==captureStartedAt||state.submissionQueued)return;
      btn.disabled=false;btn.textContent=btn.dataset.gpsOriginalLabel||"Actualizar ubicación";state.locationBusy=false;if(value._onGpsSettled)value._onGpsSettled();clearError(key);
    };
    const onPosition=p=>{
      if(!best||Number(p.coords.accuracy)<Number(best.coords.accuracy))best=p;
      if(best){if(value._onGpsStatus)value._onGpsStatus("Buscando señal GPS… ±"+Math.round(best.coords.accuracy)+" m");else value.textContent="Buscando precisión… mejor lectura ±"+Math.round(best.coords.accuracy)+" m";}
      if(Number(p.coords.accuracy)<=12)finish(p);
    };
    try{watchId=navigator.geolocation.watchPosition(onPosition,error=>{if(error?.code===1)finish(null);}, {enableHighAccuracy:true,maximumAge:0,timeout:18000});}
    catch(_){watchId=null;}
    timer=setTimeout(()=>finish(best),10000);
  }

  function normalizeCityName(value){
    return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
  }

  function applyDetectedCity(cityName,source="gps"){
    const city=String(cityName||"").trim();
    if(!city)return;
    const fieldKey=state.form?.id==="CHURN"?"ciudad":(state.form?.id==="EXPLORACION_PRESENCIAL"||state.form?.id==="INTELIGENCIA_OPERADOR")?"municipio":"";
    const control=fieldKey?document.querySelector('[name="'+css(fieldKey)+'"]'):null;
    if(control?.dataset.geoManual==="1"&&source!=="manual"){
      if(state.gps){state.gps.cityTerritorialSuggested=city;state.gps.cityTerritorialSource=source;}
      return;
    }
    state.detectedCity=city;state.citySource=source;
    if(state.gps){state.gps.cityDetected=city;state.gps.citySource=source;}
    const status=document.querySelector('[data-gps-city-for="coordenadas"]');
    if(status)status.textContent=(isExplorationForm()?"Municipio: ":"Ciudad GPS: ")+city;
    if(!control)return;
    control.dataset.autoGps="1";
    if(control.tagName==="SELECT"){
      control.querySelectorAll('[data-gps-detected="1"]').forEach(o=>o.remove());
      const configured=state.form?.fields?.find(f=>f.key===fieldKey)?.options||[];
      const match=configured.find(item=>normalizeCityName(item)===normalizeCityName(city));
      if(match)control.value=match;
      else{
        const opt=document.createElement("option");
        opt.value=city;opt.textContent=city+" · detectada por GPS";opt.disabled=true;opt.selected=true;opt.dataset.gpsDetected="1";
        control.insertBefore(opt,control.options[1]||null);
      }
    }else{
      control.value=city;
    }
    delete control.dataset.autoGps;
    clearError(fieldKey);
  }

  function isExplorationForm(){
    return state.form?.id==="EXPLORACION"||state.form?.id==="EXPLORACION_PRESENCIAL"||state.form?.id==="INTELIGENCIA_OPERADOR";
  }

  function parseCoordinateText(value){
    const m=String(value||"").trim().match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if(!m)return null;
    const lat=Number(m[1]),lng=Number(m[2]);
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<-90||lat>90||lng<-180||lng>180)return null;
    return {lat,lng};
  }

  function geoStatus(message,{busy=false,hidden=false,retry=false}={}){
    const box=document.querySelector("[data-geo-enrichment='1']");
    const text=box?.querySelector("[data-geo-enrichment-text='1']");
    const stop=box?.querySelector("[data-geo-stop='1']");
    if(!box)return;
    box.hidden=hidden;
    box.classList.toggle("background-notice",!hidden&&(busy||retry));
    box.setAttribute("role","status");
    if(text)text.textContent=message||"";
    if(stop){
      stop.hidden=!(busy||retry);
      stop.textContent=busy?"Detener búsqueda":"Reintentar búsqueda";
      stop.dataset.geoMode=busy?"stop":"retry";
    }
  }

  function handleGeoAction(){
    const mode=this?.dataset?.geoMode||"stop";
    if(mode==="retry")return restartGeoLookup();
    cancelGeoLookup("Búsqueda detenida. Puedes continuar manualmente o reiniciarla.");
  }

  function cancelGeoLookup(message="Búsqueda detenida. Puedes continuar."){
    state.geoLookupCancelled=true;
    state.geoController?.abort();state.geoController=null;
    geoStatus(message,{busy:false,retry:true});
  }

  function restartGeoLookup(){
    if(!state.gps)return;
    state.geoLookupCancelled=false;
    return resolveExplorationMunicipality(state.gps.lat,state.gps.lng,"coordenadas");
  }

  function setGeoField(key,value,emptyValue=""){
    const control=document.querySelector('[name="'+css(key)+'"]');
    if(!control||control.dataset.geoManual==="1")return;
    const hasValue=value!==undefined&&value!==null&&String(value).trim()!=="";
    control.dataset.geoWriting="1";
    control.value=hasValue?String(value):String(emptyValue||"");
    control.dataset.geoAuto="1";
    delete control.dataset.geoWriting;
    clearError(key);
  }

  // FO-CHG-063: provisional value only for corporate QA tests, never a
  // canonical territorial assignment or a production classification.
  function refreshQaStratumAutofill(){
    const box=document.querySelector('[data-key="estrato"]');
    const control=box?.querySelector('[name="estrato"]');
    if(!box||!control)return;
    const ref=state.qaReference;
    const current=!!state.gps&&!!ref&&Number(ref.lat)===Number(state.gps.lat)&&Number(ref.lng)===Number(state.gps.lng);
    const allowed=mayIdentifyTest()&&state.isTest!==false&&isExplorationForm()&&current;
    const suggested=allowed?window.FIBRAZO_QA_STRATUM_POLICY?.suggest(ref.reference):null;
    const label=box.querySelector(".field-label");
    if(label)label.textContent=suggested?"Estrato sugerido (QA · no canónico)":"Estrato automático (Motor Territorial)";
    const info=box.querySelector('[data-geo-info-for="estrato"]');
    if(!suggested){
      if(control.dataset.qaSession==="1"){
        delete control.dataset.qaAuto;
        delete control.dataset.qaSession;
        delete control.dataset.geoManual;
        setGeoField("estrato",ref?.canonicalValue||"","Sin información");
      }
      if(ref&&state.gps){
        state.gps.estratoStatus=ref.canonicalStatus;
        state.gps.estratoSource=ref.canonicalSource;
        state.gps.estratoMatch=ref.canonicalMatch;
        state.gps.estratoNearby=ref.canonicalNearby;
        state.gps.estratoDistanceM=ref.canonicalDistanceM;
        delete state.gps.estratoQaSuggested;
        delete state.gps.estratoQaCandidates;
        delete state.gps.estratoQaSelected;
      }
      if(info&&ref){info.textContent=ref.message||"";info.hidden=!ref.message;}
      return;
    }
    control.dataset.qaSession="1";
    if(control.dataset.geoManual!=="1"){
      setGeoField("estrato",suggested.value,"Sin información");
      control.dataset.qaAuto="1";
    }
    const selected=String(control.value||"");
    const description=suggested.candidates.map(item=>
      "Estrato "+item.estrato+(suggested.match==="QA_DENTRO"?" (dentro)":" (cercano: "+item.distanceM.toFixed(1).replace(".",",")+" m)")
    ).join(" · ");
    if(state.gps){
      state.gps.estratoStatus=control.dataset.geoManual==="1"?"QA_SELECCION_MANUAL":"QA_SUGERIDO";
      state.gps.estratoSource="MultiPolygon precalculado · QA referencial, no canónico";
      state.gps.estratoMatch=suggested.match;
      state.gps.estratoNearby=suggested.candidates.filter(item=>item.estrato!==selected).map(item=>item.estrato).join(", ");
      state.gps.estratoDistanceM=suggested.candidates.find(item=>item.estrato===selected)?.distanceM??null;
      state.gps.estratoQaSuggested=suggested.value;
      state.gps.estratoQaCandidates=suggested.candidates;
      state.gps.estratoQaSelected=selected;
    }
    if(info){
      info.textContent="Sugerencia QA: "+description+
        (suggested.ambiguous?" · Hay varios estratos cercanos; verificá y corregí la selección si corresponde.":"")+
        " · Valor provisional, no es clasificación canónica.";
      info.className="field-geo-info geo-outside";
      info.hidden=false;
    }
  }

  // FO-CHG-065: neighborhood uses the exact same DENTRO/FUERA semantics
  // as the canonical engine. Pilot values are only suggested for QA testing.
  function refreshQaNeighborhood(){
    const control=document.querySelector('[name="sector_barrio"]');
    const info=document.querySelector('[data-geo-info-for="sector_barrio"]');
    const ref=state.qaReference;
    if(!control||!info||!ref)return;
    const matched=!!state.gps&&Number(ref.lat)===Number(state.gps.lat)&&Number(ref.lng)===Number(state.gps.lng);
    const allowed=mayIdentifyTest()&&state.isTest!==false&&isExplorationForm()&&matched;
    const layer=allowed?ref.qaTerritorial?.barrio:null;
    const inside=layer?.status==="DENTRO"&&layer.assigned?.name;
    if(!inside){
      if(control.dataset.qaBarrioSession==="1"){
        delete control.dataset.qaBarrioSession;
        delete control.dataset.geoManual;
        setGeoField("sector_barrio",ref.canonicalBarrio||"","");
      }
      info.textContent=ref.barrioMessage||"";
      info.hidden=!ref.barrioMessage;
      info.className="field-geo-info "+(ref.canonicalBarrioStatus==="DENTRO"?"geo-inside":ref.canonicalBarrioStatus==="FUERA"?"geo-outside":"geo-missing");
      if(allowed&&layer?.status==="FUERA"&&layer.nearby?.name){
        info.textContent="Barrio cercano: "+layer.nearby.name+" · a "+Number(layer.distanceM||0).toFixed(1).replace(".",",")+" m · QA referencial; sin asignar.";
        info.hidden=false;info.className="field-geo-info geo-outside";
      }
      if(state.gps){
        state.gps.barrioStatus=ref.canonicalBarrioStatus;
        state.gps.barrioSource=ref.canonicalBarrioSource;
        state.gps.barrioNearby=ref.canonicalBarrioNearby;
        state.gps.barrioDistanceM=ref.canonicalBarrioDistanceM;
      }
      return;
    }
    if(control.dataset.geoManual!=="1"){
      setGeoField("sector_barrio",String(layer.assigned.name),"");
      control.dataset.qaBarrioSession="1";
    }
    info.textContent="Coincidencia exacta · "+layer.source+" · solo referencia QA, no canónica.";
    info.hidden=false;
    info.className="field-geo-info geo-outside";
    if(state.gps){
      state.gps.barrioStatus="QA_DENTRO";
      state.gps.barrioSource=layer.source||"FO-CHG-058 · QA";
      state.gps.barrioNearby="";
      state.gps.barrioDistanceM=0;
    }
  }

  function distanceNumber(value){
    if(value===null||value===undefined||value==="")return null;
    const n=Number(value);
    return Number.isFinite(n)?n:null;
  }

  function geoLayerDetail(status,assigned,nearby,distance,source,label){
    const stateCode=String(status||"");
    const current=String(assigned||"").trim();
    const near=String(nearby||"").trim();
    const meters=distanceNumber(distance);
    const currentNorm=current.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

    if(stateCode==="DENTRO"){
      if(label==="Estrato"&&(!current||currentNorm==="sin informacion")){
        return"Dentro de un polígono de estrato, pero ese polígono no tiene estrato informado"+(source?" · "+source:"");
      }
      return"Coincidencia exacta"+(source?" · "+source:"");
    }
    if(stateCode==="FUERA"){
      return"Fuera del polígono"
        +(near?" · "+label+" más cercano: "+near:"")
        +(meters!==null?" · Distancia al polígono: "+Math.round(meters)+" m":"");
    }
    if(stateCode==="SIN_CAPA_CANONICA")return"Sin capa canónica disponible para "+label.toLowerCase();
    if(stateCode==="SIN_CAPA")return"Sin capa disponible para "+label.toLowerCase();
    return"";
  }

  async function queryExplorationEnrichment(lat,lng,cityHint=""){
    const lookupForm=state.form,lookupStarted=state.startedAt;
    const ownsLookup=()=>state.form===lookupForm&&state.startedAt===lookupStarted&&!state.submissionQueued&&Number(state.gps?.lat)===Number(lat)&&Number(state.gps?.lng)===Number(lng);
    if(!navigator.onLine){
      geoStatus("Sin conexión · GPS guardado. La geografía canónica se resolverá al sincronizar; puedes completar los campos manualmente.",{busy:false,retry:true});
      return null;
    }
    const lookupId=++state.geoLookupId;
    state.geoLookupCancelled=false;
    state.geoController?.abort();
    const controller=new AbortController();state.geoController=controller;
    const timer=setTimeout(()=>controller.abort(),27000); // FO-CHG-068: allow cold QA territory layers to load in background
    geoStatus("Consultando Maestro Territorial FIBRAZO…",{busy:true});
    try{
      const user=currentUser();
      const token=user&&typeof user.getIdToken==="function"?await user.getIdToken():"";
      if(!token)throw new Error("AUTH_REQUIRED");
      if(!ownsLookup())return null;
      const url="/api/exploration?lat="+encodeURIComponent(lat)+"&lng="+encodeURIComponent(lng)+"&city="+encodeURIComponent(cityHint||state.detectedCity||"");
      const response=await fetch(url,{headers:{Authorization:"Bearer "+token},signal:controller.signal,cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"LOOKUP_ERROR");
      if(!ownsLookup()||lookupId!==state.geoLookupId||state.geoLookupCancelled)return null;

      if(data.cityStatus==="DENTRO"&&data.city)applyDetectedCity(data.city,"territorial");
      const barrioDisplay=data.barrioStatus==="DENTRO"?data.barrio:(data.barrioStatus==="FUERA"?data.barrioNearby:"");
      const qaStratum=data.qaStratum?.status==="DENTRO"&&data.qaStratum?.canonical===false?data.qaStratum:null;
      const qaNearby=data.qaStratum?.status==="FUERA"&&data.qaStratum?.canonical===false&&Array.isArray(data.qaStratum.nearby)
        ?data.qaStratum.nearby.filter(item=>/^[1-6]$/.test(String(item.estrato))):[];
      const estratoDisplay=window.FIBRAZO_BACKGROUND_TERRITORY?.stratumValue(data)||""; // Numeric operational reference; FUERA and distance remain explicit.
      setGeoField("sector_barrio",barrioDisplay||"","");
      const estratoControl=document.querySelector('[name="estrato"]');
      const previousReference=state.qaReference;
      if(estratoControl?.dataset.qaSession==="1"&&previousReference&&
        (Number(previousReference.lat)!==Number(lat)||Number(previousReference.lng)!==Number(lng))){
        delete estratoControl.dataset.geoManual;
        delete estratoControl.dataset.qaAuto;
        delete estratoControl.dataset.qaSession;
      }
      setGeoField("estrato",estratoDisplay||"","Sin información");
      state.qaReference={lat,lng,reference:data.qaStratum||null,qaTerritorial:data.qaTerritorial||null,
        canonicalValue:estratoDisplay,canonicalStatus:data.estratoStatus||"",canonicalSource:data.estratoSource||"",
        canonicalMatch:data.estratoMatch||"",canonicalNearby:data.estratoNearby||"",
        canonicalDistanceM:distanceNumber(data.estratoDistanceM),
        canonicalBarrio:barrioDisplay,canonicalBarrioStatus:data.barrioStatus||"",
        canonicalBarrioSource:data.barrioSource||"",canonicalBarrioNearby:data.barrioNearby||"",
        canonicalBarrioDistanceM:distanceNumber(data.barrioDistanceM),
        barrioMessage:"",message:""};

      if(state.gps){
        Object.assign(state.gps,{
          territorialVersion:data.territorialVersion||"",
          territorialCatalogId:data.catalogId||"",
          territorialFileId:data.territorialFileId||"",
          cityStatus:data.cityStatus||"",
          cityNearby:data.cityNearby||"",
          cityDistanceM:distanceNumber(data.cityDistanceM),
          barrioSource:data.barrioSource||"",
          barrioStatus:data.barrioStatus||"",
          barrioNearby:data.barrioNearby||"",
          barrioDistanceM:distanceNumber(data.barrioDistanceM),
          estratoSource:qaStratum?qaStratum.source:(data.estratoSource||""),
          estratoStatus:qaStratum?"QA_REFERENCIAL":(data.estratoStatus||""),
          estratoNearby:data.estratoNearby||"",
          estratoMatch:qaStratum?"qa_referencial":(data.estratoMatch||""),
          estratoDistanceM:distanceNumber(data.estratoDistanceM),
          troncalSource:data.troncalSource||"",
          troncalStatus:data.troncalStatus||"",
          troncalNearby:data.troncalNearby||"",
          troncalDistanceM:distanceNumber(data.troncalDistanceM)
        });
      }

      state.ispOptions=[...new Set([...(state.ispOptions||[]),...(Array.isArray(data.isps)?data.isps:[])])].sort((a,b)=>a.localeCompare(b,"es"));
      refreshIspSuggestions();

      const barrioInfo=document.querySelector('[data-geo-info-for="sector_barrio"]');
      if(barrioInfo){
        const detail=geoLayerDetail(data.barrioStatus,data.barrio,data.barrioNearby,data.barrioDistanceM,data.barrioSource,"Barrio");
        barrioInfo.textContent=detail;barrioInfo.hidden=!detail;
        if(state.qaReference)state.qaReference.barrioMessage=detail;
        barrioInfo.className="field-geo-info "+(data.barrioStatus==="DENTRO"?"geo-inside":data.barrioStatus==="FUERA"?"geo-outside":"geo-missing");
      }
      const estratoInfo=document.querySelector('[data-geo-info-for="estrato"]');
      if(estratoInfo){
        // A nearest polygon beyond 25 m is context, never an assigned stratum.
        const qaClosest=data.qaStratum?.canonical===false&&data.qaStratum?.status==="FUERA"
          ?data.qaStratum.closest:null;
        const closestDistance=distanceNumber(qaClosest?.distanceM);
        const closestDetail=qaClosest&&/^[1-6]$/.test(String(qaClosest.estrato))&&closestDistance!==null
          ?"Estrato "+qaClosest.estrato+" (polígono QA a "+closestDistance.toFixed(1).replace(".",",")+" m). Más de 25 m: no se sugiere automáticamente; referencia no canónica.":"";
        const detail=qaStratum
          ?"Estrato "+qaStratum.value+" · coincidencia geométrica referencial QA; no es capa canónica. Verificar en campo."
          :qaNearby.length
            ?qaNearby.map(item=>"Estrato "+item.estrato+" (cercano: "+(Math.round(Number(item.distanceM)*10)/10).toString().replace(".",",")+" m)").join(" · ")+" · Solo referencia QA; sin asignación canónica."
            :closestDetail||(
              data.qaStratum?.canonical===false&&data.qaStratum.status==="FUERA"
                ?"No se encontró polígono QA de estrato a menos de 5 km; sin asignación automática."
                :geoLayerDetail(data.estratoStatus,data.estrato,data.estratoNearby,data.estratoDistanceM,data.estratoSource,"Estrato")
            );
        estratoInfo.textContent=detail;estratoInfo.hidden=!detail;
        if(state.qaReference)state.qaReference.message=detail;
        estratoInfo.className="field-geo-info "+(qaStratum||qaNearby.length?"geo-outside":data.estratoStatus==="DENTRO"?"geo-inside":data.estratoStatus==="FUERA"?"geo-outside":"geo-missing");
      }
      refreshQaStratumAutofill();
      refreshQaNeighborhood();
      const cityStatus=document.querySelector('[data-gps-city-for="coordenadas"]');
      if(cityStatus){
        const cityDistance=distanceNumber(data.cityDistanceM);
        if(data.cityStatus==="DENTRO"&&data.city)cityStatus.textContent="Municipio: "+data.city+" · coincidencia exacta";
        else if(data.cityStatus==="FUERA")cityStatus.textContent="Fuera del límite municipal"
          +(data.cityNearby?" · Municipio más cercano: "+data.cityNearby:"")
          +(cityDistance!==null?" · Distancia al límite: "+Math.round(cityDistance)+" m":"");
        else if(data.cityStatus==="SIN_CAPA_CANONICA")cityStatus.textContent="Municipio: sin capa canónica disponible";
        else if(data.cityStatus==="SIN_CAPA")cityStatus.textContent="Municipio: sin capa territorial disponible";
      }
      geoStatus("",{hidden:true});
      state.locationValidated=true;
      return data;
    }catch(error){
      if(!ownsLookup()||lookupId!==state.geoLookupId)return null;
      const stopped=state.geoLookupCancelled||error?.name==="AbortError";
      geoStatus(stopped?"Búsqueda detenida o sin respuesta. Puedes continuar manualmente o reintentar.":"No se pudo completar la búsqueda automática. Puedes continuar manualmente o reintentar.",{busy:false,retry:true});
      return null;
    }finally{
      clearTimeout(timer);
      if(state.geoController===controller)state.geoController=null;
    }
  }

  async function resolveExplorationMunicipality(lat,lng,key="coordenadas"){
    const status=document.querySelector('[data-gps-city-for="'+css(key)+'"]');
    const ownerForm=state.form,ownerStarted=state.startedAt;
    const currentCoordinate=()=>state.form===ownerForm&&state.startedAt===ownerStarted&&!state.submissionQueued&&!!state.gps&&Number(state.gps.lat)===Number(lat)&&Number(state.gps.lng)===Number(lng);
    if(!currentCoordinate())return"";
    setTerritorialProgress("territorial");
    try{
    const fallback=detectAmbMunicipalityOffline(lat,lng)||detectConfiguredCityOffline(lat,lng);
    state.geoLookupCancelled=false;

    if(!navigator.onLine){
      if(fallback)applyDetectedCity(fallback,"aproximado");
      if(status)status.textContent=fallback?"Municipio aprox.: "+fallback+" · se validará al sincronizar":"Municipio: sin conexión · se validará al sincronizar";
      geoStatus("Sin conexión · la geografía canónica se resolverá al sincronizar.",{busy:false,retry:true});
      return fallback||"";
    }

    if(status)status.textContent="Municipio: consultando Maestro Territorial…";
    // Route the first request directly to the selected city's canonical
    // workbook. This avoids scanning every city file and exhausting Sheets.
    const data=await queryExplorationEnrichment(lat,lng,fallback);
    if(state.geoLookupCancelled||!currentCoordinate())return"";
    if(data?.cityStatus==="DENTRO"&&data.city)return data.city;
    const qaCity=data?.qaTerritorial?.city;
    if(qaCity?.status==="DENTRO"&&qaCity.assigned?.name&&mayIdentifyTest()&&state.isTest!==false){
      applyDetectedCity(qaCity.assigned.name,"qa-reference-dane");
      if(status)status.textContent="Municipio: "+qaCity.assigned.name+" · DANE · referencia QA";
      return qaCity.assigned.name;
    }

    let observed="";
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),5500);
    try{observed=await reverseGeocodeCity(lat,lng,controller.signal);}catch(_){}
    finally{clearTimeout(timer);}
    if(!currentCoordinate())return"";

    if(observed){
      applyDetectedCity(observed,"reverse-geocode");
      // On QA previews retry with the confirmed municipality so the server may
      // offer a distinctly-labelled, noncanonical precomputed strata reference.
      if(["neiva","villavicencio","ibague"].includes(normalizeCityName(observed))&&!data?.qaStratum){
        await queryExplorationEnrichment(lat,lng,observed);
        if(!currentCoordinate())return"";
      }
      if(status){
        const territorialContext=data?.cityStatus==="FUERA"
          ?(" · fuera del ámbito FIBRAZO"+(data.cityNearby?" · cercano: "+data.cityNearby:"")+(Number.isFinite(Number(data.cityDistanceM))?" · ~"+Math.round(Number(data.cityDistanceM))+" m":""))
          :" · referencia de ubicación";
        status.textContent="Municipio observado: "+observed+territorialContext;
      }
      return observed;
    }

    if(fallback){
      applyDetectedCity(fallback,"aproximado");
      if(status)status.textContent="Municipio aprox.: "+fallback+" · sin confirmación territorial";
      return fallback;
    }
    if(status&&data?.cityStatus!=="FUERA")status.textContent="Municipio: puedes completarlo manualmente";
    return"";
    }finally{
      if(currentCoordinate())setTerritorialProgress(state.locationValidated?"complete":"warning");
    }
  }

  function detectAmbMunicipalityOffline(lat,lng){
    const cities=[
      {name:"Bucaramanga",lat:7.11935,lng:-73.12274,maxKm:18},
      {name:"Floridablanca",lat:7.06222,lng:-73.08644,maxKm:18},
      {name:"Girón",lat:7.06820,lng:-73.16980,maxKm:18},
      {name:"Piedecuesta",lat:6.98770,lng:-73.05080,maxKm:18}
    ];
    let best=null;
    for(const city of cities){
      const distance=haversineKm(lat,lng,city.lat,city.lng);
      if(distance<=city.maxKm&&(!best||distance<best.distance))best={name:city.name,distance};
    }
    return best?.name||"";
  }

  async function reverseGeocodeCity(lat,lng,externalSignal=null){
    if(!navigator.onLine)return"";
    const controller=externalSignal?null:new AbortController();
    const signal=externalSignal||controller.signal;
    const timer=setTimeout(()=>{if(controller)controller.abort();},5500);
    try{
      const url="https://api.bigdatacloud.net/data/reverse-geocode-client?latitude="+encodeURIComponent(lat)+"&longitude="+encodeURIComponent(lng)+"&localityLanguage=es";
      const response=await fetch(url,{signal});
      if(!response.ok)return"";
      const data=await response.json();
      return String(data.city||data.locality||"").trim();
    }catch(_){return"";}
    finally{clearTimeout(timer);}
  }

  function detectConfiguredCityOffline(lat,lng){
    const cities=[
      {name:"Cartagena",lat:10.3910,lng:-75.4794,maxKm:30},
      {name:"Barranquilla",lat:10.9685,lng:-74.7813,maxKm:25},
      {name:"Santa Marta",lat:11.2408,lng:-74.1990,maxKm:30},
      {name:"Sincelejo",lat:9.3047,lng:-75.3978,maxKm:20},
      {name:"Montería",lat:8.7480,lng:-75.8814,maxKm:25},
      {name:"Turbaco",lat:10.3294,lng:-75.4114,maxKm:18},
      {name:"Neiva",lat:2.9273,lng:-75.2819,maxKm:35},
      {name:"Villavicencio",lat:4.1420,lng:-73.6266,maxKm:40},
      {name:"Ibagué",lat:4.4389,lng:-75.2322,maxKm:40}
    ];
    let best=null;
    for(const city of cities){
      const distance=haversineKm(lat,lng,city.lat,city.lng);
      if(distance<=city.maxKm&&(!best||distance<best.distance))best={name:city.name,distance};
    }
    return best?.name||"";
  }

  function haversineKm(lat1,lng1,lat2,lng2){
    const rad=x=>x*Math.PI/180,R=6371;
    const dLat=rad(lat2-lat1),dLng=rad(lng2-lng1);
    const a=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLng/2)**2;
    return 2*R*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
  }
  function compressImage(file,maxWidth,quality){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const scale=Math.min(1,maxWidth/img.width),canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL("image/jpeg",quality));};img.onerror=reject;img.src=reader.result;};reader.onerror=reject;reader.readAsDataURL(file);});}
  function maskDate(v){const d=String(v||"").replace(/\D/g,"").slice(0,8);if(d.length<=2)return d;if(d.length<=4)return d.slice(0,2)+"/"+d.slice(2);return d.slice(0,2)+"/"+d.slice(2,4)+"/"+d.slice(4);}
  function dmyToIso(v){const m=String(v||"").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)return"";const dd=m[1],mm=m[2],yyyy=m[3],date=new Date(yyyy+"-"+mm+"-"+dd+"T00:00:00");if(Number.isNaN(date.getTime())||date.getFullYear()!==Number(yyyy)||date.getMonth()+1!==Number(mm)||date.getDate()!==Number(dd))return"";return yyyy+"-"+mm+"-"+dd;}
  function isoToDmy(v){const m=String(v||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[3]+"/"+m[2]+"/"+m[1]:String(v||"");}
})();
