# Personhood game genome — progression chromosome v1

Founder-confirmed refinement, 22 December 2026.

The genome is shared by the paired game architecture, not a character class or
a single experience bar. The **Palace (PAN)** is the owner's private topology
and world-building space; its multiplayer perimeter is an explicitly shared
projection. The **World** is the persistent, shared civilisation and quest
environment. Both can express the same genome; a passage across them must
preserve identity and continuity, disclose only consented evidence, and never
treat the private palace as public inventory. The runtime here establishes the
genre-independent progression contract; this does not instantiate the Palace,
federated world servers, or cross-instance transport.

## Four independent growth axes

| Axis | Meaning | Example evidence |
| --- | --- | --- |
| Maturity | Development through lived experience and integration of consequences | A new responsibility sustained across events |
| Wisdom | Discernment, reflection and judgment amid uncertainty | Revising a failed assumption after observation |
| Capability | Demonstrated ability to carry out a particular kind of action | A completed task with repeatable evidence |
| Compassion | Consideration of others, their agency and the consequences for them | A decision that protects another's agency |

The four are independently assessable. No axis should automatically raise,
lower, or gate another; a capable character can be immature, an experienced
character can exercise poor judgment, and a compassionate character can lack a
particular capability. Age, chronological limits, realm, equipment, titles,
experience points, permissions and stewardship are separate fields. Existing
age limits are not changed by this contract; changing a world age cap needs
an explicit world-rule decision. There is no combined score or permanent king.
The game may use context-specific capabilities and individual world balance
rules without conflating them with these axes.

The v1 runtime represents each fictional axis as a nullable, independently
evidenced level. The integer is an ordinal coordinate, not a universal unit or
a judgment of a real person's moral worth; there is deliberately no fixed
scale, automatic scoring formula, or asserted upper cap. World designers can
define interpretation and explicit bounds. A missing axis is unassessed,
rather than zero. A trusted world resolver may append a canonical version-1
event node with `attributes.personhoodAssessment` carrying
`{ contract: "PersonhoodGenome/v1", subjectId, axis, level, evidenceEventIds }`.
The projection requires preceding canonical subject evidence in that world,
never candidate events, a foreign subject, another world's evidence, or a
self-referential assessment. Corrections append a fresh event; old receipt
history remains available. This is not an authorization mechanism.

## The Middle Way

Where evidence is insufficient, suspend premature judgment, hold opposing
possibilities without declaring them equally true, and observe. Fence sitting
is neither perpetual neutrality nor reflexive compromise. When evidence and
ethical considerations justify a decision, choose (including choosing not to
act) and remain willing to revise the judgment in light of subsequent events.
An immediate protective need is not an excuse for waiting; respond within the
existing safety, permission and consequence rules. No religious affiliation,
spiritual rank, or particular tradition is required to participate.

## Incubation

Incubation is a forward-moving phase of potential development, not time
reversal. Returning to a memory changes the present relationship to an earlier
event; it does not erase that event, undo its consequences, or lower all four
axes. Record observations and reflections as new events. The world sets a
review deadline on its monotonic tick: while uncertainty remains and the
deadline has not arrived, incubate; evidence sufficient for a judgment ends
the wait early; urgent protection bypasses the wait; a reached deadline
requires explicit reassessment. Never grant an automatic extension or award
progress merely for elapsed time. No action is committed by the advisory
Middle Way disposition.

## Correction and provenance

The founder corrected a voice-to-text substitution in the preceding
dictation: the intended phrase is **fence sitting**, meaning a temporary
interval of considered judgment where the evidence is insufficient. The
mis-transcribed term is not part of this doctrine or a gameplay rule.
The original conversation is not edited or erased; this dated correction
supersedes its erroneous wording. Only the correction necessary for the
game is recorded here, not private conversational material.


## Paired-instance inheritance — 22 December 2026

`GameGenomeInheritance/v1` binds this same genome to separate Palace and World
Reality Graph histories. `createPalaceGenomeInstance` initializes a local
private-world seed; the existing Xianxia World runtime consumes the same
assessments via its historical System projection. Both have four unassessed axes
at birth unless canonical evidence supports a value.

A trusted custodian must authenticate the owner outside this in-process
contract and commit a canonical owner-confirmed `gameGenomeGrant` event in the
source history. It binds the source and destination instances/subjects, exact
assessment event IDs, a purpose-scoped opaque transfer reference, and an expiry.
A receiving resolver explicitly accepts that grant. The source projection must
still match the consented assessment IDs; stale, revoked, expired, misbound,
unknown, or conflicting grants fail closed. Missing axes remain unassessed.
The same rules work in either direction. Current v1 imports are seed-only:
existing local assessments are never silently replaced. Subsequent recombination
requires an explicit reconciliation rule rather than choosing a higher score.

The receiving graph appends a local inheritance evidence event, then independent
axis assessments. The local receipt contains the opaque transfer reference,
instance kinds and selected axes; the actual source grant and its supporting
event IDs remain with the source custodian. Raw observations, screenshots,
private asset IDs, age, XP, permission and authority state do not cross.
Serialized replay preserves the receiving history without rewriting either
world. This contract does not assert authenticated remote transport, a hosted
PAN/UI, multiplayer, source-asset storage, or a live device/Node connector.

## Source component custody

Capture references are not free-standing assertions: at least one nonempty
distinct source asset ID is required. An actual screenshot, capture file or
component-generated observation must be retained by its custodian and referenced
by the corresponding capture record; an identifier alone is not proof that
bytes exist. A component such as Solitaire is a possible observation source,
not a source of automatic maturity, wisdom, capability or compassion scores.
Device/environment observations are opt-in, local/private by default, and
need an explicit capture and sharing boundary. An EEG or other bodily signal
would be a separate sensitive, optional source, not inferred personhood.
The bridge transports only consented fictional game assessments, not telemetry.

### Verification witness: PR #260

- Canonical merged commit: `29f766cb40e503a5265522f9f350852021df66dc`.
- Tested PR head: `ee653bbcc9b09b2079b18ef51d42c0e086f7ae7e`.
- [core-ci run 50956319013](https://github.com/hometradescompany-director/media-forge/actions/runs/50956319013):
  typecheck, Node test suite, Chromium browser verification (2 passed), evidence upload.
- [bun-compat run 50956319050](https://github.com/hometradescompany-director/media-forge/actions/runs/50956319050):
  123 pass, 0 fail, across 41 files; compatibility build passed.
- [Browser smoke evidence artifact 17504129471](https://github.com/hometradescompany-director/media-forge/actions/runs/50956319013/artifacts/17504129471):
  380282 bytes, GitHub-reported SHA-256
  `8dd0e4ea0e43ce538a87245193bc8208959d19240be9430f7fb0dfe8ba047162`.
  This is the run's source-asset reference and recorded digest, not a claim
  that the artifact was independently downloaded and hashed here.
- Founder-provided screenshots are supplemental private source assets, not
  substitutes for the exact-head hosted CI run; no private screenshot is
  republished to this repository.
