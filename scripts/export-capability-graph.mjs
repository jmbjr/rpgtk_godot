import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {readPlan} from '../planning/load-plan.mjs';
import {buildCapabilityGraph,projectLens} from '../planning/capability-graph.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=object=>JSON.stringify(object,null,2)+'\n';
export async function loadGraphInputs(root,manifestPath) {
  root=resolve(root);manifestPath=resolve(root,manifestPath);
  function inside(path) {const r=relative(root,path);if(r==='..'||r.startsWith('../')||r.startsWith('..\\')) throw Error('Graph source escapes root.');return path;}
  const spec=JSON.parse(await readFile(inside(manifestPath),'utf8'));
  if(spec.format!=='rpgtk-capability-graph-inputs'||spec.version!==1)throw Error('Unsupported graph input manifest.');
  const readPinned=async reference=> {
    if(typeof reference?.path!=='string'||/^\w+:/.test(reference.path))throw Error('Graph sources must be local relative paths.');
    const path=inside(resolve(dirname(manifestPath),reference.path)),bytes=await readFile(path);
    if(digest(bytes)!==reference.sha256)throw Error(`Graph source fingerprint mismatch: ${reference.path}`);
    return {data:JSON.parse(bytes),path,sha256:digest(bytes)};
  };
  const planning=await readPinned(spec.planningManifest),model=await readPinned(spec.model);
  if(model.data.id!==spec.model.id||model.data.revision!==spec.model.revision)throw Error('Graph model identity/revision mismatch.');
  const base='https://planning.invalid/';
  const fetcher=async url=> {
    if(url.origin!==new URL(base).origin)throw Error('Unexpected graph source origin.');
    const path=inside(resolve(root,'.'+decodeURIComponent(url.pathname)));
    try {const value=await readFile(path,'utf8');return {ok:true,status:200,text:async()=>value};}
    catch(error) {if(error.code!=='ENOENT')throw error;return {ok:false,status:404};}
  };
  const address=new URL(relative(root,planning.path).split('/').map(encodeURIComponent).join('/'),base);
  const plan=await readPlan(address.href,fetcher);
  return {plan,model:model.data,spec,options:{modelSha256:model.sha256,manifestSha256:planning.sha256}};
}
export async function exportCapabilityGraph(root,manifestPath,outputPath) {
  const {plan,model,options}=await loadGraphInputs(root,manifestPath);
  const graph=buildCapabilityGraph(plan,model,options);
  await mkdir(dirname(resolve(root,outputPath)),{recursive:true});
  await writeFile(resolve(root,outputPath),json(graph));
  return graph;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const [manifest,output,lensId]=process.argv.slice(2);
  if(!manifest||!output)throw Error('Usage: node scripts/export-capability-graph.mjs INPUT-MANIFEST OUTPUT.json [LENS-ID]');
  const {plan,model,options}=await loadGraphInputs('.',manifest);
  const graph=buildCapabilityGraph(plan,model,options),result=lensId?projectLens(graph,lensId):graph;
  await mkdir(dirname(resolve(output)),{recursive:true});await writeFile(output,json(result));
  console.log(`Wrote ${result.nodes.length} nodes and ${result.edges.length} edges${lensId?' for '+lensId:''}.`);
}
