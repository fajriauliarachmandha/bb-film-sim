/* Film Sim BB10 - LUT: baca/tulis .cube, buat LUT dari foto referensi (Oklab), dan simpan di browser. */
(function () {
  'use strict';
  var FS = window.FS;
  var MAX_SIZE = 129, KEEP_SIZE = 33;

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  /* ---------- .cube ---------- */
  FS.parseCube = function (text) {
    var lines = text.split(/\r\n|\r|\n/), size = 0, values = [], i, line, parts, n, data;
    for (i = 0; i < lines.length; i++) {
      line = lines[i].replace(/^\s+|\s+$/g, '');
      if (!line || line.charAt(0) === '#') continue;
      if (line.indexOf('LUT_1D_SIZE') === 0) throw new Error('File ini LUT 1D. Yang didukung hanya LUT 3D.');
      if (line.indexOf('LUT_3D_SIZE') === 0) size = Number(line.split(/\s+/)[1]);
      else if (/^[-+.\d]/.test(line)) {
        parts = line.split(/\s+/);
        if (parts.length === 3) values.push(Number(parts[0]), Number(parts[1]), Number(parts[2]));
      }
    }
    if (!size) throw new Error('Baris LUT_3D_SIZE tidak ditemukan. Pastikan ini file .cube asli, bukan zip atau halaman web yang diganti namanya.');
    if (size % 1 !== 0 || size < 2 || size > MAX_SIZE) throw new Error('Ukuran LUT ' + size + ' tidak didukung (2 sampai ' + MAX_SIZE + ').');
    n = size * size * size * 3;
    if (values.length !== n) throw new Error('Isi file tidak lengkap: seharusnya ' + (n / 3) + ' baris warna, terbaca ' + (values.length / 3) + '.');
    data = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      if (values[i] !== values[i]) throw new Error('Ada nilai warna yang bukan angka di dalam file.');
      data[i] = Math.round(clamp01(values[i]) * 255);
    }
    return FS.shrinkLut({ size: size, data: data });
  };

  // LUT besar dikecilkan ke 33 agar cepat diproses dan muat di penyimpanan browser
  FS.shrinkLut = function (lut) {
    var N = lut.size, M = KEEP_SIZE, out, r, g, b, k, fr, fg, fb, r0, g0, b0, r1, g1, b1, dr, dg, db, d = lut.data, idx, c, a, NN = N * N, s = (N - 1) / (M - 1);
    if (N <= KEEP_SIZE) return lut;
    out = new Uint8Array(M * M * M * 3); idx = 0;
    for (b = 0; b < M; b++) for (g = 0; g < M; g++) for (r = 0; r < M; r++) {
      fr = r * s; fg = g * s; fb = b * s;
      r0 = Math.floor(fr); g0 = Math.floor(fg); b0 = Math.floor(fb);
      r1 = Math.min(N - 1, r0 + 1); g1 = Math.min(N - 1, g0 + 1); b1 = Math.min(N - 1, b0 + 1);
      dr = fr - r0; dg = fg - g0; db = fb - b0;
      for (k = 0; k < 3; k++) {
        c = function (R, G, B) { return d[(B * NN + G * N + R) * 3 + k]; };
        a = (c(r0, g0, b0) * (1 - dr) + c(r1, g0, b0) * dr) * (1 - dg) + (c(r0, g1, b0) * (1 - dr) + c(r1, g1, b0) * dr) * dg;
        var a2 = (c(r0, g0, b1) * (1 - dr) + c(r1, g0, b1) * dr) * (1 - dg) + (c(r0, g1, b1) * (1 - dr) + c(r1, g1, b1) * dr) * dg;
        out[idx++] = Math.round(a * (1 - db) + a2 * db);
      }
    }
    return { size: M, data: out };
  };

  FS.toCube = function (lut) {
    var lines = ['LUT_3D_SIZE ' + lut.size], i, d = lut.data;
    for (i = 0; i < d.length; i += 3) lines.push((d[i] / 255).toFixed(6) + ' ' + (d[i + 1] / 255).toFixed(6) + ' ' + (d[i + 2] / 255).toFixed(6));
    return lines.join('\n') + '\n';
  };

  /* ---------- foto -> LUT (pindah warna di ruang Oklab) ---------- */
  function toLinear(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function toSrgb(v) { return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; }
  function cbrt(v) { return v < 0 ? -Math.pow(-v, 1 / 3) : Math.pow(v, 1 / 3); }

  function toOklab(r, g, b, o) {
    var l, m, s;
    r = toLinear(r); g = toLinear(g); b = toLinear(b);
    l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    o[0] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    o[1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    o[2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  }
  function fromOklab(L, a, b, o) {
    var l = L + 0.3963377774 * a + 0.2158037573 * b, m = L - 0.1055613458 * a - 0.0638541728 * b, s = L - 0.0894841775 * a - 1.291485548 * b;
    l = l * l * l; m = m * m * m; s = s * s * s;
    o[0] = toSrgb(clamp01(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s));
    o[1] = toSrgb(clamp01(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s));
    o[2] = toSrgb(clamp01(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s));
  }

  // ringkasan warna sebuah canvas (diperkecil ke sisi panjang 128)
  function analyze(cv) {
    var s = Math.min(1, 128 / Math.max(cv.width, cv.height)), c = FS.stepDown(cv, cv.width * s, cv.height * s);
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, lab = [0, 0, 0], Ls = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), i, ma = 0, mb = 0, va = 0, vb = 0, sorted, tones = [], t;
    for (i = 0; i < n; i++) {
      toOklab(d[i * 4] * 0.00392157, d[i * 4 + 1] * 0.00392157, d[i * 4 + 2] * 0.00392157, lab);
      Ls[i] = lab[0]; A[i] = lab[1]; B[i] = lab[2]; ma += lab[1]; mb += lab[2];
    }
    ma /= n; mb /= n;
    for (i = 0; i < n; i++) { va += (A[i] - ma) * (A[i] - ma); vb += (B[i] - mb) * (B[i] - mb); }
    sorted = Array.prototype.slice.call(Ls).sort(function (x, y) { return x - y; });
    for (t = 0; t < 11; t++) tones.push(sorted[Math.round((0.01 + 0.098 * t) * (n - 1))]);
    return { tones: tones, a: { mean: ma, std: Math.sqrt(va / n) }, b: { mean: mb, std: Math.sqrt(vb / n) } };
  }

  function toneCurve(from, to) {
    var points = [[0, FS.clamp(to[0] - from[0], -0.1, 0.15)]], i;
    for (i = 0; i < from.length; i++) {
      if (from[i] > points[points.length - 1][0] + 0.02 && from[i] < 0.98) points.push([from[i], FS.clamp(to[i] - from[i], -0.25, 0.25) * 0.8]);
    }
    points.push([1, FS.clamp(to[10] - from[10], -0.15, 0.05)]);
    return function (L) {
      var j = 1, p0, p1;
      while (j < points.length - 1 && L > points[j][0]) j++;
      p0 = points[j - 1]; p1 = points[j];
      return L + p0[1] + (p1[1] - p0[1]) * FS.clamp((L - p0[0]) / (p1[0] - p0[0]), 0, 1);
    };
  }

  var NEUTRAL = { tones: [0.15, 0.25, 0.33, 0.41, 0.49, 0.56, 0.63, 0.7, 0.78, 0.86, 0.96], a: { mean: 0, std: 0.04 }, b: { mean: 0.01, std: 0.05 } };

  // refCanvas = foto referensi, srcCanvas = foto sendiri (boleh null)
  FS.imageToLut = function (refCanvas, srcCanvas) {
    var SIZE = 33, ref = analyze(refCanvas), src = srcCanvas ? analyze(srcCanvas) : NEUTRAL, curve = toneCurve(src.tones, ref.tones);
    var data = new Uint8Array(SIZE * SIZE * SIZE * 3), i = 0, r, g, b, lab = [0, 0, 0], rgb = [0, 0, 0], sa, sb;
    function channel(v, from, to) { return (v - from.mean) * FS.clamp(to.std / (from.std + 1e-5), 0.6, 1.5) + to.mean; }
    for (b = 0; b < SIZE; b++) for (g = 0; g < SIZE; g++) for (r = 0; r < SIZE; r++) {
      toOklab(r / (SIZE - 1), g / (SIZE - 1), b / (SIZE - 1), lab);
      sa = channel(lab[1], src.a, ref.a); sb = channel(lab[2], src.b, ref.b);
      fromOklab(curve(lab[0]), sa, sb, rgb);
      data[i++] = Math.round(clamp01(rgb[0]) * 255); data[i++] = Math.round(clamp01(rgb[1]) * 255); data[i++] = Math.round(clamp01(rgb[2]) * 255);
    }
    return { size: SIZE, data: data };
  };

  /* ---------- LUT tersimpan (localStorage, 8-bit, base64) ---------- */
  var KEY = 'fs-luts';
  FS.lutStore = {
    load: function () {
      var raw = FS.store.get(KEY, []), out = [], i;
      for (i = 0; i < raw.length; i++) {
        try { out.push({ name: raw[i].name, size: raw[i].size, data: FS.b64ToBytes(raw[i].b64) }); } catch (e) { /* lewati yang rusak */ }
      }
      return out;
    },
    save: function (list) {
      var raw = [], i;
      for (i = 0; i < list.length; i++) raw.push({ name: list[i].name, size: list[i].size, b64: FS.bytesToB64(list[i].data) });
      return FS.store.set(KEY, raw);
    }
  };
  FS.lutLabel = function (lut) { return String(lut.name).replace(/\.cube$/i, '').replace(/[_]+/g, ' '); };
})();
