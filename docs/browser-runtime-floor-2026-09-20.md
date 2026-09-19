# Browser runtime floor — 2026-09-20

The initial browser smoke artifact proved Chromium 153.0.8010.12 passed the
Canvas2D, WebGL, WebAudio and generated-video-playback fixture, but inspection
also found a metadata parser bug that stored the version as the browser name.

This patch fixes the evidence identity and adds an explicit CI policy:
`MEDIA_FORGE_MIN_CHROMIUM_MAJOR=153`.

The floor is intentionally configuration, not timeless canon. It reflects the
current patched-browser requirement and must be raised/revalidated as supported
runtime policy changes. The exact browser version remains recorded by each smoke
artifact.

This does not establish Safari/Firefox support or cross-browser colour parity.
