import {catalog} from './catalog.mjs';
import {execute} from './engine.mjs';
const folder=process.argv[2];
for(const [key,p] of Object.entries(catalog)){
 if(folder&&folder!==key&&folder!==p.slug)continue;
 const r=execute(key);console.log(JSON.stringify({project:key,branch:r.branch,report:r.report,actions:r.actions},null,2));
}
