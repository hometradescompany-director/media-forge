# Reality Generator Render Field

An executable conformance floor for Media Forge: the same derived scene topology
runs against independently implemented compositors, with exact RGBA readback.
The test fixture is **not** a finished game, photorealistic engine, or evidence
of GPU/TPU acceleration. Rendering owns no world truth.

## Run locally

Use the repository's pinned Bun and Node versions. With existing locked
dependencies installed:

```sh
bun install --frozen-lockfile
bun run render:xianxia-json test-results/render-field-pack
RENDER_FIELD_PACK=test-results/render-field-pack node --test bench/render-field/field.test.mjs
node bench/render-field/run.mjs --pack test-results/render-field-pack --out test-results/field-01 --backends cpu,java
```

Java requires a JDK with source-file execution (tested with 21). For the browser
backends, install the repository's existing Playwright Chromium. For VHDL,
install GHDL. Run the GitHub workflow's complete standard field:

```sh
bunx playwright install chromium
node bench/render-field/run.mjs --pack test-results/render-field-pack --out test-results/field-02 --backends cpu,canvas,css,webgl,java,vhdl
```

The output directory must be new. Run with only the backends you actually have;
explicitly requested unavailable backends fail. Unrequested backends are always
reported as such. No credentials, cloud calls, or provider provisioning occur
in the ordinary run. No extra project dependencies or lockfile changes.

## Backend matrix

| Backend | Execution | What qualifies as evidence |
| --- | --- | --- |
| CPU | Node/Bun-compatible independent RGBA raster | Exact integer reference frame |
| Canvas | Chromium Canvas2D | Actual pixel readback |
| CSS | Chromium DOM rectangles | Actual compositor screenshot decoded as RGBA |
| WebGL | Scissor/clear raster | Actual framebuffer readback; device/renderer recorded, software allowed |
| Java | Java2D BufferedImage | Independent RGBA readback |
| VHDL (.vhd) | GHDL generated testbench | Entire simulated frame; not fabricated silicon evidence |
| MTL / Metal | Metal Shading Language kernel + Swift device adapter | Full Metal device output on a Mac with Xcode Metal tools |
| TPU | Optional JAX tensor compositor | Actual attached TPU device only; no CPU fallback or auto-provisioning |

Interpretation: VHD here means VHDL (not a virtual disk image); MTL means Metal
rather than a Wavefront material file. The command-buffer contract is the
virtual-render-driver seam, not a claim that the historical ghost chip driver
has been recovered or replaced.

For already-owned hardware, run separately:

```sh
# macOS with a Metal-capable device and installed Xcode tools
node bench/render-field/run.mjs --pack test-results/render-field-pack --out test-results/metal-field --backends cpu,metal

# On an already-configured JAX TPU host ONLY (uses the attached accelerator)
node bench/render-field/run.mjs --pack test-results/render-field-pack --out test-results/tpu-field --backends cpu,tpu
```

Metal and TPU aren't scheduled in hosted CI; that prevents an accidental paid
hardware workload, false hardware claim, or silent CPU fallback.

## UI topology and evidence

The existing `render:xianxia-json` exporter produces the authoritative input:
`XianxiaRenderPack/v1`, 100 real render facets, their index and dependency graph,
and the source event IDs. The field checks exact identity, versions, graph edges,
manifest consistency, declared external dependency roots and renderer authority.
Every facet has a deterministic tile derived from its full SHA-256; this tile
map is an inspectable, synthetic projection of linked layers, not visual
art direction. The 160 × 128 field also tests clipping, ordering and alpha.

A bounded rectangle command buffer is deliberately independent of the actual
scene engine. Every adapter processes the same ordered commands, using its
own implementation, and the runner compares every RGBA byte. It emits:

- `field.json`: exact commands and per-facet source hashes;
- `reference.rgba` and passing backend RGBA frames;
- `css.png`: compositor screenshot evidence when CSS ran successfully;
- `witness.json`: source head, source event IDs, artifact hashes, backend
  outcomes, device/runtime details and raw timing samples summarized per backend.

The GitHub Actions workflow runs the source exporter, contract tests under Bun
and Node, then the six standard backends. It uploads the run evidence. Existing
Media Forge core CI and rendering tests remain untouched. This receipt is
local/GitHub evidence only, not an accepted live Atlas Witness event.

## A fair race

Correctness is a gate, not a subjective score. Compare implementations only
on identical command hash, resolution, sample policy, hardware class and
renderer quality; publish raw evidence and workload definitions. Warm Node
and browser timings include render/readback (including browser transport),
while external adapters include cold process launch/compilation. The latter
must **not** be ranked directly against warm timings. A real Google baseline
or external implementation must run the same contract and report independent
evidence. No claims about Google are made in this slice.

Next graduation: versioned animated scenes and changes in scene topology,
mesh/depth and texture benchmarks, incremental invalidation, multi-viewport UI
layout, mobile input and frame stability, and then matched hardware performance
measurements. Preserve source truth and unchanged replay at every tier.
