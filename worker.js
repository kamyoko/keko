var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/gifenc/dist/gifenc.js
var require_gifenc = __commonJS({
  "node_modules/gifenc/dist/gifenc.js"(exports) {
    var __defProp2 = Object.defineProperty;
    var __markAsModule = (target) => __defProp2(target, "__esModule", { value: true });
    var __export = (target, all) => {
      for (var name in all)
        __defProp2(target, name, { get: all[name], enumerable: true });
    };
    __markAsModule(exports);
    __export(exports, {
      GIFEncoder: () => GIFEncoder2,
      applyPalette: () => applyPalette2,
      default: () => src_default,
      nearestColor: () => nearestColor,
      nearestColorIndex: () => nearestColorIndex,
      nearestColorIndexWithDistance: () => nearestColorIndexWithDistance,
      prequantize: () => prequantize,
      quantize: () => quantize2,
      snapColorsToPalette: () => snapColorsToPalette
    });
    var constants_default = {
      signature: "GIF",
      version: "89a",
      trailer: 59,
      extensionIntroducer: 33,
      applicationExtensionLabel: 255,
      graphicControlExtensionLabel: 249,
      imageSeparator: 44,
      signatureSize: 3,
      versionSize: 3,
      globalColorTableFlagMask: 128,
      colorResolutionMask: 112,
      sortFlagMask: 8,
      globalColorTableSizeMask: 7,
      applicationIdentifierSize: 8,
      applicationAuthCodeSize: 3,
      disposalMethodMask: 28,
      userInputFlagMask: 2,
      transparentColorFlagMask: 1,
      localColorTableFlagMask: 128,
      interlaceFlagMask: 64,
      idSortFlagMask: 32,
      localColorTableSizeMask: 7
    };
    function createStream(initialCapacity = 256) {
      let cursor = 0;
      let contents = new Uint8Array(initialCapacity);
      return {
        get buffer() {
          return contents.buffer;
        },
        reset() {
          cursor = 0;
        },
        bytesView() {
          return contents.subarray(0, cursor);
        },
        bytes() {
          return contents.slice(0, cursor);
        },
        writeByte(byte) {
          expand(cursor + 1);
          contents[cursor] = byte;
          cursor++;
        },
        writeBytes(data, offset = 0, byteLength = data.length) {
          expand(cursor + byteLength);
          for (let i = 0; i < byteLength; i++) {
            contents[cursor++] = data[i + offset];
          }
        },
        writeBytesView(data, offset = 0, byteLength = data.byteLength) {
          expand(cursor + byteLength);
          contents.set(data.subarray(offset, offset + byteLength), cursor);
          cursor += byteLength;
        }
      };
      function expand(newCapacity) {
        var prevCapacity = contents.length;
        if (prevCapacity >= newCapacity)
          return;
        var CAPACITY_DOUBLING_MAX = 1024 * 1024;
        newCapacity = Math.max(newCapacity, prevCapacity * (prevCapacity < CAPACITY_DOUBLING_MAX ? 2 : 1.125) >>> 0);
        if (prevCapacity != 0)
          newCapacity = Math.max(newCapacity, 256);
        const oldContents = contents;
        contents = new Uint8Array(newCapacity);
        if (cursor > 0)
          contents.set(oldContents.subarray(0, cursor), 0);
      }
    }
    var BITS = 12;
    var DEFAULT_HSIZE = 5003;
    var MASKS = [
      0,
      1,
      3,
      7,
      15,
      31,
      63,
      127,
      255,
      511,
      1023,
      2047,
      4095,
      8191,
      16383,
      32767,
      65535
    ];
    function lzwEncode(width, height, pixels, colorDepth, outStream = createStream(512), accum = new Uint8Array(256), htab = new Int32Array(DEFAULT_HSIZE), codetab = new Int32Array(DEFAULT_HSIZE)) {
      const hsize = htab.length;
      const initCodeSize = Math.max(2, colorDepth);
      accum.fill(0);
      codetab.fill(0);
      htab.fill(-1);
      let cur_accum = 0;
      let cur_bits = 0;
      const init_bits = initCodeSize + 1;
      const g_init_bits = init_bits;
      let clear_flg = false;
      let n_bits = g_init_bits;
      let maxcode = (1 << n_bits) - 1;
      const ClearCode = 1 << init_bits - 1;
      const EOFCode = ClearCode + 1;
      let free_ent = ClearCode + 2;
      let a_count = 0;
      let ent = pixels[0];
      let hshift = 0;
      for (let fcode = hsize; fcode < 65536; fcode *= 2) {
        ++hshift;
      }
      hshift = 8 - hshift;
      outStream.writeByte(initCodeSize);
      output(ClearCode);
      const length = pixels.length;
      for (let idx = 1; idx < length; idx++) {
        next_block: {
          const c = pixels[idx];
          const fcode = (c << BITS) + ent;
          let i = c << hshift ^ ent;
          if (htab[i] === fcode) {
            ent = codetab[i];
            break next_block;
          }
          const disp = i === 0 ? 1 : hsize - i;
          while (htab[i] >= 0) {
            i -= disp;
            if (i < 0)
              i += hsize;
            if (htab[i] === fcode) {
              ent = codetab[i];
              break next_block;
            }
          }
          output(ent);
          ent = c;
          if (free_ent < 1 << BITS) {
            codetab[i] = free_ent++;
            htab[i] = fcode;
          } else {
            htab.fill(-1);
            free_ent = ClearCode + 2;
            clear_flg = true;
            output(ClearCode);
          }
        }
      }
      output(ent);
      output(EOFCode);
      outStream.writeByte(0);
      return outStream.bytesView();
      function output(code) {
        cur_accum &= MASKS[cur_bits];
        if (cur_bits > 0)
          cur_accum |= code << cur_bits;
        else
          cur_accum = code;
        cur_bits += n_bits;
        while (cur_bits >= 8) {
          accum[a_count++] = cur_accum & 255;
          if (a_count >= 254) {
            outStream.writeByte(a_count);
            outStream.writeBytesView(accum, 0, a_count);
            a_count = 0;
          }
          cur_accum >>= 8;
          cur_bits -= 8;
        }
        if (free_ent > maxcode || clear_flg) {
          if (clear_flg) {
            n_bits = g_init_bits;
            maxcode = (1 << n_bits) - 1;
            clear_flg = false;
          } else {
            ++n_bits;
            maxcode = n_bits === BITS ? 1 << n_bits : (1 << n_bits) - 1;
          }
        }
        if (code == EOFCode) {
          while (cur_bits > 0) {
            accum[a_count++] = cur_accum & 255;
            if (a_count >= 254) {
              outStream.writeByte(a_count);
              outStream.writeBytesView(accum, 0, a_count);
              a_count = 0;
            }
            cur_accum >>= 8;
            cur_bits -= 8;
          }
          if (a_count > 0) {
            outStream.writeByte(a_count);
            outStream.writeBytesView(accum, 0, a_count);
            a_count = 0;
          }
        }
      }
    }
    var lzwEncode_default = lzwEncode;
    function rgb888_to_rgb565(r, g, b) {
      return r << 8 & 63488 | g << 2 & 992 | b >> 3;
    }
    function rgba8888_to_rgba4444(r, g, b, a) {
      return r >> 4 | g & 240 | (b & 240) << 4 | (a & 240) << 8;
    }
    function rgb888_to_rgb444(r, g, b) {
      return r >> 4 << 8 | g & 240 | b >> 4;
    }
    function clamp(value, min, max) {
      return value < min ? min : value > max ? max : value;
    }
    function sqr(value) {
      return value * value;
    }
    function find_nn(bins, idx, hasAlpha) {
      var nn = 0;
      var err = 1e100;
      const bin1 = bins[idx];
      const n1 = bin1.cnt;
      const wa = bin1.ac;
      const wr = bin1.rc;
      const wg = bin1.gc;
      const wb = bin1.bc;
      for (var i = bin1.fw; i != 0; i = bins[i].fw) {
        const bin = bins[i];
        const n2 = bin.cnt;
        const nerr2 = n1 * n2 / (n1 + n2);
        if (nerr2 >= err)
          continue;
        var nerr = 0;
        if (hasAlpha) {
          nerr += nerr2 * sqr(bin.ac - wa);
          if (nerr >= err)
            continue;
        }
        nerr += nerr2 * sqr(bin.rc - wr);
        if (nerr >= err)
          continue;
        nerr += nerr2 * sqr(bin.gc - wg);
        if (nerr >= err)
          continue;
        nerr += nerr2 * sqr(bin.bc - wb);
        if (nerr >= err)
          continue;
        err = nerr;
        nn = i;
      }
      bin1.err = err;
      bin1.nn = nn;
    }
    function create_bin() {
      return {
        ac: 0,
        rc: 0,
        gc: 0,
        bc: 0,
        cnt: 0,
        nn: 0,
        fw: 0,
        bk: 0,
        tm: 0,
        mtm: 0,
        err: 0
      };
    }
    function create_bin_list(data, format) {
      const bincount = format === "rgb444" ? 4096 : 65536;
      const bins = new Array(bincount);
      const size = data.length;
      if (format === "rgba4444") {
        for (let i = 0; i < size; ++i) {
          const color = data[i];
          const a = color >> 24 & 255;
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const index = rgba8888_to_rgba4444(r, g, b, a);
          let bin = index in bins ? bins[index] : bins[index] = create_bin();
          bin.rc += r;
          bin.gc += g;
          bin.bc += b;
          bin.ac += a;
          bin.cnt++;
        }
      } else if (format === "rgb444") {
        for (let i = 0; i < size; ++i) {
          const color = data[i];
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const index = rgb888_to_rgb444(r, g, b);
          let bin = index in bins ? bins[index] : bins[index] = create_bin();
          bin.rc += r;
          bin.gc += g;
          bin.bc += b;
          bin.cnt++;
        }
      } else {
        for (let i = 0; i < size; ++i) {
          const color = data[i];
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const index = rgb888_to_rgb565(r, g, b);
          let bin = index in bins ? bins[index] : bins[index] = create_bin();
          bin.rc += r;
          bin.gc += g;
          bin.bc += b;
          bin.cnt++;
        }
      }
      return bins;
    }
    function quantize2(rgba, maxColors, opts = {}) {
      const {
        format = "rgb565",
        clearAlpha = true,
        clearAlphaColor = 0,
        clearAlphaThreshold = 0,
        oneBitAlpha = false
      } = opts;
      if (!rgba || !rgba.buffer) {
        throw new Error("quantize() expected RGBA Uint8Array data");
      }
      if (!(rgba instanceof Uint8Array) && !(rgba instanceof Uint8ClampedArray)) {
        throw new Error("quantize() expected RGBA Uint8Array data");
      }
      const data = new Uint32Array(rgba.buffer);
      let useSqrt = opts.useSqrt !== false;
      const hasAlpha = format === "rgba4444";
      const bins = create_bin_list(data, format);
      const bincount = bins.length;
      const bincountMinusOne = bincount - 1;
      const heap = new Uint32Array(bincount + 1);
      var maxbins = 0;
      for (var i = 0; i < bincount; ++i) {
        const bin = bins[i];
        if (bin != null) {
          var d = 1 / bin.cnt;
          if (hasAlpha)
            bin.ac *= d;
          bin.rc *= d;
          bin.gc *= d;
          bin.bc *= d;
          bins[maxbins++] = bin;
        }
      }
      if (sqr(maxColors) / maxbins < 0.022) {
        useSqrt = false;
      }
      var i = 0;
      for (; i < maxbins - 1; ++i) {
        bins[i].fw = i + 1;
        bins[i + 1].bk = i;
        if (useSqrt)
          bins[i].cnt = Math.sqrt(bins[i].cnt);
      }
      if (useSqrt)
        bins[i].cnt = Math.sqrt(bins[i].cnt);
      var h, l, l2;
      for (i = 0; i < maxbins; ++i) {
        find_nn(bins, i, false);
        var err = bins[i].err;
        for (l = ++heap[0]; l > 1; l = l2) {
          l2 = l >> 1;
          if (bins[h = heap[l2]].err <= err)
            break;
          heap[l] = h;
        }
        heap[l] = i;
      }
      var extbins = maxbins - maxColors;
      for (i = 0; i < extbins; ) {
        var tb;
        for (; ; ) {
          var b1 = heap[1];
          tb = bins[b1];
          if (tb.tm >= tb.mtm && bins[tb.nn].mtm <= tb.tm)
            break;
          if (tb.mtm == bincountMinusOne)
            b1 = heap[1] = heap[heap[0]--];
          else {
            find_nn(bins, b1, false);
            tb.tm = i;
          }
          var err = bins[b1].err;
          for (l = 1; (l2 = l + l) <= heap[0]; l = l2) {
            if (l2 < heap[0] && bins[heap[l2]].err > bins[heap[l2 + 1]].err)
              l2++;
            if (err <= bins[h = heap[l2]].err)
              break;
            heap[l] = h;
          }
          heap[l] = b1;
        }
        var nb = bins[tb.nn];
        var n1 = tb.cnt;
        var n2 = nb.cnt;
        var d = 1 / (n1 + n2);
        if (hasAlpha)
          tb.ac = d * (n1 * tb.ac + n2 * nb.ac);
        tb.rc = d * (n1 * tb.rc + n2 * nb.rc);
        tb.gc = d * (n1 * tb.gc + n2 * nb.gc);
        tb.bc = d * (n1 * tb.bc + n2 * nb.bc);
        tb.cnt += nb.cnt;
        tb.mtm = ++i;
        bins[nb.bk].fw = nb.fw;
        bins[nb.fw].bk = nb.bk;
        nb.mtm = bincountMinusOne;
      }
      let palette = [];
      var k = 0;
      for (i = 0; ; ++k) {
        let r = clamp(Math.round(bins[i].rc), 0, 255);
        let g = clamp(Math.round(bins[i].gc), 0, 255);
        let b = clamp(Math.round(bins[i].bc), 0, 255);
        let a = 255;
        if (hasAlpha) {
          a = clamp(Math.round(bins[i].ac), 0, 255);
          if (oneBitAlpha) {
            const threshold = typeof oneBitAlpha === "number" ? oneBitAlpha : 127;
            a = a <= threshold ? 0 : 255;
          }
          if (clearAlpha && a <= clearAlphaThreshold) {
            r = g = b = clearAlphaColor;
            a = 0;
          }
        }
        const color = hasAlpha ? [r, g, b, a] : [r, g, b];
        const exists = existsInPalette(palette, color);
        if (!exists)
          palette.push(color);
        if ((i = bins[i].fw) == 0)
          break;
      }
      return palette;
    }
    function existsInPalette(palette, color) {
      for (let i = 0; i < palette.length; i++) {
        const p = palette[i];
        let matchesRGB = p[0] === color[0] && p[1] === color[1] && p[2] === color[2];
        let matchesAlpha = p.length >= 4 && color.length >= 4 ? p[3] === color[3] : true;
        if (matchesRGB && matchesAlpha)
          return true;
      }
      return false;
    }
    function euclideanDistanceSquared(a, b) {
      var sum = 0;
      var n;
      for (n = 0; n < a.length; n++) {
        const dx = a[n] - b[n];
        sum += dx * dx;
      }
      return sum;
    }
    function roundStep(byte, step) {
      return step > 1 ? Math.round(byte / step) * step : byte;
    }
    function prequantize(rgba, { roundRGB = 5, roundAlpha = 10, oneBitAlpha = null } = {}) {
      const data = new Uint32Array(rgba.buffer);
      for (let i = 0; i < data.length; i++) {
        const color = data[i];
        let a = color >> 24 & 255;
        let b = color >> 16 & 255;
        let g = color >> 8 & 255;
        let r = color & 255;
        a = roundStep(a, roundAlpha);
        if (oneBitAlpha) {
          const threshold = typeof oneBitAlpha === "number" ? oneBitAlpha : 127;
          a = a <= threshold ? 0 : 255;
        }
        r = roundStep(r, roundRGB);
        g = roundStep(g, roundRGB);
        b = roundStep(b, roundRGB);
        data[i] = a << 24 | b << 16 | g << 8 | r << 0;
      }
    }
    function applyPalette2(rgba, palette, format = "rgb565") {
      if (!rgba || !rgba.buffer) {
        throw new Error("quantize() expected RGBA Uint8Array data");
      }
      if (!(rgba instanceof Uint8Array) && !(rgba instanceof Uint8ClampedArray)) {
        throw new Error("quantize() expected RGBA Uint8Array data");
      }
      if (palette.length > 256) {
        throw new Error("applyPalette() only works with 256 colors or less");
      }
      const data = new Uint32Array(rgba.buffer);
      const length = data.length;
      const bincount = format === "rgb444" ? 4096 : 65536;
      const index = new Uint8Array(length);
      const cache2 = new Array(bincount);
      const hasAlpha = format === "rgba4444";
      if (format === "rgba4444") {
        for (let i = 0; i < length; i++) {
          const color = data[i];
          const a = color >> 24 & 255;
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const key = rgba8888_to_rgba4444(r, g, b, a);
          const idx = key in cache2 ? cache2[key] : cache2[key] = nearestColorIndexRGBA(r, g, b, a, palette);
          index[i] = idx;
        }
      } else {
        const rgb888_to_key = format === "rgb444" ? rgb888_to_rgb444 : rgb888_to_rgb565;
        for (let i = 0; i < length; i++) {
          const color = data[i];
          const b = color >> 16 & 255;
          const g = color >> 8 & 255;
          const r = color & 255;
          const key = rgb888_to_key(r, g, b);
          const idx = key in cache2 ? cache2[key] : cache2[key] = nearestColorIndexRGB(r, g, b, palette);
          index[i] = idx;
        }
      }
      return index;
    }
    function nearestColorIndexRGBA(r, g, b, a, palette) {
      let k = 0;
      let mindist = 1e100;
      for (let i = 0; i < palette.length; i++) {
        const px2 = palette[i];
        const a2 = px2[3];
        let curdist = sqr2(a2 - a);
        if (curdist > mindist)
          continue;
        const r2 = px2[0];
        curdist += sqr2(r2 - r);
        if (curdist > mindist)
          continue;
        const g2 = px2[1];
        curdist += sqr2(g2 - g);
        if (curdist > mindist)
          continue;
        const b2 = px2[2];
        curdist += sqr2(b2 - b);
        if (curdist > mindist)
          continue;
        mindist = curdist;
        k = i;
      }
      return k;
    }
    function nearestColorIndexRGB(r, g, b, palette) {
      let k = 0;
      let mindist = 1e100;
      for (let i = 0; i < palette.length; i++) {
        const px2 = palette[i];
        const r2 = px2[0];
        let curdist = sqr2(r2 - r);
        if (curdist > mindist)
          continue;
        const g2 = px2[1];
        curdist += sqr2(g2 - g);
        if (curdist > mindist)
          continue;
        const b2 = px2[2];
        curdist += sqr2(b2 - b);
        if (curdist > mindist)
          continue;
        mindist = curdist;
        k = i;
      }
      return k;
    }
    function snapColorsToPalette(palette, knownColors, threshold = 5) {
      if (!palette.length || !knownColors.length)
        return;
      const paletteRGB = palette.map((p) => p.slice(0, 3));
      const thresholdSq = threshold * threshold;
      const dim = palette[0].length;
      for (let i = 0; i < knownColors.length; i++) {
        let color = knownColors[i];
        if (color.length < dim) {
          color = [color[0], color[1], color[2], 255];
        } else if (color.length > dim) {
          color = color.slice(0, 3);
        } else {
          color = color.slice();
        }
        const r = nearestColorIndexWithDistance(paletteRGB, color.slice(0, 3), euclideanDistanceSquared);
        const idx = r[0];
        const distanceSq = r[1];
        if (distanceSq > 0 && distanceSq <= thresholdSq) {
          palette[idx] = color;
        }
      }
    }
    function sqr2(a) {
      return a * a;
    }
    function nearestColorIndex(colors, pixel, distanceFn = euclideanDistanceSquared) {
      let minDist = Infinity;
      let minDistIndex = -1;
      for (let j = 0; j < colors.length; j++) {
        const paletteColor = colors[j];
        const dist = distanceFn(pixel, paletteColor);
        if (dist < minDist) {
          minDist = dist;
          minDistIndex = j;
        }
      }
      return minDistIndex;
    }
    function nearestColorIndexWithDistance(colors, pixel, distanceFn = euclideanDistanceSquared) {
      let minDist = Infinity;
      let minDistIndex = -1;
      for (let j = 0; j < colors.length; j++) {
        const paletteColor = colors[j];
        const dist = distanceFn(pixel, paletteColor);
        if (dist < minDist) {
          minDist = dist;
          minDistIndex = j;
        }
      }
      return [minDistIndex, minDist];
    }
    function nearestColor(colors, pixel, distanceFn = euclideanDistanceSquared) {
      return colors[nearestColorIndex(colors, pixel, distanceFn)];
    }
    function GIFEncoder2(opt = {}) {
      const { initialCapacity = 4096, auto = true } = opt;
      const stream = createStream(initialCapacity);
      const HSIZE = 5003;
      const accum = new Uint8Array(256);
      const htab = new Int32Array(HSIZE);
      const codetab = new Int32Array(HSIZE);
      let hasInit = false;
      return {
        reset() {
          stream.reset();
          hasInit = false;
        },
        finish() {
          stream.writeByte(constants_default.trailer);
        },
        bytes() {
          return stream.bytes();
        },
        bytesView() {
          return stream.bytesView();
        },
        get buffer() {
          return stream.buffer;
        },
        get stream() {
          return stream;
        },
        writeHeader,
        writeFrame(index, width, height, opts = {}) {
          const {
            transparent = false,
            transparentIndex = 0,
            delay = 0,
            palette = null,
            repeat = 0,
            colorDepth = 8,
            dispose = -1
          } = opts;
          let first = false;
          if (auto) {
            if (!hasInit) {
              first = true;
              writeHeader();
              hasInit = true;
            }
          } else {
            first = Boolean(opts.first);
          }
          width = Math.max(0, Math.floor(width));
          height = Math.max(0, Math.floor(height));
          if (first) {
            if (!palette) {
              throw new Error("First frame must include a { palette } option");
            }
            encodeLogicalScreenDescriptor(stream, width, height, palette, colorDepth);
            encodeColorTable(stream, palette);
            if (repeat >= 0) {
              encodeNetscapeExt(stream, repeat);
            }
          }
          const delayTime = Math.round(delay / 10);
          encodeGraphicControlExt(stream, dispose, delayTime, transparent, transparentIndex);
          const useLocalColorTable = Boolean(palette) && !first;
          encodeImageDescriptor(stream, width, height, useLocalColorTable ? palette : null);
          if (useLocalColorTable)
            encodeColorTable(stream, palette);
          encodePixels(stream, index, width, height, colorDepth, accum, htab, codetab);
        }
      };
      function writeHeader() {
        writeUTFBytes(stream, "GIF89a");
      }
    }
    function encodeGraphicControlExt(stream, dispose, delay, transparent, transparentIndex) {
      stream.writeByte(33);
      stream.writeByte(249);
      stream.writeByte(4);
      if (transparentIndex < 0) {
        transparentIndex = 0;
        transparent = false;
      }
      var transp, disp;
      if (!transparent) {
        transp = 0;
        disp = 0;
      } else {
        transp = 1;
        disp = 2;
      }
      if (dispose >= 0) {
        disp = dispose & 7;
      }
      disp <<= 2;
      const userInput = 0;
      stream.writeByte(0 | disp | userInput | transp);
      writeUInt16(stream, delay);
      stream.writeByte(transparentIndex || 0);
      stream.writeByte(0);
    }
    function encodeLogicalScreenDescriptor(stream, width, height, palette, colorDepth = 8) {
      const globalColorTableFlag = 1;
      const sortFlag = 0;
      const globalColorTableSize = colorTableSize(palette.length) - 1;
      const fields = globalColorTableFlag << 7 | colorDepth - 1 << 4 | sortFlag << 3 | globalColorTableSize;
      const backgroundColorIndex = 0;
      const pixelAspectRatio = 0;
      writeUInt16(stream, width);
      writeUInt16(stream, height);
      stream.writeBytes([fields, backgroundColorIndex, pixelAspectRatio]);
    }
    function encodeNetscapeExt(stream, repeat) {
      stream.writeByte(33);
      stream.writeByte(255);
      stream.writeByte(11);
      writeUTFBytes(stream, "NETSCAPE2.0");
      stream.writeByte(3);
      stream.writeByte(1);
      writeUInt16(stream, repeat);
      stream.writeByte(0);
    }
    function encodeColorTable(stream, palette) {
      const colorTableLength = 1 << colorTableSize(palette.length);
      for (let i = 0; i < colorTableLength; i++) {
        let color = [0, 0, 0];
        if (i < palette.length) {
          color = palette[i];
        }
        stream.writeByte(color[0]);
        stream.writeByte(color[1]);
        stream.writeByte(color[2]);
      }
    }
    function encodeImageDescriptor(stream, width, height, localPalette) {
      stream.writeByte(44);
      writeUInt16(stream, 0);
      writeUInt16(stream, 0);
      writeUInt16(stream, width);
      writeUInt16(stream, height);
      if (localPalette) {
        const interlace = 0;
        const sorted = 0;
        const palSize = colorTableSize(localPalette.length) - 1;
        stream.writeByte(128 | interlace | sorted | 0 | palSize);
      } else {
        stream.writeByte(0);
      }
    }
    function encodePixels(stream, index, width, height, colorDepth = 8, accum, htab, codetab) {
      lzwEncode_default(width, height, index, colorDepth, stream, accum, htab, codetab);
    }
    function writeUInt16(stream, short) {
      stream.writeByte(short & 255);
      stream.writeByte(short >> 8 & 255);
    }
    function writeUTFBytes(stream, text) {
      for (var i = 0; i < text.length; i++) {
        stream.writeByte(text.charCodeAt(i));
      }
    }
    function colorTableSize(length) {
      return Math.max(Math.ceil(Math.log2(length)), 1);
    }
    var src_default = GIFEncoder2;
  }
});

