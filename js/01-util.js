/* Film Sim BB10 - alat bantu umum. Hanya ES5: browser BlackBerry 10 (WebKit 537) tidak mengenal sintaks modern. */
var FS = window.FS = {};

(function () {
  'use strict';
  var doc = document;
  var toString = Object.prototype.toString;

  FS.isBB10 = /BB10|BlackBerry|PlayBook/i.test(navigator.userAgent);
  FS.isArray = Array.isArray || function (v) { return toString.call(v) === '[object Array]'; };
  FS.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  FS.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  FS.extend = function (target) {
    var i, k, src;
    for (i = 1; i < arguments.length; i++) {
      src = arguments[i];
      for (k in src) { if (src.hasOwnProperty(k)) target[k] = src[k]; }
    }
    return target;
  };
  FS.pad2 = function (v) { v = String(v); return v.length < 2 ? '0' + v : v; };

  /* ---------- DOM ---------- */
  function add(e, kids) {
    var i;
    if (kids === undefined || kids === null || kids === false) return;
    if (FS.isArray(kids)) { for (i = 0; i < kids.length; i++) add(e, kids[i]); }
    else if (typeof kids === 'string' || typeof kids === 'number') e.appendChild(doc.createTextNode(String(kids)));
    else e.appendChild(kids);
  }

  // h('div', {className, text, html, style:{}, onclick:fn, ...atribut}, [anak])
  FS.h = function (tag, attrs, kids) {
    var e = doc.createElement(tag), k, v, s;
    if (attrs) {
      for (k in attrs) {
        if (!attrs.hasOwnProperty(k)) continue;
        v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'className') e.className = v;
        else if (k === 'text') e.appendChild(doc.createTextNode(String(v)));
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'style') { for (s in v) { if (v.hasOwnProperty(s)) e.style[s] = v[s]; } }
        else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v, false);
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    add(e, kids);
    return e;
  };

  FS.clear = function (e) { while (e.firstChild) e.removeChild(e.firstChild); return e; };
  FS.remove = function (e) { if (e && e.parentNode) e.parentNode.removeChild(e); };
  FS.$ = function (id) { return doc.getElementById(id); };
  FS.toggleClass = function (e, name, on) {
    var cls = ' ' + e.className + ' ', has = cls.indexOf(' ' + name + ' ') >= 0;
    if (on && !has) e.className = (e.className ? e.className + ' ' : '') + name;
    else if (!on && has) e.className = cls.replace(' ' + name + ' ', ' ').replace(/^\s+|\s+$/g, '');
  };

  /* ---------- ikon (SVG satuan) ---------- */
  var ICONS = {
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    download: '<path d="M12 4v12"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    photo: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M3 17l4-4 4 4 2-2 4 4"/><path d="M19 3v6M16 6h6"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    hist: '<path d="M5 20V10M10 20V5M15 20v-8M20 20V8"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z"/>',
    flag: '<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>',
    ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16"/>',
    shuffle: '<path d="M3 7h3.5c2.5 0 4 1.5 5.5 4s3 4 5.5 4H21M3 17h3.5c1.6 0 2.7-.7 3.7-1.8M14 8.8c.9-1 2-1.8 3.5-1.8H21M18 4l3 3-3 3M18 12l3 3-3 3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    split: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M12 5v14"/>',
    chevD: '<path d="M6 9l6 6 6-6"/>',
    chevU: '<path d="M6 15l6-6 6 6"/>',
    wand: '<path d="M5 19L15 9M13 5l1.3 2.7L17 9l-2.7 1.3L13 13l-1.3-2.7L9 9l2.7-1.3zM18.5 14l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/>',
    fileup: '<path d="M7 3h7l5 5v13H7zM14 3v5h5M12 17v-6M9.5 13.5L12 11l2.5 2.5"/>',
    bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>',
    share: '<path d="M12 4v11M8 8l4-4 4 4M6 12v8h12v-8"/>',
    rotL: '<path d="M4 9a8 8 0 1 1 1.5 7.5M4 4v5h5"/>',
    rotR: '<path d="M20 9a8 8 0 1 0-1.5 7.5M20 4v5h-5"/>',
    layout: '<rect x="4" y="4" width="7" height="16" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'
  };
  FS.icon = function (name, size) {
    size = size || 22;
    return '<svg class="ic" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || '') + '</svg>';
  };

  /* ---------- penyimpanan (localStorage dengan try/catch) ---------- */
  FS.store = {
    get: function (key, fallback) {
      try { var v = window.localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
    },
    del: function (key) { try { window.localStorage.removeItem(key); } catch (e) { /* abaikan */ } }
  };

  /* ---------- byte, base64, blob ---------- */
  FS.bytesToB64 = function (u8) {
    var s = '', i, CH = 8192;
    for (i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, Array.prototype.slice.call(u8.subarray(i, i + CH)));
    return window.btoa(s);
  };
  FS.b64ToBytes = function (b64) {
    var s = window.atob(b64), out = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  };
  FS.dataUrlToBytes = function (url) { return FS.b64ToBytes(url.substring(url.indexOf(',') + 1)); };
  FS.bytesToDataUrl = function (u8, mime) { return 'data:' + mime + ';base64,' + FS.bytesToB64(u8); };
  FS.textToBytes = function (text) {
    var s = unescape(encodeURIComponent(text)), out = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  };
  FS.makeBlob = function (u8, type) {
    var buf = u8.buffer;
    if (u8.byteOffset !== 0 || u8.byteLength !== buf.byteLength) {
      var copy = new Uint8Array(u8.length); copy.set(u8); buf = copy.buffer;
    }
    try { return new Blob([buf], { type: type }); } catch (e) {
      var BB = window.BlobBuilder || window.WebKitBlobBuilder;
      if (!BB) return null;
      var b = new BB(); b.append(buf); return b.getBlob(type);
    }
  };
  FS.objectUrl = function (blob) {
    var U = window.URL || window.webkitURL;
    return U && U.createObjectURL ? U.createObjectURL(blob) : null;
  };
  FS.revokeUrl = function (url) {
    var U = window.URL || window.webkitURL;
    if (U && U.revokeObjectURL && url) U.revokeObjectURL(url);
  };
  FS.sliceFile = function (file, a, b) {
    var f = file.slice || file.webkitSlice || file.mozSlice;
    return f.call(file, a, b);
  };

  /* ---------- canvas ---------- */
  FS.canvas = function (w, h) {
    var c = doc.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  };
  // perkecil bertahap (tiap langkah paling banyak 2x) supaya hasilnya rata-rata, bukan sampel acak
  FS.stepDown = function (source, tw, th) {
    var cur = source, w = source.width, h = source.height, next;
    tw = Math.max(1, Math.round(tw)); th = Math.max(1, Math.round(th));
    while (w / 2 >= tw && h / 2 >= th) {
      next = FS.canvas(Math.floor(w / 2), Math.floor(h / 2));
      next.getContext('2d').drawImage(cur, 0, 0, next.width, next.height);
      cur = next; w = next.width; h = next.height;
    }
    if (cur === source || w !== tw || h !== th) {
      next = FS.canvas(tw, th);
      next.getContext('2d').drawImage(cur, 0, 0, tw, th);
      cur = next;
    }
    return cur;
  };
  FS.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    ctx.lineTo(x + w, y + h - r); ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    ctx.closePath();
  };
  FS.ellipse = function (ctx, cx, cy, rx, ry) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(rx, ry);
    ctx.moveTo(1, 0); ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.restore();
  };

  /* ---------- sentuh + mouse dalam satu pola ---------- */
  // handlers: start(x, y, ev) (return false = abaikan), move(x, y, ev), end(ev). Koordinat = clientX/clientY.
  FS.drag = function (el, hd) {
    var active = false, lastTouch = 0;
    function point(e) {
      var t = (e.touches && e.touches.length) ? e.touches[0] : ((e.changedTouches && e.changedTouches.length) ? e.changedTouches[0] : e);
      return { x: t.clientX, y: t.clientY };
    }
    function begin(e) {
      var p = point(e);
      if (hd.start && hd.start(p.x, p.y, e) === false) return false;
      active = true; return true;
    }
    function mouseMove(e) { if (!active) return; var p = point(e); if (hd.move) hd.move(p.x, p.y, e); e.preventDefault(); }
    function mouseUp(e) {
      if (!active) return; active = false;
      doc.removeEventListener('mousemove', mouseMove, false); doc.removeEventListener('mouseup', mouseUp, false);
      if (hd.end) hd.end(e);
    }
    el.addEventListener('mousedown', function (e) {
      if (new Date().getTime() - lastTouch < 800 || e.button > 0) return;
      if (begin(e)) {
        doc.addEventListener('mousemove', mouseMove, false); doc.addEventListener('mouseup', mouseUp, false);
        e.preventDefault();
      }
    }, false);
    el.addEventListener('touchstart', function (e) {
      lastTouch = new Date().getTime();
      if (e.touches.length > 1) return;
      if (begin(e) && e.cancelable !== false) e.preventDefault();
    }, false);
    el.addEventListener('touchmove', function (e) {
      if (!active) return; lastTouch = new Date().getTime();
      var p = point(e); if (hd.move) hd.move(p.x, p.y, e); e.preventDefault();
    }, false);
    function touchEnd(e) {
      lastTouch = new Date().getTime();
      if (!active) return; active = false;
      if (hd.end) hd.end(e);
    }
    el.addEventListener('touchend', touchEnd, false);
    el.addEventListener('touchcancel', touchEnd, false);
  };

  /* ---------- pewaktu ---------- */
  FS.debounce = function (fn, ms) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      if (t) clearTimeout(t);
      t = setTimeout(function () { t = null; fn.apply(self, args); }, ms);
    };
  };

  /* ---------- toast ---------- */
  var toastTimer = null;
  FS.toast = function (text, ms) {
    var el = FS.$('toast');
    if (!el) return;
    el.textContent = text; el.className = 'show';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = ''; }, ms || 2600);
  };
})();
