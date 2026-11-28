import assert from 'node:assert/strict';
import {readFile,mkdtemp,cp,writeFile,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {loadGraphInputs} from './export-capability-graph.mjs';
import {buildCapabilityGraph,projectLens,validateGraph} from '../planning/capability-graph.mjs';

const manifest='projects/bstw-demo/graph.manifest.json';
const {plan,model,options}=await loadGraphInputs('.',manifest);
const original=JSON.stringify({plan,model}),graph=buildCapabilityGraph(plan,model,options);
const byId=new Map(graph.nodes.map(n=>[n.id,n]));
assert.equal(JSON.stringify({plan,model}),original,'Projection must not mutate authority records');
assert.deepEqual(buildCapabilityGraph(plan,model,options),graph,'Same inputs reproduce the graph');
assert.equal(graph.nodes.filter(n=>n.kind==='asset-need').length,22);
assert.equal(graph.nodes.filter(n=>n.kind==='composition').length,13);
assert.equal(graph.nodes.filter(n=>n.kind==='lens').length,9);
assert.equal(graph.nodes.filter(n=>n.kind==='variant-revision'||n.kind==='review'||n.kind==='build-selection').length,0);
assert.notEqual(byId.get('authoring:C01'),byId.get('player:C01'));
for(const key of ['project','studio','scenarios','capabilities','intake','feasibility'])assert.deepEqual(byId.get(`record:${key}`).data,plan[key],`Lossless ${key} source record`);
assert.deepEqual(byId.get('record:model').data,model);
for(const id of ['A01','A02','A03','A04','A05','A06'])assert.ok(byId.has(id));
const launch=byId.get('bstw:composition:launch').data;
assert.ok(!launch.parts.some(p=>p.assetIds?.includes('BSTW-PRG-END')),'Launch is independent of ending production');
const supply=graph.edges.filter(e=>e.kind==='provides'&&e.to==='bstw:capability:supply-tile');
assert.equal(supply.length,3,'New drawing, import and authorized existing art are OR alternatives');
const tileset=byId.get('bstw:composition:tileset').data;
assert.deepEqual(tileset.parts.find(p=>p.id==='transparency').when,{equals:{assumption:'bstw.graph.transparencyRequired',value:true}});
assert.equal(byId.get('bstw.graph.transparencyRequired').data.baseline,null);
assert.ok(!graph.edges.some(e=>e.from==='bstw:composition:tileset'&&e.to==='A01'&&e.kind==='requires-asset'),'An output must not become its own required input');
for(const suffix of ['resident-brief','quest-brief','access-brief']) {
  assert.ok(byId.has(`bstw:gap:${suffix}`));
  assert.ok(graph.edges.some(e=>e.from===`bstw:work:${suffix}`&&e.to===`input:${suffix}`&&e.kind==='may-produce'));
  assert.ok(!plan.project.workItems.some(w=>w.id===`bstw:work:${suffix}`),'Proposed enabling work must not silently alter executable work inventory');
}
assert.equal(byId.get('BSTW-COMPANION').data.status,'deferred');
assert.ok(!byId.get('bstw:composition:demo').data.parts.some(p=>p.capability==='player:C06'),'Unsettled menu/save systems are not mandatory demo parts');
assert.ok(graph.nodes.some(n=>n.kind==='connection-contract'&&n.data.contract.includes('no automatic quest/countdown linkage')));
for(const scenario of plan.scenarios.scenarios) {
  const wid=`evaluation:${scenario.id}:work:BSTW-W-TILE-CAVE`;
  assert.equal(byId.get(wid).data.scenarioId,scenario.id);
}

const previews=model.lenses.map(l=>projectLens(graph,l.id));
for(const preview of previews) {
  assert.ok(preview.nodes.length<=preview.lens.maxNodes);
  assert.equal(preview.disclosure.omittedNodes+preview.nodes.length,graph.nodes.length);
  assert.equal(preview.disclosure.omittedEdges+preview.edges.length,graph.edges.length);
  const ids=new Set(preview.nodes.map(n=>n.id));
  assert.ok(preview.edges.every(e=>ids.has(e.from)&&ids.has(e.to)));
  assert.ok(preview.boundary.every(b=>ids.has(b.visibleId)&&!ids.has(b.hiddenId)));
  assert.ok(preview.nodes.every(n=>!n.data.scenarioId||n.data.scenarioId===preview.lens.scenarioId),'Scenario evidence must stay isolated');
}
const game=projectLens(graph,'lens:squirrel-game'),tile=projectLens(graph,'lens:squirrel-tile');
assert.equal(game.lens.roleId,tile.lens.roleId);
assert.notEqual(game.lens.scale,tile.lens.scale);
assert.notDeepEqual(game.nodes.map(n=>n.id),tile.nodes.map(n=>n.id),'One role at different scales sees different neighborhoods');
const bounded=projectLens(graph,'lens:squirrel-game',{maxNodes:2,hops:8});
assert.equal(bounded.disclosure.countTruncated,true);assert.ok(bounded.boundary.length>0);
const hypothetical=projectLens(graph,'lens:worker-cave-tile',{scenarioId:'S1'});
assert.ok(hypothetical.nodes.some(n=>n.data.scenarioId==='S1'));
assert.ok(!hypothetical.nodes.some(n=>n.data.scenarioId==='S0'));
assert.throws(()=>projectLens(graph,'lens:squirrel-game',{maxNodes:999}),/bounds/);
assert.throws(()=>projectLens(graph,'lens:squirrel-game',{focusIds:['absent']}),/focus/);
assert.throws(()=>projectLens(graph,'lens:squirrel-game',{scenarioId:'absent'}),/scenario/);

const bad=edit=>{const m=structuredClone(model);edit(m);return ()=>buildCapabilityGraph(plan,m,options);};
assert.throws(bad(m=>m.nodes.push(structuredClone(m.nodes[0]))),/Duplicate/);
assert.throws(bad(m=>m.links.push({fromId:'absent',toId:'A01',kind:'bogus',reason:'test'})),/Dangling/);
assert.throws(bad(m=>m.compositions.find(c=>c.id==='bstw:composition:launch').parts.push({id:'self',capability:'player:C01',composition:'bstw:composition:launch'})),/containment cycle/);
assert.throws(bad(m=>m.compositions[0].parts[0].composition='bstw:composition:world'),/mismatch/);
assert.throws(bad(m=>m.compositions[0].connections[0].fromPart='missing'),/unknown composition parts/);
assert.throws(bad(m=>m.compositions[0].parts[0].when={equals:{assumption:'missing',value:true}}),/Unknown/);
assert.throws(bad(m=>m.compositions[0].parts[0].when={equals:{assumption:'bstw.graph.accessUsesTransfer',value:'yes'}}),/Invalid condition value/);
assert.throws(bad(m=>m.projectRef.revision++),/revision mismatch/);
const cyclic=structuredClone(graph);
cyclic.edges.push({...cyclic.edges[0],id:'test:legitimate-interaction-cycle',from:'bstw:capability:state',to:'bstw:capability:state'});
assert.doesNotThrow(()=>validateGraph(cyclic),'Ordinary graph cycles are legal');
const changed=structuredClone(model);
changed.compositions[0].connections[0].contract+=' Changed for perturbation check.';
const regenerated=buildCapabilityGraph(plan,changed,options);
assert.ok(regenerated.nodes.some(n=>n.kind==='connection-contract'&&n.data.contract.endsWith('Changed for perturbation check.')));

const scratch=await mkdtemp(join(tmpdir(),'rpgtk-graph-'));
try {
  await cp(resolve('projects/bstw-demo'),join(scratch,'projects/bstw-demo'),{recursive:true});
  const path=join(scratch,'projects/bstw-demo/composition.model.json');
  await writeFile(path,(await readFile(path,'utf8'))+' ');
  await assert.rejects(()=>loadGraphInputs(scratch,manifest),/fingerprint mismatch/);
} finally {await rm(scratch,{recursive:true,force:true});}
console.log(`PASS: ${graph.nodes.length} nodes / ${graph.edges.length} edges; lossless pinned records, alternative/conditional compositions, exact identities, no invented fulfillment, scenario isolation, bounded role/scale previews, cycle/reference rejection, source perturbation and digest guards.`);
