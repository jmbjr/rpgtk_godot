import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {readPlan} from '../planning/load-plan.mjs';
import {readWorkspace} from '../planning/workspace.mjs';
import {buildCapabilityGraph,validateGraph} from '../planning/capability-graph.mjs';
import {inventoryRows,inventorySummary,capabilityAssessment,validateInventory,withInventoryGraph} from '../planning/capability-inventory.mjs';
const refresh=process.argv.includes('--refresh'),root=resolve(process.argv.find((s,i)=>i>1&&!s.startsWith('--'))||'.');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fetcher=async url=>{try{const text=await readFile(resolve(root,'.'+url.pathname),'utf8');return {ok:true,status:200,text:async()=>text};}catch{return {ok:false,status:404};}};
const registryPath=resolve(root,'docs/planning/index.json'),registry=JSON.parse(await readFile(registryPath,'utf8'));
if(refresh){
 for(const entry of registry.projects.filter(p=>p.capabilityInventory)){
  const file=resolve(dirname(registryPath),entry.capabilityInventory.path),record=JSON.parse(await readFile(file,'utf8'));
  const manifest=resolve(dirname(registryPath),entry.path),address='https://inventory.test/'+manifest.slice(root.length+1),plan=await readPlan(address,fetcher);
  const graphPath=resolve(dirname(registryPath),entry.graph.path),spec=JSON.parse(await readFile(graphPath,'utf8'));
  record.sourceFingerprints={...plan.fingerprints,model:hash(await readFile(resolve(dirname(graphPath),spec.model.path)))};
  for(const e of record.evidence)e.sha256=hash(await readFile(resolve(root,e.path)));
  const bytes=JSON.stringify(record,null,2)+'\n';await writeFile(file,bytes);entry.capabilityInventory.sha256=hash(bytes);
 }
 await writeFile(registryPath,JSON.stringify(registry,null,2)+'\n');
}
const workspace=await readWorkspace('https://inventory.test/docs/planning/index.json',fetcher),before=JSON.stringify(workspace);
for(const p of workspace.projects){
 const rows=inventoryRows(p,'director',{allRoles:true});assert.equal(rows.length,p.plan.capabilities.records.length+p.model.nodes.filter(n=>n.kind==='capability'&&!p.plan.capabilities.records.some(c=>c.id===n.id)).length);
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 for(const role of ['director','worker','squirrel']){
  const relevant=inventoryRows(p,role);assert.ok(relevant.length>0);assert.ok(relevant.every(r=>r.assessment.roles.includes(role)));
  assert.deepEqual(inventoryRows(p,role,{allRoles:true}).map(r=>r.id),rows.map(r=>r.id));
  const totals=inventorySummary(relevant);assert.equal(Object.values(totals).reduce((a,b)=>a+b,0),relevant.length);
  for(const status of Object.keys(totals))assert.equal(inventoryRows(p,role,{status}).length,totals[status]);
 }
 for(const r of rows){assert.equal(inventoryRows(p,'director',{allRoles:true,query:r.id}).filter(n=>n.id===r.id).length,1);assert.ok(r.assessment.steps.length);}
 const graph=buildCapabilityGraph(p.plan,p.model),enriched=withInventoryGraph(graph,p);validateGraph(enriched);
 if(p.inventory){
  assert.ok(p.inventory.sourceCurrent,'Assessment must pin the current project sources');
  for(const e of p.inventory.record.evidence)assert.equal(hash(await readFile(resolve(e.path))),e.sha256,'Stale implementation evidence: '+e.path);
  assert.equal(enriched.nodes.filter(n=>n.kind==='implementation-assessment').length,rows.length);
  assert.ok(enriched.edges.some(e=>e.kind==='assesses-implementation'));
  assert.deepEqual(enriched.nodes.find(n=>n.id==='record:inventory').data,p.inventory.record,'The source inventory remains lossless in the graph');
  const stale=structuredClone(p);stale.inventory.sourceCurrent=false;
  assert.ok(withInventoryGraph(graph,stale).nodes.filter(n=>n.kind==='implementation-assessment').every(n=>n.data.status==='unassessed'&&!n.data.actions.length));
  assert.ok(inventoryRows(stale,'worker',{allRoles:true}).every(r=>r.assessment.status==='unassessed'&&!r.assessment.actions.length),'Stale evidence must not advertise support');
  function invalid(change){const rec=structuredClone(p.inventory.record);change(rec);assert.throws(()=>validateInventory(rec,p));}
  invalid(r=>r.records.pop());invalid(r=>r.records.push(structuredClone(r.records[0])));
  invalid(r=>r.records[0].capabilityId='unknown:capability');invalid(r=>r.records[0].roles=['administrator']);
  invalid(r=>r.records[0].actions=[{kind:'url',label:'Unsafe',href:'javascript:alert(1)'}]);
  invalid(r=>r.records.find(x=>x.status==='planned').actions=[{kind:'inventory',label:'Claim support'}]);
  invalid(r=>r.records.find(x=>x.status==='available').actions=[]);
  invalid(r=>r.records[0].evidenceIds=['absent']);invalid(r=>r.evidence[0].path='../outside');
 }else assert.ok(rows.every(r=>r.assessment.status==='unassessed'&&!r.assessment.actions.length),'Unassessed projects cannot inherit another project support');
}
const studio=workspace.projects.find(p=>p.entry.id==='rpg-studio');
assert.equal(inventoryRows(studio,'director',{allRoles:true}).length,24);
assert.equal(inventoryRows(studio,'director')[0].id,'arch:capability:coordinate','Project composition outcomes precede contributor/infrastructure support');
for(const id of ['submit-variant','select-build'])assert.equal(capabilityAssessment(studio,'arch:capability:'+id).status,'planned');
for(const id of ['capture-definitions','curate-model','review-revision']){assert.equal(capabilityAssessment(studio,'arch:capability:'+id).status,'partial');assert.ok(capabilityAssessment(studio,'arch:capability:'+id).actions.some(a=>a.kind==='editor'));}
assert.equal(capabilityAssessment(studio,'person:software-development').status,'unassessed','Human skill is not inferred');
const unknown=structuredClone(studio);delete unknown.inventory;assert.equal(capabilityAssessment(unknown,'arch:capability:select-neighborhood').status,'unassessed');
assert.equal(JSON.stringify(workspace),before,'Inventory must not change domain facts or mark work complete');
console.log('PASS: complete inventory, role relevance, unbounded discovery/search, status counts, source/evidence pins, safe working actions, explicit gaps, source drift fallback, graph assessment lineage and project isolation.');
