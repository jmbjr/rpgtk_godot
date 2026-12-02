// Implementation assessments are source-owned evidence, not scenario readiness.
export const INVENTORY_ROLES=['director','worker','squirrel'];
export const IMPLEMENTATION_STATES=['available','partial','planned','unassessed'];
export const implementationLabel=value=>({available:'Available',partial:'Partial',planned:'Planned',unassessed:'Not assessed'}[value]);
const fail=message=>{throw Error(message);};
const text=x=>typeof x==='string'&&x.trim().length>0;
const samePins=(a,b)=>a&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>a[k]===b[k]);
export const assessmentPins=project=>({...project.plan.fingerprints,model:project.modelSha256});
export function validateInventory(record,project){
  if(record?.format!=='rpgtk-capability-inventory'||record.version!==1||record.projectId!==project.entry.id)fail('Unsupported capability inventory or project identity.');
  if(!text(record.assessedBy)||!text(record.assessedOn)||!Array.isArray(record.evidence)||!Array.isArray(record.records))fail('Incomplete capability inventory.');
  const evidence=new Set(),caps=new Set(project.plan.capabilities.records.map(c=>c.id)),seen=new Set();
  for(const e of record.evidence){
    if(!text(e.id)||evidence.has(e.id)||!text(e.label)||!['source','check','design'].includes(e.kind)||!text(e.path)||e.path.startsWith('/')||e.path.split('/').some(s=>s==='..')||!/^[a-zA-Z0-9_./-]+$/.test(e.path)||!/^[a-f0-9]{64}$/.test(e.sha256))fail('Invalid inventory evidence.');
    evidence.add(e.id);
  }
  for(const r of record.records){
    if(!caps.has(r.capabilityId)||seen.has(r.capabilityId))fail('Unknown/duplicate inventory capability: '+r.capabilityId);
    seen.add(r.capabilityId);
    if(!IMPLEMENTATION_STATES.includes(r.status)||!text(r.summary)||!text(r.limit)||!Array.isArray(r.steps)||!r.steps.length||!r.steps.every(text)||!Array.isArray(r.roles)||!r.roles.length||new Set(r.roles).size!==r.roles.length||r.roles.some(x=>!INVENTORY_ROLES.includes(x))||!text(r.roleReason))fail('Invalid implementation assessment: '+r.capabilityId);
    if(!Array.isArray(r.evidenceIds)||!r.evidenceIds.length||r.evidenceIds.some(id=>!evidence.has(id)))fail('Missing assessment evidence: '+r.capabilityId);
    if(!Array.isArray(r.actions))fail('Missing capability action list.');
    if(r.status==='available'&&!r.actions.length)fail('Available capability needs a usable entry point.');
    if(['planned','unassessed'].includes(r.status)&&r.actions.length)fail('Unimplemented capability cannot advertise a working action.');
    for(const a of r.actions){
      if(!text(a.label)||!['graph','scenario','projects','views','explorer','inventory','editor'].includes(a.kind))fail('Unknown capability action.');
      if(a.kind==='graph'&&(!caps.has(a.focusId)||a.role!==undefined&&!INVENTORY_ROLES.includes(a.role)||!['outcomes','wiring'].includes(a.scale)||!['project','need','shared'].includes(a.scope)))fail('Invalid capability graph action.');
      if(a.kind==='editor'&&a.editAction!==undefined&&!['create','history'].includes(a.editAction))fail('Invalid editor entry point.');
      if(a.kind!=='editor'&&a.editAction!==undefined)fail('Unexpected editor action.');
      if(Object.keys(a).some(k=>!['kind','label','focusId','role','scale','scope','editAction'].includes(k)))fail('Unsupported capability action field.');
    }
  }
  if(seen.size!==caps.size)fail('Inventory must assess every project capability, including support capabilities.');
  return {record,sourceCurrent:samePins(record.sourceFingerprints,assessmentPins(project))};
}
export function capabilityAssessment(project,id){
  const inventory=project.inventory,record=inventory?.sourceCurrent&&inventory.record.records.find(r=>r.capabilityId===id);
  if(record&&!project.editing?.definitionChanged.includes(id))return {...record,roles:project.editing?.roles[id]||record.roles,roleReason:project.editing?.roles[id]?'Role placement was changed in this working copy; the original relevance is retained in source history.':record.roleReason,evidence:record.evidenceIds.map(id=>inventory.record.evidence.find(e=>e.id===id)),assessedBy:inventory.record.assessedBy,assessedOn:inventory.record.assessedOn};
  return {capabilityId:id,status:'unassessed',roles:project.editing?.roles[id]||record?.roles||[...INVENTORY_ROLES],roleReason:project.editing?.roles[id]?'Role placement is recorded in this working copy.':record?.roleReason||'No role relevance assessment is recorded; visible to every role.',summary:'No current implementation assessment is recorded for this project capability.',limit:inventory&&!inventory.sourceCurrent?'Assessment source pins are stale. Reassess against the current project sources.':'A definition or candidate composition does not establish implementation support.',steps:['Inspect the definition and linked work. Record implementation evidence and a usage route before treating this capability as available.'],actions:[],evidence:[]};
}
export function inventoryRows(project,role,{allRoles=false,query='',status='all',showArchived=false}={}){
  if(!INVENTORY_ROLES.includes(role)||status!=='all'&&!IMPLEMENTATION_STATES.includes(status))fail('Unknown inventory filter.');
  const q=query.trim().toLowerCase();
  const records=[...project.plan.capabilities.records,...project.model.nodes.filter(n=>n.kind==='capability'&&!project.plan.capabilities.records.some(c=>c.id===n.id))];
  const rows=records.filter(c=>showArchived||!project.editing?.archived[c.id]).map(c=>{
    const assessment=capabilityAssessment(project,c.id),parents=project.model.compositions.filter(d=>d.parts.some(p=>p.capability===c.id)).map(d=>d.provides);
    return {id:c.id,label:c.label,outcome:c.outcome||c.label,provider:c.provider,kind:c.kind,parents,assessment,relevant:assessment.roles.includes(role)};
  });
  const composed=new Set(project.model.compositions.flatMap(c=>[c.provides,...c.parts.map(p=>p.capability)]));
  rows.sort((a,b)=>Number(composed.has(b.id))-Number(composed.has(a.id)));
  return rows.filter(r=>(allRoles||r.relevant)&&(status==='all'||r.assessment.status===status)&&(!q||[r.id,r.label,r.outcome,r.assessment.summary].join(' ').toLowerCase().includes(q)));
}
export function inventorySummary(rows){return Object.fromEntries(IMPLEMENTATION_STATES.map(s=>[s,rows.filter(r=>r.assessment.status===s).length]));}
export function withInventoryGraph(graph,project){
  if(!project.inventory)return graph;
  const result=structuredClone(graph),record=project.inventory.record;
  result.nodes.push({id:'record:inventory',kind:'source-record',label:'Capability implementation inventory',data:structuredClone(record),provenance:[{record:'inventory',pointer:'',sha256:project.inventorySha256,authority:'maintainer-assessment'}]});
  for(const [i,r] of record.records.entries()){
    const id=`inventory:${project.entry.id}:${r.capabilityId}`,provenance=[{record:'inventory',pointer:`/records/${i}`,sha256:project.inventorySha256,authority:'maintainer-assessment'}];
    result.nodes.push({id,kind:'implementation-assessment',label:`${implementationLabel(capabilityAssessment(project,r.capabilityId).status)} · ${graph.nodes.find(n=>n.id===r.capabilityId).label}`,data:{...structuredClone(r),recordedStatus:r.status,status:capabilityAssessment(project,r.capabilityId).status,actions:capabilityAssessment(project,r.capabilityId).actions,sourceCurrent:project.inventory.sourceCurrent},provenance});
    result.edges.push({id:id+':defined-in',from:id,to:'record:inventory',kind:'defined-in',assertion:'recorded',provenance});
    result.edges.push({id:id+':assesses',from:id,to:r.capabilityId,kind:'assesses-implementation',assertion:'recorded',provenance});
    for(const evidenceId of r.evidenceIds){
      const evidence=record.evidence.find(e=>e.id===evidenceId),eid=`inventory:${project.entry.id}:evidence:${evidenceId}`;
      if(!result.nodes.some(n=>n.id===eid))result.nodes.push({id:eid,kind:'implementation-evidence',label:evidence.label,data:structuredClone(evidence),provenance:[{record:'inventory',pointer:`/evidence/${record.evidence.indexOf(evidence)}`,sha256:project.inventorySha256,authority:'recorded'}]});
      result.edges.push({id:id+':cites:'+evidenceId,from:id,to:eid,kind:'cites-implementation-evidence',assertion:'recorded',provenance});
    }
  }
  return result;
}
