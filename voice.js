// voice.js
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
function stft(signal, fftSize, hopSize) {
  const numFrames = Math.floor((signal.length - fftSize) / hopSize) + 1;
  const numBins = fftSize / 2 + 1;
  const window = getHannWindow(fftSize);
  const scale = 1 / Math.sqrt(fftSize);
  const specReal = new Float32Array(numFrames * numBins);
  const specImag = new Float32Array(numFrames * numBins);
  const frameReal = new Float32Array(fftSize);
  const frameImag = new Float32Array(fftSize);
  const windowedFrame = new Float32Array(fftSize);
  for (let frame = 0; frame < numFrames; frame++) {
    const start = frame * hopSize;
    for (let i = 0; i < fftSize; i++) {
      windowedFrame[i] = signal[start + i] * window[i];
    }
    fft(frameReal, frameImag, windowedFrame, fftSize);
    const outOffset = frame * numBins;
    for (let k = 0; k < numBins; k++) {
      specReal[outOffset + k] = frameReal[k] * scale;
      specImag[outOffset + k] = frameImag[k] * scale;
    }
  }
  return { real: specReal, imag: specImag, numFrames, numBins };
}
function istft(specReal, specImag, numFrames, numBins, fftSize, hopSize, length) {
  const outputLength = length || (numFrames - 1) * hopSize + fftSize;
  const output = new Float32Array(outputLength);
  const windowSum = new Float32Array(outputLength);
  const window = getHannWindow(fftSize);
  const scale = Math.sqrt(fftSize);
  const fullReal = new Float32Array(fftSize);
  const fullImag = new Float32Array(fftSize);
  const outReal = new Float32Array(fftSize);
  const outImag = new Float32Array(fftSize);
  for (let frame = 0; frame < numFrames; frame++) {
    fullReal.fill(0);
    fullImag.fill(0);
    for (let k = 0; k < numBins; k++) {
      fullReal[k] = specReal[frame * numBins + k];
      fullImag[k] = specImag[frame * numBins + k];
    }
    for (let k = 1; k < numBins - 1; k++) {
      fullReal[fftSize - k] = fullReal[k];
      fullImag[fftSize - k] = -fullImag[k];
    }
    ifft(outReal, outImag, fullReal, fullImag, fftSize);
    const start = frame * hopSize;
    for (let i = 0; i < fftSize && start + i < outputLength; i++) {
      output[start + i] += outReal[i] * window[i] * scale;
      windowSum[start + i] += window[i] * window[i];
    }
  }
  for (let i = 0; i < outputLength; i++) {
    if (windowSum[i] > 1e-8) {
      output[i] /= windowSum[i];
    }
  }
  return output;
}
function reflectPad(signal, padLeft, padRight) {
  const length = signal.length;
  const output = new Float32Array(padLeft + length + padRight);
  for (let i = 0; i < padLeft; i++) {
    const srcIdx = Math.min(padLeft - i, length - 1);
    output[i] = signal[srcIdx];
  }
  output.set(signal, padLeft);
  for (let i = 0; i < padRight; i++) {
    const srcIdx = Math.max(0, length - 2 - i);
    output[padLeft + length + i] = signal[srcIdx];
  }
  return output;
}

// node_modules/demucs-web/src/processor.js
var { SAMPLE_RATE, FFT_SIZE, HOP_SIZE, TRAINING_SAMPLES, MODEL_SPEC_BINS, MODEL_SPEC_FRAMES, SEGMENT_OVERLAP, TRACKS } = CONSTANTS;
function standaloneIspec(trackSpec, targetLength) {
  const numBins = MODEL_SPEC_BINS;
  const numFrames = MODEL_SPEC_FRAMES;
  const hopLength = HOP_SIZE;
  const paddedBins = numBins + 1;
  const paddedFrames = numFrames + 4;
  const padChannel = (real, imag) => {
    const paddedReal = new Float32Array(paddedFrames * paddedBins);
    const paddedImag = new Float32Array(paddedFrames * paddedBins);
    for (let f = 0; f < numFrames; f++) {
      for (let b = 0; b < numBins; b++) {
        const srcIdx = b * numFrames + f;
        const dstFrame = f + 2;
        const dstIdx = dstFrame * paddedBins + b;
        paddedReal[dstIdx] = real[srcIdx];
        paddedImag[dstIdx] = imag[srcIdx];
      }
    }
    return { real: paddedReal, imag: paddedImag };
  };
  const leftPadded = padChannel(trackSpec.leftReal, trackSpec.leftImag);
  const rightPadded = padChannel(trackSpec.rightReal, trackSpec.rightImag);
  const centerPad = FFT_SIZE / 2;
  const pad = Math.floor(hopLength / 2) * 3;
  const istftLength = (paddedFrames - 1) * hopLength + FFT_SIZE;
  const leftOut = istft(leftPadded.real, leftPadded.imag, paddedFrames, paddedBins, FFT_SIZE, hopLength, istftLength);
  const rightOut = istft(rightPadded.real, rightPadded.imag, paddedFrames, paddedBins, FFT_SIZE, hopLength, istftLength);
  const totalOffset = centerPad + pad;
  const left = leftOut.subarray(totalOffset, totalOffset + targetLength);
  const right = rightOut.subarray(totalOffset, totalOffset + targetLength);
  return { left: new Float32Array(left), right: new Float32Array(right) };
}
function prepareModelInput(leftChannel, rightChannel) {
  const inputLength = TRAINING_SAMPLES;
  const paddedLeft = new Float32Array(inputLength);
  const paddedRight = new Float32Array(inputLength);
  const copyLen = Math.min(leftChannel.length, inputLength);
  paddedLeft.set(leftChannel.subarray(0, copyLen));
  paddedRight.set(rightChannel.subarray(0, copyLen));
  const le = Math.ceil(inputLength / HOP_SIZE);
  const pad = Math.floor(HOP_SIZE / 2) * 3;
  const padRight = pad + le * HOP_SIZE - inputLength;
  const stftInputLeft = reflectPad(paddedLeft, pad, padRight);
  const stftInputRight = reflectPad(paddedRight, pad, padRight);
  const centerPad = FFT_SIZE / 2;
  const centeredLeft = reflectPad(stftInputLeft, centerPad, centerPad);
  const centeredRight = reflectPad(stftInputRight, centerPad, centerPad);
  const stftLeft = stft(centeredLeft, FFT_SIZE, HOP_SIZE);
  const stftRight = stft(centeredRight, FFT_SIZE, HOP_SIZE);
  const numBins = MODEL_SPEC_BINS;
  const numFrames = MODEL_SPEC_FRAMES;
  const frameOffset = 2;
  const magSpec = new Float32Array(4 * numBins * numFrames);
  for (let f = 0; f < numFrames; f++) {
    const srcFrame = f + frameOffset;
    for (let b = 0; b < numBins; b++) {
      const srcIdx = srcFrame * stftLeft.numBins + b;
      magSpec[0 * numBins * numFrames + b * numFrames + f] = stftLeft.real[srcIdx];
      magSpec[1 * numBins * numFrames + b * numFrames + f] = stftLeft.imag[srcIdx];
      magSpec[2 * numBins * numFrames + b * numFrames + f] = stftRight.real[srcIdx];
      magSpec[3 * numBins * numFrames + b * numFrames + f] = stftRight.imag[srcIdx];
    }
  }
  const waveform = new Float32Array(2 * inputLength);
  waveform.set(paddedLeft, 0);
  waveform.set(paddedRight, inputLength);
  return { waveform, magSpec, numBins, numFrames, originalLength: leftChannel.length };
}

