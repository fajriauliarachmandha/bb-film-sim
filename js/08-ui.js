/* Film Sim BB10 - komponen UI: tombol, slider sentuh, kotak arah cahaya, editor kurva, dialog. */
(function () {
  'use strict';
  var FS = window.FS, h = FS.h, ui = FS.ui = {};

  /* ---------- tombol ---------- */
  // kind: 'fill' (biru) | 'tint' (abu + teks biru) | 'plain' | 'danger'
  ui.btn = function (text, o) {
    o = o || {};
    var b = h('button', { type: 'button', className: 'btn ' + (o.kind || 'tint') + (o.cls ? ' ' + o.cls : ''), onclick: o.onclick, disabled: o.disabled ? true : false });
    if (o.icon) b.appendChild(h('i', { html: FS.icon(o.icon, 18) }));
    if (text) b.appendChild(h('span', { text: text }));
    return b;
  };
  ui.setDisabled = function (b, off) { if (off) b.setAttribute('disabled', ''); else b.removeAttribute('disabled'); };

  // tombol pemilih file: <label> yang berisi <input type=file> transparan (paling aman di browser lama)
  ui.fileBtn = function (text, o) {
    var input = h('input', { type: 'file', className: 'file-cover', accept: o.accept || '*/*', multiple: o.multiple ? true : false });
    var label = h('label', { className: 'btn ' + (o.kind || 'tint') + (o.cls ? ' ' + o.cls : ''), title: o.title || null });
    if (o.icon) label.appendChild(h('i', { html: FS.icon(o.icon, o.iconSize || 18) }));
    if (text) label.appendChild(h('span', { text: text }));
    label.appendChild(input);
    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files || []);
      try { input.value = ''; } catch (e) { /* abaikan */ }
      if (files.length) o.onFiles(files);
    }, false);
    return label;
  };

  ui.chip = function (text, active, onclick, cls) {
    return h('button', { type: 'button', className: 'chip' + (active ? ' on' : '') + (cls ? ' ' + cls : ''), text: text, onclick: onclick, 'aria-pressed': active ? 'true' : 'false' });
  };

  // kontrol segmen: items = [[nilai, label]]
  ui.seg = function (items, value, onChange) {
    var root = h('div', { className: 'seg' }), buttons = [], i;
    function pick(v) {
      var k;
      for (k = 0; k < buttons.length; k++) FS.toggleClass(buttons[k].el, 'on', buttons[k].v === v);
      onChange(v);
    }
    for (i = 0; i < items.length; i++) {
      (function (item) {
        var b = h('button', { type: 'button', className: 'seg-b' + (item[0] === value ? ' on' : ''), text: item[1], style: { width: (100 / items.length) + '%' }, onclick: function () { pick(item[0]); } });
        buttons.push({ v: item[0], el: b }); root.appendChild(b);
      })(items[i]);
    }
    return root;
  };

  ui.toggle = function (label, value, onChange) {
    var on = !!value, knob = h('span', { className: 'sw-k' }), sw = h('span', { className: 'sw' + (on ? ' on' : '') }, [knob]);
    var row = h('div', { className: 'toggle', role: 'switch', tabindex: 0, 'aria-checked': on ? 'true' : 'false' }, [h('span', { className: 'toggle-l', text: label }), sw]);
    row.addEventListener('click', function () {
      on = !on; FS.toggleClass(sw, 'on', on); row.setAttribute('aria-checked', on ? 'true' : 'false'); onChange(on);
    }, false);
    return row;
  };

  ui.title = function (text) { return h('h2', { className: 'sec', text: text }); };
  ui.note = function (text) { return h('p', { className: 'note', text: text }); };

  /* ---------- slider sentuh ---------- */
  // o: { label, min, max, step, value, digits, onInput(v), onEnd() }
  ui.slider = function (o) {
    var step = o.step || 0.01, digits = o.digits === undefined ? 2 : o.digits, value = o.value, rect = null;
    var fill = h('span', { className: 'sl-fill' }), thumb = h('span', { className: 'sl-thumb' });
    var inner = h('div', { className: 'sl-in' }, [h('span', { className: 'sl-track' }, [fill]), thumb]);
    var root = h('div', { className: 'sl', role: 'slider', tabindex: 0, 'aria-label': o.label || '', 'aria-valuemin': o.min, 'aria-valuemax': o.max }, [inner]);
    var api = { el: root };
    function paint() {
      var f = (value - o.min) / (o.max - o.min) * 100;
      f = f < 0 ? 0 : (f > 100 ? 100 : f);
      fill.style.width = f + '%'; thumb.style.left = f + '%';
      root.setAttribute('aria-valuenow', value);
    }
    function snap(v) {
      v = Math.round((v - o.min) / step) * step + o.min;
      v = parseFloat(v.toFixed(5));
      return v < o.min ? o.min : (v > o.max ? o.max : v);
    }
    function apply(x) {
      var f = (x - rect.left) / rect.width, v;
      f = f < 0 ? 0 : (f > 1 ? 1 : f);
      v = snap(o.min + f * (o.max - o.min));
      if (v !== value) { value = v; paint(); if (o.onInput) o.onInput(v); }
    }
    FS.drag(root, {
      start: function (x) { rect = inner.getBoundingClientRect(); if (rect.width < 1) return false; FS.toggleClass(root, 'drag', true); apply(x); return true; },
      move: function (x) { apply(x); },
      end: function () { FS.toggleClass(root, 'drag', false); if (o.onEnd) o.onEnd(); }
    });
    root.addEventListener('keydown', function (e) {
      var d = e.keyCode === 37 || e.keyCode === 40 ? -1 : (e.keyCode === 39 || e.keyCode === 38 ? 1 : 0), v;
      if (!d) return;
      v = snap(value + d * step * 5);
      if (v !== value) { value = v; paint(); if (o.onInput) o.onInput(v); if (o.onEnd) o.onEnd(); }
      e.preventDefault();
    }, false);
    api.set = function (v) { value = v; paint(); };
    api.get = function () { return value; };
    api.digits = digits;
    paint();
    return api;
  };

  // baris slider: label | slider | angka. items: [{key,label,min,max,step,digits,value,onInput,onEnd}]
  ui.rows = function (items) {
    var root = h('div', { className: 'rows' }), map = {};
    function one(it) {
      var valEl = h('span', { className: 'row-v', text: Number(it.value).toFixed(it.digits === undefined ? 2 : it.digits) });
      var s = ui.slider({
        label: it.label, min: it.min, max: it.max, step: it.step, value: it.value, digits: it.digits,
        onInput: function (v) { valEl.textContent = Number(v).toFixed(it.digits === undefined ? 2 : it.digits); if (it.onInput) it.onInput(v); },
        onEnd: it.onEnd
      });
      root.appendChild(h('div', { className: 'row' }, [h('span', { className: 'row-l', text: it.label }), h('div', { className: 'row-s' }, [s.el]), valEl]));
      map[it.key] = { slider: s, valEl: valEl, digits: it.digits === undefined ? 2 : it.digits };
    }
    var i;
    for (i = 0; i < items.length; i++) one(items[i]);
    root.setValue = function (key, v) { var m = map[key]; if (m) { m.slider.set(v); m.valEl.textContent = Number(v).toFixed(m.digits); } };
    return root;
  };

  /* ---------- kotak arah cahaya (light leak) ---------- */
  ui.leakPad = function (o) {
    var glow = h('div', { className: 'pad-glow' }), dot = h('span', { className: 'pad-dot' });
    var root = h('div', { className: 'pad', role: 'slider', tabindex: 0, 'aria-label': 'Arah cahaya' }, [
      glow, h('i', { className: 'pad-v1' }), h('i', { className: 'pad-v2' }), h('i', { className: 'pad-h1' }), h('i', { className: 'pad-h2' }),
      h('span', { className: 'pad-t', text: 'Arah cahaya' }), dot]);
    var st = { x: o.x, y: o.y, color: o.color, strength: o.strength }, rect = null, api = { el: root };
    function paint() {
      var c = st.color, rgb = Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255), a = 0.35 + 0.55 * st.strength;
      var grad = 'radial-gradient(circle at ' + (st.x * 100) + '% ' + (st.y * 100) + '%, rgba(' + rgb + ',' + a + '), rgba(' + rgb + ',0) 65%)';
      glow.style.backgroundImage = grad; glow.style.background = '-webkit-' + grad; glow.style.background = grad;
      dot.style.left = (st.x * 100) + '%'; dot.style.top = (st.y * 100) + '%'; dot.style.backgroundColor = 'rgb(' + rgb + ')';
    }
    function apply(x, y) {
      st.x = FS.clamp((x - rect.left) / rect.width, 0, 1); st.y = FS.clamp((y - rect.top) / rect.height, 0, 1);
      paint(); o.onChange(st.x, st.y);
    }
    FS.drag(root, {
      start: function (x, y) { rect = root.getBoundingClientRect(); if (rect.width < 1) return false; apply(x, y); return true; },
      move: function (x, y) { apply(x, y); },
      end: function () { if (o.onEnd) o.onEnd(); }
    });
    root.addEventListener('keydown', function (e) {
      var dx = e.keyCode === 37 ? -0.05 : (e.keyCode === 39 ? 0.05 : 0), dy = e.keyCode === 38 ? -0.05 : (e.keyCode === 40 ? 0.05 : 0);
      if (!dx && !dy) return;
      st.x = FS.clamp(st.x + dx, 0, 1); st.y = FS.clamp(st.y + dy, 0, 1); paint(); o.onChange(st.x, st.y); e.preventDefault();
    }, false);
    api.set = function (x, y, color, strength) { st.x = x; st.y = y; st.color = color; st.strength = strength; paint(); };
    paint();
    return api;
  };

  /* ---------- editor tone curve (5 titik, tarik ke atas/bawah) ---------- */
  ui.curve = function (o) {
    var ys = o.value.slice(), box = h('div', { className: 'curve' }), cv = h('canvas', { className: 'curve-cv' }), dots = [], i, idx = -1, rect = null;
    box.appendChild(cv);
    function dotEl(k) { var d = h('span', { className: 'curve-dot' }); dots.push(d); box.appendChild(d); }
    for (i = 0; i < 5; i++) dotEl(i);
    function paint() {
      var w = box.clientWidth || 260, hh = box.clientHeight || 150, ctx, tab, k;
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      ctx = cv.getContext('2d'); ctx.clearRect(0, 0, w, hh);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.beginPath();
      for (k = 1; k < 4; k++) { ctx.moveTo(w * k / 4 + 0.5, 0); ctx.lineTo(w * k / 4 + 0.5, hh); ctx.moveTo(0, hh * k / 4 + 0.5); ctx.lineTo(w, hh * k / 4 + 0.5); }
      ctx.stroke();
      tab = FS.curveTable(ys); ctx.strokeStyle = '#0a84ff'; ctx.lineWidth = 2.5; ctx.beginPath();
      for (k = 0; k < 256; k++) { if (k) ctx.lineTo(k / 255 * w, hh - tab[k] * hh); else ctx.moveTo(0, hh - tab[0] * hh); }
      ctx.stroke();
      for (k = 0; k < 5; k++) { dots[k].style.left = (k * 25) + '%'; dots[k].style.top = ((1 - ys[k]) * 100) + '%'; }
    }
    function move(y) { ys[idx] = FS.clamp(1 - (y - rect.top) / rect.height, 0, 1); paint(); o.onInput(ys.slice()); }
    FS.drag(box, {
      start: function (x, y) {
        rect = box.getBoundingClientRect(); if (rect.width < 1) return false;
        idx = FS.clamp(Math.round((x - rect.left) / rect.width * 4), 0, 4); move(y); return true;
      },
      move: function (x, y) { move(y); },
      end: function () { if (o.onEnd) o.onEnd(); }
    });
    box.set = function (v) { ys = v.slice(); paint(); };
    box.repaint = paint;
    setTimeout(paint, 0);
    return box;
  };

  /* ---------- dialog ---------- */
  // o: { title, body (elemen), actions: [{label, kind, onclick(close)}], dismiss }
  ui.modal = function (o) {
    var root = FS.$('modalRoot'), body = h('div', { className: 'modal-b' }, [o.body]), acts = null, card, back, api = {}, i;
    function close() { FS.remove(back); if (o.onClose) o.onClose(); }
    card = h('div', { className: 'modal' }, [o.title ? h('h3', { className: 'modal-t', text: o.title }) : null, body]);
    if (o.actions && o.actions.length) {
      acts = h('div', { className: 'modal-a' });
      for (i = 0; i < o.actions.length; i++) {
        (function (a) {
          acts.appendChild(ui.btn(a.label, { kind: a.kind || 'tint', onclick: function () { if (a.onclick) a.onclick(close); else close(); } }));
        })(o.actions[i]);
      }
      card.appendChild(acts);
    }
    back = h('div', { className: 'backdrop' }, [card]);
    back.addEventListener('click', function (e) { if (e.target === back && o.dismiss !== false) close(); }, false);
    root.appendChild(back);
    body.style.maxHeight = Math.max(160, Math.round(window.innerHeight * 0.66 - (o.actions ? 60 : 0))) + 'px';
    api.close = close; api.card = card; api.body = body;
    return api;
  };

  ui.alert = function (title, text) {
    return ui.modal({ title: title, body: h('p', { className: 'note', text: text }), actions: [{ label: 'Oke', kind: 'fill' }] });
  };
  ui.prompt = function (title, value, onOk) {
    var input = h('input', { type: 'text', className: 'field', value: value || '', maxlength: 40 });
    ui.modal({ title: title, body: input, actions: [{ label: 'Batal' }, { label: 'Simpan', kind: 'fill', onclick: function (close) { var v = input.value.replace(/^\s+|\s+$/g, ''); if (v) { close(); onOk(v); } } }] });
    setTimeout(function () { try { input.focus(); } catch (e) { /* abaikan */ } }, 50);
  };
})();
