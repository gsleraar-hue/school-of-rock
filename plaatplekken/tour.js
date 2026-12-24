/* Plaatplekken – reisspeler. Tekent de hele reis op één canvas van 1920×1080,
   zodat de browser hem direct als video kan opnemen (MediaRecorder). */
(function () {
  'use strict';
  const W = 1920, H = 1080, TS = 256;
  const BG = '#0e0e0e', FG = '#f3f1ec', BLUE = '#0a47ff', RED = BLUE;
  const tileURL = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- projectie (wereld in eenheden 0..256 op zoom 0) ---------- */
  const wx = lon => (lon + 180) / 360 * TS;
  const wy = lat => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TS; };

  /* ---------- tegels met eenvoudige LRU-cache ---------- */
  const tiles = new Map(); const MAXT = 800;
  function getTile(z, x, y, create) {
    const n = 1 << z; x = ((x % n) + n) % n; if (y < 0 || y >= n) return null;
    const k = z + '/' + x + '/' + y; let t = tiles.get(k);
    if (t) { tiles.delete(k); tiles.set(k, t); return t; }
    if (!create) return null;
    const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
    t = { img, ok: false };
    t.p = new Promise(r => { img.onload = () => { t.ok = true; r(); if (img.decode) img.decode().catch(() => { }); }; img.onerror = () => { t.err = true; r(); }; });
    img.src = tileURL(z, x, y); tiles.set(k, t);
    if (tiles.size > MAXT) { const old = tiles.keys().next().value; tiles.delete(old); }
    return t;
  }
  function tileLevel(z) { return clamp(Math.floor(z), 0, 19); }
  const flyOff = q => .6 * Math.sin(Math.PI * clamp(q, 0, 1));   // grovere tegels midden in een vlucht, zonder sprong bij vertrek of aankomst
  function visibleTiles(cx, cy, z, moving, level) {
    const zi = level != null ? level : tileLevel(z), s = Math.pow(2, z - zi), px = cx * (1 << zi), py = cy * (1 << zi);
    const x0 = Math.floor((px - W / 2 / s) / TS), x1 = Math.floor((px + W / 2 / s) / TS);
    const y0 = Math.floor((py - H / 2 / s) / TS), y1 = Math.floor((py + H / 2 / s) / TS);
    return { zi, s, px, py, x0, x1, y0, y1 };
  }
  function drawLevel(ctx, cx, cy, z, zi, alpha) {
    const s = Math.pow(2, z - zi), px = cx * (1 << zi), py = cy * (1 << zi), size = TS * s;
    const x0 = Math.floor((px - W / 2 / s) / TS), x1 = Math.floor((px + W / 2 / s) / TS), y0 = Math.floor((py - H / 2 / s) / TS), y1 = Math.floor((py + H / 2 / s) / TS);
    ctx.globalAlpha = alpha;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const dx = (tx * TS - px) * s + W / 2, dy = (ty * TS - py) * s + H / 2;
      const t = getTile(zi, tx, ty, alpha === 1);
      if (t && t.ok) { ctx.drawImage(t.img, dx, dy, size + .5, size + .5); continue; }
      if (alpha < 1) continue;                                   // overvloei-laag: alleen wat er al is
      for (let k = 1; k <= 5 && zi - k >= 0; k++) {          // grovere tegel als noodoplossing
        const p = getTile(zi - k, tx >> k, ty >> k, false);
        if (p && p.ok) { const m = 1 << k, sub = p.img.naturalWidth / m; ctx.drawImage(p.img, ((tx % m) + m) % m * sub, ((ty % m) + m) % m * sub, sub, sub, dx, dy, size + .5, size + .5); break; }
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawMap(ctx, cx, cy, z, off) {          // off: hoeveel grover de tegels mogen (tijdens vliegen), loopt geleidelijk op en af
    ctx.fillStyle = '#d8d8d8'; ctx.fillRect(0, 0, W, H);
    const L = z - (off || 0), zi = tileLevel(L), f = L - zi;
    drawLevel(ctx, cx, cy, z, zi, 1);
    if (zi < 19 && f > .02) drawLevel(ctx, cx, cy, z, zi + 1, ease(f));   // fijnere laag (alleen al geladen tegels) vloeit erin: geen sprong bij een ander tegelniveau
    ctx.save(); ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#c4c4c4'; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  function preloadView(cx, cy, z, off, list) {
    const v = visibleTiles(cx, cy, z, 0, tileLevel(z - (off || 0)));
    for (let ty = v.y0; ty <= v.y1; ty++) for (let tx = v.x0; tx <= v.x1; tx++) { const t = getTile(v.zi, tx, ty, true); if (t) list.push(t.p); }
  }

  /* ---------- vlucht (van Wijk & Nuij, zoals Leaflet flyTo) ---------- */
  function makeFlight(a, b) {
    const z0 = a.z, z1 = b.z, sc = Math.pow(2, z0);
    let bx = b.x; if (bx - a.x > TS / 2) bx -= TS; if (a.x - bx > TS / 2) bx += TS;   // kortste weg om de aarde
    const from = { x: a.x * sc, y: a.y * sc }, to = { x: bx * sc, y: b.y * sc };
    const w0 = Math.max(W, H), w1 = w0 * Math.pow(2, z0 - z1), u1 = Math.hypot(to.x - from.x, to.y - from.y) || 1, rho = 1.42, rho2 = rho * rho;
    const sinh = n => (Math.exp(n) - Math.exp(-n)) / 2, cosh = n => (Math.exp(n) + Math.exp(-n)) / 2, tanh = n => sinh(n) / cosh(n);
    const r = i => { const s1 = i ? -1 : 1, s2 = i ? w1 : w0, t1 = w1 * w1 - w0 * w0 + s1 * rho2 * rho2 * u1 * u1, b1 = 2 * s2 * rho2 * u1, bb = t1 / b1, sq = Math.sqrt(bb * bb + 1) - bb; return sq < 1e-9 ? -18 : Math.log(sq); };
    const r0 = r(0), S = (r(1) - r0) / rho;
    const w = s => w0 * (cosh(r0) / cosh(r0 + rho * s)), u = s => w0 * (cosh(r0) * tanh(r0 + rho * s) - sinh(r0)) / rho2;
    const dur = clamp(S * 0.95, 2.4, 6.2);
    return {
      dur, bx,
      at(t) { // t 0..1
        if (t >= 1) return { x: bx, y: b.y, z: z1 };
        const s = ease(t) * S, k = u(s) / u1, z = z0 + Math.log2(w0 / w(s));
        return { x: (from.x + (to.x - from.x) * k) / sc, y: (from.y + (to.y - from.y) * k) / sc, z };
      }
    };
  }

  /* ---------- hulpjes voor tekst en beeld ---------- */
  function wrap(ctx, text, maxW) {
    const words = text.split(/\s+/), lines = []; let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line); return lines;
  }
  function coverFit(ctx, img, x, y, w, h, zoom, panX, panY) {
    const ir = img.width / img.height, r = w / h; let sw, sh;
    if (ir > r) { sh = img.height; sw = sh * r; } else { sw = img.width; sh = sw / r; }
    sw /= zoom; sh /= zoom;
    const sx = (img.width - sw) * (0.5 + panX * 0.5), sy = (img.height - sh) * (0.5 + panY * 0.5);
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
  function avgColor(img) {
    try { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } const n = d.length / 4; return `rgb(${r / n | 0},${gg / n | 0},${b / n | 0})`; } catch (e) { return RED; }
  }
  function drawVinyl(ctx, cx, cy, R, rot, label) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, R * .2, 0, 0, R); g.addColorStop(0, '#1a1a1a'); g.addColorStop(1, '#0b0b0b');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1.2;
    for (let r = R * .42; r < R * .97; r += 7) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * .97, -0.5, -0.2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * .97, 2.64, 2.94); ctx.fill();
    ctx.fillStyle = label; ctx.beginPath(); ctx.arc(0, 0, R * .33, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-R * .2, -R * .06, R * .4, R * .03);
    ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(0, 0, R * .035, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function grain(ctx) { // licht papierkorrel-effect, vooraf gemaakt
    if (!grain.c) { const c = grain.c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 14; } g.putImageData(d, 0, 0); grain.p = ctx.createPattern(c, 'repeat'); }
    ctx.save(); ctx.fillStyle = grain.p; ctx.translate((Math.random() * 256) | 0, (Math.random() * 256) | 0); ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore();
  }

  /* foto met camera: c = {x,y (0-1), z}; geeft schermpositie van het kijkpunt terug */
  function photoCam(ctx, img, c, look) {
    const s0 = Math.max(W / img.width, H / img.height) * c.z, hw = W / 2 / s0, hh = H / 2 / s0;
    const cx = clamp(c.x * img.width, hw, img.width - hw), cy = clamp(c.y * img.height, hh, img.height - hh);
    ctx.drawImage(img, cx - hw, cy - hh, hw * 2, hh * 2, 0, 0, W, H);
    return look ? [W / 2 + (look.x * img.width - cx) * s0, H / 2 + (look.y * img.height - cy) * s0] : null;
  }
  function tint(img, color) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c; }
  /* silhouet: uitsnede van de hoes in één kleur (drempel volgens Otsu) */
  function silhouette(img, sil, color) {
    const sx = sil.x * img.width, sy = sil.y * img.height, sw = sil.w * img.width, sh = sil.h * img.height;
    const sc = Math.min(1, 700 / Math.max(sw, sh)) * 2, w = Math.round(sw * sc), h = Math.round(sh * sc);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    g.filter = 'blur(1.5px)'; g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); g.filter = 'none';
    const id = g.getImageData(0, 0, w, h), d = id.data, hist = new Array(256).fill(0), lum = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { const l = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) | 0; lum[i] = l; hist[l]++; }
    let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sB = 0, wB = 0, best = 0, th = 128; for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = w * h - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = t; } }
    const dark = sil.mode !== 'light', m = color.match(/\w\w/g).map(x => parseInt(x, 16));
    for (let i = 0; i < w * h; i++) { const on = dark ? lum[i] < th : lum[i] > th; d[i * 4] = m[0]; d[i * 4 + 1] = m[1]; d[i * 4 + 2] = m[2]; d[i * 4 + 3] = on ? 255 : 0; }
    g.putImageData(id, 0, 0); return c;
  }

  /* ---------- de speler ---------- */
  class Player {
    constructor(canvas, places, opts) {
      this.cv = canvas; canvas.width = W; canvas.height = H; this.ctx = canvas.getContext('2d');
      this.opts = Object.assign({ stop: 16, music: true, ownMusic: null, url: 'sorock.nl/plaatplekken' }, opts || {});
      this.setPlaces(places);
      this.playing = false; this.T = 0; this.onstate = () => { }; this.assets = {};
      this.ac = null; this.src = null; this.srcIdx = -1;
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }
    setPlaces(places) {
      this.places = places.map((p, i) => Object.assign({}, p, { x: wx(p.lon), y: wy(p.lat), z: 15.3, i }));
      this.build();
    }
    setOption(k, v) { this.opts[k] = v; if (k === 'stop') this.build(); if (k === 'music' || k === 'ownMusic') this.stopAudio(); }
    build() {
      const P = this.places, segs = []; let t = 0;
      const xs = P.map(p => p.x), ys = P.map(p => p.y);
      const wv = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, z: 2.25 };
      if (P.length < 3) wv.z = 4;
      this.world = wv;
      segs.push({ type: 'intro', t0: t, dur: 5.5, view: wv }); t += 5.5;
      let prev = wv;
      P.forEach((p, i) => {
        const f = makeFlight(prev, p);
        segs.push({ type: 'fly', t0: t, dur: f.dur, f, i, from: prev }); t += f.dur;
        segs.push({ type: 'stop', t0: t, dur: this.opts.stop, i }); t += this.opts.stop;
        prev = { x: p.x, y: p.y, z: p.z + .35 };   // vlucht begint waar de stop eindigt (stop zoomt .35 in)
      });
      const back = makeFlight(prev, wv);
      segs.push({ type: 'fly', t0: t, dur: back.dur, f: back, i: -1, from: prev }); t += back.dur;
      segs.push({ type: 'outro', t0: t, dur: 6, view: wv }); t += 6;
      this.segs = segs; this.total = t; this.T = Math.min(this.T, t);
    }
    segAt(T) { const s = this.segs; for (let k = 0; k < s.length; k++) if (T < s[k].t0 + s[k].dur) return k; return s.length - 1; }

    /* --- assets --- */
    asset(i) {
      const p = this.places[i]; if (!p) return null;
      let a = this.assets[p.id]; if (a) return a;
      a = this.assets[p.id] = { ready: false };
      a.p = Promise.all([loadImg('photos/' + p.id + '.jpg'), loadImg('covers/' + p.id + '.jpg'), p.sil ? loadImg('sil/' + p.id + '.png?v=4') : null]).then(([ph, cv, sm]) => { a.photo = ph; a.cover = cv; a.label = cv ? avgColor(cv) : RED; if (sm) { a.sil = Object.assign({}, p.sil, p.silBox || {}); a.silCanvas = tint(sm, p.color || BLUE); } a.ready = true; });
      return a;
    }
    audioBuf(i) {
      const p = this.places[i]; if (!p || !this.ac || p.noaudio || !p.am) return null;
      const a = this.asset(i); if (a.buf || a.bufP) return a.buf;
      a.bufP = fetch(p.am[2]).then(r => r.arrayBuffer()).then(b => this.ac.decodeAudioData(b)).then(b => a.buf = b).catch(() => { });
      return null;
    }
    async prepare(progress) {
      await Promise.all(['900 96px Archivo', '400 40px Archivo', '500 30px "IBM Plex Mono"'].map(f => document.fonts.load(f)));
      const n = this.places.length, ps = [];
      for (let i = 0; i < Math.min(n, 3); i++) ps.push(this.asset(i).p);
      const tl = []; this.preloadAround(0, tl);
      let done = 0; const all = ps.concat(tl);
      all.forEach(p => p.then(() => { done++; progress && progress(done / all.length); }));
      await Promise.race([Promise.all(all), new Promise(r => setTimeout(r, 15000))]);
    }
    preloadAround(k, list) { // tegels voor het komende stuk
      const s = this.segs;
      for (let j = k; j < Math.min(s.length, k + 3); j++) {
        const g = s[j];
        if (g.type === 'fly') for (let q = 0; q <= 1.0001; q += 1 / 18) { const v = g.f.at(q); preloadView(v.x, v.y, v.z, flyOff(q), list); }
        else if (g.type === 'stop') { const p = this.places[g.i]; preloadView(p.x, p.y, p.z, 0, list); }
        else preloadView(g.view.x, g.view.y, g.view.z, 0, list);
      }
      return list;
    }

    /* --- audio --- */
    ensureAudio() {
      if (this.ac) return this.ac;
      const AC = window.AudioContext || window.webkitAudioContext; this.ac = new AC();
      this.master = this.ac.createGain(); this.master.connect(this.ac.destination);
      this.recDest = this.ac.createMediaStreamDestination(); this.master.connect(this.recDest);
      return this.ac;
    }
    stopAudio() { if (this.srcs) { for (const k in this.srcs) { try { this.srcs[k].src.stop(); } catch (e) { } } this.srcs = {}; } if (this.src) { try { this.src.stop(); } catch (e) { } this.src = null; } this.srcIdx = -1; if (this.crackleSrc) { try { this.crackleSrc.stop(); } catch (e) { } this.crackleSrc = null; this.crackleTgt = null; } if (this.own) { try { this.own.stop(); } catch (e) { } this.own = null; } }
    syncAudio(seg, local) {
      if (!this.ac || !this.playing) return;
      const ac = this.ac, now = ac.currentTime;
      if (this.opts.ownMusic) {
        if (!this.own) {
          const s = ac.createBufferSource(); s.buffer = this.opts.ownMusic; s.loop = true; const g = ac.createGain(); s.connect(g); g.connect(this.master);
          const off = this.T % s.buffer.duration; s.start(now, off); this.own = s; this.ownG = g; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.85, now + 1.2);
        }
        const left = this.total - this.T; if (left < 4 && !this.ownFading) { this.ownFading = true; this.ownG.gain.setValueAtTime(this.ownG.gain.value, now); this.ownG.gain.linearRampToValueAtTime(0, now + left); }
        return;
      }
      if (!this.opts.music || this.recording) return;   // Apple-fragmenten mogen niet in een video
      // elk fragment loopt door tijdens de vlucht en vloeit over in het volgende (fade out / fade in)
      const XF = 3, T = this.T; this.srcs = this.srcs || {};
      const stops = this.segs.filter(x => x.type === 'stop');
      const win = st => { const nx = this.segs[this.segs.indexOf(st) + 1]; const end = nx && nx.type === 'fly' ? nx.t0 + nx.dur : st.t0 + st.dur + 1.5; return [st.t0 - XF, st.t0 + st.dur, end]; };
      const want = new Set();
      stops.forEach(st => {
        const [w0, sEnd, w1] = win(st); if (T < w0 || T >= w1 - .05) return; want.add(st.i);
        if (this.srcs[st.i]) return;
        const buf = this.audioBuf(st.i); if (!buf) return;
        const pts = [[w0, 0], [w0 + XF, .9], [sEnd, .9], [sEnd + 1.5, .6], [Math.max(sEnd + 1.6, w1 - XF), .6], [w1, 0]];
        const v = t => { for (let j = 1; j < pts.length; j++) if (t <= pts[j][0]) { const [a0, b0] = pts[j - 1], [a1, b1] = pts[j]; return b0 + (b1 - b0) * clamp((t - a0) / Math.max(1e-3, a1 - a0), 0, 1); } return 0; };
        const src = ac.createBufferSource(); src.buffer = buf; src.loop = w1 - w0 > buf.duration; const g = ac.createGain(); src.connect(g); g.connect(this.master);
        g.gain.setValueAtTime(v(T), now); pts.forEach(([t, val]) => { if (t > T) g.gain.linearRampToValueAtTime(val, now + (t - T)); });
        src.start(now, (T - w0) % buf.duration); src.stop(now + (w1 - T) + .1); this.srcs[st.i] = { src, g };
      });
      for (const k of Object.keys(this.srcs)) if (!want.has(+k)) { const o = this.srcs[k]; try { o.g.gain.cancelScheduledValues(now); o.g.gain.setValueAtTime(o.g.gain.value, now); o.g.gain.linearRampToValueAtTime(0, now + .3); o.src.stop(now + .35); } catch (e) { } delete this.srcs[k]; }
    }
    play() {
      this.ensureAudio(); this.ac.resume();
      if (this.T >= this.total - .05) this.seek(0);
      this.playing = true; this.last = performance.now(); this.onstate();
    }
    pause() { this.playing = false; this.stopAudio(); this.onstate(); }
    seek(T) { this.T = clamp(T, 0, this.total); this.stopAudio(); this.ownFading = false; this.onstate(); }
    jump(dir) { // naar vorige/volgende plek
      const stops = this.segs.filter(s => s.type === 'stop');
      if (dir > 0) { const n = stops.find(s => s.t0 > this.T + .1); this.seek(n ? n.t0 - Math.min(1.2, this.segs[this.segs.indexOf(n) - 1].dur) : this.total - 6); }
      else { const p = stops.filter(s => s.t0 < this.T - 2).pop(); this.seek(p ? p.t0 : 0); }
    }
    currentPlace() { const s = this.segs[this.segAt(this.T)]; return s.type === 'stop' || s.type === 'fly' ? s.i : -1; }

    loop(now) {
      requestAnimationFrame(this.loop);
      if (this.playing) {
        const dt = Math.min(.1, (now - this.last) / 1000); this.last = now;
        this.T += dt;
        if (this.T >= this.total) { this.T = this.total; this.playing = false; this.stopAudio(); this.onstate(); this.onend && this.onend(); }
      }
      this.render();
    }

    /* --- tekenen --- */
    render() {
      const ctx = this.ctx, T = this.T, k = this.segAt(T), seg = this.segs[k], lt = T - seg.t0;
      // vooruit laden
      if (k !== this.lastK) { this.lastK = k; this.preloadAround(k, []); const pi = seg.i >= 0 ? seg.i : 0; for (let j = pi; j < pi + 3; j++) { this.asset(j); this.audioBuf(j); } }
      this.syncAudio(seg, lt);
      let view;
      if (seg.type === 'fly') view = seg.f.at(lt / seg.dur);
      else if (seg.type === 'stop') { const p = this.places[seg.i]; view = { x: p.x, y: p.y, z: p.z + .35 * (lt / seg.dur) }; }
      else view = { x: seg.view.x, y: seg.view.y, z: seg.view.z + (seg.type === 'intro' ? -.15 + .15 * lt / seg.dur : .12 * lt / seg.dur) };
      drawMap(ctx, view.x, view.y, view.z, seg.type === 'fly' ? flyOff(lt / seg.dur) : 0);
      this.drawPins(view, seg);
      if (seg.type === 'fly') this.drawFlight(seg, lt, view);
      if (seg.type === 'stop') this.drawStop(seg, lt);
      if (seg.type === 'intro') this.drawTitle(lt, seg.dur, true);
      if (seg.type === 'outro') this.drawTitle(lt, seg.dur, false);
      this.drawBrand(seg, lt);
      grain(ctx);
    }
    toScreen(view, x, y) { const s = Math.pow(2, view.z); let dx = x - view.x; if (dx > TS / 2) dx -= TS; if (dx < -TS / 2) dx += TS; return [W / 2 + dx * s, H / 2 + (y - view.y) * s]; }
    drawPins(view, seg) {
      const ctx = this.ctx, cur = seg.type === 'stop' || seg.type === 'fly' ? seg.i : -1;
      this.places.forEach((p, i) => {
        const [x, y] = this.toScreen(view, p.x, p.y); if (x < -40 || x > W + 40 || y < -40 || y > H + 40) return;
        const big = i === cur, done = cur >= 0 && i < cur, r = big ? 16 : 8;
        ctx.fillStyle = big ? this.acc(i) : done ? FG : 'rgba(243,241,236,.45)';
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        if (big) { ctx.lineWidth = 4; ctx.strokeStyle = FG; ctx.strokeRect(x - r - 6, y - r - 6, r * 2 + 12, r * 2 + 12); }
      });
    }
    acc(i) { const p = this.places[i]; return (p && p.color) || BLUE; }
    label(text, x, y, size, color, spacing) { const ctx = this.ctx; ctx.font = `500 ${size}px "IBM Plex Mono"`; ctx.letterSpacing = (spacing || 3) + 'px'; ctx.fillStyle = color; ctx.fillText(text, x, y); ctx.letterSpacing = '0px'; }
    labelWidth(text, size, spacing) { const ctx = this.ctx; ctx.save(); ctx.font = `500 ${size}px "IBM Plex Mono"`; ctx.letterSpacing = (spacing || 3) + 'px'; const w = ctx.measureText(text).width; ctx.restore(); return w; }
    display(size, stretch) { const ctx = this.ctx; ctx.font = `900 ${size}px Archivo`; ctx.fontStretch = stretch || 'extra-condensed'; }
    drawFlight(seg, lt, view) {
      const ctx = this.ctx, q = lt / seg.dur;
      const a = seg.from, b = seg.i >= 0 ? this.places[seg.i] : this.world, col = seg.i >= 0 ? this.acc(seg.i) : BLUE;
      const [x0, y0] = this.toScreen(view, a.x, a.y), [x1, y1] = this.toScreen(view, b.x, b.y);
      const e = ease(q), xm = lerp(x0, x1, e), ym = lerp(y0, y1, e);
      if (seg.i >= 0 && Math.hypot(x1 - x0, y1 - y0) > 30) {
        ctx.save(); ctx.lineCap = 'butt';
        ctx.setLineDash([14, 12]); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(243,241,236,.5)';
        ctx.beginPath(); ctx.moveTo(xm, ym); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.setLineDash([]); ctx.lineWidth = 7; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xm, ym); ctx.stroke();
        ctx.restore();
      }
      if (seg.i < 0 || seg.dur < 1.5) return;
      const p = this.places[seg.i], al = ease(lt / .6) * (1 - ease((lt - seg.dur + .5) / .5));
      ctx.save(); ctx.globalAlpha = al;
      this.display(84); const name = p.city.toUpperCase(), w2 = ctx.measureText(name).width;
      const lab = (window.T || (s => s))('OP WEG NAAR · ') + p.country.toUpperCase(), w1 = this.labelWidth(lab, 22);
      const bw = Math.max(w2 - 2, w1, 300) + 88, bx = 80, by = H - 230;
      ctx.fillStyle = BG; ctx.fillRect(bx, by, bw, 150); ctx.fillStyle = col; ctx.fillRect(bx, by, bw, 10);
      this.label(lab, bx + 44, by + 58, 22, 'rgba(243,241,236,.75)');
      this.display(84); ctx.fillStyle = FG; ctx.fillText(name, bx + 42, by + 132);
      ctx.restore();
    }
    drawStop(seg, lt) {
      const ctx = this.ctx, p = this.places[seg.i], a = this.asset(seg.i), d = seg.dur, n = this.places.length, col = this.acc(seg.i);
      const look = (p.look && p.look[0]) || null, sil = a.sil || null;
      // tijdlijn van deze plek
      const L0 = .34 * d, L1 = .62 * d;                         // kijkmoment
      const S0 = look ? .6 * d : .42 * d, S1 = S0 + .17 * d;     // silhouet groot
      const C0 = sil ? S1 - .4 : (look ? .62 * d : .45 * d);     // hoes komt binnen
      const inA = ease((lt - .3) / 1.1), outA = 1 - ease((lt - (d - 1.3)) / 1.0), photoA = Math.min(inA, outA);
      // camera op de foto
      let cam = { x: .5, y: .5, z: 1.04 + .08 * (lt / d) };
      if (look) {
        const k = ease((lt - L0) / 1.4) * (1 - ease((lt - (L1 - 1.2)) / 1.2));
        cam = { x: lerp(.5, look.x, k), y: lerp(.5, look.y, k), z: lerp(cam.z, look.zoom || 2, k) };
      }
      let lookPt = null;
      if (a.ready && a.photo && photoA > 0) {
        ctx.save(); ctx.globalAlpha = photoA;
        lookPt = photoCam(ctx, a.photo, cam, look);
        ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = col; ctx.globalAlpha = photoA * .8; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = photoA;
        const g = ctx.createLinearGradient(0, H * .3, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      // kijkmoment: kader en tekst
      if (look && lookPt) {
        const k = ease((lt - (L0 + 1.1)) / .5) * (1 - ease((lt - (L1 - 1.4)) / .4));
        if (k > 0) {
          ctx.save(); ctx.globalAlpha = k;
          const r = 90 + 20 * (1 - k), [x, y] = lookPt, c = 34;
          ctx.strokeStyle = col; ctx.lineWidth = 8;
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.moveTo(x + sx * r, y + sy * (r - c)); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * (r - c), y + sy * r); ctx.stroke(); });
          ctx.font = '400 44px Archivo'; ctx.fontStretch = 'normal';
          const txt = look.tekst.replace(/^(Kijk|Look):\s*/i, '').replace(/^./, c => c.toUpperCase()), lines = wrap(ctx, txt, 900), bh = 70 + lines.length * 56 + 30, bx = 80, by = H - 80 - bh;
          const lw = Math.max(this.labelWidth((window.T || (s => s))('KIJK'), 26, 8), ...lines.map(l => ctx.measureText(l).width)) + 92; ctx.fillStyle = BG; ctx.fillRect(bx, by, lw, bh); ctx.fillStyle = col; ctx.fillRect(bx, by, 12, bh);
          this.label((window.T || (s => s))('KIJK'), bx + 46, by + 58, 26, col, 8);
          ctx.fillStyle = FG; ctx.font = '400 44px Archivo'; lines.forEach((l, i) => ctx.fillText(l, bx + 46, by + 116 + i * 56));
          ctx.restore();
        }
      }
      // silhouet uit de hoes: eerst groot, dan terug naar zijn plek op de hoes
      const S = 520, coverX = W - 110 - S, coverY = 170;
      if (sil && a.silCanvas) {
        const g0 = easeOut((lt - S0) / 1.0), back = ease((lt - (S1 - .6)) / 1.1), fade = 1 - ease((lt - (S1 + .4)) / .6);
        if (g0 > 0 && fade > 0) {
          const sc = a.silCanvas, ar = sc.width / sc.height;
          let bh = H * .78, bw = bh * ar; if (bw > W * .55) { bw = W * .55; bh = bw / ar; }
          const big = { x: W - 120 - bw, y: (H - bh) / 2 - 20, w: bw, h: bh };
          const tgt = { x: coverX + sil.x * S, y: coverY + sil.y * S, w: sil.w * S, h: sil.h * S };
          const r = { x: lerp(big.x, tgt.x, back), y: lerp(big.y, tgt.y, back), w: lerp(big.w, tgt.w, back), h: lerp(big.h, tgt.h, back) };
          ctx.save(); ctx.globalAlpha = g0 * fade;
          ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(.85 + .15 * g0, .85 + .15 * g0);
          ctx.drawImage(sc, -r.w / 2, -r.h / 2, r.w, r.h); ctx.restore();
          const la = g0 * (1 - back);
          if (la > 0) {
            ctx.save(); ctx.globalAlpha = la; ctx.font = '400 44px Archivo'; ctx.fontStretch = 'normal';
            const lab = sil.label || '', ttl = (window.T || (s => s))('OP DE HOES'), w = Math.max(ctx.measureText(lab).width, this.labelWidth(ttl, 24, 6), 300) + 92, bx = 80, by = H - 230;
            ctx.fillStyle = BG; ctx.fillRect(bx, by, w, 150); ctx.fillStyle = col; ctx.fillRect(bx, by, w, 10);
            this.label((window.T || (s => s))('OP DE HOES'), bx + 46, by + 62, 24, col, 6); ctx.fillStyle = FG; ctx.font = '400 44px Archivo'; ctx.fontStretch = 'normal'; ctx.fillText(lab, bx + 46, by + 120);
            ctx.restore();
          }
        }
      }
      // hoes met plaat
      const cIn = sil ? ease((lt - C0) / .9) : easeOut((lt - C0) / .9), vIn = easeOut((lt - C0 - 1.0) / 1.1), out = 1 - ease((lt - (d - 1.4)) / .9);
      if (a.ready && a.cover && cIn > 0 && out > 0) {
        const cx = coverX - 260 * vIn, xoff = sil ? 0 : (1 - cIn) * 800;
        ctx.save(); ctx.globalAlpha = out * (sil ? cIn : 1);
        drawVinyl(ctx, cx + xoff + S / 2 + 230 * vIn, coverY + S / 2, S * .48, lt * 3.5, col);
        ctx.translate(cx + xoff + S / 2, coverY + S / 2);
        ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
        ctx.fillStyle = '#000'; ctx.fillRect(-S / 2, -S / 2, S, S); ctx.shadowColor = 'transparent';
        ctx.drawImage(a.cover, -S / 2, -S / 2, S, S);
        ctx.restore();
      }
      // titelblok (begin) en kop (eind)
      const titleA = Math.min(easeOut((lt - .9) / .8), 1 - ease((lt - ((look ? L0 : S0) - .2)) / .6));
      const kopA = Math.min(easeOut((lt - (C0 + 1.2)) / .8), 1 - ease((lt - (d - 1.3)) / .8));
      if (titleA > 0) this.titleBlock(p, seg, n, col, titleA, false);
      if (kopA > 0) this.titleBlock(p, seg, n, col, kopA, true);
    }
    titleBlock(p, seg, n, col, ta, withKop) {
      // eerst alles meten, dan pas het vlak tekenen: zo loopt geen regel uit het vak
      const ctx = this.ctx, x = 80, bw = withKop ? 880 : 1060, inner = bw - 92; ctx.save(); ctx.globalAlpha = ta; ctx.translate(0, (1 - ta) * 30);
      ctx.font = '400 38px Archivo'; ctx.fontStretch = 'normal'; const kop = withKop && p.kop ? wrap(ctx, p.kop, inner) : [];
      const size = withKop ? 96 : 150;
      let nmSize = size, nm; for (;;) { this.display(nmSize); nm = wrap(ctx, p.name.toUpperCase(), inner); if ((nm.length <= 2 && nm.every(l => ctx.measureText(l).width <= inner)) || nmSize < 48) break; nmSize = Math.round(nmSize * .9); }
      const lh = nmSize * .93;
      let lab = `${String(seg.i + 1).padStart(2, '0')}/${n}  ${p.city.toUpperCase()}, ${p.country.toUpperCase()}`;
      if (this.labelWidth(lab, 24) > inner) lab = `${String(seg.i + 1).padStart(2, '0')}/${n}  ${p.city.toUpperCase()}`;
      let artSize = 46; const art = p.artist.toUpperCase();
      for (;;) { ctx.font = `800 ${artSize}px Archivo`; ctx.fontStretch = 'condensed'; if (ctx.measureText(art).width <= inner || artSize < 28) break; artSize -= 2; }
      const aw = ctx.measureText(art + '  ').width;
      ctx.font = '400 40px Archivo'; ctx.fontStretch = 'normal'; const alb = `${p.album} (${p.year})`;
      const albLines = aw + ctx.measureText(alb).width <= inner ? null : wrap(ctx, alb, inner);
      const bh = 84 + nm.length * lh + 62 + (albLines ? albLines.length * 50 : 0) + (kop.length ? 26 + kop.length * 48 : 0) + 40, y = H - 72 - bh;
      ctx.fillStyle = BG; ctx.fillRect(x, y, bw, bh); ctx.fillStyle = col; ctx.fillRect(x, y, bw, 12);
      let yy = y + 70; this.label(lab, x + 46, yy, 24, 'rgba(243,241,236,.75)');
      this.display(nmSize); ctx.fillStyle = FG; nm.forEach(l => { yy += lh; ctx.fillText(l, x + 42, yy); });
      yy += 62; ctx.font = `800 ${artSize}px Archivo`; ctx.fontStretch = 'condensed'; ctx.fillStyle = col; ctx.fillText(art, x + 46, yy);
      ctx.font = '400 40px Archivo'; ctx.fontStretch = 'normal'; ctx.fillStyle = 'rgba(243,241,236,.85)';
      if (!albLines) ctx.fillText(alb, x + 46 + aw, yy); else albLines.forEach(l => { yy += 50; ctx.fillText(l, x + 46, yy); });
      if (kop.length) { yy += 26; ctx.font = '400 38px Archivo'; ctx.fillStyle = FG; kop.forEach(l => { yy += 48; ctx.fillText(l, x + 46, yy); }); }
      this.lastBox = { x, y, w: bw, h: bh, bottom: yy };
      ctx.restore();
    }
    drawTitle(lt, d, intro) {
      const ctx = this.ctx, a = intro ? 1 - ease((lt - (d - 1.2)) / 1.0) : ease((lt - .4) / 1.2);
      if (a <= 0) return;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,8,8,.82)'; ctx.fillRect(0, 0, W, H);
      const yrs = this.places.map(p => p.year), n = this.places.length, x = 150;
      ctx.fillStyle = BLUE; ctx.fillRect(x, 250, 120, 16);
      this.label(intro ? `${(window.T || (s => s))('EEN REIS LANGS')} ${n} ${(window.T || (s => s))('PLEKKEN')} · ${Math.min(...yrs)}–${Math.max(...yrs)}` : (window.T || (s => s))('EINDE VAN DE REIS'), x, 330, 30, FG, 6);
      let ts = 300; this.display(ts); const room = W - 330 - 190 - 70 - x; while (ctx.measureText((window.SITE || 'Plaatplekken').toUpperCase()).width > room && ts > 120) { ts -= 6; this.display(ts); } ctx.fillStyle = FG; ctx.fillText((window.SITE || 'Plaatplekken').toUpperCase(), x - 8, 600);
      ctx.fontStretch = 'normal'; ctx.font = '400 50px Archivo'; ctx.fillStyle = 'rgba(243,241,236,.85)';
      { const t = s => intro && this.opts.subtitle || (window.T || (q => q))(s); if (intro) ctx.fillText(t('Waar de muziekgeschiedenis werd gemaakt'), x, 700); else { ctx.fillText(t('Alle plekken, verhalen en bezoektips op ').trim(), x, 700); ctx.font = '700 50px Archivo'; ctx.fillStyle = FG; ctx.fillText(this.opts.url, x, 768); } }
      drawVinyl(ctx, W - 330, 560, 190, performance.now() / 700, BLUE);
      ctx.restore();
    }
    drawBrand(seg, lt) {
      if (seg.type === 'intro' || seg.type === 'outro') return;
      const ctx = this.ctx; ctx.save();
      const pad = 22, x0 = 64; this.display(40); const tw = ctx.measureText((window.SITE || 'Plaatplekken').toUpperCase()).width;
      ctx.fillStyle = BG; ctx.fillRect(x0, 56, pad + 40 + 16 + tw + pad, 64);
      drawVinyl(ctx, x0 + pad + 20, 88, 20, this.T * 3, seg.i >= 0 ? this.acc(seg.i) : BLUE);
      this.display(40); ctx.fillStyle = FG; ctx.fillText((window.SITE || 'Plaatplekken').toUpperCase(), x0 + pad + 40 + 16, 103);
      ctx.fontStretch = 'normal'; ctx.font = '400 18px Archivo'; ctx.fillStyle = 'rgba(243,241,236,.7)'; ctx.textAlign = 'right';
      ctx.fillText((window.T || (s => s))('Kaart © OpenStreetMap-bijdragers'), W - 24, H - 18);
      ctx.restore();
    }

    /* --- opnemen als video --- */
    static recFormat() {
      const c = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      return c.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || null;
    }
    async record(onprogress) {
      const type = Player.recFormat(); if (!type) throw new Error((window.T || (s => s))('Deze browser kan geen video opnemen. Gebruik Chrome of Edge.'));
      this.pause(); this.seek(0); this.ensureAudio(); await this.ac.resume();
      await this.prepare(p => onprogress && onprogress({ phase: 'laden', p }));
      const stream = this.cv.captureStream(30);
      this.recDest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 14e6, audioBitsPerSecond: 192e3 });
      const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      const done = new Promise(r => rec.onstop = r);
      this.recording = rec; rec.start(1000);
      const tick = setInterval(() => onprogress && onprogress({ phase: 'opnemen', p: this.T / this.total }), 250);
      await new Promise(r => { this.onend = r; this.play(); });
      this.onend = null; await new Promise(r => setTimeout(r, 400)); rec.stop(); await done; clearInterval(tick); this.recording = null;
      return { blob: new Blob(chunks, { type: type.split(';')[0] }), ext: type.startsWith('video/mp4') ? 'mp4' : 'webm' };
    }
    cancelRecord() { if (this.recording) { this.onend && this.onend(); } }
  }

  window.PlaatTour = { Player, W, H, tint };
})();
