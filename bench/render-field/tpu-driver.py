"""Opt-in JAX TPU tensor compositing. No automatic provisioning or CPU fallback."""
import sys
from pathlib import Path
import jax
import jax.numpy as jnp

values = [int(x) for x in Path(sys.argv[1]).read_text().split()]
w, h, n = values[:3]
assert 1 <= w <= 512 and 1 <= h <= 512 and 1 <= n <= 512
assert len(values) == 3 + 7*n
devices = jax.devices("tpu")
if not devices or devices[0].platform != "tpu":
    raise RuntimeError("No actual TPU device")
device = devices[0]

@jax.jit
def raster(rects):
    yy, xx = jnp.indices((h, w), dtype=jnp.int32)
    x, y = xx[..., None], yy[..., None]
    covers = ((x >= rects[:,0]) & (x < rects[:,0]+rects[:,2]) &
              (y >= rects[:,1]) & (y < rects[:,1]+rects[:,3]))
    top = jnp.max(jnp.where(covers, jnp.arange(n), 0), axis=-1)
    rgb = rects[top,4:7].astype(jnp.uint8)
    return jnp.concatenate([rgb,jnp.full((h,w,1),255,dtype=jnp.uint8)],axis=-1)

with jax.default_device(device):
    rects = jax.device_put(jnp.array(values[3:], dtype=jnp.int32).reshape(n,7), device)
    result = raster(rects).block_until_ready()
    if result.devices() != {device}:
        raise RuntimeError("Result device mismatch")
    Path(sys.argv[2]).write_bytes(jax.device_get(result).tobytes())
print(device)
