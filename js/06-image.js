/* Film Sim BB10 - decode foto (+orientasi EXIF), crop/putar, bingkai, mosaik, histogram, ekspor, zip. */
(function () {
  'use strict';
  var FS = window.FS;
  var BASE_MAX = 2800;      // sisi panjang terbesar yang disimpan untuk diedit
  var MAX_AREA = 12000000;  // batas piksel canvas hasil akhir (aman untuk browser lama)

  /* ---------- deteksi apakah browser memutar foto sesuai EXIF dengan sendirinya ---------- */
  FS.autoOrient = null;
  FS.detectOrient = function (done) {
    var img = new Image();
    img.onload = function () { FS.autoOrient = img.width === 1; if (done) done(); };
    img.onerror = function () { FS.autoOrient = false; if (done) done(); };
    // JPEG 2x1 piksel ber-EXIF Orientation=6; kalau lebarnya jadi 1, browser sudah memutarnya
    img.src = 'data:image/jpeg;base64,' + window.ORIENT_TEST;
  };

  /* ---------- decode ---------- */
  function drawOriented(img, orientation) {
    var W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, rotate = !FS.autoOrient && orientation > 1;
    var swap = rotate && orientation >= 5, outW = swap ? H : W, outH = swap ? W : H;
    var s = Math.min(1, BASE_MAX / Math.max(outW, outH)), cv = FS.canvas(outW * s, outH * s), ctx = cv.getContext('2d');
    ctx.scale(cv.width / outW, cv.height / outH);
    if (rotate) {
      switch (orientation) {
        case 2: ctx.transform(-1, 0, 0, 1, W, 0); break;
        case 3: ctx.transform(-1, 0, 0, -1, W, H); break;
        case 4: ctx.transform(1, 0, 0, -1, 0, H); break;
        case 5: ctx.transform(0, 1, 1, 0, 0, 0); break;
        case 6: ctx.transform(0, 1, -1, 0, H, 0); break;
        case 7: ctx.transform(0, -1, -1, 0, H, W); break;
        case 8: ctx.transform(0, -1, 1, 0, 0, W); break;
      }
    }
    ctx.drawImage(img, 0, 0);
    return cv;
  }

  function pyramid(base) {
    var list = [base], cur = base, next;
    while (Math.min(cur.width, cur.height) / 2 >= 160) {
      next = FS.stepDown(cur, Math.floor(cur.width / 2), Math.floor(cur.height / 2));
      list.push(next); cur = next;
    }
    return list;
  }

  // membaca file kecil (EXIF) saja
  FS.readHead = function (file, cb) {
    var reader = new FileReader();
    reader.onload = function () { cb(reader.result); };
    reader.onerror = function () { cb(new ArrayBuffer(0)); };
    reader.readAsArrayBuffer(FS.sliceFile(file, 0, 262144));
  };

  // cb(error, { pyr, tiny })
  FS.decode = function (file, exif, cb) {
    var url = FS.objectUrl(file), img = new Image(), reader;
    function build() {
      var base, tiny, s;
      try {
        base = drawOriented(img, exif.orientation);
        s = 96 / Math.max(base.width, base.height);
        tiny = FS.stepDown(base, Math.max(1, Math.round(base.width * s)), Math.max(1, Math.round(base.height * s)));
        cb(null, { pyr: pyramid(base), tiny: tiny });
      } catch (err) { cb(err); }
      if (url) FS.revokeUrl(url);
    }
    img.onload = build;
    img.onerror = function () { if (url) FS.revokeUrl(url); cb(new Error('Foto tidak bisa dibuka. Mungkin formatnya tidak didukung atau memorinya tidak cukup.')); };
    if (url) img.src = url;
    else {
      reader = new FileReader();
      reader.onload = function () { img.src = reader.result; };
      reader.readAsDataURL(file);
    }
  };

  /* ---------- crop, putar, luruskan ---------- */
  function cropBox(width, height, g) {
    var ratio = FS.ratioValue(g.ratio) || width / height, rad = g.angle * Math.PI / 180, cos = Math.cos(rad), sin = Math.abs(Math.sin(rad));
    var cropH = Math.min(width / (ratio * cos + sin), height / (ratio * sin + cos)) / g.zoom, cropW = cropH * ratio;
    var freeX = Math.max(0, width - (cropW * cos + cropH * sin)) / 2, freeY = Math.max(0, height - (cropW * sin + cropH * cos)) / 2;
    return { cropW: cropW, cropH: cropH, cx: width / 2 + g.x * freeX, cy: height / 2 + g.y * freeY, rad: rad, width: width, height: height };
  }

  // pyr = daftar canvas dari besar ke kecil; hasil = canvas hasil crop dengan sisi panjang <= maxSide
  FS.geoApply = function (pyr, g, maxSide) {
    var base = pyr[0], sideways = g.turns % 2 !== 0, c = cropBox(sideways ? base.height : base.width, sideways ? base.width : base.height, g);
    var target = Math.min(1, maxSide / Math.max(c.cropW, c.cropH)), lvl = 0, img, scale, cv, ctx;
    while (lvl + 1 < pyr.length && target * Math.pow(2, lvl + 1) <= 1) lvl++;
    img = pyr[lvl];
    c = cropBox(sideways ? img.height : img.width, sideways ? img.width : img.height, g);
    scale = Math.min(1, maxSide / Math.max(c.cropW, c.cropH));
    cv = FS.canvas(c.cropW * scale, c.cropH * scale);
    ctx = cv.getContext('2d');
    ctx.translate(cv.width / 2, cv.height / 2);
    ctx.scale(scale, scale);
    ctx.rotate(c.rad);
    ctx.translate(c.width / 2 - c.cx, c.height / 2 - c.cy);
    ctx.rotate(g.turns * Math.PI / 2);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    return cv;
  };

  /* ---------- mosaik (samarkan area) ---------- */
  var CELLS = 8;
  FS.regionBox = function (region, width, height) {
    var size = region.size * Math.min(width, height), w = region.shape === 'box' ? size : size * 0.82;
    return { cx: region.x * width, cy: region.y * height, w: w, h: size };
  };
  function noSmoothing(ctx, on) {
    ctx.imageSmoothingEnabled = on; ctx.webkitImageSmoothingEnabled = on; ctx.mozImageSmoothingEnabled = on;
  }
  FS.applyMosaic = function (source, regions) {
    var i, box, x0, y0, x1, y1, cell, small, tmp, ctx;
    if (!regions || !regions.length) return source;
    ctx = source.getContext('2d');
    for (i = 0; i < regions.length; i++) {
      box = FS.regionBox(regions[i], source.width, source.height);
      x0 = Math.max(0, Math.floor(box.cx - box.w / 2)); y0 = Math.max(0, Math.floor(box.cy - box.h / 2));
      x1 = Math.min(source.width, Math.ceil(box.cx + box.w / 2)); y1 = Math.min(source.height, Math.ceil(box.cy + box.h / 2));
      if (x1 - x0 < 2 || y1 - y0 < 2) continue;
      cell = Math.max(2, Math.max(box.w, box.h) / CELLS);
      tmp = FS.canvas(x1 - x0, y1 - y0);
      tmp.getContext('2d').drawImage(source, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
      small = FS.stepDown(tmp, Math.max(1, Math.round((x1 - x0) / cell)), Math.max(1, Math.round((y1 - y0) / cell)));
      ctx.save();
      ctx.beginPath();
      if (regions[i].shape === 'box') ctx.rect(box.cx - box.w / 2, box.cy - box.h / 2, box.w, box.h);
      else FS.ellipse(ctx, box.cx, box.cy, box.w / 2, box.h / 2);
      ctx.clip();
      noSmoothing(ctx, false);
      ctx.drawImage(small, 0, 0, small.width, small.height, x0, y0, x1 - x0, y1 - y0);
      ctx.restore();
    }
    return source;
  };

  /* ---------- bingkai dan cap tanggal ---------- */
  var FONT = '"Slate Pro", -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  function font(weight, size) { return weight + ' ' + size + 'px ' + FONT; }

  FS.frameLayout = function (iw, ih, frame) {
    var short = Math.min(iw, ih), side = (frame === 'none' || frame === 'info') ? 0 : short * 0.045;
    var bottom = frame === 'polaroid' ? short * 0.2 : (frame === 'info' ? short * 0.13 : side);
    return { short: short, side: side, bottom: bottom, width: iw + side * 2, height: ih + side + bottom };
  };

  function drawInfo(ctx, top, width, height, info, logo) {
    var pad = height * 0.32, title = info.model, parts = [info.focal, info.aperture, info.shutter, info.iso], specs, i, out = [];
    for (i = 0; i < parts.length; i++) if (parts[i]) out.push(parts[i]);
    specs = out.join('  ');
    var logoH = logo ? height * 0.52 : 0, logoW = logo ? Math.min(height * 2.6, (logo.width / logo.height) * logoH) : 0;
    var gap = height * 0.22, titleSize = height * 0.27, specSize = height * 0.23, titleW, specW, divider, needed, fit, middle, right, w, h;
    ctx.font = font(700, titleSize); titleW = ctx.measureText(title).width;
    ctx.font = font(500, specSize); specW = ctx.measureText(specs).width;
    divider = logo && specs ? gap * 2 : 0;
    needed = titleW + specW + logoW + divider + gap * 2;
    fit = Math.min(1, (width - pad * 2) / needed);
    middle = top + height / 2;
    ctx.textBaseline = 'middle'; ctx.fillStyle = '#111'; ctx.textAlign = 'left';
    ctx.font = font(700, titleSize * fit); ctx.fillText(title, pad, middle);
    ctx.textAlign = 'right'; ctx.font = font(500, specSize * fit); ctx.fillText(specs, width - pad, middle);
    if (logo) {
      right = width - pad - specW * fit;
      if (specs) {
        right -= gap * fit;
        ctx.fillStyle = '#c7c7cc';
        ctx.fillRect(right, middle - height * 0.22, Math.max(1, height * 0.015), height * 0.44);
        right -= gap * fit;
      }
      w = logoW * fit; h = (logo.height / logo.width) * w;
      ctx.drawImage(logo, right - w, middle - h / 2, w, h);
    }
  }

  // target = canvas tujuan; image = canvas hasil olahan
  FS.compose = function (target, image, st, dateText, info, logo) {
    var L = FS.frameLayout(image.width, image.height, st.frame), scale = Math.min(1, Math.sqrt(MAX_AREA / (L.width * L.height))), ctx, size, bg;
    target.width = Math.round(L.width * scale); target.height = Math.round(L.height * scale);
    ctx = target.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.scale(scale, scale);
    if (st.frame !== 'none') {
      bg = { black: '#0d0d0d', info: '#ffffff' }[st.frame] || '#f7f4ee';
      ctx.fillStyle = bg; ctx.fillRect(0, 0, L.width, L.height);
    }
    ctx.drawImage(image, L.side, L.side);
    if (st.frame === 'info' && info) drawInfo(ctx, image.height, L.width, L.bottom, info, logo);
    if (st.stamp && dateText) {
      size = L.short * 0.045;
      ctx.font = '700 ' + size + 'px "Courier New", monospace';
      ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ff9b2f'; ctx.shadowColor = 'rgba(255,80,0,0.8)'; ctx.shadowBlur = size * 0.3 * scale;
      ctx.fillText(dateText, L.side + image.width - size, L.side + image.height - size);
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
    }
    return target;
  };

  FS.stampText = function (exifDate, file) {
    var m = /(\d{4}):(\d{2}):(\d{2})/.exec(exifDate || ''), d, y, mo, da;
    if (m) { y = m[1]; mo = m[2]; da = m[3]; }
    else { d = new Date(file && file.lastModified ? file.lastModified : new Date().getTime()); y = String(d.getFullYear()); mo = FS.pad2(d.getMonth() + 1); da = FS.pad2(d.getDate()); }
    return "'" + y.slice(-2) + ' ' + mo + ' ' + da;
  };
  FS.mergeInfo = function (exif, manual) {
    var out = {}, k, keys = ['model', 'focal', 'aperture', 'shutter', 'iso'], i;
    for (i = 0; i < keys.length; i++) {
      k = keys[i];
      out[k] = String((manual && manual[k]) || '').replace(/^\s+|\s+$/g, '') || (exif && exif[k]) || '';
    }
    return out;
  };

  /* ---------- logo ---------- */
  FS.logoImages = {};
  FS.loadLogos = function () {
    var i;
    function one(item) {
      var img = new Image();
      img.onload = function () { FS.logoImages[item.id] = img; if (FS.onLogosChange) FS.onLogosChange(); };
      img.src = item.url;
    }
    for (i = 0; i < FS.LOGOS.length; i++) one(FS.LOGOS[i]);
  };
  FS.pickLogo = function (choice, model) {
    if (choice === 'none') return null;
    return FS.logoImages.blackberry || null;
  };

  /* ---------- histogram ---------- */
  var BINS = 64, scratch = null;
  FS.histogram = function (source) {
    var w = 160, h = Math.max(1, Math.round(160 * source.height / source.width)), ctx, d, r = new Uint32Array(BINS), g = new Uint32Array(BINS), b = new Uint32Array(BINS), l = new Uint32Array(BINS), i;
    if (!scratch) scratch = FS.canvas(w, h);
    scratch.width = w; scratch.height = h;
    ctx = scratch.getContext('2d');
    ctx.drawImage(source, 0, 0, w, h);
    d = ctx.getImageData(0, 0, w, h).data;
    for (i = 0; i < d.length; i += 4) {
      r[d[i] >> 2]++; g[d[i + 1] >> 2]++; b[d[i + 2] >> 2]++;
      l[(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) >> 2]++;
    }
    return { r: r, g: g, b: b, l: l };
  };
  FS.drawHistogram = function (cv, hist) {
    var ctx = cv.getContext('2d'), w = cv.width, h = cv.height, max = 1, i, keys = ['r', 'g', 'b'], cols = ['rgba(255,69,58,0.55)', 'rgba(48,209,88,0.55)', 'rgba(10,132,255,0.55)'], k, x, v;
    ctx.clearRect(0, 0, w, h);
    for (i = 0; i < BINS; i++) max = Math.max(max, hist.r[i], hist.g[i], hist.b[i], hist.l[i]);
    max = Math.sqrt(max);
    for (k = 0; k < 3; k++) {
      ctx.fillStyle = cols[k];
      for (i = 0; i < BINS; i++) { v = Math.sqrt(hist[keys[k]][i]) / max * h; x = i * w / BINS; ctx.fillRect(x, h - v, w / BINS + 0.5, v); }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (i = 0; i < BINS; i++) { v = Math.sqrt(hist.l[i]) / max * h; ctx.fillRect(i * w / BINS, h - v, w / BINS + 0.5, 1.5); }
  };

  /* ---------- ekspor ---------- */
  FS.EXPORT_DEFAULTS = { type: 'image/jpeg', maxSide: 2048, quality: 0.92, exif: true, removeLocation: true };
  FS.supportsWebp = (function () {
    try { return FS.canvas(1, 1).toDataURL('image/webp').indexOf('data:image/webp') === 0; } catch (e) { return false; }
  })();
  var EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  // canvas -> { bytes, mime, ext }
  FS.encode = function (canvas, opt, head) {
    var scale = opt.maxSide ? Math.min(1, opt.maxSide / Math.max(canvas.width, canvas.height)) : 1, src = canvas, url, mime, bytes;
    if (scale < 1) src = FS.stepDown(canvas, canvas.width * scale, canvas.height * scale);
    url = src.toDataURL(opt.type, opt.quality);
    mime = /^data:([^;,]+)/.exec(url)[1];
    bytes = FS.dataUrlToBytes(url);
    if (mime === 'image/jpeg' && head && head.byteLength && opt.exif) bytes = FS.exifCopy(head, bytes, opt.removeLocation);
    return { bytes: bytes, mime: mime, ext: EXT[mime] || 'jpg' };
  };

  /* ---------- zip tanpa kompresi ---------- */
  var crcTable = null;
  function crc32(u8) {
    var c, n, k, crc = 0xffffffff;
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); crcTable[n] = c >>> 0; }
    }
    for (n = 0; n < u8.length; n++) crc = crcTable[(crc ^ u8[n]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }
  FS.zip = function (files) {
    var parts = [], central = [], offset = 0, i, f, name, nb, crc, hdr, v, ch, total = 0, out, pos = 0, end;
    for (i = 0; i < files.length; i++) {
      f = files[i]; nb = FS.textToBytes(f.name); crc = crc32(f.bytes);
      hdr = new Uint8Array(30 + nb.length); v = new DataView(hdr.buffer);
      v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
      v.setUint16(10, 0, true); v.setUint16(12, 0x21, true); v.setUint32(14, crc, true);
      v.setUint32(18, f.bytes.length, true); v.setUint32(22, f.bytes.length, true); v.setUint16(26, nb.length, true); v.setUint16(28, 0, true);
      hdr.set(nb, 30);
      ch = new Uint8Array(46 + nb.length); v = new DataView(ch.buffer);
      v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(8, 0x0800, true);
      v.setUint16(10, 0, true); v.setUint16(12, 0, true); v.setUint16(14, 0x21, true); v.setUint32(16, crc, true);
      v.setUint32(20, f.bytes.length, true); v.setUint32(24, f.bytes.length, true); v.setUint16(28, nb.length, true);
      v.setUint32(42, offset, true); ch.set(nb, 46);
      parts.push(hdr, f.bytes); central.push(ch); offset += hdr.length + f.bytes.length;
    }
    end = new Uint8Array(22); v = new DataView(end.buffer);
    var csize = 0; for (i = 0; i < central.length; i++) csize += central[i].length;
    v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true);
    v.setUint32(12, csize, true); v.setUint32(16, offset, true);
    parts = parts.concat(central, [end]);
    for (i = 0; i < parts.length; i++) total += parts[i].length;
    out = new Uint8Array(total);
    for (i = 0; i < parts.length; i++) { out.set(parts[i], pos); pos += parts[i].length; }
    return out;
  };
})();
