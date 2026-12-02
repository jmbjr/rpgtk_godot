# Capability editing from the graph

The owner can curate the Studio capability graph from any of the three role
perspectives. Roles describe context; they do not grant authenticated permissions.
The registered owner is the actual actor. Choose a node, then **Edit** on the map
or in its inspector. The graph stays the working surface; a compact action sheet
opens only the operation being performed.

## Operations

| Operation | Result |
| --- | --- |
| New capability | A stable, new capability with name, description and acceptance criteria; optionally supports an existing capability, otherwise appears as an orphan |
| Edit name / description | Same identity, new definition revision; affected definition and completion acceptance become stale |
| Accept definition | Records the actor, role, explanation and exact definition revision; does not establish implemented completion or turn the node green |
| Claim completion | Records an exact completion statement and its canonical content hash; node is blue unless orphaned |
| Accept claimed completion | Reviews that exact statement for the current project target; green additionally requires all recorded prerequisites accepted |
| Archive / Restore | Hides or restores a capability without deleting its identity, history or outstanding prerequisite obligations; Archived reveals hidden nodes |
| Compose selection | Creates a new AND capability from at least two selected members; members remain active and independently visible |
| Merge selection | Creates a new AND aggregate, archives the selected originals, retains them as historical parts and inherits their external connections |
| Use selection as parts | Replaces one capability's candidate design with at least two selected capabilities, retaining an existing composition identity; alternatives require explicit reconciliation |
| Promote / Demote | Moves role relevance from the current view to a chosen role, preserving other existing role placements and technical dependencies |
| Same-role Promote / Demote | Moves presentation up or down one layout level without changing technical dependencies; the product stays at the top |
| Demote + Needs decomposition | Creates an explicit blocking request for a different receiving role |

Select **Select several**, choose members on the graph, then turn selection mode
off. The basket remains while you select a parent normally. **Edit → Compose**,
**Merge** or **Use selection as parts** acts on that basket. Clear it in Edit.
Composition creates another capability; merging additionally replaces visible
uses of the originals. No new aggregate inherits accepted completion. Merged originals are historical
definitions, not separately unfinished tasks: their external prerequisites still
block the aggregate, but their old completion claims are not required. Revealing
archived originals shows their historical membership as dashed connections.
Resolve open decomposition requests before merging their subjects.

A merged member's composition slots and typed connection contracts survive
redirection, including multiple uses of the aggregate. The underlying references
remain available with inherited-reference witnesses in the detailed graph.
Conditional consumer slots cannot currently be merged without explicit condition
reconciliation; the operation fails atomically rather than discarding conditions.
The product root cannot be archived, merged into another capability or moved out
of its orienting position. Dependency cycles are rejected.

## Role handoff

1. Select a capability, **Edit → Demote / request decomposition**; choose another
   role and keep **Needs decomposition** checked. Supply a reason.
2. Switch to the receiving role. Its map shows **Decompose …**, connected as a
   prerequisite to the subject. **Changes → Requests for this role** is another
   entry point. The subject remains blocked while the request is open.
3. Create or select at least two granular capabilities. Turn selection mode off,
   select the subject and use **Edit → Use selection as this capability's parts**.
   This must be recorded by the receiving role after the request was created.
4. Select the request and **Resolve decomposition request**, recording evidence.
   Resolution closes this request; it does not complete the subject or its parts.

Promoting/demoting is an explicit view-placement operation, not inference of
someone's skill or automatic scheduling. An ordinary move without a request
changes no prerequisite. There are three roles and one actual user; this does not
create accounts, assignments or a shared work queue.

## Persistence and source ownership

Edits replay over pinned project definitions as an append-only, versioned
`rpgtk-capability-edits` JSON journal. Canonical architecture Markdown and its
generated records retain their authority. The working projection carries its own
record hashes and edit history; pinned base records remain separately recoverable.
Changed definitions have **Not assessed** implementation support until reassessed;
old inventory evidence cannot silently certify changed obligations. Edited or
archived providers no longer advertise the original shared contract automatically.

The browser saves each project's journal separately. Reload replays it. **Undo**
and **Redo** change the active history head; making a new edit after undo retains
the other branch. Redo chooses the latest retained child at a branch. History
shows retained branches. It is not currently a branch-selection/merge interface.
Every branch is validated and capability identities cannot be reused across them.

**Find / view → Download project changes** exports the complete journal, including
retained branches. **Open project changes** validates and replaces the working copy,
keeping a previous-copy backup. Edit also provides downloads for current and
previous changes. A saved *view* contains context and a working-copy fingerprint;
it does not contain the edit journal. Import changes before importing that view.

Browser storage is local to this origin, browser profile and device. A memory-only
notice means saving failed: download changes to retain them. If another tab has
advanced local changes, writes are rejected to avoid overwriting it. Export your
copy and reconcile explicitly. This is not automatic cloud or Git synchronization.

Journals pin project records, model, completion baseline and semantic role
placements. Stale/foreign imports are rejected before installation. After source
drift, older local changes are preserved but quarantined; Changes offers their
download and a fresh working copy. No automatic rebase guesses their meaning.
A committed-journal hash also prevents importing/adopting changes against an
advanced repository journal. A local journal identical to a newly committed one
is recognized as integrated.

## Adopt into the repository

Download changes, clone/update the repository to the matching source baseline,
then run from its root:

```sh
node scripts/check-capability-authoring.mjs --adopt /path/to/rpg-studio.capability-edits.json
node scripts/check-workspace.mjs
node scripts/check-capability-authoring.mjs
```

The command validates the complete history and source lease before writing the
project's `capability-edits.json` and its exact SHA256 reference in
`docs/planning/index.json`. Review and commit those two files together. The
workspace loader and public staging script replay the pinned journal on reopen.
Generated architecture files do not need manual editing or relocation. This is
an explicit Git adoption step, not a browser push service.

A journal is limited to 500 retained operations / 2 MB. Large histories and source
rebases need a later explicit migration/compaction workflow. Private game content
is not copied into the journal by these actions.

## Acceptance boundaries and verification

A completion result here is an attributed **capability completion statement**,
not an uploaded asset revision or independent proof that its evidence is true.
Acceptance binds its exact hash, definition revision, reviewer and project target.
Changing a definition or its composition invalidates that capability’s and its
transitive consumers’ previous claim/acceptance; predecessor statements remain in retained history/base sources.
A changed claim also invalidates its previous acceptance. A parent cannot stay
green while recorded prerequisites or decomposition work remain unfinished.
Definition acceptance, implementation inventory, CI, actual use and owner
acceptance remain distinct. Submission of editable asset variants, build
selection, authenticated multiuser review and arbitrary relationship editing
remain later work.

`check-capability-authoring.mjs` checks identity/revision preservation, separate
acceptance, exact statement hashes, invalidation, merge lineage/contracts,
archive/restore, handoff prerequisites, cycles, retained branches, source drift,
atomic import rejection and source isolation. It also checks adoption and staged
reopening. `check-capability-authoring-browser.mjs` uses normal Studio entry for
real edit/select/compose/merge/handoff actions, persistence, transfer/import,
project isolation and phone layouts. Actions uploads its screenshots in
`studio-planning-review`; passing tests do not invent accepted product work.
