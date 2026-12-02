# Capability discovery and current implementation status

The Studio entry now opens the [Director composition overview](DIRECTOR_COMPOSITION_VIEW.md) first. Select **Capabilities**, then Director, Worker Bee or
Data Squirrel to see that role's relevant capabilities. **All project** exposes
every capability from any role. This is curated relevance, not authorization,
assignment or an assessment of the person wearing that role.

1. Open `planning/` and select a project and role.
2. Read the implementation status totals. Search capabilities or choose a status.
   The list has no 12-result or graph-node cap; it scrolls inside the workspace.
3. Select a capability. **Use / status** explains what works, how to perform it,
   missing behavior and role relevance. **Evidence** shows exact source pointers
   and the implementation assessment's source/check/design references and hashes.
4. Use an assessed entry point to open the real graph context, Scenario lab,
   project selector, saved-view controls, capability editor or Game Explorer. **Explore connections**
   opens the same capability identity in the graph, even if its implementation
   is planned. Graph exploration itself does not perform the selected capability.
5. Back retraces the investigation. Download/open a saved view to recover surface,
   project, selection, role, filters and graph context. **Export status** downloads
   the full project inventory, even when the current list is filtered.

| State | Meaning |
| --- | --- |
| Available | The described bounded operation has implementation evidence and an assessed usable entry point; read its explicit limits |
| Partial | Some useful behavior exists; the stated complete capability is not fulfilled |
| Planned | A defined capability with no complete operational Studio workflow |
| Not assessed | No current implementation assessment; never infer availability from a definition or a person's role |

Status totals count capabilities, not percent completion, effort, scheduling or
progress toward an accepted project. A parent composition has its own assessment;
working children do not automatically fulfill it. Work readiness is evaluated
separately under scenario assumptions. A proposed work item can remain unverified
after a relevant feature ships; inventory status does not rewrite its history.

## Source ownership and graph connections

`projects/rpg-studio/capability-inventory.json` owns implementation assessments,
role relevance and use instructions for all 24 Studio capability records (19
architecture outcomes and five contributor/infrastructure definitions). It is a
separate source from generated capability definitions and their acceptance
obligations. The workspace index pins its bytes. Do not edit generated architecture
records to update implementation status. Preserve exact capability IDs.

Each assessment records a bounded summary, missing behavior, usage steps,
allowlisted actions and evidence references. Evidence includes exact source-file
hashes. Check evidence identifies a regression program; listing it alone is not
an observation that a run passed or owner acceptance. GitHub Actions run results,
deployment and owner acceptance retain their own evidence.

The inventory pins project record/model fingerprints. A mismatch makes all
assessments **Not assessed**, removes working actions and explains the source
change; definitions remain browsable. Missing inventory records in another
project use the same explicit fallback. Held BSTW never inherits Studio's support
or claims that its game is completed. Within an assessed inventory, incomplete
coverage, duplicate/foreign IDs, invalid evidence and unsafe actions are rejected.

`withInventoryGraph` connects assessment nodes to capability identities and
fingerprinted implementation-evidence nodes in the viewer graph. These edges are
maintainer assessment records, not composition prerequisites or fulfillment.
The existing domain-graph CLI export retains its previous contract; **Export
status** includes the complete inventory and assessment lineage as a separate
snapshot. Neither export adopts a candidate or marks work complete.

## Maintenance and verification

When implementation changes, review the affected assessment text, status, roles,
limits, usage and tests. Advance its inventory revision for a published assessment
change. Then run `node scripts/check-capability-inventory.mjs --refresh` to refresh
source/evidence fingerprints and the index pin. Refreshing hashes does not assess
implementation or promote any status; that remains an explicit source review.
Run the command without `--refresh` for a read-only verification. Changes to
canonical architecture obligations still follow their generator/revision policy.

The pure check verifies full coverage, relevance filters, status counts, complete
search, exact evidence, source drift, safe actions, graph lineage and project
isolation. The staged browser check enters through normal Studio, traverses each
role and the complete inventory, inspects partial/planned/available states,
launches actual usage tools, exports all capability status, saves/reopens filtered
views, switches projects, and checks keyboard and desktop/laptop/phone layouts.
Screenshots are included in the `studio-planning-review` Actions artifact.

The existing graph and Scenario lab browser journeys remain required. There are
still only three interactive role perspectives. This increment does not create
Gardener/other-role implementations, asset contribution submission, build services,
accounts or automatic synchronization. [Capability editing](CAPABILITY_EDITING.md)
now provides a bounded curation and completion-statement review workflow. Capture,
curation and revision review remain Partial because their wider contracts are not fulfilled.
