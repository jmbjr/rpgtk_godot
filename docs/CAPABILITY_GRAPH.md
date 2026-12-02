# Capability compositions and role perspectives

The normal Studio entry now uses the [focused graph workspace](GRAPH_WORKSPACE.md):
bounded role/scale/scope neighborhoods, witnessed summaries, selected-subject
inspection and source-pinned view persistence. The existing director is retained
as the Scenario lab. Presentation behavior and current limitations are owned
by that workspace document; this file owns the source graph contract.


The active first project is now [RPG Studio](../projects/rpg-studio/README.md).
[Workspace records](WORKSPACE_PROJECTS.md) retain BSTW on hold as requirements
evidence, import Studio architecture definitions and resolve shared capability
contracts independently of project names. The original BSTW proposal below
remains a reference dataset.


For the architecture's own requirements, capability/composition model,
connection contracts and implementation/evidence map, read
[STUDIO_ARCHITECTURE_REQUIREMENTS.md](STUDIO_ARCHITECTURE_REQUIREMENTS.md).
This file continues to own the implemented graph formats and projection contract.

Owner direction, November 28, 2026: retain granular connected information and
assemble a manageable view using role, scale, scope, focus and the current
question. The same role can investigate different scales. Director, Worker
Bee, Gardener, Data Squirrel and discipline lead are working hats; they do not
declare a roster, permissions, verified skills or an MMO implementation.

The [BSTW graph entry](../projects/bstw-demo/graph.manifest.json) pins the
existing planning manifest and the adjacent
[composition proposal](../projects/bstw-demo/composition.model.json).
The recovered owner-authored demo is the scope: A01–A06 and seven ordered
additions. The historical private single-screen demo remains requirements
evidence. [The intake](../projects/bstw-demo/INTAKE.md) owns decision authority
and unresolved creative choices.

## Authority and contract

| Record | Owns |
| --- | --- |
| Existing planning records | Requirements, work, declarations, scenarios, feasibility and intake evidence |
| Composition model | Proposed capability boundaries, composition designs, connection contracts, gaps, enabling work and lens recipes |
| Graph manifest | Exact SHA-256 pins for the planning manifest/model and recorded repository baseline |
| Generated graph | Derived nodes/edges, exact source pointers, complete source records and scenario-specific results |
| Lens preview | A bounded read-only neighborhood with omissions and boundary connections |

Existing IDs retain their meaning. `authoring:C01` and `player:C01` are
different capabilities; A05 remains the cave. Scoped routes use
`route:<work-id>:<route-id>`. Added definitions use `bstw:` IDs.
`workflow:W01`–`workflow:W07` reference existing W workflow meanings.

A capability states an assessable outcome under explicit conditions. Its
boundary is contextual. A composition is a candidate design providing one
capability through connected supporting capabilities. Parts are AND
requirements after conditions; multiple designs providing the same capability
are OR alternatives. A nested design must provide the part's capability.
Containment cycles are rejected; ordinary interaction/state/return cycles are
legal. Connection contracts and combined acceptance are separate obligations
from part acceptance.

Production and runtime abilities remain distinct. Creating the GAM supports
A06; following its bindings at Play is a runtime capability. `assetIds`
identifies required content needs, not existing files. Production output
examples use `illustratedByAssetIds` so an output never becomes its own input.

Every new composition is `candidate-design`, not an actual implementation.
The baseline contains no variants, reviews or selected builds. Exact
variant/requirement/review/build revision semantics remain owned by
[AUTHORING_WORKFLOW.md](AUTHORING_WORKFLOW.md).

## Export and inspect

From repository root, with Node 22 or newer:

```sh
node scripts/check-capability-graph.mjs
node scripts/export-capability-graph.mjs projects/bstw-demo/graph.manifest.json capability-graph.json
node scripts/export-capability-graph.mjs projects/bstw-demo/graph.manifest.json cave-tile-view.json lens:worker-cave-tile
```

