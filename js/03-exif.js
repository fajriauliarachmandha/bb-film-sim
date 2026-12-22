/* Film Sim BB10 - baca EXIF (orientasi, kamera, ISO, dll) dan salin EXIF ke JPG hasil. */
(function () {
  'use strict';
  var FS = window.FS;

  function findSegment(u8) {
    var at = 2, len;
    if (u8.length < 12 || u8[0] !== 0xff || u8[1] !== 0xd8) return null;
    while (at + 10 < u8.length && u8[at] === 0xff) {
      len = (u8[at + 2] << 8) | u8[at + 3];
      if (u8[at + 1] === 0xe1 && u8[at + 4] === 0x45 && u8[at + 5] === 0x78 && u8[at + 6] === 0x69 && u8[at + 7] === 0x66) {
        return { start: at, end: Math.min(u8.length, at + 2 + len) };
      }
      if (u8[at + 1] === 0xda) break;
      at += 2 + len;
    }
    return null;
  }

  var SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

  // buka struktur TIFF di dalam segmen
  function open(buffer, seg) {
    var tiffStart = seg.start + 10;
    var view = new DataView(buffer, tiffStart, seg.end - tiffStart);
    var little = view.getUint16(0) === 0x4949;
    var t = { view: view, little: little, length: view.byteLength };
    t.u16 = function (o) { return view.getUint16(o, little); };
    t.u32 = function (o) { return view.getUint32(o, little); };
    t.entries = function (ifd) {
      var out = [], n, i, at;
      if (ifd < 8 || ifd + 2 > t.length) return out;
      n = t.u16(ifd);
      for (i = 0; i < n; i++) {
        at = ifd + 2 + i * 12;
        if (at + 12 > t.length) break;
        out.push({ at: at, tag: t.u16(at), type: t.u16(at + 2), count: t.u32(at + 4) });
      }
      return out;
    };
    t.valueAt = function (e) {
      var size = (SIZE[e.type] || 1) * e.count;
      return size > 4 ? t.u32(e.at + 8) : e.at + 8;
    };
    return t;
  }

  function ascii(t, e) {
    var o = t.valueAt(e), s = '', i, c;
    if (o + e.count > t.length) return '';
    for (i = 0; i < e.count; i++) { c = t.view.getUint8(o + i); if (!c) break; s += String.fromCharCode(c); }
    return s.replace(/^\s+|\s+$/g, '');
  }
  function rational(t, e) {
    var o = t.valueAt(e), d;
    if (o + 8 > t.length) return 0;
    d = t.u32(o + 4);
    return d ? t.u32(o) / d : 0;
  }
  function short(t, e) { return t.u16(t.valueAt(e)); }

  function shutterText(v) { return v >= 1 ? (Math.round(v * 10) / 10) + 's' : '1/' + Math.round(1 / v) + 's'; }
  function trimNum(v) { return String(Math.round(v * 10) / 10); }

  // hasil: { orientation, model, focal35, focal, aperture, shutter, iso, date }
  FS.exifRead = function (buffer) {
    var out = { orientation: 1, model: '', focal35: 0, focal: '', aperture: '', shutter: '', iso: '', date: '' };
    var u8, seg, t, ifd0, list, i, e, exifPtr = 0, make = '', model = '', brand, hasBrand, v;
    try {
      u8 = new Uint8Array(buffer);
      seg = findSegment(u8);
      if (!seg) return out;
      t = open(buffer, seg);
      list = t.entries(t.u32(4));
      for (i = 0; i < list.length; i++) {
        e = list[i];
        if (e.tag === 0x010f) make = ascii(t, e);
        else if (e.tag === 0x0110) model = ascii(t, e);
        else if (e.tag === 0x0112) out.orientation = short(t, e) || 1;
        else if (e.tag === 0x8769) exifPtr = t.u32(e.at + 8);
      }
      brand = make.split(/[\s,]+/)[0];
      hasBrand = /pentax/i.test(model) || (brand && model.toLowerCase().indexOf(brand.toLowerCase()) === 0);
      out.model = hasBrand ? model : (brand + ' ' + model).replace(/^\s+|\s+$/g, '');
      if (exifPtr) {
        list = t.entries(exifPtr);
        for (i = 0; i < list.length; i++) {
          e = list[i];
          if (e.tag === 0x829a) { v = rational(t, e); if (v) out.shutter = shutterText(v); }
          else if (e.tag === 0x829d) { v = rational(t, e); if (v) out.aperture = 'f/' + trimNum(v); }
          else if (e.tag === 0x8827) { v = short(t, e); if (v) out.iso = 'ISO' + v; }
          else if (e.tag === 0x920a) { v = rational(t, e); if (v) out.focal = trimNum(v) + 'mm'; }
          else if (e.tag === 0xa405) out.focal35 = short(t, e);
          else if (e.tag === 0x9003) out.date = ascii(t, e);
        }
      }
    } catch (err) { /* EXIF rusak: pakai nilai kosong */ }
    return out;
  };

  function zero(u8, from, length) {
    var i, to = Math.min(u8.length, from + length);
    for (i = from; i < to; i++) u8[i] = 0;
  }

  // Salin EXIF dari JPG asli (head = awal file) ke JPG hasil. Orientasi dinormalkan, thumbnail dibuang, GPS opsional dihapus.
  FS.exifCopy = function (head, jpeg, removeLocation) {
    var seg, copy, i, n, tmp, tiff, little, u16, u32, view, ifd0, list, e, gps, g, size, nextAt, ifd1, th, off, len, out, buf;
    try {
      seg = findSegment(new Uint8Array(head));
      if (!seg || seg.end - seg.start < 20) return jpeg;
      n = seg.end - seg.start;
      copy = new Uint8Array(n);
      copy.set(new Uint8Array(head, seg.start, n));
      buf = copy.buffer;
      tmp = open(buf, { start: 0, end: n });
      view = tmp.view; little = tmp.little; u16 = tmp.u16; u32 = tmp.u32;
      ifd0 = u32(4);
      list = tmp.entries(ifd0);
      for (i = 0; i < list.length; i++) {
        e = list[i];
        if (e.tag === 0x0112) view.setUint16(e.at + 8, 1, little);
        if (e.tag === 0x8825 && removeLocation) {
          gps = u32(e.at + 8);
          var gl = tmp.entries(gps), k;
          for (k = 0; k < gl.length; k++) {
            g = gl[k]; size = (SIZE[g.type] || 1) * g.count;
            if (size > 4) zero(copy, 10 + u32(g.at + 8), size);
          }
          zero(copy, 10 + gps, 2 + gl.length * 12);
          view.setUint32(e.at + 8, 0, little);
          view.setUint16(e.at + 2, 4, little);
        }
      }
      nextAt = ifd0 + 2 + list.length * 12;
      if (nextAt + 4 <= tmp.length) {
        ifd1 = u32(nextAt);
        if (ifd1) {
          th = tmp.entries(ifd1); off = null; len = null;
          for (i = 0; i < th.length; i++) { if (th[i].tag === 0x0201) off = th[i]; if (th[i].tag === 0x0202) len = th[i]; }
          if (off && len) zero(copy, 10 + u32(off.at + 8), u32(len.at + 8));
          view.setUint32(nextAt, 0, little);
        }
      }
      out = new Uint8Array(jpeg.length + n);
      out.set(jpeg.subarray(0, 2), 0);
      out.set(copy, 2);
      out.set(jpeg.subarray(2), 2 + n);
      return out;
    } catch (err) { return jpeg; }
  };
})();
