const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const code=fs.readFileSync(path.join(root,'api/admin.js'),'utf8');
const rows=[];
let caps={adminActive:true,base:true};
const core={gauth:()=>({}),verifyUser:async()=>({email:'qa@example.invalid'}),userCapabilities:async()=>caps,SHEET_ID:'mock',httpError:(message,status)=>Object.assign(Error(message),{status})};
const google={sheets:()=>({spreadsheets:{values:{get:async()=>({data:{values:rows}}),append:async({requestBody})=>{rows.push(...requestBody.values);}}}})};
const sandbox={module:{exports:{}},require:name=>name==='googleapis'?{google}:core};
vm.runInNewContext(code,sandbox);
const handle=sandbox.module.exports;
async function request(body){
  const response={setHeader(){},status(n){this.code=n;return this;},json(v){this.value=v;return this;}};
  await handle({method:'POST',body},response);return response;
}
const lab={name:' QA temporal ',sections:[{id:'s1',title:'Inicio',next:'s3'},{id:'s2',title:'Ruta A',next:'end'},{id:'s3',title:'Ruta B',next:''}],questions:[{id:'q1',label:'Elige',type:'radio',required:true,sectionId:'s1',options:['  A  ','B','C'],routes:[{option:'  A  ',target:'s2'},{option:'B',target:'s3'},{option:'C',target:'end'}]},{id:'q2',label:'Teléfono',type:'phone',sectionId:'s3',required:true,phone:{country:'CO',showPrefix:true}}]};
(async()=>{
  const initial=await request({labAction:'read'});assert.equal(initial.value.lab,null);
  const saved=await request({labAction:'save',lab,expectedRevision:0});assert.equal(saved.code,200,JSON.stringify(saved.value));
  assert.equal(saved.value.lab.revision,1);assert.equal(saved.value.lab.questions[0].routes[0].option,'A');assert.equal(saved.value.lab.questions[0].options[0],'A');
  assert.equal(saved.value.lab.questions[1].phone.country,'CO');assert.equal(saved.value.lab.questions[1].phone.showPrefix,true);
  const reloaded=await request({labAction:'read'});assert.equal(reloaded.value.lab.revision,1);assert.equal(JSON.stringify(reloaded.value.lab.questions),JSON.stringify(saved.value.lab.questions));
  let result=await request({labAction:'save',lab,expectedRevision:0});assert.equal(result.code,409);
  const duplicate=structuredClone(lab);duplicate.questions[0].options=['A',' A '];duplicate.questions[0].routes=[];
  result=await request({labAction:'save',lab:duplicate,expectedRevision:1});assert.equal(result.code,400);assert.equal(result.value.error,'INVALID_LAB_OPTIONS');
  const bad=structuredClone(lab);bad.questions[0].routes=[{option:'A',target:'s1'}];
  result=await request({labAction:'save',lab:bad,expectedRevision:1});assert.equal(result.code,400);assert.equal(result.value.error,'INVALID_LAB_ROUTE');
  const missing=structuredClone(lab);missing.questions[0].routes=[{option:'A',target:'deleted'}];
  result=await request({labAction:'save',lab:missing,expectedRevision:1});assert.equal(result.code,400);
  const draft=structuredClone(lab);draft.questions[0].options=[];draft.questions[0].routes=[];
  result=await request({labAction:'save',lab:draft,expectedRevision:1});assert.equal(result.code,200);assert.equal(result.value.lab.revision,2);
  caps={adminActive:true,base:false};result=await request({labAction:'read'});assert.equal(result.code,403);assert.equal(rows.length,2);
  console.log('PASS: leer vacío; guardar/recargar; rutas y espacios; teléfono; conflicto; duplicados; ruta circular/inexistente; borrador incompleto; permisos');
})().catch(e=>{console.error(e);process.exitCode=1;});
