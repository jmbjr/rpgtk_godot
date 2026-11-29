# Studio architecture requirements — 0.2.0

| Field | Value |
| --- | --- |
| Requirement-set ID | `arch:requirements:studio` |
| Document version / revision | `0.2.0` / `2` |
| Recorded | November 28, 2026, America/Los_Angeles |
| Implementation baseline | `4ecae3926d12c98b7956d6ec76d3ed76bdee3c21`, main after #153; workspace preparation is the next increment |
| Scope | Rpgtk Studio's connected production model, capability composition, perspective projection, and contribution/review/build boundaries |
| Authority | Records the owner's direction and proposes its architectural decomposition; individual composition choices remain reviewable |
| Dogfooding boundary | This document owns architecture definitions; `projects/rpg-studio/generate-records.py` projects its ID-bearing tables into pinned Studio planning/composition records and shared capability contracts. Generated definitions are checked for drift. |

This is the version of this **requirements set**, not a new version of the
whole Rpgtk application. The current graph generator is
`rpgtk-capability-graph/0.1.1`; graph, composition-model and graph-input-manifest
formats are version `1`. The existing feasibility evaluator is
`rpgtk-director/0.3.1`. These identities must remain independent.

The Studio must let a small team capture granular knowledge, understand a
relevant part of the connected model, find useful work, create traceable
variants, and integrate exact reviewed results. Director, Worker Bee,
Gardener/Stage Manager, Data Squirrel and discipline lead are working
perspectives. A person can change perspective, and the same perspective can
operate at different scales and scopes.

Current owner direction: **RPG Studio is the active first project, with exactly
one current user: the owner.** Use Studio to drive its own development. BSTW is
on hold and remains available as requirements/reference evidence. These are
separate project contexts in one repository; neither project owns the other.
Shared capability definitions and explicit per-use contracts enable reuse.
There is no requirement for a special cross-project composition type or a
manually maintained project-to-project dependency edge.

The immediate implementation is the graph foundation and bounded data
previews. A usable graph viewer is next. Contextual production, review and
build services remain follow-on capabilities; this document does not report
them as shipped or resume paused editor work in #146.

## 1. Source ownership and interpretation

| Source | Owns / supplies |
| --- | --- |
| Owner direction in this conversation | Granular capture, connected compositions, role/scale/scope views, contextual work, human-guided curation, cooperative studio metaphor and this architecture-document request |
| [CAPABILITY_GRAPH.md](CAPABILITY_GRAPH.md) | Current graph/model formats, exporter, bounded projection behavior and graph-viewer handoff |
| [CAPABILITY_PROGRESSION.md](CAPABILITY_PROGRESSION.md) | Capability/profile/route refinement, assumptions and feasibility requirements |
| [STUDIO_PLANNING.md](STUDIO_PLANNING.md) | Implemented loading, evaluation, persistence and evidence boundaries |
| [AUTHORING_WORKFLOW.md](AUTHORING_WORKFLOW.md) | W01–W07, assignments, exact variant/review/build relationships |
| [AUTHORING_CAPABILITIES.md](AUTHORING_CAPABILITIES.md) | C-series production abilities and alternative routes |
| [BSTW intake](../projects/bstw-demo/INTAKE.md) and [graph proposal](../projects/bstw-demo/GRAPH.md) | Owner game decisions, open creative choices and the first project-specific example |
| This document | Architecture-level requirements and their proposed capability/composition traceability |

Detailed record contracts stay with their owning documents. A requirement here
must not silently redefine them. A conflict needs an explicit reconciliation,
with the sources and affected revisions retained.

`arch:requirement:*`, `arch:capability:*`, `arch:composition:*`,
`arch:connection:*`, `arch:acceptance:*` and `arch:work:*` are qualified
architecture-source identities, used verbatim in generated records. They do not rename existing player, authoring,
workflow or asset IDs. The generated Studio records import these tables through
an explicit source/hash mapping. Importing a definition does not implement the
ability or establish fulfillment.

