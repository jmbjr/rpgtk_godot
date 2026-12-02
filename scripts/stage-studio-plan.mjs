import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve,relative,dirname,join} from 'node:path';
import {readWorkspace} from '../planning/workspace.mjs';
const root=resolve('.'),site=resolve(process.argv[2]||'site');
const sourcePath=(base,path)=>{
  const absolute=resolve(base,path),rel=relative(root,absolute);
  if(rel==='..'||rel.startsWith('../')||rel.startsWith('..\\')||/^\w+:/.test(path))throw Error('Planning source escapes repository.');
  return absolute;
};
const fetcher=async url=>{
  const path=sourcePath(root,'.'+decodeURIComponent(url.pathname));
  try{const text=await readFile(path,'utf8');return{ok:true,status:200,text:async()=>text};}
  catch(error){if(error.code!=='ENOENT')throw error;return{ok:false,status:404};}
};
const workspace=await readWorkspace('https://planning.invalid/docs/planning/index.json',fetcher);
const registry=structuredClone(workspace.registry);
const outputPath=path=>join(site,'docs/planning/records',relative(root,path));
async function copy(path){const out=outputPath(path);await mkdir(dirname(out),{recursive:true});await copyFile(path,out);}
const indexBase=resolve('docs/planning');
const catalogPath=sourcePath(indexBase,registry.capabilityCatalog.path);
await copy(catalogPath);
for(const source of workspace.catalog.sources)await copy(sourcePath(dirname(catalogPath),source.path));
registry.capabilityCatalog.path='./records/'+relative(root,catalogPath).replaceAll('\\','/');
for(const entry of registry.projects){
  if(entry.capabilityEdits){const path=sourcePath(indexBase,entry.capabilityEdits.path);await copy(path);entry.capabilityEdits.path='./records/'+relative(root,path).replaceAll('\\','/');}
  if(entry.compositionStatus){const path=sourcePath(indexBase,entry.compositionStatus.path);await copy(path);entry.compositionStatus.path='./records/'+relative(root,path).replaceAll('\\','/');}
  if(entry.capabilityInventory){const path=sourcePath(indexBase,entry.capabilityInventory.path);await copy(path);entry.capabilityInventory.path='./records/'+relative(root,path).replaceAll('\\','/');}
  const manifestPath=sourcePath(indexBase,entry.path),graphPath=sourcePath(indexBase,entry.graph.path);
  const manifest=JSON.parse(await readFile(manifestPath,'utf8')),graph=JSON.parse(await readFile(graphPath,'utf8'));
  for(const [key,ref] of Object.entries(manifest.records)){
    const path=sourcePath(dirname(manifestPath),ref.path);await copy(path);
    if(key==='intake'){
      const record=JSON.parse(await readFile(path,'utf8'));
      if(record.narrativePath)await copy(sourcePath(dirname(path),record.narrativePath));
    }
  }
  await copy(manifestPath);await copy(graphPath);await copy(sourcePath(dirname(graphPath),graph.model.path));
  entry.path='./records/'+relative(root,manifestPath).replaceAll('\\','/');
  entry.graph.path='./records/'+relative(root,graphPath).replaceAll('\\','/');
}
await mkdir(join(site,'docs/planning'),{recursive:true});
await writeFile(join(site,'docs/planning/index.json'),JSON.stringify(registry,null,2)+'\n');
await mkdir(join(site,'planning'),{recursive:true});
for(const name of ['index.html','workspace.css','workspace-view.mjs','focus-view.mjs','capability-inventory.mjs','capability-authoring.mjs','capability-editor.mjs','composition-overview.mjs','composition-canvas.mjs','director.html','director.css','director.mjs','load-plan.mjs','planner.mjs','feasibility.mjs','workspace.mjs','capability-graph.mjs'])await copyFile(join(root,'planning',name),join(site,'planning',name));
console.log('Staged validated workspace, project models, shared contracts and generic runtime; source bytes/topology preserved.');
