import {newEditDocument,projectWithEdits,appendEdit,undoEdits,redoEdits,editHeadOperations} from './capability-authoring.mjs?v=authoring-1';
import {productCapabilities} from './composition-overview.mjs?v=authoring-1';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={director:'Director',worker:'Worker Bee',squirrel:'Data Squirrel'},copy=x=>structuredClone(x);
const uid=kind=>'local:'+kind+':'+crypto.randomUUID();
export function createCapabilityEditor({getProject,getState,getBase,onProject,notify}){
 const docs=new Map(),conflicts=new Map(),saved=new Map(),snapshots=new Map();let selection=[],selectMany=false,panelAction=null,busy=false;
 const sheet=document.getElementById('capability-editor'),body=document.getElementById('editor-body'),key=id=>'rpgtk.capability-edits.'+id;
 const download=(name,data,raw=false)=>{const u=URL.createObjectURL(new Blob([raw?data:JSON.stringify(data,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),0);};
 async function load(base){
  const id=base.entry.id;let doc=docs.get(id);
  if(!doc){doc=base.committedEdits?copy(base.committedEdits):newEditDocument(base);doc.originJournalSha256=base.editJournalSha256||null;
   let raw=null;try{raw=localStorage.getItem(key(id));}catch{saved.set(id,false);notify('Browser storage is unavailable; download project changes to retain edits.');}snapshots.set(id,raw);
   try{if(raw){const candidate=JSON.parse(raw);if(candidate.originJournalSha256!==(base.editJournalSha256||null)){if(candidate.head===doc.head&&JSON.stringify(candidate.operations)===JSON.stringify(doc.operations))candidate.originJournalSha256=base.editJournalSha256||null;else throw Error('The committed project changes have advanced.');}await projectWithEdits(base,candidate);doc=candidate;}}
   catch(error){conflicts.set(id,error.message);notify('Saved project changes need reconciliation and have been preserved. Use Changes to download them.');}
   if(!saved.has(id))saved.set(id,raw?true:base.committedEdits?'source':true);docs.set(id,doc);
  }
  const p=await projectWithEdits(base,doc);return p;
 }
 function update(){
  const p=getProject();if(!p)return;const doc=docs.get(p.entry.id);selection=selection.filter(id=>productCapabilities(p).some(c=>c.id===id));
  document.getElementById('edit-selection').textContent=selectMany?`Selecting ${selection.length}`:selection.length?`Selection ${selection.length}`:'Select several';document.getElementById('edit-selection').setAttribute('aria-pressed',selectMany);
  document.getElementById('edit-undo').disabled=!doc?.head;document.getElementById('edit-redo').disabled=!doc?.operations.some(o=>o.parentId===doc.head);
  document.getElementById('edit-changes').textContent=`Changes ${doc?editHeadOperations(doc).length:0}`;
  document.getElementById('edit-selected').textContent='Edit';document.getElementById('edit-archived').setAttribute('aria-pressed',!!getState().showArchived);
  if(doc?.operations.length)document.getElementById('source-context').textContent=(saved.get(p.entry.id)==='source'?'Repository changes':saved.get(p.entry.id)?'Saved here':'Memory only')+' · capability working copy';
 }
 async function install(doc,selected){
  if(busy)return;busy=true;document.getElementById('editor-error').textContent='';notify();
  try{const base=getBase(),p=await projectWithEdits(base,doc);let current=snapshots.get(base.entry.id);try{current=localStorage.getItem(key(base.entry.id));}catch{}if(current!==snapshots.get(base.entry.id))throw Error('Another tab changed this project. Export your changes and reopen the other tab’s file before continuing.');docs.set(base.entry.id,doc);conflicts.delete(base.entry.id);
   try{localStorage.setItem(key(base.entry.id),JSON.stringify(doc));snapshots.set(base.entry.id,JSON.stringify(doc));saved.set(base.entry.id,true);}catch{saved.set(base.entry.id,false);notify('Browser storage could not save the changes. Download project changes to retain them.');}
   if(getProject().entry.id===base.entry.id)await onProject(p,selected);update();
  }catch(error){document.getElementById('editor-error').textContent=error.message;notify(error.message);throw error;}finally{busy=false;}
 }
 async function commit(values){
  const p=getProject();if(conflicts.has(p.entry.id))throw Error('Download the older changes and start a new working copy before editing.');
  const base=getBase(),op={id:uid('edit'),actorId:base.plan.studio.people[0].id,role:getState().role,time:new Date().toISOString(),reason:values.reason||'Owner capability edit in Studio',...values};
  const doc=await appendEdit(base,docs.get(p.entry.id),op);await install(doc,['create','compose','merge'].includes(op.type)?op.capabilityId:op.capabilityId||getState().selectedId);return op;
 }
 function close(){sheet.hidden=true;panelAction=null;document.getElementById('edit-selected').focus({preventScroll:true});}
 function current(){const p=getProject();return productCapabilities(p).find(c=>c.id===getState().selectedId);}
 function menu(){
  panelAction=null;const p=getProject(),c=current(),id=c?.id,archived=!!p.editing?.archived[id],root=id===p.compositionStatus?.record.productCapabilityId,request=p.editing?.requests.find(r=>r.id===getState().selectedId);
  document.getElementById('editor-title').textContent=request?request.label:c?.label||'Project capability changes';
  const action=(type,label,disabled=false)=>`<button data-edit-action="${type}" ${disabled?'disabled':''}>${label}</button>`;
  const claim=p.compositionStatus?.record.claims.find(c=>c.capabilityId===id);
  body.innerHTML=`<p class="hint">Changes are saved in this browser. Download project changes to transfer them or adopt them into the repository.</p>${conflicts.has(p.entry.id)?'<p class="editor-conflict">Older saved changes were preserved and are not applied to this baseline.</p>'+action('download-conflict','Download older changes')+action('restart','Start new working copy'):''}<div class="editor-actions">${action('create','New capability')}${c?action('edit','Edit name / description',archived)+action(archived?'restore':'archive',archived?'Restore capability':'Archive capability',root)+action('definition','Accept definition',archived)+action('claim','Claim completion',archived)+action('accept','Accept claimed completion',archived||!claim)+action('promote','Promote to a higher view',archived||root)+action('demote','Demote / request decomposition',archived||root):''}${action('compose',`Compose selection (${selection.length})`,selection.length<2)}${action('merge',`Merge selection (${selection.length})`,selection.length<2)}${c?action('parts','Use selection as this capability’s parts',selection.length<2||archived):''}${request?`<button data-edit-open="${esc(request.capabilityId)}">Open capability to define its parts</button>`+action('resolve','Resolve decomposition request',request.state!=='open'||request.toRole!==getState().role):''}${action('previous','Download previous working copy')+action('clear','Clear selection')+action('history','History / role requests')}${action('export','Download project changes')}</div>${selection.length?`<p class="hint">Selected: ${selection.map(id=>esc(productCapabilities(p).find(c=>c.id===id)?.label||id)).join(', ')}</p>`:''}${c?`<p class="mono">${esc(c.id)} · definition revision ${p.editing?.definitionRevisions[c.id]||1}</p>${p.editing?.definitionAccepted[c.id]?'<p>Definition accepted in this working copy. This does not establish completed implementation.</p>':''}`:''}`;
 }
 function open(action=null){sheet.hidden=false;document.getElementById('editor-error').textContent='';menu();if(action)form(action);else sheet.querySelector('button')?.focus();}
 function form(type){
  if(['export','download-conflict','restart','history','clear','previous'].includes(type)){run(type);return;}
  panelAction=type;const p=getProject(),c=current(),base=getBase(),root=p.compositionStatus?.record.productCapabilityId,claim=p.compositionStatus?.record.claims.find(x=>x.capabilityId===c?.id),request=p.editing?.requests.find(r=>r.id===getState().selectedId);
  const caps=productCapabilities(p).filter(x=>!p.editing?.archived[x.id]),capOptions=`<option value="">Unattached (show as orphan)</option>`+caps.map(x=>`<option value="${esc(x.id)}" ${x.id===root?'selected':''}>${esc(x.label)}</option>`).join('');
  let fields='';
  if(['create','edit','compose','merge'].includes(type))fields=`<label>Name<input id="edit-name" maxlength="160" required value="${esc(type==='edit'?c?.label:'')}"></label><label>Description<textarea id="edit-description" rows="3" maxlength="8000" required>${esc(type==='edit'?c?.outcome||c?.description||c?.label:'')}</textarea></label><label>Acceptance criteria<textarea id="edit-acceptance" rows="2" maxlength="8000">${esc(type==='edit'?c?.acceptance||'':'')}</textarea></label>`;
  if(['create','compose'].includes(type))fields+=`<label>Supports<select id="edit-support">${capOptions}</select></label>`;
  if(type==='merge')fields+='<p>The selected members will be archived. The new capability retains them as historical parts and inherits their external connections. It is not automatically complete or accepted.</p>';
  if(type==='parts')fields+='<p>Replace this capability’s parts with the selected capabilities. Existing alternative designs require explicit reconciliation.</p>';
  if(['promote','demote'].includes(type))fields=`<label>Target role view<select id="edit-role">${Object.entries(names).map(([r,n])=>`<option value="${r}" ${r===(type==='demote'?(getState().role==='squirrel'?'worker':'squirrel'):'director')?'selected':''}>${n}${r===getState().role?' (same view: one level)':''}</option>`).join('')}</select></label>${type==='demote'?'<label class="editor-check"><input id="edit-decompose" type="checkbox" checked> Needs decomposition by the receiving role</label>':''}<p class="hint">Changing views does not change identity or technical dependencies. A same-role move changes its presentation level. Roles are context, not permissions.</p>`;
  if(['definition','claim','accept','resolve'].includes(type))fields+=`<label>${type==='claim'?'Completion statement / evidence':'Review explanation / evidence'}<textarea id="edit-evidence" rows="4" maxlength="8000" required></textarea></label>`;
  if(type==='definition')fields+='<p>Accept this exact definition revision. This does not turn the implementation green.</p>';
  if(type==='accept')fields+=`<p>Accept the exact completion statement below for ${esc(base.plan.project.target)}. Required prerequisites must already be complete and accepted.</p><p>${esc(claim?.evidence.join(' '))}</p><p class="mono">${esc(claim?.id)}</p>`;
  if(type==='archive')fields+='<p>Archive this capability without deleting its evidence or dependencies. An unfinished archived prerequisite can still block its consumers.</p>';
  if(type==='resolve')fields+=`<p>Resolve ${esc(request?.label)}. This role must first record at least two parts using a selection and “Use selection as parts”.</p>`;
  body.innerHTML=`<form id="capability-operation">${fields}<label>Reason<input id="edit-reason" maxlength="1000" value="Owner ${type} in Studio" required></label><div class="editor-submit"><button type="button" data-edit-action="back">Back</button><button type="submit" class="primary" id="edit-apply">Apply ${esc(type)}</button></div></form>`;
  body.querySelector('input,textarea,select')?.focus();
  body.querySelector('form').onsubmit=async event=>{event.preventDefault();const value=id=>document.getElementById(id)?.value||'',values={type,reason:value('edit-reason')};
   if(type!=='resolve')values.capabilityId=['create','compose','merge'].includes(type)?uid('capability'):c?.id;
   if(['create','edit','compose','merge'].includes(type))Object.assign(values,{label:value('edit-name'),description:value('edit-description'),acceptance:value('edit-acceptance')});
   if(['compose','merge','parts'].includes(type))values.memberIds=[...selection];
   if(['create','compose'].includes(type))values.supportId=value('edit-support')||null;
   if(['promote','demote'].includes(type))Object.assign(values,{type:'move',direction:type,toRole:value('edit-role'),needsDecomposition:!!document.getElementById('edit-decompose')?.checked,requestId:uid('decomposition')});
   if(['definition','claim','accept','resolve'].includes(type))values.evidence=value('edit-evidence');
   if(type==='accept')values.claimId=claim.id;if(type==='resolve')values.requestId=request.id;
   const button=document.getElementById('edit-apply');button.disabled=true;
   try{await commit(values);close();if(['compose','merge'].includes(type)){selection=[];selectMany=false;getState().editSelection=[];await onProject(getProject());}update();}catch(error){document.getElementById('editor-error').textContent=error.message;button.disabled=false;}
  };
 }
 function history(){const p=getProject(),doc=docs.get(p.entry.id),active=new Set(editHeadOperations(doc).map(o=>o.id));body.innerHTML=(conflicts.has(p.entry.id)?'<p>Older saved changes were preserved.</p><button data-edit-action="download-conflict">Download older changes</button><button data-edit-action="restart">Start new working copy</button>':'')+`<h3>Requests for ${names[getState().role]}</h3>${(p.editing?.requests.filter(r=>r.toRole===getState().role)||[]).map(r=>`<button data-edit-request="${esc(r.id)}">${esc(r.label)} · ${esc(r.state)}</button>`).join('')||'<p>No decomposition requests for this role.</p>'}<h3>Retained edit history</h3>${[...doc.operations].reverse().map(o=>`<p><strong>${esc(o.type)}</strong> · ${esc(names[o.role])} · ${esc(o.actorId)}${active.has(o.id)?'':' · retained branch'}<br>${esc(o.reason)}<br><small>${esc(o.time)}</small></p>`).join('')||'<p>No edits yet.</p>'}<button data-edit-action="back">Back</button>`;}
 async function run(type){try{
  const base=getBase(),doc=docs.get(base.entry.id);
  if(type==='previous'){const raw=localStorage.getItem(key(base.entry.id)+'.previous');if(raw)download(base.entry.id+'.previous-capability-edits.json',raw,true);else notify('No previous imported working copy is stored.');}
  if(type==='export')download(base.entry.id+'.capability-edits.json',doc);
  if(type==='download-conflict'){const raw=localStorage.getItem(key(base.entry.id));if(raw)download(base.entry.id+'.older-capability-edits.json',raw,true);}
  if(type==='restart'){const raw=localStorage.getItem(key(base.entry.id));if(raw)localStorage.setItem(key(base.entry.id)+'.previous',raw);conflicts.delete(base.entry.id);const next=base.committedEdits?copy(base.committedEdits):newEditDocument(base);next.originJournalSha256=base.editJournalSha256||null;await install(next);menu();}
  if(type==='clear'){selection=[];getState().editSelection=[];await onProject(getProject());menu();}
  if(type==='history')history();
  if(type==='undo'||type==='redo'){await install(type==='undo'?undoEdits(doc):redoEdits(doc));}
 }catch(error){notify(error.message);document.getElementById('editor-error').textContent=error.message;}}
 body.onclick=e=>{const target=e.target.closest('[data-edit-open]');if(target){onProject(getProject(),target.dataset.editOpen);close();return;}const b=e.target.closest('[data-edit-action]');if(b){if(b.dataset.editAction==='back')menu();else form(b.dataset.editAction);}const req=e.target.closest('[data-edit-request]');if(req){onProject(getProject(),req.dataset.editRequest);close();}};
 document.getElementById('editor-close').onclick=close;
 document.getElementById('edit-selected').onclick=()=>open();document.getElementById('edit-inspector').onclick=()=>open();document.getElementById('edit-changes').onclick=()=>{open();history();};
 document.getElementById('edit-selection').onclick=()=>{selectMany=!selectMany;getState().editSelection=selection;onProject(getProject());update();};
 document.getElementById('edit-undo').onclick=()=>run('undo');document.getElementById('edit-redo').onclick=()=>run('redo');
 document.getElementById('export-edits').onclick=()=>run('export');
 document.getElementById('import-edits').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>2_000_000)throw Error('Project changes exceed 2 MB.');const doc=JSON.parse(await f.text());if(doc.originJournalSha256!==(getBase().editJournalSha256||null))throw Error('The committed project changes have advanced. Reconcile before importing.');if(docs.get(getProject().entry.id)?.operations.length)localStorage.setItem(key(getProject().entry.id)+'.previous',JSON.stringify(docs.get(getProject().entry.id)));await install(doc);document.getElementById('tools').hidden=true;document.getElementById('tools-toggle').setAttribute('aria-expanded','false');notify('Project changes opened and saved here.');}catch(error){notify(error.message);}finally{e.target.value='';}};
 document.addEventListener('keydown',e=>{if(!sheet.hidden&&e.key==='Tab'){const items=[...sheet.querySelectorAll('button:not(:disabled),input,textarea,select')].filter(n=>n.getClientRects().length);if(!sheet.contains(document.activeElement)||e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus();}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus();}}if(e.key==='Escape'&&!sheet.hidden)close();});
 return {load,update,open,export:()=>run('export'),projectDocument:()=>docs.get(getProject().entry.id),
  toggle(id){if(!selectMany||!productCapabilities(getProject()).some(c=>c.id===id))return false;selection=selection.includes(id)?selection.filter(x=>x!==id):[...selection,id];getState().editSelection=selection;onProject(getProject());update();return true;},
  resetSelection(){selection=[];selectMany=false;},stopSelecting(){selectMany=false;},
 };
}
