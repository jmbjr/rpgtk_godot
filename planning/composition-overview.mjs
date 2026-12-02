import {condition} from './feasibility.mjs?v=authoring-1';
import {capabilityAssessment} from './capability-inventory.mjs?v=authoring-1';
export const COMPOSITION_COLORS={blocked:'#ed9d32',workable:'#ffffff',accepted:'#54ae72',claimed:'#69aee8',orphan:'#e56363'};
export const completionLabel=s=>({blocked:'Blocked',workable:'Prerequisites clear',accepted:'Complete and accepted',claimed:'Claimed complete',orphan:'Orphan'}[s]);
const fail=m=>{throw Error(m);},text=x=>typeof x==='string'&&x.trim();
export const productCapabilities=p=>[...p.plan.capabilities.records,...p.model.nodes.filter(n=>n.kind==='capability'&&!p.plan.capabilities.records.some(c=>c.id===n.id))];
const pins=p=>({...p.plan.fingerprints,model:p.modelSha256});
const same=(a,b)=>a&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>a[k]===b[k]);
const resultKey=r=>r&&`${r.id}@${r.revision}:${r.contentHash}`;
const validResult=r=>text(r?.id)&&Number.isSafeInteger(r.revision)&&r.revision>0&&/^[a-f0-9]{64}$/.test(r.contentHash);
export function validateCompositionStatus(record,project){
 if(record?.format!=='rpgtk-composition-status'||record.version!==1||record.projectId!==project.entry.id||!Number.isSafeInteger(record.revision)||record.revision<1)fail('Invalid composition status source.');
 const caps=new Set(productCapabilities(project).map(c=>c.id));
 if(!caps.has(record.productCapabilityId))fail('Product concept must name an existing capability.');
 if(!Array.isArray(record.claims)||!Array.isArray(record.decisions))fail('Completion claims and acceptance decisions must be separate arrays.');
 const ids=new Set(),subjects=new Set(),claims=new Map();
 for(const c of record.claims){
  if(!text(c.id)||ids.has(c.id)||!caps.has(c.capabilityId)||subjects.has(c.capabilityId)||!validResult(c.result)||!text(c.by)||!Array.isArray(c.evidence)||!c.evidence.length||!c.evidence.every(text))fail('Invalid or duplicate completion claim.');
  ids.add(c.id);subjects.add(c.capabilityId);claims.set(c.id,c);
 }
 const revisions=new Set();
 for(const d of record.decisions){
  const key=`${d.claimId}@${d.revision}`;
  if(!text(d.id)||ids.has(d.id)||!claims.has(d.claimId)||!validResult(d.result)||!Number.isSafeInteger(d.revision)||d.revision<1||revisions.has(key)||!['accepted','changes-requested'].includes(d.decision)||!text(d.target)||!text(d.by)||!Array.isArray(d.evidence)||!d.evidence.length||!d.evidence.every(text))fail('Invalid acceptance decision.');
  ids.add(d.id);revisions.add(key);
 }
 return {record,sourceCurrent:same(record.sourceFingerprints,pins(project))};
}
export function compositionOverview(project,role,scenario,{allRoles=false,showArchived=false}={}){
 const source=project.compositionStatus,record=source?.record;
 if(!record)return {unavailable:'This project has no recorded product concept for the composition overview.',nodes:[],edges:[]};
 const all=productCapabilities(project),root=record.productCapabilityId,caps=new Map(all.map(c=>[c.id,c]));
 const values={...Object.fromEntries((project.plan.feasibility?.assumptions||[]).map(a=>[a.id,a.baseline])),...Object.fromEntries(project.model.nodes.filter(n=>n.kind==='assumption').map(a=>[a.id,a.baseline])),...(scenario?.projectAssumptions||{})};
 const designs=new Map(),relations=[];
 for(const c of project.model.compositions){
  const parts=c.parts.map((p,i)=>({...p,applicability:condition(Object.hasOwn(p,'when')?p.when:true,values).value,pointer:`/compositions/${project.model.compositions.indexOf(c)}/parts/${i}`}));
  if(!designs.has(c.provides))designs.set(c.provides,[]);designs.get(c.provides).push({id:c.id,label:c.label,parts});
  for(const p of parts)relations.push({from:p.capability,to:c.provides,designId:c.id,partId:p.id,applicability:p.applicability,pointer:p.pointer});
 }
 const parents=new Map(all.map(c=>[c.id,relations.filter(e=>e.from===c.id).map(e=>e.to)]));
 const connected=new Set([root]),queue=[root];
 for(let i=0;i<queue.length;i++)for(const e of relations.filter(e=>e.to===queue[i]))if(!connected.has(e.from)){connected.add(e.from);queue.push(e.from);}
 const successor=id=>{const seen=new Set();while(project.editing?.merged[id]&&!seen.has(id)){seen.add(id);id=project.editing.merged[id];}return id;};
 const historical=(part,consumer)=>!!project.editing?.archived[part]&&successor(part)===successor(consumer);
 for(const e of relations)e.historical=historical(e.from,e.to);
 const memo=new Map(),active=new Set();
 function lifecycle(id){
  if(memo.has(id))return memo.get(id);
  if(active.has(id))return {accepted:false,claimed:false,cycle:true,ready:false,state:'blocked',blocking:[{id,reason:'Capability dependency cycle'}],designResults:[]};
  active.add(id);
  const claim=source.sourceCurrent?record.claims.find(c=>c.capabilityId===id):null;
  const decisions=claim?record.decisions.filter(d=>d.claimId===claim.id&&d.target===project.plan.project.target&&resultKey(d.result)===resultKey(claim.result)).sort((a,b)=>b.revision-a.revision):[];
  const decision=decisions[0],exact=decision&&resultKey(decision.result)===resultKey(claim.result)&&decision.target===project.plan.project.target;
  const designResults=(designs.get(id)||[]).map(d=>{
   const blocking=d.parts.filter(p=>p.applicability!==false).flatMap(p=>p.applicability===null?[{id:p.capability,reason:'Prerequisite condition is unknown'}]:!(historical(p.capability,id)?lifecycle(p.capability).ready:lifecycle(p.capability).accepted)?(historical(p.capability,id)?lifecycle(p.capability).blocking:[{id:p.capability,reason:lifecycle(p.capability).cycle?'Capability dependency cycle':'Prerequisite is not complete and accepted'}]):[]);
   return {...d,ready:!blocking.length,blocking};
  });
  const pendingRequests=project.editing?.requests.filter(r=>r.capabilityId===id&&r.state==='open')||[];
  const ready=(!designResults.length||designResults.some(d=>d.ready))&&!pendingRequests.length,accepted=!!(claim&&exact&&decision.decision==='accepted'&&ready),claimed=!!claim;
  const blocking=ready?[]:[...designResults.flatMap(d=>d.blocking),...pendingRequests.map(r=>({id:r.id,reason:'Decomposition required by '+r.toRole}))];
  const state=!connected.has(id)?'orphan':accepted?'accepted':claimed?'claimed':ready?'workable':'blocked';
  const result={state,accepted,claimed,ready,claim,decision,exactDecision:!!exact,blocking,designResults,acceptanceBlocked:!!(claim&&exact&&decision.decision==='accepted'&&!ready),cycle:blocking.some(b=>b.reason==='Capability dependency cycle')};
  active.delete(id);memo.set(id,result);return result;
 }
 for(const c of all)lifecycle(c.id);
 const relevant=new Set(all.filter(c=>(showArchived||!project.editing?.archived[c.id])&&(allRoles||capabilityAssessment(project,c.id).roles.includes(role))).map(c=>c.id));relevant.add(root);
 const nodes=all.filter(c=>relevant.has(c.id)).map(c=>{
  const result=memo.get(c.id),outside=new Set(result.designResults.flatMap(d=>d.parts.filter(p=>p.applicability!==false&&!relevant.has(p.capability)).map(p=>p.capability)));
  return {id:c.id,kind:'capability',archived:!!project.editing?.archived[c.id],viewLevel:project.editing?.levels[role]?.[c.id]||0,label:c.id===root?project.entry.title:c.label,capabilityLabel:c.label,product:c.id===root,orphan:!connected.has(c.id),...result,color:COMPOSITION_COLORS[result.state],outsidePrerequisiteIds:[...outside],parentIds:parents.get(c.id),outcome:c.outcome||c.label};
 });
 // Preserve real dependencies, including paths through capabilities omitted by this role.
 const edges=[];
 for(const n of nodes){
  const walk=(id,path,seen)=>{for(const e of relations.filter(e=>e.from===id)){
   if(seen.has(e.to))continue;const next=[...path,e];
   if(relevant.has(e.to)){if(e.to!==n.id)edges.push({id:`overview:${n.id}:${e.to}:${edges.length}`,from:n.id,to:e.to,color:n.color,witnesses:next,historical:next.every(x=>x.historical),conditional:next.some(x=>x.applicability!==true),alternative:next.some(x=>(designs.get(x.to)||[]).length>1),hiddenIntermediateIds:next.slice(0,-1).map(x=>x.to)});}
   else walk(e.to,next,new Set([...seen,e.to]));
  }};walk(n.id,[],new Set([n.id]));
 }
 for(const request of project.editing?.requests.filter(r=>r.state==='open'&&(allRoles||r.toRole===role))||[]){const orphan=!connected.has(request.capabilityId),state=orphan?'orphan':'workable';nodes.push({id:request.id,kind:'decomposition-request',request,label:request.label,product:false,orphan,state,color:COMPOSITION_COLORS[state],ready:true,accepted:false,claimed:false,blocking:[],designResults:[],outsidePrerequisiteIds:[],parentIds:[request.capabilityId]});if(relevant.has(request.capabilityId))edges.push({id:request.id+':dependency',from:request.id,to:request.capabilityId,color:COMPOSITION_COLORS[state],witnesses:[{from:request.id,to:request.capabilityId,requestId:request.id}],conditional:false,alternative:false});}
 const counts=Object.fromEntries(Object.keys(COMPOSITION_COLORS).map(s=>[s,nodes.filter(n=>n.state===s).length]));
 return {rootId:root,nodes,edges,counts,totalCapabilities:all.length,role,sourceCurrent:source.sourceCurrent,claimsRecorded:record.claims.length,decisionsRecorded:record.decisions.length,unavailable:null};
}
export function layoutComposition(view,{compact=false}={}){
 const index=new Map(view.nodes.map(n=>[n.id,n])),outgoing=id=>view.edges.filter(e=>e.from===id&&!index.get(e.to).orphan).map(e=>e.to),rankMemo=new Map();
 function rank(id,seen=new Set()){
  if(id===view.rootId)return 0;if(rankMemo.has(id))return rankMemo.get(id);if(seen.has(id))return 1;
  const ps=outgoing(id),r=ps.length?Math.max(...ps.map(p=>rank(p,new Set([...seen,id]))))+1:1;rankMemo.set(id,r);return r;
 }
 const layers=new Map();for(const n of view.nodes.filter(n=>!n.orphan)){const r=n.product?0:Math.max(1,rank(n.id)+(n.viewLevel||0));if(!layers.has(r))layers.set(r,[]);layers.get(r).push(n);}
 if(compact){
  const width=570,placed=[];let nextY=90;
  for(const [rank,xs] of [...layers].sort((a,b)=>a[0]-b[0])){
   for(let offset=0;offset<xs.length;offset+=3){const row=xs.slice(offset,offset+3);for(const [i,n] of row.entries())placed.push({...n,x:width/2+(i-(row.length-1)/2)*170,y:nextY,w:n.product?166:150,h:n.product?82:68});nextY+=94;}
   nextY+=22;
  }
  const orphans=view.nodes.filter(n=>n.orphan),orphanTop=nextY;
  if(orphans.length){nextY+=50;for(let offset=0;offset<orphans.length;offset+=3){const row=orphans.slice(offset,offset+3);for(const [i,n] of row.entries())placed.push({...n,x:width/2+(i-(row.length-1)/2)*170,y:nextY,w:150,h:68});nextY+=84;}}
  return {nodes:placed,width,height:nextY+35,orphanBox:orphans.length?{x:15,y:orphanTop-15,w:540,h:nextY-orphanTop+35}:null};
 }
 const columns=Math.max(1,...[...layers.values()].map(xs=>xs.length)),mainWidth=Math.max(620,columns*190+60),orphanNodes=view.nodes.filter(n=>n.orphan),width=mainWidth+(orphanNodes.length?230:0),mainHeight=(Math.max(0,...layers.keys())+1)*145+90;
 const placed=[];for(const [r,xs] of layers)for(const [i,n] of xs.entries())placed.push({...n,x:mainWidth/2+(i-(xs.length-1)/2)*190,y:95+r*145,w:166,h:n.product?82:72});
 for(const [i,n] of orphanNodes.entries())placed.push({...n,x:mainWidth+115,y:100+i*105,w:176,h:72});
 return {nodes:placed,width,height:Math.max(mainHeight,orphanNodes.length*105+125),orphanBox:orphanNodes.length?{x:mainWidth+12,y:35,w:206,h:Math.max(mainHeight,orphanNodes.length*105+125)-50}:null};
}

