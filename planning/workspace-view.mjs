import {readWorkspace} from './workspace.mjs';
import {buildCapabilityGraph} from './capability-graph.mjs';
import {derivePlan} from './feasibility.mjs';
import {rootFocus,projectFocus,layoutFocus,saveView,restoreView,validateView,viewFingerprint} from './focus-view.mjs';
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short=(text,max=160)=>{const s=String(text||'').replace(/`/g,'');return s.length>max?s.slice(0,max-1)+'…':s;};
const statusLabel=x=>({definition:'Definition', 'candidate-design':'Candidate design',startable:'Can start',blocked:'Blocked',unverified:'Unverified','not-applicable':'Excluded','matches-contract':'Contract matches','outside-bound':'View boundary','available-input':'Input available','missing-input':'Input missing','access-available':'Tool access available','no-variant':'No submission recorded'}[x]||String(x||'Recorded').replaceAll('-',' '));
const kindLabel=x=>({'asset-need':'Need','composition-part':'Part','connection-contract':'Connection','production-route':'Route','project-requirement':'Requirement'}[x]||x);
let workspace,project,graph,state,projection,tab='outcome',selectedLink=null,extraSelection=null;
let trail=[],trailIndex=-1;
const sessions=new Map(),graphs=new Map();
const currentNode=()=>graph.nodes.find(n=>n.id===state.selectedId);
const evaluation=()=>derivePlan(project.plan,project.plan.scenarios.scenarios.find(s=>s.id===state.scenarioId));
const defaults=p=>({role:'director',scale:'outcomes',scope:'project',focusId:rootFocus(p),selectedId:rootFocus(p),scenarioId:p.plan.scenarios.scenarios[0].id});
function closeTools(){$('tools').hidden=true;$('tools-toggle').setAttribute('aria-expanded','false');}
function notify(message=''){$('notice').textContent=message;}
function encodeState(){const u=new URL(location.href);for(const [k,v] of Object.entries({project:project.entry.id,role:state.role,scale:state.scale,scope:state.scope,focus:state.focusId,selected:state.selectedId,scenario:state.scenarioId}))u.searchParams.set(k,v);return u;}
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
function setProject(id,{restored=null,rememberState=true}={}){
  if(project)persist();
  project=workspace.projects.find(p=>p.entry.id===id);if(!project)throw Error('Project is not registered in this workspace.');
  if(!graphs.has(id))graphs.set(id,buildCapabilityGraph(project.plan,project.model,{modelSha256:project.modelSha256,manifestSha256:project.plan.fingerprints.manifest}));
  graph=graphs.get(id);state=defaults(project);selectedLink=null;extraSelection=null;tab='outcome';
  let saved=restored||sessions.get(id);
  if(!saved)try{saved=JSON.parse(localStorage.getItem('rpgtk.view.'+id));}catch{/* Ignore unavailable storage. */}
  if(saved)try{state=restoreView(project,graph,saved);}catch(e){notify(e.message);}
  $('project-picker').value=id;
  $('lifecycle').textContent=project.entry.state==='active'?'Active':'On hold · reference';
  $('scenario').innerHTML=project.plan.scenarios.scenarios.map(s=>`<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('');
  $('scenario-lab').href=new URL('director.html?project='+encodeURIComponent(project.manifestURL),import.meta.url).href;
  $('scenario-lab-mobile').href=$('scenario-lab').href;
  $('source-context').textContent=project.entry.state==='on-hold'?'On hold · eligibility is reference only':'Pinned project records';
  document.title=project.entry.title+' · RPG Studio';
  if(rememberState)remember();render();
}
function change(values,{focus=false}={}){
  const candidate={...state,...values};if(focus)candidate.selectedId=candidate.focusId;
  try{validateView(project,graph,candidate);}catch(error){notify(error.message);return;}
  selectedLink=null;extraSelection=null;notify();state=candidate;if(focus)tab='outcome';remember();render();
}
function travel(delta){
  const next=trailIndex+delta;if(next<0||next>=trail.length)return;
  persist();trailIndex=next;const entry=trail[next];
  setProject(entry.projectId,{restored:saveView(workspace.projects.find(p=>p.entry.id===entry.projectId),entry.state),rememberState:false});
  history.replaceState(null,'',encodeState());persist();render();
}
function splitLabel(text,max=23){
  const words=short(text,max*2).split(/\s+/),lines=[''];
  for(const word of words){let i=lines.length-1;if((lines[i]+' '+word).trim().length>max&&i===0)lines.push(word);else lines[i]=(lines[i]+' '+word).trim();}
  return lines.slice(0,2).map(s=>short(s,max));
}
function drawGraph(){
  if(!projection)return;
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
    const lines=splitLabel(n.label,Math.floor((n.w-24)/7)),selected=n.id===(extraSelection||state.selectedId)||!extraSelection&&n.kind==='group'&&n.memberIds.includes(state.selectedId);
    return `<g class="node ${n.center?'center':''} ${selected?'selected':''}" data-kind="${esc(n.kind)}" data-node="${esc(n.id)}" role="button" tabindex="0" aria-label="Inspect ${esc(n.label)}" aria-pressed="${selected}" transform="translate(${n.x-n.w/2},${n.y-n.h/2})"><rect width="${n.w}" height="${n.h}" rx="${n.center?15:9}"/><text class="node-kind" x="12" y="15">${esc(n.center?'FOCUS · '+kindLabel(n.kind):kindLabel(n.kind))}</text><text class="node-label" x="12" y="33">${lines.map((l,i)=>`<tspan x="12" dy="${i?14:0}">${esc(l)}</tspan>`).join('')}</text><text class="node-status" x="12" y="${n.h-8}">${esc(n.kind==='group'?'Inspect hidden neighbors':statusLabel(n.status))}</text></g>`;
  }).join('')}</g>`;
  if(activeId)[...$('graph').querySelectorAll('[data-node]')].find(n=>n.dataset.node===activeId)?.focus({preventScroll:true});
  const d=projection.disclosure;
  $('view-count').textContent=`${d.visibleNodes} shown · ${d.projectNodesOutsideView} outside this view`;
  $('bound-status').textContent=d.additionalNeighbors?`${d.additionalNeighbors} additional neighbors grouped`:`${d.boundaryConnections} boundary connections`;
  $('empty-view').textContent=projection.nodes.length===1?'No recorded neighbors match this perspective. Change scope or inspect the source evidence.':'';
}
function itemButton(id,label,sub='') {return `<button class="item" data-inspect="${esc(id)}">${esc(label)}${sub?`<small>${esc(sub)}</small>`:''}</button>`;}
function sourceBlock(p){return `<div class="source-block"><strong>${esc(p.authority||'Recorded source')}</strong><br>${esc(p.record)} ${esc(p.pointer||'/')}<br><span class="mono">${esc(p.sha256||'Derived from the selected source records')}</span></div>`;}
function renderInspector(){
  let viewNode=projection.nodes.find(n=>n.id===(extraSelection||state.selectedId)),node=extraSelection?null:currentNode();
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
  $('selected-status').textContent=statusLabel(status);$('selected-status').dataset.status=status;
  $('focus-selected').disabled=node.id===state.focusId;
  let content='';
  if(tab==='evidence'){
    content=`<h2>Identity</h2><p class="mono">${esc(node.id)}</p>${data.contractRef?`<h2>Capability contract</h2><p class="mono">${esc(data.contractRef.id)}@${data.contractRef.revision}<br>${esc(JSON.stringify(data.qualifiers))}</p>`:''}<h2>Source evidence</h2>${node.provenance.map(sourceBlock).join('')}<p class="hint">Definitions, candidate designs, scenario assumptions and observed results are separate facts.</p>`;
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
  $('inspector-body').innerHTML=content;
}
function render(){
  if(!state)return;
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
  projection={};drawGraph();renderInspector();document.body.dataset.state='ready';
}
function inspect(id){
  const node=projection.nodes.find(n=>n.id===id);
  if(!node&&!graph.nodes.some(n=>n.id===id))return;
  selectedLink=null;tab='outcome';
  document.body.classList.add('inspector-open');
  if(node?.kind==='group'||node?.projectId!==undefined&&node.projectId!==project.entry.id){extraSelection=id;drawGraph();renderInspector();}
  else{extraSelection=null;state.selectedId=id;remember();render();}
  $('inspector-body').scrollTop=0;
}
function activate(event){
  const n=event.target.closest('[data-node]');if(n){inspect(n.dataset.node);return;}
  const edge=event.target.closest('[data-edge]');if(edge){selectedLink=projection.edges[Number(edge.dataset.edge)];document.body.classList.add('inspector-open');renderInspector();return;}
  const item=event.target.closest('[data-inspect]');if(item){inspect(item.dataset.inspect);return;}
  const jump=event.target.closest('[data-open-project]');if(jump){const perspective={role:state.role,scale:state.scale,scope:'project'};setProject(jump.dataset.openProject,{rememberState:false});change({...perspective,focusId:jump.dataset.focus,selectedId:jump.dataset.focus},{focus:true});}
}
document.addEventListener('click',activate);
$('graph').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.closest('[data-node],[data-edge]')){e.preventDefault();activate(e);}});
document.querySelectorAll('button[data-role]').forEach(b=>b.onclick=()=>change({role:b.dataset.role,selectedId:state.focusId}));
document.querySelectorAll('[data-scale]').forEach(b=>b.onclick=()=>change({scale:b.dataset.scale,selectedId:state.focusId}));
document.querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>change({scope:b.dataset.scope,selectedId:state.focusId}));
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render();$('inspector-body').scrollTop=0;});
$('focus-selected').onclick=()=>{if(currentNode())change({focusId:state.selectedId},{focus:true});};
$('back').onclick=()=>travel(-1);$('forward').onclick=()=>travel(1);$('home').onclick=()=>change({focusId:rootFocus(project)},{focus:true});
$('project-picker').onchange=e=>{notify();setProject(e.target.value);};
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
$('search-results').onclick=e=>{const b=e.target.closest('[data-search-id]');if(b){closeTools();change({focusId:b.dataset.searchId,selectedId:b.dataset.searchId},{focus:true});}};
$('save-view').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(saveView(project,state),null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=project.entry.id+'.view.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);
};
$('load-view').onchange=async e=>{
  try{const f=e.target.files[0];if(!f)return;if(f.size>100000)throw Error('View file exceeds 100 KB.');const record=JSON.parse(await f.text()),target=workspace.projects.find(p=>p.entry.id===record.projectId);if(!target)throw Error('Saved project is not registered.');
    const targetGraph=graphs.get(target.entry.id)||buildCapabilityGraph(target.plan,target.model,{modelSha256:target.modelSha256,manifestSha256:target.plan.fingerprints.manifest});
    restoreView(target,targetGraph,record);notify();setProject(target.entry.id,{restored:record});closeTools();
  }catch(error){notify(error.message);}
};
new ResizeObserver(()=>{if(projection&&state){drawGraph();renderInspector();}}).observe($('canvas-area'));
try{
  workspace=await readWorkspace(new URL('../docs/planning/index.json',import.meta.url));
  $('project-picker').innerHTML=workspace.projects.map(p=>`<option value="${esc(p.entry.id)}">${esc(p.entry.title)}</option>`).join('');
  const params=new URL(location.href).searchParams,requested=params.get('project');
  const target=workspace.projects.find(p=>p.entry.id===requested||p.manifestURL===requested)||workspace.projects.find(p=>p.entry.id===workspace.registry.defaultProjectId);
  setProject(target.entry.id,{rememberState:false});
  if(params.get('focus')){
    const candidate={role:params.get('role')||state.role,scale:params.get('scale')||state.scale,scope:params.get('scope')||state.scope,focusId:params.get('focus'),selectedId:params.get('selected')||params.get('focus'),scenarioId:params.get('scenario')||state.scenarioId};
    try{validateView(target,graph,candidate);state=candidate;}catch(error){notify(error.message);}
  }
  remember();render();
}catch(error){document.body.dataset.state='error';$('focus-heading').textContent='Workspace unavailable';notify(error.message);}