// worker.js
var import_gifenc = __toESM(require_gifenc(), 1);
import { iosSafe, asset, prepareRuntime } from "./model-cache.js";
import * as ort from "./ort.webgpu.min.mjs";

// ../shared/dimensions.js
function dimensions(w, h, choice, video) {
  const long = Math.max(w, h), short = Math.min(w, h);
  const ratio = choice === "2x" ? 2 : choice === "4x" ? 4 : Math.min(Number(choice) * 16 / 9 / long, Number(choice) / short);
  const round = (n) => video ? 2 * Math.round(n / 2) : Math.round(n);
  return [round(w * ratio), round(h * ratio)];
}
function reduced(w, h, size, video) {
  const ratio = size.endsWith("%") ? parseInt(size) / 100 : Math.min(1, Number(size) / Math.min(w, h));
  const round = (n) => video ? Math.max(2, 2 * Math.round(n / 2)) : Math.max(1, Math.round(n));
  return [round(w * ratio), round(h * ratio)];
}

// ../shared/letters.js
function letterMask(data, w, h, rect, style = "white", sensitivity = 50, channels = 4) {
  const { x, y, a, b } = rect;
  const n = w * h, gray = new Float32Array(n), mask = new Uint8Array(n);
  if (style === "area") {
    for (let j = y; j < y + b; j++) mask.fill(255, j * w + x, j * w + x + a);
    return mask;
  }
  const invert = style === "black";
  for (let i = 0; i < n; i++) {
    const p = i * channels;
    const l = 0.34 * data[p] + 0.44 * data[p + 1] + 0.22 * data[p + 2];
    gray[i] = invert ? l : 255 - l;
  }
  const radius = Math.min(80, Math.max(4, Math.ceil(Math.min(a, b) * 0.24)));
  const dirs = [];
  for (let t = 0; t < 8; t++) {
    const dx = Math.cos(t * Math.PI / 8), dy = Math.sin(t * Math.PI / 8);
    const steps = [];
    for (let r2 = 2; r2 <= radius; r2 += Math.max(1, Math.floor(r2 * 0.24))) steps.push([Math.round(r2 * dx), Math.round(r2 * dy)]);
    dirs.push(steps);
  }
  const extent = Math.max(2, Math.round(radius * 0.2));
  const threshold = 0.32 + (50 - sensitivity) * 35e-4;
  for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) {
    const p = j * w + i, l = gray[p];
    let votes = 0, best = 0;
    for (const steps of dirs) {
      let score = 0;
      for (const [u, v] of steps) {
        if (i - Math.abs(u) < 0 || i + Math.abs(u) >= w || j - v < 0 || j + v >= h) break;
        const d = u + v * w;
        const low = Math.min(gray[p - d], gray[p + d]);
        if (low - l < 10) continue;
        const high = Math.max(gray[p - d], gray[p + d]);
        const diff = (low - l) / (low + 10);
        if (diff > score && high - low < 0.72 * low + 25) score = diff;
      }
      if (score > threshold) votes++;
      if (score > best) best = score;
    }
    if (votes >= 2 || best > threshold + 0.15) mask[p] = 1;
  }
  const dense = new Uint8Array(n);
  for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) {
    const p = j * w + i;
    if (!mask[p]) continue;
    let count = 0;
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (i + u >= 0 && i + u < w) count += mask[p + u + v * w] || 0;
    if (count >= 4) dense[p] = 1;
  }
  mask.fill(0);
  const r = Math.max(2, Math.round(extent * 0.65));
  for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) {
    if (!dense[j * w + i]) continue;
    for (let v = Math.max(y, j - r); v <= Math.min(y + b - 1, j + r); v++) mask.fill(255, v * w + Math.max(x, i - r), v * w + Math.min(x + a, i + r + 1));
  }
  return mask;
}
function applyEdits(mask, w, h, edits, left = 0, top = 0, width = 1, height = 1) {
  if (!edits) return;
  const { data, cols, rows } = edits;
  for (let y = 0; y < h; y++) {
    const row = Math.min(rows - 1, Math.floor((top + (y + 0.5) * height / h) * rows)) * cols;
    for (let x = 0; x < w; x++) {
      const code = data[row + Math.min(cols - 1, Math.floor((left + (x + 0.5) * width / w) * cols))];
      if (code) mask[y * w + x] = code === 1 ? 255 : 0;
    }
  }
}

