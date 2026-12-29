const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,".."),seed=JSON.parse(fs.readFileSync(path.join(__dirname,"impacto-social-lab-gf14.json")));
const source=fs.readFileSync(path.join(root,"form-lab.js"),"utf8");
const rules=vm.runInNewContext(source.slice(source.indexOf("  const numberRules="),source.indexOf("  const choiceType="))+"\n({numericValueValid,numericConfigValid})");
for(const [v,n,expected] of [["4",{rule:"between",a:2,b:4,whole:true},true],["4.1",{rule:"between",a:2,b:4},false],["2",{rule:"gt",a:2},false],["2",{rule:"gte",a:2},true],["2",{rule:"lt",a:2},false],["2",{rule:"lte",a:2},true],["3,5",{rule:"any"},true],["3,5",{rule:"any",whole:true},false],["abc",{rule:"any"},false],["3e3",{rule:"any"},false],["",{rule:"any"},false]])assert.equal(rules.numericValueValid(v,n),expected);
const groups={};
const core={gauth:()=>({}),verifyUser:async()=>({email:"qa@example.test"}),userCapabilities:async()=>({adminActive:true,base:true}),httpError:(m,status)=>Object.assign(new Error(m),{status}),SHEET_ID:"mock"};
const sheet={spreadsheets:{values:{get:async a=>({data:{values:groups[a.range.split("!")[0]]||[]}}),append:async a=>(groups[a.range.split("!")[0]]||=[]).push(a.requestBody.values[0])}}};
const moduleMock={exports:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,"api/admin.js"),"utf8"),{module:moduleMock,require:id=>id==="googleapis"?{google:{sheets:()=>sheet}}:core,console});
async function call(body){let status=200,result;await moduleMock.exports({method:"POST",body},{setHeader(){},status(n){status=n;return this;},json(data){result=data;return this;}});return {status,result};}
(async()=>{
 const general={name:"Original",sections:[{id:"s1",title:"Inicio"}],questions:[]};
 assert.equal((await call({labAction:"save",lab:general,expectedRevision:0})).status,200);
 const saved=await call({labAction:"save",labSlot:"social",lab:seed,expectedRevision:0});assert.equal(saved.status,200,JSON.stringify(saved));
 assert.equal(saved.result.lab.questions.length,62);
 const read=(await call({labAction:"read",labSlot:"social"})).result.lab;
 assert.equal(read.questions.find(q=>q.id==="soc_1032732572").numeric.a,1);
 assert.equal((await call({labAction:"read"})).result.lab.name,"Original");
 const bad=structuredClone(seed);bad.questions.find(q=>q.type==="number").numeric={rule:"between",a:10,b:2};
 assert.equal((await call({labAction:"save",labSlot:"social",lab:bad,expectedRevision:1})).result.error,"INVALID_LAB_NUMBER_RULE");
 assert.equal((await call({labAction:"save",labSlot:"social",lab:seed,expectedRevision:0})).result.error,"LAB_VERSION_CONFLICT");
 assert.equal((await call({labAction:"read",labSlot:"bad"})).result.error,"INVALID_LAB_SLOT");
 console.log("GF-14 PASS: numeric boundaries, registration seed accepted, independent storage, rule and revision validation");
})().catch(e=>{console.error(e);process.exitCode=1;});
