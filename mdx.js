// <stdin>
import { iosSafe, asset, prepareRuntime } from "./model-cache.js";
import * as ort from "./ort.webgpu.min.mjs";

// node_modules/demucs-web/src/constants.js
var CONSTANTS = {
  SAMPLE_RATE: 44100,
  FFT_SIZE: 4096,
  HOP_SIZE: 1024,
  TRAINING_SAMPLES: 343980,
  MODEL_SPEC_BINS: 2048,
  MODEL_SPEC_FRAMES: 336,
  SEGMENT_OVERLAP: 0.25,
  TRACKS: ["drums", "bass", "other", "vocals"],
  // Default model URL (Hugging Face Hub)
  DEFAULT_MODEL_URL: "https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx"
};

// node_modules/demucs-web/src/fft.js
var fftTwiddles = /* @__PURE__ */ new Map();
var ifftTwiddles = /* @__PURE__ */ new Map();
var hannWindows = /* @__PURE__ */ new Map();
function getFFTTwiddles(n) {
  if (fftTwiddles.has(n)) return fftTwiddles.get(n);
  const real = new Float32Array(n / 2);
  const imag = new Float32Array(n / 2);
  for (let k = 0; k < n / 2; k++) {
    const angle = -2 * Math.PI * k / n;
    real[k] = Math.cos(angle);
    imag[k] = Math.sin(angle);
  }
  const twiddles = { real, imag };
  fftTwiddles.set(n, twiddles);
  return twiddles;
}
function getIFFTTwiddles(n) {
  if (ifftTwiddles.has(n)) return ifftTwiddles.get(n);
  const real = new Float32Array(n / 2);
  const imag = new Float32Array(n / 2);
  for (let k = 0; k < n / 2; k++) {
    const angle = 2 * Math.PI * k / n;
    real[k] = Math.cos(angle);
    imag[k] = Math.sin(angle);
  }
  const twiddles = { real, imag };
  ifftTwiddles.set(n, twiddles);
  return twiddles;
}
function getHannWindow(size) {
  if (hannWindows.has(size)) return hannWindows.get(size);
  const window = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    window[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i / size));
  }
  hannWindows.set(size, window);
  return window;
}
function bitReverse(n, bits) {
  let result = 0;
  for (let i = 0; i < bits; i++) {
    result = result << 1 | n & 1;
    n >>= 1;
  }
  return result;
}
function fft(realOut, imagOut, realIn, n) {
  const bits = Math.log2(n) | 0;
  const twiddles = getFFTTwiddles(n);
  for (let i = 0; i < n; i++) {
    const j = bitReverse(i, bits);
    realOut[i] = realIn[j];
    imagOut[i] = 0;
  }
  for (let size = 2; size <= n; size *= 2) {
    const halfSize = size / 2;
    const step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0; j < halfSize; j++) {
        const k = j * step;
        const tReal = twiddles.real[k];
        const tImag = twiddles.imag[k];
        const idx1 = i + j;
        const idx2 = i + j + halfSize;
        const eReal = realOut[idx1];
        const eImag = imagOut[idx1];
        const oReal = realOut[idx2] * tReal - imagOut[idx2] * tImag;
        const oImag = realOut[idx2] * tImag + imagOut[idx2] * tReal;
        realOut[idx1] = eReal + oReal;
        imagOut[idx1] = eImag + oImag;
        realOut[idx2] = eReal - oReal;
        imagOut[idx2] = eImag - oImag;
      }
    }
  }
}
function ifft(realOut, imagOut, realIn, imagIn, n) {
  const bits = Math.log2(n) | 0;
  const twiddles = getIFFTTwiddles(n);
  for (let i = 0; i < n; i++) {
    const j = bitReverse(i, bits);
    realOut[i] = realIn[j];
    imagOut[i] = imagIn[j];
  }
  for (let size = 2; size <= n; size *= 2) {
    const halfSize = size / 2;
    const step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0; j < halfSize; j++) {
        const k = j * step;
        const tReal = twiddles.real[k];
        const tImag = twiddles.imag[k];
        const idx1 = i + j;
        const idx2 = i + j + halfSize;
        const eReal = realOut[idx1];
        const eImag = imagOut[idx1];
        const oReal = realOut[idx2] * tReal - imagOut[idx2] * tImag;
        const oImag = realOut[idx2] * tImag + imagOut[idx2] * tReal;
        realOut[idx1] = eReal + oReal;
        imagOut[idx1] = eImag + oImag;
        realOut[idx2] = eReal - oReal;
        imagOut[idx2] = eImag - oImag;
      }
    }
  }
  for (let i = 0; i < n; i++) {
    realOut[i] /= n;
    imagOut[i] /= n;
  }
}

// node_modules/demucs-web/src/processor.js
var { SAMPLE_RATE, FFT_SIZE, HOP_SIZE, TRAINING_SAMPLES, MODEL_SPEC_BINS, MODEL_SPEC_FRAMES, SEGMENT_OVERLAP, TRACKS } = CONSTANTS;

