// A read-only graph projection. Domain facts come from records, never from IDs/labels.
import {validateFeasibility, derivePlan, condition, EVALUATOR_VERSION} from './feasibility.mjs';

export const GRAPH_VERSION = 'rpgtk-capability-graph/0.1.1';
const fail = message => {throw Error(message);};
const text = (v,label) => typeof v === 'string' && v.trim() ? v : fail(`${label} needs text.`);
const list = (v,label) => Array.isArray(v) ? v : fail(`${label} needs an array.`);
const compare = (a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const copy = value => JSON.parse(JSON.stringify(value));
const pointer = value => String(value).replaceAll('~','~0').replaceAll('/','~1');
const conditionRefs = expression => {
  if(expression === null || typeof expression !== 'object') return [];
  if(expression.equals) return [expression.equals.assumption];
  return Object.values(expression).flatMap(v => Array.isArray(v) ? v.flatMap(conditionRefs) : conditionRefs(v));
};

export function validateGraph(graph) {
  if(graph.format !== 'rpgtk-capability-graph' || graph.version !== 1) fail('Unsupported capability graph.');
  const ids = new Set();
  for(const n of list(graph.nodes,'Nodes')) {
    text(n.id,'Node ID');text(n.kind,'Node kind');text(n.label,'Node label');
    if(ids.has(n.id)) fail(`Duplicate graph node: ${n.id}`);
    ids.add(n.id);
    if(!n.provenance?.length) fail(`Node has no provenance: ${n.id}`);
  }
  const edges=new Set();
  for(const e of list(graph.edges,'Edges')) {
    text(e.id,'Edge ID');text(e.kind,'Edge kind');
    if(edges.has(e.id)) fail(`Duplicate graph edge: ${e.id}`);
    edges.add(e.id);
    if(!ids.has(e.from) || !ids.has(e.to)) fail(`Dangling graph edge: ${e.id}`);
    if(!['recorded','proposed','historical-proposal','derived'].includes(e.assertion)) fail(`Unknown edge assertion: ${e.id}`);
    if(!e.provenance?.length) fail(`Edge has no provenance: ${e.id}`);
  }
  return graph;
}

export function buildCapabilityGraph(plan, model, {modelSha256, manifestSha256} = {}) {
  validateFeasibility(plan);
  if(model.format !== 'rpgtk-capability-compositions' || model.version !== 1 || !Number.isSafeInteger(model.revision) || model.revision < 1) fail('Unsupported composition model.');
  if(model.projectRef?.id !== plan.project.id || model.projectRef.revision !== plan.project.planningRevision) fail('Composition project revision mismatch.');
  const assumptionDefs=new Map([...(plan.feasibility?.assumptions||[]),...list(model.nodes,'Model nodes').filter(n=>n.kind==='assumption')].map(d=>[d.id,d]));
  const assumptionValues=Object.fromEntries([...assumptionDefs].map(([id,d])=>[id,d.baseline]));
  const nodes=new Map(), edges=new Map();
  const p=(record,path,authority='recorded') => ({record,pointer:path,sha256:record==='model'?modelSha256:plan.fingerprints?.[record],authority});
  function node(id,kind,data,record,path,label,authority='recorded') {
    const n={id,kind,label:label||data.label||data.title||data.name||id,data:copy(data),provenance:[p(record,path,authority)]};
    if(nodes.has(id)) {
      const existing=nodes.get(id);
      if(existing.kind!==kind || JSON.stringify(existing.data)!==JSON.stringify(n.data)) fail(`Conflicting graph identity: ${id}`);
      existing.provenance.push(...n.provenance);
    } else nodes.set(id,n);
    return id;
  }
  function edge(from,to,kind,record,path,details={},assertion='recorded') {
    const id=JSON.stringify([record,path,kind,from,to]);
    if(edges.has(id)) fail(`Duplicate relationship: ${id}`);
    edges.set(id,{id,from,to,kind,assertion,...copy(details),provenance:[p(record,path,assertion)]});
  }
  function rows(record,key,kind,prefix='') {
    return (plan[record]?.[key]||[]).map((data,i)=> {
      const id=prefix+data.id,path=`/${key}/${i}`;
      node(id,kind,data,record,path);edge(id,`record:${record}`,'defined-in',record,path);
      return {data,id,path};
    });
  }
  function cite(id,sourceIds,record,path) {
    for(const source of sourceIds||[]) edge(id,source,'cites',record,path);
  }
  function conditions(id,when,record,path) {
    if(when===undefined)return;
    condition(when,assumptionValues);
    const check=expression=> {
      if(expression===null||typeof expression!=='object')return;
      if(expression.equals) {
        const d=assumptionDefs.get(expression.equals.assumption),value=expression.equals.value;
        if(d.type==='boolean'&&typeof value!=='boolean'||d.type==='enum'&&!d.values.includes(value))fail(`Invalid condition value: ${d.id}`);
      } else for(const value of Object.values(expression)) for(const child of Array.isArray(value)?value:[value])check(child);
    };
    check(when);
    for(const assumption of new Set(conditionRefs(when))) edge(id,assumption,'condition-uses',record,path,{when});
  }
  for(const key of ['project','studio','scenarios','capabilities','intake','feasibility']) {
    if(plan[key]) node(`record:${key}`,'source-record',plan[key],key,'',`${key}: ${plan[key].id}`);
  }
  node('record:model','source-record',model,'model','',model.id,'proposed');
  const project=plan.project, studio=plan.studio, f=plan.feasibility;
  for(const {id,data,path} of rows('project','sources','evidence')) void id;
  rows('studio','sources','evidence');
  rows('project','projectRequirements','project-requirement');
  rows('project','decisions','decision');
  rows('project','coverageGaps','modeling-gap');
  rows('project','inputs','input','input:');
  rows('capabilities','records','capability');
  rows('studio','people','person','person-record:');
  rows('studio','tools','tool','tool:');
  rows('studio','processes','process','process:');
  rows('studio','values','studio-value','value:');
  for(const {id,data,path} of rows('project','assetRequirements','asset-need')) {
    edge(id,data.projectRequirementId,'serves-requirement','project',path);
    cite(id,data.sourceIds,'project',path);
  }
  for(const {id,data,path} of rows('project','milestones','milestone','milestone:')) {
    for(const member of data.assetIds) edge(id,member,'milestone-member','project',path,{operator:data.logic});
    cite(id,data.sourceIds,'project',path);
  }
  for(const {id,data,path} of rows('project','workItems','work')) {
    edge(id,data.requirement.id,'contributes-to','project',path,{requirementRevision:data.requirement.revision});
    for(const input of data.producesInputIds) edge(id,`input:${input}`,'may-produce','project',path,{meaning:'Proposed output; not available input evidence.'});
    data.routes.forEach((route,i)=> {
      const rid=`route:${id}:${route.id}`,rp=path+`/routes/${i}`;
      node(rid,'production-route',route,'project',rp);
      edge(id,rid,'has-route','project',rp,{operator:'anyOf',insideRoute:'allOf'});
      for(const input of route.inputIds) edge(rid,`input:${input}`,'requires-input','project',rp);
      for(const cap of route.toolCapabilities) edge(rid,cap,'route-requires-capability','project',rp);
      for(const cap of route.personCapabilities) edge(rid,cap,'route-requires-skill','project',rp);
      for(const tool of route.tools) edge(rid,`tool:${tool}`,'route-requires-tool','project',rp);
      for(const process of route.processIds||[]) edge(rid,`process:${process}`,'route-requires-process','project',rp);
    });
  }
  for(const [i,data] of project.inputs.entries()) {
    const id=`input:${data.id}`,path=`/inputs/${i}`;
    if(data.decisionId) edge(id,data.decisionId,'decision-needed','project',path);
    if(data.evidence && nodes.has(data.evidence)) edge(id,data.evidence,'cites','project',path);
  }
  // Root records retain all source fields. Entity nodes expose exact JSON pointers.
  for(const [i,d] of (project.assetDependencies||[]).entries()) {
    const path=`/assetDependencies/${i}`,gid=`asset-gate:${d.assetId}`;
    node(gid,'dependency-gate',{...d,operator:'allOf'},'project',path);
    edge(d.assetId,gid,'depends-on','project',path);
    for(const required of d.requiresAll) edge(gid,required,'requires-member','project',path);
  }
  for(const [i,m] of (project.authoringMappings||[]).entries()) for(const cap of m.capabilityIds) {
    edge(m.assetId,cap,'recorded-authoring-mapping','project',`/authoringMappings/${i}`,{note:m.note,meaning:'Sourced mapping; alternative/conditional production rules refine it.'},'historical-proposal');
  }
  for(const [i,h] of (plan.capabilities.historicalEdges||[]).entries()) edge(h.from,h.to,'historical-capability-link','capabilities',`/historicalEdges/${i}`,{status:h.status},'historical-proposal');
  for(const {id,data,path} of rows('capabilities','productionRules','production-rule','production-rule:')) {
    for(const k of ['anyOf','thenAllOf','conditional']) for(const member of data[k]||[]) edge(id,member,'production-rule-member','capabilities',path,{operator:k});
  }
  for(const [i,d] of (project.identityReconciliation||[]).entries()) {
    const id=`alias:${d.from||d.workItemId}`;
    node(id,'identity-alias',d,'project',`/identityReconciliation/${i}`);
    edge(id,d.to||d.newRequirementId,'alias-of','project',`/identityReconciliation/${i}`);
  }
  for(const [i,person] of studio.people.entries()) for(const cap of person.capabilities) edge(`person-record:${person.id}`,cap,'declares-skill','studio',`/people/${i}`);
  for(const [i,tool] of studio.tools.entries()) {
    for(const cap of tool.capabilities) {
      const id=`support:${tool.id}:${cap}`,path=`/tools/${i}`;
      node(id,'support-claim',{toolId:tool.id,capabilityId:cap,state:tool.capabilitySupport?.[cap]||'unverified',evidence:tool.evidence,checkpoint:tool.revision},'studio',path);
      edge(`tool:${tool.id}`,id,'claims-support','studio',path);edge(id,cap,'claim-about','studio',path);
    }
  }
  for(const [i,process] of studio.processes.entries()) for(const cap of process.capabilities||[]) edge(`process:${process.id}`,/^W\d+$/.test(cap)?`workflow:${cap}`:cap,'process-capability','studio',`/processes/${i}`);
  for(const {id,data,path} of rows('project','variants','variant-revision','variant:')) edge(id,data.requirement.id,'candidate-for','project',path,{requirementRevision:data.requirement.revision});
  // This baseline has no reviews/build selections. Retain future exact records without inventing them.
  rows('project','reviews','review','review:');rows('project','buildSelections','build-selection','build:');
  if(f) {
    rows('feasibility','assumptions','assumption');
    rows('feasibility','qualities','quality','quality:');
    rows('feasibility','horizons','availability-window','window:');
    for(const {id,data,path} of rows('feasibility','profiles','profile','profile:')) for(const q of data.qualityIds) edge(id,`quality:${q}`,'profile-requires-quality','feasibility',path);
    for(const {id,data,path} of rows('feasibility','proposedCapabilities','capability')) void id;
    for(const [tool,qualities] of Object.entries(f.toolQualities)) for(const [q,claim] of Object.entries(qualities)) {
      const id=`quality-support:${tool}:${q}`,path=`/toolQualities/${pointer(tool)}/${pointer(q)}`;
      node(id,'support-claim',claim,'feasibility',path,`${tool}: ${q}`);
      edge(`tool:${tool}`,id,'claims-support','feasibility',path);edge(id,`quality:${q}`,'quality-claim-about','feasibility',path);
    }
    for(const [i,rule] of f.routeRules.entries()) {
      const id=`rule:${rule.workId}:${rule.routeId}`,path=`/routeRules/${i}`;
      node(id,'applicability-rule',rule,'feasibility',path);
      edge(id,`route:${rule.workId}:${rule.routeId}`,'conditions-route','feasibility',path);conditions(id,rule.when,'feasibility',path);
      for(const [input,when] of Object.entries(rule.inputConditions)) {
        edge(id,`input:${input}`,'conditions-input','feasibility',path,{when});conditions(id,when,'feasibility',path);
      }
    }
    for(const [group,definitions] of Object.entries(f.applicability)) for(const [target,when] of Object.entries(definitions)) {
      const id=`applicability:${group}:${target}`,path=`/applicability/${group}/${pointer(target)}`;
      node(id,'applicability-rule',{target,when,reason:f.applicabilityReasons?.assets?.[target]||null},'feasibility',path);
      edge(id,target,'conditions-need','feasibility',path);conditions(id,when,'feasibility',path);
    }
    for(const {id,data,path} of rows('feasibility','dependencyGates','dependency-gate','feasibility-gate:')) {
      conditions(id,data.when,'feasibility',path);
      data.members.forEach((member,i)=>{
        const mid=`${id}:${member.id}`,mp=path+`/members/${i}`;
        node(mid,'gate-member',member,'feasibility',mp);edge(id,mid,'requires-member','feasibility',mp,{operator:data.operator,when:member.when});
        if(member.inputId) edge(mid,`input:${member.inputId}`,'requires-input','feasibility',mp);
        conditions(mid,member.when,'feasibility',mp);
      });
    }
    for(const {id,data,path} of rows('feasibility','questions','capability-question','question:')) {
      edge(id,data.capabilityId,'asks-about','feasibility',path);
      for(const gate of data.dependencyGateIds) edge(id,`feasibility-gate:${gate}`,'depends-on','feasibility',path);
      conditions(id,data.when,'feasibility',path);
    }
  }
  for(const {id,data:scenario,path} of rows('scenarios','scenarios','scenario','scenario:')) {
    const result=derivePlan(plan,scenario),eid=`evaluation:${scenario.id}`;
    node(eid,'evaluation',{scenarioId:scenario.id,evaluatorVersion:result.evaluatorVersion,counts:result.counts,values:result.values,horizon:result.horizon,contention:result.contention,definitionGaps:result.definitionGaps},'scenarios',path,`Derived: ${scenario.title}`,'derived');
    edge(id,eid,'scenario-result','scenarios',path,{},'derived');
    for(const person of result.people) {
      const pid=`provider:${scenario.id}:${person.id}`;
      node(pid,'scenario-person',{scenarioId:scenario.id,...person},'scenarios',path,`${scenario.id}: ${person.name}`,'derived');
      edge(eid,pid,'scenario-provider','scenarios',path,{},'derived');
      if(nodes.has(`person-record:${person.id}`))edge(pid,`person-record:${person.id}`,'contextualizes-person','scenarios',path,{},'derived');
      for(const cap of person.capabilities)edge(pid,cap,'scenario-declares-skill','scenarios',path,{},'derived');
      if(person.availabilityWindow)edge(pid,`window:${person.availabilityWindow}`,'scenario-availability','scenarios',path,{},'derived');
    }
    result.results.forEach(w=> {
      const wid=`${eid}:work:${w.id}`;
      node(wid,'evaluated-work',{scenarioId:scenario.id,workId:w.id,state:w.state,applicability:w.applicability,missing:w.missing,definitionGap:w.definitionGap},'scenarios',path,`${scenario.id}: ${w.title}`,'derived');
      edge(eid,wid,'has-evaluated-work','scenarios',path,{},'derived');edge(wid,w.id,'evaluates','scenarios',path,{},'derived');
      w.routes.forEach(r=> {
        const rid=`${wid}:route:${r.id}`;
        node(rid,'evaluated-route',{scenarioId:scenario.id,...r},'scenarios',path,`${scenario.id}: ${w.id} / ${r.label}`,'derived');
        edge(wid,rid,'has-evaluated-route','scenarios',path,{},'derived');edge(rid,`route:${w.id}:${r.id}`,'evaluates-route','scenarios',path,{},'derived');
        for(const person of r.staff?.providers||[])edge(rid,`provider:${scenario.id}:${person}`,'supported-by','scenarios',path,{},'derived');
        for(const person of r.staff?.laterProviders||[])edge(rid,`provider:${scenario.id}:${person}`,'supported-later-by','scenarios',path,{},'derived');
      });
    });
  }

  const modelIds=new Set();
  for(const [i,n] of list(model.nodes,'Model nodes').entries()) {
    if(nodes.has(n.id) || modelIds.has(n.id)) fail(`Duplicate model identity: ${n.id}`);
    modelIds.add(n.id);node(n.id,n.kind,n,'model',`/nodes/${i}`,n.label,'proposed');
    edge(n.id,'record:model','defined-in','model',`/nodes/${i}`,{},'proposed');
  }
  for(const source of model.sourceIds) if(!nodes.has(source)) fail(`Unknown model source: ${source}`);
  for(const source of model.sourceIds)edge('record:model',source,'cites','model','/sourceIds',{},'proposed');
  const compositions=new Map();
  for(const [i,c] of list(model.compositions,'Compositions').entries()) {
    if(nodes.has(c.id)||compositions.has(c.id)) fail(`Duplicate composition: ${c.id}`);
    if(c.operator!=='allOf'||!Number.isSafeInteger(c.revision)||c.revision<1||c.status!=='candidate-design') fail(`Invalid composition contract: ${c.id}`);
    if(nodes.get(c.provides)?.kind!=='capability') fail(`Composition must provide a capability: ${c.id}`);
    if(!c.parts?.length) fail(`Empty composition: ${c.id}`);
    text(c.acceptance,`Acceptance for ${c.id}`);
    compositions.set(c.id,c);node(c.id,'composition',c,'model',`/compositions/${i}`,c.label,'proposed');
  }
  function modelEdge(from,to,kind,path,details={}) {edge(from,to,kind,'model',path,details,'proposed');}
  for(const [i,c] of model.compositions.entries()) {
    const path=`/compositions/${i}`,parts=new Map();
    modelEdge(c.id,c.provides,'provides',path,{meaning:'Candidate design only; no actual variant or fulfillment implied.'});
    for(const [j,part] of c.parts.entries()) {
      text(part.id,'Part identity');
      if(parts.has(part.id)) fail(`Duplicate composition part: ${c.id}/${part.id}`);
      if(nodes.get(part.capability)?.kind!=='capability') fail(`Unknown part capability: ${part.capability}`);
      const id=`${c.id}:part:${part.id}`,pp=path+`/parts/${j}`;parts.set(part.id,id);
      node(id,'composition-part',part,'model',pp,part.id,'proposed');
      modelEdge(c.id,id,'has-part',pp,{operator:'allOf',when:part.when??true});modelEdge(id,part.capability,'requires-capability',pp);
      conditions(id,part.when,'model',pp);
      if(part.composition) {
        if(compositions.get(part.composition)?.provides!==part.capability) fail(`Provider composition mismatch: ${part.composition}`);
        modelEdge(id,part.composition,'supplied-by',pp);
      }
      for(const asset of part.assetIds||[]) modelEdge(id,asset,'requires-asset',pp);
    }
    for(const [j,connection] of c.connections.entries()) {
      const from=parts.get(connection.fromPart),to=parts.get(connection.toPart),cp=path+`/connections/${j}`;
      if(!from||!to) fail(`Connection crosses unknown composition parts: ${c.id}`);
      text(connection.contract,'Connection contract');
      const id=`${c.id}:connection:${connection.id||connection.fromPart+':'+connection.toPart}`;
      node(id,'connection-contract',connection,'model',cp,connection.contract,'proposed');
      modelEdge(id,from,'connects-from',cp);modelEdge(id,to,'connects-to',cp);
      conditions(id,connection.when,'model',cp);
    }
    for(const asset of c.assetIds) modelEdge(c.id,asset,'requires-asset',path);
    for(const asset of c.illustratedByAssetIds||[])modelEdge(c.id,asset,'illustrated-by',path,{meaning:'Example output context, not a required input to its own production.'});
    for(const decision of c.decisionIds) modelEdge(c.id,decision,'decision-needed',path);
    for(const gap of c.gaps) modelEdge(c.id,gap,'has-gap',path);
    if(c.scopeId) modelEdge(c.id,c.scopeId,'in-scope',path);
  }
  // Only composition containment must be acyclic. Interaction/return/state edges may cycle.
  const active=new Set(),done=new Set();
  function visit(id) {
    if(active.has(id)) fail(`Composition containment cycle: ${id}`);
    if(done.has(id)) return;
    active.add(id);for(const part of compositions.get(id).parts) if(part.composition) visit(part.composition);
    active.delete(id);done.add(id);
  }
  for(const id of compositions.keys()) visit(id);
  for(const [i,l] of model.links.entries()) modelEdge(l.fromId,l.toId,l.kind,`/links/${i}`,{reason:l.reason});
  for(const [i,n] of model.nodes.entries()) if(n.kind==='scope') for(const member of n.members) modelEdge(n.id,member,'scope-member',`/nodes/${i}`);
  for(const [i,l] of list(model.lenses,'Lenses').entries()) {
    if(nodes.has(l.id)) fail(`Duplicate lens: ${l.id}`);
    if(nodes.get(l.roleId)?.kind!=='role'||nodes.get(l.scopeId)?.kind!=='scope') fail(`Invalid lens role/scope: ${l.id}`);
    if(!Number.isInteger(l.hops)||l.hops<0||l.hops>8||!Number.isInteger(l.maxNodes)||l.maxNodes<1||l.maxNodes>500) fail(`Unbounded lens: ${l.id}`);
    if(!l.focusIds.length||l.focusIds.some(id=>!nodes.has(id))) fail(`Unknown lens focus: ${l.id}`);
    node(l.id,'lens',l,'model',`/lenses/${i}`,l.label,'proposed');
    modelEdge(l.id,l.roleId,'uses-role',`/lenses/${i}`);modelEdge(l.id,l.scopeId,'uses-scope',`/lenses/${i}`);
    for(const id of l.focusIds) modelEdge(l.id,id,'focuses-on',`/lenses/${i}`);
  }
  const graph={format:'rpgtk-capability-graph',version:1,id:`${model.id}:graph`,revision:model.revision,generatorVersion:GRAPH_VERSION,evaluatorVersion:EVALUATOR_VERSION,
    sourceManifestSha256:manifestSha256||plan.fingerprints?.manifest,modelSha256,
    sourceFingerprints:copy(plan.fingerprints||{}),projectRef:copy(model.projectRef),
    authority:'Derived snapshot. Edit source planning records or the adjacent proposed composition model and regenerate. Composition designs and scenario assumptions create no accepted implementations.',
    nodes:[...nodes.values()].sort(compare),edges:[...edges.values()].sort(compare)};
  return validateGraph(graph);
}

// A deterministic data preview for future viewers, with explicit projection boundaries.
// Scope names are recipe metadata; domain-specific membership inference is intentionally absent.
export function projectLens(graph, lensId, overrides={}) {
  validateGraph(graph);
  const nodes=new Map(graph.nodes.map(n=>[n.id,n])),recipe=nodes.get(lensId);
  if(recipe?.kind!=='lens') fail(`Unknown graph lens: ${lensId}`);
  const allowed=new Set(['focusIds','hops','maxNodes','nodeKinds','edgeKinds','scenarioId']);
  for(const k of Object.keys(overrides)) if(!allowed.has(k)) fail(`Unsupported lens override: ${k}`);
  const lens={...recipe.data,...copy(overrides)},focus=list(lens.focusIds,'Lens focus');
  if(!focus.length||focus.some(id=>!nodes.has(id))) fail('Unknown lens focus.');
  if(!Number.isInteger(lens.hops)||lens.hops<0||lens.hops>8||!Number.isInteger(lens.maxNodes)||lens.maxNodes<focus.length||lens.maxNodes>500) fail('Lens exceeds graph bounds.');
  if(!nodes.has(`scenario:${lens.scenarioId}`))fail('Unknown lens scenario.');
  const kinds=new Set(lens.nodeKinds),edgeKinds=new Set(lens.edgeKinds);
  const eligible=n=>(!n.data.scenarioId||n.data.scenarioId===lens.scenarioId)&&(kinds.has(n.kind)||focus.includes(n.id));
  const visible=new Set(focus),distances=new Map(focus.map(id=>[id,0]));
  let frontier=[...focus].sort(),countTruncated=false;
  for(let depth=0;depth<lens.hops&&frontier.length;depth++) {
    const next=new Set();
    for(const id of frontier) for(const e of graph.edges) {
      if(!edgeKinds.has(e.kind)) continue;
      const other=e.from===id?e.to:e.to===id?e.from:null;
      if(other&&!visible.has(other)&&eligible(nodes.get(other))) next.add(other);
    }
    frontier=[];
    for(const id of [...next].sort()) {
      if(visible.size>=lens.maxNodes) {countTruncated=true;continue;}
      visible.add(id);distances.set(id,depth+1);frontier.push(id);
    }
  }
  const selectedEdges=graph.edges.filter(e=>visible.has(e.from)&&visible.has(e.to)&&edgeKinds.has(e.kind));
  const boundary=graph.edges.filter(e=>visible.has(e.from)!==visible.has(e.to)).map(e=>({edgeId:e.id,visibleId:visible.has(e.from)?e.from:e.to,hiddenId:visible.has(e.from)?e.to:e.from,kind:e.kind,reason:!edgeKinds.has(e.kind)?'edge-kind-filter':!eligible(nodes.get(visible.has(e.from)?e.to:e.from))?'node-kind-filter':distances.get(visible.has(e.from)?e.from:e.to)>=lens.hops?'hop-bound':'node-bound'}));
  return {format:'rpgtk-graph-lens-preview',version:1,graphId:graph.id,graphRevision:graph.revision,lens:copy(lens),
    nodes:graph.nodes.filter(n=>visible.has(n.id)),edges:selectedEdges,boundary,
    disclosure:{totalNodes:graph.nodes.length,visibleNodes:visible.size,omittedNodes:graph.nodes.length-visible.size,totalEdges:graph.edges.length,visibleEdges:selectedEdges.length,omittedEdges:graph.edges.length-selectedEdges.length,boundaryEdges:boundary.length,countTruncated,meaning:'Bounded adjacency preview, not semantic aggregation, ranking, permissions, fulfillment or runtime reachability. Scope is the named recipe context; explicit seeds/types/hops implement its current boundary.'}};
}
