/* Film Sim BB10 - data: preset, daftar slider, logo. Semua angka preset adalah pendekatan "gaya", bukan profil resmi merek mana pun. */
(function () {
  'use strict';
  var FS = window.FS;

  var base = {
    exposure: 0, contrast: 0, saturation: 1, temp: 0, tint: 0, fade: 0,
    shadow: [0, 0, 0], highlight: [0, 0, 0],
    mono: 0, mix: [0.3, 0.59, 0.11], grain: 0, vignette: 0,
    halation: 0, leak: 0, bloom: 0, cloudy: 0,
    push: 0, sharpen: 0, clarity: 0,
    leakX: 0, leakY: 0.3, leakSize: 0.75, leakColor: [1, 0.38, 0.08],
    curve: [0, 0.25, 0.5, 0.75, 1],
    hsl: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]],
    stamp: false, frame: 'none', logo: 'auto',
    info: { model: '', focal: '', aperture: '', shutter: '', iso: '' }
  };

  function make(id, name, values) {
    var p = FS.extend(FS.clone(base), FS.clone(values));
    p.id = id; p.name = name;
    return p;
  }

  FS.TUNABLE = ['exposure', 'contrast', 'saturation', 'temp', 'tint', 'fade', 'shadow', 'highlight', 'mono', 'mix',
    'grain', 'vignette', 'halation', 'bloom', 'cloudy', 'push', 'sharpen', 'clarity', 'leak', 'leakX', 'leakY',
    'leakSize', 'leakColor', 'curve', 'hsl'];
  FS.STYLE_KEYS = ['frame', 'stamp', 'info', 'logo'];

  FS.PRESETS = [
    make('original', 'Original', {}),
    make('portra', 'Kodak Portra 400', { exposure: 0.12, contrast: -0.1, saturation: 0.92, temp: 0.12, fade: 0.04, shadow: [0, 0.01, 0.02], highlight: [0.04, 0.015, -0.02], grain: 0.25 }),
    make('gold', 'Kodak Gold 200', { exposure: 0.08, contrast: 0.12, saturation: 1.12, temp: 0.28, tint: 0.03, fade: 0.03, shadow: [0.02, 0.005, -0.02], highlight: [0.05, 0.025, -0.04], grain: 0.3, vignette: 0.15 }),
    make('ektar', 'Kodak Ektar 100', { contrast: 0.25, saturation: 1.3, temp: 0.06, shadow: [-0.01, 0, 0.02], grain: 0.1 }),
    make('superia', 'Fuji Superia 400', { contrast: 0.12, saturation: 1.05, temp: -0.08, tint: -0.08, fade: 0.03, shadow: [-0.02, 0.025, 0.02], grain: 0.35 }),
    make('pro400h', 'Fuji Pro 400H', { exposure: 0.2, contrast: -0.18, saturation: 0.82, temp: -0.08, tint: -0.04, fade: 0.06, shadow: [-0.01, 0.02, 0.03], highlight: [0.01, 0.01, 0], grain: 0.2 }),
    make('velvia', 'Fuji Velvia 50', { exposure: -0.05, contrast: 0.35, saturation: 1.45, tint: 0.05, shadow: [0.01, -0.01, 0.03], grain: 0.08, vignette: 0.2 }),
    make('chrome', 'Fuji Classic Chrome', { contrast: 0.2, saturation: 0.72, temp: -0.03, fade: 0.02, shadow: [-0.015, 0.005, 0.025], highlight: [0.02, 0.01, -0.015], grain: 0.15 }),
    make('cinestill', 'CineStill 800T', { contrast: 0.1, saturation: 1.05, temp: -0.35, tint: 0.03, fade: 0.04, shadow: [-0.02, 0.01, 0.05], highlight: [0.05, 0, -0.01], grain: 0.5, vignette: 0.2, halation: 0.6 }),
    make('trix', 'Kodak Tri-X 400 (B&W)', { mono: 1, contrast: 0.35, grain: 0.6, vignette: 0.2, mix: [0.35, 0.5, 0.15] }),
    make('acros', 'Fuji Acros 100 (B&W)', { mono: 1, contrast: 0.2, grain: 0.15, mix: [0.25, 0.65, 0.1] }),
    make('hp5', 'Ilford HP5 Plus 400 (B&W)', { mono: 1, contrast: 0.22, grain: 0.55, vignette: 0.12, mix: [0.3, 0.55, 0.15], curve: [0, 0.23, 0.5, 0.77, 1] }),
    make('delta3200', 'Ilford Delta 3200 (B&W)', { mono: 1, contrast: 0.3, grain: 0.8, vignette: 0.25, fade: 0.03, push: 1, bloom: 0.15, mix: [0.32, 0.55, 0.13] }),
    make('tmax', 'Kodak T-Max 100 (B&W)', { mono: 1, contrast: 0.2, grain: 0.12, sharpen: 0.3, mix: [0.33, 0.55, 0.12] }),
    make('streetnoir', 'Street Noir (B&W)', { mono: 1, exposure: -0.15, contrast: 0.45, grain: 0.6, vignette: 0.3, mix: [0.45, 0.45, 0.1], curve: [0, 0.18, 0.5, 0.82, 1], clarity: 0.3 }),
    make('arebure', 'Are-Bure-Boke (B&W)', { mono: 1, exposure: -0.05, contrast: 0.6, grain: 0.9, vignette: 0.35, push: 1.5, bloom: 0.35, mix: [0.5, 0.4, 0.1], curve: [0, 0.14, 0.5, 0.88, 1] }),
    make('ixus', 'Canon IXUS CCD', { exposure: 0.1, contrast: 0.18, saturation: 1.18, temp: 0.05, shadow: [0, 0.01, 0.03], highlight: [0.03, 0.02, 0], grain: 0.12, vignette: 0.08 }),
    make('finepix', 'Fujifilm FinePix CCD', { exposure: 0.05, contrast: 0.2, saturation: 1.22, temp: -0.05, tint: -0.03, shadow: [-0.01, 0.015, 0.03], grain: 0.1 }),
    make('cybershot', 'Sony Cyber-shot', { exposure: 0.15, contrast: 0.15, saturation: 1.1, temp: -0.12, fade: 0.02, shadow: [-0.01, 0, 0.03], highlight: [0, 0.01, 0.03], grain: 0.1 }),
    make('exilim', 'Casio Exilim', { exposure: 0.25, contrast: 0.25, saturation: 1.05, temp: 0.08, highlight: [0.02, 0.02, 0.01], vignette: 0.1, grain: 0.1 }),
    make('coolpix', 'Nikon Coolpix', { exposure: 0.05, contrast: 0.1, saturation: 1.1, temp: 0.12, tint: 0.05, fade: 0.03, shadow: [0.01, 0.015, 0], grain: 0.15 }),
    make('easyshare', 'Kodak EasyShare', { contrast: 0.12, saturation: 1.25, temp: 0.15, tint: 0.02, shadow: [0, 0.015, 0], highlight: [0.03, 0.015, -0.02], grain: 0.15 }),
    make('grpositive', 'Ricoh GR Positive', { exposure: -0.03, contrast: 0.32, saturation: 1.15, temp: -0.02, shadow: [-0.01, 0, 0.02], grain: 0.22, vignette: 0.12 }),
    make('flash', 'Digicam Flash', { exposure: 0.2, contrast: 0.3, saturation: 0.95, temp: -0.02, highlight: [0.02, 0.02, 0.02], vignette: 0.35, grain: 0.18 }),
    make('tokyo', 'Tokyo Airy', { exposure: 0.3, contrast: -0.15, saturation: 0.85, temp: -0.1, tint: -0.03, fade: 0.08, shadow: [0, 0.015, 0.03], highlight: [0.01, 0.015, 0.02], grain: 0.1 }),
    make('kyoto', 'Kyoto Fade', { exposure: 0.1, contrast: -0.05, saturation: 0.8, temp: 0.12, fade: 0.07, shadow: [0, 0.015, 0], highlight: [0.03, 0.02, -0.01], grain: 0.2 }),
    make('shonan', 'Shonan Summer', { exposure: 0.15, contrast: 0.05, saturation: 1.15, temp: -0.15, shadow: [0, 0.02, 0.03], highlight: [0.02, 0.02, 0.02], grain: 0.1 }),
    make('showa', 'Showa Retro', { contrast: 0.05, saturation: 0.85, temp: 0.25, fade: 0.1, shadow: [0.02, 0.01, -0.01], grain: 0.4, vignette: 0.2, leak: 0.25, leakX: 1, leakY: 0.15, leakSize: 0.6 }),
    make('neon', 'Tokyo Night Neon', { contrast: 0.25, saturation: 1.2, temp: -0.2, tint: 0.1, shadow: [0.02, -0.01, 0.05], highlight: [0.03, 0, 0.02], halation: 0.7, grain: 0.35, vignette: 0.2 }),
    make('harajuku', 'Harajuku Pastel', { exposure: 0.25, contrast: -0.2, saturation: 0.9, temp: 0.02, tint: 0.1, fade: 0.08, highlight: [0.03, 0, 0.02], shadow: [0.01, 0, 0.02], grain: 0.08 }),
    make('kanto', 'Kanto Clear', { exposure: 0.08, contrast: 0.03, saturation: 1, temp: -0.04, tint: -0.02, shadow: [0, 0.01, 0.015], grain: 0.1 }),
    make('hokkaido', 'Hokkaido Snow', { exposure: 0.3, contrast: 0.05, saturation: 0.8, temp: -0.2, fade: 0.04, shadow: [0, 0.01, 0.04], highlight: [0, 0.01, 0.03], grain: 0.08 })
  ];

  FS.presetById = function (id) {
    var i;
    for (i = 0; i < FS.PRESETS.length; i++) if (FS.PRESETS[i].id === id) return FS.PRESETS[i];
    return FS.PRESETS[0];
  };

  // [kunci, label, min, max, langkah, digit]
  FS.SLIDERS = [
    ['intensity', 'Kekuatan', 0, 1], ['exposure', 'Exposure', -1, 1], ['contrast', 'Kontras', -0.5, 0.8],
    ['saturation', 'Saturasi', 0, 2], ['temp', 'Suhu warna', -1, 1], ['tint', 'Tint', -1, 1], ['fade', 'Fade', 0, 0.25],
    ['mono', 'Hitam putih', 0, 1], ['sharpen', 'Ketajaman', 0, 1], ['clarity', 'Clarity', -1, 1], ['grain', 'Grain', 0, 1],
    ['push', 'Push / Pull', -2, 2, 0.5, 1], ['vignette', 'Vignette', 0, 1], ['halation', 'Halation', 0, 1],
    ['bloom', 'Bloom', 0, 1], ['cloudy', 'Cloudy', 0, 1], ['leak', 'Intensitas', 0, 1], ['leakSize', 'Ukuran', 0.2, 1.2]
  ];
  FS.SLIDER_GROUPS = {
    intensity: 'basic', exposure: 'basic', contrast: 'basic', saturation: 'basic',
    temp: 'tone', tint: 'tone', fade: 'tone', mono: 'tone',
    sharpen: 'detail', clarity: 'detail', grain: 'detail', push: 'detail',
    vignette: 'light', halation: 'light', bloom: 'light', cloudy: 'light',
    leak: 'leak', leakSize: 'leak'
  };
  FS.ADJ_GROUPS = [['basic', 'Dasar', 'Dasar'], ['tone', 'Nada', 'Nada'], ['detail', 'Detail', 'Detail'], ['light', 'Cahaya', 'Cahaya'], ['leak', 'Leak', 'Light leak']];

  FS.BW_FILTERS = [
    ['Normal', [0.3, 0.59, 0.11]], ['Kuning', [0.45, 0.5, 0.05]], ['Jingga', [0.6, 0.35, 0.05]],
    ['Merah', [0.85, 0.15, 0]], ['Hijau', [0.15, 0.75, 0.1]], ['Biru', [0.1, 0.25, 0.65]]
  ];
  FS.sameVec = function (a, b) {
    var i;
    for (i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 0.001) return false;
    return true;
  };

  FS.LEAK_COLORS = [['Jingga', [1, 0.38, 0.08]], ['Merah', [0.95, 0.12, 0.15]], ['Kuning', [1, 0.8, 0.15]],
    ['Magenta', [0.9, 0.15, 0.55]], ['Biru', [0.2, 0.4, 1]], ['Putih', [1, 0.95, 0.85]]];
  FS.HSL_COLORS = [['Merah', '#ff453a'], ['Jingga', '#ff9f0a'], ['Kuning', '#ffd60a'], ['Hijau', '#30d158'],
    ['Toska', '#40c8e0'], ['Biru', '#0a84ff'], ['Ungu', '#bf5af2'], ['Magenta', '#ff375f']];

  FS.RATIOS = [['original', 'Asli', null], ['1:1', '1:1', 1], ['4:5', '4:5', 4 / 5], ['3:2', '3:2', 3 / 2],
    ['2:3', '2:3', 2 / 3], ['9:16', '9:16', 9 / 16], ['16:9', '16:9', 16 / 9]];
  FS.ratioValue = function (id) {
    var i;
    for (i = 0; i < FS.RATIOS.length; i++) if (FS.RATIOS[i][0] === id) return FS.RATIOS[i][2];
    return null;
  };
  FS.NO_GEOMETRY = { turns: 0, angle: 0, ratio: 'original', zoom: 1, x: 0, y: 0 };
  FS.FRAMES = [['none', 'Tanpa'], ['white', 'Putih'], ['black', 'Hitam'], ['polaroid', 'Instan'], ['info', 'Info']];
  FS.NO_INFO = { model: '', focal: '', aperture: '', shutter: '', iso: '' };
  FS.INFO_FIELDS = [['model', 'Nama pabrikan dan model', 'PENTAX WG-1000'], ['focal', 'Focal length', '5mm'],
    ['aperture', 'Aperture', 'f/3.5'], ['shutter', 'Shutter speed', '1/500s'], ['iso', 'ISO', 'ISO100']];

  FS.LOGOS = [{ id: 'blackberry', name: 'BlackBerry', url: 'assets/logos/blackberry.svg' }];
  // logo bingkai selalu BlackBerry, kecuali dimatikan
  FS.detectLogo = function () { return 'blackberry'; };

  // ikon rol film untuk thumbnail sebelum ada foto
  var ROLLS = {
    original: ['#8e8e93', '-'], portra: ['#c98b70', '400'], gold: ['#b7791f', '200'], ektar: ['#a8324a', '100'],
    superia: ['#1f8a8a', '400'], pro400h: ['#6b8fb5', '400'], velvia: ['#7b3fa0', '50'], chrome: ['#5f7161', 'CC'],
    cinestill: ['#3b4a8c', '800'], trix: ['#48484a', '400'], acros: ['#6e6e73', '100'],
    ixus: ['#2a6fb5', 'IXUS'], finepix: ['#2e8b57', 'FP'], cybershot: ['#3a3a8c', 'CS'], exilim: ['#c0392b', 'EX'],
    coolpix: ['#c99a1f', 'CP'], easyshare: ['#d9822b', 'ES'], grpositive: ['#4a4a4f', 'GR'], flash: ['#8e8e93', 'FL'],
    tokyo: ['#7fb5d9', 'TYO'], kyoto: ['#a88f6b', 'KYO'], shonan: ['#2aa8b8', 'SHO'], showa: ['#b5651d', 'SHW'],
    neon: ['#c2185b', 'NEO'], harajuku: ['#e58fb0', 'HRJ'], kanto: ['#5b8c85', 'KNT'], hokkaido: ['#9db8cf', 'HKD'],
    hp5: ['#3a3a3f', 'HP5'], delta3200: ['#2c2c31', '3200'], tmax: ['#5c5c63', 'TMX'], streetnoir: ['#1c1c1e', 'SN'],
    arebure: ['#0f0f10', 'ARB'], lut: ['#2f6fd6', 'LUT']
  };
  FS.rollSvg = function (id) {
    var r = ROLLS[id] || ROLLS.lut;
    return '<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">' +
      '<rect width="64" height="64" fill="#2c2c2e"/>' +
      '<path d="M40 22h18v24H40z" fill="#5a4636"/>' +
      '<g fill="#f2f2f7"><rect x="44" y="24" width="2.5" height="2" rx="0.5"/><rect x="49" y="24" width="2.5" height="2" rx="0.5"/><rect x="54" y="24" width="2.5" height="2" rx="0.5"/>' +
      '<rect x="44" y="42" width="2.5" height="2" rx="0.5"/><rect x="49" y="42" width="2.5" height="2" rx="0.5"/><rect x="54" y="42" width="2.5" height="2" rx="0.5"/></g>' +
      '<rect x="19" y="5" width="10" height="7" rx="2" fill="#1c1c1e"/>' +
      '<rect x="9" y="11" width="32" height="46" rx="4" fill="' + r[0] + '"/>' +
      '<rect x="7" y="10" width="36" height="7" rx="2" fill="#1c1c1e"/><rect x="7" y="51" width="36" height="7" rx="2" fill="#1c1c1e"/>' +
      '<rect x="12" y="25" width="26" height="18" rx="2" fill="#fff"/>' +
      '<text x="25" y="38" text-anchor="middle" font-size="10" font-weight="700" fill="#1c1c1e" font-family="Arial,sans-serif">' + r[1] + '</text></svg>';
  };

  /* push/pull: kontras dan grain naik (+), lebih halus (-) */
  FS.withPush = function (s) {
    var p = s.push || 0, o;
    if (!p) return s;
    o = FS.extend({}, s);
    o.contrast = s.contrast + 0.14 * p;
    o.grain = Math.min(1.6, Math.max(0, s.grain * (1 + 0.45 * p) + (p > 0 ? 0.12 * p : 0)));
    o.saturation = s.saturation * (1 + 0.06 * p);
    o.fade = Math.max(0, s.fade - 0.015 * p);
    return o;
  };

  // kurva halus yang melewati 5 titik (monoton per ruas)
  FS.curveTable = function (ys) {
    var step = 0.25, slopes = [], tangent = [], out = new Float32Array(256), i, n, a, b, x, t, t2, t3, y;
    for (i = 0; i < 4; i++) slopes.push((ys[i + 1] - ys[i]) / step);
    for (i = 0; i < 5; i++) {
      a = i > 0 ? slopes[i - 1] : slopes[0];
      b = i < 4 ? slopes[i] : slopes[i - 1];
      tangent.push(a * b <= 0 ? 0 : (2 * a * b) / (a + b));
    }
    for (n = 0; n < 256; n++) {
      x = n / 255; i = Math.min(3, Math.floor(x / step));
      t = (x - i * step) / step; t2 = t * t; t3 = t2 * t;
      y = (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * step * tangent[i] +
        (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * step * tangent[i + 1];
      out[n] = y < 0 ? 0 : (y > 1 ? 1 : y);
    }
    return out;
  };
})();
