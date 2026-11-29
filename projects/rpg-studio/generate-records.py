"""Project architecture Markdown into inert planning records; --check rejects drift."""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = ROOT / 'projects/rpg-studio'
SOURCE = ROOT / 'docs/STUDIO_ARCHITECTURE_REQUIREMENTS.md'
REVISION_SOURCE = HERE / 'revisions.json'
REV = json.loads(REVISION_SOURCE.read_text())['recordRevision']
if type(REV) is not int or REV < 1:
    raise SystemExit('recordRevision must be a positive explicit revision.')
doc = SOURCE.read_text()
digest = lambda data: hashlib.sha256(data).hexdigest()
encode = lambda data: (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode()
generated = {}

def emit(path, data):
    previous = ROOT / path
    if previous.is_file() and isinstance(data, dict) and 'id' in data:
        old = json.loads(previous.read_text())
        revision = lambda value: value.get('planningRevision', value.get('revision'))
        if old.get('id') == data['id'] and revision(old) == revision(data) and old != data:
            raise SystemExit('Projection changed without a new recordRevision in revisions.json: ' + path)
    data = encode(data)
    generated[path] = data
    return digest(data)

def rows(kind):
    result = []
    for line in doc.splitlines():
        if not line.startswith('| `arch:' + kind + ':'):
            continue
        cells = [x.strip() for x in line.split('|')[1:-1]]
        result.append((cells[0].strip('`'), cells[1:]))
    return result

source_hash = digest(SOURCE.read_bytes())
source = {'id': 'studio-architecture-source', 'kind': 'repository_document',
          'location': 'docs/STUDIO_ARCHITECTURE_REQUIREMENTS.md', 'sha256': source_hash,
          'summary': 'Canonical architecture requirement/capability/composition tables; generated records are checked projections.'}
owner = {'id': 'studio-owner-direction', 'kind': 'owner_statement',
         'location': 'projects/rpg-studio/INTAKE.md',
         'summary': 'Studio builds Studio; one current user, the owner. BSTW is held for requirements. Preserve Explorer/Player; share contracts and support browser/local files.'}
sources = [source, owner]
core = json.loads((ROOT / 'capabilities/core.json').read_text())
contract_revisions = json.loads((ROOT / 'capabilities/contract-revisions.json').read_text())['revisions']
cap_rows, req_rows, comp_rows = rows('capability'), rows('requirement'), rows('composition')
if set(contract_revisions) != {id for id, _ in cap_rows} or any(type(v) is not int or v < 1 for v in contract_revisions.values()):
    raise SystemExit('Explicit contract revision declarations must cover every architecture capability.')
caps = core['records'] + [dict(id=id, sourceId=id, namespace='architecture', label=id.rsplit(':', 1)[-1].replace('-', ' ').capitalize(),
    provider='tool', kind='studio-architecture', outcome=cells[0], acceptance=cells[-1], sourceIds=[source['id']], sourceLocator=id)
    for id, cells in cap_rows]
catalog = {'format': 'rpgtk-capability-contracts', 'version': 1, 'id': 'rpgtk-shared-capability-contracts', 'revision': REV,
    'sources': [{'path': '../docs/STUDIO_ARCHITECTURE_REQUIREMENTS.md', 'sha256': source_hash},
                {'path': 'core.json', 'sha256': digest((ROOT / 'capabilities/core.json').read_bytes())},
                {'path': '../projects/rpg-studio/revisions.json', 'sha256': digest(REVISION_SOURCE.read_bytes())},
                {'path': 'contract-revisions.json', 'sha256': digest((ROOT / 'capabilities/contract-revisions.json').read_bytes())}],
    'contracts': [dict(id=id, revision=contract_revisions[id], outcome=cells[0], acceptance=cells[-1], sourceLocator=id,
                       qualifierKeys=['planningFormat']) for id, cells in cap_rows]}
previous_catalog = ROOT / 'capabilities/studio.contracts.json'
if previous_catalog.is_file():
    old = {c['id']: c for c in json.loads(previous_catalog.read_text())['contracts']}
    for c in catalog['contracts']:
        if c['id'] in old:
            prior = old[c['id']]
            if c['revision'] < prior['revision'] or (c['revision'] == prior['revision'] and any(c[k] != prior[k] for k in ['outcome', 'acceptance', 'qualifierKeys'])):
                raise SystemExit('Contract changed without a new explicit revision: ' + c['id'])
catalog_hash = emit('capabilities/studio.contracts.json', catalog)
ledger = {'format': 'rpgtk-capability-ledger', 'version': 1, 'id': 'rpg-studio-capabilities', 'revision': REV,
    'records': caps, 'historicalEdges': [], 'productionRules': [],
    'identityNotes': ['Architecture definitions are generated from the exact Markdown source; shared core IDs retain their original meanings.',
                      'Definitions, candidate compositions, current implementation evidence and accepted results remain distinct.']}
requirements = [dict(id=id, title=cells[0], state='recorded-requirement', source=source['id'], sourceLocator=id)
                for id, cells in req_rows]
needs = [dict(id='studio:need:' + id.rsplit(':', 1)[-1], revision=REV, projectRequirementId='arch:requirement:r18',
    title='Provide: ' + id.rsplit(':', 1)[-1].replace('-', ' '), group='Studio capabilities',
    kind='capability-implementation-need', capabilityId=id, constraints=cells[0], acceptance=cells[-1],
    status='required-implementation', fulfillment='none-recorded', sourceIds=[source['id']], workItemIds=[])
    for id, cells in cap_rows]
need_by_cap = {n['capabilityId']: n for n in needs}
work_rows = rows('work')
work = []
for id, cells in work_rows:
    cap = re.search(r'arch:capability:[a-z-]+', cells[0]).group()
    need = need_by_cap[cap]
    w = dict(id=id, title=id.rsplit(':', 1)[-1].replace('-', ' ').capitalize(),
        requirement={'id': need['id'], 'revision': REV}, brief=cells[1], acceptance=cells[1],
        status='proposed', readiness='unverified', effortHours=None, assignedTo=None,
        routes=[dict(id='repository-route', label='Repository source and browser verification',
            tools=['repository-workflow'], toolCapabilities=['infrastructure:text-edit'],
            skills=['person:creative-direction'], personCapabilities=['person:creative-direction'],
            capabilityIds=[cap], inputIds=['studio:input:architecture-source'])], producesInputIds=[])
    work.append(w)
    need['workItemIds'].append(id)
workspace_need = need_by_cap['arch:capability:manage-projects']
work.append(dict(id='studio:work:workspace-foundation', title='Establish the two-project Studio workspace',
    requirement={'id': workspace_need['id'], 'revision': REV},
    brief='Track Studio as active and default, BSTW as held, one actual owner, reusable capability contracts, and unchanged Explorer/Player paths. This source increment supplies preparation, not an accepted complete Studio.',
    acceptance='Load both projects from source and staged records; preserve independent scenarios; reject mismatched contracts; verify source generation and local instructions.',
    status='source-increment-present-verification-separate', readiness='unverified', effortHours=None, assignedTo=None,
    routes=[dict(id='repository-route', label='Repository source and browser verification', tools=['repository-workflow'],
        toolCapabilities=['infrastructure:text-edit'], skills=['person:creative-direction'], personCapabilities=['person:creative-direction'],
        capabilityIds=['arch:capability:manage-projects'], inputIds=['studio:input:architecture-source'])], producesInputIds=[]))
workspace_need['workItemIds'].append(work[-1]['id'])
project = dict(version=1, id='rpg-studio', title='RPG Studio — building RPG Studio',
    planningFormat='rpgtk-studio-planning/0.2', planningRevision=REV, target='studio-browser',
    studioRef={'id': 'rpg-studio-owner', 'revision': REV, 'path': 'studio.json'},
    capabilitiesRef={'id': ledger['id'], 'revision': REV, 'path': 'capabilities.json'},
    intakeRef={'id': 'rpg-studio-intake', 'revision': REV, 'path': 'intake.json'},
    scope={'game': 'Use RPG Studio to drive its own development. The owner is the sole current user; browser first, the same repository can be cloned and served locally.',
           'confirmedRoute': ['Recover project context', 'Understand the relevant capabilities', 'Choose a bounded development need', 'Implement and verify', 'Record evidence and reopen'],
           'notes': ['BSTW is on hold as a requirements/reference project. No team staffing or schedule is inferred.']},
    projectRequirements=requirements, assetRequirements=needs, workItems=work,
    inputs=[{'id': 'studio:input:architecture-source', 'label': 'Pinned architecture requirement source', 'available': True,
             'evidence': 'docs/STUDIO_ARCHITECTURE_REQUIREMENTS.md SHA-256 ' + source_hash}],
    decisions=[{'id': 'studio:decision:priority', 'title': 'Studio is the active first project; BSTW held as reference', 'state': 'owner-decided', 'sourceIds': [owner['id']]},
               {'id': 'studio:decision:user', 'title': 'Exactly one current user: the owner', 'state': 'owner-decided', 'sourceIds': [owner['id']]}],
    milestones=[dict(id='studio:milestone:' + name, title=title,
        assetIds=[need_by_cap['arch:capability:' + cap]['id']], logic='all', sourceIds=[source['id']])
        for name, title, cap in [('workspace', 'Track independent projects', 'manage-projects'), ('foundation', 'Recover a connected model', 'recover-model'),
            ('perspective', 'Use a relevant graph perspective', 'understand-context'), ('contribution', 'Drive a contextual contribution', 'contribute-work'),
            ('integration', 'Review and select exact results', 'integrate-work')]],
    assetDependencies=[], authoringMappings=[{'assetId': n['id'], 'capabilityIds': [n['capabilityId']], 'sourceIds': [source['id']]} for n in needs],
    variants=[], reviews=[], buildSelections=[], sources=sources,
    coverageGaps=[{'id': 'studio:gap:interaction', 'description': 'The default project and composition definitions are available; a graph-centered interactive working loop remains the next product increment.'},
                  {'id': 'studio:gap:sync', 'description': 'Git is explicit synchronization. No automatic merge/conflict service or thick-client capability is claimed.'},
                  {'id': 'studio:gap:acceptance', 'description': 'Generated definitions and source checks do not accept all architecture capabilities.'}])
studio = dict(format='rpgtk-studio-planning-draft', version=1, id='rpg-studio-owner', revision=REV, title='Studio owner — sole current user',
    scale={'minimumPeople': 1, 'maximumPeople': 1, 'activePeopleCount': 1}, rosterComplete=True,
    people=[{'id': 'owner', 'name': 'Owner', 'capabilities': ['person:creative-direction'], 'willing': None, 'availabilityHours': None,
             'evidence': owner['id'], 'notes': 'One actual user; particular task willingness and capacity remain undeclared. AI assistance is a tool, not another teammate.'}],
    tools=[{'id': 'repository-workflow', 'label': 'Repository source workflow', 'available': True,
            'capabilities': ['infrastructure:text-edit'], 'capabilitySupport': {'infrastructure:text-edit': 'verified'},
            'support': 'Source editing and versioned files outside the Studio editor; no in-app editor implied.', 'evidence': 'Existing repository source workflow.'}],
    processes=[], values=[{'id': 'studio:value:source', 'rule': 'Definitions have one owned source; projections retain exact provenance.'},
                          {'id': 'studio:value:preserve', 'rule': 'Preserve Explorer/Player paths and behavior; keep project-specific facts in data.'}], sources=sources)
feasibility = dict(format='rpgtk-capability-feasibility', version=1, id='rpg-studio-feasibility', revision=REV,
    projectRef={'id': project['id'], 'revision': REV}, studioRef={'id': studio['id'], 'revision': REV}, capabilitiesRef={'id': ledger['id'], 'revision': REV},
    assumptions=[{'id': 'project.outputProfile', 'label': 'Output profile', 'type': 'enum', 'values': ['repository-source'],
                  'baseline': 'repository-source', 'owner': 'project', 'evidence': 'Browser-first, repository-backed owner direction.'}],
    profileAssumption='project.outputProfile', horizons=[{'id': 'current', 'label': 'Selected planning window; no capacity commitment', 'startDay': 0, 'endDay': 14}],
    defaultHorizon='current', windowBasis='Relative viewing window only; no actual availability, effort or completion date is inferred.', qualities=[],
    profiles=[{'id': 'repository-source', 'revision': REV, 'label': 'Repository source and browser', 'qualityIds': []}],
    applicability={'assets': {n['id']: True for n in needs}, 'work': {w['id']: True for w in work}},
    applicabilityReasons={'assets': {n['id']: 'Active Studio architecture scope; acceptance is separately evidenced.' for n in needs}},
    routeRules=[{'workId': w['id'], 'routeId': r['id'], 'when': True, 'useArtProfile': False, 'inputConditions': {}} for w in work for r in w['routes']],
    toolQualities={}, proposedCapabilities=[], questions=[], dependencyGates=[], contradictions=[],
    definitionGaps=['Architecture definitions do not establish implementation fulfillment.', 'Only the owner is recorded; capacity and task commitments remain unknown.'])
scenario = dict(id='S0', revision=REV, title='Recorded owner baseline', description='One actual user, no hypothetical contributors or assumed availability.',
    projectRef={'id': project['id'], 'revision': REV}, studioRef={'id': studio['id'], 'revision': REV}, capabilitiesRef={'id': ledger['id'], 'revision': REV},
    feasibilityRef={'id': feasibility['id'], 'revision': REV}, status='evidence-baseline', addPeople=[], peopleOverrides={}, toolAvailability={},
    inputAvailability={}, processAvailability={}, toolSupportOverrides={}, scheduledWork=[], projectAssumptions={}, viewingHorizon='current', toolQualityOverrides={})
scenarios = dict(format='rpgtk-studio-scenarios-draft', version=1, id='rpg-studio-scenarios', revision=REV,
    viewedScenarioId=None, adoptedScenarioId=None, scenarios=[scenario])
intake = dict(format='rpgtk-owner-intake', version=1, id='rpg-studio-intake', revision=REV, status='owner-directed', sources=sources,
    narrativePath='INTAKE.md', decisions=project['decisions'], constraints=['One actual current user', 'Browser first; clonable files', 'Preserve Explorer/Player', 'BSTW held as requirements reference'])
manifest = dict(format='rpgtk-planning-project', version=1, id=project['id'], revision=REV, title='RPG Studio', records={})
for key, filename, record in [('project', 'studio.project.json', project), ('studio', 'studio.json', studio), ('scenarios', 'scenarios.json', scenarios),
                               ('capabilities', 'capabilities.json', ledger), ('intake', 'intake.json', intake), ('feasibility', 'feasibility.json', feasibility)]:
    sha = emit('projects/rpg-studio/' + filename, record)
    manifest['records'][key] = {'path': filename, 'id': record['id'], 'revision': REV, 'sha256': sha}
manifest_hash = emit('projects/rpg-studio/project.manifest.json', manifest)
provider = {re.search(r'arch:capability:[a-z-]+', cells[0]).group(): id for id, cells in comp_rows}
compositions = []
for id, cells in comp_rows:
    provides = re.search(r'arch:capability:[a-z-]+', cells[0]).group()
    parts = []
    for cap in re.findall(r'arch:capability:[a-z-]+', cells[1]):
        p = {'id': cap.rsplit(':', 1)[-1], 'capability': cap}
        if cap in provider:
            p['composition'] = provider[cap]
        parts.append(p)
    compositions.append(dict(id=id, revision=REV, label=id.rsplit(':', 1)[-1].capitalize() + ' composition', status='candidate-design',
        provides=provides, contractRef={'id': provides, 'revision': contract_revisions[provides]}, qualifiers={'planningFormat': 'rpgtk-studio-planning/0.2'},
        operator='allOf', parts=parts, connections=[], acceptance=cells[-1], assetIds=[],
        illustratedByAssetIds=[need_by_cap[provides]['id']], decisionIds=[], gaps=[], scopeId='scope:studio-development'))
# Preserve architecture interface contracts as explicit connections on the Studio composition.
root_comp = next(c for c in compositions if c['id'] == 'arch:composition:studio')
endpoints = [('recover-model', 'recover-model'), ('recover-model', 'understand-context'), ('understand-context', 'contribute-work'),
             ('contribute-work', 'recover-model'), ('contribute-work', 'integrate-work'), ('integrate-work', 'integrate-work'),
             ('integrate-work', 'recover-model'), ('recover-model', 'recover-model'), ('recover-model', 'recover-model'),
             ('recover-model', 'recover-model'), ('manage-projects', 'manage-projects')]
for (id, cells), (a, b) in zip(rows('connection'), endpoints, strict=True):
    root_comp['connections'].append({'id': id, 'fromPart': a, 'toPart': b, 'contract': cells[1] + ' ' + cells[2], 'sourceLocator': id})
model = dict(format='rpgtk-capability-compositions', version=1, id='rpg-studio-compositions', revision=REV, projectRef={'id': project['id'], 'revision': REV},
    sourceIds=[source['id'], owner['id']], sourceAuthority='Architecture Markdown owns generated definitions; this is a checked projection, not a second editable authority.',
    nodes=[{'id': 'role:owner', 'kind': 'role', 'label': 'Owner driving Studio development'},
           {'id': 'scope:studio-development', 'kind': 'scope', 'label': 'Build RPG Studio', 'members': ['arch:capability:coordinate']}],
    compositions=compositions, links=[], lenses=[dict(id='lens:studio-owner', label='Studio owner', roleId='role:owner', scopeId='scope:studio-development',
        scale='project-capabilities', scenarioId='S0', focusIds=['arch:composition:studio'], nodeKinds=['capability', 'composition', 'composition-part', 'connection-contract', 'asset-need'],
        edgeKinds=['provides', 'has-part', 'requires-capability', 'supplied-by', 'connects-from', 'connects-to', 'illustrated-by'], hops=3, maxNodes=45,
        question='Which capabilities and compositions are needed to build the Studio, and which work can drive the next increment?')])
model_hash = emit('projects/rpg-studio/composition.model.json', model)
graph_hash = emit('projects/rpg-studio/graph.manifest.json', dict(format='rpgtk-capability-graph-inputs', version=1, id='rpg-studio-graph-inputs', revision=REV,
    planningManifest={'path': 'project.manifest.json', 'sha256': manifest_hash},
    model={'path': 'composition.model.json', 'id': model['id'], 'revision': REV, 'sha256': model_hash}))
index_path = ROOT / 'docs/planning/index.json'
if index_path.is_file():
    registry = json.loads(index_path.read_text())
    if registry.get('version') == 2:
        registry['capabilityCatalog']['sha256'] = catalog_hash
        for entry in registry['projects']:
            if entry['id'] == project['id']:
                entry['graph']['sha256'] = graph_hash
        emit('docs/planning/index.json', registry)

if '--check' in sys.argv:
    bad = [p for p, data in generated.items() if not (ROOT / p).is_file() or (ROOT / p).read_bytes() != data]
    if bad:
        raise SystemExit('Generated Studio records are stale: ' + ', '.join(bad))
    print('PASS: architecture-to-project projection, shared contracts and source hashes are current.')
else:
    for p, data in generated.items():
        target = ROOT / p
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    print('Generated', len(generated), 'Studio/catalog records from', len(req_rows), 'requirements,', len(cap_rows), 'capabilities and', len(comp_rows), 'compositions.')