In compact cross-references, `r01` means `arch:requirement:r01` and `a01`
means `arch:acceptance:a01`, with the same convention for the other numbers.

Here **shall** describes required behavior at the stated delivery boundary.
**Foundation** means the current graph/planning increment; **Viewer** means
the next interactive perspective increment; **Workflow** means subsequent
contextual production and integration. These are dependency boundaries, not
dates, assignments or completion claims.

## 2. Units and relationships

| Unit | Meaning and required distinction |
| --- | --- |
| Requirement | A sourced need or constraint, with revision and observable acceptance |
| Capability | An assessable ability to achieve an outcome under stated conditions; its useful boundary depends on context |
| Composition | A design connecting supporting capabilities to provide a capability at a selected boundary |
| Connection contract | What collaborating parts exchange or preserve, including compatibility and failure behavior |
| Implementation variant | A particular produced implementation and exact content revision; a composition design is not evidence that it exists |
| Evidence / support claim | A scoped claim about a particular revision, target and check; inspection, execution and authoring evidence differ |
| Work item | A bounded contribution to a need, model, implementation or verification result |
| Perspective | Role, scale, scope, focus, current question and scenario context over the same stable graph |

An entity may be a whole at one boundary and a component at another. No
universal smallest capability, mandatory level ladder or one-parent hierarchy
is required. Shared capabilities may participate in several compositions.
An aggregation must identify its members and meaning, while leaving their
identities available for inspection.

Composition parts are AND requirements after their conditions. Several
compositions providing the same capability are OR alternatives. Conditional
parts need an explicit condition and context binding; unknown is preserved.
Mandatory containment cycles are invalid. Interaction, return-path and state
cycles may be valid and must not be rejected merely because they form a cycle.
Combined acceptance covers the connections and resulting behavior as well as
the parts. Completing parts does not automatically fulfill the whole.

## 3. Architecture requirement ledger

