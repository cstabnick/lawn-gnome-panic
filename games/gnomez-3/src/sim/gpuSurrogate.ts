// WebGPU Compute Surrogate Scorer with automatic CPU Float32 fallback.
// Computes Gaussian RBF kernel regression + UCB acquisition score in parallel across all K candidates.

export interface SurrogateScorer {
  readonly backend: 'webgpu' | 'cpu';
  readonly label: string;
  scoreCandidates(
    candidates: Float32Array,
    obsX: Float32Array,
    obsY: Float32Array,
    k: number,
    h: number,
    d: number,
    beta?: number,
  ): Promise<Float32Array>;
  dispose(): void;
}

// Minimal local WebGPU interfaces so tsc --noEmit passes without @webgpu/types
interface GpuBufferLike {
  mapAsync(mode: number): Promise<void>;
  getMappedRange(): ArrayBuffer;
  unmap(): void;
  destroy(): void;
}

interface GpuCommandEncoderLike {
  beginComputePass(): {
    setPipeline(pipeline: unknown): void;
    setBindGroup(index: number, bindGroup: unknown): void;
    dispatchWorkgroups(x: number, y?: number, z?: number): void;
    end(): void;
  };
  copyBufferToBuffer(src: GpuBufferLike, srcOffset: number, dst: GpuBufferLike, dstOffset: number, size: number): void;
  finish(): unknown;
}

interface GpuDeviceLike {
  queue: {
    writeBuffer(buffer: GpuBufferLike, offset: number, data: BufferSource): void;
    submit(commandBuffers: unknown[]): void;
  };
  createShaderModule(desc: { code: string }): unknown;
  createComputePipeline(desc: { layout: 'auto'; compute: { module: unknown; entryPoint: string } }): {
    getBindGroupLayout(index: number): unknown;
  };
  createBuffer(desc: { size: number; usage: number }): GpuBufferLike;
  createBindGroup(desc: { layout: unknown; entries: { binding: number; resource: { buffer: GpuBufferLike } }[] }): unknown;
  createCommandEncoder(): GpuCommandEncoderLike;
  destroy?(): void;
}

interface GpuAdapterLike {
  requestDevice(): Promise<GpuDeviceLike | null>;
}

interface NavigatorGpuLike {
  requestAdapter(): Promise<GpuAdapterLike | null>;
}

const GPU_BUFFER_USAGE = {
  MAP_READ: 0x0001,
  COPY_SRC: 0x0004,
  COPY_DST: 0x0008,
  STORAGE: 0x0080,
  UNIFORM: 0x0040,
} as const;

const GPU_MAP_MODE_READ = 0x0001;

const WGSL_RBF_UCB = /* wgsl */ `
struct Params {
  k: u32,
  h: u32,
  d: u32,
  _pad: u32,
  gamma: f32,
  beta: f32,
  fitScale: f32,
  meanY: f32,
}

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read> candidates: array<f32>;
@group(0) @binding(2) var<storage, read> obsX: array<f32>;
@group(0) @binding(3) var<storage, read> obsY: array<f32>;
@group(0) @binding(4) var<storage, read_write> outScores: array<f32>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let cid = gid.x;
  if (cid >= params.k) {
    return;
  }

  let d = params.d;
  let h = params.h;
  let cOff = cid * d;

  var sumW: f32 = 0.0;
  var sumWY: f32 = 0.0;

  for (var i: u32 = 0u; i < h; i = i + 1u) {
    let oOff = i * d;
    var sqDist: f32 = 0.0;
    for (var j: u32 = 0u; j < d; j = j + 1u) {
      let diff = candidates[cOff + j] - obsX[oOff + j];
      sqDist = sqDist + diff * diff;
    }
    let w = exp(-params.gamma * sqDist);
    sumW = sumW + w;
    sumWY = sumWY + w * obsY[i];
  }

  let mu = select(params.meanY, sumWY / (sumW + 1e-6), sumW > 1e-7);
  let sigma = 1.0 / sqrt(1.0 + sumW);
  outScores[cid] = mu + params.beta * sigma * params.fitScale;
}
`;

function computeFitStats(obsY: Float32Array, h: number): { fitScale: number; meanY: number } {
  if (h <= 0) return { fitScale: 1, meanY: 0 };
  let minY = Infinity;
  let maxY = -Infinity;
  let sumY = 0;
  for (let i = 0; i < h; i++) {
    const y = obsY[i];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    sumY += y;
  }
  return {
    fitScale: Math.max(1, maxY - minY),
    meanY: sumY / h,
  };
}

export function scoreCandidatesCpu(
  candidates: Float32Array,
  obsX: Float32Array,
  obsY: Float32Array,
  k: number,
  h: number,
  d: number,
  beta = 0.35,
): Float32Array {
  const out = new Float32Array(k);
  if (k <= 0) return out;
  if (h <= 0 || d <= 0) return out;

  const gamma = 2.0;
  const { fitScale, meanY } = computeFitStats(obsY, h);

  for (let cid = 0; cid < k; cid++) {
    const cOff = cid * d;
    let sumW = 0;
    let sumWY = 0;
    for (let i = 0; i < h; i++) {
      const oOff = i * d;
      let sqDist = 0;
      for (let j = 0; j < d; j++) {
        const diff = candidates[cOff + j] - obsX[oOff + j];
        sqDist += diff * diff;
      }
      const w = Math.exp(-gamma * sqDist);
      sumW += w;
      sumWY += w * obsY[i];
    }
    const mu = sumW > 1e-7 ? sumWY / (sumW + 1e-6) : meanY;
    const sigma = 1 / Math.sqrt(1 + sumW);
    out[cid] = mu + beta * sigma * fitScale;
  }
  return out;
}

