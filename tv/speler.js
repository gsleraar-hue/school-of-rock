/* SoRock TV: speelt een draaiboek (uitzendingen/<id>.json) van begin tot eind af. */
(() => {
  const $ = id => document.getElementById(id);
  const STORING_MS = 3000, WACHT_MS = 6000, API_MS = 10000;
  const LAGEN = ['clip', 'yt', 'storing', 'einde'];
  const clip = $('clip');
  let draaiboek, items = [], nr = -1, beurt = 0, speler = null, speelt = false, timer = 0;

  // ---------- laden ----------
  const json = async pad => {
    const r = await fetch(pad, { cache: 'no-cache' });
    if (!r.ok) throw new Error(pad + ' geeft ' + r.status);
    return r.json();
  };
  async function laad() {
    const zender = await json('zender.json');
    const id = new URLSearchParams(location.search).get('u') || zender.start;
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('onbekende uitzending');
    draaiboek = await json(`uitzendingen/${id}.json`);
    // elke aflevering eindigt met de vaste slotclip
    items = [...draaiboek.items];
    if (zender.slot) items.push({ type: 'presentator', bestand: zender.slot, titel: 'Stay tuned, class!', slot: true });
    $('vandaag').textContent = 'Deze aflevering: ' + draaiboek.titel;
    const m = draaiboek.mixtape;
    $('mixtape').hidden = $('mixtekst').hidden = !m?.url;
    if (m?.url) { $('mixtape').href = m.url; $('mixtape').textContent = 'Naar ' + m.titel; }
    maakProgramma();
    $('aan').disabled = false;
  }

  // ---------- YouTube ----------
  let apiKlaar;
  function api() {
    return apiKlaar ??= new Promise((ok, fout) => {
      if (window.YT?.Player) return ok();
      window.onYouTubeIframeAPIReady = ok;
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => fout(new Error('YouTube niet bereikbaar'));
      document.head.append(s);
      setTimeout(() => fout(new Error('YouTube reageert niet')), API_MS);
    });
  }
  // Eén speler voor de hele uitzending: op een telefoon blijft de toestemming voor automatisch starten dan bewaard.
  // huidig = de video die nu mag praten; late berichten van een vorige video worden zo genegeerd.
  let huidig = null, spelerKlaar = null;
  const vanNu = e => {
    if (!huidig || huidig.beurt !== beurt) return false;
    const id = e.target.getVideoData?.()?.video_id;
    return !id || id === huidig.id;
  };
  async function youtube(item, mijn) {
    await api();
    if (mijn !== beurt) return;
    huidig = { id: item.videoId, beurt: mijn };
    toon('yt');
    if (!speler) {
      spelerKlaar = new Promise(ok => {
        speler = new YT.Player('ytspeler', {
          width: '100%', height: '100%', videoId: item.videoId,
          playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: ok,
            onStateChange: e => {
              if (!vanNu(e)) return;
              if (e.data === YT.PlayerState.PLAYING) loopt();
              if (e.data === YT.PlayerState.ENDED && speelt) volgende();
            },
            onError: e => { if (huidig?.beurt === beurt) storing('YouTube-fout ' + e.data); }
          }
        });
      });
      await spelerKlaar;
      if (mijn === beurt) speler.playVideo(); else speler.stopVideo();
      return;
    }
    await spelerKlaar;
    if (mijn === beurt) speler.loadVideoById(item.videoId);
  }
  function stopYoutube() {
    huidig = null;
    try { speler?.stopVideo?.(); } catch { /* speler nog niet klaar */ }
  }

  // ---------- presentator ----------
  function presentator(item, mijn) {
    toon('clip');
    clip.onplaying = () => { if (mijn === beurt) loopt(); };
    clip.onended = () => { if (mijn === beurt) volgende(); };
    clip.onerror = () => { if (mijn === beurt) storing('clip ontbreekt: ' + item.bestand); };
    clip.src = item.bestand;
    clip.play().catch(e => { if (mijn === beurt && e.name === 'NotAllowedError') $('verder').hidden = false; });
  }

  // ---------- regie ----------
  function toon(laag) { for (const l of LAGEN) $(l).hidden = l !== laag; }
  function loopt() { speelt = true; stuk.delete(nr); toonProgramma(); haalVoor(); clearTimeout(timer); $('verder').hidden = true; }

  function speel(n) {
    const mijn = ++beurt;
    clearTimeout(timer);
    nr = n; speelt = false;
    $('verder').hidden = true;
    clip.pause();
    stopYoutube();
    toonProgramma();
    if (n >= items.length) return einde();
    const item = items[n];
    onderschrift(item);
    // blijft het beeld stil (automatisch starten geblokkeerd), dan komt onder de speler de knop Verder
    timer = setTimeout(() => { if (mijn === beurt && !speelt) $('verder').hidden = false; }, WACHT_MS);
    if (item.type === 'youtube') youtube(item, mijn).catch(e => { if (mijn === beurt) storing(e.message); });
    else presentator(item, mijn);
  }
  const volgende = () => speel(nr + 1);
  // terug naar het vorige onderdeel; onderdelen met een storing slaan we over, anders kom je er nooit voorbij
  function vorige() {
    let n = Math.min(nr, items.length) - 1;
    while (n > 0 && stuk.has(n)) n--;
    if (n < 0 || stuk.has(n)) n = nr;
    speel(n);
  }

  // ---------- programmabalk ----------
  const stuk = new Set();
  function maakProgramma() {
    $('programma').replaceChildren(...items.map((item, n) => {
      const b = document.createElement('button');
      b.title = naam(item);
      b.setAttribute('aria-label', `${n + 1}. ${naam(item)}`);
      b.className = item.type === 'youtube' ? 'video' : '';
      b.onclick = () => speel(n);
      return b;
    }));
  }
  function toonProgramma() {
    [...$('programma').children].forEach((b, n) => {
      b.classList.toggle('geweest', n < nr);
      b.classList.toggle('stuk', stuk.has(n));
      if (n === nr) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    $('vorige').disabled = nr <= 0;
  }
  // haal de eerstvolgende presentatorclip alvast op, zodat de overgang niet hapert
  const voorraad = document.createElement('video');
  voorraad.preload = 'auto'; voorraad.muted = true;
  function haalVoor() {
    const s = items.slice(nr + 1).find(i => i.type === 'presentator');
    if (s && voorraad.getAttribute('src') !== s.bestand) voorraad.src = s.bestand;
  }

  function storing(reden) {
    console.warn('SoRock TV slaat over:', items[nr], reden);
    const mijn = ++beurt;
    stuk.add(nr); toonProgramma();
    clearTimeout(timer);
    clip.pause();
    stopYoutube();
    $('verder').hidden = true;
    toon('storing');
    timer = setTimeout(() => { if (mijn === beurt) volgende(); }, STORING_MS);
  }

  function einde() {
    clip.removeAttribute('src'); clip.load();
    toon('einde');
    $('soort').textContent = 'Einde van de uitzending';
    $('titel').textContent = draaiboek.titel;
    $('artiest').textContent = $('straks').textContent = '';
    $('volgende').hidden = true;
  }

  const naam = i => i.type === 'youtube' ? [i.artiest, i.titel].filter(Boolean).join(': ') : i.titel || 'Presentator';
  function onderschrift(item) {
    const yt = item.type === 'youtube';
    $('soort').textContent = yt ? 'Nu te zien' : 'SoRock TV: ' + draaiboek.titel;
    $('titel').textContent = item.titel || '';
    $('artiest').textContent = yt ? [item.artiest, item.jaar].filter(Boolean).join(', ') : '';
    const s = items[nr + 1];
    $('straks').replaceChildren();
    if (s && !s.slot) { const b = document.createElement('b'); b.textContent = 'Straks'; $('straks').append(b, naam(s)); }
    $('volgende').hidden = false;
  }

  // ---------- knoppen ----------
  function begin() { $('start').hidden = true; $('uitzending').hidden = false; $('tv').dataset.stand = 'aan'; speel(0); }
  $('aan').onclick = () => { api().catch(() => {}); begin(); };
  $('opnieuw').onclick = begin;
  // tv uit: beeld en geluid stoppen meteen, terug naar het startscherm
  $('uit').onclick = () => {
    beurt++; clearTimeout(timer); speelt = false;
    stopYoutube();
    clip.pause(); clip.removeAttribute('src'); clip.load();
    if (document.fullscreenElement) document.exitFullscreen();
    toon(''); nr = -1;
    $('uitzending').hidden = true; $('start').hidden = false; $('tv').dataset.stand = 'start';
    $('aan').focus();
  };
  $('volgende').onclick = volgende;
  $('vorige').onclick = vorige;
  document.addEventListener('keydown', e => {
    if ($('uitzending').hidden || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' && nr > 0) vorige();
    if (e.key === 'ArrowRight' && nr < items.length) volgende();
  });
  $('verder').onclick = () => items[nr]?.type === 'youtube' ? speler?.playVideo?.() : clip.play().catch(() => {});
  $('groot').hidden = !document.fullscreenEnabled;
  $('groot').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('tv').requestFullscreen();
  document.addEventListener('fullscreenchange', () => { $('groot').textContent = document.fullscreenElement ? 'Verlaat volledig scherm' : 'Volledig scherm'; });

  laad().catch(e => { console.error(e); $('startfout').textContent = 'De uitzending kon niet worden geladen. Ververs de pagina en probeer het opnieuw.'; });
})();
