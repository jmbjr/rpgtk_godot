import {compositionOverview,layoutComposition,COMPOSITION_COLORS,completionLabel} from './composition-overview.mjs?v=authoring-1';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function lines(label){const words=label.split(/\s+/),rows=[''];for(const word of words){const i=rows.length-1;if((rows[i]+' '+word).trim().length>22&&i===0)rows.push(word);else rows[i]=(rows[i]+' '+word).trim();}return rows.slice(0,2).map(s=>s.length>23?s.slice(0,22)+'…':s);}
export function createCompositionCanvas(svg,isActive){
 let current,key='',camera={x:0,y:0,k:1},autoFit=true,width=0,height=0,suppressClick=false;
 const pointers=new Map();let dragStart=null,pinchDistance=null;
 const paint=()=>svg.querySelector('#composition-world')?.setAttribute('transform',`translate(${camera.x} ${camera.y}) scale(${camera.k})`);
 function fit(){if(!current)return;autoFit=true;camera.k=Math.min(1.2,Math.max(.00001,Math.min((width-30)/current.width,(height-185)/current.height)));camera.x=(width-current.width*camera.k)/2;camera.y=175+(height-185-current.height*camera.k)/2;paint();}
 function zoom(factor,point={x:width/2,y:height/2}){autoFit=false;const k=Math.max(.00001,Math.min(3,camera.k*factor)),r=k/camera.k;camera.x=point.x-(point.x-camera.x)*r;camera.y=point.y-(point.y-camera.y)*r;camera.k=k;paint();}
 const point=e=>{const b=svg.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};};
 svg.addEventListener('wheel',e=>{if(!isActive())return;e.preventDefault();zoom(e.deltaY>0?.88:1.14,point(e));},{passive:false});
 svg.addEventListener('pointerdown',e=>{if(!isActive())return;if(!pointers.size)suppressClick=false;pointers.set(e.pointerId,point(e));dragStart={...point(e),x0:camera.x,y0:camera.y};pinchDistance=null;});
 svg.addEventListener('pointermove',e=>{
  if(!isActive()||!pointers.has(e.pointerId))return;const p=point(e);pointers.set(e.pointerId,p);
  if(pointers.size===2){svg.setPointerCapture(e.pointerId);const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinchDistance)zoom(d/pinchDistance,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});pinchDistance=d;suppressClick=true;dragStart=null;}
  else if(dragStart&&Math.hypot(p.x-dragStart.x,p.y-dragStart.y)>4){svg.setPointerCapture(e.pointerId);autoFit=false;camera.x=dragStart.x0+p.x-dragStart.x;camera.y=dragStart.y0+p.y-dragStart.y;paint();suppressClick=true;}
 });
 const end=e=>{pointers.delete(e.pointerId);dragStart=null;pinchDistance=null;};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
 svg.addEventListener('click',e=>{if(isActive()&&suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}},true);
 return {fit,zoom,centerOn(id){const n=current?.nodes.find(n=>n.id===id);if(!n)return;autoFit=false;camera.k=1.2;camera.x=width/2-n.x*camera.k;camera.y=140+(height-140)/2-n.y*camera.k;paint();},
  render(project,state,scenario,box){
   const view=compositionOverview(project,state.role,scenario,{allRoles:!!state.allRoles,showArchived:!!state.showArchived}),layout=layoutComposition(view,{compact:box.width<750});current=layout;
   const nextKey=[project.entry.id,state.role,!!state.allRoles,!!state.showArchived,project.workingCopySha256,box.width<750,scenario.id,project.compositionStatusSha256].join('|'),resize=width!==box.width||height!==box.height;width=box.width;height=box.height;
   svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('aria-label','Product composition overview; prerequisite arrows point toward the product');
   const byId=new Map(layout.nodes.map(n=>[n.id,n])),selected=document.activeElement?.dataset?.node;
   const markers=Object.entries(COMPOSITION_COLORS).map(([s,c])=>`<marker id="completion-arrow-${s}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 Z" fill="${c}" stroke="#46574e" stroke-width=".6"/></marker>`).join('');
   const paths=view.edges.map((e,i)=>{const a=byId.get(e.from),b=byId.get(e.to),x1=a.x,y1=a.y-a.h/2,x2=b.x,y2=b.y+b.h/2,d=`M ${x1} ${y1} C ${x1} ${(y1+y2)/2}, ${x2} ${(y1+y2)/2}, ${x2} ${y2}`;return `<g class="overview-connection ${e.conditional||e.alternative||e.historical?'conditional':''}"><path class="overview-edge-outline" d="${d}"/><path class="overview-edge" data-from="${esc(e.from)}" data-to="${esc(e.to)}" stroke="${e.color}" d="${d}" marker-end="url(#completion-arrow-${a.state})"/><path class="overview-edge-hit" d="${d}" data-overview-edge="${i}" tabindex="0" role="button" aria-label="${esc(a.label+(e.historical?' is retained in ':' supports ')+b.label+(e.alternative?' through an alternative composition':''))}"/></g>`;}).join('');
   const ob=layout.orphanBox,orphan=!ob?'':`<rect class="orphan-area" x="${ob.x}" y="${ob.y}" width="${ob.w}" height="${ob.h}" rx="14"/><text class="orphan-heading" x="${ob.x+13}" y="${ob.y+24}">NO PATH TO PRODUCT</text>`;
   svg.innerHTML=`<defs>${markers}</defs><g id="composition-world">${orphan}${paths}${layout.nodes.map(n=>`<g class="overview-node ${n.product?'product':''} ${n.id===state.selectedId||state.editSelection?.includes(n.id)?'selected':''}" data-node="${esc(n.id)}" data-completion="${n.state}" data-color="${n.color}" tabindex="0" role="button" aria-label="${esc(n.label+': '+completionLabel(n.state))}" transform="translate(${n.x-n.w/2},${n.y-n.h/2})"><rect width="${n.w}" height="${n.h}" rx="${n.product?14:8}" fill="${n.color}"/><text class="overview-kind" x="10" y="14">${n.product?'FINAL PRODUCT':n.kind==='decomposition-request'?'DECOMPOSITION':n.archived?'ARCHIVED':n.orphan?'ORPHAN':'CAPABILITY'}</text><text class="overview-label" x="10" y="33">${lines(n.label).map((l,i)=>`<tspan x="10" dy="${i?14:0}">${esc(l)}</tspan>`).join('')}</text><text class="overview-state" x="10" y="${n.h-8}">${esc(n.outsidePrerequisiteIds.length?`${n.outsidePrerequisiteIds.length} prerequisites outside role`:completionLabel(n.state))}</text></g>`).join('')}</g>`;
   if(key!==nextKey||autoFit&&resize){key=nextKey;fit();}else paint();
   if(selected)[...svg.querySelectorAll('[data-node]')].find(n=>n.dataset.node===selected)?.focus({preventScroll:true});
   return view;
  }
 };
}