| Requirement ID | Required behavior | Delivery boundary |
| --- | --- | --- |
| `arch:requirement:r01` | Preserve stable qualified identities, exact revisions, source authority and provenance; generated views shall not become independent definitions. | Foundation |
| `arch:requirement:r02` | Represent granular definitions with explicit missing detail, open decisions and incomplete acceptance. Interactive capture shall allow useful fragments before full organization. | Foundation records; Viewer capture |
| `arch:requirement:r03` | Represent capability outcomes, supporting compositions, AND/OR/conditional dependencies and explicit connection contracts; retain combined acceptance separately from part acceptance. | Foundation structural model; fulfillment evaluation later |
| `arch:requirement:r04` | Distinguish requirements, capabilities, designs, assets, work, contributor skills, tool support, variants, reviews and build selections. | Foundation and Workflow |
| `arch:requirement:r05` | Evaluate applicability, technical route support, input readiness, contributor fit/availability and fulfillment independently; preserve unknowns and excluded-case explanations. | Foundation, within recorded evaluator scope |
| `arch:requirement:r06` | Keep scenario hypotheses separate from recorded facts and outputs. A scenario shall pin its sources; assumptions shall create no assets, acceptance, commitments or schedule. | Foundation |
| `arch:requirement:r07` | Determine a working view from independently meaningful role, scale, scope, focus, question and scenario context; support one role at multiple scales and one focal subject across perspectives. | Viewer; Foundation recipes are partial support |
| `arch:requirement:r08` | Change grouping and explanation at a boundary while preserving underlying identity, navigational focus and access to supporting detail; scale changes shall do more than magnify the drawing. | Viewer |
| `arch:requirement:r09` | Bound visible neighborhoods and expansion; disclose filtered/truncated nodes and edges and retain inspectable boundary connections. Omission shall not imply absence. | Foundation previews; Viewer interaction |
| `arch:requirement:r10` | Explain why an entity or connection is relevant, its evidence, and any assumption. Human/AI-suggested groupings and links shall remain attributable proposals until deliberately adopted. | Foundation provenance; Viewer curation |
| `arch:requirement:r11` | Expose bounded work with purpose, exact need, prerequisites, production alternatives and acceptance. Explain contributor fit separately from readiness and verified tool support. | Foundation derivation; Workflow interaction |
| `arch:requirement:r12` | Preserve assignment context automatically when producing/importing a proposed variant: exact requirement, work, contributor, route and content/source identity shall survive save/reopen. | Workflow, W03/W04/W07 |
| `arch:requirement:r13` | Review exact revisions and select exact target-compatible revisions independently; retain provisional limits, dependency closure and stale-review explanations. | Workflow, W05/W06; current metadata checks are partial |
| `arch:requirement:r14` | Reproduce derived data from exact inputs and evaluator versions. Reject stale, invalid or contradictory inputs explicitly; interactive loads shall retain the last valid state instead of silently substituting stale data. | Foundation; viewer-state recovery extends it |
| `arch:requirement:r15` | Keep project/game facts in owned data, production/runtime logic generic, and private originals local unless separately authorized. Apply pinned DODGE contracts only at explicit interchange boundaries. | All boundaries |
| `arch:requirement:r16` | Support a small team with overlapping/changeable hats, discoverable bounded context and reusable capabilities. Accounts, MMO infrastructure and progression mechanics shall not be prerequisites of the initial Studio loop. | Viewer and Workflow |
| `arch:requirement:r17` | Record implementation, automated checks, deployment, exercised game behavior, owner acceptance and native parity separately; counts of tasks or parts shall not imply percent complete. | All boundaries |
| `arch:requirement:r18` | Model architecture changes through the same explicit need → capability/composition → work → exact revision → evidence relationships used for game work; preserve the owning source when projecting them. | This document and checked workspace projection |
| `arch:requirement:r19` | Track independent projects with lifecycle, default selection and isolated scenario/graph identities. Resolve reusable compositions by qualified capability ID, contract revision and required qualifiers, never project-name inference. | Workspace foundation |
| `arch:requirement:r20` | Preserve browser operation and a clonable local repository using the same files/contracts. Local execution and later optional heavier clients shall not require moving or breaking Explorer/Player. Git synchronization is explicit; automatic sync/conflict resolution remains separate. | Workspace foundation; heavier clients later |

## 4. Capability catalog

Every capability below has an outcome, necessary context, produced result and
observable acceptance. The catalog describes required abilities; Section 7
records which parts are actually implemented.

### Boundary capabilities

| Capability ID | Outcome | Input context → result | Acceptance |
| --- | --- | --- | --- |
| `arch:capability:coordinate` | Coordinate game production through a shared, traceable Studio | Project/studio sources and human direction → understandable context and linked contributions/integration decisions | `arch:acceptance:a07` |
| `arch:capability:recover-model` | Recover a trustworthy connected production model | Exact source records and explicit definitions → validated, reproducible connected model | `arch:acceptance:a01`, `arch:acceptance:a02` |
| `arch:capability:understand-context` | Understand the small relevant portion for the current role and question | Connected model plus perspective/context → bounded, explainable working view | `arch:acceptance:a03`, `arch:acceptance:a04` |
| `arch:capability:contribute-work` | Find and perform a suitable bounded contribution | Need, brief, routes, inputs and contributor context → attributed proposed variant with retained links | `arch:acceptance:a05` |
| `arch:capability:integrate-work` | Assess and integrate selected exact results | Variant/requirement revisions, target and evidence → scoped review and explicit compatible selection | `arch:acceptance:a06` |
| `arch:capability:manage-projects` | Track independent project contexts with reusable capabilities | Workspace/project records → active or held projects, isolated state and explained capability candidates | `arch:acceptance:a08` |