export function withCompositionStatusGraph(graph,project){
 if(!project.compositionStatus)return graph;
 const result=structuredClone(graph),record=project.compositionStatus.record,provenance=pointer=>[{record:'composition-status',pointer,sha256:project.compositionStatusSha256,authority:'recorded'}];
 result.sourceFingerprints.compositionStatus=project.compositionStatusSha256;
 result.nodes.push({id:'record:composition-status',kind:'source-record',label:'Product completion and acceptance records',data:structuredClone(record),provenance:provenance('')});
 result.edges.push({id:'composition-status:product',from:'record:composition-status',to:record.productCapabilityId,kind:'product-concept',assertion:'recorded',provenance:provenance('/productCapabilityId')});
 for(const [i,c] of record.claims.entries()){
  const id='completion:'+c.id;result.nodes.push({id,kind:'completion-claim',label:'Claimed complete: '+c.capabilityId,data:{...structuredClone(c),sourceCurrent:project.compositionStatus.sourceCurrent},provenance:provenance('/claims/'+i)});
  result.edges.push({id:id+':subject',from:id,to:c.capabilityId,kind:'claims-complete',assertion:'recorded',provenance:provenance('/claims/'+i)});
 }
 for(const [i,d] of record.decisions.entries()){
  const id='acceptance:'+d.id;result.nodes.push({id,kind:'acceptance-decision',label:d.decision,data:structuredClone(d),provenance:provenance('/decisions/'+i)});
  result.edges.push({id:id+':claim',from:id,to:'completion:'+d.claimId,kind:'reviews-exact-claim',assertion:'recorded',provenance:provenance('/decisions/'+i)});
 }
 return result;
}
