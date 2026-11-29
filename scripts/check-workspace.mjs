import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {readWorkspace,resolveCapabilityNeeds} from '../planning/workspace.mjs';
import {snapshot} from '../planning/planner.mjs';

const root=resolve(process.argv[2]||'.');
const base='https://workspace.test/docs/planning/index.json';
const fetcher=async url=>{
  const path=resolve(root,'.'+decodeURIComponent(url.pathname));
  if(relative(root,path).startsWith('..'))throw Error('Outside root.');
  try{const text=await readFile(path,'utf8');return {ok:true,status:200,text:async()=>text};}
  catch(error){if(error.code!=='ENOENT')throw error;return {ok:false,status:404};}
};
const w=await readWorkspace(base,fetcher),before=JSON.stringify(w);
assert.equal(w.registry.defaultProjectId,'rpg-studio');
assert.deepEqual(w.activeProjectIds,['rpg-studio']);
assert.equal(w.projects.length,2);
const studio=w.projects.find(p=>p.entry.id==='rpg-studio'),reference=w.projects.find(p=>p.entry.id==='bstw-owner-demo');
assert.equal(reference.entry.state,'on-hold');
assert.equal(studio.plan.studio.people.length,1);
assert.equal(studio.plan.studio.people[0].id,'owner');
assert.equal(studio.plan.studio.scale.maximumPeople,1);
assert.equal(studio.plan.scenarios.scenarios.length,1);
assert.equal(studio.plan.scenarios.scenarios[0].addPeople.length,0);
assert.equal(studio.plan.project.projectRequirements.length,20);
assert.equal(studio.model.compositions.length,6);
assert.equal(reference.plan.project.assetRequirements.length,22);
assert.equal(reference.model.compositions.length,13);
assert.deepEqual(reference.plan.project.milestones[0].assetIds,['A01','A02','A03','A04','A05','A06']);
assert.notEqual(studio.plan.scenarios,reference.plan.scenarios);
assert.deepEqual(resolveCapabilityNeeds(w),w.matches);
assert.equal(JSON.stringify(w),before,'Resolver cannot mutate projects/sources');
const detached=resolveCapabilityNeeds(w);detached[0].capabilityRef.revision=100;detached[0].candidates[0].qualifiers.planningFormat='changed';
assert.equal(JSON.stringify(w),before,'Derived matches must not expose mutable source references');
const reused=w.matches.find(m=>m.projectId===reference.entry.id);
assert.equal(reused.state,'candidate-found');
assert.ok(reused.candidates.some(c=>c.projectId===studio.entry.id&&c.compositionId==='arch:composition:foundation'&&c.compatibility==='matches-contract'));
assert.ok(reused.candidates.every(c=>c.evidenceState==='candidate-design'));

const renamed=structuredClone(w);
for(const p of renamed.projects)p.entry.title='Arbitrary display title';
assert.deepEqual(resolveCapabilityNeeds(renamed),w.matches,'Titles do not resolve contracts');
const clone=structuredClone(w);clone.projects[0].entry.id='another-owner';
assert.ok(resolveCapabilityNeeds(clone).find(m=>m.projectId===reference.entry.id).candidates.some(c=>c.projectId==='another-owner'));
const revision=structuredClone(w);revision.projects[1].entry.capabilityNeeds[0].capabilityRef.revision=2;
assert.equal(resolveCapabilityNeeds(revision).find(m=>m.projectId===reference.entry.id).state,'no-compatible-recorded-candidate');
const qualifier=structuredClone(w);qualifier.projects[1].entry.capabilityNeeds[0].requiredQualifiers.planningFormat='different-contract';
assert.equal(resolveCapabilityNeeds(qualifier).find(m=>m.projectId===reference.entry.id).candidates[0].compatibility,'incompatible');
const unknown=structuredClone(w);delete unknown.projects[0].model.compositions.find(c=>c.id==='arch:composition:foundation').qualifiers.planningFormat;
assert.equal(resolveCapabilityNeeds(unknown).find(m=>m.projectId===reference.entry.id).candidates[0].compatibility,'unverified');
const missing=structuredClone(w);missing.projects[0].model.compositions=[];
assert.equal(resolveCapabilityNeeds(missing).find(m=>m.projectId===reference.entry.id).state,'unresolved');
const bad=structuredClone(w);bad.projects[0].entry.capabilityNeeds[0].capabilityRef.id='absent:capability';
assert.throws(()=>resolveCapabilityNeeds(bad),/Unknown capability contract/);
const mismatched=structuredClone(w);mismatched.projects[0].model.compositions[0].contractRef.id='arch:capability:recover-model';
assert.throws(()=>resolveCapabilityNeeds(mismatched),/identity mismatch/);

const registry=JSON.parse(await (await fetcher(new URL(base))).text());
async function withRegistry(change){const d=structuredClone(registry);change(d);return readWorkspace(base,async url=>url.href===base?{ok:true,status:200,text:async()=>JSON.stringify(d)}:fetcher(url));}
await assert.rejects(()=>withRegistry(r=>r.defaultProjectId='absent'),/Unknown default/);
await assert.rejects(()=>withRegistry(r=>r.projects.push(structuredClone(r.projects[0]))),/Duplicate/);
await assert.rejects(()=>withRegistry(r=>r.projects[0].state='maybe'),/lifecycle/);
await assert.rejects(()=>withRegistry(r=>r.projects[0].graph.sha256='0'.repeat(64)),/fingerprint/);
await assert.rejects(()=>withRegistry(r=>r.projects[0].graph.path='https://elsewhere.invalid/model.json'),/origin/);
await assert.rejects(()=>withRegistry(r=>r.capabilityCatalog.sha256='0'.repeat(64)),/fingerprint/);
await assert.rejects(()=>readWorkspace(base,async url=>{
 const r=await fetcher(url);if(url.pathname.endsWith('STUDIO_ARCHITECTURE_REQUIREMENTS.md'))return {...r,text:async()=>(await r.text())+' '};return r;
}),/fingerprint/);

// Review counting follows the declared target; legacy projects still default to tk3.
const target=structuredClone(studio.plan),need=target.project.assetRequirements[0],hash='a'.repeat(64);
target.project.variants=[{id:'synthetic',revision:1,requirement:{id:need.id,revision:need.revision},contentHash:hash}];
target.project.reviews=[{variantRef:{id:'synthetic',revision:1,contentHash:hash},requirement:{id:need.id,revision:need.revision},decision:'accepted',scope:'whole-requirement',target:'studio-browser'}];
assert.equal(snapshot(target.project,target.studio,target.scenarios.scenarios[0],target.capabilities).assets[0].acceptedRevisionCount,1);
target.project.reviews[0].target='tk3';
assert.equal(snapshot(target.project,target.studio,target.scenarios.scenarios[0],target.capabilities).assets[0].acceptedRevisionCount,0);
console.log('PASS: default/held projects, single actual owner, architecture import, exact shared contracts, implicit reuse, incompatible/unknown/unresolved cases, lifecycle/context isolation, source hashes, target-scoped reviews and source/staged portability.');