### Supporting capabilities

| Capability ID | Outcome and input → output contract | Acceptance |
| --- | --- | --- |
| `arch:capability:capture-definitions` | Record a fragment, need, constraint, evidence or decision with stable identity and authority; incomplete input → explicit definition with known gaps | Reopen the fragment, recover its source and unknowns, and add a connection without changing its identity. Relates to r01/r02. |
| `arch:capability:validate-compositions` | Check capability parts, providers, connections, gates and conditions; candidate design → valid structure or specific diagnostics | Reject missing part/provider references, mismatched provided abilities and forbidden containment cycles; preserve legal state cycles and unresolved acceptance. Relates to r03. |
| `arch:capability:evaluate-conditions` | Evaluate an exact scenario against recorded route/profile/input/provider conditions → separate explained applicability/support/readiness results | Changing one assumption changes the appropriate result without changing baseline facts, producing outputs or treating unknown as false. Relates to r05/r06. |
| `arch:capability:derive-graph` | Project exact owned records and composition definitions → typed nodes/edges with source pointers, fingerprints and assertion classes | Regenerate identical data; each edge resolves; original source fields remain recoverable. Relates to r01/r04/r14. |
| `arch:capability:select-neighborhood` | Apply a perspective, membership policy and bounds to a focal subject → bounded neighborhood and aggregation membership | Same role at two scales yields meaningfully different context; omitted relationships remain discoverable. Relates to r07–r09. |
| `arch:capability:explain-neighborhood` | Present why visible groups, nodes, links and exclusions matter → inspectable explanation/evidence and navigable detail | Follow a summary to supporting records and return to the prior focal context; confirmed, proposed and hypothetical relationships remain distinct. Relates to r08–r10. |
| `arch:capability:curate-model` | Investigate missing/conflicting links or grouping boundaries → attributed model-change proposal and deliberate source revision | Show the source, reason and affected records; adopting a change updates the owning model and invalidates affected derived results. Relates to r02/r10/r18. |
| `arch:capability:prepare-match-work` | Connect needs to briefs, inputs and viable alternative routes, then compare contributor context → explained work options and blockers | Show a matching route, an excluded/unknown option, and separate skill/tool/input/availability explanations; make no automatic schedule. Relates to r05/r11/r16. |
| `arch:capability:submit-variant` | Carry an opened assignment through internal production or external import → exact attributed proposed variant revision | Save/reopen source/output and requirement/work/contributor/route links; allow competing and partial variants without accepting the whole need. Relates to r12. |
| `arch:capability:review-revision` | Assess a specific result against a specific need/target → scoped decision and evidence | A changed requirement or variant does not inherit acceptance; provisional limits and requested changes remain attached. Relates to r13. |
| `arch:capability:select-build` | Choose exact revisions and their compatible dependencies → target build selection or explained conflicts/gaps | Validate target/reference/dependency closure; selection does not erase review limits or rewrite other builds. Relates to r13. |
| `arch:capability:reopen-trace` | Persist and recover exact inputs, assumptions and supported context → reproducible state and lineage | Fresh session recovers the selected revisions and identifies missing bytes, stale pins and unsupported state rather than guessing. Relates to r01/r12/r14/r17. |
| `arch:capability:resolve-capabilities` | Match a required capability contract to candidate composition offers independent of project ownership → exact matches, incompatible revisions/qualifiers and unresolved needs | Match on qualified identity, exact contract revision and declared qualifiers; preserve originating project/lifecycle/evidence and never infer verified support from a design match. Relates to r19/r20. |

## 5. Architecture compositions

These are designs of collaborating capabilities. A named source module is
implementation evidence for a part, not the definition of the capability.
All parts below are AND obligations within the stated composition scope.
Alternative routes and conditional obligations are listed separately.

