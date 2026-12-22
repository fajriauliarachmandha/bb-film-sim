/* Film Sim BB10 - lima tab panel: Film Sim, Atur, Warna, Potong, Gaya. */
(function () {
  'use strict';
  var FS = window.FS, h = FS.h, ui = FS.ui, $ = FS.$, A = FS.app, S = A.S;

  var TABS = [['film', 'Film Sim'], ['style', 'Gaya']];
  var tabsBuilt = false;

  function none(c) { c.appendChild(h('div', { className: 'empty-note', text: 'Tambahkan foto dulu untuk memakai pengaturan ini.' })); }

  /* ---------- kerangka tab ---------- */
  A.renderTab = function () {
    var c = $('content'), p = A.cur(), box = $('tabs');
    if (!tabsBuilt) {
      box.appendChild(ui.seg(TABS, S.tab, function (v) { S.tab = v; A.renderTab(); A.buildOverlay(); }));
      tabsBuilt = true;
    }
    FS.clear(c);
    if (!p) { none(c); return; }
    if (S.tab === 'film') filmTab(c, p);
    else styleTab(c, p);
    c.scrollTop = 0;
    A.buildOverlay();
  };
  function rerenderKeepScroll() {
    var c = $('content'), t = c.scrollTop;
    A.renderTab(); c.scrollTop = t;
  }
  A.rerenderKeepScroll = rerenderKeepScroll;

  /* ---------- tab Film Sim ---------- */
  function pickKeys(s, keys) { var o = {}, i; for (i = 0; i < keys.length; i++) o[keys[i]] = FS.clone(s[keys[i]]); return o; }

  function applyPreset(id) {
    A.edit(function (p) {
      p.settings = A.keepStyle(A.settingsFrom(A.getPreset(id)), p.settings);
      p.settings.intensity = 1; p.lut = null; p.presetId = id;
    }, false);
    rerenderKeepScroll();
  }
  function applyLut(lut) {
    A.edit(function (p) {
      p.settings = A.keepStyle(A.settingsFrom(A.getPreset('original')), p.settings);
      p.lut = lut; p.presetId = 'original';
    }, false);
    rerenderKeepScroll();
  }
  function tile(label, selected, content, onclick, extra) {
    var t = h('div', { className: 'tile' + (selected ? ' on' : ''), role: 'button', 'aria-label': label, onclick: onclick }, [h('div', { className: 'tile-i' }, content), h('div', { className: 'tile-n', text: label })]);
    if (extra) t.appendChild(extra);
    return t;
  }

  function filmTab(c, p) {
    var tiles = h('div', { className: 'tiles' }), i, pr, key, cv, wrap, recipes, ltiles, lut;
    c.appendChild(ui.title('Film Simulation'));
    for (i = 0; i < FS.PRESETS.length; i++) (function (pre) {
      var k = 'p:' + pre.id, cvs = A.thumbFor(k), ov = S.overrides[pre.id];
      tiles.appendChild(tile(pre.name, !p.lut && p.presetId === pre.id, [h('span', { html: FS.rollSvg(pre.id) }), cvs], function () { applyPreset(pre.id); }));
    })(FS.PRESETS[i]);
    c.appendChild(tiles);

    /* resep */
    c.appendChild(ui.title('Resep Saya'));
    recipes = h('div', { className: 'recipes' });
    if (!S.recipes.length) recipes.appendChild(h('div', { className: 'empty-note', text: 'Belum ada resep. Atur foto sesukamu, lalu simpan sebagai resep.' }));
    for (i = 0; i < S.recipes.length; i++) (function (r, index) {
      recipes.appendChild(h('div', { className: 'recipe' }, [
        h('span', { className: 'rn', text: r.name, onclick: function () { applyRecipe(r); } }),
        h('span', { className: 'ri s', html: FS.icon('share', 18), 'aria-label': 'Bagikan resep', onclick: function () { A.shareRecipeDialog(r); } }),
        h('span', { className: 'ri', html: FS.icon('x', 18), 'aria-label': 'Hapus resep', onclick: function () { S.recipes.splice(index, 1); FS.store.set('fs-recipes', S.recipes); rerenderKeepScroll(); } })
      ]));
    })(S.recipes[i], i);
    c.appendChild(recipes);
    c.appendChild(h('div', {}, [
      ui.btn('Simpan', { kind: 'tint', cls: 'half', icon: 'bookmark', onclick: saveRecipe }),
      ui.btn('Impor', { kind: 'tint', cls: 'half', icon: 'fileup', onclick: function () { A.importRecipeDialog(); } })
    ]));

    /* LUT */
    c.appendChild(ui.title('LUT Saya'));
    ltiles = h('div', { className: 'tiles' });
    for (i = 0; i < S.luts.length; i++) (function (l) {
      var x = h('span', { className: 'tile-x', html: FS.icon('x', 14), 'aria-label': 'Hapus LUT', onclick: function (e) {
        e.stopPropagation();
        var k, ph;
        for (k = 0; k < S.luts.length; k++) if (S.luts[k] === l) S.luts.splice(k, 1, null);
        S.luts = S.luts.filter(function (z) { return z; });
        for (k = 0; k < S.photos.length; k++) if (S.photos[k].lut === l) S.photos[k].lut = null;
        A.saveLuts(); A.buildThumbs(); A.schedule(false); rerenderKeepScroll();
      } });
      ltiles.appendChild(tile(FS.lutLabel(l), p.lut === l, [h('span', { html: FS.rollSvg('lut') }), A.thumbFor('l:' + l.name)], function () { applyLut(l); }, x));
    })(S.luts[i]);
    if (!S.luts.length) c.appendChild(h('div', { className: 'empty-note', text: 'LUT adalah file .cube dari editor foto. Impor sekali, tersimpan di browser ini.' }));
    c.appendChild(ltiles);
    c.appendChild(h('div', {}, [
      ui.fileBtn('Impor .cube', { kind: 'tint', cls: 'half', icon: 'fileup', accept: '.cube,text/plain', onFiles: importLuts }),
      ui.btn('Dari Foto', { kind: 'tint', cls: 'half', icon: 'wand', onclick: function () { A.lutFromPhotoDialog(); } })
    ]));
    if (p.lut) c.appendChild(h('div', { style: { marginTop: '8px' } }, [ui.btn('Unduh LUT ini (.cube)', { kind: 'plain', cls: 'full', icon: 'download', onclick: function () { A.saveFile(FS.makeBlob(FS.textToBytes(FS.toCube(p.lut)), 'text/plain'), FS.lutLabel(p.lut).replace(/[^A-Za-z0-9 _-]/g, '') + '.cube'); } })]));
  }

  function importLuts(files) {
    var i = 0, added = 0, last = null;
    function next() {
      var f, reader;
      if (i >= files.length) {
        if (added) { A.saveLuts(); A.buildThumbs(); FS.toast(added + ' LUT ditambahkan.'); if (last) applyLut(last); else rerenderKeepScroll(); }
        return;
      }
      f = files[i++];
      if (/^\._/.test(f.name)) { FS.toast('"' + f.name + '" adalah file metadata macOS. Pilih file .cube aslinya.', 4500); next(); return; }
      reader = new FileReader();
      reader.onload = function () {
        var lut;
        try {
          lut = FS.parseCube(String(reader.result)); lut.name = f.name.replace(/\.cube$/i, '') + '.cube';
          S.luts = S.luts.filter(function (z) { return z.name !== lut.name; }); S.luts.push(lut); added++; last = lut;
        } catch (e) { FS.toast(f.name + ': ' + e.message, 5000); }
        next();
      };
      reader.onerror = function () { FS.toast('Gagal membaca ' + f.name, 3500); next(); };
      reader.readAsText(f);
    }
    next();
  }
  A.addLut = function (lut) {
    S.luts = S.luts.filter(function (z) { return z.name !== lut.name; }); S.luts.push(lut); A.saveLuts(); A.buildThumbs();
  };
  A.applyLut = applyLut;

  /* resep */
  function saveRecipe() {
    var p = A.cur();
    ui.prompt('Nama resep', '', function (name) {
      var r = { name: name, settings: pickKeys(p.settings, FS.TUNABLE.concat(FS.STYLE_KEYS)), lut: p.lut ? p.lut.name : null };
      S.recipes.push(r); FS.store.set('fs-recipes', S.recipes); rerenderKeepScroll(); FS.toast('Resep "' + name + '" tersimpan.');
    });
  }
  function applyRecipe(r) {
    var lut = r.lut ? A.findLut(r.lut) : null;
    if (r.lut && !lut) FS.toast('LUT "' + r.lut + '" belum ada di browser ini. Impor dulu.', 4000);
    A.edit(function (p) {
      var base = A.settingsFrom(A.getPreset('original')), k;
      for (k in r.settings) if (r.settings.hasOwnProperty(k)) base[k] = FS.clone(r.settings[k]);
      base.intensity = 1; p.settings = base; p.lut = lut; p.presetId = 'original';
    }, false);
    rerenderKeepScroll();
  }
  A.pickKeys = pickKeys;

  /* ---------- tab Gaya ---------- */
  function styleTab(c, p) {
    var s = p.settings, i;

    c.appendChild(ui.title('Bingkai'));
    c.appendChild(ui.seg(FS.FRAMES, s.frame, function (v) { A.edit(function (q) { q.settings.frame = v; }, false); rerenderKeepScroll(); }));
    c.appendChild(h('div', { className: 'gap' }));
    c.appendChild(ui.toggle('Cap tanggal', s.stamp, function (v) { A.edit(function (q) { q.settings.stamp = v; }, false); }));

    if (s.frame === 'info') {
      c.appendChild(ui.title('Keterangan foto'));
      c.appendChild(ui.note('Kosong berarti diambil dari data EXIF foto.'));
      for (i = 0; i < FS.INFO_FIELDS.length; i++) (function (f) {
        var inp = h('input', { type: 'text', className: 'field', value: s.info[f[0]] || '', placeholder: f[2], maxlength: 40 });
        inp.addEventListener('input', function () { var v = inp.value; A.edit(function (q) { q.settings.info[f[0]] = v; }, true); }, false);
        inp.addEventListener('change', function () { A.schedule(false); }, false);
        c.appendChild(h('div', { className: 'lbl', text: f[1] }));
        c.appendChild(inp);
      })(FS.INFO_FIELDS[i]);

      c.appendChild(h('div', { className: 'gap' }));
      c.appendChild(ui.toggle('Logo BlackBerry', s.logo !== 'none', function (v) { A.edit(function (q) { q.settings.logo = v ? 'auto' : 'none'; }, false); }));
    }
  }
})();
