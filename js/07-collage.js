/* Film Sim BB10 - photostrip dan kolase. Ukuran memakai "piksel logis"; scale hanya mengecilkan hasil (untuk thumbnail templat). */
(function () {
  'use strict';
  var FS = window.FS;

  var THEMES = {
    cream: { label: 'Krem', bg: '#f7f4ee', ink: '#2b2622', accent: ['#e8553d', '#f2b134', '#3a8f85'] },
    white: { label: 'Putih', bg: '#ffffff', ink: '#1d1d1f', accent: ['#e8553d', '#f2b134', '#3a8f85'] },
    black: { label: 'Hitam', bg: '#0d0d0d', ink: '#f2efe6', accent: ['#f0a030', '#e8553d', '#f2efe6'] },
    yellow: { label: 'Kuning', bg: '#ffd23f', ink: '#2b2622', accent: ['#ff7a59', '#ffffff', '#7a5cff'] },
    blue: { label: 'Biru', bg: '#4a7cff', ink: '#ffffff', accent: ['#ffd23f', '#ff7aa8', '#ffffff'] },
    purple: { label: 'Ungu', bg: '#b36bff', ink: '#ffffff', accent: ['#ffd23f', '#ff7aa8', '#ffffff'] },
    pink: { label: 'Pink', bg: '#ffd6e4', ink: '#7a2e4a', accent: ['#ff7aa8', '#ffffff', '#f2b134'] },
    green: { label: 'Hijau', bg: '#cfeccb', ink: '#2f5d3a', accent: ['#ffffff', '#ff9bb8', '#f2b134'] },
    sky: { label: 'Langit', bg: '#cfe6fb', ink: '#2c4f7a', accent: ['#ffd23f', '#ff9bb8', '#ffffff'] },
    peach: { label: 'Persik', bg: '#ffe2cc', ink: '#7a4a2e', accent: ['#ff9b6a', '#ffffff', '#7ac4a8'] }
  };

  var TEMPLATES = {
    classic: { label: 'Klasik', counts: [4, 3], cols: 1, frame: [1000, 760], pad: 70, gap: 50, top: 70, bottom: 230, shape: 'rect', border: 0, themes: ['cream', 'black', 'pink', 'sky'] },
    film: { label: 'Rol Film', counts: [4, 3], cols: 1, frame: [900, 680], pad: 150, gap: 90, top: 120, bottom: 150, shape: 'rect', border: 0, decor: 'film', themes: ['black', 'cream'] },
    thin: { label: 'Bingkai Tipis', counts: [3, 4], cols: 1, frame: [1000, 760], pad: 60, gap: 60, top: 60, bottom: 230, shape: 'rect', border: 8, themes: ['white', 'cream', 'black'] },
    booth: { label: 'Photobooth', counts: [4, 3], cols: 1, frame: [940, 700], pad: 90, gap: 70, top: 90, bottom: 250, shape: 'round', border: 10, decor: 'stickers', stickers: ['smiley', 'star', 'sparkle', 'heart'], themes: ['yellow', 'blue', 'purple'] },
    heart: { label: 'Hati', counts: [4, 3], cols: 1, frame: [860, 780], pad: 110, gap: 40, top: 90, bottom: 220, shape: 'heart', border: 0, decor: 'stickers', stickers: ['heart', 'sparkle'], themes: ['pink', 'green', 'sky'] },
    bunting: { label: 'Bendera Pesta', counts: [3, 4], cols: 1, frame: [940, 700], pad: 100, gap: 60, top: 260, bottom: 240, shape: 'round', border: 0, decor: 'bunting', themes: ['sky', 'peach', 'green'] },
    bloom: { label: 'Bunga', counts: [3, 4], cols: 1, frame: [820, 820], pad: 110, gap: 50, top: 90, bottom: 230, shape: 'circle', border: 0, decor: 'stickers', stickers: ['flower', 'sparkle', 'flower'], themes: ['green', 'pink', 'peach'] },
    wide: { label: 'Memanjang', counts: [4, 3], cols: 'n', frame: [700, 900], pad: 70, gap: 40, top: 70, bottom: 190, shape: 'rect', border: 0, themes: ['cream', 'black', 'white'] },
    contact: { label: 'Contact Sheet', counts: [12, 20, 8], cols: 4, frame: [520, 347], pad: 60, gap: 50, top: 150, bottom: 70, shape: 'rect', border: 0, decor: 'contact', noRepeat: true, themes: ['black', 'cream'] },
    grid: { label: 'Kisi 2x2', counts: [4], cols: 2, frame: [1100, 1100], pad: 60, gap: 40, top: 60, bottom: 200, shape: 'rect', border: 0, themes: ['cream', 'black', 'pink'] },
    duo: { label: 'Berdua', counts: [2], cols: 2, frame: [1000, 1400], pad: 60, gap: 40, top: 60, bottom: 200, shape: 'rect', border: 0, themes: ['cream', 'black', 'sky'] }
  };
  FS.COLLAGE_ORDER = ['classic', 'film', 'thin', 'booth', 'heart', 'bunting', 'bloom', 'wide', 'contact', 'grid', 'duo'];
  FS.THEMES = THEMES; FS.TEMPLATES = TEMPLATES;

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  FS.formatDate = function (d) { d = d || new Date(); return FS.pad2(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };

  var ROUNDED = '"Slate Pro", "Nunito", "Trebuchet MS", Arial, sans-serif', PLAIN = '"Slate Pro", Helvetica, Arial, sans-serif', MONO = '"Courier New", Courier, monospace';

  function layoutOf(t, n) {
    var cols = t.cols === 'n' ? n : t.cols, rows = Math.ceil(n / cols), w = t.frame[0], h = t.frame[1], rects = [], i;
    for (i = 0; i < n; i++) rects.push({ x: t.pad + (i % cols) * (w + t.gap), y: t.top + Math.floor(i / cols) * (h + t.gap), w: w, h: h });
    return { width: t.pad * 2 + cols * w + (cols - 1) * t.gap, height: t.top + rows * h + (rows - 1) * t.gap + t.bottom, rects: rects };
  }

  /* ---------- bentuk ---------- */
  function heartPath(ctx, x, y, w, h) {
    function p(u, v) { return [x + u * w, y + v * h]; }
    function bez(a, b, c) { var A = p(a[0], a[1]), B = p(b[0], b[1]), C = p(c[0], c[1]); ctx.bezierCurveTo(A[0], A[1], B[0], B[1], C[0], C[1]); }
    var s = p(0.5, 0.26);
    ctx.moveTo(s[0], s[1]);
    bez([0.5, 0.08], [0.38, 0], [0.25, 0]); bez([0.1, 0], [0, 0.12], [0, 0.3]); bez([0, 0.56], [0.3, 0.76], [0.5, 1]);
    bez([0.7, 0.76], [1, 0.56], [1, 0.3]); bez([1, 0.12], [0.9, 0], [0.75, 0]); bez([0.62, 0], [0.5, 0.08], [0.5, 0.26]);
    ctx.closePath();
  }
  function shapePath(ctx, shape, x, y, w, h) {
    ctx.beginPath();
    if (shape === 'heart') heartPath(ctx, x, y, w, h);
    else if (shape === 'circle') FS.ellipse(ctx, x + w / 2, y + h / 2, w / 2, h / 2);
    else if (shape === 'round') FS.roundRect(ctx, x, y, w, h, Math.min(w, h) * 0.08);
    else ctx.rect(x, y, w, h);
  }

  /* ---------- stiker ---------- */
  function star(ctx, cx, cy, r, points, inner) {
    var i, radius, angle;
    points = points || 5; inner = inner || 0.45;
    ctx.beginPath();
    for (i = 0; i < points * 2; i++) {
      radius = i % 2 ? r * inner : r; angle = -Math.PI / 2 + i * Math.PI / points;
      if (i) ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      else ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    }
    ctx.closePath();
  }
  function sparkle(ctx, cx, cy, r) {
    ctx.beginPath(); ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx, cy, cx + r, cy); ctx.quadraticCurveTo(cx, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx, cy, cx - r, cy); ctx.quadraticCurveTo(cx, cy, cx, cy - r);
    ctx.closePath();
  }
  function sticker(ctx, kind, cx, cy, r, theme, index) {
    var fill = theme.accent[index % theme.accent.length], i, dx, angle, eyes = [-0.35, 0.35];
    ctx.save();
    ctx.lineWidth = Math.max(4, r * 0.08); ctx.strokeStyle = theme.ink; ctx.lineJoin = 'round';
    if (kind === 'smiley') {
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = theme.ink;
      for (i = 0; i < 2; i++) { ctx.beginPath(); FS.ellipse(ctx, cx + eyes[i] * r, cy - r * 0.2, r * 0.09, r * 0.15); ctx.fill(); }
      ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy + r * 0.05, r * 0.55, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (kind === 'star') { ctx.fillStyle = fill; star(ctx, cx, cy, r); ctx.fill(); ctx.stroke(); }
    else if (kind === 'sparkle') { ctx.fillStyle = fill; sparkle(ctx, cx, cy, r); ctx.fill(); ctx.stroke(); }
    else if (kind === 'heart') { ctx.fillStyle = fill; ctx.beginPath(); heartPath(ctx, cx - r, cy - r * 0.9, r * 2, r * 1.8); ctx.fill(); ctx.stroke(); }
    else if (kind === 'flower') {
      ctx.fillStyle = fill;
      for (i = 0; i < 6; i++) {
        angle = i * Math.PI / 3;
        ctx.beginPath(); ctx.arc(cx + Math.cos(angle) * r * 0.55, cy + Math.sin(angle) * r * 0.55, r * 0.42, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- teks ---------- */
  function fitText(ctx, text, x, y, maxWidth, size, weight, family) {
    var width;
    ctx.font = weight + ' ' + size + 'px ' + family;
    width = ctx.measureText(text).width;
    if (width > maxWidth) ctx.font = weight + ' ' + Math.floor(size * maxWidth / width) + 'px ' + family;
    ctx.fillText(text, x, y);
  }
  function footer(ctx, t, theme, width, height, caption, date) {
    var maxWidth, centerY, playful, family, weight;
    if (!caption && !date) return;
    ctx.fillStyle = theme.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    maxWidth = width - t.pad * 2; centerY = height - t.bottom / 2;
    playful = t.decor === 'stickers' || t.decor === 'bunting';
    family = playful ? ROUNDED : PLAIN; weight = playful ? 800 : 600;
    if (caption && date) { fitText(ctx, caption, width / 2, centerY - 28, maxWidth, 74, weight, family); fitText(ctx, date, width / 2, centerY + 52, maxWidth, 40, 500, MONO); }
    else if (caption) fitText(ctx, caption, width / 2, centerY, maxWidth, 84, weight, family);
    else fitText(ctx, date, width / 2, centerY, maxWidth, 46, 500, MONO);
  }

  /* ---------- hiasan ---------- */
  function filmDecor(ctx, t, theme, width, height, rects) {
    var y, xs, i;
    ctx.fillStyle = theme.bg === '#0d0d0d' ? '#f2efe6' : '#0d0d0d';
    for (y = 36; y < height - 40; y += 104) {
      xs = [(t.pad - 46) / 2, width - (t.pad - 46) / 2 - 46];
      for (i = 0; i < 2; i++) { ctx.beginPath(); FS.roundRect(ctx, xs[i], y, 46, 64, 12); ctx.fill(); }
    }
    ctx.fillStyle = theme.accent[0]; ctx.textBaseline = 'middle'; ctx.font = '600 34px ' + MONO; ctx.textAlign = 'left';
    ctx.fillText('FILM SIM 400', t.pad, t.top / 2);
    for (i = 0; i < rects.length; i++) {
      ctx.textAlign = 'left'; ctx.fillText('> ' + (i + 1) + 'A', rects[i].x, rects[i].y + rects[i].h + t.gap / 2);
      ctx.textAlign = 'right'; ctx.fillText(String(i + 1), rects[i].x + rects[i].w, rects[i].y + rects[i].h + t.gap / 2);
    }
  }
  function contactDecor(ctx, t, theme, width, rects, photos, options) {
    var i, r;
    ctx.fillStyle = theme.ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    fitText(ctx, ((options.caption || '').replace(/^\s+|\s+$/g, '') || 'CONTACT SHEET').toUpperCase(), t.pad, t.top / 2 - 6, width * 0.6, 64, 700, MONO);
    if (options.date) { ctx.textAlign = 'right'; fitText(ctx, options.date, width - t.pad, t.top / 2 - 6, width * 0.3, 40, 500, MONO); }
    ctx.fillRect(t.pad, t.top - 34, width - t.pad * 2, 3);
    ctx.font = '600 26px ' + MONO; ctx.textAlign = 'left'; ctx.fillStyle = theme.ink;
    for (i = 0; i < rects.length && i < photos.length; i++) ctx.fillText('> ' + (i + 1), rects[i].x, rects[i].y + rects[i].h + 26);
    ctx.save();
    ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85;
    for (i = 0; i < rects.length; i++) {
      r = rects[i];
      if (!photos[i] || !photos[i].picked) continue;
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.rotate(-0.04); ctx.scale(r.w / 2 + 18, r.h / 2 + 18);
      ctx.beginPath(); ctx.arc(0, 0, 1, 0.3, 0.3 + Math.PI * 2.08); ctx.restore(); ctx.stroke();
    }
    ctx.restore();
  }
  function buntingDecor(ctx, theme, width) {
    var sag = 70, y0 = 70, flags = 9, i, u, x, y;
    ctx.strokeStyle = theme.ink; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, y0); ctx.quadraticCurveTo(width / 2, y0 + sag * 2, width, y0); ctx.stroke();
    for (i = 0; i < flags; i++) {
      u = (i + 0.5) / flags; x = u * width; y = y0 + 2 * sag * u * (1 - u) * 2;
      ctx.fillStyle = theme.accent[i % theme.accent.length];
      ctx.beginPath(); ctx.moveTo(x - 52, y - 8); ctx.lineTo(x + 52, y - 8); ctx.lineTo(x, y + 112); ctx.closePath(); ctx.fill();
    }
  }
  function stickersDecor(ctx, t, theme, rects) {
    var size = Math.min(t.frame[0], t.frame[1]) * 0.12, i, right;
    for (i = 0; i < rects.length; i++) {
      right = i % 2 === 1;
      sticker(ctx, t.stickers[i % t.stickers.length], right ? rects[i].x + rects[i].w - size * 0.2 : rects[i].x + size * 0.2, rects[i].y + size * 0.55, size, theme, i);
    }
  }

  // photos: [{ canvas|width/height drawable, picked }] (diulang kalau kurang dari jumlah bingkai)
  FS.drawCollage = function (photos, templateId, options, scale) {
    options = options || {}; scale = scale || 1;
    var t = TEMPLATES[templateId] || TEMPLATES.classic, theme = THEMES[t.themes.indexOf(options.theme) >= 0 ? options.theme : t.themes[0]];
    var n = t.counts.indexOf(options.count) >= 0 ? options.count : t.counts[0], L = layoutOf(t, n), cv = FS.canvas(L.width * scale, L.height * scale), ctx = cv.getContext('2d');
    var i, r, ph, k, w, h, src;
    ctx.scale(scale, scale);
    ctx.fillStyle = theme.bg; ctx.fillRect(0, 0, L.width, L.height);
    if (t.decor === 'bunting') buntingDecor(ctx, theme, L.width);
    if (t.decor === 'film') filmDecor(ctx, t, theme, L.width, L.height, L.rects);
    for (i = 0; i < L.rects.length; i++) {
      r = L.rects[i];
      if (t.noRepeat && i >= photos.length) { ctx.fillStyle = 'rgba(128,128,128,0.18)'; ctx.fillRect(r.x, r.y, r.w, r.h); continue; }
      ph = photos[i % photos.length]; src = ph.canvas;
      ctx.save(); shapePath(ctx, t.shape, r.x, r.y, r.w, r.h); ctx.clip();
      k = Math.max(r.w / src.width, r.h / src.height); w = r.w / k; h = r.h / k;
      ctx.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, r.x, r.y, r.w, r.h);
      ctx.restore();
      if (t.border) { shapePath(ctx, t.shape, r.x, r.y, r.w, r.h); ctx.lineWidth = t.border; ctx.strokeStyle = theme.ink; ctx.stroke(); }
    }
    if (t.decor === 'stickers') stickersDecor(ctx, t, theme, L.rects);
    if (t.decor === 'contact') {
      var flat = [];
      for (i = 0; i < photos.length; i++) flat.push({ picked: photos[i].picked });
      contactDecor(ctx, t, theme, L.width, L.rects, flat, options);
    } else footer(ctx, t, theme, L.width, L.height, (options.caption || '').replace(/^\s+|\s+$/g, ''), options.date);
    return cv;
  };
})();