function createCpuScorer(): SurrogateScorer {
  return {
    backend: 'cpu',
    label: 'CPU Float32',
    scoreCandidates(candidates, obsX, obsY, k, h, d, beta = 0.35) {
      return Promise.resolve(scoreCandidatesCpu(candidates, obsX, obsY, k, h, d, beta));
    },
    dispose() {},
  };
}

export async function createSurrogateScorer(preferGpu = true): Promise<SurrogateScorer> {
  if (!preferGpu || typeof navigator === 'undefined') {
    return createCpuScorer();
  }

  const navGpu = (navigator as unknown as { gpu?: NavigatorGpuLike }).gpu;
  if (!navGpu?.requestAdapter) {
    return createCpuScorer();
  }

  try {
    const adapter = await navGpu.requestAdapter();
    if (!adapter) return createCpuScorer();
    const device = await adapter.requestDevice();
    if (!device) return createCpuScorer();

    const module = device.createShaderModule({ code: WGSL_RBF_UCB });
    const pipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module, entryPoint: 'main' },
    });
    const bindGroupLayout = pipeline.getBindGroupLayout(0);

    const uniformBuf = device.createBuffer({
      size: 32,
      usage: GPU_BUFFER_USAGE.UNIFORM | GPU_BUFFER_USAGE.COPY_DST,
    });

    return {
      backend: 'webgpu',
      label: 'WebGPU',
      async scoreCandidates(candidates, obsX, obsY, k, h, d, beta = 0.35) {
        if (k <= 0) return new Float32Array(0);
        if (h <= 0 || d <= 0) return new Float32Array(k);

        try {
          const { fitScale, meanY } = computeFitStats(obsY, h);
          const uBuf = new ArrayBuffer(32);
          const u32 = new Uint32Array(uBuf);
          const f32 = new Float32Array(uBuf);
          u32[0] = k;
          u32[1] = h;
          u32[2] = d;
          u32[3] = 0;
          f32[4] = 2.0; // gamma
          f32[5] = beta;
          f32[6] = fitScale;
          f32[7] = meanY;
          device.queue.writeBuffer(uniformBuf, 0, uBuf);

          const candBytes = Math.max(4, k * d * 4);
          const obsXBytes = Math.max(4, h * d * 4);
          const obsYBytes = Math.max(4, h * 4);
          const outBytes = Math.max(4, k * 4);

          const candBuf = device.createBuffer({
            size: candBytes,
            usage: GPU_BUFFER_USAGE.STORAGE | GPU_BUFFER_USAGE.COPY_DST,
          });
          const obsXBuf = device.createBuffer({
            size: obsXBytes,
            usage: GPU_BUFFER_USAGE.STORAGE | GPU_BUFFER_USAGE.COPY_DST,
          });
          const obsYBuf = device.createBuffer({
            size: obsYBytes,
            usage: GPU_BUFFER_USAGE.STORAGE | GPU_BUFFER_USAGE.COPY_DST,
          });
          const outBuf = device.createBuffer({
            size: outBytes,
            usage: GPU_BUFFER_USAGE.STORAGE | GPU_BUFFER_USAGE.COPY_SRC,
          });
          const readBuf = device.createBuffer({
            size: outBytes,
            usage: GPU_BUFFER_USAGE.MAP_READ | GPU_BUFFER_USAGE.COPY_DST,
          });

          device.queue.writeBuffer(candBuf, 0, candidates.subarray(0, k * d) as BufferSource);
          device.queue.writeBuffer(obsXBuf, 0, obsX.subarray(0, h * d) as BufferSource);
          device.queue.writeBuffer(obsYBuf, 0, obsY.subarray(0, h) as BufferSource);

          const bindGroup = device.createBindGroup({
            layout: bindGroupLayout,
            entries: [
              { binding: 0, resource: { buffer: uniformBuf } },
              { binding: 1, resource: { buffer: candBuf } },
              { binding: 2, resource: { buffer: obsXBuf } },
              { binding: 3, resource: { buffer: obsYBuf } },
              { binding: 4, resource: { buffer: outBuf } },
            ],
          });

          const encoder = device.createCommandEncoder();
          const pass = encoder.beginComputePass();
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, bindGroup);
          pass.dispatchWorkgroups(Math.ceil(k / 64));
          pass.end();
          encoder.copyBufferToBuffer(outBuf, 0, readBuf, 0, outBytes);
          device.queue.submit([encoder.finish()]);

          await readBuf.mapAsync(GPU_MAP_MODE_READ);
          const result = new Float32Array(readBuf.getMappedRange().slice(0, k * 4));
          readBuf.unmap();

          candBuf.destroy();
          obsXBuf.destroy();
          obsYBuf.destroy();
          outBuf.destroy();
          readBuf.destroy();

          return result;
        } catch {
          return scoreCandidatesCpu(candidates, obsX, obsY, k, h, d, beta);
        }
      },
      dispose() {
        uniformBuf.destroy();
        device.destroy?.();
      },
    };
  } catch {
    return createCpuScorer();
  }
}
