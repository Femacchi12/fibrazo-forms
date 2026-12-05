const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
(async()=>{
 const pending=fs.readFileSync(__dirname+'/../api/pending.js','utf8');
 let reads=0,fail=false;
 const ctx=vm.createContext({module:{exports:{}},process:{env:{}},Date,console,require:n=>n==='googleapis'?{google:{sheets:()=>({spreadsheets:{values:{get:async()=>{reads++;await Promise.resolve();if(fail)throw Error('429');return {data:{values:[['ID','','','Estado'],['FO-PEN-1','Test','','Pendiente']]}};}}}})}}:{}});
 vm.runInContext(pending+'\nthis.read=pendingData;this.expire=()=>{cache.expires=0};',ctx);
 const results=await Promise.all(Array.from({length:20},()=>ctx.read({})));
 assert.equal(reads,1);assert.equal(results[0].items.length,1);
 await ctx.read({});assert.equal(reads,1);
 ctx.expire();fail=true;await assert.rejects(ctx.read({}),/429/);fail=false;await ctx.read({});assert.equal(reads,3);
 const opinion=fs.readFileSync(__dirname+'/../api/_opinion-admin.js','utf8');
 assert.match(opinion,/values\.batchGet\(\{spreadsheetId:SHEET_ID,ranges\}\)/);
 assert.match(opinion,/OPINION_SCHEMA_READ_INCOMPLETE/);
 console.log('PASS GF-14: pending single-flight and recovery; opinion schema batch read');
})().catch(e=>{console.error(e);process.exitCode=1});
