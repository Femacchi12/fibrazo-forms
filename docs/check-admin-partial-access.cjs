const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../api/admin.js'),'utf8');
const form={id:'CHURN',row:2,status:'Activo',allowedEmails:['qa@example.invalid'],domains:['@fibrazo.com'],emailsEnabled:false,domainsEnabled:true,publicEnabled:false};
let writes=[];
let permission={canEditForm:true,canManagePermissions:true};
const core={
  invalidateConfiguration(){},gauth:()=>({}),verifyUser:async()=>({email:'admin@example.invalid'}),
  loadForms:async()=>[form],loadFormPermissions:async()=>[],userCapabilities:async()=>({adminActive:true}),
  permissionFor:()=>permission,sanitizeForm:f=>f,clampInt:(v,min,max,f)=>v??f,clampNum:(v,min,max,f)=>v??f,
  splitEmails:v=>String(v??'').split(',').filter(Boolean),splitDomains:v=>String(v??'').split(',').filter(Boolean),SHEET_ID:'fixture'
};
const sheets={spreadsheets:{values:{batchUpdate:async({requestBody})=>{writes=requestBody.data;}}}};
const mod={exports:{}};
vm.runInNewContext(source,{module:mod,require:name=>name==='./_core'?core:{google:{sheets:()=>sheets}}});
async function save(body){
  writes=[];
  const res={setHeader(){},status(code){this.code=code;return this;},json(){return this;}};
  await mod.exports({method:'POST',body:{formId:'CHURN',...body}},res);
  assert.equal(res.code,200);
}
(async()=>{
  await save({introMessage:'Nuevo texto',name:' Formulario editado ',description:''});
  assert.equal(writes.find(w=>w.range==='FORMULARIOS!B2').values[0][0],'Formulario editado');
  assert.equal(writes.find(w=>w.range==='FORMULARIOS!C2').values[0][0],'');
  assert(writes.some(w=>w.range==='FORMULARIOS!T2:Y2'));
  assert(!writes.some(w=>w.range==='FORMULARIOS!I2:K2'));
  await save({publicEnabled:false});
  assert.equal(JSON.stringify(writes.find(w=>w.range==='FORMULARIOS!I2:K2').values),JSON.stringify([['DOMINIO','qa@example.invalid','@fibrazo.com']]));
  assert.equal(JSON.stringify(writes.find(w=>w.range==='FORMULARIOS!Q2:S2').values),JSON.stringify([[false,true,false]]));
  await save({allowedEmails:''});
  assert.equal(writes.find(w=>w.range==='FORMULARIOS!I2:K2').values[0][1],'');
  permission={canEditForm:true,canManagePermissions:false};
  await save({publicEnabled:true,introMessage:'Solo contenido'});
  assert(!writes.some(w=>w.range==='FORMULARIOS!I2:K2'));
  console.log('PASS admin: partial saves preserve access, explicit clear works, editor cannot change permissions');
})().catch(error=>{console.error(error);process.exitCode=1;});
