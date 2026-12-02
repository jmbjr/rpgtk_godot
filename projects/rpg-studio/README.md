# RPG Studio — build Studio with Studio

This is the active/default project, with the owner as its sole current user.
Open [Studio planning](../../planning/index.html) to inspect capability needs,
compositions, work and evidence. BSTW is held as a requirements/reference project.

[Architecture requirements](../../docs/STUDIO_ARCHITECTURE_REQUIREMENTS.md)
own the architecture tables. [generate-records.py](generate-records.py) projects
their stable IDs into pinned planning records and shared capability contracts.
Do not edit generated definitions as another authority. Adopted capability-edit journals
provide a pinned working overlay without changing the generated baseline. Existing reusable core
definitions live in [capabilities/core.json](../../capabilities/core.json).

From repository root:

```sh
python3 projects/rpg-studio/generate-records.py
node scripts/check-workspace.mjs
node scripts/export-capability-graph.mjs projects/rpg-studio/graph.manifest.json capability-graph.json
```

`--check` on the generator rejects stale projections without writing. Generation
refreshes affected catalog/Studio graph pins in the workspace index and leaves
other entries/lifecycle decisions intact. [revisions.json](revisions.json) explicitly controls generated record revisions;
changed content at an unchanged revision is rejected. Contract revision 1 is the first
published workspace contract; future interface changes require explicit
revision/migration decisions, not only a different source hash.

The project has 20 requirements, 19 capability needs, six candidate compositions
and six proposed/source-increment work records. No accepted complete Studio is
implied. The default [Director composition](../../docs/DIRECTOR_COMPOSITION_VIEW.md) presents the product root, dependencies and completion/acceptance colors. The separate [capability inventory](../../docs/CAPABILITY_INVENTORY.md) exposes implementation status and usage for all 24 capability definitions, with role relevance and source evidence. [Capability editing](../../docs/CAPABILITY_EDITING.md) adds local definition curation, composition/merge, role decomposition requests and completion-statement acceptance, with portable journals and explicit Git adoption. Asset variant submission/review and build selection remain later work.
See [workspace instructions](../../docs/WORKSPACE_PROJECTS.md) for local cloning,
reuse rules, adding projects and persistence boundaries.