| Composition ID | Provides | Supporting parts | Combined acceptance |
| --- | --- | --- | --- |
| `arch:composition:studio` | `arch:capability:coordinate` | `arch:capability:recover-model`, `arch:capability:understand-context`, `arch:capability:contribute-work`, `arch:capability:integrate-work`, `arch:capability:manage-projects` | a07/a08; a complete loop retains context and exact lineage across project and workflow boundaries |
| `arch:composition:foundation` | `arch:capability:recover-model` | `arch:capability:capture-definitions`, `arch:capability:validate-compositions`, `arch:capability:evaluate-conditions`, `arch:capability:derive-graph`, `arch:capability:reopen-trace` | a01/a02; source changes propagate through validation and derivation with explicit version reconciliation |
| `arch:composition:perspective` | `arch:capability:understand-context` | `arch:capability:select-neighborhood`, `arch:capability:explain-neighborhood`, `arch:capability:reopen-trace` | a03/a04; changing perspective changes relevant explanation while preserving focus, identity and traceability |
| `arch:composition:contribution` | `arch:capability:contribute-work` | `arch:capability:prepare-match-work`, `arch:capability:submit-variant`, `arch:capability:reopen-trace` | a05; opening work and saving/importing its result preserves context without manual relinking |
| `arch:composition:integration` | `arch:capability:integrate-work` | `arch:capability:review-revision`, `arch:capability:select-build`, `arch:capability:reopen-trace` | a06; selected exact dependency revisions correspond to their scoped review evidence |
| `arch:composition:workspace` | `arch:capability:manage-projects` | `arch:capability:resolve-capabilities`, `arch:capability:derive-graph`, `arch:capability:reopen-trace` | a08; project selection/lifecycle, independent state and capability-contract matching survive source/staged/local loading |

`arch:capability:curate-model` supports maintenance of all four compositions.
It can be performed before, between or during contributions; it is not an
artificial prerequisite that requires every contributor to curate the graph.
The same `reopen-trace` ability is shared across compositions, not duplicated
as unrelated features or resource budgets.

```mermaid
flowchart TD
    Studio["Coordinate production"] --> Foundation["Recover connected model"]
    Studio --> Perspective["Understand relevant context"]
    Studio --> Contribution["Contribute contextual work"]
    Studio --> Integration["Review and select results"]
    Foundation --> Perspective
    Perspective --> Contribution
    Contribution --> Integration
    Integration --> Foundation
```

The lower arrows describe information flow, including a legitimate feedback
cycle. They do not create a cycle in mandatory composition containment.

### Connection contracts

| Connection ID | Boundary | Information that must remain connected | Failure / acceptance behavior |
| --- | --- | --- | --- |
| `arch:connection:k01` | Owned sources → foundation | Stable identities, source authority, exact revisions/hashes, explicit assumptions and composition definitions | Reject stale/unresolved required sources; never substitute a copied dashboard as authority. |
| `arch:connection:k02` | Foundation → perspective | Typed relationships, context-specific conditions, assertion classes, evidence, scenario and source fingerprints | A grouping or filter cannot promote a proposal to fact or hide uncertainty as completion. |
| `arch:connection:k03` | Perspective → contribution | Exact need/work references, bounded brief, inputs, selected route and relevant acceptance | A contributor sees what to produce and why; perspective switching preserves assignment identity. |
| `arch:connection:k04` | Contribution → owned sources | Work, exact requirement, contributor, route, editable source/output and content revision | Submission automatically creates linked proposed data; partial work does not fulfill the parent need. |
| `arch:connection:k05` | Contribution → review | Exact submitted revision, requirement revision, target/scope and evidence | Later edits create new revisions; old acceptance remains attached to old content. |
| `arch:connection:k06` | Review → selection | Exact reviewed revisions, decisions, provisional limits and dependency/output mappings | Selection checks compatibility/closure and retains unresolved or deliberately provisional choices. |
| `arch:connection:k07` | Selection → foundation/perspective | Selected uses and build identity with separate review/fulfillment evidence | Views explain accepted-but-unused and selected-provisional results independently. |
| `arch:connection:k08` | Curation → owned sources | Proposed link/grouping, author, source, reason, affected records and adoption decision | Source changes are deliberate and revisioned; regenerated results identify their new inputs. |
| `arch:connection:k09` | Scenario → derivation | Exact source pins and typed overrides; viewing horizon distinct from capacity/assignment | Excluded dependencies do not become blockers; unknown and conflicting assumptions remain explicit. |
| `arch:connection:k10` | Save → reopen | Exact record/content references and supported view/assignment state | Recover the same interpretation or explain the missing/stale information; no guessed recovery. |
| `arch:connection:k11` | Capability need → composition offer | Qualified capability, exact contract revision and required qualifiers; origin project retained as provenance | Match independently of project title/path. Report unsupported/unknown qualifiers and candidate evidence; never adopt an implementation or produce work automatically. |

