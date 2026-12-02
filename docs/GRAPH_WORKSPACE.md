# Focused Studio graph workspace

Owner feedback, November 29, 2026: the default director page was too large,
required excessive scrolling, and did not provide a usable view at a glance.
The normal [Studio entry](../planning/index.html) now opens the full
[Director product composition](DIRECTOR_COMPOSITION_VIEW.md). **Capabilities**
opens the compact inventory with role relevance, implementation status and usage.
**Graph** or **Open neighborhood** opens the bounded investigation described below;
its node bounds do not apply to the default Composition map. The former report remains available in the separate
[Scenario lab](../planning/director.html).

## Working surface

The workspace occupies one viewport. The graph is the main surface; a bounded
inspector presents one selected subject. The full project, roster, scenarios,
milestone grids and nested report are not expanded into the main page.
On smaller screens the inspector opens as a bounded lower pane. Only selected
details or an explicitly opened tool menu scroll internally.

| Control | Behavior |
| --- | --- |
| Project | Switch independent project contexts; Studio is default, BSTW remains held |
| Director | See outcome boundaries and their explicitly designed supporting capabilities |
| Worker Bee | See linked work within the focus and its supporting capabilities; inspect a work item's inputs/routes and readiness |
| Data Squirrel | Investigate candidate compositions, needs, model evidence, parts and connection contracts |
| Outcomes / Connections | Collapse composition paths into meaningful boundaries or expose parts and connections; this changes represented information, not only drawing size |
| Project / Need / Shared | Include supporting-capability context, narrow to directly recorded needs/work, or inspect contract candidates across registered projects |
| Select a node | Inspect its meaning, linked work or exact evidence without changing the investigation focus |
| Open neighborhood | Make the selected source identity the next focus |
| Back / Forward / Project root | Retrace in-app investigation context or return to the project boundary |
| Find / view | Bounded subject search, recorded scenario selection and saved-view download/import |

Role, scale and scope changes preserve the focal source identity. Grouping is
derived from recorded compositions and need/work links, not a new authoritative
copy of the model. Alternative designs remain alternatives. Conditional parts
are marked as conditional and retain their per-use source condition; display
does not establish whether an unbound condition is satisfied.

## Bounds and evidence

`planning/focus-view.mjs` owns deterministic projection policies. The display
bound adapts to the available graph area: at most 10, 7 or 5 nodes. Extra
neighbors become an inspectable group with explicit membership. The footer
reports visible nodes and project nodes outside the view; hidden relationships
remain in the source graph. A boundary/group link is a presentation control,
not a technical dependency.

Summarized links retain witness node/edge IDs over the existing graph.
Composition paths preserve their supporting records; selecting a connection
exposes those records. The inspector's Evidence tab retains source pointers,
authority and exact fingerprints. General model evidence is identified as
model evidence, rather than proof of observed behavior.

Shared scope uses the existing capability-contract matcher. Origin/lifecycle,
compatibility and candidate status remain inspectable. Opening a candidate in
another project carries the investigation perspective and a real source focus;
in-app Back returns to the prior context. No candidate is adopted or marked as
verified by viewing it.

## View persistence

Project-specific browser storage and portable URL parameters retain role,
scale, scope, focus, selected subject and recorded scenario. Browser storage
may be disabled; URLs and explicit view downloads remain available.
The investigation trail is session-local and bounded to 50 entries.

Saved files use `rpgtk-workspace-view`, version 1, with project ID, source
fingerprints and view state. Import validates source identity and preserves
the last valid view on error. A saved view from another registered project
deliberately opens that project; it cannot mix source records. Changed source
pins require reopening the current project rather than silently reusing stale
context. Group/connection inspection is transient; saved focus state retains
the underlying source identity, not a synthetic group as a domain object.

## Preserved behavior and boundaries

The Scenario lab preserves the existing assumption editing, source refresh,
scenario export/import and readiness diagnostics. Its link carries the current
project. Graph view state does not mutate those scenario records, and lab edits
do not automatically update canonical files or the graph's recorded scenarios.

This increment is a read-only graph working view. Creating/adopting model
changes, submitting artifacts, exact review/build services, accounts and
automatic synchronization remain separate capabilities. Explorer/Player files
and entry points are unchanged. Existing generated planning definitions and
their source/contract revisions are unchanged by presentation code.

## Verification

`scripts/check-focus-view.mjs` verifies role/scale/scope semantics, source-path
witnesses, alternatives, bounds/group membership, source isolation, saved-view
pins and non-overlapping layouts. `scripts/check-focus-browser.mjs` exercises
the staged normal entry at desktop, laptop and phone sizes: no page-wide
scrolling, visible non-overlapping nodes, context changes, work/evidence,
navigation, groups, project isolation, cross-project candidates, saved views,
source-drift rejection, search and keyboard inspection. It captures matched
viewport screenshots in the Studio review artifact.

The existing Studio browser suite now enters the Scenario lab explicitly and
continues to test its earlier workflows. Existing workspace, planning,
feasibility, graph and Explorer/Player regression checks remain required.