// mdx.js
var M = 2048;
var N = 3 * M;
var B = N / 2;
var F = 256;
var H = 1024;
var L = (F - 1) * H;
var win = getHannWindow(N);
var array = (n) => new Float32Array(n);
var cos = array(N);
var sin = array(N);
for (let i = 0; i < N; i++) {
  cos[i] = Math.cos(2 * Math.PI * i / N);
  sin[i] = Math.sin(2 * Math.PI * i / N);
}
function transform(input, output, c, start, inverse) {
  const x = array(M), y = array(M), r = array(M), im = array(M);
  const offset = c * 2 * B * F;
  for (let f = 0; f < F; f++) {
    const origin = start + f * H - B;
    for (let j = 0; j < 3; j++) {
      if (!inverse) {
        for (let i = 0; i < M; i++) {
          const k = 3 * i + j;
          x[i] = win[k] * (input[origin + k] || 0);
        }
        fft(r, im, x, M);
        for (let k = 3; k < B; k++) {
          const angle = k * j % N, p = k % M, d = offset + k * F + f;
          output[d] += r[p] * cos[angle] + im[p] * sin[angle];
          output[d + B * F] += im[p] * cos[angle] - r[p] * sin[angle];
        }
      } else {
        r.fill(0);
        im.fill(0);
        for (let k = 0; k < N; k++) {
          if (k === B) continue;
          const angle = k * j % N, p = k % M, d = offset + Math.min(k, N - k) * F + f;
          const a = input[d], b = input[d + B * F] * (k > B ? -1 : 1);
          r[p] += a * cos[angle] - b * sin[angle];
          im[p] += a * sin[angle] + b * cos[angle];
        }
        ifft(x, y, r, im, M);
        for (let i = 0; i < M; i++) {
          const k = 3 * i + j, t = f * H - B + k;
          if (t >= 0 && t < L) output[t] += x[i] * win[k] / 6.75;
        }
      }
    }
  }
}
async function separate(ort2, session, mix, progress) {
  const length = mix[0].length, inst = mix.map(() => array(length)), overlap = 16384;
  const step = L - 2 * overlap;
  for (let pos = 0; pos < length; pos += step) {
    const input = array(4 * B * F);
    for (let c = 0; c < 2; c++) transform(mix[c], input, c, pos - overlap, false);
    const feeds = { [session.inputNames[0]]: new ort2.Tensor("float32", input, [1, 4, B, F]) };
    const out = (await session.run(feeds))[session.outputNames[0]];
    for (let c = 0; c < 2; c++) {
      const chunk = array(L);
      transform(out.data, chunk, c, 0, true);
      for (let i = pos; i < Math.min(length, pos + step); i++) inst[c][i] = chunk[i - pos + overlap] * 1.022;
    }
    out.dispose();
    progress(Math.min(1, (pos + step) / length));
  }
  for (let c = 0; c < 2; c++) for (let i = 0; i < length; i++) mix[c][i] -= inst[c][i];
  return [inst, mix];
}

// <stdin>
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(iosSafe ? 2 : 4, navigator.hardwareConcurrency || 2) : 1;
function wav(channels) {
  const data = new ArrayBuffer(44 + channels[0].length * 4), view = new DataView(data);
  const str = (i, s) => [...s].forEach((c, j) => view.setUint8(i + j, c.charCodeAt(0)));
  const u32 = (i, x) => view.setUint32(i, x, true), u16 = (i, x) => view.setUint16(i, x, true);
  str(0, "RIFF");
  u32(4, data.byteLength - 8);
  str(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, 2);
  u32(24, 44100);
  u32(28, 176400);
  u16(32, 4);
  u16(34, 16);
  str(36, "data");
  u32(40, data.byteLength - 44);
  let peak = 1;
  for (const c of channels) for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i]));
  for (let j = 0; j < 2; j++) channels[j].forEach((x, i) => view.setInt16(44 + i * 4 + j * 2, Math.round(x / peak * 32767), true));
  return new Blob([data], { type: "audio/wav" });
}
self.onmessage = async ({ data: [left, right] }) => {
  try {
    let model = new Uint8Array(66759214);
    let next = 0, loaded = 0;
    async function download() {
      while (next < model.length) {
        const offset = next;
        next += 8388608;
        const part = await asset("mdx-" + offset / 8388608 + ".bin");
        model.set(new Uint8Array(part), offset);
        loaded += part.byteLength;
        postMessage({ label: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043C\u043E\u0434\u0435\u043B\u0438", value: loaded / model.length });
      }
    }
    postMessage({ label: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043C\u043E\u0434\u0435\u043B\u0438", value: 0 });
    await Promise.all(Array.from({ length: iosSafe ? 1 : 3 }, download));
    postMessage({ label: iosSafe ? "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043C\u043E\u0434\u0435\u043B\u0438 \xB7 \u041F\u0440\u043E\u0446\u0435\u0441\u0441\u043E\u0440" : "\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043C\u043E\u0434\u0435\u043B\u0438" });
    await prepareRuntime(ort);
    const adapter = iosSafe ? null : await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" }).catch(() => null);
    const providers = adapter && !adapter.info?.isFallbackAdapter ? ["webgpu", "wasm"] : ["wasm"];
    for (const provider of providers) {
      const gpu = provider === "webgpu";
      const progress = (value) => postMessage({ label: "\u0420\u0430\u0437\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \xB7 " + (gpu ? "WebGPU" : "\u041F\u0440\u043E\u0446\u0435\u0441\u0441\u043E\u0440"), value });
      let session;
      try {
        session = await ort.InferenceSession.create(gpu ? model.slice().buffer : model.buffer, { executionProviders: [provider], graphOptimizationLevel: "all", ...iosSafe ? { enableCpuMemArena: false, enableMemPattern: false } : {} });
        if (!gpu) model = null;
        progress(0);
        const stems = await separate(ort, session, gpu ? [left.slice(), right.slice()] : [left, right], progress);
        postMessage({ files: stems.map(wav) });
        return;
      } catch (error) {
        if (!gpu) throw error;
        postMessage({ label: "\u041F\u0435\u0440\u0435\u0445\u043E\u0434\u0438\u043C \u043D\u0430 \u043F\u0440\u043E\u0446\u0435\u0441\u0441\u043E\u0440" });
      } finally {
        if (session) await session.release().catch(() => {
        });
      }
    }
  } catch (e) {
    console.error(e);
    postMessage({ error: true });
  }
};