// worker.js
ort.env.wasm.numThreads = self.crossOriginIsolated && iosSafe ? Math.min(2, navigator.hardwareConcurrency || 1) : 1;
ort.env.wasm.wasmPaths = new URL("./", self.location.href).href;
ort.env.logLevel = "error";
var manifest = asset("models.json").then((bytes) => JSON.parse(new TextDecoder().decode(bytes)));
var cache = /* @__PURE__ */ new Map();
var cancelled = /* @__PURE__ */ new Set();
var gpu;
async function load(key) {
  const files = (await manifest)[key];
  const pieces = [];
  let next = 0;
  async function download() {
    while (next < files.length) {
      const i = next++;
      pieces[i] = await asset(files[i]);
      postMessage({ device: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043C\u043E\u0434\u0435\u043B\u0438 \xB7 " + pieces.filter(Boolean).length + " \u0438\u0437 " + files.length });
    }
  }
  await Promise.all(Array.from({ length: iosSafe ? 1 : 3 }, download));
  return new Uint8Array(await new Response(new Blob(pieces).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
async function session(key, cpu = false) {
  if (cache.has(key)) {
    const s = cache.get(key);
    cache.delete(key);
    cache.set(key, s);
    return s;
  }
  while (cache.size >= (iosSafe ? 1 : 2)) {
    const first = cache.keys().next().value;
    await cache.get(first).model.release();
    cache.delete(first);
  }
  const adapter = iosSafe || cpu ? null : await (gpu ??= navigator.gpu?.requestAdapter({ powerPreference: "high-performance" }).catch(() => null));
  const webgpu = adapter && !adapter.info?.isFallbackAdapter && !cpu;
  const bytes = await load(key);
  await prepareRuntime(ort);
  let model, provider = "WASM";
  if (webgpu) try {
    model = await ort.InferenceSession.create(bytes, { executionProviders: ["webgpu"], graphOptimizationLevel: "all" });
    provider = "WebGPU";
  } catch (e) {
    console.warn("WebGPU initialization", String(e).slice(0, 200));
  }
  model ??= await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
  const item = { model, provider };
  cache.set(key, item);
  return item;
}
async function infer(key, feeds) {
  let item = await session(key);
  const run = () => item.model.run(typeof feeds === "function" ? feeds(item.model.inputNames) : feeds);
  let outputs;
  try {
    outputs = await run();
  } catch (e) {
    if (item.provider !== "WebGPU") throw e;
    console.warn("WebGPU inference", String(e).slice(0, 240));
    cache.delete(key);
    await item.model.release();
    item = await session(key, true);
    outputs = await run();
  }
  postMessage({ device: "\u041D\u0430 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0435 \xB7 " + item.provider });
  return Object.values(outputs)[0].data;
}
var cancelledCheck = (id) => {
  if (cancelled.has(id)) throw Error("\u041E\u0442\u043C\u0435\u043D\u0435\u043D\u043E");
};
function tensor(type, data, dims) {
  return new ort.Tensor(type, data, dims);
}
async function classify(data) {
  const n = 224 * 224, x = new Float32Array(3 * n);
  const mean = [0.48145466, 0.4578275, 0.40821073], sd = [0.26862954, 0.26130258, 0.27577711];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (data[4 * i + c] / 255 - mean[c]) / sd[c];
  const v = await infer("clip", (names) => ({ [names[0]]: tensor("float32", x, [1, 3, 224, 224]) }));
  const scores = (await manifest).vectors.map((row) => row.reduce((s, n2, i) => s + n2 * v[i], 0));
  return ["photo", "drawing", "anime"][Math.floor(scores.indexOf(Math.max(...scores)) / 3)];
}
function canvas(w, h, source) {
  if (typeof OffscreenCanvas === "undefined") throw Error("\u0414\u043B\u044F \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u0439 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 \u0431\u0440\u0430\u0443\u0437\u0435\u0440 \u0438\u043B\u0438 \u0441\u0438\u0441\u0442\u0435\u043C\u0443 \u0434\u043E \u0432\u0435\u0440\u0441\u0438\u0438 \u0441 OffscreenCanvas.");
  const c = new OffscreenCanvas(w, h);
  if (source) c.getContext("2d").drawImage(source, 0, 0, w, h);
  return c;
}
function scaled(c, w, h) {
  if (c.width === w && c.height === h) return c;
  const target = canvas(w, h), ctx = target.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c, 0, 0, w, h);
  return target;
}
async function upscale(src, tw, th, key, id, tick) {
  const { width: w, height: h } = src;
  const dest = canvas(tw, th), out = dest.getContext("2d");
  out.imageSmoothingQuality = "high";
  const step = iosSafe ? 64 : key === "detail" || key === "art" ? 128 : 192, pad = 10;
  const sizeX = Math.min(step + pad * 2, w), sizeY = Math.min(step + pad * 2, h), n = sizeX * sizeY;
  const tile = canvas(sizeX, sizeY), ctx = tile.getContext("2d", { willReadFrequently: true });
  const high = canvas(sizeX * 4, sizeY * 4), hc = high.getContext("2d");
  const rgba = hc.createImageData(high.width, high.height), target = rgba.data;
  const total = Math.ceil(w / step) * Math.ceil(h / step);
  let done = 0;
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    cancelledCheck(id);
    const a = Math.min(step, w - x), b = Math.min(step, h - y);
    const ox = pad + Math.max(0, Math.min(x - pad, w - sizeX)), oy = pad + Math.max(0, Math.min(y - pad, h - sizeY));
    ctx.clearRect(0, 0, sizeX, sizeY);
    ctx.drawImage(src, pad - ox, pad - oy);
    const pixels = ctx.getImageData(0, 0, sizeX, sizeY).data;
    const input = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) input[i + n * c] = pixels[i * 4 + c] / 255;
    const data = await infer(key, { data: tensor("float32", input, [1, 3, sizeY, sizeX]) });
    if (data.length !== 48 * n || !Number.isFinite(data[0])) throw Error("\u041C\u043E\u0434\u0435\u043B\u044C \u0432\u0435\u0440\u043D\u0443\u043B\u0430 \u043D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u043A\u0430\u0434\u0440.");
    for (let i = 0; i < n * 16; i++) {
      for (let c = 0; c < 3; c++) target[4 * i + c] = data[i + 16 * n * c] * 255;
      target[4 * i + 3] = 255;
    }
    hc.putImageData(rgba, 0, 0);
    const l = Math.round(x * tw / w), t = Math.round(y * th / h);
    out.drawImage(high, (pad + x - ox) * 4, (pad + y - oy) * 4, a * 4, b * 4, l, t, Math.round((x + a) * tw / w) - l, Math.round((y + b) * th / h) - t);
    tick(++done / total);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  out.globalCompositeOperation = "destination-in";
  out.drawImage(src, 0, 0, tw, th);
  out.globalCompositeOperation = "source-over";
  return dest;
}
async function repair(src, q, edits) {
  const W = src.width, H = src.height;
  const factor = Math.min(1, 1400 / Math.max(W, H));
  const w = Math.max(1, Math.round(W * factor)), h = Math.max(1, Math.round(H * factor)), n = w * h;
  const work = scaled(src, w, h), ctx = work.getContext("2d");
  const image = ctx.getImageData(0, 0, w, h), d = image.data;
  const x = Math.round(q.x * w), y = Math.round(q.y * h);
  const mask = q.x != null ? letterMask(d, w, h, { x, y, a: Math.min(w - x, Math.round(q.w * w)), b: Math.min(h - y, Math.round(q.h * h)) }, q.mark, +q.sensitivity) : new Uint8Array(n);
  applyEdits(mask, w, h, edits);
  if (!mask.includes(255)) return false;
  let values;
  if (q.preview && +q.overlay) {
    values = [255, 54, 118];
  } else {
    const rgb = new Uint8Array(n * 3), matte = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      matte[i] = 255 - mask[i];
      for (let c = 0; c < 3; c++) rgb[i + c * n] = d[4 * i + c];
    }
    values = await infer("repair", { image: tensor("uint8", rgb, [1, 3, h, w]), mask: tensor("uint8", matte, [1, 1, h, w]) });
  }
  const output = src.getContext("2d"), full = src === work ? image : output.getImageData(0, 0, W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = Math.floor((j + 0.5) * h / H) * w + Math.floor((i + 0.5) * w / W);
    if (!mask[p]) continue;
    for (let c = 0; c < 3; c++) {
      const k = 4 * (j * W + i) + c;
      full.data[k] = values.length === 3 ? 0.3 * full.data[k] + 0.7 * values[c] : values[p + n * c];
    }
  }
  output.putImageData(full, 0, 0);
  return true;
}
function shrink(src, w, h, q) {
  const power = q.strength / 100;
  if (!power) return scaled(src, w, h);
  const short = Math.min(w, h), scale = Math.min(1, Math.max(8, Math.min(short / (1 + power * 2), 720 * Math.pow(0.13, power))) / short);
  const a = Math.max(1, Math.round(w * scale)), b = Math.max(1, Math.round(h * scale));
  const small = canvas(a, b), ctx = small.getContext("2d");
  if (+q.fried) ctx.filter = "contrast(" + (1 + 1.4 * power) + ") saturate(" + (1 + 2.6 * power) + ") brightness(" + (1 + 0.1 * power) + ")";
  ctx.drawImage(src, 0, 0, a, b);
  if (+q.fried) {
    const pixels = ctx.getImageData(0, 0, a, b);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 36 * power;
      for (let c = 0; c < 3; c++) pixels.data[i + c] += noise;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  const dst = canvas(w, h), out = dst.getContext("2d");
  out.imageSmoothingEnabled = power <= 0.68;
  out.drawImage(small, 0, 0, w, h);
  return dst;
}
async function processMedia({ id, params: q, body }) {
  const gif = q.type === "gif", clean = +q.scale === 1, down = q.model === "shrink";
  const headers = { "X-Keko-Model": clean ? "delogo" : q.model };
  const len = Number(q.cols) * Number(q.rows);
  const edits = len ? { data: new Uint8Array(await body.slice(0, len).arrayBuffer()), cols: +q.cols, rows: +q.rows } : null;
  if (len) body = body.slice(len);
  let decoder, writer, count = 1, skipped = 0, blob;
  try {
    if (gif) {
      if (!self.ImageDecoder) throw Error("\u0414\u043B\u044F GIF \u043D\u0443\u0436\u0435\u043D \u0431\u0440\u0430\u0443\u0437\u0435\u0440 \u0441 ImageDecoder. \u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 keko \u0432 Edge \u0438\u043B\u0438 Chrome.");
      decoder = new ImageDecoder({ data: await body.arrayBuffer(), type: "image/gif" });
      await decoder.tracks.ready;
      count = decoder.tracks.selectedTrack.frameCount;
      writer = (0, import_gifenc.GIFEncoder)();
    }
    for (let i = 0; i < count; i++) {
      cancelledCheck(id);
      const frame = gif ? (await decoder.decode({ frameIndex: i })).image : await createImageBitmap(body);
      const W = frame.displayWidth || frame.width, H = frame.displayHeight || frame.height;
      const delay = (frame.duration || 1e5) / 1e3;
      const [w, h] = clean ? [W, H] : q.preview ? [Math.round(W * q.ratio), Math.round(H * q.ratio)] : down ? reduced(W, H, q.size, false) : dimensions(W, H, q.size, false);
      if (w * h > (gif ? 34e6 : 67e6) || Math.max(w, h) > 16384 || w < 1 || h < 1) {
        frame.close();
        throw Error("\u0423\u043C\u0435\u043D\u044C\u0448\u0438\u0442\u0435 \u0440\u0430\u0437\u043C\u0435\u0440 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u0430.");
      }
      const src = canvas(W, H, frame);
      frame.close();
      const tick = (f) => postMessage({ id, progress: { count: i + f, total: count } });
      let result = src;
      if (clean) {
        if (!await repair(src, q, edits)) skipped++;
      } else if (down) result = shrink(src, w, h, q);
      else if (q.model === "classic") result = scaled(src, w, h);
      else result = await upscale(src, w, h, q.model, id, tick);
      if (gif) {
        const rgba = result.getContext("2d").getImageData(0, 0, w, h).data;
        const format = "rgba4444";
        const palette = (0, import_gifenc.quantize)(rgba, down ? Math.round(256 - 232 * q.strength / 100) : 256, { format, oneBitAlpha: true });
        const transparentIndex = palette.findIndex((c) => c[3] === 0);
        const repeat = decoder.tracks.selectedTrack.repetitionCount;
        writer.writeFrame((0, import_gifenc.applyPalette)(rgba, palette, format), w, h, { palette, delay, repeat: repeat === Infinity ? 0 : repeat || -1, transparent: transparentIndex >= 0, transparentIndex: Math.max(0, transparentIndex), dispose: 2 });
      } else blob = await result.convertToBlob(down && +q.strength ? { type: "image/jpeg", quality: Math.max(0.03, 0.94 - 9e-3 * q.strength) } : { type: "image/png" });
      tick(1);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (gif) {
      writer.finish();
      blob = new Blob([writer.bytesView()], { type: "image/gif" });
    }
    if (skipped === count && !q.preview) throw Error("\u0417\u043D\u0430\u043A \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D. \u041F\u043E\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u043C\u0430\u0441\u043A\u0443 \u043A\u0438\u0441\u0442\u044C\u044E.");
    if (skipped) headers["X-Keko-Skipped"] = String(skipped);
    headers["X-Keko-Device"] = cache.get(clean ? "repair" : q.model)?.provider || "Canvas";
    return { body: blob, headers };
  } finally {
    decoder?.close();
  }
}
var tail = Promise.resolve();
var pending = /* @__PURE__ */ new Set();
onmessage = ({ data: m }) => {
  if (m.cancel) {
    if (pending.has(m.cancel)) cancelled.add(m.cancel);
    return;
  }
  const { id } = m;
  pending.add(id);
  tail = tail.then(async () => {
    try {
      cancelledCheck(id);
      const result = m.action === "/classify" ? { body: await classify(m.body) } : await processMedia(m);
      if (!cancelled.has(id)) postMessage({ id, ...result });
    } catch (e) {
      if (!cancelled.has(id)) {
        console.error(String(e).slice(0, 400));
        postMessage({ id, error: typeof e.message === "string" ? e.message.slice(0, 200) : "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435." });
      }
    } finally {
      pending.delete(id);
      cancelled.delete(id);
    }
  });
};
