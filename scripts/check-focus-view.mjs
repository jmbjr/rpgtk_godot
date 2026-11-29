import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readWorkspace} from '../planning/workspace.mjs';
import {buildCapabilityGraph} from '../planning/capability-graph.mjs';
import {derivePlan} from '../planning/feasibility.mjs';
import {projectFocus,rootFocus,layoutFocus,saveView,restoreView,validateView} from '../planning/focus-view.mjs';
const root=resolve(process.argv[2]||'.');
const workspace=await readWorkspace('https://planning.test/docs/planning/index.json',async url=>{
 try{const text=await readFile(resolve(root,'.'+url.pathname),'utf8');return {ok:true,status:200,text:async()=>text};}catch{return {ok:false,status:404};}
});
for(const project of workspace.projects){
 const graph=buildCapabilityGraph(project.plan,project.model,{modelSha256:project.modelSha256}),evaluation=derivePlan(project.plan,project.plan.scenarios.scenarios[0]);
 const state={role:'director',scale:'outcomes',scope:'project',focusId:rootFocus(project),selectedId:rootFocus(project),scenarioId:'S0'};
 const before=JSON.stringify({project,graph}),ids=new Set(graph.nodes.map(n=>n.id)),edgeIds=new Set(graph.edges.map(e=>e.id));
 const views=[];
 for(const role of ['director','worker','squirrel'])for(const scale of ['outcomes','wiring'])for(const scope of ['project','need','shared'])for(const maxNodes of [5,7,10]){
   const view=projectFocus(workspace,project,graph,evaluation,{...state,role,scale,scope},{maxNodes});views.push(view);
   assert.equal(view.focusId,state.focusId);assert.ok(view.nodes.length<=maxNodes);
   assert.equal(view.disclosure.visibleNodes,view.nodes.length);
   const visible=new Set(view.nodes.map(n=>n.id));
   assert.ok(view.edges.every(e=>visible.has(e.from)&&visible.has(e.to)));
   for(const e of view.edges)if(e.kind==='witnessed-summary')assert.ok(e.witnessEdgeIds.every(id=>edgeIds.has(id)));
   const group=view.nodes.find(n=>n.kind==='group');if(group){assert.equal(group.members.length,view.disclosure.additionalNeighbors);assert.ok(group.members.every(n=>!visible.has(n.id)));}
 }
 assert.notDeepEqual(views[0].nodes.map(n=>n.id),views[18].nodes.map(n=>n.id),'Role changes meaning while retaining focus');
 const record=saveView(project,state);assert.deepEqual(restoreView(project,graph,record),state);
 const reordered=structuredClone(record);reordered.sourceFingerprints=Object.fromEntries(Object.entries(reordered.sourceFingerprints).reverse());assert.deepEqual(restoreView(project,graph,reordered),state);
 const stale=structuredClone(record);stale.sourceFingerprints.project='0'.repeat(64);assert.throws(()=>restoreView(project,graph,stale),/sources have changed/);
 const bad=structuredClone(record);bad.projectId='another-project';assert.throws(()=>restoreView(project,graph,bad),/different project/);
 assert.throws(()=>validateView(project,graph,{...state,focusId:'absent'}),/no saved subject/);
 assert.throws(()=>validateView(project,graph,{...state,role:'invented'}),/Unknown/);
 assert.throws(()=>projectFocus(workspace,project,graph,evaluation,state,{maxNodes:500}),/bound/);
 assert.equal(JSON.stringify({project,graph}),before,'Views do not mutate definitions or acceptance');
}
const studio=workspace.projects.find(p=>p.entry.id==='rpg-studio'),graph=buildCapabilityGraph(studio.plan,studio.model),evaluation=derivePlan(studio.plan,studio.plan.scenarios.scenarios[0]);
const state={role:'director',scale:'outcomes',scope:'project',focusId:rootFocus(studio),selectedId:rootFocus(studio),scenarioId:'S0'};
const overview=projectFocus(workspace,studio,graph,evaluation,state);
assert.equal(overview.nodes.length,6);assert.ok(overview.nodes.every(n=>n.kind==='capability'));
const work=projectFocus(workspace,studio,graph,evaluation,{...state,role:'worker'});
assert.equal(work.nodes.filter(n=>n.kind==='work').length,6);
assert.ok(work.edges.every(e=>e.witnessNodeIds.length>1&&e.witnessEdgeIds.length>0));
const wiring=projectFocus(workspace,studio,graph,evaluation,{...state,role:'squirrel',scale:'wiring'},{maxNodes:20});
assert.ok(wiring.nodes.some(n=>n.kind==='connection-contract'));
for(const [width,height,max] of [[1125,758,10],[900,578,7],[744,578,5],[625,340,5],[390,500,5],[390,280,5]]){
 const view=projectFocus(workspace,studio,graph,evaluation,{...state,role:'worker'},{maxNodes:max}),layout=layoutFocus(view.nodes,width,height);
 for(const n of layout){assert.ok(n.x-n.w/2>=0&&n.x+n.w/2<=width);assert.ok(n.y-n.h/2>=0&&n.y+n.h/2<=Math.max(height,300));}
 for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){
  const a=layout[i],b=layout[j];assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2,`Graph cards overlap at ${width}×${height}`);
 }
}
const reference=workspace.projects.find(p=>p.entry.id==='bstw-owner-demo'),rg=buildCapabilityGraph(reference.plan,reference.model),re=derivePlan(reference.plan,reference.plan.scenarios.scenarios[0]);
const altState={...state,focusId:'bstw:capability:supply-tile',selectedId:'bstw:capability:supply-tile'};
const alternatives=projectFocus(workspace,reference,rg,re,altState);assert.equal(alternatives.nodes.filter(n=>n.kind==='composition').length,3);assert.ok(alternatives.edges.every(e=>e.label==='Alternative design'));
console.log('PASS: semantic role/scale/scope projections, witnessed aggregation, alternative designs, explicit bounds/group membership, read-only source isolation, exact saved views and non-overlapping compact layouts.');
