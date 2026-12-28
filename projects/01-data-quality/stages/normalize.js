start();
const expected=['transaction_id','store_id','event_at','amount_pence','currency'];
const parseCsv = text => {
  ensure(typeof text==='string' && text.length <= 200000,'CSV too large');
  const rows=[];let row=[],field='',q=false,closed=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"'){q=false;closed=true;}else field+=c;continue;}
    if(closed && ![',','\n','\r'].includes(c))throw Error('Malformed CSV after quote');
    if(c==='"'){ensure(!field&&!closed,'Malformed quote');q=true;}
    else if(c===','){row.push(field);field='';closed=false;}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(Boolean))rows.push(row);row=[];field='';closed=false;}
    else field+=c;
  }
  ensure(!q,'Unclosed CSV quote');if(row.length||field){row.push(field);rows.push(row);}
  ensure(rows.length>0,'Empty CSV');
  const header=rows.shift();ensure(new Set(header).size===header.length,'Duplicate CSV headers');
  return {columns:header,rows:rows.map(r=>r.length===header.length ? Object.fromEntries(header.map((h,i)=>[h,r[i]])) : {malformed_row:r})};
};
ensure(Array.isArray(j.input.sources)&&j.input.sources.length<=20,'Invalid sources');
const names=new Set();j.work.sources=[];j.work.ingest_errors=[];
for(const s of j.input.sources){
  ensure(safeKey(s.id)&&!names.has(s.id),'Duplicate/invalid source ID');names.add(s.id);
  try{
    const data=s.format==='csv'?parseCsv(s.data):s.format==='json'&&Array.isArray(s.data)?{rows:s.data,columns:s.columns}:null;
    ensure(data&&Array.isArray(data.columns)&&data.rows.length<=10000,'Invalid source payload');
    ensure(new Set(data.columns).size===data.columns.length,'Duplicate columns');
    j.work.sources.push({...s,...data,expected});
  }catch(e){j.work.ingest_errors.push({source:s.id,reason:e.message});}
}
for(const id of j.input.required_sources||[]){ensure(safeKey(id),"Invalid required source");if(!names.has(id))j.work.ingest_errors.push({source:id,reason:"REQUIRED_SOURCE_MISSING"});}
return result();
