// Source-pinned, append-only capability editing. Role is context, never permission.
import {buildCapabilityGraph} from './capability-graph.mjs?v=authoring-1';
import {productCapabilities,compositionOverview} from './composition-overview.mjs?v=authoring-1';
export const EDIT_ROLES=['director','worker','squirrel'];
const clone=x=>structuredClone(x),fail=m=>{throw Error(m);},text=(v,max=8000)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const qualified=v=>typeof v==='string'&&/^[a-z][a-z0-9-]*(?::[A-Za-z0-9][A-Za-z0-9._-]*)+$/.test(v);
export const editBasis=p=>({...p.plan.fingerprints,model:p.modelSha256,roleBaseline:JSON.stringify(p.inventory?.sourceCurrent?p.inventory.record.records.map(r=>({id:r.capabilityId,roles:r.roles})):[]),...(p.compositionStatusSha256?{compositionStatus:p.compositionStatusSha256}:{})});
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export async function editHash(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value))))].map(n=>n.toString(16).padStart(2,'0')).join('');}
export const newEditDocument=p=>({format:'rpgtk-capability-edits',version:1,projectId:p.entry.id,basePins:editBasis(p),originJournalSha256:p.editJournalSha256||null,head:null,operations:[]});
const fields={create:['capabilityId','label','description','acceptance','supportId'],edit:['capabilityId','label','description','acceptance'],archive:['capabilityId'],restore:['capabilityId'],compose:['capabilityId','label','description','acceptance','memberIds','supportId'],merge:['capabilityId','label','description','acceptance','memberIds'],parts:['capabilityId','memberIds'],move:['capabilityId','toRole','direction','needsDecomposition','requestId'],definition:['capabilityId','evidence'],claim:['capabilityId','evidence'],accept:['capabilityId','claimId','evidence'],resolve:['requestId','evidence']};
export function validateEditDocument(base,doc){
 if(doc?.format!=='rpgtk-capability-edits'||doc.version!==1||doc.projectId!==base.entry.id||!Array.isArray(doc.operations)||doc.operations.length>500||new TextEncoder().encode(JSON.stringify(doc)).length>2_000_000)fail('Unsupported, oversized or foreign project changes.');
 if(canonical(doc.basePins)!==canonical(editBasis(base)))fail('Project changes belong to different source revisions. Export them before reconciling the baseline.');
 if(doc.originJournalSha256!==null&&!/^[a-f0-9]{64}$/.test(doc.originJournalSha256||''))fail('Invalid committed-journal reference.');
 if(Object.keys(doc).some(k=>!['format','version','projectId','basePins','originJournalSha256','head','operations'].includes(k)))fail('Unsupported project-change field.');
 const created=new Set(buildCapabilityGraph(base.plan,base.model).nodes.map(c=>c.id)),ids=new Set(),actors=new Set(base.plan.studio.people.map(p=>p.id));
 for(const op of doc.operations){
  if(!qualified(op.id)||ids.has(op.id)||op.parentId!==null&&!ids.has(op.parentId)||!Object.hasOwn(fields,op.type)||!actors.has(op.actorId)||!EDIT_ROLES.includes(op.role)||!text(op.time,80)||!text(op.reason,1000))fail('Invalid operation identity, ancestry, actor or role.');
  if(['create','compose','merge'].includes(op.type)){if(created.has(op.capabilityId))fail('A capability identity cannot be reused, including on another history branch.');created.add(op.capabilityId);}
  if(op.type==='move'&&op.needsDecomposition){if(created.has(op.requestId))fail('A decomposition request must have a new identity.');created.add(op.requestId);}
  const keys=['id','parentId','type','actorId','role','time','reason',...fields[op.type]];
  if(Object.keys(op).some(k=>!keys.includes(k)))fail('Unsupported operation field.');
  if(op.type!=='resolve'&&!qualified(op.capabilityId))fail('Capability identity must be qualified.');
  if(['create','compose','merge','edit'].includes(op.type)&&(!text(op.label,160)||!text(op.description)||typeof op.acceptance!=='string'||op.acceptance.length>8000))fail('A bounded name and description are required.');
  if(['compose','merge','parts'].includes(op.type)&&(!Array.isArray(op.memberIds)||op.memberIds.length<2||op.memberIds.length>100||new Set(op.memberIds).size!==op.memberIds.length||!op.memberIds.every(qualified)))fail('Select at least two distinct capabilities.');
  if(['create','compose'].includes(op.type)&&op.supportId!==null&&!qualified(op.supportId))fail('Choose a supported parent or an unattached capability.');
  if(['definition','claim','accept','resolve'].includes(op.type)&&!text(op.evidence))fail('Evidence or an explanation is required.');
  if(op.type==='move'&&(!EDIT_ROLES.includes(op.toRole)||!['promote','demote'].includes(op.direction)||typeof op.needsDecomposition!=='boolean'||op.needsDecomposition&&(op.direction!=='demote'||!qualified(op.requestId)||op.toRole===op.role)))fail('Choose another role for a decomposition handoff.');
  if(op.type==='resolve'&&!qualified(op.requestId)||op.type==='accept'&&!qualified(op.claimId))fail('Invalid request or claim identity.');
  ids.add(op.id);
 }
 if(doc.head!==null&&!ids.has(doc.head))fail('Unknown project-change head.');
 return doc;
}
export function editHeadOperations(doc){const map=new Map(doc.operations.map(o=>[o.id,o])),rows=[];let id=doc.head;while(id!==null){const op=map.get(id);if(!op)fail('Broken operation ancestry.');rows.push(op);id=op.parentId;}return rows.reverse();}
export function undoEdits(doc){if(doc.head===null)return clone(doc);const next=clone(doc);next.head=next.operations.find(o=>o.id===next.head).parentId;return next;}
export function redoEdits(doc){const next=clone(doc),children=next.operations.filter(o=>o.parentId===next.head);if(children.length)next.head=children.at(-1).id;return next;}
function baselineRoles(p,id){return p.inventory?.sourceCurrent&&p.inventory.record.records.find(r=>r.capabilityId===id)?.roles||[...EDIT_ROLES];}
function stateFor(base){
 const p=clone(base);delete p.committedEdits;
 p.editing={archived:{},roles:{},levels:{},definitionRevisions:{},definitionAccepted:{},definitionChanged:[],requests:[],merged:{},invalidatedClaims:[],invalidatedDecisions:[],changedRecords:[],events:[]};return p;
}
function applyOne(p,op){
 const a=p.editing,all=()=>productCapabilities(p),find=id=>all().find(c=>c.id===id)||fail('Unknown capability: '+id),root=p.compositionStatus?.record.productCapabilityId,mark=record=>{if(!a.changedRecords.includes(record))a.changedRecords.push(record);};
 const rev=id=>a.definitionRevisions[id]||1,archive=id=>{if(id===root)fail('The product concept cannot be archived or merged.');a.archived[id]=true;for(const c of p.model.compositions.filter(c=>c.provides===id)){delete c.contractRef;delete c.qualifiers;}mark('model');};
 const invalidated=new Set();const invalidate=id=>{
  if(invalidated.has(id))return;invalidated.add(id);
  a.definitionRevisions[id]=rev(id)+1;delete a.definitionAccepted[id];if(!a.definitionChanged.includes(id))a.definitionChanged.push(id);
  const status=p.compositionStatus?.record;if(status){const ids=status.claims.filter(c=>c.capabilityId===id).map(c=>c.id);a.invalidatedClaims.push(...status.claims.filter(c=>ids.includes(c.id)));a.invalidatedDecisions.push(...status.decisions.filter(d=>ids.includes(d.claimId)));status.claims=status.claims.filter(c=>!ids.includes(c.id));status.decisions=status.decisions.filter(d=>!ids.includes(d.claimId));mark('composition-status');}
  for(const c of p.model.compositions.filter(c=>c.provides===id)){delete c.contractRef;delete c.qualifiers;}mark('model');
  for(const c of p.model.compositions.filter(c=>c.parts.some(part=>part.capability===id)))invalidate(c.provides);
 };
 const addCap=()=>{if(all().some(c=>c.id===op.capabilityId))fail('Capability identity already exists.');const c={id:op.capabilityId,label:op.label,outcome:op.description,acceptance:op.acceptance,provider:'tool',kind:'studio-authoring',sourceId:op.capabilityId};p.plan.capabilities.records.push(c);a.roles[c.id]=[op.role];a.definitionChanged.push(c.id);a.definitionRevisions[c.id]=1;mark('capabilities');return c;};
 const design=(id,members)=>({id:'edit:composition:'+op.id.replaceAll(':','-'),label:find(id).label,revision:1,operator:'allOf',status:'candidate-design',provides:id,parts:members.map((capability,i)=>({id:'part-'+i,capability})),connections:[],assetIds:[],decisionIds:[],gaps:[],acceptance:find(id).acceptance||'Acceptance is not yet defined; no completion is implied.'});
 const subject=op.type==='resolve'?null:op.type==='create'||op.type==='compose'||op.type==='merge'?null:find(op.capabilityId);
 if(subject&&a.archived[subject.id]&&!['restore'].includes(op.type))fail('Restore an archived capability before changing it.');
 if(op.type==='create')addCap();
 if(op.type==='edit'){
  if(subject.label===op.label&&subject.outcome===op.description&&subject.acceptance===op.acceptance)fail('No definition changes were made.');
  subject.label=op.label;subject.outcome=op.description;subject.acceptance=op.acceptance;
  if(subject.description!==undefined)subject.description=op.description;if(subject.id===root)p.entry.title=op.label;
  invalidate(subject.id);mark(p.plan.capabilities.records.some(c=>c.id===subject.id)?'capabilities':'model');
 }
 if(op.type==='archive')archive(subject.id);
 if(op.type==='restore'){delete a.archived[subject.id];}
 if(['compose','merge','parts'].includes(op.type)){
  for(const id of op.memberIds){find(id);if(a.archived[id])fail('Select active member capabilities.');if(id===root||id===op.capabilityId)fail('A product or capability cannot become its own part.');}
  if(op.type==='parts'){
   if(p.model.compositions.filter(c=>c.provides===op.capabilityId).length>1)fail('Resolve alternative designs explicitly before replacing their parts.');
   const previous=p.model.compositions.find(c=>c.provides===op.capabilityId),next=design(op.capabilityId,op.memberIds);if(previous)next.id=previous.id;p.model.compositions=p.model.compositions.filter(c=>c.provides!==op.capabilityId);p.model.compositions.push(next);invalidate(op.capabilityId);
   for(const req of a.requests.filter(r=>r.capabilityId===op.capabilityId&&r.state==='open'&&r.toRole===op.role))req.partsOperationId=op.id;
  }else{
   addCap();
   if(op.type==='merge'){
    if(a.requests.some(r=>r.state==='open'&&op.memberIds.includes(r.capabilityId)))fail('Resolve open decomposition requests before merging their subjects.');
    a.roles[op.capabilityId]=[...new Set([op.role,...op.memberIds.flatMap(id=>a.roles[id]||baselineRoles(p,id))])];
    const members=new Set(op.memberIds);
    for(const c of p.model.compositions.filter(c=>!members.has(c.provides))){let changed=false;c.parts=c.parts.map(part=>{
     if(!members.has(part.capability))return part;changed=true;
     // Conditional uses cannot be silently flattened into an unconditional merge obligation.
     if(Object.hasOwn(part,'when'))fail('Merge conditional consumer uses only after explicitly reconciling their conditions.');
     const next={...part,capability:op.capabilityId};delete next.composition;return next;
    });if(changed)invalidate(c.provides);}
    for(const id of op.memberIds){archive(id);a.merged[id]=op.capabilityId;}
   }
   p.model.compositions.push(design(op.capabilityId,op.memberIds));
  }
  mark('model');
 }
 if(['create','compose'].includes(op.type)&&op.supportId!==null){const parent=find(op.supportId);if(a.archived[parent.id])fail('Restore the supported parent before attaching work.');const providers=p.model.compositions.filter(c=>c.provides===parent.id);if(providers.length>1)fail('Choose an unambiguous parent composition.');if(providers.length)providers[0].parts.push({id:'added-'+op.id.replaceAll(':','-'),capability:op.capabilityId});else{const d=design(parent.id,[op.capabilityId]);d.id+='-support';p.model.compositions.push(d);}invalidate(parent.id);mark('model');}
 if(op.type==='move'){
  if(subject.id===root)fail('The product concept anchors every view; move its supporting capabilities instead.');
  const roles=[...(a.roles[subject.id]||baselineRoles(p,subject.id))];if(!roles.includes(op.role))fail('This capability is outside the current role; choose its owning view first.');
  if(op.toRole!==op.role)a.roles[subject.id]=[...new Set([...roles.filter(r=>r!==op.role),op.toRole])];
  else{a.levels[op.role]??={};a.levels[op.role][subject.id]=(a.levels[op.role][subject.id]||0)+(op.direction==='promote'?-1:1);}
  if(op.needsDecomposition){if(a.requests.some(r=>r.id===op.requestId||r.capabilityId===subject.id&&r.state==='open'))fail('This capability already has an open decomposition request.');invalidate(subject.id);a.requests.push({id:op.requestId,kind:'decomposition-request',label:'Decompose '+subject.label,capabilityId:subject.id,fromRole:op.role,toRole:op.toRole,state:'open',createdBy:op.actorId,operationId:op.id,reason:op.reason});}
 }
 if(op.type==='definition')a.definitionAccepted[subject.id]={revision:rev(subject.id),by:op.actorId,role:op.role,evidence:op.evidence,operationId:op.id};
 if(['claim','accept'].includes(op.type)){
  if(!p.compositionStatus?.sourceCurrent)fail('Reconcile the completion baseline before recording completion.');
  const status=p.compositionStatus.record;
  if(op.type==='claim'){
   if(!text(subject.acceptance))fail('Define acceptance before claiming completion.');
   const previous=status.claims.find(c=>c.capabilityId===subject.id);if(previous){a.invalidatedClaims.push(previous);const decisions=status.decisions.filter(d=>d.claimId===previous.id);a.invalidatedDecisions.push(...decisions);status.claims=status.claims.filter(c=>c.id!==previous.id);status.decisions=status.decisions.filter(d=>d.claimId!==previous.id);}
   const statement={capabilityId:subject.id,definitionRevision:rev(subject.id),description:subject.outcome||subject.description||subject.label,acceptance:subject.acceptance,evidence:op.evidence};
   status.claims.push({id:'claim:'+op.id,capabilityId:subject.id,result:{id:'statement:'+op.id,revision:rev(subject.id),contentHash:op.statementHash},resultKind:'capability-completion-statement',definitionRevision:rev(subject.id),by:op.actorId,evidence:[op.evidence],statement});
  }else{
   const claim=status.claims.find(c=>c.capabilityId===subject.id&&c.id===op.claimId);if(!claim)fail('The completion claim changed; reopen it before accepting.');
   const current=compositionOverview(p,op.role,p.plan.scenarios.scenarios[0],{allRoles:true,showArchived:true}).nodes.find(n=>n.id===subject.id);
   if(!current?.ready)fail('Required prerequisites or decomposition work are not complete and accepted.');
   status.decisions.push({id:'decision:'+op.id,claimId:claim.id,result:clone(claim.result),revision:Math.max(0,...status.decisions.filter(d=>d.claimId===claim.id).map(d=>d.revision))+1,decision:'accepted',target:p.plan.project.target,by:op.actorId,role:op.role,evidence:[op.evidence]});
  }mark('composition-status');
 }
 if(op.type==='resolve'){
  const req=a.requests.find(r=>r.id===op.requestId);if(!req||req.state!=='open'||req.toRole!==op.role)fail('Open this request from its receiving role.');
  if(!req.partsOperationId||!p.model.compositions.some(c=>c.provides===req.capabilityId&&new Set(c.parts.map(x=>x.capability)).size>=2))fail('The receiving role must record at least two parts after this request was created.');
  req.state='resolved';req.resolvedBy=op.actorId;req.evidence=op.evidence;req.resolvedOperationId=op.id;
 }
 // Reject dependency cycles (including capability-level cycles) before saving anything.
 const active=new Set(),done=new Set();function visit(id){if(active.has(id))fail('This edit creates a capability dependency cycle.');if(done.has(id))return;active.add(id);for(const c of p.model.compositions.filter(c=>c.provides===id))for(const part of c.parts)visit(part.capability);active.delete(id);done.add(id);}for(const c of all())visit(c.id);
 a.events.push({id:op.id,type:op.type,role:op.role,actorId:op.actorId,capabilityId:op.capabilityId||null,reason:op.reason,time:op.time});
 buildCapabilityGraph(p.plan,p.model,{modelSha256:p.modelSha256,manifestSha256:p.plan.fingerprints.manifest});return p;
}
export async function projectWithEdits(base,doc){
 validateEditDocument(base,doc);
 const states=new Map([[null,stateFor(base)]]);
 // Validate every retained branch, not only the selected head.
 for(const raw of doc.operations){const op=clone(raw),p=clone(states.get(op.parentId));if(op.type==='claim')op.statementHash=await editHash({capabilityId:op.capabilityId,definitionRevision:p.editing.definitionRevisions[op.capabilityId]||1,description:productCapabilities(p).find(c=>c.id===op.capabilityId).outcome||productCapabilities(p).find(c=>c.id===op.capabilityId).description||productCapabilities(p).find(c=>c.id===op.capabilityId).label,acceptance:productCapabilities(p).find(c=>c.id===op.capabilityId).acceptance,evidence:op.evidence});states.set(op.id,applyOne(p,op));}
 const p=states.get(doc.head);p.editing.document=clone(doc);p.editing.operationCount=editHeadOperations(doc).length;
 if(doc.operations.length)p.workingCopySha256=await editHash(doc);p.editing.recordHashes={};for(const record of p.editing.changedRecords)p.editing.recordHashes[record]=await editHash(record==='model'?p.model:record==='composition-status'?p.compositionStatus.record:p.plan[record]);
 return p;
}
export async function appendEdit(base,doc,operation){const next=clone(doc);next.operations.push({...clone(operation),parentId:next.head});next.head=operation.id;await projectWithEdits(base,next);return next;}
export function withEditGraph(graph,p,base){
 if(!p.editing?.document.operations.length)return graph;
 const g=clone(graph),sha=p.workingCopySha256,provenance=[{record:'capability-edits',pointer:'',sha256:sha,authority:'working-copy'}];
 for(const n of g.nodes)for(const source of n.provenance)if(p.editing.changedRecords.includes(source.record)){source.record='working:'+source.record;source.sha256=p.editing.recordHashes[source.record.slice(8)];source.authority='working-copy';}
 for(const e of g.edges)for(const source of e.provenance)if(p.editing.changedRecords.includes(source.record)){source.record='working:'+source.record;source.sha256=p.editing.recordHashes[source.record.slice(8)];source.authority='working-copy';}
 for(const record of p.editing.changedRecords){const data=record==='model'?base.model:record==='composition-status'?base.compositionStatus.record:base.plan[record];g.nodes.push({id:'record:base:'+record,kind:'source-record',label:'Pinned base '+record,data:clone(data),provenance:[{record:'base:'+record,pointer:'',sha256:record==='model'?base.modelSha256:record==='composition-status'?base.compositionStatusSha256:base.plan.fingerprints[record],authority:'recorded'}]});}
 g.nodes.push({id:'record:capability-edits',kind:'source-record',label:'Capability edit history',data:clone(p.editing.document),provenance});
 for(const req of p.editing.requests){g.nodes.push({id:req.id,kind:'decomposition-request',label:req.label,data:clone(req),provenance});g.edges.push({id:req.id+':requires',from:req.id,to:req.capabilityId,kind:'decomposition-required-for',assertion:'recorded',provenance});}
 for(const [from,to] of Object.entries(p.editing.merged))g.edges.push({id:'replaced:'+from,from:to,to:from,kind:'replaces-archived-capability',assertion:'recorded',provenance});
 const inherited=[...g.edges];for(const edge of inherited){let from=edge.from,to=edge.to;const seen=new Set();while(p.editing.merged[from]&&!seen.has(from)){seen.add(from);from=p.editing.merged[from];}seen.clear();while(p.editing.merged[to]&&!seen.has(to)){seen.add(to);to=p.editing.merged[to];}if((from!==edge.from||to!==edge.to)&&from!==to)g.edges.push({id:'inherited:'+edge.id,from,to,kind:'inherited-reference',assertion:'derived',originalKind:edge.kind,witnessEdgeIds:[edge.id],meaning:'Presentation inheritance through an archived member; original requirements and references remain unchanged.',provenance});}
 for(const op of p.editing.document.operations){const id='event:'+op.id;g.nodes.push({id,kind:'capability-edit-event',label:op.type,data:clone(op),provenance});if(op.capabilityId&&g.nodes.some(n=>n.id===op.capabilityId))g.edges.push({id:id+':subject',from:id,to:op.capabilityId,kind:'edits-capability',assertion:'recorded',provenance});}
 for(const [record,hash] of Object.entries(p.editing.recordHashes))g.sourceFingerprints['working:'+record]=hash;g.sourceFingerprints.workingCopy=sha;g.authority='Working projection over pinned base records and a retained edit journal. Canonical JSON fingerprints identify working records; base records remain separately recoverable.';return g;
}