### Alternatives and conditions

| Choice / condition | Composition rule |
| --- | --- |
| Internal editor OR external production plus import | Either route may supply `submit-variant` when it preserves the same assignment, source/provenance and exact revision contract. Native/external support needs its own evidence. |
| Different tools/people providing the same ability | Routes are OR alternatives. Requirements within one route remain AND obligations; incompatible partial tool support must not be combined into fictitious verified support. |
| Selected target/profile | Apply its output, quality and prerequisite conditions before evaluating feasibility; retain excluded and unknown branches with reasons. |
| A role at another scale/scope | Choose another projection over the same model; no copied project, renamed asset or new skill claim is created. |
| Actual variant or requirement changes | Re-evaluate affected review/selection evidence against exact revisions; preserve old evidence without silently inheriting it. |
| Authentication, XP or an MMO-like world is later selected | Add explicit capabilities/compositions and acceptance then; these mechanics are not required to establish the initial Studio production loop. |

## 6. Acceptance scenarios

| Acceptance ID | Procedure and required visible or recorded result | Requirements covered |
| --- | --- | --- |
| `arch:acceptance:a01` | Load exact project/studio/capability/intake/scenario/feasibility/model inputs and export the graph. Reopen/regenerate and compare. Change source bytes without repinning: reject with a source-specific error. | r01, r04, r14 |
| `arch:acceptance:a02` | Use a diagnostic composition with alternate providers, an unknown conditional part and a connection contract. Reject a missing reference, provider mismatch and containment cycle; retain a legal state cycle. Verify that part success alone creates no whole-composition acceptance. | r02, r03, r17 |
| `arch:acceptance:a03` | Start from A01 as Director, then Worker Bee; inspect the same need at scene, tileset and tile-work boundaries. Preserve identity/focus, explain grouping membership, and expose necessary worker context without the whole project being expanded. | r07, r08, r09, r11, r16 |
| `arch:acceptance:a04` | As Data Squirrel, compare whole-game composition and tile-production detail. Follow a connection to evidence, inspect exclusions/truncation, propose a missing link, and return to the prior focal context. The proposal remains distinguishable from adopted facts. | r02, r07, r08, r09, r10 |
| `arch:acceptance:a05` | Open a bounded synthetic tile assignment through a suitable route; create/import one contribution and save/reopen it. Recover exact requirement/work/contributor/route/content links. Keep it proposed and partial; allow another variant. Withdraw a hypothetical provider and show changed staffing separately from technical viability. | r04, r05, r06, r11, r12, r14 |
| `arch:acceptance:a06` | Review one exact synthetic variant and select it for a target with explicit dependencies. Change content or requirement revision: acceptance does not transfer. Reject incompatible dependencies; retain explicit provisional decisions and accepted-but-unused variants. | r04, r13, r17 |
| `arch:acceptance:a07` | Run a01–a06 as one coherent workflow, then trace a selected result back to work, requirement and source. Repeat with this document's architecture need rather than game artwork. Record implementation/check/deployment/owner-acceptance evidence separately. | r01–r18, including r15 through source/privacy and generic-domain checks |
| `arch:acceptance:a08` | Open Studio as default with the owner as its sole actual user; open held BSTW without recommending production work. Edit a Studio scenario, switch projects and return without mixing data. Resolve a need through another project's matching composition contract without a project-specific edge; reject wrong revisions/qualifiers and preserve unresolved needs. Stage and serve the same records locally without moving Explorer/Player. | r01, r04, r06, r14, r18–r20 |

