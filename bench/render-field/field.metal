#include <metal_stdlib>
using namespace metal;
kernel void composite(device const int *rects [[buffer(0)]],
                      constant uint3 &size [[buffer(1)]],
                      device uchar4 *out [[buffer(2)]],
                      uint i [[thread_position_in_grid]]) {
  if (i >= size.x * size.y) return;
  int x = int(i % size.x), y = int(i / size.x);
  uchar4 c = uchar4(0,0,0,255);
  for (uint j = 0; j < size.z; ++j) {
    device const int *r = rects + j*7;
    if(x >= r[0] && x < r[0]+r[2] && y >= r[1] && y < r[1]+r[3])
      c = uchar4(r[4],r[5],r[6],255);
  }
  out[i] = c;
}
