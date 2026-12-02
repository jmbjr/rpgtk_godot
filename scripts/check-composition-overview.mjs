import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {readPlan} from '../planning/load-plan.mjs';
import {buildCapabilityGraph,validateGraph} from '../planning/capability-graph.mjs';
import {readWorkspace} from '../planning/workspace.mjs';
import {validateCompositionStatus,compositionOverview,layoutComposition,COMPOSITION_COLORS,productCapabilities,withCompositionStatusGraph} from '../planning/composition-overview.mjs';
const root=resolve(process.argv.find((a,i)=>i>1&&!a.startsWith('--'))||'.'),refresh=process.argv.includes('--refresh'),hash=b=>createHash('sha256').update(b).digest('hex');
const fetcher=async u=>{try{const t=await readFile(resolve(root,'.'+u.pathname),'utf8');return {ok:true,status:200,text:async()=>t};}catch{return {ok:false,status:404};}};
const indexPath=resolve(root,'docs/planning/index.json'),registry=JSON.parse(await readFile(indexPath,'utf8'));
if(refresh){for(const entry of registry.projects.filter(p=>p.compositionStatus)){
 const path=resolve(dirname(indexPath),entry.compositionStatus.path),record=JSON.parse(await readFile(path,'utf8')),plan=await readPlan(new URL(entry.path,'https://composition.test/docs/planning/index.json').href,fetcher),graphPath=resolve(dirname(indexPath),entry.graph.path),spec=JSON.parse(await readFile(graphPath,'utf8'));
 record.sourceFingerprints={...plan.fingerprints,model:hash(await readFile(resolve(dirname(graphPath),spec.model.path)))};
 const bytes=JSON.stringify(record,null,2)+'\n';await writeFile(path,bytes);entry.compositionStatus.sha256=hash(bytes);
}await writeFile(indexPath,JSON.stringify(registry,null,2)+'\n');}
const w=await readWorkspace('https://composition.test/docs/planning/index.json',fetcher),before=JSON.stringify(w);
for(const p of w.projects){
 assert.ok(p.compositionStatus.sourceCurrent);const linked=withCompositionStatusGraph(buildCapabilityGraph(p.plan,p.model),p);validateGraph(linked);assert.deepEqual(linked.nodes.find(n=>n.id==='record:composition-status').data,p.compositionStatus.record);
 for(const role of ['director','worker','squirrel'])for(const allRoles of [false,true]){
  const view=compositionOverview(p,role,p.plan.scenarios.scenarios[0],{allRoles}),ids=new Set(view.nodes.map(n=>n.id));
  assert.ok(ids.has(view.rootId));assert.equal(view.nodes.filter(n=>n.product).length,1);
  assert.ok(view.edges.every(e=>ids.has(e.from)&&ids.has(e.to)&&e.color===view.nodes.find(n=>n.id===e.from).color));
  assert.equal(Object.values(view.counts).reduce((a,b)=>a+b,0),view.nodes.length);
  assert.ok(view.nodes.every(n=>!['accepted','claimed'].includes(n.state)),'Empty source does not invent completed/accepted work');
  if(allRoles)assert.equal(ids.size,productCapabilities(p).length);
  for(const compact of [false,true]){const layout=layoutComposition(view,{compact});for(const n of layout.nodes){assert.ok(n.x-n.w/2>=0&&n.x+n.w/2<=layout.width);assert.ok(n.y-n.h/2>=0&&n.y+n.h/2<=layout.height);}
  for(let i=0;i<layout.nodes.length;i++)for(let j=i+1;j<layout.nodes.length;j++){const a=layout.nodes[i],b=layout.nodes[j];assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2,'Composition nodes cannot overlap');}}
 }
}
assert.equal(JSON.stringify(w),before,'Completion projection cannot modify claims, assessments or work');
const studio=w.projects[0],s=studio.plan.scenarios.scenarios[0],view=compositionOverview(studio,'director',s);
assert.equal(view.nodes.length,15);assert.equal(view.nodes.find(n=>n.id==='person:creative-direction').state,'orphan');assert.equal(view.nodes.find(n=>n.product).state,'blocked');
assert.ok(view.edges.filter(e=>e.from==='arch:capability:reopen-trace').length>=4,'Shared prerequisite connections cannot collapse into a tree');
// Small synthetic model exercises all colors, exact acceptance and AND/OR/unknown semantics.
const fixture=structuredClone(studio),id=x=>'test:'+x;
fixture.plan.capabilities.records=['product','parent','a','b','island','unknown'].map(x=>({id:id(x),label:x}));
fixture.model.compositions=[{id:'design:product',label:'Product',provides:id('product'),parts:[{id:'p',capability:id('parent')}]},{id:'design:parent',label:'Parent',provides:id('parent'),parts:[{id:'a',capability:id('a')},{id:'b',capability:id('b')}]},{id:'design:unknown',label:'Unknown',provides:id('unknown'),parts:[{id:'conditional',capability:id('a'),when:null}]}];fixture.model.nodes=[];delete fixture.inventory;
fixture.compositionStatus={sourceCurrent:true,record:{productCapabilityId:id('product'),claims:[],decisions:[]}};
const record=fixture.compositionStatus.record,result=x=>({id:'result:'+x,revision:1,contentHash:'a'.repeat(64)});
function claim(x){const c={id:'claim:'+x,capabilityId:id(x),result:result(x),by:'Synthetic contributor',evidence:['Synthetic regression fixture']};record.claims.push(c);return c;}
function accept(x,revision=1,decision='accepted',target=fixture.plan.project.target){const c=record.claims.find(c=>c.capabilityId===id(x));record.decisions.push({id:'review:'+x+':'+revision,claimId:c.id,result:structuredClone(c.result),revision,decision,target,by:'Synthetic reviewer',evidence:['Synthetic exact-result review']});}
const get=x=>compositionOverview(fixture,'director',s).nodes.find(n=>n.id===id(x));
assert.equal(get('a').state,'workable');assert.equal(get('parent').state,'blocked');assert.equal(get('island').state,'orphan');
claim('a');assert.equal(get('a').state,'claimed');accept('a');assert.equal(get('a').state,'accepted');
claim('b');assert.equal(get('parent').state,'blocked','Blue is not accepted upstream completion');accept('b');assert.equal(get('parent').state,'workable');
claim('parent');assert.equal(get('parent').state,'claimed');accept('parent');assert.equal(get('parent').state,'accepted');
claim('product');accept('product');assert.equal(get('product').state,'accepted');
accept('a',2,'changes-requested');assert.equal(get('a').state,'claimed');assert.equal(get('parent').state,'claimed','Downstream acceptance cannot hide unaccepted prerequisites');
accept('a',3);accept('a',4,'changes-requested','other-target');assert.equal(get('a').state,'accepted','Other targets do not overwrite this acceptance');
record.claims.find(c=>c.capabilityId===id('a')).result.revision=2;assert.equal(get('a').state,'claimed','Stale revision acceptance cannot transfer');
fixture.compositionStatus.sourceCurrent=false;assert.ok(compositionOverview(fixture,'director',s).nodes.every(n=>!['accepted','claimed'].includes(n.state)));fixture.compositionStatus.sourceCurrent=true;
// Alternate complete compositions are OR choices; requirements within one remain AND.
fixture.model.compositions.push({id:'design:alternative',label:'Alternative',provides:id('parent'),parts:[{id:'only',capability:id('b')}]});assert.equal(get('parent').accepted,true);
fixture.model.compositions[0].parts.push({id:'unknown',capability:id('unknown')});fixture.model.compositions.find(c=>c.id==='design:unknown').parts[0].capability=id('b');assert.equal(get('unknown').state,'blocked');assert.ok(get('unknown').blocking.some(b=>b.reason==='Prerequisite condition is unknown'),'Explicit null stays unknown even when its prerequisite is accepted');assert.equal(get('product').accepted,false);
const legal=structuredClone(studio.compositionStatus.record);assert.doesNotThrow(()=>validateCompositionStatus(legal,studio));
for(const mutate of [r=>r.productCapabilityId='absent',r=>r.claims.push({id:'bad'}),r=>r.decisions.push({id:'bad'})]){const r=structuredClone(legal);mutate(r);assert.throws(()=>validateCompositionStatus(r,studio));}
assert.deepEqual(COMPOSITION_COLORS,{blocked:'#ed9d32',workable:'#ffffff',accepted:'#54ae72',claimed:'#69aee8',orphan:'#e56363'});
console.log('PASS: full product/role composition, directed shared prerequisites, orphan reachability, exact completion/acceptance colors, inherited arrow colors, AND/OR/conditional semantics, stale/rejected/target-scoped reviews, source drift, nonoverlapping layout and read-only isolation.');
