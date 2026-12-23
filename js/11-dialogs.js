/* Film Sim BB10 - bilah atas, dialog (ekspor, kolase, resep, LUT dari foto, kelola foto), penyimpanan file, dan inisialisasi. */
(function () {
  'use strict';
  var FS = window.FS, h = FS.h, ui = FS.ui, $ = FS.$, A = FS.app, S = A.S;

  /* ---------- menyimpan file ---------- */
  var canDownload = (function () { try { return !FS.isBB10 && 'download' in document.createElement('a') && !!(window.URL || window.webkitURL); } catch (e) { return false; } })();
  A.canDownload = canDownload;

  A.saveFile = function (blob, name) {
    var url = FS.objectUrl(blob), a;
    if (canDownload) {
      a = h('a', { href: url, download: name }); a.style.display = 'none'; document.body.appendChild(a); a.click();
      setTimeout(function () { FS.remove(a); FS.revokeUrl(url); }, 4000);
      return;
    }
    if (/^image\//.test(blob.type)) { A.saveOverlay(url, name, null); return; }
    FS.revokeUrl(url);
    FS.toast('Browser ini tidak bisa mengunduh file jenis ini.', 3500);
  };
  // browser lama: tampilkan foto, simpan lewat tekan lama
  A.saveOverlay = function (url, name, onNext, label) {
    var img = h('img', { src: url, alt: name }), modal;
    modal = ui.modal({
      title: 'Simpan foto',
      body: h('div', {}, [h('div', { className: 'saveimg' }, [img]), ui.note('Tekan dan tahan fotonya, lalu pilih Simpan Gambar. Nama file: ' + name)]),
      actions: onNext ? [{ label: 'Tutup', onclick: function (close) { close(); FS.revokeUrl(url); } }, { label: label || 'Berikutnya', kind: 'fill', onclick: function (close) { close(); FS.revokeUrl(url); onNext(); } }]
        : [{ label: 'Selesai', kind: 'fill', onclick: function (close) { close(); FS.revokeUrl(url); } }],
      dismiss: false
    });
  };

  /* ---------- render penuh ---------- */
  A.renderFull = function (p, maxSide, cb, label) {
    A.ensureDecoded(p, function (err) {
      var geo, x;
      if (err) { cb(err); return; }
      geo = FS.geoApply(p.pyr, p.geom, maxSide || 2800);
      FS.engine.render(geo, p.settings, p.lut, {
        onProgress: function (f) { A.busy(label || 'Memproses foto...', f); },
        onDone: function (img) {
          var proc = FS.canvas(geo.width, geo.height), out;
          proc.getContext('2d').putImageData(img, 0, 0);
          FS.applyMosaic(proc, p.blurs);
          x = A.infoOf(p);
          out = FS.compose(FS.canvas(1, 1), proc, p.settings, x.date, x.info, x.logo);
          if (p !== A.cur()) A.release(p);
          cb(null, out);
        }
      });
    });
  };

  function baseName(p) { return String(p.name || 'foto').replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9 _-]/g, '') || 'foto'; }

  /* ---------- unduh ---------- */
  A.exportNow = function () {
    var p = A.cur(), list = A.targets(), opt = S.exportOpt, files = [], i = 0;
    if (!p) return;
    function one() {
      var q;
      if (i >= list.length) { finish(); return; }
      q = list[i++];
      A.renderFull(q, opt.maxSide, function (err, cv) {
        var enc;
        if (err) { FS.toast(err.message, 4000); one(); return; }
        enc = FS.encode(cv, opt, q.head);
        files.push({ name: baseName(q) + '-filmsim.' + enc.ext, bytes: enc.bytes, mime: enc.mime });
        setTimeout(one, 0);
      }, 'Foto ' + i + ' dari ' + list.length + '...');
    }
    function finish() {
      var k, zipBytes;
      A.busy(null);
      if (!files.length) return;
      if (files.length === 1) { A.saveFile(FS.makeBlob(files[0].bytes, files[0].mime), files[0].name); return; }
      if (canDownload) {
        zipBytes = FS.zip(files);
        A.saveFile(FS.makeBlob(zipBytes, 'application/zip'), 'film-sim.zip');
        return;
      }
      sequence(0);
    }
    function sequence(n) {
      var f = files[n], url;
      if (!f) return;
      url = FS.objectUrl(FS.makeBlob(f.bytes, f.mime));
      A.saveOverlay(url, f.name, n + 1 < files.length ? function () { sequence(n + 1); } : null, 'Foto berikutnya (' + (n + 2) + '/' + files.length + ')');
    }
    one();
  };

  /* ---------- opsi ekspor ---------- */
  A.exportOptionsDialog = function () {
    var o = S.exportOpt, body = h('div', {}), types = [['image/jpeg', 'JPG'], ['image/png', 'PNG']], qWrap, qRow;
    if (FS.supportsWebp) types.push(['image/webp', 'WebP']);
    function save() { FS.store.set('fs-export', o); }
    body.appendChild(ui.title('Format'));
    body.appendChild(ui.seg(types, o.type, function (v) { o.type = v; save(); FS.toggleClass(qWrap, 'hide', v === 'image/png'); qWrap.style.display = v === 'image/png' ? 'none' : 'block'; }));
    body.appendChild(ui.title('Ukuran'));
    body.appendChild(ui.seg([[0, 'Asli'], [2048, '2048 px'], [1080, '1080 px']], o.maxSide, function (v) { o.maxSide = v; save(); }));
    qRow = ui.rows([{ key: 'q', label: 'Kualitas', min: 0.5, max: 1, step: 0.01, digits: 2, value: o.quality, onInput: function (v) { o.quality = v; }, onEnd: save }]);
    qWrap = h('div', { style: { display: o.type === 'image/png' ? 'none' : 'block' } }, [h('div', { className: 'gap' }), qRow]);
    body.appendChild(qWrap);
    body.appendChild(h('div', { className: 'gap' }));
    body.appendChild(ui.toggle('Sertakan data EXIF (JPG)', o.exif, function (v) { o.exif = v; save(); }));
    body.appendChild(ui.toggle('Hapus lokasi GPS', o.removeLocation, function (v) { o.removeLocation = v; save(); }));
    body.appendChild(ui.note('Ukuran "Asli" dibatasi sekitar 2800 px di sisi terpanjang agar aman di memori HP.'));
    ui.modal({ title: 'Opsi unduh', body: body, actions: [{ label: 'Selesai', kind: 'fill' }] });
  };

  /* ---------- kelola foto ---------- */
  A.manageDialog = function () {
    var body = h('div', {}), modal, count;
    function redraw() {
      var chips, rej = 0, i, vis = A.visiblePhotos();
      FS.clear(body);
      for (i = 0; i < S.photos.length; i++) if (S.photos[i].flag === 'reject') rej++;
      body.appendChild(h('div', { className: 'lbl', text: 'Tampilkan' }));
      chips = h('div', { className: 'chips cf' });
      [['all', 'Semua'], ['pick', 'Pilihan'], ['star3', '3+ bintang'], ['reject', 'Ditolak']].forEach(function (f) {
        chips.appendChild(ui.chip(f[1], S.filter === f[0], function () { S.filter = f[0]; A.renderStrip(); redraw(); }));
      });
      body.appendChild(chips);
      body.appendChild(ui.note(vis.length + ' dari ' + S.photos.length + ' foto tampil.'));
      body.appendChild(h('div', {}, [
        ui.btn('Pilih semua', { kind: 'tint', cls: 'half', onclick: function () { var k; for (k = 0; k < S.photos.length; k++) S.checked[S.photos[k].id] = true; S.bulk = true; A.renderStrip(); } }),
        ui.btn('Kosongkan', { kind: 'tint', cls: 'half', onclick: function () { S.checked = {}; A.renderStrip(); } })
      ]));
      body.appendChild(h('div', { className: 'gap' }));
      body.appendChild(ui.btn('Hapus foto ini dari daftar', { kind: 'danger', cls: 'full', icon: 'trash', onclick: function () { modal.close(); if (A.cur()) A.removePhoto(A.cur().id); } }));
      if (rej) {
        body.appendChild(h('div', { className: 'gap' }));
        body.appendChild(ui.btn('Hapus ' + rej + ' foto yang ditolak', { kind: 'danger', cls: 'full', onclick: function () {
          var ids = [], k;
          for (k = 0; k < S.photos.length; k++) if (S.photos[k].flag === 'reject') ids.push(S.photos[k].id);
          modal.close();
          for (k = 0; k < ids.length; k++) A.removePhoto(ids[k]);
        } }));
      }
    }
    modal = ui.modal({ title: 'Kelola foto', body: body, actions: [{ label: 'Selesai', kind: 'fill' }] });
    redraw();
  };

  /* ---------- bagikan dan impor resep ---------- */
  A.shareRecipeDialog = function (r) {
    var pack = { film: 'filmsim-recipe', v: 1, name: r.name, settings: r.settings, lut: null }, lut = r.lut ? A.findLut(r.lut) : null, area, text;
    if (lut) pack.lut = { name: lut.name, size: lut.size, data: FS.bytesToB64(lut.data) };
    text = JSON.stringify(pack);
    area = h('textarea', { className: 'field', rows: 6, readonly: true });
    area.value = text;
    area.style.height = '120px';
    area.addEventListener('focus', function () { try { area.select(); } catch (e) { /* abaikan */ } }, false);
    ui.modal({
      title: 'Bagikan resep',
      body: h('div', {}, [ui.note('Salin teks ini lalu kirim ke temanmu. Dia bisa menempelkannya lewat tombol Impor Resep.' + (lut ? ' LUT ikut tersimpan di dalamnya.' : '')), area]),
      actions: [{ label: 'Tutup' }, canDownload ? { label: 'Simpan file', kind: 'fill', onclick: function (close) { A.saveFile(FS.makeBlob(FS.textToBytes(text), 'application/json'), r.name.replace(/[^A-Za-z0-9 _-]/g, '') + '.json'); close(); } } : { label: 'Pilih semua', kind: 'fill', onclick: function () { area.focus(); try { area.select(); } catch (e) { /* abaikan */ } } }]
    });
  };
  A.importRecipeDialog = function () {
    var area = h('textarea', { className: 'field', rows: 6, placeholder: 'Tempel teks resep di sini' });
    area.style.height = '120px';
    function load(text, close) {
      var pack, r = { name: 'Resep', settings: {}, lut: null }, k, i, l;
      try { pack = JSON.parse(text); } catch (e) { FS.toast('Teks resep tidak valid.', 3500); return; }
      if (!pack || pack.film !== 'filmsim-recipe' || !pack.settings) { FS.toast('Ini bukan resep Film Sim.', 3500); return; }
      r.name = String(pack.name || 'Resep').substring(0, 40);
      for (i = 0; i < FS.TUNABLE.concat(FS.STYLE_KEYS).length; i++) { k = FS.TUNABLE.concat(FS.STYLE_KEYS)[i]; if (pack.settings[k] !== undefined) r.settings[k] = pack.settings[k]; }
      if (pack.lut && pack.lut.data && pack.lut.size) {
        try { l = { name: String(pack.lut.name), size: Number(pack.lut.size), data: FS.b64ToBytes(pack.lut.data) }; if (l.data.length === l.size * l.size * l.size * 3) { A.addLut(l); r.lut = l.name; } } catch (e2) { /* LUT dilewati */ }
      }
      S.recipes.push(r); FS.store.set('fs-recipes', S.recipes); close(); A.rerenderKeepScroll(); FS.toast('Resep "' + r.name + '" ditambahkan.');
    }
    ui.modal({
      title: 'Impor resep', body: h('div', {}, [ui.note('Tempel teks resep dari temanmu, atau pilih file .json.'), area,
        h('div', { style: { marginTop: '8px' } }, [ui.fileBtn('Pilih file .json', { kind: 'plain', cls: 'full', icon: 'fileup', accept: '.json,application/json,text/plain', onFiles: function (files) { var rd = new FileReader(); rd.onload = function () { area.value = String(rd.result); }; rd.readAsText(files[0]); } })])]),
      actions: [{ label: 'Batal' }, { label: 'Impor', kind: 'fill', onclick: function (close) { load(area.value, close); } }]
    });
  };

  /* ---------- LUT dari foto referensi ---------- */
  A.lutFromPhotoDialog = function () {
    var p = A.cur(), body = h('div', {}), ref = null, name = h('input', { type: 'text', className: 'field', placeholder: 'Nama LUT', maxlength: 40 }), info = h('div', { className: 'cprev' }), go, modal;
    body.appendChild(ui.note('Pilih foto referensi yang warnanya kamu suka. Warnanya dipindahkan ke fotomu dalam bentuk LUT yang bisa dipakai lagi.'));
    body.appendChild(ui.fileBtn('Pilih foto referensi', { kind: 'tint', cls: 'full', icon: 'photo', accept: 'image/*', onFiles: function (files) {
      var f = files[0];
      A.busy('Membaca foto referensi...');
      FS.readHead(f, function (head) {
        FS.decode(f, FS.exifRead(head), function (err, res) {
          var cv, s;
          A.busy(null);
          if (err) { FS.toast(err.message, 4000); return; }
          s = 400 / Math.max(res.pyr[0].width, res.pyr[0].height);
          ref = s < 1 ? FS.stepDown(res.pyr[0], res.pyr[0].width * s, res.pyr[0].height * s) : res.pyr[0];
          FS.clear(info); cv = FS.canvas(Math.min(ref.width, 240), Math.round(Math.min(ref.width, 240) * ref.height / ref.width));
          cv.getContext('2d').drawImage(ref, 0, 0, cv.width, cv.height); info.appendChild(cv);
          if (!name.value) name.value = f.name.replace(/\.[^.]*$/, '').substring(0, 30);
          ui.setDisabled(go, false);
        });
      });
    } }));
    body.appendChild(info); body.appendChild(name);
    modal = ui.modal({ title: 'LUT dari foto', body: body, actions: [{ label: 'Batal' }, { label: 'Ekstrak LUT', kind: 'fill', onclick: function (close) {
      var src = null, s, lut, nm;
      if (!ref) return;
      A.busy('Membuat LUT...');
      setTimeout(function () {
        try {
          if (p && p.pyr) { s = 400 / Math.max(p.pyr[0].width, p.pyr[0].height); src = s < 1 ? FS.stepDown(p.pyr[0], p.pyr[0].width * s, p.pyr[0].height * s) : p.pyr[0]; }
          lut = FS.imageToLut(ref, src);
          nm = name.value.replace(/[^A-Za-z0-9 _-]/g, '').replace(/^\s+|\s+$/g, '') || 'LUT referensi';
          lut.name = nm + '.cube';
          A.addLut(lut); A.busy(null); close(); A.applyLut(A.findLut(lut.name)); FS.toast('LUT "' + nm + '" dibuat dan dipakai.');
        } catch (e) { A.busy(null); FS.toast('Gagal membuat LUT: ' + e.message, 4000); }
      }, 30);
    } }] });
    go = modal.card.lastChild.lastChild; ui.setDisabled(go, true);
  };

  /* ---------- kolase ---------- */
  A.collageDialog = function () {
    var list = [], i, q, rendered = [], idx = 0, usable;
    if (S.bulk) { for (i = 0; i < S.photos.length; i++) if (S.checked[S.photos[i].id] && S.photos[i].flag !== 'reject') list.push(S.photos[i]); }
    if (list.length < 2) { list = []; for (i = 0; i < S.photos.length; i++) if (S.photos[i].flag !== 'reject') list.push(S.photos[i]); }
    list = list.slice(0, 20);
    if (list.length < 2) { ui.alert('Kolase', 'Tambahkan minimal dua foto dulu.'); return; }
    function next() {
      if (idx >= list.length) { A.busy(null); open(); return; }
      q = list[idx++];
      A.renderFull(q, 700, function (err, cv) {
        if (!err) rendered.push({ canvas: cv, picked: q.flag === 'pick' });
        setTimeout(next, 0);
      }, 'Menyiapkan foto ' + idx + ' dari ' + list.length + '...');
    }
    function open() {
      var st = { tpl: 'classic', theme: null, count: null, caption: '', date: false }, body = h('div', {}), grid = h('div', { className: 'cthumbs cf' }), opts = h('div', {}), prev = h('div', { className: 'cprev' }), modal, k, thumbs = {};
      function cfg() { var t = FS.TEMPLATES[st.tpl]; return { theme: st.theme && t.themes.indexOf(st.theme) >= 0 ? st.theme : t.themes[0], count: st.count && t.counts.indexOf(st.count) >= 0 ? st.count : t.counts[0], caption: st.caption, date: st.date ? FS.formatDate() : '' }; }
      function drawPrev() {
        var c = FS.drawCollage(rendered, st.tpl, cfg(), 0.12), cv;
        FS.clear(prev); cv = c; cv.style.maxWidth = '100%'; cv.style.maxHeight = '220px'; prev.appendChild(cv);
      }
      function redrawOpts() {
        var t = FS.TEMPLATES[st.tpl], c = cfg(), sw, j;
        FS.clear(opts);
        if (t.counts.length > 1) {
          opts.appendChild(h('div', { className: 'lbl', text: 'Jumlah foto' }));
          var items = []; for (j = 0; j < t.counts.length; j++) items.push([t.counts[j], String(t.counts[j])]);
          opts.appendChild(ui.seg(items, c.count, function (v) { st.count = v; drawPrev(); }));
        }
        opts.appendChild(h('div', { className: 'lbl', text: 'Warna' }));
        sw = h('div', {});
        for (j = 0; j < t.themes.length; j++) (function (id) {
          sw.appendChild(h('span', { className: 'sw-t' + (c.theme === id ? ' on' : ''), title: FS.THEMES[id].label, role: 'button', 'aria-label': FS.THEMES[id].label, style: { backgroundColor: FS.THEMES[id].bg }, onclick: function () { st.theme = id; redrawOpts(); drawPrev(); } }));
        })(t.themes[j]);
        opts.appendChild(sw);
      }
      function drawThumbs() {
        var j, id, cv;
        FS.clear(grid);
        for (j = 0; j < FS.COLLAGE_ORDER.length; j++) (function (tid) {
          var box = h('div', { className: 'ci' }), tile = h('div', { className: 'cthumb' + (st.tpl === tid ? ' on' : ''), onclick: function () { st.tpl = tid; st.theme = null; st.count = null; drawThumbs(); redrawOpts(); drawPrev(); } }, [box, h('div', { className: 'cn', text: FS.TEMPLATES[tid].label })]);
          var tc = FS.drawCollage(rendered, tid, {}, 0.05); box.appendChild(tc); grid.appendChild(tile);
        })(FS.COLLAGE_ORDER[j]);
      }
      var cap = h('input', { type: 'text', className: 'field', placeholder: 'Teks di bagian bawah (opsional)', maxlength: 40 });
      cap.addEventListener('input', FS.debounce(function () { st.caption = cap.value; drawPrev(); }, 250), false);
      body.appendChild(ui.note(rendered.length + ' foto dipakai. Kalau kurang dari jumlah bingkai, foto diulang.'));
      body.appendChild(grid); body.appendChild(opts); body.appendChild(prev); body.appendChild(cap);
      body.appendChild(ui.toggle('Tanggal', false, function (v) { st.date = v; drawPrev(); }));
      drawThumbs(); redrawOpts(); drawPrev();
      modal = ui.modal({ title: 'Photostrip dan kolase', body: body, actions: [{ label: 'Tutup' }, { label: 'Unduh', kind: 'fill', onclick: function (close) {
        A.busy('Membuat kolase...');
        setTimeout(function () {
          var big = FS.drawCollage(rendered, st.tpl, cfg(), FS.isBB10 ? 0.5 : 0.75), enc = FS.encode(big, { type: 'image/jpeg', maxSide: 0, quality: 0.9, exif: false }, null);
          A.busy(null); close(); A.saveFile(FS.makeBlob(enc.bytes, enc.mime), 'kolase-filmsim.' + enc.ext);
        }, 30);
      } }] });
    }
    next();
  };

  /* ---------- bilah atas, kondisi kosong, alat di atas foto ---------- */
  function iconFile(icon, label, onFiles) {
    var input = h('input', { type: 'file', className: 'file-cover', accept: 'image/*', multiple: true });
    var el = h('label', { className: 'ibtn', title: label, 'aria-label': label }, [h('i', { html: FS.icon(icon, 24) }), input]);
    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files || []);
      try { input.value = ''; } catch (e) { /* abaikan */ }
      if (files.length) onFiles(files);
    }, false);
    return el;
  }
  function ibtn(id, icon, label, onclick) {
    return h('button', { type: 'button', id: id, className: 'ibtn', title: label, 'aria-label': label, html: FS.icon(icon, 24), onclick: onclick });
  }

  function buildChrome() {
    var top = $('top'), exportBtn, collageBtn, tools = $('stageTools');
    top.appendChild(h('div', { className: 'tb-l' }, [ibtn('btnUndo', 'undo', 'Urungkan', A.undo), ibtn('btnRedo', 'redo', 'Ulangi', A.redo)]));
    collageBtn = ibtn('btnCollage', 'layout', 'Kolase', A.collageDialog); collageBtn.style.display = 'none';
    exportBtn = h('button', { type: 'button', id: 'btnExport', className: 'pill', html: FS.icon('download', 18) + 'Unduh', onclick: A.exportNow });
    top.appendChild(h('div', { className: 'tb-r' }, [collageBtn, ibtn('btnOpts', 'sliders', 'Opsi unduh', A.exportOptionsDialog), iconFile('plus', 'Tambah foto', A.addFiles), exportBtn]));
    exportBtn.setAttribute('disabled', '');

    $('empty').appendChild(h('div', { className: 'e-in' }, [
      h('div', { style: { width: '72px', height: '72px', margin: '0 auto 14px', borderRadius: '16px', overflow: 'hidden' }, html: FS.rollSvg('portra') }),
      h('h1', { text: 'Film Sim' }),
      h('p', { text: 'Beri fotomu tampilan film Kodak, Fuji, digicam, dan gaya Jepang. Foto diproses di perangkat ini, tidak diunggah ke mana pun.' }),
      ui.fileBtn('Pilih Foto', { kind: 'fill', icon: 'photo', accept: 'image/*', multiple: true, onFiles: A.addFiles })
    ]));

    var hb = h('button', { type: 'button', className: 'sbtn', 'data-pos': 'tl', 'aria-label': 'Histogram', html: FS.icon('hist', 20), onclick: function () {
      S.hist = !S.hist; FS.toggleClass(hb, 'on', S.hist); A.updateStage(); if (S.hist) A.schedule(false);
    } });
    var cb = h('button', { type: 'button', className: 'sbtn', 'data-pos': 'tr', 'aria-label': 'Bandingkan sebelum dan sesudah', html: FS.icon('split', 20), onclick: function () {
      S.compare = !S.compare; FS.toggleClass(cb, 'on', S.compare); A.updateStage(); A.schedule(false);
    } });
    tools.appendChild(hb); tools.appendChild(cb);

    $('grab').onclick = function () { S.panelOpen = !S.panelOpen; A.layout(); };

    // geser garis pembanding sebelum/sesudah
    FS.drag($('viewBox'), {
      start: function (x) { if (!S.compare) return false; var r = $('viewBox').getBoundingClientRect(); S.split = FS.clamp((x - r.left) / r.width, 0.02, 0.98); $('cmp').style.left = (S.split * 100) + '%'; A.drawSplit(); return true; },
      move: function (x) { var r = $('viewBox').getBoundingClientRect(); S.split = FS.clamp((x - r.left) / r.width, 0.02, 0.98); $('cmp').style.left = (S.split * 100) + '%'; A.drawSplit(); },
      end: function () {}
    });
  }

  /* ---------- mulai ---------- */
  function compatOk() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext && c.getContext('2d') && window.FileReader && window.Uint8Array && window.JSON && (window.URL || window.webkitURL));
    } catch (e) { return false; }
  }

  function init() {
    if (!compatOk()) {
      document.body.innerHTML = '<div style="padding:28px;color:#fff;font-family:sans-serif;line-height:1.5"><h2>Browser belum didukung</h2><p>Film Sim butuh canvas, pembaca file, dan JavaScript modern. Coba buka lewat browser lain di perangkatmu.</p></div>';
      return;
    }
    buildChrome();
    if (!A.renderTab) {
      document.body.appendChild(h('div', { style: { position: 'fixed', left: '0', right: '0', top: '60px', zIndex: '99999', padding: '12px', color: '#fff', backgroundColor: '#b00020', font: '14px sans-serif' }, text: 'File js/10-tabs.js tidak termuat atau mengandung error. Buka /js/10-tabs.js di browser untuk memeriksanya.' }));
      return;
    }
    A.renderTab(); A.layout(); A.updateStage(); A.renderCull(); A.updateHistoryButtons();
    FS.onLogosChange = FS.debounce(function () { if (A.cur()) A.schedule(false); }, 200);
    FS.loadLogos();
    FS.detectOrient(function () {});
    window.addEventListener('resize', FS.debounce(function () { A.layout(); }, 120), false);
    window.addEventListener('orientationchange', function () { setTimeout(A.layout, 250); }, false);
    document.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.keyCode === 90) { if (e.shiftKey) A.redo(); else A.undo(); e.preventDefault(); }
    }, false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, false); else init();
})();