# Workspace projects and capability reuse

RPG Studio is active/default and building itself for one actual user: the owner.
BSTW is held as requirements/reference material. Explorer/Player retain their
paths and independent functionality.

## Sources and migration

| Source | Owns |
| --- | --- |
| [Project index](planning/index.json), version 2 | Project IDs, lifecycle/reason, default selection, source paths and per-use capability needs |
| Each planning manifest | Exact project/studio/scenario/capability/intake/feasibility records |
| Each graph manifest/model | Exact pins and candidate composition definitions |
| [Shared core](../capabilities/core.json) | Reusable contributor/infrastructure identities |
| [Capability contracts](../capabilities/studio.contracts.json) | Qualified identity, contract revision, outcome/acceptance and qualifier keys, projected from pinned architecture source |
| [Architecture Markdown](STUDIO_ARCHITECTURE_REQUIREMENTS.md) | Canonical Studio requirement/capability/composition tables |

The workspace index is explicitly migrated from version 1. Existing planning
manifests still open through `readPlan`; legacy workspace indices need explicit
migration. Original BSTW records/models are unchanged. Its lifecycle belongs
to the workspace index, not a rewritten intake or hypothetical scenario.

## Capability reuse

A need names `capabilityRef: {id, revision}` and `requiredQualifiers`. An ordinary
composition offers a matching `provides`/`contractRef` and declared `qualifiers`.
Required qualifiers currently use exact string equality. Missing qualifiers
remain unverified; unavailable/different revisions or values are incompatible.
No subtyping, wildcard, unit conversion or semantic-text inference is supplied.
[Contract revisions](../capabilities/contract-revisions.json) are explicit source
declarations. Regeneration rejects changed contract meaning at an unchanged
revision; consumers adopt a new revision deliberately.

The same matcher handles every project. Project origin/lifecycle is provenance,
never a special compatibility rule. Both projects can discover the Studio
foundation design through `arch:capability:recover-model@1` and its planning
format qualifier. That is a candidate design match, not working implementation,
fulfillment, staffing, selection or a schedule. Held projects remain inspectable
without resuming their work or erasing existing reusable definitions.

Local work/assets/scenarios retain project context. Shared capability IDs must
have identical definitions; conflicting snapshots fail explicitly. A missing
provider stays unresolved. Per-use target/profile restrictions must be encoded
as contract qualifiers or explicit future contracts, not ignored for a match.

## Browser and persistence

Normal Studio entry defaults to Studio and offers both projects, showing
lifecycle, composition definitions, shared-contract candidates, needs and work.
Held-project eligibility is explicitly a reference preview.

Switching projects keeps each project's scenario edits, selected scenario and
filters in an independent in-memory session. Reload uses repository records.
Downloads include project identity; importing another project's scenarios is
rejected. There is no backend/autosync or shared write service. The [focused graph workspace](GRAPH_WORKSPACE.md) now replaces the default
report surface. The preserved director is available as the Scenario lab.

## Clone and serve locally

```sh
git clone https://github.com/jmbjr/rpgtk_godot.git
cd rpgtk_godot
python3 -m http.server 8000
```

Open `http://localhost:8000/planning/` for Studio or
`http://localhost:8000/` for Explorer. Studio viewing requires no backend.
The repository's `.gitattributes` preserves LF line endings for pinned records
and source documents, including Windows clones, so byte hashes remain portable.
If your Python launcher is `py`, use `py -3` in place of `python3`.
For full Explorer sound-bank/PDF/browser-test dependencies, use the existing
`npm ci` setup; original preparation steps remain. Data checks require Node
22+ and the source generator requires Python 3. Browser tests also need
Playwright/Chromium as configured in CI.

```sh
python3 projects/rpg-studio/generate-records.py --check
node scripts/check-workspace.mjs
node scripts/export-capability-graph.mjs projects/rpg-studio/graph.manifest.json capability-graph.json
```

Edit canonical sources, explicitly advance the Studio record revision policy
when projected content changes, regenerate projections, review/check diffs, and use
ordinary Git commits/pull/merge/push to synchronize. Browser downloads do not
write the checkout. Resolve conflicting source edits before regenerating;
generated snapshots are not competing definitions. No private originals are
added. Future heavier clients must consume the same relative versioned sources
and explicit write/revision rules; no desktop application is delivered now.

## Add another project

1. Create independent planning/graph records and manifests with stable project ID.
2. Reuse agreed capability definitions; differing meanings need new qualified IDs.
3. Add lifecycle/reason, paths, graph SHA and capability needs to the index.
   Publish composition contract refs/qualifiers for recorded candidate offers.
4. Check source generation, workspace validity and relevant project behavior;
   stage/reopen the same sources. Preserve missing, incompatible and unknown cases.

The generic loader/stager discovers registered sources without project-specific
code branches. Automatic synchronization, conflict resolution, cross-project
resource allocation and composition fulfillment evaluation remain future work.
