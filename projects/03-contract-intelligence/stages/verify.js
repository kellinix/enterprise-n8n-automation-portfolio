// Evidence must be an exact explicit label line on the stated page.
// Contradictory lines, omissions, fabricated quotes and incorrect types block.
const w=j.work;w.verified=[];w.review=[];
const candidates=Array.isArray(j.model?.candidates)?j.model.candidates:[];
const specs={supplier:['Supplier',v=>typeof v==='string'&&v.length>0&&v.length<=100],end_date:['End date',date],notice_days:['Notice days',v=>Number.isInteger(v)&&v>=0&&v<=365],annual_fee_pence:['Annual fee pence',v=>Number.isSafeInteger(v)&&v>=0&&v<=100000000000],currency:['Currency',v=>v==='GBP'],obligation:['Obligation',v=>typeof v==='string'&&v.length>0&&v.length<=300]};
for(const d of j.input.documents){
 const problems=[], matches=candidates.filter(c=>c?.id===d.id&&c?.revision===d.revision);
 if(matches.length!==1){w.review.push({id:d.id,revision:d.revision,received_at:d.received_at,reasons:['NO_UNIQUE_MODEL_RESULT']});continue;}
 const c=matches[0], values={},evidence={};
 for(const [field,[label,valid]] of Object.entries(specs)){
  const f=c.fields?.[field], all=d.pages.flatMap(p=>p.text.split(/\r?\n/).map(line=>({page:p.number,line:line.trim()}))).filter(x=>x.line.startsWith(label+': '));
  if(!f||!valid(f.value)||!Number.isInteger(f.page)||typeof f.quote!=='string'){problems.push(field+':MISSING_OR_INVALID');continue;}
  const expect=label+': '+String(f.value);
  if(!all.some(x=>x.page===f.page&&x.line===f.quote&&x.line===expect)){problems.push(field+':EVIDENCE_MISMATCH');continue;}
  if(unique(all.map(x=>x.line)).length!==1){problems.push(field+':CONFLICTING_LINES');continue;}
  values[field]=f.value;evidence[field]={page:f.page,quote:f.quote};
 }
 if(problems.length){w.review.push({id:d.id,revision:d.revision,received_at:d.received_at,reasons:problems});continue;}
 const notice=new Date(Date.parse(values.end_date+'T00:00:00Z')-values.notice_days*86400000).toISOString().slice(0,10);
 w.verified.push({id:d.id,revision:d.revision,received_at:d.received_at,source:d.source,...values,notice_deadline:notice,evidence,verification:'EVIDENCE_MATCHED_NOT_LEGAL_APPROVAL'});
}
return result();