// separate.js
function refine(mix, voice) {
  const size = 2048, hop = 512, pad = size / 2, n = mix.length;
  const spec = (x) => stft(reflectPad(x, pad, pad + (hop - n % hop) % hop), size, hop);
  const v = spec(voice), m = spec(mix), bins = v.numBins;
  const power = new Float32Array(v.real.length), total = new Float32Array(power.length);
  for (let i = 0; i < power.length; i++) {
    power[i] = v.real[i] ** 2 + v.imag[i] ** 2;
    total[i] = power[i] + (m.real[i] - v.real[i]) ** 2 + (m.imag[i] - v.imag[i]) ** 2;
  }
  for (let f = 0; f < v.numFrames; f++) for (let k = 1; k < bins - 1; k++) {
    const i = f * bins + k;
    let a = 0, b = 1e-12;
    for (let j = Math.max(i - bins, k); j <= Math.min(i + bins, power.length - 1); j += bins) {
      a += power[j - 1] + 2 * power[j] + power[j + 1];
      b += total[j - 1] + 2 * total[j] + total[j + 1];
    }
    const strength = 0.12 + 0.48 * Math.min(1, Math.max(0, (k - 100) / 190));
    const gain = 1 - strength * (1 - a / b) ** 5;
    v.real[i] *= gain;
    v.imag[i] *= gain;
  }
  return istft(v.real, v.imag, v.numFrames, bins, size, hop).subarray(pad, pad + n);
}
async function separate(ort2, session, mix, progress) {
  const length = mix[0].length, N = 343980, B = 2048, F = 336, stride = N - 66150;
  const count = 1 + Math.ceil(Math.max(0, length - N) / stride);
  const vocals = mix.map(() => new Float32Array(length));
  for (let s = 0; s < count; s++) {
    const start = s * stride, end = Math.min(length, start + N), n = end - start;
    const channels = mix.map((x) => x.subarray(start, end));
    const input = prepareModelInput(...channels);
    const result = await session.run({
      [session.inputNames[0]]: new ort2.Tensor("float32", input.waveform, [1, 2, N]),
      [session.inputNames[1]]: new ort2.Tensor("float32", input.magSpec, [1, 4, B, F])
    });
    const tensors = Object.values(result);
    const time = tensors.find((t) => t.dims.length === 4).data;
    const freq = tensors.find((t) => t.dims.length === 5).data;
    const part = (k) => freq.subarray((12 + k) * B * F, (13 + k) * B * F);
    const high = standaloneIspec({ leftReal: part(0), leftImag: part(1), rightReal: part(2), rightImag: part(3) }, N);
    for (let c = 0; c < 2; c++) {
      const raw = c ? high.right : high.left;
      for (let i = 0; i < n; i++) raw[i] += time[(6 + c) * N + i];
      const clean = refine(channels[c], raw.subarray(0, n));
      for (let i = 0; i < n; i++) {
        const weight = s && i < N - stride ? 0.5 - 0.5 * Math.cos(Math.PI * i / (N - stride)) : 1;
        vocals[c][start + i] += (clean[i] - vocals[c][start + i]) * weight;
      }
    }
    for (const t of tensors) t.dispose();
    progress((s + 1) / count);
  }
  for (let c = 0; c < 2; c++) for (let i = 0; i < length; i++) mix[c][i] -= vocals[c][i];
  return [mix, vocals];
}

// voice.js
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
    let model = new Uint8Array(180534758);
    let next = 0, loaded = 0;
    async function download() {
      while (next < model.length) {
        const offset = next;
        next += 8388608;
        const part = await asset("voice-" + offset / 8388608 + ".bin");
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
