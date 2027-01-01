import Foundation
import Metal

enum RenderError: Error { case unavailable, invalid, failed }
let args = CommandLine.arguments
guard args.count == 4 else { throw RenderError.invalid }
let values = try String(contentsOfFile: args[1], encoding: .utf8)
  .split(whereSeparator: { $0.isWhitespace }).map { Int32($0) }
guard values.allSatisfy({ $0 != nil }), values.count >= 3 else { throw RenderError.invalid }
let ints = values.map { $0! }
let w = Int(ints[0]), h = Int(ints[1]), n = Int(ints[2])
guard (1...512).contains(w), (1...512).contains(h), (1...512).contains(n),
      ints.count == 3+7*n else { throw RenderError.invalid }
guard let device = MTLCreateSystemDefaultDevice() else { throw RenderError.unavailable }
let library = try device.makeLibrary(URL: URL(fileURLWithPath: args[2]))
guard let function = library.makeFunction(name: "composite"),
      let queue = device.makeCommandQueue() else { throw RenderError.unavailable }
let pipeline = try device.makeComputePipelineState(function: function)
let rects = Array(ints.dropFirst(3))
var size = SIMD3<UInt32>(UInt32(w), UInt32(h), UInt32(n))
guard let input = device.makeBuffer(bytes: rects, length: rects.count*MemoryLayout<Int32>.stride, options: .storageModeShared),
      let output = device.makeBuffer(length: w*h*4, options: .storageModeShared),
      let command = queue.makeCommandBuffer(), let encoder = command.makeComputeCommandEncoder()
else { throw RenderError.unavailable }
encoder.setComputePipelineState(pipeline)
encoder.setBuffer(input, offset: 0, index: 0)
encoder.setBytes(&size, length: MemoryLayout<SIMD3<UInt32>>.stride, index: 1)
encoder.setBuffer(output, offset: 0, index: 2)
encoder.dispatchThreads(MTLSize(width:w*h,height:1,depth:1),
                        threadsPerThreadgroup: MTLSize(width:min(64,pipeline.maxTotalThreadsPerThreadgroup),height:1,depth:1))
encoder.endEncoding()
command.commit()
command.waitUntilCompleted()
guard command.status == .completed else { throw RenderError.failed }
try Data(bytes:output.contents(),count:w*h*4).write(to:URL(fileURLWithPath:args[3]))
print(device.name)
