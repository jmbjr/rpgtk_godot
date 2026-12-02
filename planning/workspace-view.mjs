import {createCapabilityEditor} from './capability-editor.mjs?v=authoring-1';
import {withEditGraph} from './capability-authoring.mjs?v=authoring-1';
import {createCompositionCanvas} from './composition-canvas.mjs?v=authoring-1';
import {completionLabel,COMPOSITION_COLORS,withCompositionStatusGraph} from './composition-overview.mjs?v=authoring-1';
import {capabilityAssessment,inventoryRows,inventorySummary,implementationLabel,withInventoryGraph} from './capability-inventory.mjs?v=authoring-1';
import {readWorkspace} from './workspace.mjs?v=authoring-1';
import {buildCapabilityGraph} from './capability-graph.mjs?v=authoring-1';
import {derivePlan} from './feasibility.mjs?v=authoring-1';
import {rootFocus,projectFocus,layoutFocus,saveView,restoreView,validateView,viewFingerprint} from './focus-view.mjs?v=authoring-1';
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short=(text,max=160)=>{const s=String(text||'').replace(/`/g,'');return s.length>max?s.slice(0,max-1)+'…':s;};
const statusLabel=x=>({definition:'Definition', 'candidate-design':'Candidate design',startable:'Can start',blocked:'Blocked',unverified:'Unverified','not-applicable':'Excluded','matches-contract':'Contract matches','outside-bound':'View boundary','available-input':'Input available','missing-input':'Input missing','access-available':'Tool access available','no-variant':'No submission recorded'}[x]||String(x||'Recorded').replaceAll('-',' '));
const kindLabel=x=>({'asset-need':'Need','composition-part':'Part','connection-contract':'Connection','production-route':'Route','project-requirement':'Requirement'}[x]||x);
let workspace,project,graph,state,baseProjects,projection,tab='outcome',selectedLink=null,extraSelection=null;
let trail=[],trailIndex=-1;
const sessions=new Map(),graphs=new Map();
let overview=null;const compositionCanvas=createCompositionCanvas($('graph'),()=>state?.mode==='overview');
const graphFor=p=>withEditGraph(withCompositionStatusGraph(withInventoryGraph(buildCapabilityGraph(p.plan,p.model,{modelSha256:p.modelSha256,manifestSha256:p.plan.fingerprints.manifest}),p),p),p,baseProjects.get(p.entry.id));
const editor=createCapabilityEditor({getProject:()=>project,getState:()=>state,getBase:()=>baseProjects.get(project.entry.id),notify,onProject:async(p,selected)=>{if(project!==p){project=p;workspace.projects[workspace.projects.findIndex(x=>x.entry.id===p.entry.id)]=p;graph=graphFor(p);graphs.set(p.entry.id,graph);}if(selected){state.selectedId=graph.nodes.some(n=>n.id===selected)?selected:rootFocus(project);document.body.classList.add('inspector-open');}if(!graph.nodes.some(n=>n.id===state.focusId))state.focusId=rootFocus(project);if(!graph.nodes.some(n=>n.id===state.selectedId))state.selectedId=rootFocus(project);selectedLink=null;extraSelection=null;remember();render();}});
const currentNode=()=>graph.nodes.find(n=>n.id===state.selectedId);
const evaluation=()=>derivePlan(project.plan,project.plan.scenarios.scenarios.find(s=>s.id===state.scenarioId));
const defaults=p=>({role:'director',scale:'outcomes',scope:'project',focusId:rootFocus(p),selectedId:rootFocus(p),scenarioId:p.plan.scenarios.scenarios[0].id,mode:'overview',inventoryQuery:'',inventoryStatus:'all',allRoles:false});
function closeTools(){$('tools').hidden=true;$('tools-toggle').setAttribute('aria-expanded','false');}
function notify(message=''){const notice=$('notice');notice.replaceChildren();if(!message)return;const text=document.createElement('span'),close=document.createElement('button');text.textContent=message;close.type='button';close.textContent='×';close.setAttribute('aria-label','Dismiss notice');close.onclick=()=>notify();notice.append(text,close);}
function encodeState(){const u=new URL(location.href);for(const [k,v] of Object.entries({project:project.entry.id,role:state.role,scale:state.scale,scope:state.scope,focus:state.focusId,selected:state.selectedId,scenario:state.scenarioId,mode:state.mode||'overview',q:state.inventoryQuery||'',status:state.inventoryStatus||'all',all:state.allRoles?'true':'false',archived:state.showArchived?'true':'false'}))u.searchParams.set(k,v);return u;}
function persist(){
  if(!project||!state)return;
  const record=saveView(project,state);sessions.set(project.entry.id,record);
  try{localStorage.setItem('rpgtk.view.'+project.entry.id,JSON.stringify(record));}catch{/* A blocked storage policy still permits URL/export navigation. */}
}
function remember(){
  const value={projectId:project.entry.id,state:structuredClone(state)};
  if(JSON.stringify(trail[trailIndex])!==JSON.stringify(value)){trail=trail.slice(0,trailIndex+1);trail.push(value);if(trail.length>50)trail.shift();trailIndex=trail.length-1;}
  history.replaceState(null,'',encodeState());persist();
}
async function setProject(id,{restored=null,rememberState=true}={}){
  if(project)persist();
  project=await editor.load(baseProjects.get(id));if(!project)throw Error('Project is not registered in this workspace.');
  workspace.projects[workspace.projects.findIndex(p=>p.entry.id===id)]=project;graph=graphFor(project);graphs.set(id,graph);state=defaults(project);selectedLink=null;extraSelection=null;tab='outcome';
  let saved=restored||sessions.get(id);
  if(!saved)try{saved=JSON.parse(localStorage.getItem('rpgtk.view.'+id));}catch{/* Ignore unavailable storage. */}
  if(saved)try{state=restoreView(project,graph,saved);}catch(e){notify('Saved context could not be restored; showing the current project. '+e.message);}
  state.editSelection=[];editor.resetSelection();$('project-picker').value=id;
  $('lifecycle').textContent=project.entry.state==='active'?'Active':'On hold · reference';
  $('scenario').innerHTML=project.plan.scenarios.scenarios.map(s=>`<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('');
  $('scenario-lab').href=new URL('director.html?project='+encodeURIComponent(project.manifestURL),import.meta.url).href;
  $('scenario-lab-mobile').href=$('scenario-lab').href;
  $('source-context').textContent=project.entry.state==='on-hold'?'On hold · eligibility is reference only':'Pinned project records';
  document.title=project.entry.title+' · RPG Studio';
  tab=state.mode==='graph'?'outcome':'use';
  if(rememberState)remember();render();
}
function change(values,{focus=false}={}){
  const candidate={...state,...values};if(focus)candidate.selectedId=candidate.focusId;
  try{validateView(project,graph,candidate);}catch(error){notify(error.message);return;}
  selectedLink=null;extraSelection=null;notify();state=candidate;if(focus)tab='outcome';remember();render();
}
async function travel(delta){
  const next=trailIndex+delta;if(next<0||next>=trail.length)return;
  persist();trailIndex=next;const entry=trail[next];
  await setProject(entry.projectId,{restored:saveView(workspace.projects.find(p=>p.entry.id===entry.projectId),entry.state),rememberState:false});
  history.replaceState(null,'',encodeState());persist();render();
}
function splitLabel(text,max=23){
  const words=short(text,max*2).split(/\s+/),lines=[''];
  for(const word of words){let i=lines.length-1;if((lines[i]+' '+word).trim().length>max&&i===0)lines.push(word);else lines[i]=(lines[i]+' '+word).trim();}
  return lines.slice(0,2).map(s=>short(s,max));
}
function drawGraph(){
  if(!projection)return;
  if((state.mode||'overview')==='capabilities'){renderInventory();return;}
  if((state.mode||'overview')==='overview'){renderComposition();return;}
  const box=$('canvas-area').getBoundingClientRect(),width=Math.max(280,box.width),height=Math.max(300,box.height);
  const max=width<750||height<430?5:width<950?7:10;
  projection=projectFocus(workspace,project,graph,evaluation(),state,{maxNodes:max});
  const nodes=layoutFocus(projection.nodes,width,height),byId=new Map(nodes.map(n=>[n.id,n]));
  $('graph').setAttribute('viewBox',`0 0 ${width} ${height}`);
  const paths=projection.edges.map((e,i)=>{
    const a=byId.get(e.from),b=byId.get(e.to);if(!a||!b)return '';
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
    const x1=a.x+dx/d*Math.min(a.w*.4,70),y1=a.y+dy/d*30,x2=b.x-dx/d*Math.min(b.w*.4,60),y2=b.y-dy/d*27;
    const path=`M ${x1} ${y1} Q ${(x1+x2)/2-dy*.1} ${(y1+y2)/2+dx*.1} ${x2} ${y2}`;
    return `<path class="edge ${e.kind==='view-boundary'?'boundary':''}" d="${path}"/><path class="edge-hit" d="${path}" tabindex="0" role="button" aria-label="Inspect connection: ${esc(e.label)}" data-edge="${i}"><title>${esc(e.label)}</title></path>`;
  }).join('');
  const activeId=document.activeElement?.dataset?.node;
  $('graph').innerHTML=`<g aria-label="Connections">${paths}</g><g aria-label="Visible subjects">${nodes.map(n=>{
    const lines=splitLabel(n.label,Math.floor((n.w-24)/7)),selected=n.id===(extraSelection||state.selectedId)||state.editSelection?.includes(n.id)||!extraSelection&&n.kind==='group'&&n.memberIds.includes(state.selectedId);
    return `<g class="node ${n.center?'center':''} ${selected?'selected':''}" data-kind="${esc(n.kind)}" data-node="${esc(n.id)}" role="button" tabindex="0" aria-label="Inspect ${esc(n.label)}" aria-pressed="${selected}" transform="translate(${n.x-n.w/2},${n.y-n.h/2})"><rect width="${n.w}" height="${n.h}" rx="${n.center?15:9}"/><text class="node-kind" x="12" y="15">${esc(n.center?'FOCUS · '+kindLabel(n.kind):kindLabel(n.kind))}</text><text class="node-label" x="12" y="33">${lines.map((l,i)=>`<tspan x="12" dy="${i?14:0}">${esc(l)}</tspan>`).join('')}</text><text class="node-status" x="12" y="${n.h-8}">${esc(n.kind==='group'?'Inspect hidden neighbors':n.kind==='capability'?'Implementation: '+implementationLabel(capabilityAssessment(project,n.id).status):statusLabel(n.status))}</text></g>`;
  }).join('')}</g>`;
  if(activeId)[...$('graph').querySelectorAll('[data-node]')].find(n=>n.dataset.node===activeId)?.focus({preventScroll:true});
  const d=projection.disclosure;
  $('view-count').textContent=`${d.visibleNodes} shown · ${d.projectNodesOutsideView} outside this view`;
  $('bound-status').textContent=d.additionalNeighbors?`${d.additionalNeighbors} additional neighbors grouped`:`${d.boundaryConnections} boundary connections`;
  $('empty-view').textContent=projection.nodes.length===1?'No recorded neighbors match this perspective. Change scope or inspect the source evidence.':'';
}

function renderComposition(){
  overview=compositionCanvas.render(project,state,project.plan.scenarios.scenarios.find(s=>s.id===state.scenarioId),$('canvas-area').getBoundingClientRect());
  projection={...overview,explanation:'Prerequisite arrows point toward the final product. Completion and acceptance are separate from implementation assessments.'};
  $('focus-heading').textContent=project.entry.title+' composition';$('focus-caption').textContent=`${overview.nodes.filter(n=>n.kind!=='decomposition-request').length} capabilities · ${overview.nodes.filter(n=>n.kind==='decomposition-request').length} requests · ${state.allRoles?'all project':'full role view'} · arrows support the product`;
  $('overview-all').setAttribute('aria-pressed',!!state.allRoles);
  $('overview-legend').innerHTML=Object.entries(COMPOSITION_COLORS).map(([s,c])=>`<span><i style="background:${c}" aria-hidden="true"></i>${esc(({blocked:'Blocked',workable:'Can work',accepted:'Accepted',claimed:'Claimed',orphan:'Orphan'})[s])} <strong>${overview.counts?.[s]||0}</strong></span>`).join('')+`<small>${overview.sourceCurrent?'Exact completion / acceptance records':'Completion records missing or stale'} · drag to pan; pinch or use + / − to zoom</small>`;
  $('view-count').textContent=`${overview.nodes.length} shown · ${overview.totalCapabilities||0} project capabilities`;$('bound-status').textContent=`${overview.counts?.orphan||0} orphans · no role-view node cap`;
  $('empty-view').textContent=overview.unavailable||'';
}
function compositionStatusDetails(id){
 const n=overview?.nodes.find(n=>n.id===id);if(!n)return '';
 const blockers=[...new Set(n.blocking.map(b=>b.id))],evidence=n.claim?`<p>Claim by ${esc(n.claim.by)} · ${esc(n.claim.result.id)} @ ${n.claim.result.revision}</p>${n.claim.evidence.map(e=>`<p class="mono">${esc(e)}</p>`).join('')}`:'<p>No current completion claim is recorded.</p>';
 return `<section class="completion-details"><h2>Product composition status</h2><p><strong>${esc(completionLabel(n.state))}</strong> · ${n.orphan?'No recorded composition path reaches the product; this may be a missing connection.':n.accepted?'The exact result is accepted and its prerequisites are complete and accepted.':n.claimed?'Work is claimed complete; it is not currently accepted for this product.':n.ready?'All recorded required prerequisites are complete and accepted, or no prerequisites are recorded. This node is unfinished.':'At least one required prerequisite is not complete and accepted, or its condition is unresolved.'}</p>${n.outsidePrerequisiteIds.length?`<p>${n.outsidePrerequisiteIds.length} prerequisites are outside this role view; they still participate in the status calculation.</p>`:''}${blockers.length?'<h2>Unaccepted / unresolved prerequisites</h2>'+blockers.map(id=>itemButton(id,graph.nodes.find(n=>n.id===id)?.label||id,n.blocking.find(b=>b.id===id).reason)).join(''):''}${n.designResults.length>1?'<p>Alternative compositions are OR choices; prerequisites inside one choice are required together.</p>':''}${n.acceptanceBlocked?'<p>Recorded acceptance cannot make this node green while required prerequisites remain unaccepted.</p>':''}<h2>Completion evidence</h2>${evidence}${n.decision?`<p>Latest decision for this target: ${esc(n.decision.decision)} by ${esc(n.decision.by)}${n.exactDecision?'':' · stale or different result'}</p>${n.decision.evidence.map(e=>`<p class="mono">${esc(e)}</p>`).join('')}`:''}<p class="hint">White is prerequisite clearance, not an assignment or a general claim of production readiness. Available/Partial implementation assessments remain below.</p></section>`;
}
function renderInventory(){
  const keyboardSelection=document.activeElement?.dataset?.capability;
  const all=inventoryRows(project,state.role,{allRoles:true,showArchived:!!state.showArchived}),roleRows=all.filter(r=>r.relevant),rows=inventoryRows(project,state.role,{allRoles:state.allRoles,query:state.inventoryQuery||'',status:state.inventoryStatus||'all',showArchived:!!state.showArchived}),totals=inventorySummary(state.allRoles?all:roleRows);
  $('focus-heading').textContent=project.entry.title+' capabilities';
  $('focus-caption').textContent=`${roleRows.length} relevant to this role · ${all.length} in project`;
  $('inventory-summary').innerHTML=Object.entries(totals).map(([status,n])=>`<button data-inventory-filter="${status}" aria-pressed="${state.inventoryStatus===status}"><strong>${n}</strong><span class="badge" data-status="${status}">${implementationLabel(status)}</span></button>`).join('');
  $('inventory-query').value=state.inventoryQuery||'';$('inventory-status').value=state.inventoryStatus||'all';$('inventory-all').checked=!!state.allRoles;
  $('inventory-context').textContent=project.inventory&&!project.inventory.sourceCurrent?'Assessment source pins are stale; all implementation status is Not assessed.':project.inventory?'Implementation assessment, not scenario readiness or owner acceptance. Select a row for usage and gaps.':'No implementation inventory is recorded for this project. All definitions remain visible as Not assessed.';
  $('inventory-list').innerHTML=rows.length?rows.map(r=>{
    const parents=r.parents.map(id=>graph.nodes.find(n=>n.id===id)?.label||id).join(' / '),a=r.assessment;
    return `<button class="capability-row" data-capability="${esc(r.id)}" aria-pressed="${state.selectedId===r.id}"><span class="capability-identity"><strong>${esc(r.label)}</strong><small>${esc(parents?'↳ '+parents:r.kind==='studio-architecture'?'Project outcome':'Contributor / infrastructure support')}</small></span><span class="badge" data-status="${a.status}">${implementationLabel(a.status)}</span><span class="capability-summary">${esc(a.summary)}</span><span class="row-arrow" aria-hidden="true">→</span></button>`;
  }).join(''):'<p class="inventory-empty">No capabilities match these filters. Clear the search, choose All statuses, or enable All project.</p>';
  if(keyboardSelection)[...$('inventory-list').querySelectorAll('[data-capability]')].find(n=>n.dataset.capability===keyboardSelection)?.focus({preventScroll:true});
  $('view-count').textContent=`${rows.length} shown · ${all.length} project capabilities`;
  $('bound-status').textContent=`${all.length-roleRows.length} outside role relevance`;
  $('empty-view').textContent='';
}
function renderAssessmentEvidence(a){
  if(!a.evidence.length)return '<h2>Implementation assessment</h2><p>No current implementation evidence is recorded.</p>';
  return `<h2>Implementation assessment</h2><p class="hint">${esc(a.assessedBy)} · ${esc(a.assessedOn)}. Evidence files are fingerprinted and checked by repository CI; listing a check is not a claim of owner acceptance.</p>`+a.evidence.map(e=>`<div class="source-block"><strong>${esc(e.kind)} · ${esc(e.label)}</strong><br>${esc(e.path)}<br><span class="mono">${esc(e.sha256)}</span></div>`).join('');
}
function renderCapabilityUse(node,a){
  const actions=a.actions.map((action,i)=>`<button class="item primary capability-action" data-capability-action="${esc(node.id)}" data-action-index="${i}">${esc(action.label)}</button>`).join('');
  return `${state.mode==='overview'?`<h2>Implementation support</h2><p class="badge" data-status="${a.status}">${implementationLabel(a.status)}</p>`:''}<h2>Can I use this?</h2><p>${esc(a.summary)}</p>${actions||'<p class="hint">No working Studio entry point is assessed for this capability.</p>'}<h2>How to use it now</h2><ol class="usage-steps">${a.steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol><h2>Limits / missing behavior</h2><p>${esc(a.limit)}</p><h2>Perspective relevance</h2><p>${esc(a.roles.map(r=>({director:'Director',worker:'Worker Bee',squirrel:'Data Squirrel'}[r])).join(', '))}. ${esc(a.roleReason)}</p><p class="hint">Implementation status is a source-owned assessment. Work readiness, candidate designs, observed checks and accepted results remain separate.</p>`;
}
function runCapabilityAction(id,index){
  const a=capabilityAssessment(project,id).actions[index];if(!a)return;
  if(a.kind==='editor'){editor.open(a.editAction||null);return;}
  if(a.kind==='graph'){change({mode:'graph',focusId:a.focusId,selectedId:a.focusId,role:a.role||state.role,scale:a.scale,scope:a.scope},{focus:true});return;}
  if(a.kind==='inventory'){change({mode:'capabilities',inventoryQuery:'',inventoryStatus:'all',allRoles:false});tab='use';render();return;}
  if(a.kind==='scenario'){location.assign($('scenario-lab').href);return;}
  if(a.kind==='explorer'){location.assign(new URL('../index.html',import.meta.url).href);return;}
  if(a.kind==='projects'){$('project-picker').focus();notify('Choose a registered project above; each project retains its own context.');return;}
  if(a.kind==='views'){$('tools').hidden=false;$('tools-toggle').setAttribute('aria-expanded','true');$('save-view').focus();}
}
document.querySelectorAll('button[data-mode]').forEach(b=>b.onclick=()=>{if(b.dataset.mode==='capabilities')editor.stopSelecting();change({mode:b.dataset.mode});tab=b.dataset.mode==='capabilities'?'use':'outcome';render();});
$('inventory-query').oninput=e=>change({inventoryQuery:e.target.value});
$('inventory-status').onchange=e=>change({inventoryStatus:e.target.value});
$('inventory-all').onchange=e=>change({allRoles:e.target.checked});
$('inventory-summary').onclick=e=>{const b=e.target.closest('[data-inventory-filter]');if(b)change({inventoryStatus:state.inventoryStatus===b.dataset.inventoryFilter?'all':b.dataset.inventoryFilter});};
$('inventory-export').onclick=()=>{
 const rows=inventoryRows(project,state.role,{allRoles:true}),record={format:'rpgtk-capability-status-snapshot',version:1,projectId:project.entry.id,sourceFingerprints:viewFingerprint(project),role:state.role,meaning:'Full project inventory; maintainer assessments, not completed work, owner acceptance or a schedule.',capabilities:rows};
 const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=project.entry.id+'.capabilities.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);
};

function itemButton(id,label,sub='') {return `<button class="item" data-inspect="${esc(id)}">${esc(label)}${sub?`<small>${esc(sub)}</small>`:''}</button>`;}
function sourceBlock(p){return `<div class="source-block"><strong>${esc(p.authority||'Recorded source')}</strong><br>${esc(p.record)} ${esc(p.pointer||'/')}<br><span class="mono">${esc(p.sha256||'Derived from the selected source records')}</span></div>`;}
function renderInspector(){
  let viewNode=(projection.nodes||[]).find(n=>n.id===(extraSelection||state.selectedId)),node=extraSelection?null:currentNode();
  if(extraSelection&&!viewNode){extraSelection=null;node=currentNode();}
  if(selectedLink){
    $('selected-kind').textContent=selectedLink.kind==='view-boundary'?'View boundary':'Connection';$('selected-title').textContent=selectedLink.label;
    $('selected-status').textContent=selectedLink.kind==='contract-candidate'?'Candidate contract match':'Witnessed presentation';
    $('selected-status').dataset.status='recorded';
    $('focus-selected').disabled=true;
    $('inspector-body').innerHTML=`<p>${esc(selectedLink.kind==='view-boundary'?'Additional neighbors are available through the grouped node. This is a view bound, not a technical dependency.':'This link summarizes recorded relationships. Inspect its supporting nodes to see the composition or source contract.')}</p><h2>Supporting records</h2>${selectedLink.witnessNodeIds.map(id=>{const n=graph.nodes.find(n=>n.id===id);return n?itemButton(id,n.label,n.kind):`<p class="mono">${esc(id)}</p>`;}).join('')}<p class="hint">${selectedLink.witnessEdgeIds.length} source relationships support this presentation.</p>`;
    return;
  }
  if(viewNode?.kind==='group'){
    $('selected-kind').textContent='View boundary';$('selected-title').textContent=viewNode.label;$('selected-status').textContent='Omitted by node bound';$('selected-status').dataset.status='recorded';$('focus-selected').disabled=true;
    $('inspector-body').innerHTML='<p>These neighbors remain in the data. Select one to inspect it, then open its neighborhood.</p>'+viewNode.members.map(n=>itemButton(n.id,n.label,n.kind)).join('');return;
  }
  if(!node&&viewNode?.offer){
    const origin=workspace.projects.find(p=>p.entry.id===viewNode.projectId),c=origin.model.compositions.find(c=>c.id===viewNode.sourceId);
    $('selected-kind').textContent='Shared candidate';$('selected-title').textContent=c.label;$('selected-status').textContent=statusLabel(viewNode.offer.compatibility);$('selected-status').dataset.status='recorded';$('focus-selected').disabled=true;
    $('inspector-body').innerHTML=`<p>${esc(origin.entry.title)} · ${esc(origin.entry.state)}</p><h2>Provides</h2><p>${esc(c.provides)}@${c.contractRef.revision}</p><p>${esc(viewNode.offer.reasons.join(' '))}</p><p>${esc(viewNode.offer.unknown.join(' '))}</p><p class="hint">Candidate design; no working implementation or fulfillment is inferred.</p><button class="primary" data-open-project="${esc(origin.entry.id)}" data-focus="${esc(c.provides)}">Open in its project</button>`;return;
  }
  if(!node)return;
  const data=node.data,e=evaluation(),work=e.results.find(w=>w.id===node.id),status=work?.state||viewNode?.status||(node.kind==='composition'?'candidate-design':node.kind==='capability'?'definition':data.status||node.kind);
  $('selected-kind').textContent=kindLabel(node.kind);$('selected-title').textContent=node.label;
  const implementation=node.kind==='capability'?capabilityAssessment(project,node.id):null;
  const completion=state.mode==='overview'&&overview?.nodes.find(n=>n.id===node.id);
  $('selected-status').textContent=completion?completionLabel(completion.state):implementation?'Implementation: '+implementationLabel(implementation.status):statusLabel(status);$('selected-status').dataset.status=completion?.state||implementation?.status||status;
  if(completion?.product)$('selected-title').textContent=project.entry.title;
  $('focus-selected').textContent=state.mode==='capabilities'?'Explore connections':'Open neighborhood';
  $('focus-selected').disabled=state.mode==='graph'&&node.id===state.focusId;
  let content='';
  if(tab==='use'){
    content=implementation?renderCapabilityUse(node,implementation):'<p>Select a capability to see its implementation status and usage instructions. Work readiness is available separately in Work.</p>';
  }else if(tab==='evidence'){
    content=`<h2>Identity</h2><p class="mono">${esc(node.id)}</p>${data.contractRef?`<h2>Capability contract</h2><p class="mono">${esc(data.contractRef.id)}@${data.contractRef.revision}<br>${esc(JSON.stringify(data.qualifiers))}</p>`:''}<h2>Source evidence</h2>${node.provenance.map(sourceBlock).join('')}${implementation?renderAssessmentEvidence(implementation):''}<p class="hint">Definitions, candidate designs, scenario assumptions and observed results are separate facts.</p>`;
  }else if(tab==='work'){
    const needs=new Set([node.id]);if(data.requirement)needs.add(data.requirement.id);
    for(const n of project.plan.project.assetRequirements)if(n.capabilityId===node.id)needs.add(n.id);
    const tasks=e.results.filter(w=>needs.has(w.requirement.id)||w.id===node.id);
    content=tasks.length?tasks.map(w=>itemButton(w.id,w.title,statusLabel(w.state))).join(''):'<p>No work is linked directly to this subject. Worker Bee mode includes work on its supporting capabilities.</p>';
    if(work){content+=`<h2>Brief / completion check</h2><p>${esc(work.brief)}</p>${work.acceptance!==work.brief?`<h2>Acceptance</h2><p>${esc(work.acceptance)}</p>`:''}`;
      for(const r of work.routes)content+=`<h2>${esc(r.label)}</h2><p>${esc(statusLabel(r.state))}</p><ul>${[...r.missing,...r.unknown].map(x=>`<li>${esc(x)}</li>`).join('')||'<li>No recorded route blockers under these assumptions.</li>'}</ul>`;
    }
  }else{
    const outcome=data.outcome||data.brief||data.description||data.constraints||data.contract||data.summary||data.reason||data.support||data.notes||data.scope||data.label||node.label;
    content=`<h2>${work?'Contribution':'Outcome / meaning'}</h2><p>${esc(outcome)}</p>`;
    const design=project.model.compositions.find(c=>c.provides===node.id),combined=data.acceptance?.includes('arch:acceptance:')&&design;
    const acceptance=combined?design.acceptance.replace(/^a\d+(?:\/a\d+)*;\s*/,''):data.acceptance;
    if(acceptance&&acceptance!==outcome)content+=`<h2>${combined?'Composition acceptance':'Acceptance'}</h2><p>${esc(acceptance)}</p>`;
    if(data.provides)content+=`<h2>Provides</h2>${itemButton(data.provides,graph.nodes.find(n=>n.id===data.provides)?.label||data.provides,'Candidate composition')}`;
    if(data.parts)content+=`<h2>Required together</h2>${data.parts.map(p=>itemButton(p.capability,graph.nodes.find(n=>n.id===p.capability)?.label||p.capability,p.when?'Conditional part':'Supporting capability')).join('')}`;
    if(data.capability)content+=itemButton(data.capability,'Inspect the required capability',data.capability);
    if(data.when)content+=`<h2>Condition</h2><p class="mono">${esc(JSON.stringify(data.when))}</p><p class="hint">An unknown condition remains unresolved.</p>`;
    if(viewNode&&Object.hasOwn(viewNode,'contextCondition'))content+=`<h2>Condition in this composition</h2><p class="mono">${esc(JSON.stringify(viewNode.contextCondition))}</p><p class="hint">This is a per-use condition, not a universal prerequisite of the capability.</p>`;
    if(data.requirement)content+=itemButton(data.requirement.id,'Originating need',data.requirement.id+'@'+data.requirement.revision);
    if(work)content+='<p class="hint">Open Work for route blockers and completion checks. Creating/submitting a result is a separate workflow.</p>';
    if(node.id===state.focusId)content+=`<p class="hint">${esc(projection.explanation)}</p>`;
  }
  $('inspector-body').innerHTML=(state.mode==='overview'?compositionStatusDetails(node.id):'')+content;
}
function render(){
  if(!state)return;
  const mode=state.mode||'overview';document.body.dataset.mode=mode;
  $('capability-inventory').hidden=mode!=='capabilities';$('graph').hidden=mode==='capabilities';$('graph-controls').hidden=mode!=='graph';$('overview-legend').hidden=mode!=='overview';$('overview-camera').hidden=mode!=='overview';
  document.querySelectorAll('button[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  $('scenario').value=state.scenarioId;
  document.querySelectorAll('button[data-role]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.role===state.role));
  document.querySelectorAll('[data-scale]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.scale===state.scale));
  document.querySelectorAll('[data-scope]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.scope===state.scope));
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tab));
  const focus=graph.nodes.find(n=>n.id===state.focusId);$('focus-heading').textContent=focus.label;
  $('focus-caption').textContent=`${state.role==='worker'?'Work context':state.role==='squirrel'?'Investigation':'Outcome context'} · ${state.scale==='wiring'?'connections':'capability boundary'} · ${project.entry.title}`;
  $('back').disabled=trailIndex<=0;$('forward').disabled=trailIndex>=trail.length-1;$('home').disabled=state.focusId===rootFocus(project);
  $('graph').setAttribute('aria-label',`Focused graph: ${focus.label}`);
  $('canvas-area').dataset.focus=state.focusId;$('canvas-area').dataset.perspective=state.role;
  projection={nodes:[],edges:[]};drawGraph();renderInspector();editor.update();document.body.dataset.state='ready';
}
function inspect(id){
  const node=(projection.nodes||[]).find(n=>n.id===id);
  if(!node&&!graph.nodes.some(n=>n.id===id))return;
  selectedLink=null;tab=graph.nodes.find(n=>n.id===id)?.kind==='capability'?'use':'outcome';
  document.body.classList.add('inspector-open');
  if(node?.kind==='group'||node?.projectId!==undefined&&node.projectId!==project.entry.id){extraSelection=id;drawGraph();renderInspector();}
  else{extraSelection=null;state.selectedId=id;remember();render();}
  $('inspector-body').scrollTop=0;
}
async function activate(event){
  const use=event.target.closest('[data-capability-action]');if(use){runCapabilityAction(use.dataset.capabilityAction,Number(use.dataset.actionIndex));return;}
  const cap=event.target.closest('[data-capability]');if(cap){if(!editor.toggle(cap.dataset.capability))inspect(cap.dataset.capability);return;}
  const oe=event.target.closest('[data-overview-edge]');if(oe&&state.mode==='overview'){const edge=overview.edges[Number(oe.dataset.overviewEdge)],ids=[...new Set(edge.witnesses.flatMap(w=>[w.from,w.to,w.designId,w.designId?`${w.designId}:part:${w.partId}`:null,w.requestId]).filter(Boolean))];selectedLink={...edge,kind:'composition-dependency',label:'Prerequisite → supported capability',witnessNodeIds:ids,witnessEdgeIds:graph.edges.filter(e=>ids.includes(e.from)&&ids.includes(e.to)).map(e=>e.id)};document.body.classList.add('inspector-open');renderInspector();return;}
  const n=event.target.closest('[data-node]');if(n){if(!editor.toggle(n.dataset.node))inspect(n.dataset.node);return;}
  const edge=event.target.closest('[data-edge]');if(edge){selectedLink=projection.edges[Number(edge.dataset.edge)];document.body.classList.add('inspector-open');renderInspector();return;}
  const item=event.target.closest('[data-inspect]');if(item){inspect(item.dataset.inspect);return;}
  const jump=event.target.closest('[data-open-project]');if(jump){const perspective={role:state.role,scale:state.scale,scope:'project'};await setProject(jump.dataset.openProject,{rememberState:false});change({...perspective,focusId:jump.dataset.focus,selectedId:jump.dataset.focus},{focus:true});}
}
document.addEventListener('click',activate);
$('edit-archived').onclick=()=>change({showArchived:!state.showArchived});
$('overview-all').onclick=()=>change({allRoles:!state.allRoles});$('overview-fit').onclick=()=>compositionCanvas.fit();$('overview-selected').onclick=()=>compositionCanvas.centerOn(state.selectedId);$('overview-zoom-in').onclick=()=>compositionCanvas.zoom(1.3);$('overview-zoom-out').onclick=()=>compositionCanvas.zoom(1/1.3);
$('graph').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.closest('[data-node],[data-edge],[data-overview-edge]')){e.preventDefault();activate(e);}});
document.querySelectorAll('button[data-role]').forEach(b=>b.onclick=()=>change({role:b.dataset.role,selectedId:state.mode==='graph'?state.focusId:state.selectedId}));
document.querySelectorAll('[data-scale]').forEach(b=>b.onclick=()=>change({scale:b.dataset.scale,selectedId:state.focusId}));
document.querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>change({scope:b.dataset.scope,selectedId:state.focusId}));
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render();$('inspector-body').scrollTop=0;});
$('focus-selected').onclick=()=>{if(currentNode())change({mode:'graph',focusId:state.selectedId},{focus:true});};
$('back').onclick=()=>travel(-1);$('forward').onclick=()=>travel(1);$('home').onclick=()=>change({focusId:rootFocus(project)},{focus:true});
$('project-picker').onchange=async e=>{notify();await setProject(e.target.value);};
$('scenario').onchange=e=>{const scoped=[currentNode(),graph.nodes.find(n=>n.id===state.focusId)].some(n=>n?.data.scenarioId&&n.data.scenarioId!==e.target.value);if(scoped)change({scenarioId:e.target.value,focusId:rootFocus(project)},{focus:true});else change({scenarioId:e.target.value});};
$('close-inspector').onclick=()=>{document.body.classList.remove('inspector-open');requestAnimationFrame(drawGraph);};
$('mobile-inspect').onclick=()=>{document.body.classList.add('inspector-open');requestAnimationFrame(drawGraph);};
$('tools-toggle').onclick=()=>{const open=$('tools').hidden;$('tools').hidden=!open;$('tools-toggle').setAttribute('aria-expanded',open);if(open)$('search').focus();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('tools').hidden){closeTools();$('tools-toggle').focus();}});
$('search').oninput=()=>{
  const q=$('search').value.trim().toLowerCase();
  const all=q?graph.nodes.filter(n=>(!n.data.scenarioId||n.data.scenarioId===state.scenarioId)&&!['source-record','evaluated-route','evaluated-work','evaluation'].includes(n.kind)&&(n.label.toLowerCase().includes(q)||n.id.toLowerCase().includes(q))):[],matches=all.slice(0,12);
  $('search-results').innerHTML=matches.map(n=>`<button data-search-id="${esc(n.id)}">${esc(short(n.label,50))}<span class="hint"> · ${esc(kindLabel(n.kind))}</span></button>`).join('')+(all.length>12?`<p class="hint">12 of ${all.length} matches. Refine your search.</p>`:'');
};
$('search-results').onclick=e=>{const b=e.target.closest('[data-search-id]');if(b){closeTools();change({mode:'graph',focusId:b.dataset.searchId,selectedId:b.dataset.searchId},{focus:true});}};
$('save-view').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(saveView(project,state),null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=project.entry.id+'.view.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);
};
$('load-view').onchange=async e=>{
  try{const f=e.target.files[0];if(!f)return;if(f.size>100000)throw Error('View file exceeds 100 KB.');const record=JSON.parse(await f.text()),target=workspace.projects.find(p=>p.entry.id===record.projectId);if(!target)throw Error('Saved project is not registered.');
    const active=await editor.load(baseProjects.get(target.entry.id)),targetGraph=graphFor(active);
    restoreView(active,targetGraph,record);notify();await setProject(target.entry.id,{restored:record});closeTools();
  }catch(error){notify(error.message);}
};
new ResizeObserver(()=>{if(projection&&state){drawGraph();renderInspector();}}).observe($('canvas-area'));
try{
  workspace=await readWorkspace(new URL('../docs/planning/index.json',import.meta.url));
  baseProjects=new Map(workspace.projects.map(p=>[p.entry.id,p.editBase||p]));
  $('project-picker').innerHTML=workspace.projects.map(p=>`<option value="${esc(p.entry.id)}">${esc(p.entry.title)}</option>`).join('');
  const params=new URL(location.href).searchParams,requested=params.get('project');
  const target=workspace.projects.find(p=>p.entry.id===requested||p.manifestURL===requested)||workspace.projects.find(p=>p.entry.id===workspace.registry.defaultProjectId);
  await setProject(target.entry.id,{rememberState:false});
  if(['focus','mode','role','q','status','all'].some(k=>params.has(k))){
    const candidate={role:params.get('role')||state.role,scale:params.get('scale')||state.scale,scope:params.get('scope')||state.scope,focusId:params.get('focus')||state.focusId,selectedId:params.get('selected')||params.get('focus')||state.selectedId,scenarioId:params.get('scenario')||state.scenarioId,mode:params.get('mode')||state.mode||'overview',inventoryQuery:params.get('q')||'',inventoryStatus:params.get('status')||'all',allRoles:params.get('all')==='true',showArchived:params.get('archived')==='true'};
    try{validateView(target,graph,candidate);state=candidate;}catch(error){notify(error.message);}
  }
  tab=state.mode==='graph'?'outcome':'use';if(!params.has('mode')){state.mode='overview';state.role=params.get('role')||'director';if(!params.has('all'))state.allRoles=false;}
  remember();render();
}catch(error){document.body.dataset.state='error';$('focus-heading').textContent='Workspace unavailable';notify(error.message);}
