/* Film Sim BB10 - mesin warna. Menggantikan shader WebGL2 dengan hitungan piksel di JavaScript (Canvas 2D),
   karena browser BlackBerry 10 tidak punya WebGL2 dan tekstur 3D. Urutan efek sama dengan versi React. */
(function () {
  'use strict';
  var FS = window.FS;
  var K = 1 / 255;

  function fract(x) { return x - Math.floor(x); }
  function sm(e0, e1, x) { var t = (x - e0) / (e1 - e0); if (t < 0) t = 0; else if (t > 1) t = 1; return t * t * (3 - 2 * t); }
  function hash2(x, y) {
    var qx = fract(x * 0.1031), qy = fract(y * 0.1031), qz = qx;
    var d = qx * (qy + 33.33) + qy * (qz + 33.33) + qz * (qx + 33.33);
    qx += d; qy += d; qz += d;
    return fract((qx + qy) * qz);
  }
  function vnoise(px, py) {
    var ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy, a, b, c, d, t, u;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    a = hash2(ix, iy); b = hash2(ix + 1, iy); c = hash2(ix, iy + 1); d = hash2(ix + 1, iy + 1);
    t = a + (b - a) * fx; u = c + (d - c) * fx;
    return t + (u - t) * fy;
  }
  function clouds(px, py) {
    var sum = 0, amp = 0.5, i;
    for (i = 0; i < 5; i++) { sum += vnoise(px, py) * amp; px = px * 2.03 + 17; py = py * 2.03 + 9; amp *= 0.5; }
    return sum;
  }

  /* ---------- sampler bilinear untuk peta kecil ---------- */
  function Sampler(map, mw, mh, ch, W, H) {
    var x, fx, i;
    this.map = map; this.mw = mw; this.mh = mh; this.ch = ch; this.H = H;
    this.xi0 = new Int32Array(W); this.xi1 = new Int32Array(W); this.xf = new Float32Array(W);
    for (x = 0; x < W; x++) {
      fx = (x + 0.5) * mw / W - 0.5;
      if (fx < 0) fx = 0; if (fx > mw - 1) fx = mw - 1;
      i = Math.floor(fx);
      this.xi0[x] = i; this.xi1[x] = Math.min(i + 1, mw - 1); this.xf[x] = fx - i;
    }
    this.a = 0; this.b = 0; this.wy = 0;
  }
  Sampler.prototype.row = function (y) {
    var fy = (y + 0.5) * this.mh / this.H - 0.5, j;
    if (fy < 0) fy = 0; if (fy > this.mh - 1) fy = this.mh - 1;
    j = Math.floor(fy);
    this.a = j * this.mw; this.b = Math.min(j + 1, this.mh - 1) * this.mw; this.wy = fy - j;
  };
  Sampler.prototype.at = function (x, k) {
    var m = this.map, ch = this.ch, i0 = this.xi0[x], i1 = this.xi1[x], wx = this.xf[x];
    var p = (this.a + i0) * ch + k, q = (this.a + i1) * ch + k, r = (this.b + i0) * ch + k, s = (this.b + i1) * ch + k;
    var t = m[p] + (m[q] - m[p]) * wx, u = m[r] + (m[s] - m[r]) * wx;
    return t + (u - t) * this.wy;
  };

  /* ---------- peta bantu (di-cache di canvas sumber) ---------- */
  function smallOf(cv, longEdge) {
    var key = 's' + longEdge, s, tw, th, c, d, data, i, n;
    if (cv[key]) return cv[key];
    s = Math.min(1, longEdge / Math.max(cv.width, cv.height));
    tw = Math.max(1, Math.round(cv.width * s)); th = Math.max(1, Math.round(cv.height * s));
    c = FS.stepDown(cv, tw, th);
    d = c.getContext('2d').getImageData(0, 0, tw, th).data;
    n = tw * th; data = new Float32Array(n * 3);
    for (i = 0; i < n; i++) { data[i * 3] = d[i * 4] * K; data[i * 3 + 1] = d[i * 4 + 1] * K; data[i * 3 + 2] = d[i * 4 + 2] * K; }
    cv[key] = { w: tw, h: th, data: data };
    return cv[key];
  }

  function boxBlur(data, w, h, ch, r) {
    var tmp = new Float32Array(Math.max(w, h)), c, x, y, k, sum, inv = 1 / (2 * r + 1), idx, a, b;
    if (r < 1) return;
    for (c = 0; c < ch; c++) {
      for (y = 0; y < h; y++) { // horizontal
        idx = y * w * ch + c; sum = 0;
        for (k = -r; k <= r; k++) sum += data[idx + FS.clamp(k, 0, w - 1) * ch];
        for (x = 0; x < w; x++) {
          tmp[x] = sum * inv;
          a = FS.clamp(x + r + 1, 0, w - 1); b = FS.clamp(x - r, 0, w - 1);
          sum += data[idx + a * ch] - data[idx + b * ch];
        }
        for (x = 0; x < w; x++) data[idx + x * ch] = tmp[x];
      }
      for (x = 0; x < w; x++) { // vertical
        idx = x * ch + c; sum = 0;
        for (k = -r; k <= r; k++) sum += data[idx + FS.clamp(k, 0, h - 1) * w * ch];
        for (y = 0; y < h; y++) {
          tmp[y] = sum * inv;
          a = FS.clamp(y + r + 1, 0, h - 1); b = FS.clamp(y - r, 0, h - 1);
          sum += data[idx + a * w * ch] - data[idx + b * w * ch];
        }
        for (y = 0; y < h; y++) data[idx + y * w * ch] = tmp[y];
      }
    }
  }

  // bloom: area terang dari foto asli, lalu diburamkan (3 kanal)
  function bloomMap(cv) {
    var s, out, n, i, l, m, r;
    if (cv.__bloom) return cv.__bloom;
    s = smallOf(cv, 192); n = s.w * s.h; out = new Float32Array(n * 3);
    for (i = 0; i < n; i++) {
      l = 0.2126 * s.data[i * 3] + 0.7152 * s.data[i * 3 + 1] + 0.0722 * s.data[i * 3 + 2];
      m = sm(0.45, 1, l);
      out[i * 3] = s.data[i * 3] * m; out[i * 3 + 1] = s.data[i * 3 + 1] * m; out[i * 3 + 2] = s.data[i * 3 + 2] * m;
    }
    r = Math.max(1, Math.round(0.045 * Math.max(s.w, s.h) * 0.55));
    boxBlur(out, s.w, s.h, 3, r); boxBlur(out, s.w, s.h, 3, r);
    cv.__bloom = { w: s.w, h: s.h, data: out };
    return cv.__bloom;
  }
  // halation: hanya area sangat terang, lingkup lebih kecil (1 kanal)
  function halMap(cv) {
    var s, out, n, i, l, r;
    if (cv.__hal) return cv.__hal;
    s = smallOf(cv, 192); n = s.w * s.h; out = new Float32Array(n);
    for (i = 0; i < n; i++) {
      l = 0.2126 * s.data[i * 3] + 0.7152 * s.data[i * 3 + 1] + 0.0722 * s.data[i * 3 + 2];
      out[i] = sm(0.65, 1, l);
    }
    r = Math.max(1, Math.round(0.018 * Math.max(s.w, s.h) * 0.55));
    boxBlur(out, s.w, s.h, 1, r); boxBlur(out, s.w, s.h, 1, r);
    cv.__hal = { w: s.w, h: s.h, data: out };
    return cv.__hal;
  }
  // clarity: gambar diburamkan setara 500 px sisi panjang
  function clarMap(cv) {
    if (Math.max(cv.width, cv.height) <= 520) return null;
    var s = smallOf(cv, 500);
    return s;
  }
  function cloudMap(cv) {
    var aspect = cv.width / cv.height, mw = 160, mh = Math.max(16, Math.min(320, Math.round(mw / aspect))), key = 'c' + mw + 'x' + mh, out, i, j;
    if (cv[key]) return cv[key];
    out = new Float32Array(mw * mh);
    for (j = 0; j < mh; j++) for (i = 0; i < mw; i++) out[j * mw + i] = clouds((i + 0.5) / mw * aspect * 2.4, (j + 0.5) / mh * 2.4);
    cv[key] = { w: mw, h: mh, data: out };
    return cv[key];
  }

  /* ---------- LUT 3D (trilinear) ---------- */
  var lutOut = [0, 0, 0];
  function lutSample(lut, r, g, b) {
    var N = lut.size, M = N - 1, d = lut.data, fr = r * M, fg = g * M, fb = b * M;
    var r0 = fr | 0, g0 = fg | 0, b0 = fb | 0, r1, g1, b1, dr, dg, db, i, c000, c100, c010, c110, c001, c101, c011, c111, k, NN = N * N;
    if (r0 >= M) { r0 = M; r1 = M; } else r1 = r0 + 1;
    if (g0 >= M) { g0 = M; g1 = M; } else g1 = g0 + 1;
    if (b0 >= M) { b0 = M; b1 = M; } else b1 = b0 + 1;
    dr = fr - r0; dg = fg - g0; db = fb - b0;
    for (k = 0; k < 3; k++) {
      c000 = d[(b0 * NN + g0 * N + r0) * 3 + k]; c100 = d[(b0 * NN + g0 * N + r1) * 3 + k];
      c010 = d[(b0 * NN + g1 * N + r0) * 3 + k]; c110 = d[(b0 * NN + g1 * N + r1) * 3 + k];
      c001 = d[(b1 * NN + g0 * N + r0) * 3 + k]; c101 = d[(b1 * NN + g0 * N + r1) * 3 + k];
      c011 = d[(b1 * NN + g1 * N + r0) * 3 + k]; c111 = d[(b1 * NN + g1 * N + r1) * 3 + k];
      c000 += (c100 - c000) * dr; c010 += (c110 - c010) * dr; c001 += (c101 - c001) * dr; c011 += (c111 - c011) * dr;
      c000 += (c010 - c000) * dg; c001 += (c011 - c001) * dg;
      lutOut[k] = (c000 + (c001 - c000) * db) * K;
    }
  }

  /* ---------- HSL 8 warna ---------- */
  var CENTERS = [0, 30, 60, 120, 180, 240, 275, 320, 360];
  var hsvOut = [0, 0, 0], rgbOut = [0, 0, 0];
  function toHsv(r, g, b) {
    var mx = r > g ? (r > b ? r : b) : (g > b ? g : b), mn = r < g ? (r < b ? r : b) : (g < b ? g : b), d = mx - mn, h = 0;
    if (d > 1e-10) {
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h /= 6; if (h < 0) h += 1;
    }
    hsvOut[0] = h; hsvOut[1] = mx > 1e-10 ? d / mx : 0; hsvOut[2] = mx;
  }
  function toRgb(h, s, v) {
    var k, p, q;
    for (k = 0; k < 3; k++) {
      p = Math.abs(fract(h + (k === 0 ? 1 : (k === 1 ? 2 / 3 : 1 / 3))) * 6 - 3) - 1;
      p = p < 0 ? 0 : (p > 1 ? 1 : p);
      q = v * (1 + (p - 1) * s);
      rgbOut[k] = q;
    }
  }
  function applyHsl(hsl, r, g, b) {
    var h, i, t, ax = 0, ay = 0, az = 0, a, c, att, nxt;
    toHsv(r, g, b);
    h = hsvOut[0] * 360;
    for (i = 0; i < 8; i++) {
      if (h >= CENTERS[i] && h < CENTERS[i + 1]) {
        t = (h - CENTERS[i]) / (CENTERS[i + 1] - CENTERS[i]); a = hsl[i]; c = hsl[(i + 1) % 8];
        ax = a[0] + (c[0] - a[0]) * t; ay = a[1] + (c[1] - a[1]) * t; az = a[2] + (c[2] - a[2]) * t;
      }
    }
    att = Math.min(1, hsvOut[1] * 4); ax *= att; ay *= att; az *= att;
    nxt = fract(hsvOut[0] + ax / 12);
    toRgb(nxt, FS.clamp(hsvOut[1] * (1 + ay), 0, 1), hsvOut[2]);
    rgbOut[0] = FS.clamp(rgbOut[0] + az * 0.25, 0, 1); rgbOut[1] = FS.clamp(rgbOut[1] + az * 0.25, 0, 1); rgbOut[2] = FS.clamp(rgbOut[2] + az * 0.25, 0, 1);
  }

  /* ---------- persiapan satu pekerjaan ---------- */
  function prepare(s0, lut, cv) {
    var s = FS.withPush(s0), w = cv.width, h = cv.height, P = {}, i, any = false;
    P.w = w; P.h = h; P.aspect = w / h;
    P.ex = Math.pow(2, s.exposure);
    P.tr = 1 + s.temp * 0.2; P.tg = 1 - s.tint * 0.15; P.tb = 1 - s.temp * 0.2;
    P.ct = s.contrast; P.sat = s.saturation; P.mono = s.mono; P.mix = s.mix;
    P.sh = s.shadow; P.hi = s.highlight; P.fade = s.fade;
    P.useTint = (s.shadow[0] || s.shadow[1] || s.shadow[2] || s.highlight[0] || s.highlight[1] || s.highlight[2]) ? true : false;
    P.lut = lut && lut.size ? lut : null;
    P.intensity = s.intensity === undefined ? 1 : s.intensity;
    for (i = 0; i < 8; i++) if (s.hsl[i][0] || s.hsl[i][1] || s.hsl[i][2]) any = true;
    P.hsl = any ? s.hsl : null;
    P.curve = null;
    for (i = 0; i < 5; i++) if (Math.abs(s.curve[i] - i / 4) > 0.0001) P.curve = FS.curveTable(s.curve);
    P.cloudy = s.cloudy; P.bloom = s.bloom; P.halation = s.halation;
    P.leak = s.leak; P.lx = s.leakX; P.ly = s.leakY; P.lsize = s.leakSize; P.lc = s.leakColor;
    P.sharpen = s.sharpen; P.clarity = s.clarity; P.grain = s.grain; P.vignette = s.vignette;
    P.gk = 1800 / Math.max(w, h);
    P.cS = P.cloudy > 0 ? (function () { var m = cloudMap(cv); return new Sampler(m.data, m.w, m.h, 1, w, h); })() : null;
    P.bS = P.bloom > 0 ? (function () { var m = bloomMap(cv); return new Sampler(m.data, m.w, m.h, 3, w, h); })() : null;
    P.hS = P.halation > 0 ? (function () { var m = halMap(cv); return new Sampler(m.data, m.w, m.h, 1, w, h); })() : null;
    P.kS = P.clarity !== 0 ? (function () { var m = clarMap(cv); return m ? new Sampler(m.data, m.w, m.h, 3, w, h) : null; })() : null;
    return P;
  }

  /* ---------- hitung baris y0..y1 ---------- */
  function processRows(P, src, dst, y0, y1) {
    var w = P.w, h = P.h, x, y, i, r, g, b, or, og, ob, luma, m, sw, hw, v, u, curve, e, t, k, l, n, veil, glow, hs, cw, dx, dy, len, light, lr, lg, lb, bl, nz, mid, d, f, tab = P.curve, lut = P.lut;
    var ex = P.ex, tr = P.tr, tg = P.tg, tb = P.tb, ct = P.ct, sat = P.sat, mono = P.mono, mix = P.mix, sh = P.sh, hi = P.hi, fade = P.fade;
    var intensity = P.intensity, cl = P.cloudy, bloom = P.bloom, hal = P.halation, leak = P.leak, sharpen = P.sharpen, clarity = P.clarity;
    var aspectK = 1 / Math.max(P.aspect, 0.4), lc = P.lc, gk = P.gk, grain = P.grain, vig = P.vignette, mx0 = mix[0], mx1 = mix[1], mx2 = mix[2];
    var hasLeak = leak > 0, i2, tt, ii;

    for (y = y0; y < y1; y++) {
      v = (y + 0.5) / h;
      if (P.cS) P.cS.row(y); if (P.bS) P.bS.row(y); if (P.hS) P.hS.row(y); if (P.kS) P.kS.row(y);
      for (x = 0; x < w; x++) {
        i = (y * w + x) * 4; u = (x + 0.5) / w;
        or = src[i] * K; og = src[i + 1] * K; ob = src[i + 2] * K;

        r = or * ex * tr; g = og * ex * tg; b = ob * ex * tb;
        r = r < 0 ? 0 : (r > 1 ? 1 : r); g = g < 0 ? 0 : (g > 1 ? 1 : g); b = b < 0 ? 0 : (b > 1 ? 1 : b);

        if (ct > 0) { r += (r * r * (3 - 2 * r) - r) * ct; g += (g * g * (3 - 2 * g) - g) * ct; b += (b * b * (3 - 2 * b) - b) * ct; }
        else if (ct < 0) { f = -ct * 0.5; r += (0.5 - r) * f; g += (0.5 - g) * f; b += (0.5 - b) * f; }

        luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (sat !== 1) { r = luma + (r - luma) * sat; g = luma + (g - luma) * sat; b = luma + (b - luma) * sat; }
        if (mono > 0) { m = r * mx0 + g * mx1 + b * mx2; r += (m - r) * mono; g += (m - g) * mono; b += (m - b) * mono; }
        if (P.useTint) {
          sw = 1 - sm(0, 0.6, luma); hw = sm(0.4, 1, luma);
          r += sh[0] * sw + hi[0] * hw; g += sh[1] * sw + hi[1] * hw; b += sh[2] * sw + hi[2] * hw;
        }
        if (fade > 0) { r = fade + r * (1 - fade); g = fade + g * (1 - fade); b = fade + b * (1 - fade); }
        r = r < 0 ? 0 : (r > 1 ? 1 : r); g = g < 0 ? 0 : (g > 1 ? 1 : g); b = b < 0 ? 0 : (b > 1 ? 1 : b);

        if (lut) { lutSample(lut, r, g, b); r = lutOut[0]; g = lutOut[1]; b = lutOut[2]; }
        if (intensity !== 1) { r = or + (r - or) * intensity; g = og + (g - og) * intensity; b = ob + (b - ob) * intensity; }

        if (P.hsl) {
          applyHsl(P.hsl, r < 0 ? 0 : (r > 1 ? 1 : r), g < 0 ? 0 : (g > 1 ? 1 : g), b < 0 ? 0 : (b > 1 ? 1 : b));
          r = rgbOut[0]; g = rgbOut[1]; b = rgbOut[2];
        }
        if (tab) {
          r = r < 0 ? 0 : (r > 1 ? 1 : r); g = g < 0 ? 0 : (g > 1 ? 1 : g); b = b < 0 ? 0 : (b > 1 ? 1 : b);
          t = r * 255; ii = t | 0; if (ii > 254) ii = 254; r = tab[ii] + (tab[ii + 1] - tab[ii]) * (t - ii);
          t = g * 255; ii = t | 0; if (ii > 254) ii = 254; g = tab[ii] + (tab[ii + 1] - tab[ii]) * (t - ii);
          t = b * 255; ii = t | 0; if (ii > 254) ii = 254; b = tab[ii] + (tab[ii + 1] - tab[ii]) * (t - ii);
        }

        if (cl > 0) { // cloudy
          l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r += (l - r) * 0.4 * cl; g += (l - g) * 0.4 * cl; b += (l - b) * 0.4 * cl;
          r *= 1 + (0.92 - 1) * cl; g *= 1 + (0.97 - 1) * cl; b *= 1 + (1.05 - 1) * cl;
          f = 1 - 0.18 * cl; r = 0.5 + (r - 0.5) * f; g = 0.5 + (g - 0.5) * f; b = 0.5 + (b - 0.5) * f;
          n = P.cS.at(x, 0);
          veil = sm(0.38, 0.8, n) * (0.45 + 0.55 * (1 - v));
          veil = veil * 0.55 * cl; if (veil > 1) veil = 1;
          r += (0.84 + 0.05 * (r - 0.5) - r) * veil; g += (0.87 + 0.05 * (g - 0.5) - g) * veil; b += (0.92 + 0.05 * (b - 0.5) - b) * veil;
        }

        if (bloom > 0) {
          lr = P.bS.at(x, 0) * bloom * 1.3; lg = P.bS.at(x, 1) * bloom * 1.3; lb = P.bS.at(x, 2) * bloom * 1.3;
          lr = lr > 1 ? 1 : lr; lg = lg > 1 ? 1 : lg; lb = lb > 1 ? 1 : lb;
          r = 1 - (1 - r) * (1 - lr); g = 1 - (1 - g) * (1 - lg); b = 1 - (1 - b) * (1 - lb);
        }
        if (hal > 0) {
          hs = P.hS.at(x, 0) * hal; hs = hs > 1 ? 1 : hs;
          r = 1 - (1 - r) * (1 - hs); g = 1 - (1 - g) * (1 - hs * 0.32); b = 1 - (1 - b) * (1 - hs * 0.08);
        }
        if (hasLeak) {
          dx = (u - P.lx) * 1.4; dy = (v - P.ly) * aspectK;
          len = Math.sqrt(dx * dx + dy * dy);
          cw = 1 - sm(0, P.lsize, len);
          dx = u - (1 - P.lx); dy = v - (1 - P.ly);
          hs = 0.55 * (1 - sm(0, P.lsize * 0.7, Math.sqrt(dx * dx + dy * dy)));
          lr = (lc[0] * cw + lc[1] * hs) * leak; lg = (lc[1] * cw + lc[2] * hs) * leak; lb = (lc[2] * cw + lc[0] * hs) * leak;
          lr = lr < 0 ? 0 : (lr > 1 ? 1 : lr); lg = lg < 0 ? 0 : (lg > 1 ? 1 : lg); lb = lb < 0 ? 0 : (lb > 1 ? 1 : lb);
          r = 1 - (1 - r) * (1 - lr); g = 1 - (1 - g) * (1 - lg); b = 1 - (1 - b) * (1 - lb);
        }

        if (sharpen > 0) {
          i2 = x < w - 1 ? i + 4 : i; tt = x > 0 ? i - 4 : i;
          k = y < h - 1 ? i + w * 4 : i; l = y > 0 ? i - w * 4 : i;
          r += (or - (src[i2] + src[tt] + src[k] + src[l]) * K * 0.25) * sharpen * 1.6;
          g += (og - (src[i2 + 1] + src[tt + 1] + src[k + 1] + src[l + 1]) * K * 0.25) * sharpen * 1.6;
          b += (ob - (src[i2 + 2] + src[tt + 2] + src[k + 2] + src[l + 2]) * K * 0.25) * sharpen * 1.6;
        }
        if (P.kS) {
          l = 0.2126 * or + 0.7152 * og + 0.0722 * ob;
          mid = clarity * 1.2 * (1 - Math.abs(l * 2 - 1));
          r += (or - P.kS.at(x, 0)) * mid; g += (og - P.kS.at(x, 1)) * mid; b += (ob - P.kS.at(x, 2)) * mid;
        }

        if (grain > 0) {
          nz = hash2(Math.floor((x + 0.5) * gk), Math.floor((y + 0.5) * gk)) - 0.5;
          mid = 1 - Math.abs((r + g + b) * 0.3333 - 0.5);
          f = nz * grain * 0.18 * mid; r += f; g += f; b += f;
        }
        if (vig > 0) {
          dx = u - 0.5; dy = v - 0.5;
          f = 1 - vig * sm(0.3, 0.75, Math.sqrt(dx * dx + dy * dy));
          r *= f; g *= f; b *= f;
        }

        t = r * 255 + 0.5; dst[i] = t < 0 ? 0 : (t > 255 ? 255 : t);
        t = g * 255 + 0.5; dst[i + 1] = t < 0 ? 0 : (t > 255 ? 255 : t);
        t = b * 255 + 0.5; dst[i + 2] = t < 0 ? 0 : (t > 255 ? 255 : t);
        dst[i + 3] = 255;
      }
    }
  }

  /* ---------- API: render(canvas sumber, setelan, lut, opsi) -> ImageData hasil ---------- */
  // opts: { sync: bool, onProgress(f), onDone(imageData) }. Mengembalikan objek dengan cancel().
  FS.engine = {
    render: function (cv, settings, lut, opts) {
      var ctx = cv.getContext('2d'), w = cv.width, h = cv.height, job = { cancelled: false }, input, out, P, y = 0, rows;
      if (!cv.__img) cv.__img = ctx.getImageData(0, 0, w, h);
      input = cv.__img.data;
      out = cv.__out || (cv.__out = ctx.createImageData(w, h));
      P = prepare(settings, lut, cv);
      rows = opts.sync ? h : Math.max(8, Math.floor(60000 / w));
      job.cancel = function () { job.cancelled = true; };
      function tick() {
        var y1;
        if (job.cancelled) return;
        y1 = Math.min(h, y + rows);
        processRows(P, input, out.data, y, y1);
        y = y1;
        if (opts.onProgress) opts.onProgress(y / h);
        if (y < h) setTimeout(tick, 0);
        else if (opts.onDone) opts.onDone(out);
      }
      if (opts.sync) tick(); else setTimeout(tick, 0);
      return job;
    }
  };
})();
