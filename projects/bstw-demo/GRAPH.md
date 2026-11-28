# BSTW capability graph: first proposal

Scope: recovered owner-authored demo, including A01–A06 and seven ordered
additions. Cave → cliff path → broken bridge / scrolling village → resident
interactions, quest and item-controlled access → discoveries → selected comic
ending → clean replay. Unchosen story, artwork and counts remain open.

[Input manifest](graph.manifest.json) · [Composition model](composition.model.json)
· [Graph contract and continuation](../../docs/CAPABILITY_GRAPH.md)

```mermaid
flowchart TD
    Demo["Complete demo capability"] --> Design["Candidate composition"]
    Design --> Launch["Playable cave"]
    Design --> World["Connected world"]
    Design --> People["Conversations, quest and access"]
    Design --> Progress["Discoveries, ending and replay"]
    Launch --> Assets["A01–A06 content needs"]
    Assets --> Production["Artwork and authoring routes"]
    Production --> Work["Bounded work and studio support"]
```

This sketch summarizes candidate decomposition. The data retains typed links,
connection contracts, evidence, conditions and revisions. Capabilities can be
shared by several compositions and opened at another scale.

| Boundary | Supporting detail | Combined acceptance |
| --- | --- | --- |
| Playable cave | Terrain, character display, movement, collision, launch, resolved content and reset | Normal Play shows Bruce in the cave; movement/collision and fresh reset work |
| Quest loop | Activation, response, acquisition and state | Accept, acquire, return and complete once; repeat/out-of-order behavior is checked |
| Indexed tileset | Alternative artwork supply, assembly, export and conditional transparency | Required roles are covered; numbered references survive export and replacement |

| Role and scale | Starting question |
| --- | --- |
| Director / demo | Which experiences are defined, undecided or missing evidence? |
| Director / launch | What must come together for the playable cave? |
| Worker / tile | What exactly do I produce, using which inputs and acceptance? |
| Worker / quest | Which states and connections must this work implement? |
| Gardener / launch | What would make these assignments actionable? |
| Data Squirrel / game | Where are shared capabilities and missing integration links? |
| Data Squirrel / tile | Which alternatives, slot contracts and conditions matter? |
| Data Squirrel / evidence | What supports this claim and what is missing? |
| Art lead / profile | What quality is required and which evidence supports it? |

No assets are created by the graph. New compositions, possible work and
hypothetical staffing remain distinct from submitted variants and accepted
builds. Proposed resident/quest/access brief work addresses missing producers;
final integration closure still needs refinement. Companion details remain
deferred and menu/save/audio choices remain independent.

The next step is viewer iteration over these records. The existing director
continues to use its original inputs; role switching and meaningful aggregation
remain to be implemented.
