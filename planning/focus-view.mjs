// A bounded presentation over existing identities and witnessed relationships.
import {resolveCapabilityNeeds} from './workspace.mjs?v=authoring-1';
export const VIEW_VERSION='rpgtk-focus-view/0.1.0';
export const ROLES=['director','worker','squirrel'];
export const SCALES=['outcomes','wiring'];
export const SCOPES=['project','need','shared'];
const clone=x=>structuredClone(x);
export function rootFocus(project){return project.model.compositions.find(c=>!project.model.compositions.some(p=>p.parts.some(s=>s.composition===c.id)))?.provides||project.plan.capabilities.records[0].id;}
export function viewFingerprint(project){return {...project.plan.fingerprints,model:project.modelSha256,...(project.inventorySha256?{inventory:project.inventorySha256}:{}),...(project.compositionStatusSha256?{compositionStatus:project.compositionStatusSha256}:{}),...(project.workingCopySha256?{workingCopy:project.workingCopySha256}:{})};}
export function validateView(project,graph,state){
  if(!ROLES.includes(state.role)||!SCALES.includes(state.scale)||!SCOPES.includes(state.scope))throw Error('Unknown role, scale or scope.');
  if(state.mode!==undefined&&!['overview','capabilities','graph'].includes(state.mode)||state.inventoryStatus!==undefined&&!['all','available','partial','planned','unassessed'].includes(state.inventoryStatus)||state.allRoles!==undefined&&typeof state.allRoles!=='boolean'||state.inventoryQuery!==undefined&&(typeof state.inventoryQuery!=='string'||state.inventoryQuery.length>200))throw Error('Unknown capability inventory view state.');
  if(state.showArchived!==undefined&&typeof state.showArchived!=='boolean')throw Error('Unknown archive view.');
  for(const id of [state.focusId,state.selectedId]){
    const n=graph.nodes.find(n=>n.id===id);if(!n)throw Error(`This project has no saved subject: ${id}`);
    if(n.data.scenarioId&&n.data.scenarioId!==state.scenarioId)throw Error('This saved subject belongs to a different scenario.');
  }
  if(!project.plan.scenarios.scenarios.some(s=>s.id===state.scenarioId))throw Error('This project has no saved scenario.');
  return state;
}
export function saveView(project,state){return {format:'rpgtk-workspace-view',version:1,projectId:project.entry.id,sourceFingerprints:viewFingerprint(project),state:clone(state)};}
export function restoreView(project,graph,record){
  if(record.format!=='rpgtk-workspace-view'||record.version!==1||record.projectId!==project.entry.id)throw Error('That view belongs to a different project or unsupported format.');
  const actual=record.sourceFingerprints||{},expected=viewFingerprint(project);
  if(Object.keys(actual).length!==Object.keys(expected).length||Object.keys(expected).some(k=>actual[k]!==expected[k]))throw Error('Project sources have changed since this view was saved. Open the current project to continue.');
  return validateView(project,graph,clone(record.state));
}
export function projectFocus(workspace,project,graph,evaluation,state,{maxNodes=10}={}){
  validateView(project,graph,state);
  if(!Number.isInteger(maxNodes)||maxNodes<3||maxNodes>20)throw Error('View bound must be between 3 and 20 nodes.');
  const index=new Map(graph.nodes.map(n=>[n.id,n])),focus=index.get(state.focusId),candidates=new Map(),links=[];
  const model=project.model,plan=project.plan;
  const structuralKinds=new Set(['provides','has-part','requires-capability','supplied-by','requires-asset','illustrated-by','recorded-authoring-mapping','needs-capability','contributes-to','has-route','requires-input','route-requires-tool','route-requires-capability','route-requires-skill','connects-from','connects-to']);
  const adjacency=new Map();
  for(const e of graph.edges)if(structuralKinds.has(e.kind))for(const [from,to] of [[e.from,e.to],[e.to,e.from]]){if(!adjacency.has(from))adjacency.set(from,[]);adjacency.get(from).push({to,edge:e.id});}
  function pathTo(target){
    const queue=[{id:focus.id,nodes:[focus.id],edges:[]}],seen=new Set([focus.id]);
    for(let i=0;i<queue.length;i++){
      const step=queue[i];if(step.id===target)return step;if(step.edges.length>=12)continue;
      for(const next of adjacency.get(step.id)||[])if(!seen.has(next.to)){seen.add(next.to);queue.push({id:next.to,nodes:[...step.nodes,next.to],edges:[...step.edges,next.edge]});}
    }
    return null;
  }
  const resultFor=id=>evaluation.results.find(w=>w.id===id);
  function display(n,extra={}){
    const r=n.kind==='work'?resultFor(n.id):null;
    return {id:n.id,label:n.label,kind:n.kind,sourceId:n.id,projectId:project.entry.id,memberIds:[n.id],
      status:r?.state||(n.kind==='composition'?'candidate-design':n.kind==='composition-part'&&Object.hasOwn(n.data,'when')?'conditional':n.kind==='capability'?'definition':n.kind==='input'?(n.data.available===true?'available-input':n.data.available===false?'missing-input':'unverified'):n.kind==='tool'?(n.data.available===true?'access-available':'unverified'):n.kind==='asset-need'&&n.data.fulfillment==='none-recorded'?'no-variant':n.data.status||n.kind),...extra};
  }
  const center=display(focus,{center:true});
  function add(id,label,via=[],extra={}){
    if(id===focus.id)return;
    const n=index.get(id);if(!n)return;
    if(n.data.scenarioId&&n.data.scenarioId!==state.scenarioId)return;
    if(!candidates.has(id))candidates.set(id,display(n,extra));
    const path=pathTo(id),witnessEdges=path?.edges||graph.edges.filter(e=>via.includes(e.from)&&via.includes(e.to)).map(e=>e.id);
    links.push({id:`view:${focus.id}:${id}:${links.length}`,from:focus.id,to:id,label,witnessNodeIds:path?.nodes||[...new Set(via.filter(Boolean))],witnessEdgeIds:witnessEdges,kind:'witnessed-summary'});
  }
  const capFor=n=>n.kind==='capability'?n.id:n.kind==='composition'?n.data.provides:n.kind==='composition-part'?n.data.capability:n.kind==='asset-need'?n.data.capabilityId:null;
  const cap=capFor(focus);
  const providers=model.compositions.filter(c=>c.provides===(cap||focus.id));
  const needsFor=c=>{
    const contexts=new Set(model.compositions.filter(d=>d.provides===c).flatMap(d=>[...d.assetIds,...(d.illustratedByAssetIds||[])]));
    return plan.project.assetRequirements.filter(n=>n.capabilityId===c||contexts.has(n.id)||plan.project.authoringMappings.some(m=>m.assetId===n.id&&m.capabilityIds.includes(c)));
  };
  function descend(c,visited=new Set()){
    if(!c||visited.has(c))return visited;visited.add(c);
    for(const design of model.compositions.filter(d=>d.provides===c))for(const p of design.parts)descend(p.capability,visited);
    return visited;
  }
  const relevantCaps=state.scope==='need'?new Set(cap?[cap]:[]):descend(cap);
  const relevantNeeds=new Set([...relevantCaps].flatMap(c=>needsFor(c).map(n=>n.id)));
  if(focus.kind==='asset-need')relevantNeeds.add(focus.id);
  const work=plan.project.workItems.filter(w=>relevantNeeds.has(w.requirement.id)||w.id===focus.id);
  let explanation='';
  if(state.scope==='shared'){
    const contract=workspace.catalog.contracts.find(c=>c.id===cap);
    const needs=contract?[{id:'view-query',capabilityRef:{id:contract.id,revision:contract.revision},requiredQualifiers:{planningFormat:plan.project.planningFormat}}]:project.entry.capabilityNeeds;
    const query={...workspace,projects:workspace.projects.map(p=>({...p,entry:{...p.entry,capabilityNeeds:p.entry.id===project.entry.id?needs:[]}}))};
    const matches=resolveCapabilityNeeds(query);
    for(const match of matches)for(const offer of match.candidates){
      const origin=workspace.projects.find(p=>p.entry.id===offer.projectId),composition=origin.model.compositions.find(c=>c.id===offer.compositionId);
      const id=origin.entry.id===project.entry.id?composition.id:`shared:${origin.entry.id}:${composition.id}`;
      candidates.set(id,{id,sourceId:composition.id,projectId:origin.entry.id,label:composition.label,kind:'composition',memberIds:[composition.id],status:offer.compatibility,offer});
      links.push({id:`shared:${id}`,from:focus.id,to:id,label:`${match.capabilityRef.id} · ${offer.compatibility}`,witnessNodeIds:[composition.id],witnessEdgeIds:[],kind:'contract-candidate'});
    }
    explanation='Shared contract candidates; a matching design does not establish a working implementation.';
  }else if(state.role==='worker'){
    if(focus.kind==='work'){
      add(focus.data.requirement.id,'Contributes to',[focus.id,focus.data.requirement.id]);
      if(focus.data.routes.length>1){
        for(const r of focus.data.routes)add(`route:${focus.id}:${r.id}`,'Alternative route',[focus.id,`route:${focus.id}:${r.id}`]);
      }else for(const r of focus.data.routes){
        const routeId=`route:${focus.id}:${r.id}`;
        for(const input of r.inputIds)add(`input:${input}`,'Requires input',[focus.id,routeId,`input:${input}`]);
        for(const tool of r.tools)add(`tool:${tool}`,'Production tool',[focus.id,routeId,`tool:${tool}`]);
        if(state.scale==='wiring')for(const c of [...r.personCapabilities,...r.toolCapabilities])add(c,'Route requirement',[focus.id,routeId,c]);
      }
    }else{
      const rank={startable:0,unverified:1,blocked:2,'not-applicable':3};
      work.sort((a,b)=>(rank[resultFor(a.id)?.state]??4)-(rank[resultFor(b.id)?.state]??4));
      for(const w of work)add(w.id,'Work on this need',[w.id,w.requirement.id,...relevantCaps]);
      if(!work.length)for(const id of relevantNeeds)add(id,'Need without linked work',[id,...relevantCaps]);
    }
    explanation='Work linked to this focus and its supporting capabilities. Readiness is not an assignment or completion promise.';
  }else if(state.scope==='need'){
    for(const id of relevantNeeds){add(id,'Implementation need',[id,cap]);const n=index.get(id);if(n)add(n.data.projectRequirementId,'Serves requirement',[id,n.data.projectRequirementId]);}
    for(const w of work)add(w.id,'Linked work',[w.id,w.requirement.id]);
    explanation='Only the recorded needs and work for this subject; supporting capabilities remain in Project scope.';
  }else if(state.scale==='wiring'){
    const designs=focus.kind==='composition'?[model.compositions.find(c=>c.id===focus.id)].filter(Boolean):providers;
    for(const c of designs){
      add(c.id,'Candidate design',[cap,c.id]);
      for(const p of c.parts){
        const partId=`${c.id}:part:${p.id}`;
        add(partId,'Required part',[c.id,partId,p.capability],{label:p.id.replaceAll('-',' ')});
      }
      for(const e of graph.edges.filter(e=>e.kind==='connects-from'&&e.from.startsWith(c.id+':connection:')))add(e.from,'Connection contract',[cap,c.id,e.from,e.to]);
      if(state.role==='squirrel')for(const p of c.parts)add(p.capability,'Part capability',[c.id,`${c.id}:part:${p.id}`,p.capability]);
    }
    if(!designs.length)for(const e of graph.edges.filter(e=>e.from===focus.id||e.to===focus.id)){
      const id=e.from===focus.id?e.to:e.from,n=index.get(id);
      if(n&&!['source-record','evaluation','evaluated-route','evaluated-work','lens','scope','role'].includes(n.kind))add(id,e.kind.replaceAll('-',' '),[e.from,e.to]);
    }
    explanation='Composition parts and explicit connection contracts. Designs and verified behavior remain separate.';
  }else{
    if(focus.kind==='composition'){
      const c=model.compositions.find(c=>c.id===focus.id);
      if(c){add(c.provides,'Provides',[c.id,c.provides]);for(const p of c.parts)add(p.capability,Object.hasOwn(p,'when')?'Conditional support':'Required together',[c.id,`${c.id}:part:${p.id}`,p.capability],Object.hasOwn(p,'when')?{contextCondition:p.when,status:'conditional'}:{});}
    }else if(providers.length===1&&state.role==='director'){
      const c=providers[0];for(const p of c.parts)add(p.capability,Object.hasOwn(p,'when')?'Conditional support':'Supporting capability',[focus.id,c.id,`${c.id}:part:${p.id}`,p.capability],Object.hasOwn(p,'when')?{contextCondition:p.when,status:'conditional'}:{});
    }else for(const c of providers)add(c.id,providers.length>1?'Alternative design':'Candidate design',[focus.id,c.id]);
    if(state.role==='squirrel'){
      for(const n of needsFor(cap))add(n.id,'Implementation need',[n.id,cap]);
      for(const evidence of model.sourceIds)add(evidence,'Model evidence',[evidence,'record:model']);
    }
    if(!candidates.size){
      for(const n of needsFor(cap))add(n.id,'Implementation need',[n.id,cap]);
      for(const w of work)add(w.id,'Linked work',[w.id,w.requirement.id,cap]);
      for(const c of model.compositions.filter(c=>c.parts.some(p=>p.capability===cap)))add(c.provides,'Used by composition',[c.id,cap,c.provides]);
      if(focus.kind==='work')add(focus.data.requirement.id,'Contributes to',[focus.id,focus.data.requirement.id]);
    }
    explanation='A capability boundary can stand for a connected composition. Alternative designs are shown separately.';
  }
  const all=[...candidates.values()],truncated=all.length>maxNodes-1,keep=truncated?maxNodes-2:maxNodes-1;
  const visible=all.slice(0,keep),hidden=all.slice(keep);
  if(hidden.length)visible.push({id:'view:more',label:`${hidden.length} more`,kind:'group',status:'outside-bound',memberIds:hidden.map(n=>n.id),members:hidden});
  const ids=new Set([focus.id,...visible.map(n=>n.id)]),edges=links.filter(e=>ids.has(e.from)&&ids.has(e.to));
  if(hidden.length)edges.push({id:'view:boundary',from:focus.id,to:'view:more',label:'Additional neighbors outside this bound',kind:'view-boundary',witnessNodeIds:[],witnessEdgeIds:[]});
  const represented=new Set([focus.id,...visible.filter(n=>n.projectId===project.entry.id).flatMap(n=>n.memberIds)]);
  const boundary=graph.edges.filter(e=>represented.has(e.from)!==represented.has(e.to)).map(e=>({id:e.id,from:e.from,to:e.to,kind:e.kind}));
  return {version:VIEW_VERSION,focusId:focus.id,nodes:[center,...visible],edges,explanation,
    disclosure:{visibleNodes:visible.length+1,totalProjectNodes:graph.nodes.length,projectNodesOutsideView:graph.nodes.length-represented.size,
      additionalNeighbors:hidden.length,boundaryConnections:boundary.length,maxNodes},boundary};
}

export function layoutFocus(nodes,width,height){
  const compact=width<750||height<430,w=Math.max(width,280),h=Math.max(height,300),usable=h-62,center={x:w*.5,y:62+usable*.5};
  const peers=nodes.filter(n=>!n.center),slots=peers.length;
  return nodes.map(n=>{
    if(n.center)return {...n,x:center.x,y:center.y,w:compact?154:190,h:78};
    const i=peers.indexOf(n);let x,y;
    if(compact){const positions=[[.24,.15],[.76,.15],[.24,.85],[.76,.85]],position=positions[i%4];x=position[0]*w;y=62+position[1]*usable;}
    else{const angle=-Math.PI/2+i*2*Math.PI/Math.max(slots,1);x=center.x+Math.cos(angle)*Math.max(135,(w-230)*.43);y=center.y+Math.sin(angle)*Math.max(85,(usable-90)*.4);}
    return {...n,x,y,w:compact?142:176,h:68};
  });
}
