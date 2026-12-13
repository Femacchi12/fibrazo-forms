// Keep previously shared Growth Hub URLs usable after the GitHub Pages cutover.
if(location.pathname==="/"&&new URLSearchParams(location.search).get("view")==="hub"){
  location.replace("https://femacchi12.github.io/fibrazo-growth-hub/");
}
(() => {
  const firebaseConfig = window.FIBRAZO_FIREBASE_CONFIG;

  const allowedException = "fernandoemacchi@gmail.com";
  const allowedDomain = "@fibrazo.com";
  const isGitHubPreview = location.hostname.endsWith("github.io");
  const apiBase = window.FIBRAZO_FORMS_API_BASE || "";
  const forms = window.FIBRAZO_FORMS || {};
  const state = { user: null, currentForm: null, gps: null, photos: [], rows: [] };
  const LAST_AUTH_EMAIL_KEY="fibrazoFormsLastAuthEmail";
  function lastAuthEmail(){try{return String(localStorage.getItem(LAST_AUTH_EMAIL_KEY)||"").trim().toLowerCase();}catch(_){return "";}}
  function rememberAuthEmail(user){const email=String(user?.email||"").trim().toLowerCase();if(!email)return;try{localStorage.setItem(LAST_AUTH_EMAIL_KEY,email);}catch(_){}}

  const $ = (id) => document.getElementById(id);

  function directFormSlug(){
    const match=location.pathname.match(/^\/form\/([^/]+)\/?$/i);
    return match?decodeURIComponent(match[1]).trim().toLowerCase():"";
  }

  function directPrivateForm(){
    const slug=directFormSlug();
    if(!slug)return null;
    return Object.values(forms).find(form=>{
      const policy=window.FIBRAZO_FORM_POLICIES?.[form.id]||{};
      return String(form.id||"").toLowerCase()===slug || String(policy.slug||"").toLowerCase()===slug;
    })||null;
  }

  async function resolveCanonicalFormRoute(){
    const slug=directFormSlug();
    if(!slug)return "private";
    try{
      if(!navigator.onLine)return "private";
      const response=await fetch("/api/public?slug="+encodeURIComponent(slug),{cache:"no-store",signal:AbortSignal.timeout(3000)});
      if(response.ok){
        location.replace("/f/"+encodeURIComponent(slug));
        return "public";
      }
    }catch(_){}
    return "private";
  }

  function openDirectPrivateForm(){
    const form=directPrivateForm();
    if(!form)return;
    const allowed=window.FIBRAZO_ACCESS?.[form.id]===true;
    if(!allowed)return;
    let attempts=0;
    const tryOpen=()=>{
      if(typeof window.FIBRAZO_UX_OPEN_FORM==="function"){
        window.FIBRAZO_UX_OPEN_FORM(form.id);
        return;
      }
      if(++attempts<50)setTimeout(tryOpen,100);
    };
    tryOpen();
  }

  $("activeFormsCount").textContent = Object.keys(forms).length;
  $("previewBadge").hidden = !isGitHubPreview;

  firebase.initializeApp(firebaseConfig);
  const auth = firebase.auth();
  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(()=>{});
  const canonicalFormRoute=resolveCanonicalFormRoute();
  let authInFlight = false;
  let authPopupWatchdog = null;

  function setAuthInFlight(value) {
    authInFlight = !!value;
    const signIn = $("googleSignIn");
    const change = $("changeAccount");
    if (signIn) {
      signIn.disabled = authInFlight;
      signIn.textContent = authInFlight ? "Abriendo Google…" : "Continuar con Google";
    }
    if (change) change.disabled = authInFlight;
  }

  function startGoogleSignIn(changeAccount = false) {
    if (authInFlight) return;
    setAuthInFlight(true);
    $("authError").textContent = "";
    clearTimeout(authPopupWatchdog);

    const launch = async () => {
      try {
        await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      } catch (_) {}

      const provider = new firebase.auth.GoogleAuthProvider();
      if (changeAccount) {
        provider.setCustomParameters({ prompt: "select_account" });
      } else {
        const hint=lastAuthEmail();
        if(hint)provider.setCustomParameters({login_hint:hint});
      }

      authPopupWatchdog=setTimeout(()=>{
        if(authInFlight&&!auth.currentUser){
          setAuthInFlight(false);
          $("authError").textContent="Google tardó demasiado en responder. Vuelve a intentarlo.";
        }
      },45000);

      auth.signInWithPopup(provider)
        .catch((error) => {
          const code = String(error && error.code || "");
          if (code === "auth/popup-blocked") {
            $("authError").textContent = "Chrome bloqueó la ventana de Google. Habilita ventanas emergentes para este sitio y vuelve a intentarlo.";
          } else if (code === "auth/cancelled-popup-request") {
            $("authError").textContent = "Ya había un acceso de Google en curso. Espera unos segundos y vuelve a intentarlo.";
          } else if (code === "auth/popup-closed-by-user") {
            $("authError").textContent = "Se cerró Google antes de completar el acceso. Puedes intentarlo nuevamente.";
          } else {
            $("authError").textContent = error.message || "No se pudo iniciar sesión.";
          }
        })
        .finally(() => {clearTimeout(authPopupWatchdog);setAuthInFlight(false);});
    };

    if (changeAccount && auth.currentUser) {
      auth.signOut().then(launch).catch(() => {
        setAuthInFlight(false);
        $("authError").textContent = "No se pudo cambiar de cuenta.";
      });
      return;
    }
    launch();
  }

  function isAllowed(user) {
    return !!(user && user.emailVerified && user.email);
  }

  function cachedAccessFor(email){
    try{
      const cached=JSON.parse(localStorage.getItem("fibrazoFormsAccessCache")||"null");
      return cached&&cached.email===String(email||"").toLowerCase()&&cached.access?cached:null;
    }catch(_){return null;}
  }

  function usableCachedAccess(email,maxAgeMs=5*60*1000){
    const cached=cachedAccessFor(email);
    if(!cached||!Object.values(forms).every(form=>Object.prototype.hasOwnProperty.call(cached.access,form.id)))return null;
    const updatedAt=Number(cached.updatedAt||0);
    if(!updatedAt||Date.now()-updatedAt>maxAgeMs)return null;
    return cached;
  }

  function restoreCachedAccess(user){
    const email=String(user?.email||"").toLowerCase(),cached=usableCachedAccess(email);
    if(!cached)return false;
    window.FIBRAZO_ACCESS=cached.access;window.FIBRAZO_FORM_POLICIES=cached.policies||{};
    window.FIBRAZO_ACCESS_META=cached.meta||{};window.FIBRAZO_ACCESS_BOOTSTRAPPED_EMAIL=email;
    return true;
  }

  async function authorizeDashboard(user){
    const email=String(user?.email||"").toLowerCase();
    try{
      if(!navigator.onLine)throw new Error("OFFLINE");
      let timer;const token=await Promise.race([user.getIdToken(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("AUTH_TIMEOUT")),6000);})]).finally(()=>clearTimeout(timer));
      const response=await fetch("/api/access",{headers:{Authorization:"Bearer "+token},cache:"no-store",signal:AbortSignal.timeout(6000)});
      const result=await response.json();
      if(!response.ok)return {ok:false,denied:response.status===403};
      const items=result.forms||[];
      const access=Object.fromEntries(items.map(item=>[item.id,item.canAccess]));
      const policies=Object.fromEntries(items.map(item=>[item.id,item]));
      window.FIBRAZO_ACCESS=access;
      window.FIBRAZO_FORM_POLICIES=policies;
      window.FIBRAZO_ACCESS_META={admin:!!result.admin,baseAdmin:!!result.baseAdmin,canCreateForms:!!result.canCreateForms,canManageUsers:!!result.canManageUsers,email};
      window.FIBRAZO_ACCESS_BOOTSTRAPPED_EMAIL=email;
      window.FIBRAZO_ACCESS_VERIFIED_AT=Date.now();
      try{localStorage.setItem("fibrazoFormsAccessCache",JSON.stringify({email,access,policies,meta:window.FIBRAZO_ACCESS_META,updatedAt:Date.now()}));}catch(_){}
      return {ok:true};
    }catch(_){
      const cached=usableCachedAccess(email);
      if(cached){
        window.FIBRAZO_ACCESS=cached.access;
        window.FIBRAZO_FORM_POLICIES=cached.policies||{};
        window.FIBRAZO_ACCESS_META=cached.meta||{};
        window.FIBRAZO_ACCESS_BOOTSTRAPPED_EMAIL=email;
        return {ok:true,offline:!navigator.onLine,cached:true};
      }
      return {ok:false,network:true};
    }
  }

  function viewStorageKey(){
    const email=String(state.user?.email||firebase?.auth?.().currentUser?.email||"anonimo").trim().toLowerCase();
    return "fibrazoFormsLastView:"+email;
  }
  function savedView(){
    if(window.FIBRAZO_OPERATOR_NAV?.mapRequest(location.href).view)return "map";
    try{
      const value=localStorage.getItem(viewStorageKey())||"forms";
      if(!["forms","results","map","admin"].includes(value))return"forms";
      if(value==="admin"&&!window.FIBRAZO_ACCESS_META?.admin&&!window.FIBRAZO_ACCESS_META?.canCreateForms&&!window.FIBRAZO_ACCESS_META?.canManageUsers)return"forms";
      return value;
    }catch(_){return"forms";}
  }
  function setView(view="forms",{persist=true}={}) {
    const target=["forms","results","map","admin"].includes(view)?view:"forms";
    document.querySelectorAll("[data-view]").forEach((b)=>b.classList.toggle("active",b.dataset.view===target));
    if ($("formsView")) $("formsView").hidden=target!=="forms";
    if ($("resultsView")) $("resultsView").hidden=target!=="results";
    if ($("mapView")) $("mapView").hidden=target!=="map";
    if ($("adminView")) $("adminView").hidden=target!=="admin";
    if(persist){try{localStorage.setItem(viewStorageKey(),target);}catch(_){}}
    if (target==="results" && state.user) loadResults();
    window.dispatchEvent(new CustomEvent("fibrazo:view-change",{detail:{view:target}}));
  }
  window.FIBRAZO_SET_VIEW=setView;

  // FO-CHG-032: seguimiento dinámico. La hoja PENDIENTES continúa como única fuente de verdad.
  const PENDING_SHEET_URL="https://docs.google.com/spreadsheets/d/1khSXy3s44k6wuRrIjP5-an9C5Kr1qPpAF6iWECKrI3c/edit";
  const PENDING_REFRESH_MS=120000;
  let pendingLastLoad=0,pendingRequest=null;
  const appPendingHub=document.querySelector(".pending-hub");
  if(appPendingHub)appPendingHub.dataset.pendingOwner="app";

  function renderPendingData(data){
    const list=$("pendingList"),badge=$("pendingCount"),toggle=$("pendingToggle");
    if(!list||!badge||!toggle)return;
    const count=Number(data.activeCount)||0;
    badge.textContent=String(count);
    badge.setAttribute("aria-label",count+" pendientes activos");
    toggle.setAttribute("aria-label","⚠️ "+count+" pendientes activos");
    const counts='<small class="pending-live-summary">'+count+' activos · '+(Number(data.pausedCount)||0)+' en pausa · fuente oficial</small>';
    const rows=(data.items||[]).filter(item=>item.type!=="closed").map(item=>
      '<article class="pending-item"><div><strong>'+escapeHtml(item.id+" · "+item.title)+'</strong>'+
      '<p>'+escapeHtml(item.status)+'</p>'+
      (item.requirement?'<small>'+escapeHtml(item.requirement)+'</small>':"")+
      '</div><span>'+escapeHtml(item.type==="paused"?"EN PAUSA":item.priority||"PENDIENTE")+'</span></article>'
    ).join("");
    list.innerHTML=counts+(rows||'<p>No hay pendientes activos ni pausados.</p>')+
      '<a href="'+PENDING_SHEET_URL+'" target="_blank" rel="noopener noreferrer">↗ Abrir seguimiento oficial en Sheets</a>';
  }

  async function refreshPendingData({force=false}={}){
    if(pendingRequest)return pendingRequest;
    if(!force&&pendingLastLoad&&Date.now()-pendingLastLoad<PENDING_REFRESH_MS)return;
    const list=$("pendingList"),badge=$("pendingCount");
    pendingRequest=(async()=>{
      try{
        const user=firebase.auth().currentUser;
        if(!user)throw new Error("AUTH_REQUIRED");
        const token=await user.getIdToken();
        const response=await fetch(((apiBase||"").endsWith("/")?(apiBase||"").slice(0,-1):(apiBase||""))+"/api/pending",{
          headers:{Authorization:"Bearer "+token},cache:"no-store"
        });
        if(!response.ok)throw new Error("PENDING_HTTP_"+response.status);
        const data=await response.json();
        if(!data.ok||!Array.isArray(data.items))throw new Error("INVALID_PENDING_RESPONSE");
        renderPendingData(data);
        pendingLastLoad=Date.now();
      }catch(error){
        // No presentar valores hardcodeados como si fueran la hoja actual.
        if(badge)badge.textContent="—";
        if(list)list.innerHTML='<p>No se pudo sincronizar el seguimiento oficial. Revisa permisos de la hoja y conexión del servidor.</p>'+
          '<a href="'+PENDING_SHEET_URL+'" target="_blank" rel="noopener noreferrer">↗ Consultar pendientes en Sheets</a>';
        console.warn("PENDING_DASHBOARD_SYNC_UNAVAILABLE",error?.message||error);
      }
    })();
    try{await pendingRequest;}finally{pendingRequest=null;}
  }

  function initPendingCenter(){
    const toggle=$("pendingToggle"),popover=$("pendingPopover"),list=$("pendingList"),badge=$("pendingCount"),close=$("pendingClose"),hub=document.querySelector(".pending-hub");
    if(!toggle||!popover||!list||!badge||!close)return;
    if(hub)hub.hidden=false;
    if(toggle.dataset.pendingBound!=="1"){
      toggle.dataset.pendingBound="1";
      const setOpen=open=>{popover.hidden=!open;toggle.setAttribute("aria-expanded",String(open));if(open){window.dispatchEvent(new CustomEvent("fibrazo:popover-open",{detail:{id:"pending"}}));refreshPendingData();}};
      window.addEventListener("fibrazo:popover-open",event=>{if(event.detail?.id!=="pending")setOpen(false);});
      toggle.addEventListener("click",()=>setOpen(popover.hidden));
      close.addEventListener("click",()=>setOpen(false));
      document.addEventListener("pointerdown",event=>{if(!popover.hidden&&!popover.contains(event.target)&&!toggle.contains(event.target))setOpen(false);});
      document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!popover.hidden){setOpen(false);toggle.focus();}});
      window.addEventListener("focus",()=>{if(!popover.hidden)refreshPendingData();});
      window.setInterval(()=>{if(!popover.hidden&&document.visibilityState==="visible")refreshPendingData();},PENDING_REFRESH_MS);
    }
    badge.textContent="…";
    list.innerHTML='<p>Consultando pendientes en la hoja oficial…</p>';
    pendingLastLoad=0;
    refreshPendingData({force:true});
  }


  function resetPrivateUi() {
    setView("forms",{persist:false});
    if ($("adminNavButton")) $("adminNavButton").hidden=true;
    if ($("adminView")) $("adminView").hidden=true;
    if ($("adminForms")) $("adminForms").innerHTML="";
    if ($("adminStatus")) $("adminStatus").textContent="";
    if ($("formWorkspace")) $("formWorkspace").hidden=true;
    if ($("reviewWorkspace")) $("reviewWorkspace").hidden=true;
    if ($("successWorkspace")) $("successWorkspace").hidden=true;
    state.currentForm=null;
  }

  function showDashboard(user) {
    clearTimeout(authPopupWatchdog);setAuthInFlight(false);
    rememberAuthEmail(user);
    state.user = user;
    $("signedInEmail").textContent = user.email || "";
    document.body.classList.remove("auth-pending");
    $("authGate").hidden = true;
    $("authSession").hidden = false;
    initPendingCenter();
    $("authError").textContent = "";
    renderCards();
    window.dispatchEvent(new CustomEvent("fibrazo:access-ready"));
    setView(savedView(),{persist:false});
    openDirectPrivateForm();
    if (isGitHubPreview) {
      $("backendState").textContent = "PREVIEW";
      $("backendDetail").textContent = "datos locales";
    }
  }

  function showGate(message, denied) {
    resetPrivateUi();
    state.user=null;
    document.body.classList.add("auth-pending");
    $("authGate").hidden = false;
    $("authSession").hidden = true;
    $("authMessage").textContent = message || "Inicia sesión con tu cuenta de Google para continuar.";
    $("authError").textContent = denied ? "Esta cuenta no está autorizada." : "";
    $("changeAccount").hidden = !denied;
  }

  $("googleSignIn").addEventListener("click", () => startGoogleSignIn(false));
  $("changeAccount").addEventListener("click", () => startGoogleSignIn(true));

  $("signOutButton").addEventListener("click", async () => {
    resetPrivateUi();
    try{await auth.signOut();}catch(_){}
  });

  auth.onAuthStateChanged(async (user) => {
    if(await canonicalFormRoute==="public")return;
    if (!user) {
      setAuthInFlight(false);
      showGate();
      return;
    }
    if (!isAllowed(user)) {
      await auth.signOut();
      showGate("Esta cuenta no tiene acceso habilitado.", true);
      return;
    }
    const restored=restoreCachedAccess(user);
    if(restored)showDashboard(user);
    const authorization=await authorizeDashboard(user);
    if(auth.currentUser?.uid!==user.uid)return;
    if(!authorization.ok){
      if(authorization.denied){
        await auth.signOut();
        showGate("Esta cuenta no tiene acceso habilitado al dashboard.",true);
      }else{
        showGate("Tu sesión sigue guardada, pero no pudimos validar los permisos por un problema de conexión. Reintenta cuando vuelva la red.",false);
      }
      return;
    }
    if(!restored)showDashboard(user);
    else if(!authorization.cached){renderCards();window.dispatchEvent(new CustomEvent("fibrazo:access-ready"));}
  });

  // Revalidación de permisos de formulario al volver a la pestaña; la matriz
  // corporativa y /api/access son las fuentes de verdad, nunca el caché permanente.
  let lastAccessRefresh=0;
  async function refreshFormAccess(){
    const user=auth.currentUser;
    if(!user||!navigator.onLine||document.hidden||Date.now()-lastAccessRefresh<30000)return;
    lastAccessRefresh=Date.now();
    const refreshed=await authorizeDashboard(user);
    if(refreshed.ok&&!refreshed.cached&&auth.currentUser?.uid===user.uid){
      renderCards();window.dispatchEvent(new CustomEvent("fibrazo:access-ready"));
    }
  }
  window.addEventListener("focus",refreshFormAccess);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshFormAccess();});
  window.addEventListener("online",refreshFormAccess);

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.view));
  });

  function renderCards() {
    const host = $("formCards");
    host.innerHTML = "";
    Object.values(forms).forEach((form) => {
      const card = document.createElement("article");
      card.className = "form-card";
      card.dataset.formId = form.id;
      // Minimal preview: only the title and main action are visible initially.
      // All descriptive and administrative fields remain available on demand.
      const privateSlug=String(form.slug||form.id||"").toLowerCase();
      const privateUrl=location.origin+"/form/"+encodeURIComponent(privateSlug);
      const policy=window.FIBRAZO_FORM_POLICIES?.[form.id]||{};
      const databaseHtml=policy.canViewDatabase&&policy.databaseUrl
        ?'<a class="secondary-button compact form-db-link" href="'+escapeHtml(policy.databaseUrl)+'" target="_blank" rel="noopener">↗ Base de datos</a>'
        :"";
      card.innerHTML =
        '<h3 class="form-card-title">' + (form.icon?'<img class="form-card-app-icon" src="'+escapeHtml(form.icon)+'" alt="" width="24" height="24">':'') + escapeHtml(policy.name||form.name) + '</h3>' +
        '<button class="primary-button form-open-button" type="button" aria-label="Abrir '+escapeHtml(form.name)+'">Abrir →</button>' +
        '<details class="form-card-details">' +
          '<summary>Ver detalles</summary>' +
          '<div class="form-card-details-body">' +
            '<div class="form-card-details-meta">' +
              '<span class="eyebrow">' + escapeHtml(form.eyebrow || "FORMULARIO") + '</span>' +
              '<span class="status-badge">ACTIVO</span>' +
            '</div>' +
            '<p>' + escapeHtml(policy.description??form.description??"") + '</p>' +
            '<div class="private-form-link">' +
              '<div><span>ACCESO DIRECTO PRIVADO</span><a href="' + escapeHtml(privateUrl) + '">' + escapeHtml(privateUrl) + '</a></div>' +
              '<button class="copy-private-link" type="button" aria-label="Copiar acceso directo">Copiar</button>' +
            '</div>' +
            databaseHtml +
            (form.id==="IMPACTO_SOCIAL"?'<button class="secondary-button compact social-history-open" type="button" aria-expanded="false">📋 Ver historial</button><div class="social-history-panel" hidden><p>Consulta los registros operativos guardados. Las pruebas QA no se incluyen.</p><div class="social-history-results" role="status">Abrir para consultar.</div></div>':'') +
          '</div>' +
        '</details>';
      card.querySelector(".form-open-button").addEventListener("click", () => openForm(form.id));
      card.querySelector(".copy-private-link").addEventListener("click",async(event)=>{
        event.preventDefault();
        event.stopPropagation();
        const button=event.currentTarget;
        try{
          await navigator.clipboard.writeText(privateUrl);
        }catch(_){
          const input=document.createElement("textarea");
          input.value=privateUrl;input.style.position="fixed";input.style.opacity="0";
          document.body.appendChild(input);input.select();document.execCommand("copy");input.remove();
        }
        const previous=button.textContent;
        button.textContent="✓ Copiado";
        button.classList.add("copied");
        setTimeout(()=>{button.textContent=previous;button.classList.remove("copied");},1600);
      });
      if(form.id==="IMPACTO_SOCIAL"){
        const button=card.querySelector(".social-history-open"),panel=card.querySelector(".social-history-panel");
        button?.addEventListener("click",async()=>{
          panel.hidden=!panel.hidden;button.setAttribute("aria-expanded",String(!panel.hidden));
          if(panel.hidden)return;
          const host=panel.querySelector(".social-history-results");
          host.textContent="Consultando historial…";
          try{
            const token=await firebase.auth().currentUser?.getIdToken();
            if(!token)throw Error("AUTH_REQUIRED");
            const response=await fetch("/api/submissions?form=IMPACTO_SOCIAL&limit=100",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
            if(!response.ok)throw Error("HISTORY_UNAVAILABLE");
            const result=await response.json(),rows=result.rows||[];
            if(!rows.length){host.textContent="Todavía no hay registros operativos para mostrar.";return;}
            host.innerHTML=rows.map(item=>'<article class="social-history-row"><strong>'+escapeHtml(item.data?.gestion||"Inscripción")+'</strong><span>'+escapeHtml(item.data?.institucion||"Institución sin registrar")+' · '+escapeHtml(item.data?.sede||"Sede no indicada")+'</span><small>'+escapeHtml(new Date(item.timestamp).toLocaleString("es-CO"))+'</small></article>').join("");
          }catch(_){host.textContent="No se pudo consultar el historial. Verifica la sesión y vuelve a intentarlo.";}
        });
      }
      host.appendChild(card);
    });
    // FO-CHG-137: public research form follows the same card / icon / actions pattern.
    const focus=document.createElement("article");
    focus.className="form-card";
    focus.dataset.designKind="research";
    focus.innerHTML =
      '<h3 class="form-card-title"><span class="form-identity-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 9 9 0 0 1-3.8-.8L4 20l1.5-4.3A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 11h8M8 14h5"/></svg></span>Focus Group · Tu hogar, tu voz</h3>' +
      '<button class="primary-button form-open-button" type="button">Abrir →</button>' +
      '<details class="form-card-details"><summary>Ver detalles</summary>' +
      '<div class="form-card-details-body"><div class="form-card-details-meta"><span class="eyebrow">ESTUDIO DE OPINIÓN</span><span class="status-badge" data-focus-status>CONSULTANDO</span></div>' +
      '<p>Formulario público de preinscripción para el estudio de hábitos y consumo de servicios del hogar en Cartagena. Reconocimiento de $100.000 COP por participar.</p>' +
      '<div class="private-form-link"><div><span>ENLACE PÚBLICO</span><a href="/focus-group" target="_blank" rel="noopener">https://fibrazo-forms.vercel.app/focus-group</a></div>' +
      '<button class="copy-private-link copy-focus-link" type="button" aria-label="Copiar enlace público">Copiar</button></div></div></details>';
    focus.querySelector(".form-open-button").addEventListener("click",()=>window.open("/focus-group","_blank","noopener"));
    focus.querySelector(".copy-focus-link").addEventListener("click",async event=>{
      event.preventDefault();event.stopPropagation();
      const button=event.currentTarget,previous=button.textContent;
      try{await navigator.clipboard.writeText(location.origin+"/focus-group");}
      catch(_){
        const input=document.createElement("textarea");input.value=location.origin+"/focus-group";
        input.style.position="fixed";input.style.opacity="0";document.body.appendChild(input);input.select();
        document.execCommand("copy");input.remove();
      }
      button.textContent="✓ Copiado";button.classList.add("copied");
      setTimeout(()=>{button.textContent=previous;button.classList.remove("copied");},1600);
    });
    host.appendChild(focus);
    fetch("/api/focus-group?config=1",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("STATUS_UNAVAILABLE");return r.json();}).then(data=>{
      if(!focus.isConnected)return;
      const badge=focus.querySelector("[data-focus-status]");
      const active=data.publicEnabled===true;
      badge.textContent=active?"PÚBLICO":"CERRADO";
      badge.classList.toggle("active",active);
      badge.classList.toggle("inactive",!active);
    }).catch(()=>{if(focus.isConnected)focus.querySelector("[data-focus-status]").textContent="SIN VERIFICAR";});
    // Independent, neutral public study; does not modify the branded focus-group form.
    const opinion=document.createElement("article");
    opinion.className="form-card";
    opinion.dataset.designKind="research";
    opinion.innerHTML=
      '<h3 class="form-card-title"><span class="form-identity-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 10 10 0 0 1-4.1-.9L3 21l2-5A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11h9M8 15h6"/></svg></span>Focus Group</h3>'+
      '<button class="primary-button form-open-button" type="button">Abrir →</button>'+
      '<details class="form-card-details"><summary>Ver detalles</summary>'+
      '<div class="form-card-details-body"><div class="form-card-details-meta"><span class="eyebrow">INVESTIGACIÓN DE CONSUMO</span><span class="status-badge" data-opinion-status>CONSULTANDO</span></div>'+
      '<p>Versión de convocatoria sin identidad comercial visible. Respuestas almacenadas en una base separada. El aviso de privacidad identifica al responsable legal.</p>'+
      '<div class="private-form-link"><div><span>ENLACE PÚBLICO</span><a href="https://estudios-de-opinion.vercel.app/" target="_blank" rel="noopener">'+escapeHtml("https://estudios-de-opinion.vercel.app/")+'</a></div>'+
      '<button class="copy-private-link" type="button" data-copy-opinion>Copiar</button></div><div style="margin-top:10px"><button type="button" class="primary-button compact" data-opinion-summary>Resumen de inscriptos ↗</button></div></div></details>';
    opinion.querySelector(".form-open-button").addEventListener("click",()=>window.open("https://estudios-de-opinion.vercel.app/","_blank","noopener"));
    opinion.querySelector("[data-opinion-summary]").addEventListener("click",()=>window.open("/?resumen=focus-group","_blank","noopener"));
    opinion.querySelector("[data-copy-opinion]").addEventListener("click",async ev=>{
      ev.preventDefault();ev.stopPropagation();const button=ev.currentTarget,old=button.textContent;
      try{await navigator.clipboard.writeText("https://estudios-de-opinion.vercel.app/");}
      catch(_){const input=document.createElement("textarea");input.value="https://estudios-de-opinion.vercel.app/";input.style.position="fixed";input.style.opacity="0";document.body.appendChild(input);input.select();document.execCommand("copy");input.remove();}
      button.textContent="✓ Copiado";button.classList.add("copied");
      setTimeout(()=>{button.textContent=old;button.classList.remove("copied");},1600);
    });
    host.appendChild(opinion);
    if(window.FIBRAZO_ACCESS_META?.baseAdmin&&window.FIBRAZO_ACCESS_META?.canCreateForms){
      const create=document.createElement("article");create.className="form-card form-create-card";
      create.innerHTML='<h3 class="form-card-title">＋ Crear formulario</h3><button type="button" class="form-builder-launch">Crear formulario →</button><p class="form-create-hint">Diseña y prueba un formulario en un espacio independiente.</p>';
      create.querySelector("button").addEventListener("click",()=>window.FIBRAZO_OPEN_BUILDER?.());
      const area=document.createElement("section");area.className="form-create-section";area.innerHTML='<div class="section-title form-picker-title"><div><span>Crea tu formulario</span></div></div>';area.append(create);const drafts=document.createElement("div");drafts.className="form-drafts";area.append(drafts);host.append(area);
      const renderDraft=lab=>{if(!drafts.isConnected||!lab?.revision)return;drafts.replaceChildren();const card=document.createElement("article");card.className="form-card form-create-card";const title=document.createElement("h3");title.className="form-card-title";title.textContent=lab.name||"Formulario prueba";const actions=document.createElement("div");actions.className="lab-actions";for(const [label,mode] of [["Editar borrador","edit"],["Probar formulario","test"]]){const b=document.createElement("button");b.type="button";b.className="form-builder-launch";b.textContent=label;b.onclick=()=>window.FIBRAZO_OPEN_BUILDER?.(mode);actions.append(b);}const hint=document.createElement("p");hint.className="form-create-hint";hint.textContent="BORRADOR PRIVADO · Versión "+lab.revision;card.append(title,actions,hint);drafts.append(card);};
      const loadDraft=async()=>{try{const u=auth.currentUser;if(!u)return;const r=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+await u.getIdToken()},body:JSON.stringify({labAction:"read"})});if(!r.ok)return;const j=await r.json();if(auth.currentUser?.uid===u.uid)renderDraft(j.lab);}catch(_){}};
      window.FIBRAZO_REFRESH_LAB_CARD=loadDraft;loadDraft();
    }
    fetch("/api/estudio-opinion?config=1",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("STATUS_UNAVAILABLE");return r.json();}).then(data=>{
      if(!opinion.isConnected)return;const badge=opinion.querySelector("[data-opinion-status]");
      const active=data.publicEnabled===true;badge.textContent=active?"PÚBLICO":"CERRADO";
      badge.classList.toggle("active",active);badge.classList.toggle("inactive",!active);
    }).catch(()=>{if(opinion.isConnected)opinion.querySelector("[data-opinion-status]").textContent="SIN VERIFICAR";});
  }

  function openForm(id) {
    const form = forms[id];
    if (!form) return;

    state.currentForm = form;
    state.gps = null;
    state.photos = [];

    $("formTitle").textContent = form.name;
    $("formDescription").textContent = form.description || "";
    $("formEyebrow").textContent = form.eyebrow || "FORMULARIO";
    $("dynamicFields").innerHTML = "";
    $("saveStatus").textContent = "";
    $("saveStatus").className = "save-status";

    form.fields.forEach((field) => $("dynamicFields").appendChild(renderField(field)));
    $("formWorkspace").hidden = false;
    updateConditionalFields();
    $("formWorkspace").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  $("closeForm").addEventListener("click", () => {
    $("formWorkspace").hidden = true;
    state.currentForm = null;
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  function renderField(field) {
    const wrap = document.createElement("div");
    wrap.className = "field" + (field.full ? " full" : "");
    wrap.dataset.key = field.key;

    if (field.showWhen) {
      wrap.dataset.showField = field.showWhen.field;
      wrap.dataset.showEquals = field.showWhen.equals;
    }

    const label = document.createElement("label");
    label.className = "field-label";
    label.innerHTML = escapeHtml(field.label) + (field.required ? '<span class="required">*</span>' : "");
    wrap.appendChild(label);

    if (["text", "number", "date"].includes(field.type)) {
      const input = document.createElement("input");
      input.type = field.type;
      input.name = field.key;
      if (field.default !== undefined) input.value = field.default;
      if (field.required) input.required = true;
      input.addEventListener("input", updateConditionalFields);
      wrap.appendChild(input);
    } else if (field.type === "select") {
      const select = document.createElement("select");
      select.name = field.key;
      if (field.required) select.required = true;

      const first = document.createElement("option");
      first.value = "";
      first.textContent = "Seleccionar…";
      select.appendChild(first);

      (field.options || []).forEach((option) => {
        const item = document.createElement("option");
        item.value = option;
        item.textContent = option;
        select.appendChild(item);
      });

      select.addEventListener("change", updateConditionalFields);
      wrap.appendChild(select);
    } else if (field.type === "textarea") {
      const textarea = document.createElement("textarea");
      textarea.name = field.key;
      if (field.required) textarea.required = true;
      wrap.appendChild(textarea);
    } else if (field.type === "radio" || field.type === "checkbox") {
      const grid = document.createElement("div");
      grid.className = "choice-grid";

      (field.options || []).forEach((option, index) => {
        const choice = document.createElement("label");
        choice.className = "choice";

        const input = document.createElement("input");
        input.type = field.type;
        input.name = field.key;
        input.value = option;
        if (field.required && index === 0 && field.type === "radio") input.required = true;
        input.addEventListener("change", updateConditionalFields);

        choice.appendChild(input);
        choice.appendChild(document.createTextNode(option));
        grid.appendChild(choice);
      });

      wrap.appendChild(grid);
    } else if (field.type === "gps") {
      const box = document.createElement("div");
      box.className = "gps-box";

      const value = document.createElement("div");
      value.className = "gps-value";
      value.textContent = "Ubicación pendiente";

      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary-button";
      button.textContent = "Tomar coordenadas";
      button.addEventListener("click", () => captureGps(value, button));

      box.appendChild(value);
      box.appendChild(button);
      wrap.appendChild(box);
    } else if (field.type === "photos") {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.multiple = true;
      input.capture = "environment";
      input.className = "photo-input";

      const preview = document.createElement("div");
      preview.className = "photo-preview";

      input.addEventListener("change", async () => {
        const selected = Array.from(input.files || []).slice(0, 3);
        state.photos = [];
        preview.innerHTML = "";

        for (const file of selected) {
          try {
            const compressed = await compressImage(file, 1280, 0.72);
            state.photos.push({ name: file.name || "foto.jpg", data: compressed });

            const image = document.createElement("img");
            image.src = compressed;
            image.alt = file.name || "Foto seleccionada";
            preview.appendChild(image);
          } catch (_) {}
        }
      });

      wrap.appendChild(input);
      wrap.appendChild(preview);
    }

    if (field.help) {
      const help = document.createElement("span");
      help.className = "field-help";
      help.textContent = field.help;
      wrap.appendChild(help);
    }

    return wrap;
  }

  function fieldValue(key) {
    const nodes = Array.from(document.querySelectorAll('[name="' + cssEscape(key) + '"]'));
    if (!nodes.length) return "";

    if (nodes[0].type === "radio") {
      const checked = nodes.find((node) => node.checked);
      return checked ? checked.value : "";
    }

    if (nodes[0].type === "checkbox") {
      return nodes.filter((node) => node.checked).map((node) => node.value);
    }

    return nodes[0].value;
  }

  function updateConditionalFields() {
    document.querySelectorAll("[data-show-field]").forEach((element) => {
      const current = fieldValue(element.dataset.showField);
      const visible = Array.isArray(current)
        ? current.includes(element.dataset.showEquals)
        : current === element.dataset.showEquals;

      element.hidden = !visible;
      element.querySelectorAll("input,select,textarea").forEach((control) => {
        control.disabled = !visible;
      });
    });
  }

  function captureGps(valueElement, button) {
    if (!navigator.geolocation) {
      valueElement.textContent = "GPS no disponible en este navegador.";
      return;
    }

    button.disabled = true;
    button.textContent = "Obteniendo…";

    navigator.geolocation.getCurrentPosition(
      (position) => {
        state.gps = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy
        };

        valueElement.textContent =
          state.gps.lat.toFixed(6) + ", " +
          state.gps.lng.toFixed(6) + " · ±" +
          Math.round(state.gps.accuracy) + " m";

        button.disabled = false;
        button.textContent = "Actualizar ubicación";
      },
      () => {
        valueElement.textContent = "No se pudo obtener la ubicación. Revisa el permiso del navegador.";
        button.disabled = false;
        button.textContent = "Reintentar";
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  function compressImage(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        const image = new Image();

        image.onload = () => {
          const scale = Math.min(1, maxWidth / image.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(image.width * scale);
          canvas.height = Math.round(image.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };

        image.onerror = reject;
        image.src = reader.result;
      };

      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function collectData() {
    const data = {};
    if (!state.currentForm) return data;

    state.currentForm.fields.forEach((field) => {
      if (field.type === "gps" || field.type === "photos") return;

      const container = document.querySelector('[data-key="' + cssEscape(field.key) + '"]');
      if (container && container.hidden) return;

      data[field.key] = fieldValue(field.key);
    });

    return data;
  }

  $("dynamicForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.currentForm) return;
    if (!$("dynamicForm").reportValidity()) return;

    if (state.currentForm.id === "EXPLORACION" && !state.gps) {
      setSaveStatus("Debes tomar las coordenadas antes de guardar.", "error");
      return;
    }

    $("submitForm").disabled = true;
    setSaveStatus("Guardando respuesta…", "");

    const formId = state.currentForm.id;
    const payload = {
      formId,
      data: collectData(),
      location: state.gps,
      photos: state.photos,
      user: { email: state.user ? state.user.email : "" },
      clientTimestamp: new Date().toISOString()
    };

    try {
      if (isGitHubPreview) {
        const previewRow = Object.assign({ id: "preview-" + Date.now() }, payload);
        const saved = JSON.parse(localStorage.getItem("fibrazoFormsPreview") || "[]");
        saved.unshift(previewRow);
        localStorage.setItem("fibrazoFormsPreview", JSON.stringify(saved.slice(0, 100)));
        setSaveStatus("Guardado en vista previa local. No se envió a Google Sheets.", "success");
      } else {
        const token = await state.user.getIdToken();
        const response = await fetch(apiBase + "/api/submissions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token
          },
          body: JSON.stringify(payload)
        });

        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "No se pudo guardar");
        setSaveStatus("Respuesta guardada · " + result.id, "success");
      }

      $("dynamicForm").reset();
      state.gps = null;
      state.photos = [];
      setTimeout(() => openForm(formId), 1000);
    } catch (error) {
      setSaveStatus(error.message || "No se pudo guardar la respuesta.", "error");
    } finally {
      $("submitForm").disabled = false;
    }
  });

  function setSaveStatus(message, type) {
    $("saveStatus").textContent = message;
    $("saveStatus").className = "save-status" + (type ? " " + type : "");
  }

  let resultExpanded=false;
  $("refreshResults").addEventListener("click", loadResults);
  ["resultFormFilter","resultUserFilter","resultCityFilter","resultStatusFilter","resultDateFrom","resultDateTo"].forEach(id=>$(id)?.addEventListener("change",()=>{resultExpanded=false;renderResults();}));
  $("resultsShowMore")?.addEventListener("click",()=>{
    resultExpanded=!resultExpanded;
    renderResults();
    if(!resultExpanded)$("resultsScroll")?.scrollTo({top:0});
  });

  async function localHistoryRows() {
    if(!window.FIBRAZO_OFFLINE?.list)return[];
    const email=String(state.user?.email||"").trim().toLowerCase();
    const records=(await window.FIBRAZO_OFFLINE.list()).filter(r=>(!email||r.userEmail===email)&&r.payload?.isTest!==true);
    return records.map(r=>({
      formId:r.formId,id:r.clientSubmissionId,clientTimestamp:r.createdAt,
      data:r.payload?.data||{},user:r.userEmail||"",localStatus:r.status||"pending",local:true
    }));
  }

  async function loadResults() {
    const local=await localHistoryRows().catch(()=>[]);
    try {
      if (isGitHubPreview) {
        state.rows = JSON.parse(localStorage.getItem("fibrazoFormsPreview") || "[]");
        $("backendState").textContent = "PREVIEW";
        $("backendDetail").textContent = "datos locales";
      } else {
        const token = await state.user.getIdToken();
        const response = await fetch(apiBase + "/api/submissions?form=all&limit=100", {
          headers: { Authorization: "Bearer " + token }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Error de sincronización");
        const server=result.rows||[],serverIds=new Set(server.map(r=>String(r.id||"")));
        const localOnly=local.filter(r=>!serverIds.has(String(r.id||"")));
        state.rows=[...localOnly,...server.map(r=>({...r,localStatus:"sent"}))].sort((a,b)=>new Date(b.clientTimestamp||b.timestamp)-new Date(a.clientTimestamp||a.timestamp));
        $("backendState").textContent = localOnly.some(r=>r.localStatus!=="sent")?"PENDIENTES":"CONECTADO";
        $("backendDetail").textContent = localOnly.some(r=>r.localStatus!=="sent")?"hay respuestas locales por sincronizar":"Google Sheets + historial local";
      }
      renderResults();
      renderCompetitionAnalysis();
      renderOperatorLibrary();
    } catch (error) {
      state.rows=local;
      $("backendState").textContent = navigator.onLine?"ERROR":"SIN CONEXIÓN";
      $("backendDetail").textContent = local.length?"mostrando historial local":(error.message||"sin conexión");
      renderResults();
      renderCompetitionAnalysis();
      renderOperatorLibrary();
    }
  }


  function intelligenceRows(){
    return (state.rows||[]).filter(r=>r.formId==="INTELIGENCIA_OPERADOR");
  }
  function normalizeOperatorName(v){
    return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase().replace(/\s+/g," ");
  }
  function drivePhotoView(url){
    const raw=String(url||"").trim();if(!raw)return{href:"",thumb:""};
    const m=raw.match(/\/d\/([a-zA-Z0-9_-]+)/)||raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if(!m)return{href:raw,thumb:raw};
    const id=m[1];
    return{href:raw,thumb:"https://drive.google.com/thumbnail?id="+encodeURIComponent(id)+"&sz=w500"};
  }
  function photoMarkup(url,alt){
    const p=drivePhotoView(url);if(!p.href)return"";
    return '<a href="'+escapeHtml(p.href)+'" target="_blank" rel="noopener"><img src="'+escapeHtml(p.thumb)+'" loading="lazy" alt="'+escapeHtml(alt||"Evidencia")+'" onerror="this.style.display=\'none\';this.parentElement.classList.add(\'photo-fallback\');this.parentElement.textContent=\'Abrir foto ↗\'"></a>';
  }
  function renderOperatorLibrary(focusOperator=""){
    const host=$("operatorLibraryCards");if(!host)return;
    const q=normalizeOperatorName($("operatorLibrarySearch")?.value||"");
    const focus=normalizeOperatorName(focusOperator);
    const previouslyOpen=new Set([...host.querySelectorAll("details.operator-library-card[open]")].map(card=>card.dataset.operatorKey));
    const rows=intelligenceRows().filter(r=>{
      const d=r.data||{},hay=normalizeOperatorName([d.operador,d.modelo_caja,d.nomenclatura_caja,d.marquilla,d.tipo_tensor,d.tipo_despliegue,d.observaciones].join(" "));
      return(!q||hay.includes(q))&&(!focus||normalizeOperatorName(d.operador)===focus);
    });
    const groups=new Map();
    rows.forEach(r=>{const name=String(r.data?.operador||"Sin identificar").trim();const key=normalizeOperatorName(name);if(!groups.has(key))groups.set(key,{name,items:[]});groups.get(key).items.push(r);});
    host.innerHTML=[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,"es")).map(g=>{
      const latest=g.items[0],d=latest.data||{},ratings=g.items.map(x=>Number(x.data?.calidad_tendido)).filter(n=>Number.isFinite(n)&&n>0),avg=ratings.length?(ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(1):"—";
      const photos=g.items.flatMap(x=>x.photos||[]).filter(Boolean).slice(0,8);
      const isOpen=focus===normalizeOperatorName(g.name)||(!focus&&previouslyOpen.has(normalizeOperatorName(g.name)));
      const key=escapeHtml(normalizeOperatorName(g.name));
      return '<details class="operator-library-card" data-operator-key="'+key+'"'+(isOpen?' open':'')+'>'+
        '<summary class="operator-library-head"><div><span>ISP / OPERADOR · '+g.items.length+' ficha'+(g.items.length===1?'':'s')+'</span><h3>'+escapeHtml(g.name)+'</h3></div><div class="operator-rating"><b>'+avg+'/5</b><small>calidad</small></div><span class="operator-disclosure-arrow" aria-hidden="true">▾</span></summary>'+
        '<div class="operator-library-detail"><div class="operator-specs"><div><span>Caja</span><b>'+escapeHtml(d.modelo_caja||"—")+'</b></div><div><span>Nomenclatura</span><b>'+escapeHtml(d.nomenclatura_caja||"—")+'</b></div><div><span>Marquilla</span><b>'+escapeHtml(d.marquilla||"—")+'</b></div><div><span>Tensor / herraje</span><b>'+escapeHtml(d.tipo_tensor||"—")+'</b></div><div><span>Despliegue</span><b>'+escapeHtml(d.tipo_despliegue||"—")+'</b></div><div><span>Fichas</span><b>'+g.items.length+'</b></div></div>'+(d.observaciones?'<p class="operator-library-note">'+escapeHtml(d.observaciones)+'</p>':'')+'<div class="operator-library-photos">'+photos.map(p=>photoMarkup(p,"Referencia "+g.name)).join("")+(photos.length?'':'<small>Sin fotos</small>')+'</div></div></details>';
    }).join("")||'<div class="empty-state">No hay fichas que coincidan con la búsqueda.</div>';
    // Apertura exclusiva: sólo un operador expandido, incluso al restaurar una búsqueda.
    host.querySelectorAll("details.operator-library-card").forEach(card=>card.addEventListener("toggle",()=>{
      if(!card.open)return;
      host.querySelectorAll("details.operator-library-card[open]").forEach(other=>{if(other!==card)other.open=false;});
    }));
  }
  $("operatorLibrarySearch")?.addEventListener("input",()=>renderOperatorLibrary());


  function explorationRows(){
    return (state.rows||[]).filter(r=>String(r.formId||"").startsWith("EXPLORACION"));
  }
  function operatorNames(d={}){
    const out=[];
    if(String(d.tigo_hfc||"").toLowerCase()==="sí"||String(d.tigo_ftth||"").toLowerCase()==="sí")out.push("Tigo");
    if(String(d.claro_hfc||"").toLowerCase()==="sí"||String(d.claro_ftth||"").toLowerCase()==="sí")out.push("Claro");
    if(String(d.movistar||"").toLowerCase()==="sí")out.push("Movistar");
    ["isp_1","isp_2","isp_3","isp_4"].forEach(k=>{const v=String(d[k]||"").trim();if(v&&v!=="Sin ISP"&&v!=="Sin Identificar")out.push(v);});
    return [...new Set(out)];
  }
  function fillCompSelect(id,values,label){
    const s=$(id);if(!s)return;const current=s.value||"all",clean=[...new Set(values.filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),"es"));
    s.innerHTML='<option value="all">'+label+'</option>'+clean.map(v=>'<option value="'+escapeHtml(v)+'">'+escapeHtml(v)+'</option>').join("");
    if(clean.includes(current))s.value=current;
  }
  function renderCompetitionAnalysis(selectedOperator){
    const all=explorationRows(), city=$("compCity")?.value||"all",barrio=$("compBarrio")?.value||"all",estrato=$("compEstrato")?.value||"all",troncal=$("compTroncal")?.value||"all";
    fillCompSelect("compCity",all.map(r=>String(r.data?.municipio||r.data?.ciudad||"")),"Todas las ciudades");
    const byCity=all.filter(r=>city==="all"||String(r.data?.municipio||r.data?.ciudad||"")===city);
    fillCompSelect("compBarrio",byCity.map(r=>String(r.data?.barrio||r.data?.sector_barrio||"")),"Todos los barrios");
    fillCompSelect("compEstrato",byCity.map(r=>String(r.data?.estrato_observado||r.data?.estrato||"")),"Todos los estratos");
    fillCompSelect("compTroncal",byCity.map(r=>String(r.data?.troncal||"")),"Todas las troncales");
    const rows=byCity.filter(r=>{
      const d=r.data||{};
      return (barrio==="all"||String(d.barrio||d.sector_barrio||"")===barrio)&&(estrato==="all"||String(d.estrato_observado||d.estrato||"")===estrato)&&(troncal==="all"||String(d.troncal||"")===troncal);
    });
    const counts=new Map();rows.forEach(r=>operatorNames(r.data).forEach(o=>counts.set(o,(counts.get(o)||0)+1)));
    const host=$("competitionOperators");if(!host)return;
    const picker=$("competitionOperatorPicker"),summary=$("competitionOperatorSummary"),count=$("competitionOperatorCount");
    if(summary)summary.textContent=selectedOperator||"Seleccionar operador";
    if(count)count.textContent=selectedOperator?(counts.get(selectedOperator)||0)+" puntos":counts.size+" operadores disponibles";
    host.innerHTML=[...counts.entries()].sort((a,b)=>b[1]-a[1]).map(([o,n])=>'<button type="button" role="option" aria-selected="'+String(selectedOperator===o)+'" class="operator-analysis-chip'+(selectedOperator===o?' active':'')+'" data-operator="'+escapeHtml(o)+'"><strong>'+escapeHtml(o)+'</strong><span>'+n+' punto'+(n===1?'':'s')+'</span></button>').join("")||'<div class="empty-state">No hay operadores para este filtro.</div>';
    host.querySelectorAll("[data-operator]").forEach(b=>b.addEventListener("click",()=>{
      if(picker)picker.open=false;
      renderCompetitionAnalysis(b.dataset.operator);
      const hasKnowledge=intelligenceRows().some(r=>String(r.data?.operador||"").toLowerCase()===String(b.dataset.operator||"").toLowerCase());
      if(hasKnowledge){
        const library=$("operatorLibraryDisclosure");
        if(library)library.open=true;
        renderOperatorLibrary(b.dataset.operator);
        (library||$("operatorLibraryCards"))?.scrollIntoView({behavior:"smooth",block:"start"});
      }
    }));
    const evidence=$("competitionEvidence");if(!evidence)return;
    if(!selectedOperator){evidence.innerHTML='<div class="empty-state">Selecciona un operador para ver puntos y fotografías.</div>';return;}
    const matches=rows.filter(r=>operatorNames(r.data).includes(selectedOperator));
    evidence.innerHTML='<div class="competition-evidence-head"><strong>'+escapeHtml(selectedOperator)+'</strong><span>'+matches.length+' puntos relevados</span></div>'+
      matches.map(r=>{const d=r.data||{},loc=r.location||{},photos=(r.photos||[]).filter(Boolean);return '<article class="competition-point"><div><b>'+escapeHtml(d.barrio||d.sector_barrio||d.municipio||d.ciudad||"Punto")+'</b><small>Estrato '+escapeHtml(d.estrato_observado||d.estrato||"—")+(d.troncal?' · '+escapeHtml(d.troncal):'')+'</small><small>'+escapeHtml(formatDate(r.timestamp||r.clientTimestamp))+'</small></div><div class="competition-point-actions">'+(loc.lat&&loc.lng?'<a target="_blank" rel="noopener" href="https://www.google.com/maps?q='+encodeURIComponent(loc.lat+','+loc.lng)+'">↗ Maps</a>':'')+'</div><div class="competition-photo-strip">'+photos.map(p=>photoMarkup(p,"Evidencia "+selectedOperator)).join("")+(photos.length?'':'<small>Sin fotos</small>')+'</div></article>';}).join("");
  }
  ["compCity","compBarrio","compEstrato","compTroncal"].forEach(id=>$(id)?.addEventListener("change",()=>renderCompetitionAnalysis()));

  function renderResults() {
    const productionStart=new Date("2026-10-06T00:00:00-05:00");
    const rows = (state.rows || []).filter(row=>{
      const when=new Date(row.clientTimestamp||row.timestamp||0);
      return !Number.isNaN(when.getTime())&&when>=productionStart;
    });
    const isAdmin=!!window.FIBRAZO_ACCESS_META?.admin;
    const userFilter=$("resultUserFilter"),cityFilter=$("resultCityFilter");
    if(userFilter){
      userFilter.hidden=!isAdmin;
      if(isAdmin){
        const current=userFilter.value||"all",users=[...new Set(rows.map(r=>String((r.user&&r.user.email)||r.user||"").trim()).filter(Boolean))].sort();
        userFilter.innerHTML='<option value="all">Todos los usuarios</option>'+users.map(u=>'<option value="'+escapeHtml(u)+'">'+escapeHtml(u)+'</option>').join("");
        if(users.includes(current))userFilter.value=current;
      }else userFilter.value="all";
    }
    if(cityFilter){
      const current=cityFilter.value||"all",cities=[...new Set(rows.map(r=>String(r.data?.municipio||r.data?.ciudad||r.location?.cityDetected||"").trim()).filter(Boolean))].sort();
      cityFilter.innerHTML='<option value="all">Todas las ciudades</option>'+cities.map(x=>'<option value="'+escapeHtml(x)+'">'+escapeHtml(x)+'</option>').join("");
      if(cities.includes(current))cityFilter.value=current;
    }

    const form=$("resultFormFilter")?.value||"all",user=userFilter?.value||"all",city=cityFilter?.value||"all",status=$("resultStatusFilter")?.value||"all";
    const from=$("resultDateFrom")?.value?new Date($("resultDateFrom").value+"T00:00:00"):null;
    const to=$("resultDateTo")?.value?new Date($("resultDateTo").value+"T23:59:59.999"):null;
    const filtered=rows.filter(row=>{
      const d=row.data||{},when=new Date(row.clientTimestamp||row.timestamp),rowUser=String((row.user&&row.user.email)||row.user||""),rowCity=String(d.municipio||d.ciudad||row.location?.cityDetected||""),rowStatus=row.localStatus||"sent";
      if(form!=="all"&&row.formId!==form)return false;
      if(isAdmin&&user!=="all"&&rowUser!==user)return false;
      if(city!=="all"&&rowCity!==city)return false;
      if(status!=="all"&&rowStatus!==status)return false;
      if(from&&!Number.isNaN(when)&&when<from)return false;
      if(to&&!Number.isNaN(when)&&when>to)return false;
      return true;
    });

    $("churnCount").textContent = filtered.filter(r=>r.formId==="CHURN").length;
    $("explorationCount").textContent = filtered.filter(r=>String(r.formId||"").startsWith("EXPLORACION")).length;
    $("totalCount").textContent = filtered.length;
    const body=$("resultsBody");body.innerHTML="";
    const ordered=filtered.slice().sort((a,b)=>new Date(b.clientTimestamp||b.timestamp||0)-new Date(a.clientTimestamp||a.timestamp||0));
    const remaining=Math.max(0,ordered.length-10);
    const countEl=$("resultsDisclosureCount"),more=$("resultsShowMore"),scroll=$("resultsScroll");
    if(countEl)countEl.textContent=ordered.length+" registros";
    if(more){more.hidden=remaining===0;more.textContent=resultExpanded?"Mostrar solo 10":"Ver más · "+remaining+" registros ocultos";more.setAttribute("aria-expanded",String(resultExpanded));}
    if(scroll)scroll.classList.toggle("results-scroll-active",resultExpanded);
    (resultExpanded?ordered:ordered.slice(0,10)).forEach(row=>{
      const data=row.data||{};
      const tr=document.createElement("tr");
      tr.innerHTML="<td>"+escapeHtml(formatDate(row.clientTimestamp||row.timestamp))+"</td>"+
        "<td>"+escapeHtml(row.formId==="EXPLORACION_PRESENCIAL"?"Exploración presencial":row.formId==="EXPLORACION"?"Exploración virtual":(row.formId||"—"))+"</td>"+
        "<td>"+escapeHtml(data.municipio||data.ciudad||row.location?.cityDetected||"—")+"</td>"+
        '<td><span class="result-status '+escapeHtml(row.localStatus||"sent")+'">'+escapeHtml(window.FIBRAZO_OFFLINE?.statusLabel?.(row.localStatus||"sent")||"Enviado")+"</span></td>"+
        "<td>"+escapeHtml((row.user&&row.user.email)||row.user||"—")+"</td>";
      body.appendChild(tr);
    });
    $("resultsEmpty").hidden=filtered.length>0;
  }

  function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" });
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, "\\$&");
  }
})();

window.addEventListener("fibrazo:lab-saved",()=>window.FIBRAZO_REFRESH_LAB_CARD?.());
