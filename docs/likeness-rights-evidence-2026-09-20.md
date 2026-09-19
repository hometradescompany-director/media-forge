# Likeness rights evidence — 2026-09-20

## Architectural ruling

Media Forge owns product-side person-likeness / rights evidence because it owns
the media asset and production workflow. Atlas may receive only a bounded
standing/evidence reference through the existing Forge handoff.

This does not create legal rights, infer consent, or make Media Forge or Atlas a
legal authority. It records what evidence is known, asserted, not required or
unknown.

## Standing

- `verified`: a known evidence reference supports the basis.
- `asserted`: a source asserts the basis, but it has not been promoted to verified.
- `not_required`: the operation is classified as not requiring person-likeness
  consent for the recorded basis, such as a non-person subject. This is evidence
  standing, not a universal legal conclusion.
- `unknown`: the evidence is absent, expired, invalid or unresolved.

Every represented person is evaluated independently. One unresolved subject
keeps the aggregate result unknown rather than being masked by stronger evidence
for another subject.

No name, email, biometric template, raw media or prompt text belongs in this
record. Subject and asset references are opaque product identities.
