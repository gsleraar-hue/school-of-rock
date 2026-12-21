/* Plaatplekken – site */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = window.PLEKKEN.slice().sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  const main = $('#main'), T = window.T || (s => s), EN = window.LANG === 'en';
  const TITLE0 = document.body.dataset.plek ? document.querySelector('title').textContent : '';
  const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const ATTR = T('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers');
  const STATUS = { open: T('Open voor bezoek'), beperkt: T('Alleen met rondleiding of op bepaalde dagen'), buiten: T('Alleen van buiten te zien'), verdwenen: T('Oorspronkelijke plek verdwenen') };
  const DEC = [[1950, '50s'], [1960, '60s'], [1970, '70s'], [1980, '80s'], [1990, '90s'], [2000, '00s']];
  let maps = [];

  /* ---------- reis (selectie) ---------- */
  let trip; try { trip = new Set(JSON.parse(localStorage.getItem('pp-reis') || '[]').filter(id => byId[id])); } catch (e) { trip = new Set(); }
  function saveTrip() { try { localStorage.setItem('pp-reis', JSON.stringify([...trip])); } catch (e) { } const b = $('#tripCount'); b.textContent = trip.size; b.hidden = !trip.size; }
  function toggleTrip(id) { trip.has(id) ? trip.delete(id) : trip.add(id); saveTrip(); $$(`.trip-toggle[data-id="${id}"]`).forEach(syncToggle); }
  function syncToggle(b) { const on = trip.has(b.dataset.id); b.setAttribute('aria-pressed', on); b.textContent = on ? T('In mijn reis') : T('Mee op reis'); }
  const tripBtn = id => `<button type="button" class="trip-toggle" data-id="${id}" aria-pressed="false">${T('Mee op reis')}</button>`;
  document.addEventListener('click', e => { const b = e.target.closest('.trip-toggle'); if (b) { e.preventDefault(); toggleTrip(b.dataset.id); toast(trip.has(b.dataset.id) ? `${byId[b.dataset.id].name} ${T('staat in je reis')}` : `${byId[b.dataset.id].name} ${T('uit je reis gehaald')}`); } });
  /* eigen bevestigingsvenster in plaats van de browsermelding */
  function ask(msg, { ok = T('OK'), cancel = T('Annuleren'), danger = false } = {}) {
    return new Promise(res => {
      const d = document.createElement('dialog'); d.className = 'ask';
      d.innerHTML = `<p>${esc(msg)}</p><div class="ask-btns">${cancel ? `<button type="button" class="btn btn-sm btn-ghost" value="0">${esc(cancel)}</button>` : ''}<button type="button" class="btn btn-sm ${danger ? 'btn-red' : 'btn-ink'}" value="1">${esc(ok)}</button></div>`;
      let done = false; const finish = v => { if (done) return; done = true; if (d.open) d.close(); d.remove(); res(v); };
      d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) finish(b.value === '1'); else if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) finish(false); } });
      d.addEventListener('close', () => finish(false));
      (document.fullscreenElement || document.body).appendChild(d); d.showModal();
      (cancel ? d.querySelector('[value="0"]') : d.querySelector('[value="1"]')).focus();
    });
  }
  const tell = msg => ask(msg, { cancel: null });
  let tt; function toast(msg) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2200); }

  /* ---------- hulpjes ---------- */
  const R = 6371, rad = d => d * Math.PI / 180;
  function km(a, b) { const dl = rad(b.lat - a.lat), dn = rad(b.lon - a.lon), x = Math.sin(dl / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  const fmtKm = d => d < 1 ? Math.round(d * 1000 / 50) * 50 + ' m' : d < 10 ? (EN ? d.toFixed(1) : d.toFixed(1).replace('.', ',')) + ' km' : Math.round(d).toLocaleString(EN ? 'en-GB' : 'nl-NL') + ' km';
  function routeOrder(list) {
    if (list.length < 3) return list.slice();
    const rest = list.slice().sort((a, b) => a.year - b.year), out = [rest.shift()];
    while (rest.length) { const l = out[out.length - 1]; let bi = 0, bd = 1e9; rest.forEach((p, i) => { const d = km(l, p); if (d < bd) { bd = d; bi = i; } }); out.push(rest.splice(bi, 1)[0]); }
    for (let it = 0, better = true; better && it < 60; it++) { better = false; for (let i = 0; i < out.length - 2; i++) for (let j = i + 2; j < out.length - 1; j++) { const d0 = km(out[i], out[i + 1]) + km(out[j], out[j + 1]), d1 = km(out[i], out[j]) + km(out[i + 1], out[j + 1]); if (d1 < d0 - 1e-6) { out.splice(i + 1, j - i, ...out.slice(i + 1, j + 1).reverse()); better = true; } } }
    return out;
  }
  const gmaps = list => list.length === 1 ? `https://www.google.com/maps/search/?api=1&query=${list[0].lat},${list[0].lon}` :
    `https://www.google.com/maps/dir/?api=1&origin=${list[0].lat},${list[0].lon}&destination=${list[list.length - 1].lat},${list[list.length - 1].lon}` + (list.length > 2 ? '&waypoints=' + encodeURIComponent(list.slice(1, -1).map(p => p.lat + ',' + p.lon).join('|')) : '') + '&travelmode=walking';
  const cover = p => `covers/${p.id}.jpg`, photo = p => p.nofoto ? cover(p) : `photos/${p.id}.jpg`;
  const decOf = y => DEC.filter(d => y >= d[0]).pop()[1];
  function clearMaps() { maps.forEach(m => m.remove()); maps = []; }
  function baseMap(el, opts) {
    const m = L.map(el, Object.assign({ zoomSnap: .5, worldCopyJump: true, minZoom: 2, maxZoom: 19, scrollWheelZoom: true }, opts));
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTR }).addTo(m);
    maps.push(m); return m;
  }
  function pinIcon(p, on) { return L.divIcon({ className: '', html: `<div class="pp-pin${on ? ' on' : ''}" style="background-image:url(${cover(p)})"></div>`, iconSize: [44, 44], iconAnchor: [22, 55], popupAnchor: [0, -52] }); }
  function popHtml(p) {
    return `<div class="pop"><img src="${cover(p)}" alt=""><div><span class="k">${esc(p.city)} · ${p.year}</span><h3>${esc(p.popName || p.name)}</h3><p>${esc(p.artist)}, <i>${esc(p.album)}</i></p><a class="more" href="#/plek/${p.id}">${T('Lees het verhaal →')}</a></div></div>`;
  }
  const card = p => `<article class="card">
      <a class="sl" href="#/plek/${p.id}" aria-label="${esc(p.name)}, ${esc(p.city)}"><span class="rec" aria-hidden="true"></span><img src="${cover(p)}" alt="${T('Hoes van')} ${esc(p.album)}" loading="lazy"><span class="yr">${p.year}</span></a>
      <h3><a href="#/plek/${p.id}">${esc(p.name)}</a></h3>
      <p class="meta">${esc(p.city)}, ${esc(p.country)}</p>
      <p class="art">${esc(p.artist)} · <i>${esc(p.album)}</i></p>
      ${tripBtn(p.id)}</article>`;

  /* ---------- voorpagina ---------- */
  function viewHome() {
    const yrs = P.map(p => p.year), countries = new Set(P.map(p => p.country)), cities = new Set(P.map(p => p.city));
    let feat = P.filter(p => p.toenNu); if (feat.length < 3) feat = P; const f0 = feat[Math.floor(Math.random() * feat.length)] || P[0];
    main.innerHTML = `
    <section class="hero"><div class="wrap">
      <div>
        <span class="kicker"><span class="dot"></span>${P.length} ${T('plekken')} · ${Math.min(...yrs)} ${T('tot')} ${Math.max(...yrs)}</span>
        <h1>${T('Waar de muziek werd <em>gemaakt</em>')}</h1>
        <p class="lead">${T('Een zebrapad in Londen, een studio in Memphis, een besneeuwde straat in New York. Ontdek de plekken achter beroemde platen, lees wat daar gebeurde en zet je eigen reis langs de plekken in elkaar.')}</p>
        <div class="actions"><button class="btn btn-red" type="button" data-play="all"><span class="ico-play" aria-hidden="true"></span>${T('Speel de hele reis')}</button><a class="btn btn-ghost" href="#kaart">${T('Naar de kaart')}</a></div>
        <div class="facts"><div><b>${P.length}</b>${T('plekken')}</div><div><b>${cities.size}</b>${T('steden')}</div><div><b>${countries.size}</b>${T('landen')}</div><div><b>${Math.max(...yrs) - Math.min(...yrs)}</b>${T('jaar muziek')}</div></div>
      </div>
      <figure class="stack" id="stack">
        <div class="photo duotone"><img id="stPhoto" src="${photo(f0)}" alt=""></div>
        <a class="sleeve" id="stLink" href="#/plek/${f0.id}"><span class="rec" aria-hidden="true"></span><img id="stCover" src="${cover(f0)}" alt=""></a>
        <figcaption id="stCap"><b>${esc(f0.name)}</b>${esc(f0.artist)}, ${esc(f0.album)} (${f0.year})</figcaption>
      </figure>
    </div></section>
    <section class="mapsec" id="kaart"><div class="wrap">
      <div class="sec-head"><div><span class="kicker">${T('De kaart')}</span><h2>${T('Zoom in tot op de stoep')}</h2></div>
        <div class="chips" role="group" aria-label="${T('Filter op tijd')}"><button class="chip" type="button" data-dec="" aria-pressed="true">${T('Alles')}</button>${DEC.map(d => `<button class="chip" type="button" data-dec="${d[1]}" aria-pressed="false">${d[1].replace('00s', '2000+').replace(/^(\d)0s$/, EN ? "the '$10s" : "jaren '$10")}</button>`).join('')}</div></div>
      <div class="map" id="bigmap" aria-label="${T('Kaart met alle plekken')}"></div>
    </div></section>
    <section class="page" style="padding-top:40px"><div class="wrap">
      <div class="sec-head"><div><span class="kicker">${T('Op volgorde van jaar')}</span><h2>${T('Alle plekken')}</h2></div><p>${T('Kies wat je wilt zien en zet het in je reis. Die kun je afspelen en als video opslaan.')}</p></div>
      <div class="grid">${P.slice(0, 8).map(card).join('')}</div>
      <p style="margin-top:28px"><a class="btn btn-paper" href="#/plekken">${T('Bekijk alle')} ${P.length} ${T('plekken')} →</a></p>
    </div></section>`;
    // uitgelichte plek blijft staan (wisselen was onrustig)
    setTimeout(() => $('#stack') && $('#stack').classList.add('out'), 500);   // plaat schuift één keer uit de hoes
    // kaart
    const m = baseMap('bigmap', { scrollWheelZoom: false });
    m.on('focus click', () => m.scrollWheelZoom.enable());
    const cl = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 46, spiderfyOnMaxZoom: true, iconCreateFunction: c => L.divIcon({ className: '', html: `<div class="pp-cluster">${c.getChildCount()}</div>`, iconSize: [54, 54] }) });
    const mk = P.map(p => { const k = L.marker([p.lat, p.lon], { icon: pinIcon(p), title: p.name, alt: p.name }).bindPopup(popHtml(p)); k.p = p; return k; });
    cl.addLayers(mk); m.addLayer(cl);
    m.fitBounds(L.latLngBounds(P.map(p => [p.lat, p.lon])).pad(.08));
    $$('.chip[data-dec]').forEach(b => b.onclick = () => {
      $$('.chip[data-dec]').forEach(x => x.setAttribute('aria-pressed', x === b)); cl.clearLayers();
      const sel = mk.filter(k => !b.dataset.dec || decOf(k.p.year) === b.dataset.dec); cl.addLayers(sel);
      if (sel.length) m.flyToBounds(L.latLngBounds(sel.map(k => k.getLatLng())).pad(.1), { duration: .8, maxZoom: 12 });
    });
  }

  /* ---------- alle plekken ---------- */
  function viewList() {
    const regions = [...new Set(P.map(p => p.country))].sort((a, b) => a.localeCompare(b, window.LANG));
    main.innerHTML = `<section class="page"><div class="wrap">
      <span class="kicker">${P.length} ${T('plekken')}</span><h1>${T('Alle plekken')}</h1>
      <div class="toolbar"><input type="search" id="q" placeholder="${T('Zoek op artiest, plaat of stad')}" aria-label="${T('Zoeken')}">
        <select id="land" class="chip" aria-label="${T('Land')}"><option value="">${T('Alle landen')}</option>${regions.map(r => `<option>${esc(r)}</option>`).join('')}</select>
        <select id="sort" class="chip" aria-label="${T('Sorteren')}"><option value="jaar">${T('Op jaartal')}</option><option value="naam">${T('Op naam')}</option><option value="stad">${T('Op stad')}</option></select></div>
      <div class="grid" id="grid"></div><p id="none" hidden>${T('Niets gevonden. Probeer een andere zoekterm.')}</p></div></section>`;
    const draw = () => {
      const q = $('#q').value.trim().toLowerCase(), land = $('#land').value, s = $('#sort').value;
      let l = P.filter(p => (!land || p.country === land) && (!q || [p.name, p.city, p.country, p.artist, p.album].join(' ').toLowerCase().includes(q)));
      if (s === 'naam') l.sort((a, b) => a.name.localeCompare(b.name, window.LANG)); if (s === 'stad') l.sort((a, b) => a.city.localeCompare(b.city, window.LANG) || a.year - b.year);
      $('#grid').innerHTML = l.map(card).join(''); $('#none').hidden = l.length > 0; $$('.trip-toggle').forEach(syncToggle);
    };
    ['q', 'land', 'sort'].forEach(id => $('#' + id).addEventListener('input', draw)); draw();
  }

  /* ---------- plekpagina ---------- */
  const audio = new Audio(); audio.preload = 'none'; let audioId = null;
  audio.addEventListener('ended', () => setPlaying(false)); audio.addEventListener('playing', () => setPlaying(true)); audio.addEventListener('pause', () => setPlaying(false));
  audio.addEventListener('error', () => { if (audio.src) { setPlaying(false); toast(T('Dit fragment kan niet worden afgespeeld')); } });
  function setPlaying(on) { const b = $('#prev'); if (b) { b.innerHTML = on ? '<span aria-hidden="true">❚❚</span> ' + T('Pauze') : '<span class="ico-play" aria-hidden="true"></span> ' + T('Luister naar een stukje'); } $$('.duo,.cmp-wrap').forEach(e => e.classList.toggle('playing', on)); }
  function viewPlace(id) {
    const p = byId[id]; if (!p) return viewMissing();
    const i = P.indexOf(p), prev = P[i - 1], next = P[i + 1], v = p.visit || {};
    const near = P.filter(q => q !== p).map(q => ({ q, d: km(p, q) })).sort((a, b) => a.d - b.d).slice(0, 4);
    const paras = t => (t || '').split(/\n\n+/).map(x => `<p>${esc(x)}</p>`).join('');
    const story = p.sections && p.sections.length ? p.sections.map((s, k) => `<section class="sect"><h2><span>${String(k + 1).padStart(2, '0')}</span>${esc(s.kop)}</h2>${paras(s.tekst)}${s.img ? `<figure class="sect-img"><img src="${s.img.src}" alt="${esc(s.img.cap)}" loading="lazy"><figcaption>${esc(s.img.cap)}</figcaption></figure>` : ''}</section>`).join('') : paras(p.story);
    const looks = (p.look || []).filter(l => l && l.tekst);
    const lookHtml = looks.length ? `<section class="looks"><div class="sec-head"><div><span class="kicker"><span class="dot"></span>${T('Ontdek de plek')}</span><h2>${T('Kijk goed')}</h2></div><p>${T('Wat je op de foto van nu nog terugziet van het verhaal.')}</p></div>
      <div class="look-grid"><figure class="look-photo"><img src="${photo(p)}" alt="${esc(p.name)} ${T('nu')}">${looks.map((l, k) => `<button type="button" class="hot" style="left:${l.x * 100}%;top:${l.y * 100}%" data-k="${k}" aria-label="${T('Kijkpunt')} ${k + 1}"><span>${k + 1}</span></button>`).join('')}</figure>
      <ol class="look-list">${looks.map((l, k) => `<li data-k="${k}"><b>${k + 1}</b><span>${esc(l.tekst.replace(/^(Kijk|Look):\s*/i, '').replace(/^./, c => c.toUpperCase()))}</span></li>`).join('')}</ol></div></section>` : '';
    const sb = p.silBox || p.sil;
    const silBg = p.sil ? `<canvas id="silcv" class="hsil-bg" aria-hidden="true"></canvas>` : '';
    const silHtml = p.sil ? `<p class="hsil-cap kicker"><span class="dot"></span>${T('Op de hoes')}: ${esc(p.sil.label || '')}</p>` : '';
    const hnav = (prev ? `<a class="hnav l" href="#/plek/${prev.id}" aria-label="${T('Vorige plek')}: ${esc(prev.name)}">←</a>` : '') + (next ? `<a class="hnav r" href="#/plek/${next.id}" aria-label="${T('Volgende plek')}: ${esc(next.name)}">→</a>` : '');
    const visual = p.toenNu ? `<div class="cmp-wrap"><div class="cmp" style="--x:50%"><img class="now" src="${photo(p)}" alt="${esc(p.name)} ${T('nu')}"><img class="then" src="${cover(p)}" alt="${T('Hoes van')} ${esc(p.album)}"><span class="lab l">${T('TOEN')}</span><span class="lab r">${T('NU')}</span><span class="handle"></span><input type="range" min="0" max="100" value="50" aria-label="${T('Schuif tussen de hoes van toen en de plek nu')}"></div>${hnav}</div>`
      : `<div class="duo"><div class="ph duotone"><img src="${photo(p)}" alt="${esc(p.name)} ${T('nu')}"></div><div class="sleeve"><span class="rec" aria-hidden="true"></span><img src="${cover(p)}" alt="${T('Hoes van')} ${esc(p.album)}"></div>${hnav}</div>`;
    main.innerHTML = `<section class="page"><div class="wrap">
      <a class="crumb" href="#/plekken">${T('← Alle plekken')}</a>
      <div class="place-hero">
        ${visual}
        <div class="ph-text">
          ${silBg}
          <span class="kicker"><span class="dot"></span>${esc(p.city)}, ${esc(p.country)} · ${p.year}</span>
          <h1>${esc(p.name)}</h1>
          <p class="art"><b>${esc(p.artist)}</b><br><i>${esc(p.album)}</i>${p.kind ? ' · ' + esc(p.kind.toLowerCase()) : ''}</p>
          <div class="row">${p.noaudio ? '' : `<button class="btn btn-ink" type="button" id="prev"><span class="ico-play" aria-hidden="true"></span> ${T('Luister naar een stukje')}</button>`}${tripBtn(p.id)}</div>
          ${STATUS[v.status] ? `<p style="margin-top:18px"><span class="status ${v.status}">${STATUS[v.status]}</span></p>` : ''}
          ${silHtml}
        </div>
      </div>
      <div class="place-body">
        <div class="story">${story}</div>
        <aside class="visit" aria-label="${T('Bezoeken')}">
          <h2>${T('Erheen')}</h2>
          <dl>${v.address ? `<div><dt>${T('Adres')}</dt><dd>${esc(v.address)}</dd></div>` : ''}${v.access ? `<div><dt>${T('Wat kun je zien')}</dt><dd>${esc(v.access)}</dd></div>` : ''}${v.tip ? `<div><dt>Tip</dt><dd>${esc(v.tip)}</dd></div>` : ''}</dl>
          <a class="btn btn-paper btn-sm" href="${gmaps([p])}" target="_blank" rel="noopener">${T('Open in Google Maps ↗')}</a>
          <div class="minimap" id="mini" aria-label="${T('Kaart van')} ${esc(p.name)}"></div>
        </aside>
      </div>
      ${lookHtml}
      <section class="near"><h2>${T('In de buurt')}</h2><div class="grid">${near.map(({ q, d }) => card(q).replace('<p class="meta">', `<p class="meta">${fmtKm(d)} · `)).join('')}</div></section>
      <nav class="pn" aria-label="${T('Vorige en volgende plek')}">${prev ? `<a href="#/plek/${prev.id}"><small>← ${prev.year}</small><b>${esc(prev.name)}</b></a>` : '<span></span>'}${next ? `<a href="#/plek/${next.id}"><small>${next.year} →</small><b>${esc(next.name)}</b></a>` : ''}</nav>
    </div></section>`;
    document.title = document.body.dataset.plek === p.id && TITLE0 ? TITLE0 : `${p.name}, ${p.city} · ${window.SITE || 'Plaatplekken'}`; /* losse plekpagina: SEO-titel houden */ if (p.color) document.documentElement.style.setProperty('--acc', p.color);
    const r = $('.cmp input'); if (r) r.addEventListener('input', () => $('.cmp').style.setProperty('--x', r.value + '%'));
    $$('.hot,.look-list li').forEach(el => { const on = v => $$(`[data-k="${el.dataset.k}"]`).forEach(x => x.classList.toggle('on', v)); el.addEventListener('mouseenter', () => on(true)); el.addEventListener('mouseleave', () => on(false)); el.addEventListener('focus', () => on(true)); el.addEventListener('blur', () => on(false)); });
    setTimeout(() => { const d = $('.duo'); if (d) d.classList.add('out'); }, 500);   // plaat schuift één keer uit de hoes en draait daarna
    if (p.sil) { const im = new Image(); im.onload = () => { const t = PlaatTour.tint(im, p.color || '#0a47ff'), c = $('#silcv'); if (!c) return; c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); }; im.src = `sil/${p.id}.png?v=3`; }
    if (!p.noaudio && audio.paused && audioId !== p.id) { audio.preload = 'auto'; audio.src = `audio/${p.id}.mp3`; audioId = p.id; audio.load(); }   // fragment alvast laden
    if ($('#prev')) $('#prev').onclick = () => { if (audioId === p.id && !audio.paused) { audio.pause(); return; } if (audioId !== p.id) { audio.src = `audio/${p.id}.mp3`; audioId = p.id; } setPlaying(true); audio.play().catch(e => { if (e.name !== 'AbortError') { setPlaying(false); if (e.name === 'NotAllowedError') toast(T('Klik nog een keer om te luisteren')); } }); };
    const m = baseMap('mini', { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, attributionControl: true }).setView([p.lat, p.lon], 16);
    L.marker([p.lat, p.lon], { icon: pinIcon(p, true), alt: p.name }).addTo(m);
  }
  function viewMissing() { main.innerHTML = `<section class="page"><div class="wrap"><h1>${T('Deze plek bestaat niet')}</h1><p><a href="#/plekken">${T('Bekijk alle plekken')}</a></p></div></section>`; }

  /* ---------- mijn reis ---------- */
  function viewTrip() {
    const list = P.filter(p => trip.has(p.id));
    if (!list.length) {
      const cities = Object.entries(P.reduce((a, p) => (a[p.city] = (a[p.city] || 0) + 1, a), {})).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
      main.innerHTML = `<section class="page"><div class="wrap"><span class="kicker">${T('Mijn reis')}</span><h1>${T('Stel je reis samen')}</h1>
        <div class="trip-empty"><h2>${T('Je reis is nog leeg')}</h2><p>${T('Klik bij een plek op <b>Mee op reis</b>. Hier zie je daarna alles per land en stad, met een wandelroute in Google Maps. Je kunt je reis ook afspelen en als video opslaan.')}</p>
        <p>${T('Of begin met een stad:')}</p><div class="quick">${cities.map(([c, n]) => `<button class="chip" type="button" data-city="${esc(c)}">${esc(c)} (${n})</button>`).join('')}<button class="chip" type="button" data-city="*">${T('Bekijk alle')} ${P.length} ${T('plekken')}</button></div></div></div></section>`;
      $$('[data-city]').forEach(b => b.onclick = () => { P.filter(p => b.dataset.city === '*' || p.city === b.dataset.city).forEach(p => trip.add(p.id)); saveTrip(); viewTrip(); });
      return;
    }
    const byC = {}; list.forEach(p => ((byC[p.country] ||= {})[p.city] ||= []).push(p));
    const countries = Object.keys(byC).sort((a, b) => a.localeCompare(b, window.LANG));
    main.innerHTML = `<section class="page"><div class="wrap"><span class="kicker">${T('Mijn reis')}</span><h1>${list.length} ${T(list.length === 1 ? 'plek' : 'plekken')} ${T('in')} ${countries.length} ${T(countries.length === 1 ? 'land' : 'landen')}</h1>
      <div class="trip-actions"><button class="btn btn-red" type="button" data-play="trip"><span class="ico-play" aria-hidden="true"></span>${T('Speel mijn reis')}</button><button class="btn btn-ghost" type="button" id="clear">${T('Reis leegmaken')}</button></div>
      <div class="trip"><div>${countries.map(c => `<section class="country"><h2>${esc(c)}</h2>${Object.keys(byC[c]).sort().map(city => { const l = routeOrder(byC[c][city]); return `<div class="city"><div class="city-head"><h3>${esc(city)}</h3>${l.length > 1 ? `<a href="${gmaps(l)}" target="_blank" rel="noopener">${T('Wandelroute in Google Maps ↗')}</a>` : `<a href="${gmaps(l)}" target="_blank" rel="noopener">${T('Op de kaart ↗')}</a>`}</div>${l.map(p => `<div class="titem"><img src="${cover(p)}" alt=""><a href="#/plek/${p.id}"><b>${esc(p.name)}</b><span>${esc(p.artist)} · ${p.year}${p.visit && STATUS[p.visit.status] ? ' · ' + STATUS[p.visit.status].toLowerCase() : ''}</span></a><button type="button" data-del="${p.id}" aria-label="${esc(p.name)}: ${T('uit je reis halen')}">✕</button></div>`).join('')}</div>`; }).join('')}</section>`).join('')}</div>
      <div class="trip-map"><div class="map" id="tripmap"></div></div></div></div></section>`;
    $('#clear').onclick = async () => { if (await ask(T('Wil je alle plekken uit je reis halen?'), { ok: T('Leegmaken'), danger: true })) { trip.clear(); saveTrip(); viewTrip(); } };
    $$('[data-del]').forEach(b => b.onclick = () => { trip.delete(b.dataset.del); saveTrip(); viewTrip(); });
    const m = baseMap('tripmap'), order = routeOrder(list);
    order.forEach(p => L.marker([p.lat, p.lon], { icon: pinIcon(p), alt: p.name }).bindPopup(popHtml(p)).addTo(m));
    if (order.length > 1) L.polyline(order.map(p => [p.lat, p.lon]), { color: '#c4452b', weight: 3, dashArray: '2 8', lineCap: 'round' }).addTo(m);
    m.fitBounds(L.latLngBounds(list.map(p => [p.lat, p.lon])).pad(.15), { maxZoom: 15 });
  }

  /* ---------- router ---------- */
  function route() {
    clearMaps(); audio.pause(); setPlaying(false); document.documentElement.style.removeProperty('--acc'); document.title = T('Plaatplekken – waar de muziek werd gemaakt');
    const h = location.hash.replace(/^#\/?/, ''); const [a, b] = h.split('/');
    if (h && !h.includes('/') && document.getElementById(h)) return; // ankers op de pagina
    const pk = document.body.dataset.plek;   // losse plekpagina (plek/<id>/): die plek tonen, andere routes op de voorpagina
    if (pk && h && !(a === 'plek' && b === pk)) { location.href = location.pathname.replace(/plek\/[^/]+\/?$/, '') + location.hash; return; }
    if (pk && !h) { viewPlace(pk); $$('.nav a').forEach(x => x.classList.remove('on')); $$('.trip-toggle').forEach(syncToggle); return; }
    let nav = 'home';
    if (a === 'plek') { viewPlace(b); nav = ''; } else if (a === 'plekken') { viewList(); nav = 'plekken'; } else if (a === 'reis') { viewTrip(); nav = 'reis'; } else viewHome();
    $$('.nav a').forEach(x => x.classList.toggle('on', x.dataset.nav === nav));
    $$('.trip-toggle').forEach(syncToggle); window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', e => { if (/#kaart$/.test(location.hash)) { const k = $('#kaart'); if (k) { k.scrollIntoView(); return; } location.hash = '#/'; return; } route(); });

  /* ---------- speler ---------- */
  const pl = $('#player'); let player = null, plList = [], plTitle = '', recBusy = false;
  const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function ordered() { return $('#plOrder').value === 'route' ? routeOrder(plList) : plList.slice().sort((a, b) => a.year - b.year); }
  function openPlayer(list, title) {
    plList = list; plTitle = title; $('#plTitle').textContent = title;
    pl.hidden = false; document.body.style.overflow = 'hidden'; audio.pause(); setPlaying(false);
    const cv = $('#tour');
    if (!player) {
      player = new PlaatTour.Player(cv, ordered(), { stop: +$('#plStop').value, url: window.SITE_URL || 'sorock.nl/plaatplekken' });
      player.onstate = syncPl; window.ppPlayer = player;
    } else { player.pause(); player.setPlaces(ordered()); player.seek(0); }
    syncPl(); $('#plPlay').focus();
    busy(true, T('De reis wordt klaargezet…'), 0);
    player.prepare(f => busy(true, T('De reis wordt klaargezet…'), f)).then(() => { busy(false); player.play(); });
  }
  function closePlayer() { if (recBusy) return; player && player.pause(); pl.hidden = true; document.body.style.overflow = ''; if (document.fullscreenElement) document.exitFullscreen(); }
  function busy(on, text, f) { $('#plBusy').hidden = !on; if (text) $('#plBusyText').textContent = text; if (f != null) $('#plBusyBar').style.width = Math.round(f * 100) + '%'; }
  function syncPl() { if (!player) return; $('#plPlay').textContent = player.playing ? '❚❚' : '▶'; $('#plPlay').setAttribute('aria-label', player.playing ? T('Pauze') : T('Afspelen')); }
  (function tick() { requestAnimationFrame(tick); if (!player || pl.hidden) return; if (document.activeElement !== $('#plSeek')) $('#plSeek').value = Math.round(player.T / player.total * 1000); $('#plTime').textContent = fmtT(player.T) + ' / ' + fmtT(player.total); })();
  document.addEventListener('click', e => { const b = e.target.closest('[data-play]'); if (!b) return; const which = b.dataset.play; if (which === 'trip') { const l = P.filter(p => trip.has(p.id)); if (l.length) openPlayer(l, T('Mijn reis')); } else openPlayer(P, T('De hele reis')); });
  $('#plClose').onclick = closePlayer;
  $('#plPlay').onclick = () => player.playing ? player.pause() : player.play();
  $('#plPrev').onclick = () => player.jump(-1); $('#plNext').onclick = () => player.jump(1);
  $('#plSeek').addEventListener('input', e => player.seek(e.target.value / 1000 * player.total));
  $('#plStop').onchange = e => player.setOption('stop', +e.target.value);
  $('#plOrder').onchange = () => { player.pause(); player.setPlaces(ordered()); player.seek(0); };
  $('#plMusic').onchange = e => {
    const v = e.target.value;
    if (v === 'own') { $('#plOwn').click(); return; }
    player.setOption('ownMusic', null); player.setOption('music', v === 'on');
  };
  $('#plOwn').onchange = async e => {
    const f = e.target.files[0]; if (!f) { $('#plMusic').value = player.opts.music ? 'on' : 'off'; return; }
    try { const ac = player.ensureAudio(); const buf = await ac.decodeAudioData(await f.arrayBuffer()); player.setOption('ownMusic', buf); $('#plMusic').querySelector('[value=own]').textContent = T('Eigen: ') + f.name.slice(0, 24); toast(T('Je eigen muziek klinkt onder de hele reis')); }
    catch (err) { toast(T('Dit geluidsbestand kan niet worden gelezen')); $('#plMusic').value = 'on'; }
  };
  $('#plFull').onclick = () => { const st = $('.pl-stage'); document.fullscreenElement ? document.exitFullscreen() : st.requestFullscreen && st.requestFullscreen(); };
  $('#plRec').onclick = async () => {
    if (recBusy) { player.cancelRecord(); return; }
    if (!PlaatTour.Player.recFormat()) { tell(T('Deze browser kan geen video opnemen. Gebruik Chrome of Edge op een computer.')); return; }
    const mins = Math.ceil(player.total / 60);
    if (!await ask(`${T('De opname duurt net zo lang als de reis: ongeveer')} ${mins} ${T(mins === 1 ? 'minuut' : 'minuten')}. ${T('Laat dit tabblad open en zichtbaar tot de opname klaar is.')}`, { ok: T('Begin opname'), danger: true })) return;
    recBusy = true; const btn = $('#plRec'); btn.innerHTML = '<span class="rec-dot" aria-hidden="true"></span>' + T('Stop opname');
    $$('#plPrev,#plNext,#plPlay,#plSeek,#plStop,#plOrder,#plMusic').forEach(x => x.disabled = true);
    try {
      const res = await player.record(s => { if (s.phase === 'laden') busy(true, T('Kaart en beelden laden…'), s.p); else { busy(false); btn.innerHTML = `<span class="rec-dot" aria-hidden="true"></span>${T('Stop opname')} · ${Math.round(s.p * 100)}%`; } });
      busy(false); const a = document.createElement('a'); a.href = URL.createObjectURL(res.blob);
      a.download = `${(window.SITE || 'Plaatplekken').toLowerCase().replace(' ', '-')}-${plTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${res.ext}`; document.body.appendChild(a); a.click(); a.remove();
      toast(`${T('Video opgeslagen als')} .${res.ext}`);
    } catch (err) { busy(false); tell(err.message); }
    recBusy = false; btn.innerHTML = '<span class="rec-dot" aria-hidden="true"></span>' + T('Opnemen als video');
    $$('#plPrev,#plNext,#plPlay,#plSeek,#plStop,#plOrder,#plMusic').forEach(x => x.disabled = false); player.pause();
  };
  document.addEventListener('keydown', e => {
    if (pl.hidden || recBusy || document.querySelector('dialog.ask[open]') || /INPUT|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return;
    if (e.key === 'Escape') closePlayer();
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); player.playing ? player.pause() : player.play(); }
    else if (e.key === 'ArrowRight' && e.target.type !== 'range') player.jump(1);
    else if (e.key === 'ArrowLeft' && e.target.type !== 'range') player.jump(-1);
  });

  /* pijltjes links/rechts: vorige/volgende plek op een plekpagina */
  document.addEventListener('keydown', e => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!pl.hidden || document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.target.isContentEditable) return;
    const a = $$('nav.pn a').find(x => /←/.test(x.textContent) === (e.key === 'ArrowLeft'));
    if (a) { e.preventDefault(); a.click(); }
  });

  saveTrip(); route();
})();
