/* Film Sim BB10 - inti aplikasi: state, foto, tata letak, render pratinjau, undo/redo, deretan foto. */
(function () {
  'use strict';
  var FS = window.FS, h = FS.h, ui = FS.ui, $ = FS.$, A = FS.app = {};
  var PREVIEW = 800, QUICK = 380, SQ = 72, TOPH = 48, STRIPH = 56;
  A.PREVIEW = PREVIEW;

  /* ---------- state ---------- */
  var S = A.S = {
    photos: [], active: null, uid: 0, bulk: false, checked: {}, filter: 'all',
    tab: 'film', adj: 'basic', colorMode: 'hsl', colorIdx: 0, hist: false, grid: false, compare: false, split: 0.5,
    panelOpen: true, blurSel: -1,
    luts: FS.lutStore.load(), recipes: FS.store.get('fs-recipes', []), overrides: FS.store.get('fs-presets', {}),
    exportOpt: FS.extend({}, FS.EXPORT_DEFAULTS, FS.store.get('fs-export', {})),
    thumbCv: {}, thumbToken: 0
  };
  var R = A.R = { timer: null, job: null, procW: 0, procH: 0, aspect: 1, after: null, before: null };

  /* ---------- preset ---------- */
  A.getPreset = function (id) {
    var p = FS.clone(FS.presetById(id)), o = S.overrides[id], k;
    if (o) for (k in o) { if (o.hasOwnProperty(k)) p[k] = FS.clone(o[k]); }
    return p;
  };
  A.settingsFrom = function (preset) { var s = FS.clone(preset); s.intensity = 1; return s; };
  A.keepStyle = function (next, prev) {
    var i, k;
    for (i = 0; i < FS.STYLE_KEYS.length; i++) { k = FS.STYLE_KEYS[i]; next[k] = FS.clone(prev[k]); }
    return next;
  };
  A.findLut = function (name) {
    var i;
    for (i = 0; i < S.luts.length; i++) if (S.luts[i].name === name) return S.luts[i];
    return null;
  };

  /* ---------- foto ---------- */
  var cur = A.cur = function () {
    var i;
    for (i = 0; i < S.photos.length; i++) if (S.photos[i].id === S.active) return S.photos[i];
    return null;
  };
  A.find = function (id) {
    var i;
    for (i = 0; i < S.photos.length; i++) if (S.photos[i].id === id) return S.photos[i];
    return null;
  };
  function newPhoto(file) {
    return {
      id: ++S.uid, file: file, name: file.name || 'foto', settings: A.settingsFrom(A.getPreset('original')), lut: null,
      presetId: 'original', geom: FS.clone(FS.NO_GEOMETRY), blurs: [], rating: 0, flag: '', exif: null, head: null, pyr: null, tiny: null, sq: null, geoCache: {}
    };
  }
  function makeSq(tiny) {
    var s = Math.min(tiny.width, tiny.height), c = FS.canvas(SQ, SQ);
    c.getContext('2d').drawImage(tiny, (tiny.width - s) / 2, (tiny.height - s) / 2, s, s, 0, 0, SQ, SQ);
    return c;
  }
  A.ensureDecoded = function (p, cb) {
    if (p.pyr) { cb(null); return; }
    busy('Membuka foto...');
    FS.decode(p.file, p.exif, function (err, res) {
      busy(null);
      if (!err) p.pyr = res.pyr;
      cb(err);
    });
  };
  A.release = function (p) { p.pyr = null; p.geoCache = {}; };

  A.addFiles = function (files) {
    var list = [], i, idx = 0, added = [];
    for (i = 0; i < files.length; i++) {
      if (/^image\//.test(files[i].type) || /\.(jpe?g|png|gif|bmp|webp)$/i.test(files[i].name)) list.push(files[i]);
    }
    if (!list.length) { FS.toast('Pilih file foto (JPG atau PNG).'); return; }
    function next() {
      var file;
      if (idx >= list.length) { busy(null); finish(); return; }
      file = list[idx++];
      busy('Memuat foto ' + idx + ' dari ' + list.length, (idx - 1) / list.length);
      FS.readHead(file, function (head) {
        var exif = FS.exifRead(head);
        FS.decode(file, exif, function (err, res) {
          var p;
          if (err) { FS.toast((file.name || 'Foto') + ': ' + err.message, 4500); setTimeout(next, 0); return; }
          p = newPhoto(file); p.head = head; p.exif = exif; p.tiny = res.tiny; p.sq = makeSq(res.tiny);
          if (!added.length) p.pyr = res.pyr;
          S.photos.push(p); added.push(p);
          setTimeout(next, 0);
        });
      });
    }
    function finish() {
      if (!added.length) return;
      if (list.length > 1) { S.bulk = true; var k; S.checked = {}; for (k = 0; k < added.length; k++) S.checked[added[k].id] = true; }
      A.setActive(added[0].id);
    }
    next();
  };

  A.setActive = function (id) {
    var p = A.find(id), old = cur();
    if (!p) return;
    if (old && old !== p) A.release(old);
    S.active = id; S.blurSel = -1;
    A.ensureDecoded(p, function (err) {
      if (err) { FS.toast(err.message, 4500); return; }
      A.afterActive();
    });
  };
  A.afterActive = function () {
    updateStage(); A.layout(); A.buildThumbs(); A.renderPanel(); A.renderStrip(); A.renderCull(); updateHistoryButtons(); A.schedule(false);
  };

  A.removePhoto = function (id) {
    var i, p = A.find(id), nextId = null, vis;
    if (!p) return;
    for (i = 0; i < S.photos.length; i++) if (S.photos[i].id === id) { S.photos.splice(i, 1); break; }
    delete S.checked[id];
    if (S.active === id) {
      vis = visiblePhotos();
      nextId = vis.length ? vis[Math.min(i, vis.length - 1)].id : (S.photos.length ? S.photos[0].id : null);
      S.active = null;
      if (nextId) A.setActive(nextId);
      else { R.job && R.job.cancel(); updateStage(); A.layout(); A.renderPanel(); A.renderStrip(); A.renderCull(); }
    } else { A.layout(); A.renderStrip(); }
  };

  /* ---------- sibuk ---------- */
  var busy = A.busy = function (text, frac) {
    var el = $('busy');
    if (text === null || text === undefined) { el.style.display = 'none'; return; }
    el.style.display = 'block'; $('busyText').textContent = text;
    $('busyBar').style.display = frac === undefined ? 'none' : 'block';
    $('busyBar').firstChild.style.width = Math.round((frac || 0) * 100) + '%';
  };
  function progress(f) {
    var bar = $('bar');
    if (f === null) { bar.style.display = 'none'; return; }
    bar.style.display = 'block'; bar.firstChild.style.width = Math.round(f * 100) + '%';
  }

  /* ---------- tata letak ---------- */
  function setBox(el, l, t, w, hh) { el.style.left = Math.round(l) + 'px'; el.style.top = Math.round(t) + 'px'; el.style.width = Math.round(w) + 'px'; el.style.height = Math.round(hh) + 'px'; }

  A.layout = function () {
    var W = window.innerWidth, H = window.innerHeight, wide = W > H * 1.15 && W >= 480, compact = !wide && H < 440;
    var hasStrip = visiblePhotos().length > 1 || S.photos.length > 1, stripH = hasStrip ? STRIPH : 0, panelH, openH, panelW, stageH, tabsH = 44, grab = wide ? 0 : 18, has = !!cur();
    FS.toggleClass($('app'), 'wide', wide);
    $('panel').style.display = has ? 'block' : 'none';
    if (!has) {
      setBox($('stage'), 0, TOPH, W, H - TOPH);
      $('strip').style.display = 'none';
      $('top').style.width = W + 'px';
      return;
    }
    $('top').style.width = W + 'px';
    $('strip').style.display = hasStrip ? 'block' : 'none';
    if (wide) {
      panelW = Math.max(292, Math.min(340, Math.round(W * 0.44))); panelH = H - TOPH;
      setBox($('stage'), 0, TOPH, W - panelW, H - TOPH - stripH);
      setBox($('strip'), 0, H - stripH, W - panelW, stripH);
      setBox($('panel'), W - panelW, TOPH, panelW, panelH);
    } else {
      openH = compact ? Math.max(170, Math.round((H - TOPH) * 0.5)) : Math.max(236, Math.round(H * 0.46));
      panelH = S.panelOpen ? openH : grab + tabsH + 4;
      if (compact) {
        setBox($('stage'), 0, TOPH, W, H - TOPH - stripH);
        setBox($('strip'), 0, H - stripH, W, stripH);
      } else {
        stageH = H - TOPH - panelH - stripH;
        setBox($('stage'), 0, TOPH, W, stageH);
        setBox($('strip'), 0, TOPH + stageH, W, stripH);
      }
      setBox($('panel'), 0, H - panelH, W, panelH);
    }
    $('content').style.height = Math.max(40, panelH - grab - tabsH) + 'px';
    $('content').style.display = (wide || S.panelOpen) ? 'block' : 'none';
    $('grab').style.display = wide ? 'none' : 'block';
    positionTools();
    A.fit();
    if (!has) positionEmpty();
  };
  function positionEmpty() { /* teks kosong sudah diposisikan lewat CSS */ }

  function positionTools() {
    var st = $('stage'), sw = st.clientWidth, sh = st.clientHeight, b = $('stageTools').childNodes, i, el;
    for (i = 0; i < b.length; i++) {
      el = b[i];
      if (el.getAttribute('data-pos') === 'tl') { el.style.left = '8px'; el.style.top = '8px'; }
      else if (el.getAttribute('data-pos') === 'tr') { el.style.left = (sw - 46) + 'px'; el.style.top = '8px'; }
      else if (el.getAttribute('data-pos') === 'br') { el.style.left = (sw - 46) + 'px'; el.style.top = (sh - 46) + 'px'; }
    }
    $('hist').style.top = '52px';
  }

  // ukuran tampil foto di dalam stage (menjaga rasio, tanpa bergantung pada ukuran canvas pratinjau cepat/akhir)
  A.fit = function () {
    var st = $('stage'), box = $('viewBox'), sw = st.clientWidth, sh = st.clientHeight, aw = Math.max(40, sw - 16), ah = Math.max(40, sh - 62), dw, dh, view = $('view');
    var L, ov = $('ov'), p = cur();
    if (!p || !view.width || !R.aspect) return;
    dh = Math.min(ah, aw / R.aspect); dw = dh * R.aspect;
    setBox(box, (sw - dw) / 2, (sh - 46 - dh) / 2, dw, dh);
    if (R.procW) {
      L = FS.frameLayout(R.procW, R.procH, p.settings.frame);
      setBox(ov, L.side / L.width * dw, L.side / L.width * dh * (dw / dh) * 0 + L.side / L.height * dh, R.procW / L.width * dw, R.procH / L.height * dh);
      R.dispW = dw; R.dispH = dh; R.photoW = R.procW / L.width * dw; R.photoH = R.procH / L.height * dh;
    }
    positionRegions();
    $('cmp').style.left = (S.split * 100) + '%';
  };

  function updateStage() {
    var has = !!cur(), tools = $('stageTools').childNodes, i;
    $('empty').style.display = has ? 'none' : 'block';
    $('viewBox').style.display = has ? 'block' : 'none';
    for (i = 0; i < tools.length; i++) tools[i].style.display = has ? 'block' : 'none';
    $('hist').style.display = has && S.hist ? 'block' : 'none';
    $('cull').style.display = has ? 'block' : 'none';
    $('cmp').style.display = has && S.compare ? 'block' : 'none';
    var ex = $('btnExport'), cl = $('btnCollage');
    if (ex) { if (has) ex.removeAttribute('disabled'); else ex.setAttribute('disabled', ''); }
    if (cl) cl.style.display = S.photos.length > 1 ? 'inline-block' : 'none';
  }
  A.updateStage = updateStage;

  /* ---------- render pratinjau ---------- */
  function geoFor(p, maxSide) {
    var key = JSON.stringify(p.geom), e = p.geoCache[maxSide];
    if (e && e.key === key) return e.canvas;
    e = { key: key, canvas: FS.geoApply(p.pyr, p.geom, maxSide) };
    p.geoCache[maxSide] = e;
    return e.canvas;
  }

  A.schedule = function (quick) {
    var p = cur();
    if (!p || !p.pyr) return;
    clearTimeout(R.timer);
    if (R.job) { R.job.cancel(); R.job = null; progress(null); }
    if (quick) {
      R.timer = setTimeout(function () { draw(QUICK, true); R.timer = setTimeout(function () { draw(PREVIEW, false); }, 260); }, 10);
    } else R.timer = setTimeout(function () { draw(PREVIEW, false); }, 20);
  };

  function draw(maxSide, quick) {
    var p = cur(), geo, job;
    if (!p || !p.pyr) return;
    geo = geoFor(p, maxSide);
    job = FS.engine.render(geo, p.settings, p.lut, {
      sync: quick,
      onProgress: quick ? null : function (f) { progress(f); },
      onDone: function (img) {
        var proc = geo.__proc || (geo.__proc = FS.canvas(geo.width, geo.height));
        proc.getContext('2d').putImageData(img, 0, 0);
        FS.applyMosaic(proc, p.blurs);
        progress(null);
        if (R.job === job) R.job = null;
        show(p, geo, proc, quick);
      }
    });
    R.job = job;
  }

  function infoOf(p) {
    var info = FS.mergeInfo(p.exif, p.settings.info);
    return { info: info, logo: FS.pickLogo(p.settings.logo, info.model), date: FS.stampText(p.exif && p.exif.date, p.file) };
  }
  A.infoOf = infoOf;

  function show(p, geo, proc, quick) {
    var x = infoOf(p), view = $('view');
    R.procW = proc.width; R.procH = proc.height;
    if (S.compare) {
      R.after = FS.compose(R.after || FS.canvas(1, 1), proc, p.settings, x.date, x.info, x.logo);
      R.before = FS.compose(R.before || FS.canvas(1, 1), geo, p.settings, x.date, x.info, x.logo);
      drawSplit();
    } else FS.compose(view, proc, p.settings, x.date, x.info, x.logo);
    R.aspect = view.width / view.height;
    A.fit();
    if (!quick && S.hist) FS.drawHistogram($('histCv'), FS.histogram(proc));
  }

  function drawSplit() {
    var view = $('view'), ctx, w = R.after.width, hh = R.after.height, x;
    view.width = w; view.height = hh;
    ctx = view.getContext('2d'); x = Math.round(w * S.split);
    ctx.drawImage(R.before, 0, 0);
    ctx.save(); ctx.beginPath(); ctx.rect(x, 0, w - x, hh); ctx.clip(); ctx.drawImage(R.after, 0, 0); ctx.restore();
  }

  A.drawSplit = function () { if (R.after) drawSplit(); };

  /* ---------- overlay: garis 1/3 dan area samar ---------- */
  var regionEls = [];
  A.buildOverlay = function () {
    var ov = $('ov'), p = cur(), i;
    FS.clear(ov); regionEls = [];
    if (!p) return;
    if (S.grid) {
      ov.appendChild(h('i', { className: 'gl v', style: { left: '33.33%' } })); ov.appendChild(h('i', { className: 'gl v', style: { left: '66.66%' } }));
      ov.appendChild(h('i', { className: 'gl h', style: { top: '33.33%' } })); ov.appendChild(h('i', { className: 'gl h', style: { top: '66.66%' } }));
    }
    if (S.tab === 'style') {
      for (i = 0; i < p.blurs.length; i++) (function (index) {
        var el = h('div', { className: 'region ' + (p.blurs[index].shape === 'box' ? '' : 'round') + (index === S.blurSel ? ' sel' : '') }, [h('b', { text: String(index + 1) })]);
        FS.drag(el, {
          start: function () { S.blurSel = index; A.record(p); var k; for (k = 0; k < regionEls.length; k++) FS.toggleClass(regionEls[k], 'sel', k === index); A.afterBlurSelect(); return true; },
          move: function (x, y) {
            var r = ov.getBoundingClientRect(), b = p.blurs[index];
            if (r.width < 1) return;
            b.x = FS.clamp((x - r.left) / r.width, 0, 1); b.y = FS.clamp((y - r.top) / r.height, 0, 1);
            positionRegions(); A.schedule(true);
          },
          end: function () { A.afterEditUI(); }
        });
        regionEls.push(el); ov.appendChild(el);
      })(i);
    }
    positionRegions();
  };
  function positionRegions() {
    var p = cur(), i, b, box;
    if (!p || !R.procW) return;
    for (i = 0; i < regionEls.length && i < p.blurs.length; i++) {
      b = p.blurs[i]; box = FS.regionBox(b, R.procW, R.procH);
      regionEls[i].style.left = (b.x * 100) + '%'; regionEls[i].style.top = (b.y * 100) + '%';
      regionEls[i].style.width = Math.round(box.w / R.procW * (R.photoW || 100)) + 'px'; regionEls[i].style.height = Math.round(box.h / R.procH * (R.photoH || 100)) + 'px';
    }
  }
  A.positionRegions = positionRegions;

  /* ---------- riwayat undo/redo ---------- */
  var HIST = { past: [], future: [], last: 0, lastId: 0 };
  function snap(p) { return { id: p.id, presetId: p.presetId, settings: FS.clone(p.settings), lut: p.lut ? p.lut.name : null, geom: FS.clone(p.geom), blurs: FS.clone(p.blurs) }; }
  function restore(sn) {
    var p = A.find(sn.id);
    if (!p) return null;
    p.presetId = sn.presetId; p.settings = FS.clone(sn.settings); p.lut = sn.lut ? A.findLut(sn.lut) : null; p.geom = FS.clone(sn.geom); p.blurs = FS.clone(sn.blurs);
    return p;
  }
  A.record = function (p) {
    var now = new Date().getTime(), merge = now - HIST.last < 400 && HIST.lastId === p.id;
    HIST.last = now; HIST.lastId = p.id;
    if (merge) return;
    HIST.past.push(snap(p)); if (HIST.past.length > 50) HIST.past.shift();
    HIST.future = [];
    updateHistoryButtons();
  };
  function step(from, to) {
    var sn = HIST[from].pop(), p;
    if (!sn) return;
    p = A.find(sn.id);
    if (!p) { updateHistoryButtons(); return; }
    HIST[to].push(snap(p));
    restore(sn); HIST.last = 0;
    if (S.active !== p.id) A.setActive(p.id);
    else { A.renderPanel(); A.buildOverlay(); A.schedule(false); }
    updateHistoryButtons();
  }
  A.undo = function () { step('past', 'future'); };
  A.redo = function () { step('future', 'past'); };
  function updateHistoryButtons() {
    var u = $('btnUndo'), r = $('btnRedo');
    if (u) { if (HIST.past.length) u.removeAttribute('disabled'); else u.setAttribute('disabled', ''); }
    if (r) { if (HIST.future.length) r.removeAttribute('disabled'); else r.setAttribute('disabled', ''); }
  }
  A.updateHistoryButtons = updateHistoryButtons;

  /* ---------- edit ---------- */
  function targets() {
    var p = cur(), out, i;
    if (!p) return [];
    if (!S.bulk) return [p];
    out = [p];
    for (i = 0; i < S.photos.length; i++) if (S.checked[S.photos[i].id] && S.photos[i] !== p) out.push(S.photos[i]);
    return out;
  }
  A.targets = targets;
  // fn(photo) mengubah foto; only = hanya foto aktif
  A.edit = function (fn, quick, only) {
    var p = cur(), list, i;
    if (!p || !p.pyr) return;
    A.record(p);
    list = only ? [p] : targets();
    for (i = 0; i < list.length; i++) fn(list[i]);
    A.afterEditUI();
    A.schedule(!!quick);
  };
  A.afterEditUI = function () { if (A.updateReset) A.updateReset(); updateHistoryButtons(); };
  A.afterBlurSelect = function () { if (A.refreshBlurPanel) A.refreshBlurPanel(); };

  /* ---------- deretan foto ---------- */
  function visiblePhotos() {
    var out = [], i, p, f = S.filter;
    for (i = 0; i < S.photos.length; i++) {
      p = S.photos[i];
      if (f === 'all' || (f === 'pick' && p.flag === 'pick') || (f === 'star3' && p.rating >= 3) || (f === 'reject' && p.flag === 'reject')) out.push(p);
    }
    return out;
  }
  A.visiblePhotos = visiblePhotos;

  A.renderStrip = function () {
    var strip = $('strip'), list = visiblePhotos(), i;
    FS.clear(strip);
    if (S.photos.length < 2) { strip.style.display = 'none'; return; }
    strip.style.display = 'block';
    strip.appendChild(h('button', { type: 'button', className: 'sm' + (S.bulk ? ' on' : ''), html: FS.icon('check', 16) + ' Massal', onclick: function () { A.toggleBulk(); } }));
    strip.appendChild(h('button', { type: 'button', className: 'sm', html: FS.icon('list', 16), 'aria-label': 'Kelola foto', onclick: function () { A.manageDialog(); } }));
    for (i = 0; i < list.length; i++) (function (p) {
      var c = FS.canvas(SQ, SQ), el = h('div', { className: 'th' + (p.id === S.active ? ' on' : '') + (p.flag === 'reject' ? ' rej' : ''), onclick: function () { if (S.bulk && p.id !== S.active && false) return; A.setActive(p.id); } }, [c]);
      c.getContext('2d').drawImage(p.sq, 0, 0);
      if (p.flag === 'pick') el.appendChild(h('i', { className: 'fl' }));
      if (p.rating) el.appendChild(h('span', { className: 'bd', text: p.rating + '*' }));
      if (S.bulk) el.appendChild(h('i', { className: 'ck' + (S.checked[p.id] ? ' on' : ''), onclick: function (e) { e.stopPropagation(); S.checked[p.id] = !S.checked[p.id]; A.renderStrip(); } }));
      strip.appendChild(el);
    })(list[i]);
    A.layout();
  };
  A.toggleBulk = function () {
    var i;
    S.bulk = !S.bulk;
    if (S.bulk && !Object.keys(S.checked).length) { for (i = 0; i < S.photos.length; i++) S.checked[S.photos[i].id] = true; }
    A.renderStrip();
  };

  /* ---------- bar seleksi (bintang, pilihan, tolak) ---------- */
  A.renderCull = function () {
    var box = $('cull'), p = cur(), i;
    FS.clear(box);
    if (!p) return;
    for (i = 1; i <= 5; i++) (function (n) {
      box.appendChild(h('button', { type: 'button', className: 'cb' + (p.rating >= n ? ' on' : ''), 'aria-label': n + ' bintang', html: FS.icon('star', 20), onclick: function () { p.rating = p.rating === n ? 0 : n; A.renderCull(); A.renderStrip(); } }));
    })(i);
    box.appendChild(h('button', { type: 'button', className: 'cb flag' + (p.flag === 'pick' ? ' on' : ''), 'aria-label': 'Pilihan', html: FS.icon('flag', 20), onclick: function () { p.flag = p.flag === 'pick' ? '' : 'pick'; A.renderCull(); A.renderStrip(); } }));
    box.appendChild(h('button', { type: 'button', className: 'cb rej' + (p.flag === 'reject' ? ' on' : ''), 'aria-label': 'Tolak', html: FS.icon('ban', 20), onclick: function () { p.flag = p.flag === 'reject' ? '' : 'reject'; A.renderCull(); A.renderStrip(); } }));
  };

  /* ---------- thumbnail preset dan LUT (dibuat dari foto aktif) ---------- */
  A.thumbCanvas = function (key) {
    if (!S.thumbCv[key]) S.thumbCv[key] = FS.canvas(SQ, SQ);
    return S.thumbCv[key];
  };
  A.drawThumb = function (key, settings, lut) {
    var p = cur();
    if (!p || !p.sq) return;
    FS.engine.render(p.sq, settings, lut, { sync: true, onDone: function (img) { A.thumbCanvas(key).getContext('2d').putImageData(img, 0, 0); S.thumbReady[key] = true; } });
  };
  S.thumbReady = {};
  A.buildThumbs = function () {
    var token = ++S.thumbToken, keys = [], i, pos = 0;
    S.thumbReady = {};
    for (i = 0; i < FS.PRESETS.length; i++) keys.push({ key: 'p:' + FS.PRESETS[i].id, id: FS.PRESETS[i].id });
    for (i = 0; i < S.luts.length; i++) keys.push({ key: 'l:' + S.luts[i].name, lut: S.luts[i] });
    function chunk() {
      var n = 0, k, s;
      if (token !== S.thumbToken) return;
      while (pos < keys.length && n < 5) {
        k = keys[pos++]; n++;
        if (k.lut) { s = A.settingsFrom(A.getPreset('original')); A.drawThumb(k.key, s, k.lut); }
        else A.drawThumb(k.key, A.settingsFrom(A.getPreset(k.id)), null);
      }
      if (pos < keys.length) setTimeout(chunk, 0);
    }
    setTimeout(chunk, 30);
  };
  A.thumbFor = function (key) { return A.thumbCanvas(key); };

  A.saveLuts = function () {
    if (!FS.lutStore.save(S.luts)) FS.toast('Penyimpanan browser penuh. LUT tidak tersimpan permanen.', 4000);
  };
  A.renderPanel = function () { if (A.renderTab) A.renderTab(); };
})();