These are architectural acceptance obligations, not claims that all steps pass
today. Use synthetic content for checks. The recovered BSTW data supplies scope
and continuity; it supplies no newly created game art or owner-accepted build.

## 7. Current implementation and evidence

At the pinned main commit, both the graph and viewer/deployment CI workflows
completed successfully. This establishes automated evidence at that commit;
this documentation task does not rerun the deployed UI or claim owner acceptance.

| Capability area | Baseline evidence | Current boundary / missing part |
| --- | --- | --- |
| Definition/source recovery | [load-plan.mjs](../planning/load-plan.mjs), source records and manifests | Validated authored files are available; quick interactive fragment capture is not. |
| Composition structure | [capability-graph.mjs](../planning/capability-graph.mjs), `buildCapabilityGraph` | Validates references, providers, conditions and containment; no general composition fulfillment evaluator. |
| Condition/support evaluation | [feasibility.mjs](../planning/feasibility.mjs), `derivePlan` | Bounded target/profile/window support; C01 quality refinement is partial coverage, not universal production support or a schedule. |
| Graph derivation | [export-capability-graph.mjs](../scripts/export-capability-graph.mjs) | Self-contained typed graph with source pointers, complete source records and scenario-isolated results; CLI export, not live viewer integration. |
| Neighborhood selection | `projectLens` in capability-graph.mjs; nine recipes in the [BSTW model](../projects/bstw-demo/composition.model.json) | Deterministic bounded adjacency. Role/scale/scope/question are recipe context; independent interactive controls, semantic aggregation and richer scope membership remain unimplemented. |
| Explanation/curation | Provenance, assertion classes, gaps, boundary disclosures and editable source definitions | Inspectable JSON/manual source edits; no integrated graph inspector, curation/adoption UI or preserved perspective navigation. |
| Work preparation/matching | Existing project work/routes, director and feasibility results | Inputs/blockers and hypothetical provider support are derived; no complete contextual editor-launch/submission loop on main. |
| Variant submission | W03/W04/W07 contract; #146 remains paused | Main has no completed source/output submission workflow; synthetic metadata checks do not establish it. |
| Review/build selection | Existing planning validation/counts and W05/W06 contract | Minimal exact-revision metadata checks; no full review service, target compatibility/dependency-closure service or accepted BSTW build. |
| Reopen/trace | Pinned loaders, graph export and scenario export/import | Reproducible data paths; assignment artwork and interactive perspective-state recovery require their own implementation. |
| Architecture dogfooding | Versioned Markdown ledger, generated Studio records and workspace contracts | Checked source-to-project import and shared contracts; interactive architecture perspectives remain follow-on work. |

Existing Explorer graph inspection and limited Toolkit Play are separate
capabilities. They do not establish Studio authoring, this viewer's navigation,
or execution of the uncreated BSTW demo.

Current checks, from repository root with Node 22 or newer:

```sh
node projects/bstw-demo/verify-plan.mjs
node scripts/check-feasibility.mjs
node scripts/check-capability-graph.mjs
node scripts/check-studio-browser.mjs
```

The first three cover data/evaluator structure and isolation; the last checks
the existing director and requires its browser-test dependencies. They do not
implement or prove a03–a07's missing interactive/workflow behavior.

## 8. Open work and next complete capability

