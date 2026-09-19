# Provider lifecycle cutover — 2026-09-20

## Ownership

Media Forge owns provider/model lifecycle and execution truth. Atlas may receive
only bounded lifecycle/health observations through a versioned evidence
contract. Provider credentials, raw media and prompt text never cross that seam.

## Why this pass exists

OpenAI's first-party video documentation now marks the Sora 2 Videos API and the
listed Sora 2 model IDs deprecated, with shutdown scheduled for 24 September
2026. No successor video API/model is named in the cited notice, so replacement
standing remains typed unknown rather than inferred.

Source observed 20 September 2026:
https://developers.openai.com/api/docs/guides/video-generation

## Implemented in this branch

- provider/model lifecycle observations are separate from live service health;
- a deterministic route assessment fails closed on retired/shutdown resources;
- deprecated resources remain visibly migration-required before the shutdown
  date;
- Sora 2 deprecation observations preserve the exact affected model IDs and a
  typed-unknown replacement;
- Forge can emit `ForgeProviderObservation/v1`-shaped bounded evidence for
  Atlas without media bytes, prompt text, PII or authority.

This record does not prove a replacement provider exists, that migration has
completed, or that any production route has been switched.
