# Director product composition overview

Owner direction, December 1, 2026: begin with the whole high-level composition
from the Director's perspective. One top capability represents the final product
concept. Relevant capabilities and their dependency connections must remain
visible together; disconnected nodes are possible modeling gaps.

Open `planning/` without saved view query parameters for the default **Director →
Composition** entry. It overrides the former default surface at the normal entry;
an explicit URL or imported saved view can still open Capabilities or Graph.

The product label comes from the registered project, attached to its explicitly
recorded product capability identity. This does not create a duplicate capability.
Role relevance uses the same implementation inventory as Capabilities; the product
root is always retained for orientation. All capabilities switches to the entire
project capability set, including model-only capability definitions. No 5/7/10-node
limit applies. The raw asset/evidence/work graph remains available through local
neighborhood investigation rather than being expanded into this high-level map.

## Topology and navigation

An arrow runs **prerequisite → supported capability**, toward the product at the
top. Composition parts are AND prerequisites within a design; alternative designs
remain OR choices. Multiple uses of a shared capability remain multiple arrows.
A role may omit a prerequisite; it still contributes to status. Nodes disclose
that count, and inspection exposes the prerequisite identities and reasons.
Paths through omitted intermediate capabilities retain source witnesses.
Conditional/alternative edges are dashed; inspection preserves their source.
False conditions exclude a prerequisite from the current status calculation;
unknown conditions remain unresolved blockers. Structural orphan reachability
uses recorded composition paths regardless of scenario applicability.

A node is an orphan when no recorded composition path reaches the explicit product
root. It stays in a separate red region. This flags a potential missing connection;
it does not automatically attach it to the product or prove its definition is bad.
Contributor/support definitions may deliberately lack product composition links.
The graph does not silently reinterpret route staffing as a technical prerequisite.

Fit all shows every node in the selected role/project view. Drag to pan, scroll or
pinch to zoom, or use the + / − controls. Zoom to selected makes a selected subject
readable on a phone; Fit all returns to the overview. The desktop inspector starts
closed to give the map the full viewport. Select a node or arrow for status and
source explanation; close details to restore the full canvas. Open neighborhood
investigates that exact capability in the existing bounded graph. Back restores
the composition surface. Capabilities retains the complete status/usage inventory.

## Completion colors

| Color | Meaning |
| --- | --- |
| Orange | An unfinished node has at least one required prerequisite not complete and accepted, or an unresolved prerequisite condition |
| White | All recorded required prerequisites are complete and accepted (or none are recorded), and this node is unfinished |
| Green | An exact completion claim has an applicable accepted decision, and required prerequisites are complete and accepted |
| Blue | Work is claimed complete but is not currently accepted for this product |
| Red | No composition path reaches the product concept |

Arrows and arrowheads use the color of the node they originate from. White arrows
have a thin outline so they remain visible. Red takes precedence over a node's
lifecycle state; its claim/decision evidence is still inspectable. A completion
claim is blue until valid acceptance and prerequisite closure permit green; its
inspector still exposes blockers. A blue prerequisite does not satisfy a consumer.
Even recorded parent acceptance cannot hide missing prerequisite acceptance.
A parent never becomes green merely because all its children are green.

White establishes only clearance of the *recorded composition prerequisites*.
It does not assert that briefs, tools, staffing, quality or unknown model detail
are sufficient to perform the work. Available/Partial/Planned/Not assessed are
separate maintained implementation assessments, still available in Capabilities
and the inspector. This overview does not convert those assessments into claims
of completed or accepted work.

## Source and acceptance ownership

Each registered project's `composition-status.json` explicitly selects the
product capability and owns separate completion `claims` and acceptance
`decisions`. The workspace index pins its bytes. Initial records deliberately
contain no claims or decisions; no owner acceptance is invented from CI, merged
PRs, definitions, candidate designs or implementation assessments.

A claim names one capability and one exact result ID, revision and content hash,
with attribution and evidence. There is at most one current claim per capability;
Git retains prior source revisions. Decisions name the claim, exact result,
target, reviewer, evidence and a monotonically ordered decision revision. The
latest matching result/target decision applies; requested changes prevent
acceptance. Decisions for other targets and stale result revisions do not transfer
acceptance. A source-baseline mismatch deactivates all claims/acceptance until
explicitly reconciled; definitions and structural reachability remain visible.
Dependency cycles remain unresolved blockers and are never accepted by recursion.

[Capability editing](CAPABILITY_EDITING.md) now records separate definition acceptance,
completion statements and exact statement acceptance in a source-pinned journal.
The map reads that working projection; it does not itself invent acceptance.
Direct canonical status-source changes remain possible. Advance the status record revision for published
changes, review all affected claim/decision references, then run
`node scripts/check-composition-overview.mjs --refresh` to repin the exact baseline
and workspace reference. Refreshing pins does not create a claim or acceptance.
Run without --refresh for a read-only check.

Product/claim/decision source nodes and edges are attached to the viewer graph
with exact provenance. Saved views include the status-source fingerprint; stale
saved views are rejected rather than silently changing interpretation. Camera
zoom/pan is transient; the surface, role, selection and project context are saved.

## Verification

`check-composition-overview.mjs` verifies role/full-project coverage, one product
root, shared and directed dependencies, structural orphans, all five colors,
conditional and alternative semantics, exact target/result acceptance, rejected
and stale decisions, source drift, read-only isolation and nonoverlapping layout.
The staged browser journey opens the normal default, inspects blockers and
witnesses, pans/zooms/fits, saves/reopens and switches projects, and exercises
keyboard/desktop/laptop/phone layouts. A server-only synthetic status fixture
checks green and blue nodes and source-colored arrows; it never publishes fake
acceptance in either real project. Screenshots identify that synthetic case.

The existing inventory, neighborhood graph, Scenario lab, Explorer and Player
journeys remain required. Public Studio HTML/module/CSS entry versions are bumped
for this change to reduce mixing old and new UI assets during rollout.
