/* Plaatplekken – taal (nl/en). Laden na data.js en data-en.js, vóór tour.js en app.js. */
(function () {
  'use strict';
  const qs = new URLSearchParams(location.search).get('lang');
  let stored = null; try { stored = localStorage.getItem('pp-lang'); } catch (e) { }
  const auto = /^nl\b/i.test(navigator.language || 'nl') ? 'nl' : 'en';
  // Engelse ingang /recordplaces/ (zelfde bestanden via <base>); de map in het adres bepaalt de taal
  const EN_PATH = /\/recordplaces\//.test(location.pathname), NL_PATH = /\/plaatplekken\//.test(location.pathname);
  if (NL_PATH && qs === 'en') { location.replace(location.pathname.replace(/\/plaatplekken\//, '/recordplaces/') + location.hash); }
  const LANG = EN_PATH ? 'en' : NL_PATH ? 'nl' : qs === 'en' || qs === 'nl' ? qs : stored === 'en' || stored === 'nl' ? stored : auto;
  if (qs) try { localStorage.setItem('pp-lang', qs); } catch (e) { }
  window.SITE_URL = /sorock\.nl$/.test(location.hostname) || NL_PATH || EN_PATH ? (LANG === 'en' ? 'sorock.nl/recordplaces' : 'sorock.nl/plaatplekken') : 'sorock.nl/plaatplekken';
  window.LANG = LANG;
  document.documentElement.lang = LANG;

  const EN = {
    // algemeen
    '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers': '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    'Open voor bezoek': 'Open to visitors', 'Alleen met rondleiding of op bepaalde dagen': 'Only on a tour or on certain days',
    'Alleen van buiten te zien': 'Only visible from outside', 'Oorspronkelijke plek verdwenen': 'Original site has gone',
    'Luister op Apple Music': 'Listen on Apple Music', 'Luister naar': 'Listen to', 'op Apple Music': 'on Apple Music',
    'De muziekfragmenten van Apple mogen niet in een video. De opname is daarom zonder muziek, tenzij je eigen muziek kiest.': 'Apple’s music previews may not be used in a video, so the recording has no music unless you choose your own.',
    'In mijn reis': 'In my trip', 'Mee op reis': 'Add to trip', 'staat in je reis': 'is in your trip', 'uit je reis gehaald': 'removed from your trip',
    'Lees het verhaal →': 'Read the story →', 'Hoes van': 'Sleeve of', 'nu': 'today',
    // voorpagina
    'plekken': 'places', 'plek': 'place', 'tot': 'to', 'steden': 'cities', 'landen': 'countries', 'land': 'country', 'jaar muziek': 'years of music',
    'Waar de muziek werd <em>gemaakt</em>': 'Where the music was <em>made</em>',
    'Een zebrapad in Londen, een studio in Memphis, een besneeuwde straat in New York. Ontdek de plekken achter beroemde platen, lees wat daar gebeurde en zet je eigen reis langs de plekken in elkaar.':
      'A zebra crossing in London, a studio in Memphis, a snowy street in New York. Discover the places behind famous records, read what happened there and put together your own trip past them.',
    'Speel de hele reis': 'Play the whole trip', 'Naar de kaart': 'To the map', 'De kaart': 'The map', 'Zoom in tot op de stoep': 'Zoom in to the pavement',
    'Filter op tijd': 'Filter by time', 'Zoek een plaat, artiest of plaats op de kaart': 'Search the map for a record, artist or place', 'Zoek op de kaart': 'Search the map', 'Niets gevonden': 'Nothing found', 'Alles': 'All', 'jaren': 'the', 'Kaart met alle plekken': 'Map of all places',
    'Op volgorde van jaar': 'In order of year', 'Alle plekken': 'All places',
    'Kies wat je wilt zien en zet het in je reis. Die kun je afspelen en als video opslaan.': 'Pick what you want to see and add it to your trip. You can play it back and save it as a video.',
    'Bekijk alle': 'See all',
    // lijst
    'Zoek op artiest, plaat of stad': 'Search by artist, record or city', 'Zoeken': 'Search', 'Land': 'Country', 'Alle landen': 'All countries',
    'Sorteren': 'Sort', 'Op jaartal': 'By year', 'Op naam': 'By name', 'Op stad': 'By city', 'Niets gevonden. Probeer een andere zoekterm.': 'Nothing found. Try another search.',
    // plekpagina
    'Pauze': 'Pause', 'Luister naar een stukje': 'Listen to a snippet', 'Ontdek de plek': 'Discover the place', 'Kijk goed': 'Look closely',
    'Wat je op de foto van nu nog terugziet van het verhaal.': 'What you can still see of the story in today\u2019s photo.',
    'Kijkpunt': 'Point', 'Op de hoes': 'On the sleeve', 'Silhouet': 'Silhouette', 'TOEN': 'THEN', 'NU': 'NOW',
    'Schuif tussen de hoes van toen en de plek nu': 'Slide between the sleeve then and the place now',
    '← Alle plekken': '← All places', 'Bezoeken': 'Visiting', 'Erheen': 'Getting there', 'Adres': 'Address', 'Wat kun je zien': 'What you can see', 'Tip': 'Tip',
    'Open in Google Maps ↗': 'Open in Google Maps ↗', 'Kaart van': 'Map of', 'In de buurt': 'Nearby', 'Vorige en volgende plek': 'Previous and next place', 'Vorige plek': 'Previous place', 'Volgende plek': 'Next place',
    'Dit fragment kan niet worden afgespeeld': 'This snippet cannot be played', 'Waar de muziekgeschiedenis werd gemaakt': 'Where music history was made', 'Alle plekken, verhalen en bezoektips op ': 'All places, stories and visiting tips at ', 'Klik nog een keer om te luisteren': 'Click again to listen', 'Deze plek bestaat niet': 'This place does not exist', 'Bekijk alle plekken': 'See all places',
    // reis
    'Mijn reis': 'My trip', 'Stel je reis samen': 'Put your trip together', 'Je reis is nog leeg': 'Your trip is still empty',
    'Klik bij een plek op <b>Mee op reis</b>. Hier zie je daarna alles per land en stad, met een wandelroute in Google Maps. Je kunt je reis ook afspelen en als video opslaan.':
      'Click <b>Add to trip</b> on a place. Here you will then see everything by country and city, with a walking route in Google Maps. You can also play your trip and save it as a video.',
    'Of begin met een stad:': 'Or start with a city:', 'in': 'in', 'Speel mijn reis': 'Play my trip', 'Reis leegmaken': 'Clear trip',
    'Wandelroute in Google Maps ↗': 'Walking route in Google Maps ↗', 'Op de kaart ↗': 'On the map ↗', 'uit je reis halen': 'remove from your trip',
    'Wil je alle plekken uit je reis halen?': 'Remove all places from your trip?',
    'Leegmaken': 'Clear', 'Annuleren': 'Cancel', 'OK': 'OK',
    'Plaatplekken – waar de muziek werd gemaakt': 'Record Places – where the music was made',
    // verras me
    'Verras me': 'Surprise me', 'Geen idee waar je wilt beginnen? Dan kiezen wij een reis van acht plekken.': 'No idea where to start? We will pick a trip of eight places for you.',
    'Londen': 'London', 'Verenigd Koninkrijk': 'United Kingdom', 'Nederland': 'The Netherlands', 'Platenhoezen': 'Album covers', 'Platenhoezen, deel 2': 'Album covers, part 2', 'Studio\'s': 'Studios', 'Vreemde plekken': 'Strange places',
    'Het zuiden van Amerika': 'The American South', 'Californië': 'California', 'Duitsland': 'Germany', 'Kriskras over de wereld': 'All over the world',
    'Op reis met Pink Floyd': 'On the road with Pink Floyd', 'Op reis met The Beatles': 'On the road with The Beatles', 'Waar Londen muziekgeschiedenis schreef': 'Where London made music history',
    'Waar de Britse muziekgeschiedenis werd gemaakt': 'Where British music history was made', 'Waar Nederland muziekgeschiedenis schreef': 'Where the Netherlands made music history',
    'Waar de hoesfoto\'s zijn gemaakt': 'Where the album covers were shot', 'Nog meer hoesfoto\'s en waar ze zijn gemaakt': 'More album covers and where they were shot', 'De studio\'s waar de platen zijn gemaakt': 'The studios where the records were made',
    'Muziek van plekken die nooit een studio waren': 'Music from places that were never a studio', 'Een roadtrip van Memphis naar New Orleans': 'A road trip from Memphis to New Orleans',
    'Een roadtrip van Folsom Prison naar San Diego': 'A road trip from Folsom Prison to San Diego', 'Een roadtrip van Hamburg naar Berlijn': 'A road trip from Hamburg to Berlin',
    'Waar New York muziekgeschiedenis schreef': 'Where New York made music history', 'Elke plek in een ander land': 'Every place in a different country',
    // speler
    'De hele reis': 'The whole trip', 'De reis wordt klaargezet…': 'Getting the trip ready…', 'Afspelen': 'Play',
    'Je eigen muziek klinkt onder de hele reis': 'Your own music now plays under the whole trip', 'Dit geluidsbestand kan niet worden gelezen': 'This audio file cannot be read', 'Eigen: ': 'Own: ',
    'Deze browser kan geen video opnemen. Gebruik Chrome of Edge op een computer.': 'This browser cannot record video. Use Chrome or Edge on a computer.',
    'De opname duurt net zo lang als de reis: ongeveer': 'The recording takes as long as the trip: about', 'minuut': 'minute', 'minuten': 'minutes',
    'Laat dit tabblad open en zichtbaar tot de opname klaar is. Beginnen?': 'Keep this tab open and visible until the recording is done. Start?',
    'Laat dit tabblad open en zichtbaar tot de opname klaar is.': 'Keep this tab open and visible until the recording is done.', 'Begin opname': 'Start recording',
    'Stop opname': 'Stop recording', 'Kaart en beelden laden…': 'Loading map and images…', 'Video opgeslagen als': 'Video saved as', 'Opnemen als video': 'Record as video',
    // video
    'OP WEG NAAR · ': 'ON THE WAY TO · ', 'KIJK': 'LOOK', 'OP DE HOES': 'ON THE SLEEVE', 'EEN REIS LANGS': 'A TRIP PAST', 'PLEKKEN': 'PLACES',
    'EINDE VAN DE REIS': 'END OF THE TRIP', 'Kaart © OpenStreetMap-bijdragers': 'Map © OpenStreetMap contributors',
    'Deze browser kan geen video opnemen. Gebruik Chrome of Edge.': 'This browser cannot record video. Use Chrome or Edge.',
  };
  const T = s => LANG === 'en' && Object.prototype.hasOwnProperty.call(EN, s) ? EN[s] : s;
  window.T = T;

  /* gegevens: Engelse teksten en namen invoegen */
  const CITY = { 'Bij Fredericksburg (Texas)': 'Near Fredericksburg (Texas)', 'Parijs (Roissy)': 'Paris (Roissy)', 'Caïro': 'Cairo', 'Peking': 'Beijing', 'Honolulu (Hawaï)': 'Honolulu (Hawaii)', 'Los Angeles (Californië)': 'Los Angeles (California)', 'Sun City (Noordwest)': 'Sun City (North West)', 'Sankt Goarshausen (Rijnland-Palts)': 'Sankt Goarshausen (Rhineland-Palatinate)', 'Brussel': 'Brussels', 'Monterey (Californië)': 'Monterey (California)', 'Ho Chi Minh-stad': 'Ho Chi Minh City', 'Milaan': 'Milan', 'Gizeh': 'Giza', 'Hongkong': 'Hong Kong', 'Qonce (Oost-Kaap)': 'Qonce (Eastern Cape)', 'Burra (Zuid-Australië)': 'Burra (South Australia)', 'Kopenhagen': 'Copenhagen', 'Athene': 'Athens', 'Lissabon': 'Lisbon', 'Belgrado': 'Belgrade', 'Genua': 'Genoa', 'Sète': 'Sète', 'Grândola (Alentejo)': 'Grândola (Alentejo)', 'Macon (Georgia)': 'Macon (Georgia)',  'Londen': 'London', 'Den Haag': 'The Hague', 'Den Haag (Scheveningen)': 'The Hague (Scheveningen)', 'Berlijn': 'Berlin', 'Tokio': 'Tokyo', 'Keulen': 'Cologne', 'Mexico-Stad': 'Mexico City', 'Isleworth (Londen)': 'Isleworth (London)', 'Romford (Londen)': 'Romford (London)', 'Pompeï': 'Pompeii', 'Parijs': 'Paris', 'Addis Abeba': 'Addis Ababa', 'Kaapstad': 'Cape Town', 'Matala (Kreta)': 'Matala (Crete)', 'Batheaston (bij Bath)': 'Batheaston (near Bath)', 'München': 'Munich', 'Sausalito (Californië)': 'Sausalito (California)', 'San Quentin (Californië)': 'San Quentin (California)', 'West Hollywood (Californië)': 'West Hollywood (California)', 'Venetië': 'Venice', 'Hampton (Londen)': 'Hampton (London)', 'Burbank (Californië)': 'Burbank (California)', 'Lee Vining (Californië)': 'Lee Vining (California)', 'Sint-Petersburg': 'Saint Petersburg', 'Malibu (Californië)': 'Malibu (California)', 'Daly City (Californië)': 'Daly City (California)', 'Berkeley (Californië)': 'Berkeley (California)', 'Twickenham (Londen)': 'Twickenham (London)', 'Nörvenich (Noordrijn-Westfalen)': 'Nörvenich (North Rhine-Westphalia)', 'Atuona (Hiva Oa, Marquesaseilanden)': 'Atuona (Hiva Oa, Marquesas Islands)' };
  const COUNTRY = { 'Kroatië': 'Croatia', 'Mali': 'Mali', 'Estland': 'Estonia', 'Tsjechië': 'Czech Republic', 'China': 'China', 'Dominicaanse Republiek': 'Dominican Republic', 'Argentinië': 'Argentina', 'Egypte': 'Egypt', 'Nieuw-Zeeland': 'New Zealand', 'Hongkong': 'Hong Kong', 'Australië': 'Australia', 'Ethiopië': 'Ethiopia', 'Brazilië': 'Brazil', 'Cuba': 'Cuba', 'Duitsland': 'Germany', 'Frankrijk': 'France', 'Griekenland': 'Greece', 'Italië': 'Italy', 'Marokko': 'Morocco', 'Mexico': 'Mexico', 'IJsland': 'Iceland', 'Ierland': 'Ireland', 'Canada': 'Canada', 'Spanje': 'Spain', 'Montserrat (Brits overzees gebied)': 'Montserrat (British Overseas Territory)', 'India': 'India', 'Jamaica': 'Jamaica', 'Japan': 'Japan', 'Nederland': 'Netherlands', 'Nigeria': 'Nigeria', 'Verenigd Koninkrijk': 'United Kingdom', 'Verenigde Staten': 'United States', 'Zuid-Afrika': 'South Africa', 'Zwitserland': 'Switzerland', 'Zweden': 'Sweden', 'Polen': 'Poland', 'Oostenrijk': 'Austria', 'Portugal': 'Portugal', 'België': 'Belgium', 'Denemarken': 'Denmark', 'Servië': 'Serbia', 'Peru': 'Peru', 'Frans-Polynesië': 'French Polynesia', 'Rusland': 'Russia' };
  const KIND = { 'Plaat': 'Album', 'Nummer': 'Song', 'Liveplaat': 'Live album', 'Single': 'Single' };
  if (LANG === 'en' && window.PLEKKEN) {
    const tr = window.PLEKKEN_EN || {};
    window.PLEKKEN.forEach(p => {
      p.city = CITY[p.city] || p.city; p.country = COUNTRY[p.country] || p.country; if (p.kind) p.kind = KIND[p.kind] || p.kind;
      const e = tr[p.id]; if (!e) return;
      ['name', 'kop', 'story'].forEach(k => { if (e[k]) p[k] = e[k]; });
      if (e.sections && e.sections.length) p.sections = e.sections.map((s, i) => { const o = p.sections && p.sections[i]; return o && o.img ? Object.assign({}, s, { img: Object.assign({}, o.img, s.imgCap ? { cap: s.imgCap } : {}) }) : s; });
      if (e.look && p.look) p.look = p.look.map((l, i) => e.look[i] && e.look[i].tekst ? Object.assign({}, l, { tekst: e.look[i].tekst }) : l);
      if (e.silLabel && p.sil) p.sil = Object.assign({}, p.sil, { label: e.silLabel });
      if (e.visit && p.visit) p.visit = Object.assign({}, p.visit, e.visit, { status: p.visit.status });
    });
  }

  window.SITE = LANG === 'en' ? 'Record Places' : 'Plaatplekken';
  /* vaste teksten in index.html */
  const set = (sel, txt, attr) => document.querySelectorAll(sel).forEach(el => { if (attr) el.setAttribute(attr, txt); else el.textContent = txt; });
  if (LANG === 'en') {
    const plek = document.body && document.body.dataset.plek;   // losse plekpagina's hebben al een eigen Engelse titel en beschrijving
    if (!plek) document.title = EN['Plaatplekken – waar de muziek werd gemaakt'];
    const md = document.querySelector('meta[name=description]'); if (md && !plek) md.content = 'A trip past the places where famous records were recorded, photographed and played. With a map, stories, visiting tips and a playable trip.';
    set('.skip', 'Skip to content'); set('.logo', 'Record Places, to the front page', 'aria-label'); const lg = document.querySelector('.logo'); if (lg) lg.lastChild.textContent = 'Record Places'; set('.nav', 'Main menu', 'aria-label');
    set('.nav [data-nav=home]', 'Map'); set('.nav [data-nav=plekken]', 'All places');
    const r = document.querySelector('.nav [data-nav=reis]'); if (r) r.firstChild.textContent = 'My trip ';
    const hb = document.querySelector('header [data-play=all]'); if (hb) hb.lastChild.textContent = 'Play the trip';
    const f = document.querySelector('.foot p'); if (f) f.innerHTML = '<strong>Record Places</strong> is a trip past places where music history was written. Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors.';
    const so = document.querySelector('.sor'); if (so) { so.href = 'https://sorock.nl/en/'; so.title = 'A School of Rock project'; so.setAttribute('aria-label', 'To School of Rock'); }
    const sf = document.querySelector('.sor-foot'); if (sf) { sf.href = 'https://sorock.nl/en/'; sf.querySelector('span').innerHTML = 'A <strong>School of Rock</strong> project: the history of pop music in thirteen mixtapes'; }
    set('#player', 'Play the trip', 'aria-label'); set('#plClose', 'Close', 'aria-label'); set('#plTitle', 'The trip'); set('#tour', 'Trip past the places', 'aria-label');
    set('#plBusyText', 'Loading…'); set('#plCancel', 'Stop recording'); set('#plPrev', 'Previous place', 'aria-label'); set('#plPlay', 'Play', 'aria-label');
    set('#plNext', 'Next place', 'aria-label'); set('#plSeek', 'Position in the trip', 'aria-label'); set('#plFull', 'Full screen'); set('#plAgain', 'Another surprise');
    const lab = (id, t) => { const s = document.getElementById(id); if (s && s.parentNode.firstChild.nodeType === 3) s.parentNode.firstChild.textContent = t + ' '; };
    lab('plStop', 'Per place'); lab('plOrder', 'Order'); lab('plMusic', 'Music');
    const o = (id, v, t) => { const x = document.querySelector(`#${id} option[value="${v}"]`); if (x) x.textContent = t; };
    o('plOrder', 'jaar', 'By year'); o('plOrder', 'route', 'As a route'); o('plMusic', 'on', 'Snippets'); o('plMusic', 'off', 'Off'); o('plMusic', 'own', 'Own music…');
    const rec = document.getElementById('plRec'); if (rec) rec.lastChild.textContent = 'Record as video';
  }
  if (document.querySelector('base')) document.addEventListener('click', e => { const l = e.target.closest && e.target.closest('a[href^="#"]'); if (!l || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey) return; e.preventDefault(); location.hash = l.getAttribute('href'); }, true);
  /* taalknop */
  const top = document.querySelector('header.top'), play = top && top.querySelector('[data-play=all]');
  if (top) {
    const other = LANG === 'en' ? 'nl' : 'en', a = document.createElement('a');
    a.className = 'lang'; a.href = `?lang=${other}`; a.hreflang = other; a.lang = other; a.textContent = other.toUpperCase();
    a.setAttribute('aria-label', other === 'en' ? 'English version' : 'Nederlandse versie');
    // zelfde pagina in de andere taal (ook plek/<id>/); op de worker staat de Nederlandse versie in de root
    const otherPath = EN_PATH ? location.pathname.replace(/\/recordplaces\//, /sorock\.nl$/.test(location.hostname) ? '/plaatplekken/' : '/') : NL_PATH ? location.pathname.replace(/\/plaatplekken\//, '/recordplaces/') : LANG === 'nl' ? '/recordplaces' + location.pathname : null;
    if (otherPath) a.href = otherPath;
    a.addEventListener('click', e => { e.preventDefault(); try { localStorage.setItem('pp-lang', other); } catch (er) { } location.href = (otherPath || location.pathname + `?lang=${other}`) + location.hash; });
    top.insertBefore(a, play);
  }
})();
