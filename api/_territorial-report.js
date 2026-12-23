const {google}=require('googleapis');
const core=require('./_core');
const ORIGINS=new Set(['https://femacchi12.github.io','https://fibrazo-forms.vercel.app','https://fibrazo-competencia-qa-git-feat-vis-4f6fa2-fernandoemacchi-9206.vercel.app']);
const COMPETITION_SHEET='19_VYQ8T7hFcEBJXDk1dcCaym0uc4GMWmsdkjH55ALA8';
const COMPETITION_RANGES=Object.freeze([['Nacionales',11],['Barranquilla',11],['Cartagena',21],['Sincelejo',17],['Montería',17],['Turbaco',100],['Santa Marta',100]]);
const REPORTS=Object.freeze({villavicencio:{id:'1XDJCVQtxBvyWfqKU4Z5IhtQDLJwKQNqwE4vhIHMAo5M',title:'Exploración y relevamiento de operadores · Villavicencio'},'caribe-202612':{id:COMPETITION_SHEET,title:'Competencia fija · Región Caribe',kind:'competition-sheet'}});
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  const origin=req.headers.origin;
  if(origin&&!ORIGINS.has(origin))return res.status(403).json({error:'ORIGIN_DENIED'});
  if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
  res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Authorization,Content-Type');
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method!=='GET')return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
  try{
    const user=await core.verifyUser(req),auth=core.gauth();
    if(String(req.query.report||'')==='caribe-202612'&&!String(user.email||'').trim().toLowerCase().endsWith('@fibrazo.com'))return res.status(403).json({error:'ACCESS_DENIED'});
    const [forms,caps]=await Promise.all([core.loadForms(auth),core.userCapabilities(auth,user.email)]);
    if(!core.canReadCompetition(caps)&&!core.canUseDashboard(user,caps.adminActive,forms))return res.status(403).json({error:'ACCESS_DENIED'});
    const report=REPORTS[String(req.query.report||'')];
    if(!report)return res.status(404).json({error:'REPORT_NOT_FOUND'});
    if(report.kind==='competition-sheet'){
      const sheets=google.sheets({version:'v4',auth});
      const result=await sheets.spreadsheets.values.batchGet({
        spreadsheetId:report.id,
        ranges:COMPETITION_RANGES.map(([name,end])=>"'"+name+"'!"+(name==='Nacionales'?'A1:D'+end:'A1:K100')),
        valueRenderOption:'FORMATTED_VALUE'
      });
      const values=result.data.valueRanges||[];
      if(values.length!==COMPETITION_RANGES.length)throw Error('REPORT_INCOMPLETE');
      const sections=COMPETITION_RANGES.map(([name],i)=>{
        const rows=values[i]?.values||[];
        if(rows.length<4||!rows[0]?.[0]||!rows[2]?.[0])throw Error('REPORT_INCOMPLETE');
        return {name,rows:rows.map(row=>row.slice(0,name==='Nacionales'?4:11).map(value=>String(value??'')))};
      });
      return res.status(200).json({title:report.title,kind:report.kind,period:'Diciembre 2026',sourceUrl:'https://docs.google.com/spreadsheets/d/'+report.id+'/edit',sections});
    }
    const drive=google.drive({version:'v3',auth});
    const [metadata,content]=await Promise.all([
      drive.files.get({fileId:report.id,fields:'id,name,modifiedTime',supportsAllDrives:true}),
      drive.files.export({fileId:report.id,mimeType:'text/plain'})
    ]);
    return res.status(200).json({title:report.title,sourceName:metadata.data.name,modifiedTime:metadata.data.modifiedTime,sourceUrl:'https://docs.google.com/document/d/'+report.id+'/edit',content:String(content.data||'')});
  }catch(error){console.error('TERRITORIAL_REPORT_ERROR',error.code||error.status||error.message);return res.status(error.status===401?401:503).json({error:'REPORT_UNAVAILABLE'});}
};
