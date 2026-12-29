// Run: node docs/check-lab-gf13.cjs. No production requests or writes.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(root,"form-lab.js"),"utf8");
const extracted=source.slice(source.indexOf("  function routeForSection("),source.indexOf("  const button=",source.indexOf("  function routeForSection(")));
const routeForSection=vm.runInNewContext(extracted+"\nrouteForSection",{routeType:t=>["radio","checkbox","select"].includes(t)});
const q1={id:"q1",label:"Primera",type:"checkbox",required:false,options:["A","B","Sin ruta"],sectionId:"s1",routes:[{option:"B",target:"s2"},{option:"A",target:"s3"}],labelFormat:[[0,7,7]],optionFormats:[[[0,1,2]],[],[]]};
const q2={id:"q2",label:"Segunda",type:"radio",required:false,options:["C","D"],sectionId:"s1",routes:[{option:"C",target:"s4"}]};
assert.equal(routeForSection([q1,q2],{q1:["B","A"],q2:"C"}).target,"s3");
assert.equal(routeForSection([q1,q2],{q1:["Sin ruta"],q2:"C"}).target,"s4");
assert.equal(routeForSection([q1,q2],{q1:["Sin ruta"],q2:"D"}),null);
assert.equal(routeForSection([q2,q1],{q1:["A"],q2:"C"}).target,"s4");
const rows=[],core={gauth:()=>({}),verifyUser:async()=>({email:"qa@example.test"}),userCapabilities:async()=>({adminActive:true,base:true}),httpError:(message,status)=>Object.assign(new Error(message),{status}),SHEET_ID:"mock"};
const sheets={spreadsheets:{values:{get:async()=>({data:{values:rows}}),append:async args=>rows.push(args.requestBody.values[0])}}};
const moduleMock={exports:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,"api/admin.js"),"utf8"),{module:moduleMock,require:id=>id==="googleapis"?{google:{sheets:()=>sheets}}:core,console});
async function call(body){let status=200,result;await moduleMock.exports({method:"POST",body},{setHeader(){},status(n){status=n;return this;},json(data){result=data;return this;}});return {status,result};}
(async()=>{
 const lab={name:" Prueba ",nameFormat:[[1,7,1]],sections:[{id:"s1",title:"Inicio",titleFormat:[[0,6,4]],next:"s2"},{id:"s2",title:"Dos"},{id:"s3",title:"Tres"},{id:"s4",title:"Cuatro"}],questions:[q1,q2]};
 const saved=await call({labAction:"save",lab,expectedRevision:0});assert.equal(saved.status,200);
 const read=(await call({labAction:"read"})).result.lab;
 const plain=JSON.parse(JSON.stringify(read));assert.deepEqual(plain.nameFormat,[[0,6,1]]);assert.deepEqual(plain.sections[0].titleFormat,[[0,6,4]]);assert.deepEqual(plain.questions[0].labelFormat,[[0,7,7]]);assert.deepEqual(plain.questions[0].optionFormats[0],[[0,1,2]]);assert.equal(plain.questions[0].routes.length,2);
 const bad=structuredClone(lab);bad.questions[0].labelFormat=[[0,100,8]];assert.equal((await call({labAction:"save",lab:bad,expectedRevision:1})).result.error,"INVALID_LAB_FORMAT");
 const backward=structuredClone(lab);backward.questions[0].routes=[{option:"A",target:"s1"}];assert.equal((await call({labAction:"save",lab:backward,expectedRevision:1})).result.error,"INVALID_LAB_ROUTE");
 assert.equal((await call({labAction:"save",lab,expectedRevision:0})).result.error,"LAB_VERSION_CONFLICT");assert.equal(rows.length,1);
 console.log("GF-13 PASS: precedence, checkbox routing, formatted draft read/write, bounds, forward-only and revision protection");
})().catch(e=>{console.error(e);process.exitCode=1;});
