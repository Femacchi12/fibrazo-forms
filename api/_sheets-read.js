// GF-14.6: bounded retries for quota-limited, read-only requests.
const {setTimeout: sleep}=require("node:timers/promises");

module.exports=async function readWithQuotaRetry(read,{wait=sleep,now=Date.now,random=Math.random}={}){
  for(let attempt=0;;attempt++){
    try{
      return await read({retry:false,timeout:4000});
    }catch(error){
      if(Number(error.response?.status??error.code)!==429||attempt===2)throw error;
      const headers=error.response?.headers;
      const value=headers?.get?.("retry-after")??headers?.["retry-after"];
      const retryAfter=value==null?0:/^\d+(\.\d+)?$/.test(String(value))
        ?Number(value)*1000:Math.max(0,Date.parse(value)-now())||0;
      if(retryAfter>2000)throw error;
      await wait(Math.max(retryAfter,250*2**attempt)+Math.floor(random()*200));
    }
  }
};