These are proposed architecture work records, not scheduled tasks or additions
to the current executable BSTW work inventory.

| Work ID | Linked capability / requirement | Bounded output and acceptance |
| --- | --- | --- |
| `arch:work:perspective-loop` | `arch:capability:understand-context`; r07–r10 | Next complete viewer increment: open the saved graph through a normal Studio entry, change role/scale/scope around one focal subject, inspect evidence and omitted boundaries, and return without losing context. Verify the interactive parts of a03/a04. |
| `arch:work:capture-curation` | `arch:capability:capture-definitions`, `arch:capability:curate-model`; r02/r10 | Capture an incomplete fragment and an attributed relationship/grouping proposal, deliberately adopt it into the owning model and reopen it. Show affected source revision and derived changes. |
| `arch:work:architecture-import` | `arch:capability:recover-model`, `arch:capability:curate-model`; r18 | Maintain the checked architecture-to-project mapping and shared contract source pins. Import these exact IDs/source locators without a second editable authority; this source projection is present in the workspace increment. |
| `arch:work:contextual-contribution` | `arch:capability:contribute-work`; r11/r12 | Implement W03/W04/W07's synthetic assignment → proposed source/output variant → fresh reopen path after the foundation/viewer work; this record does not automatically resume #146. |
| `arch:work:review-selection` | `arch:capability:integrate-work`; r13 | Implement exact review and target/dependency-compatible selection with stale/provisional behavior; prove a06 separately from saving a submission. |

Before implementing `perspective-loop`, select one bounded interaction design
and record how scope membership, aggregation, visual density and navigation
will work. The architecture requires a graph-centered working environment and
local meaningful clusters; it does not prescribe a particular layout engine.
Small supporting controls are acceptable. A generic form/accordion dashboard
or an all-nodes network does not satisfy the intended perspective experience.

Actual roster/capacity, exact per-use composition parameters, role/permission
policy, shared backend, effort and schedules remain explicit unknowns or later
decisions. Role selection alone shall not assert authority, proficiency or
availability. No calendar commitments are inferred.

## 9. DODGE, runtime and private-source boundary

The pinned DODGE 0.2.1
[specification](https://github.com/jmbjr/DODGE/blob/master/draft/v0.2.1/DODGE_SPEC.md),
[implementation guide](https://github.com/jmbjr/DODGE/blob/master/draft/v0.2.1/IMPLEMENTATION_GUIDE.md)
and [JSON schema](https://github.com/jmbjr/DODGE/blob/master/draft/v0.2.1/schemas/dodge.schema.v0.2.1.json)
were consulted for this boundary. The specification is normative, the guide
supplies implementation guidance, and the schema validates DODGE JSON.

The Studio planning graph and this Markdown ledger are adjacent application
models, not DODGE documents. They make no DODGE conformance or executable-game
claim. A future bridge shall declare its source/sidecar mapping and semantic
ownership and validate actual DODGE output against the pinned schema. Work,
staffing and view metadata shall not become hidden game semantics or
target-generated authority. Format gaps remain explicit rather than being
filled with invented game objects/rules.

Generic Explorer/runtime/authoring code consumes explicit content and preserves
existing identities/resolution/evidence contracts. Original private ZIPs,
assets, source and DLLs remain local unless separately authorized; public
requirement summaries do not authorize republishing their bytes.

## 10. Change and review rules

Update this requirement-set version/revision when its architectural obligations
change, preserving stable IDs and recording replacement/deprecation links when
needed. Update detailed contracts in their owning documents rather than copying
them into another authoritative dataset. A new source revision requires
explicit projection/migration decisions where relevant.

The document itself is a proposed architecture-source artifact. Its exact Git
commit identifies the reviewable revision. Review and checked graph import should
refer to that revision and its source locators; they must not claim that writing
these requirements fulfilled them. This is the architecture's own first
requirement → capability → composition → work → evidence chain.
