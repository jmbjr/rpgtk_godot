// Project ownership is provenance. Reuse is resolved by capability contracts.
import {readPlan} from './load-plan.mjs?v=authoring-1';
import {buildCapabilityGraph} from './capability-graph.mjs?v=authoring-1';
import {projectWithEdits} from './capability-authoring.mjs?v=authoring-1';
import {validateCompositionStatus} from './composition-overview.mjs?v=authoring-1';
import {validateInventory} from './capability-inventory.mjs?v=authoring-1';
const fail=message=>{throw Error(message);};
const array=(x,label)=>Array.isArray(x)?x:fail(`${label} must be an array.`);
const object=(x,label)=>x&&typeof x==='object'&&!Array.isArray(x)?x:fail(`${label} must be an object.`);
const qualified=id=>typeof id==='string'&&/^[a-z][a-z0-9-]*(?::[A-Za-z0-9][A-Za-z0-9._-]*)+$/.test(id);
const unique=(xs,label)=>{const m=new Map();for(const x of array(xs,label)){if(typeof x.id!=='string'||!x.id||m.has(x.id))fail(`Duplicate/invalid ${label}: ${x.id}`);m.set(x.id,x);}return m;};
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export async function readWorkspace(registryURL,fetcher=fetch) {
  const address=new URL(registryURL,globalThis.location?.href);
  const read=async(url,sha)=>{
    if(url.origin!==address.origin||!['http:','https:'].includes(url.protocol)||url.username||url.password)fail('Workspace sources must share the registry origin.');
    const r=await fetcher(url,{cache:'no-store'});if(!r.ok)fail(`Workspace source HTTP ${r.status}: ${url.pathname}`);
    const text=await r.text(),bytes=new TextEncoder().encode(text);if(bytes.length>2_000_000)fail('Workspace source exceeds 2 MB.');
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
    if(sha!==undefined&&(!/^[a-f0-9]{64}$/.test(sha)||hash!==sha))fail(`Workspace source fingerprint mismatch: ${url.pathname}`);
    return {text,sha256:hash,data:()=>JSON.parse(text)};
  };
  const registry=(await read(address)).data();
  if(registry.format!=='rpgtk-project-index'||registry.version!==2)fail('Workspace requires project-index version 2; migrate legacy entries explicitly.');
  const entries=unique(registry.projects,'project');if(!entries.size||!entries.has(registry.defaultProjectId))fail('Unknown default project.');
  const catalogURL=new URL(registry.capabilityCatalog.path,address),catalog=(await read(catalogURL,registry.capabilityCatalog.sha256)).data();
  if(catalog.format!=='rpgtk-capability-contracts'||catalog.version!==1)fail('Unsupported capability contract catalog.');
  const contracts=unique(catalog.contracts,'capability contract');
  for(const c of contracts.values())if(!qualified(c.id)||!Number.isSafeInteger(c.revision)||c.revision<1||!c.outcome||!c.acceptance||!Array.isArray(c.qualifierKeys))fail(`Invalid capability contract: ${c.id}`);
  for(const source of array(catalog.sources,'Catalog sources'))await read(new URL(source.path,catalogURL),source.sha256);
  const projects=[],definitions=new Map();
  for(const entry of entries.values()) {
    if(!['active','on-hold','archived'].includes(entry.state)||!entry.title||!entry.reason)fail(`Invalid project lifecycle: ${entry.id}`);
    const manifestURL=new URL(entry.path,address),plan=await readPlan(manifestURL.href,fetcher);
    if(plan.project.id!==entry.id)fail(`Workspace/project identity mismatch: ${entry.id}`);
    const graphURL=new URL(entry.graph.path,address),spec=(await read(graphURL,entry.graph.sha256)).data();
    if(spec.format!=='rpgtk-capability-graph-inputs'||spec.version!==1)fail('Unsupported graph input manifest.');
    const pinnedManifest=new URL(spec.planningManifest.path,graphURL);
    if(pinnedManifest.href!==manifestURL.href||spec.planningManifest.sha256!==plan.fingerprints.manifest)fail(`Graph/planning source mismatch: ${entry.id}`);
    const modelSource=await read(new URL(spec.model.path,graphURL),spec.model.sha256),model=modelSource.data();
    if(model.id!==spec.model.id||model.revision!==spec.model.revision)fail(`Graph model revision mismatch: ${entry.id}`);
    buildCapabilityGraph(plan,model,{modelSha256:modelSource.sha256,manifestSha256:plan.fingerprints.manifest});
    for(const c of plan.capabilities.records) {
      const value=canonical(c);
      if(definitions.has(c.id)&&definitions.get(c.id)!==value)fail(`Conflicting shared capability definition: ${c.id}`);
      definitions.set(c.id,value);
    }
    for(const n of array(entry.capabilityNeeds,'Capability needs'))validateRef(n.capabilityRef,contracts);
    for(const c of model.compositions)if(c.contractRef){validateRef(c.contractRef,contracts);if(c.contractRef.id!==c.provides)fail(`Composition provides a different contract: ${c.id}`);validateQualifiers(c.qualifiers,contracts.get(c.provides));}
    const project={entry,manifestURL:manifestURL.href,plan,model,modelSha256:modelSource.sha256};
    if(entry.capabilityInventory){
      const inventory=await read(new URL(entry.capabilityInventory.path,address),entry.capabilityInventory.sha256);
      project.inventory=validateInventory(inventory.data(),project);project.inventorySha256=inventory.sha256;
    }
    if(entry.compositionStatus){const source=await read(new URL(entry.compositionStatus.path,address),entry.compositionStatus.sha256);project.compositionStatus=validateCompositionStatus(source.data(),project);project.compositionStatusSha256=source.sha256;}
    if(entry.capabilityEdits){const source=await read(new URL(entry.capabilityEdits.path,address),entry.capabilityEdits.sha256);project.editJournalSha256=source.sha256;project.committedEdits=source.data();const active=await projectWithEdits(project,project.committedEdits);active.editBase=project;active.committedEdits=project.committedEdits;active.editJournalSha256=source.sha256;projects.push(active);}else projects.push(project);
  }
  const workspace={registry,catalog,projects,activeProjectIds:projects.filter(p=>p.entry.state==='active').map(p=>p.entry.id)};
  workspace.matches=resolveCapabilityNeeds(workspace);
  return workspace;
}
function validateRef(ref,contracts) {
  if(!ref||!contracts.has(ref.id)||!Number.isSafeInteger(ref.revision)||ref.revision<1)fail(`Unknown capability contract reference: ${ref?.id}`);
  // A known ID at an unavailable revision stays an explicit incompatible candidate.
}
function validateQualifiers(qualifiers,contract) {
  object(qualifiers,'Contract qualifiers');
  for(const [key,value] of Object.entries(qualifiers))if(!contract.qualifierKeys.includes(key)||typeof value!=='string'||!value)fail(`Invalid contract qualifier: ${key}`);
}
export function resolveCapabilityNeeds(workspace) {
  const contracts=unique(workspace.catalog.contracts,'capability contract'),offers=[];
  for(const project of workspace.projects)for(const c of project.model.compositions)if(c.contractRef) {
    validateRef(c.contractRef,contracts);if(c.contractRef.id!==c.provides)fail('Provider contract identity mismatch.');
    validateQualifiers(c.qualifiers,contracts.get(c.provides));
    offers.push({projectId:project.entry.id,projectState:project.entry.state,compositionId:c.id,compositionRevision:c.revision,
      capabilityRef:{...c.contractRef},qualifiers:{...c.qualifiers},evidenceState:'candidate-design'});
  }
  const results=[];
  for(const project of workspace.projects)for(const need of array(project.entry.capabilityNeeds,'Capability needs')) {
    validateRef(need.capabilityRef,contracts);validateQualifiers(need.requiredQualifiers,contracts.get(need.capabilityRef.id));
    const candidates=offers.filter(o=>o.capabilityRef.id===need.capabilityRef.id).map(o=>{
      const reasons=[],unknown=[];
      if(o.capabilityRef.revision!==need.capabilityRef.revision||o.capabilityRef.revision!==contracts.get(o.capabilityRef.id).revision)reasons.push('Contract revision differs or is unavailable.');
      for(const [key,value] of Object.entries(need.requiredQualifiers)) {
        if(o.qualifiers[key]===undefined)unknown.push(`Qualifier not declared: ${key}`);
        else if(o.qualifiers[key]!==value)reasons.push(`Qualifier differs: ${key}`);
      }
      return {...o,compatibility:reasons.length?'incompatible':unknown.length?'unverified':'matches-contract',reasons,unknown};
    });
    results.push({projectId:project.entry.id,projectState:project.entry.state,needId:need.id,capabilityRef:{...need.capabilityRef},
      state:candidates.some(c=>c.compatibility==='matches-contract')?'candidate-found':candidates.length?'no-compatible-recorded-candidate':'unresolved',
      candidates,meaning:'Design candidates only; no implementation selection, fulfillment, staffing or schedule is inferred.'});
  }
  return results;
}
