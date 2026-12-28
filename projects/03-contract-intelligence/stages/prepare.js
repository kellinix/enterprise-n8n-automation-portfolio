start();
const docs=j.input.documents;
ensure(Array.isArray(docs)&&docs.length<=20,'Expected up to 20 extracted documents');
const ids=new Set();
for(const d of docs){
 ensure(safeKey(d.id)&&!ids.has(d.id)&&safeKey(d.revision)&&iso(d.received_at)&&typeof d.source==='string','Invalid document identity');ids.add(d.id);
 ensure(Date.parse(d.received_at)<=Date.parse(j.now),'Future document received date');
 ensure(Array.isArray(d.pages)&&d.pages.length>0&&d.pages.length<=30&&d.pages.every((x,i)=>x.number===i+1&&typeof x.text==='string'&&x.text.length<=20000),'Invalid page text');
}
j.work.model_request={project:'contract-intelligence',documents:docs.map(({id,revision,pages})=>({id,revision,pages})),fields:['supplier','end_date','notice_days','annual_fee_pence','currency','obligation']};
return result();