The snapshot is `rpgtk-capability-graph`, version 1. Nodes have `id`, `kind`,
`label`, `data` and `provenance`. Edges have `id`, `from`, `to`, `kind`,
`assertion` and `provenance`. Assertions distinguish recorded relationships,
historical proposals, new proposals and derived results. Each source-record
node retains every original field, including undecomposed information. Entity
nodes expose source JSON pointers and fingerprints. Source records remain
inspectable but are excluded from most working recipes because they expose
the complete source document.

Edit the owning source and regenerate; the snapshot is no additional authority.
Changed source bytes require explicit revision/pin reconciliation. The existing
director's manifest and source revisions remain unchanged by this proposal.
Existing feasibility evaluation is reused for five scenarios. Scenario results
and hypothetical providers remain isolated from baseline facts. Old support
claims retain their recorded checkpoints; the graph does not reverify tools.
No composition-level fulfillment evaluator or runtime execution is introduced.

## First proposal and open modeling work

The 13 candidate designs cover whole-demo composition; cave launch; connected
world; resident response; quest loop; item-controlled access; discoveries and
countdown; ending/replay; new/imported/authorized-existing tile alternatives;
indexed tileset production; and contextual contribution/reopening.

Three new enabling-work proposals address missing resident, quest and access
brief producers. They remain outside the executable work queue and produce no
inputs until performed. Other explicit gaps include final integration input
closure, actual runtime proof, unsubmitted variants and current versus
historical team-size direction. The owner now describes about five or six
people; the pinned studio baseline permits one to five and records only the
director. Neither source supplies an actual six-person roster or capacity.

Transparency and access-transfer parameters remain unknown. They must be bound
to a selected asset/interaction use before feasibility integration; this
proposal does not override existing scenarios. Optional startup/audio/menu/save
choices and deferred companion details remain outside mandatory completion.
Per-resident details, exact story/art, counts and effort remain open.

## Viewer iteration handoff

Nine recipes cover director/demo, director/launch, worker/tile, worker/quest,
gardener/launch, squirrel/game, squirrel/tile, squirrel/evidence and art lead.
`projectLens` supports focus/type/hop/node/scenario changes while preserving
identities. S0 is the default; hypothetical scenario results are not mixed in.

The preview is a deterministic adjacency probe. `scopeId` names the curated
recipe context; explicit seeds, types and hop bounds implement its current
boundary. Semantic aggregation, richer scope membership and relevance ranking
remain viewer work. Every preview reports omitted nodes/edges, boundary
connections and truncation. An omitted relationship cannot establish absence.
Presets do not grant authorization, assign work or verify a person's skills.

The first focused-view increment now demonstrates the same focal subject across
roles/scales; full acceptance continues to require the following: show
one role at multiple scales; explain grouping membership and connection
evidence; retain proposal/assumption states and navigation context; and present
one worker's purpose, inputs, output, acceptance and submission linkage.
Do not show the entire graph by default or return to the overloaded
form/accordion flow. The bounded read-only role viewer is delivered; login, XP, model editing and
shared submission services remain unimplemented. Workspace staging now includes pinned project graph models and catalog sources, while full derived snapshots remain CLI/CI outputs.

## DODGE boundary

The pinned DODGE 0.2.1 specification, guide and schema were consulted. This is
an adjacent application planning model, not a DODGE game document or conformance
claim. Work coordination and view recipes must not become hidden neutral game
semantics. A future bridge needs explicit source/sidecar mappings and schema
validation; no fabricated game inventory is supplied here.

## Capability curation overlay

[Capability editing](CAPABILITY_EDITING.md) owns the source-pinned journal and
working graph: stable definition identities, composition versus merge, archived
lineage, role placement and decomposition obligations, and separate acceptance.
Base records stay recoverable; working records have explicit canonical hashes.
The browser exposes retained edit events and request dependencies in the graph.
