import { isSimulation, timeline, controls, describeTime } from './frontend/replay.js';
let replay = null;
// SKIDO-TRAP. GitHub Pages reads files locally. Only the Python app enables the station API.
import { makeSnapshot, parseExport } from './frontend/readings.js';
import { entries } from './frontend/rice-guide.js';
import { icon } from './frontend/symbols.js';
import { demo, readAll, save, id, districts } from './data.js';
import { mountFieldbook } from './frontend/fieldbook.js';
import { mountScanner } from './scanner.js';

const $ = (name) => document.getElementById(name),
  main = $('main');
const station = document.documentElement.dataset.station === 'yes';
const tr = (en, ml) => (lang === 'ml' ? ml : en),
  label = (pair) => tr(...pair);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const stamp = (t) =>
  new Date(t).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }) + ' IST';
const sampleData = makeSnapshot(demo().rows);
let state = sampleData,
  sample = true,
  lang = 'en',
  historyMode = false,
  online = false,
  remembered = false;
let route = '',
  scanner,
  toastTimer,
  range = 24,
  metricIndex = 1,
  stage = 0,
  category = "all",
  query = '',
  epoch = 0;
function notify(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4000);
}
function modal(title, body) {
  $('inside').innerHTML = `<div class="heading"><h2 id="sheet-title">${esc(title)}</h2>
   <button class="round" id="close" aria-label="${tr('Close', 'അടയ്ക്കൂ')}">${icon('x')}</button></div>${body}`;
  $('close').onclick = () => $('sheet').close();
  $('sheet').showModal();
  $('sheet').scrollTop = 0;
}
$('sheet').onclick = (e) => {
  if (e.target === $('sheet')) $('sheet').close();
};
const pref = (name, value) => save('prefs', [{ id: name, value }]);
const back = () => `<a class="back" href="#home">${icon('arrow-left')}${tr('Home', 'ഹോം')}</a>`;
function reading(key) {
  const n = state.latest?.[key];
  return n == null
    ? '—'
    : n.toFixed(key === 'vpd' ? 2 : key === 'adc' || key === 'wet_index' ? 0 : 1);
}
function origin() {
  if (replay) return tr('Simulation', 'പരീക്ഷണം');
  if (sample) return tr('Sample data', 'മാതൃകാ ഡാറ്റ');
  if (state.historical) return tr('Saved readings', 'സൂക്ഷിച്ച അളവുകൾ');
  return !online
    ? tr('Station offline', 'സ്റ്റേഷൻ ഓഫ്‌ലൈൻ')
    : state.config.error || state.now - state.latest.ts > 150
      ? tr('Last reading', 'അവസാന അളവ്')
      : tr('Live station', 'തത്സമയം');
}
const sensorNames = () => [
  ['air', tr('Air temp', 'താപനില'), '°C', 1, '#ac5929', 'thermometer'],
  ['rh', tr('Humidity', 'ഈർപ്പം'), '%', 2, '#00688c', 'droplets'],
  ['soil', tr('Soil temp', 'മണ്ണിലെ ചൂട്'), '°C', 6, '#77582e', 'sprout'],
  ['water', tr('Water temp', 'ജലത്തിലെ ചൂട്'), '°C', 4, '#008289', 'waves'],
  ['vpd', 'VPD', 'kPa', 3, '#655598', 'wind'],
  ['adc', tr('Rain plate', 'മഴ സെൻസർ'), 'ADC', 7, '#276fa0', 'cloud-rain'],
  ['wet_index', tr('Wetness', 'ഇലനനവ്'), '/100', 5, '#467524', 'leaf'],
];
function metrics() {
  return sensorNames().filter(
    ([key, , , i]) =>
      ['air', 'rh', 'vpd'].includes(key) ||
      state.latest?.[key] != null ||
      state.points.some((p) => p[i] != null),
  );
}
function valueTile([key, title, unit, , , symbol]) {
  return `<div class="value"><span>${icon(symbol)}${title}</span><strong>${reading(key)}<small>${unit}</small></strong></div>`;
}
function conditions() {
  const sensors = metrics().slice(0, 3);
  const inspect =
    !sample && !state.historical && online && state.advice.some((a) => a.state === 'inspect');
  return `<div class="sky">
   <div class="sky-title"><h1>${tr('My paddy field', 'എന്റെ പാടം')}</h1><span class="source">${origin()}</span></div>
   ${sample ? '' : `<p class="when">${stamp(state.latest.ts * 1000)}</p>`}
   <div class="values">${sensors.map(valueTile).join('')}</div>
   <a class="more" href="#field">${inspect ? tr('Field check due', 'പാടം പരിശോധിക്കൂ') : sample ? tr('Open my readings', 'അളവുകൾ തുറക്കൂ') : tr('View field details', 'കൂടുതൽ വിവരങ്ങൾ')}${icon('arrow-right')}</a>
 </div>`;
}
function home() {
  main.innerHTML = `<section id="conditions">${conditions()}</section>
 <section class="leaf-check"><h2>${tr('Check a rice leaf', 'നെല്ലില പരിശോധിക്കൂ')}</h2>
 <p>${tr('Take a photo to check for visible spots.', 'ഇലയിലെ പാടുകൾ കണ്ടെത്താൻ ഒരു ചിത്രം എടുക്കൂ.')}</p>
 <a class="btn primary" href="#scan">${icon('camera')}${tr('Scan a leaf', 'സ്കാൻ ചെയ്യൂ')}</a></section>
 <section class="preview"><div class="heading"><h2>${tr('Pests & diseases', 'കീടങ്ങളും രോഗങ്ങളും')}</h2>
 <a class="more" href="#guide">${tr('View all', 'എല്ലാം')}${icon('arrow-right')}</a></div>
 <div class="tiles">${entries.slice(0, 4).map(tile).join('')}</div></section>`;
}
const kind = (e) =>
  [
    tr('Insect pest', 'കീടം'),
    tr('Fungal disease', 'കുമിൾ രോഗം'),
    tr('Bacterial disease', 'ബാക്ടീരിയ രോഗം'),
    tr('Comparison', 'താരതമ്യം'),
  ][e.type];
const tile = (e) =>
  `<button class="tile" data-guide="${e.key}"><img src="./assets/${e.img}.webp" alt=""><strong>${label(e.name)}</strong><small>${kind(e)}</small></button>`;
function guide() {
  const stages = [
    tr('All stages', 'എല്ലാം'),
    tr('Seedling', 'ഞാറ്'),
    tr('Vegetative', 'വളർച്ച'),
    tr('Flowering', 'പൂവിടൽ'),
    tr('Grain filling', 'മണി നിറയൽ'),
    tr('Harvest', 'വിളവെടുപ്പ്'),
  ];
  const types = [['all',tr('All topics','എല്ലാ വിഷയങ്ങളും')],['disease',tr('Diseases','രോഗങ്ങൾ')],['pest',tr('Pests','കീടങ്ങൾ')]];
  const hint = tr('Search pests and diseases', 'കീടങ്ങളെയും രോഗങ്ങളെയും തിരയൂ');
  main.innerHTML = `<h1>${tr('Field guide', 'പാടവഴികാട്ടി')}</h1><div class="guide-search"><label class="find">${icon('search')}<input type="search" id="find" aria-label="${hint}" placeholder="${hint}" value="${esc(query)}"></label>
 <select id="topic-filter" aria-label="${tr('Topic','വിഷയം')}">${types.map(([id,name])=>`<option value="${id}" ${category===id?'selected':''}>${name}</option>`).join('')}</select></div>
 <div class="chips">${stages.map((s, i) => `<button data-stage="${i}" aria-pressed="${stage === i}">${s}</button>`).join('')}</div>
 <p class="guide-count" id="guide-count" role="status"></p>
 <div class="tiles catalogue" id="results"></div>`;
  $('topic-filter').onchange = (e) => {
    category = e.target.value;
    filterGuide();
  };
  $('find').oninput = (e) => {
    query = e.target.value;
    filterGuide();
  };
  main.querySelectorAll('[data-stage]').forEach(
    (b) =>
      (b.onclick = () => {
        stage = +b.dataset.stage;
        main
          .querySelectorAll('[data-stage]')
          .forEach((x) => x.setAttribute('aria-pressed', x === b));
        filterGuide();
      }),
  );
  filterGuide();
}
function filterGuide() {
  const items = entries.filter(
    (e) =>
      (!stage || e.stages.includes(stage)) &&
      (category === 'all' || (category === 'disease' ? [1,2].includes(e.type) : e.type === 0)) &&
      [...e.name, e.aliases, kind(e)].join(' ').normalize().toLowerCase().replaceAll('-', ' ')
        .includes(query.trim().normalize().toLowerCase().replaceAll('-', ' ')),
  );
  $('guide-count').textContent = tr(`${items.length} of ${entries.length} topics · Tap a photo to compare signs`,
    `${entries.length} വിഷയങ്ങളിൽ ${items.length} എണ്ണം · ലക്ഷണങ്ങൾ അറിയാൻ ചിത്രത്തിൽ തൊടൂ`);
  $('results').innerHTML =
    items.map(tile).join('') ||
    `<p>${tr('No match. Try another stage or name.', 'മറ്റൊരു പേരോ വളർച്ചാ ഘട്ടമോ തിരഞ്ഞെടുക്കൂ.')}</p>`;
}
function detail(e) {
  modal(
    label(e.name),
    `<img class="specimen" src="./assets/${e.img}.webp" alt="${label(e.name)}">
 ${e.altImg ? `<div class="guide-pair"><button type="button" aria-pressed="true" data-frame="${e.img}">${tr('Photo 1','ചിത്രം 1')}</button><button type="button" aria-pressed="false" data-frame="${e.altImg}">${tr('Photo 2','ചിത്രം 2')}</button></div>` : ''}
 <p class="guide-kind">${kind(e)}</p>
 <h3>${tr('What to look for', 'എന്ത് ശ്രദ്ധിക്കണം')}</h3><p>${label(e.look)}</p>
 <h3>${tr('In the field', 'പാടത്ത് ചെയ്യേണ്ടത്')}</h3><p>${label(e.next)}</p>
 <a class="more" target="_blank" rel="noopener" href="${e.source}">${tr('Read the field reference', 'കൂടുതൽ വായിക്കൂ')}${icon('arrow-up-right')}</a>`,
  );
  const photos = $('inside').querySelectorAll('[data-frame]');
  for (const photo of photos) photo.onclick = () => {
    $('inside').querySelector('.specimen').src = './assets/' + photo.dataset.frame + '.webp';
    for (const option of photos) option.setAttribute('aria-pressed', String(option===photo));
  };
}
main.addEventListener('click', (event) => {
  const button = event.target.closest('[data-guide]');
  if (button) detail(entries.find((x) => x.key === button.dataset.guide));
});

async function api(path, body) {
  const opts =
    body instanceof FormData
      ? { method: 'POST', body }
      : body
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }
        : {};
  const response = await fetch('./api/' + path, { cache: 'no-store', ...opts });
  if (!response.ok) throw Error('API ' + response.status);
  return response.json();
}
let request = 0,
  local = null;
function setting(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function reminders() {
  if (
    sample ||
    state.historical ||
    !online ||
    !('Notification' in window) ||
    Notification.permission !== 'granted' ||
    setting('skido-alerts') !== 'yes'
  )
    return;
  for (const a of state.advice.filter((x) => x.state === 'inspect')) {
    const event = state.alerts.find((x) => x.rule === a.rule);
    if (!event) continue;
    const key = 'skido-event-' + a.rule;
    const token = state.config.node + '@' + event.started;
    if (setting(key) === token) continue;
    try {
      const note = new Notification('SKIDO-TRAP', { body: tr(a.message, a.ml), tag: key });
      note.onclick = () => {
        window.focus();
        location.hash = 'field';
        note.close();
      };
      localStorage.setItem(key, token);
    } catch {}
  }
}
async function refresh() {
  if (replay) return;
  const seq = ++request;
  try {
    const next = await api('dashboard?history=' + historyMode);
    if (seq !== request) return;
    online = true;
    local = next;
    sample = !next.latest;
    state = sample ? sampleData : next;
    reminders();
  } catch {
    if (seq !== request) return;
    online = false;
  }
  if (route === 'home') $('conditions').innerHTML = conditions();
  if (route === 'field') updateField();
}
function replayAt(i) {
  replay.cursor = i;
  state = makeSnapshot(replay.data.slice(0,i+1));
  sample = false;
  metricIndex = 3;
  if (route === 'field') updateField();
  if (route === 'home') home();
}
function field() {
  main.innerHTML = `${back()}<h1>${tr('Field conditions', 'പാടത്തെ കാലാവസ്ഥ')}</h1>
 <section class="box import">
   <button class="btn primary" id="openFile">${icon('file-up')}${tr('Open ESP32 file', 'ESP32 ഫയൽ തുറക്കൂ')}</button>
   <input type="file" hidden id="file" accept=".csv,.json">
   <span>${station ? tr('JSON or CSV · Imports go to SQLite on this laptop.', 'JSON / CSV · ഈ ലാപ്ടോപ്പിലെ SQLite-ൽ സൂക്ഷിക്കും.') : tr('JSON or CSV · Opens only in this tab.', 'JSON / CSV · ഈ ടാബിൽ മാത്രം തുറക്കും.')}</span>
   <div id="storage"></div>
 </section>
 ${
   station
     ? `<section class="box"><form id="connect">
 <label>${tr('ESP32 Wi-Fi address', 'ESP32 വൈഫൈ വിലാസം')}<input required id="address" placeholder="192.168.1.50" value="${esc(local?.config.node)}"></label>
 <button class="btn">${tr('Connect', 'ബന്ധിപ്പിക്കൂ')}</button></form><p class="help" id="status"></p></section>`
     : ''
 }
 <div id="dashboard"></div>`;
  $('openFile').onclick = () => $('file').click();
  $('file').onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5000000) throw Error('size');
      const raw = await file.text();
      const simulated = isSimulation(raw);
      const rows = parseExport(raw, simulated);
      if (simulated) {
        const next = timeline(rows);
        ++request;
        next.restore = replay?.restore ?? {state, sample, metricIndex};
        replay = next;
        replayAt(rows.length-1);
        return;
      }
      if (station) {
        await api('history', rows);
        replay = null;
        historyMode = true;
        await refresh();
      } else {
        if (remembered) await pref('skido-history', null);
        remembered = false;
        replay = null;
        state = makeSnapshot(rows);
        sample = false;
        if (route === 'field') updateField();
        if (route === 'home') home();
      }
      notify(rows.length + tr(' readings opened', ' അളവുകൾ തുറന്നു'));
    } catch {
      notify(
        tr(
          'Could not open this file. Check the SKIDO format and timestamps.',
          'ഫയൽ തുറക്കാനായില്ല. രൂപവും സമയവും പരിശോധിക്കൂ.',
        ),
      );
    }
  };
  if (station)
    $('connect').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('connect', { address: $('address').value.trim() });
        historyMode = false;
        await refresh();
      } catch {
        notify(tr('Could not connect. Check the IP and Wi-Fi.', 'IP വിലാസവും വൈഫൈയും പരിശോധിക്കൂ.'));
      }
    };
  updateField();
}
function updateField() {
  const cfg = local?.config;
  if ($('connect')) $('connect').closest('section').hidden = !!replay;
  if (replay) {
    main.querySelector('.import span').textContent = tr('Test data stays in this tab.', 'പരീക്ഷണ ഡാറ്റ ഈ ടാബിൽ മാത്രം.');
    $('storage').innerHTML = '<button class="more" id="stopSim"></button>';
    $('stopSim').textContent = tr('Close simulation', 'പരീക്ഷണം അവസാനിപ്പിക്കുക');
    $('stopSim').onclick = () => {
      ({state, sample, metricIndex} = replay.restore);
      replay = null;
      field();
      if (station) refresh();
    };
  } else if (station) {
    main.querySelector('.import span').textContent = tr('JSON or CSV · Imports go to SQLite on this laptop.', 'JSON / CSV · ഈ ലാപ്ടോപ്പിലെ SQLite-ൽ സൂക്ഷിക്കും.');
    $('status').textContent = !online
      ? tr('Cannot reach the laptop server.', 'സെർവറുമായി ബന്ധപ്പെടാനാകുന്നില്ല.')
      : cfg?.error
        ? tr(
            'No response from the node. Check power and Wi-Fi.',
            'നോഡിൽ നിന്ന് മറുപടിയില്ല. വൈഫൈയും പവറും പരിശോധിക്കൂ.',
          )
        : cfg?.node
          ? cfg.node + ' · ' + tr('Collecting in the background', 'അളവുകൾ ശേഖരിക്കുന്നു')
          : tr('Use the address from Serial Monitor.', 'സീരിയൽ മോണിറ്ററിലെ വിലാസം നൽകൂ.');
    $('storage').innerHTML =
      `${local?.archive_count && cfg?.node ? `<button class="btn" id="switch">${local.historical ? tr('Show station', 'തത്സമയം') : tr('Show saved readings', 'സൂക്ഷിച്ചവ')}</button>` : ''}
   ${sample ? '' : `<a class="more" href="./api/readings.csv?history=${!!state.historical}" download>${icon('download')}${tr('Download CSV', 'CSV ഡൗൺലോഡ്')}</a>`}`;
    if ('Notification' in window && window.isSecureContext) {
      const btn = document.createElement('button');
      btn.className = 'more';
      const on = setting('skido-alerts') === 'yes' && Notification.permission === 'granted';
      btn.textContent = on
        ? tr('Turn off field alerts', 'അറിയിപ്പുകൾ നിർത്തൂ')
        : tr('Enable field alerts', 'അറിയിപ്പുകൾ ഓണാക്കൂ');
      btn.onclick = async () => {
        try {
          if (!on && (await Notification.requestPermission()) !== 'granted') {
            notify(tr('Allow notifications in this browser first.', 'ബ്രൗസറിൽ അറിയിപ്പുകൾ അനുവദിക്കൂ.'));
            return;
          }
          localStorage.setItem('skido-alerts', on ? 'no' : 'yes');
          if (route === 'field') updateField();
          reminders();
        } catch {
          storageIssue();
        }
      };
      $('storage').append(btn);
    }
    if ($('switch'))
      $('switch').onclick = () => {
        historyMode = !local.historical;
        refresh();
      };
  } else {
    $('storage').innerHTML = sample
      ? ''
      : `<button class="more" id="keep">${remembered ? tr('Forget saved copy', 'സൂക്ഷിച്ച പകർപ്പ് നീക്കൂ') : tr('Remember on this device', 'ഇവിടെ സൂക്ഷിക്കൂ')}</button>
   <button class="more" id="clear">${tr('Close file', 'ഫയൽ അടയ്ക്കൂ')}</button>`;
    if (!sample) {
      main.querySelector('.import span').textContent = remembered
        ? tr('A copy is saved in this browser.', 'ഒരു പകർപ്പ് ഈ ബ്രൗസറിൽ സൂക്ഷിച്ചിട്ടുണ്ട്.')
        : tr('This file is open only in this tab.', 'ഈ ടാബിൽ മാത്രം തുറന്നിരിക്കുന്നു.');
      $('keep').onclick = async () => {
        try {
          await pref(
            'skido-history',
            remembered
              ? null
              : state.rows.map((r) => ({
                  time: new Date(r.ts * 1000).toISOString(),
                  air: r.air,
                  humidity: r.rh,
                  soil: r.soil,
                  water: r.water,
                  adc: r.adc,
                  wet_index: r.wet_index,
                })),
          );
          remembered = !remembered;
          updateField();
          notify(
            remembered
              ? tr('Saved in this browser', 'ബ്രൗസറിൽ സൂക്ഷിച്ചു')
              : tr('Saved copy removed', 'പകർപ്പ് നീക്കി'),
          );
        } catch {
          notify(tr('Browser storage unavailable', 'സംഭരണം ലഭ്യമല്ല'));
        }
      };
      $('clear').onclick = async () => {
        try {
          if (remembered) await pref('skido-history', null);
        } catch {
          notify(tr('Unable to clear storage', 'പകർപ്പ് നീക്കാനായില്ല'));
          return;
        }
        remembered = false;
        sample = true;
        state = sampleData;
        updateField();
      };
    }
  }
  const list = metrics();
  if (!list.some((m) => m[3] === metricIndex)) metricIndex = 1;
  $('dashboard').innerHTML = `<section class="box">
 <h2>${origin()}</h2><p class="sub">${sample ? tr('Open your export above to replace this example.', 'മുകളിൽ ഫയൽ തുറന്ന് നിങ്ങളുടെ അളവുകൾ കാണൂ.') : stamp(state.latest.ts * 1000) + ' · ' + state.total + tr(' readings', ' അളവുകൾ')}</p>
 <div class="values all">${list.map(valueTile).join('')}</div>
 ${state.latest.adc != null && state.latest.wet_index == null ? `<p class="help">${tr('The rain plate shows raw ADC. Calibrate the plate before interpreting wetness.', 'മഴ സെൻസർ ADC മൂല്യം മാത്രം കാണിക്കുന്നു. നനവ് അറിയാൻ ആദ്യം കാലിബ്രേറ്റ് ചെയ്യൂ.')}</p>` : ''}
 </section>
 <section class="box"><div class="heading"><h2>${tr('Trends', 'മാറ്റങ്ങൾ')}</h2>
 <select id="metric" aria-label="${tr('Sensor', 'സെൻസർ')}">${list.map((m) => `<option value="${m[3]}" ${m[3] === metricIndex ? 'selected' : ''}>${m[1]} (${m[2]})</option>`).join('')}</select></div>
 <div class="chips">${[1, 6, 24].map((n) => `<button data-range="${n}" aria-pressed="${n === range}">${n}${tr('h', ' മ.')}</button>`).join('')}</div><div id="chart"></div>
 <span id="stats"></span></section>
 ${
   sample
     ? ''
     : `<section class="box"><h2>${tr('Field checks', 'പാടത്തെ പരിശോധന')}</h2><p class="sub">${tr('Experimental reminders to inspect plants. Confirm signs in the field.', 'പരീക്ഷണ ഘട്ടത്തിലെ സൂചനകൾ. പാടത്ത് നേരിട്ട് പരിശോധിച്ച് ഉറപ്പാക്കൂ.')}</p>
 ${state.advice
   .map((a) => {
     const e = entries.find((x) => x.key === a.rule);
     return e
       ? `<article><button class="more" data-guide="${e.key}">${label(e.name)}${icon('chevron-right')}</button><p>${esc(tr(a.message, a.ml))}</p></article>`
       : '';
   })
   .join('')}</section>`
 }`;
  if (replay) $('dashboard').prepend(controls(replay,tr,i=>{
    replayAt(i);
    $('moment').focus({preventScroll:true});
  }));
  $('metric').onchange = (e) => {
    metricIndex = +e.target.value;
    chart();
  };
  main.querySelectorAll('[data-range]').forEach(
    (b) =>
      (b.onclick = () => {
        range = +b.dataset.range;
        main
          .querySelectorAll('[data-range]')
          .forEach((x) => x.setAttribute('aria-pressed', x === b));
        chart();
      }),
  );
  chart();
}
window.addEventListener('resize', () => {
  if ($('chart')) chart();
});
function chart() {
  const n = Number($('metric').value),
    metric = metrics().find((m) => m[3] === n),
    end = state?.now || 0;
  let start = end - range * 3600;
  if (state?.historical && state.points.length > 1)
    start = Math.max(start, Math.min(end - 180, state.points[0][0]));
  const points = (state?.points || []).filter((p) => p[0] >= start && p[n] != null);
  $('stats').textContent = '';
  if (points.length < 2) {
    $('chart').innerHTML =
      '<div class="empty"><strong>' +
      tr('Too few readings in this interval', 'അളവുകൾക്കായി കാത്തിരിക്കുന്നു') +
      '</strong>' +
      tr('Try a longer interval or a different sensor.', 'രണ്ട് അളവുകൾ ലഭിക്കുമ്പോൾ ഗ്രാഫ് കാണാം.') +
      '</div>';
    return;
  }
  const values = points.map((p) => p[n]),
    lo = Math.min(...values),
    hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.15, n === 3 ? 0.05 : 0.5),
    top = hi + pad,
    bottom = [2, 3, 5, 7].includes(n) ? Math.max(0, lo - pad) : lo - pad;
  const fmt = (v) => v.toFixed(n === 3 ? 2 : n === 7 && hi - lo > 8 ? 0 : 1),
    W = Math.max($('chart').clientWidth, 245),
    H = 210;
  const x = (t) => 49 + ((W - 77) * (t - start)) / (end - start),
    y = (v) => 12 + (160 * (top - v)) / (top - bottom);
  const line = points
    .map(
      (p, i) =>
        (i && p[0] - points[i - 1][0] < (sample ? 11000 : 95) ? 'L' : 'M') +
        x(p[0]).toFixed(2) +
        ' ' +
        y(p[n]).toFixed(2),
    )
    .join(' ');
  let markup =
    '<svg viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" role="img" aria-label="' +
    metric[1] +
    '" font-size="11" fill="#5f7468">';
  for (let i = 0; i < 5; i++) {
    const v = bottom + ((top - bottom) * i) / 4;
    markup +=
      '<text x="42" y="' +
      (y(v) + 4) +
      '" text-anchor="end">' +
      fmt(v) +
      '</text><path d="M49 ' +
      y(v) +
      'H' +
      (W - 28) +
      '" stroke="#e1ebe3"/>';
  }
  const ticks = W > 420 ? 4 : 2;
  for (let i = 0; i <= ticks; i++) {
    const t = start + ((end - start) * i) / ticks;
    markup +=
      '<text text-anchor="middle" x="' +
      x(t) +
      '" y="198">' +
      new Date(t * 1000).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      }) +
      '</text>';
  }
  const p = points.at(-1);
  $('chart').innerHTML =
    markup +
    '<path d="' +
    line +
    '" stroke="' +
    metric[4] +
    '" stroke-width="2" stroke-linejoin="round" fill="none"/><circle cx="' +
    x(p[0]) +
    '" cy="' +
    y(p[n]) +
    '" r="4" fill="' +
    metric[4] +
    '"/></svg>';
  $('stats').textContent =
    tr('Range', 'പരിധി') +
    '   ' +
    fmt(lo) +
    ' – ' +
    fmt(hi) +
    ' ' +
    metric[2] +
    '   ·   ' +
    points.length +
    tr(' samples', ' അളവുകൾ') +
    '   ·   IST';
}
async function resizePhoto(file) {
  if (!file || file.size > 16 * 1024 * 1024) throw Error('photo');
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1100 / Math.max(image.width, image.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(image.width * scale));
    c.height = Math.max(1, Math.round(image.height * scale));
    c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } finally {
    image.close();
  }
}

const storageIssue = () =>
  notify(
    tr(
      'Allow browser storage to save data on this device.',
      'ഈ ഉപകരണത്തിൽ ഡാറ്റ സൂക്ഷിക്കാൻ ബ്രൗസറിൽ സംഭരണം അനുവദിക്കൂ.',
    ),
  );
async function saveScan() {
  const shot = scanner?.snapshot();
  if (!shot?.photo) return;
  try {
    const [fields, prefs] = await Promise.all([readAll('fields'), readAll('prefs')]);
    if (!scanner) return;
    const selected = prefs.find((x) => x.id === 'selected')?.value;
    modal(
      tr('Save scan', 'സ്കാൻ സൂക്ഷിക്കൂ'),
      `<form id="record">
     ${
       fields.length
         ? `<label>${tr('Field', 'പാടം')}<select name="field">${fields.map((f) => `<option value="${esc(f.id)}" ${selected === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>`
         : `<label>${tr('Field name', 'പാടത്തിന്റെ പേര്')}<input name="fieldName" maxlength="70" required placeholder="${tr('My paddy field', 'എന്റെ പാടം')}"></label>
     <label>${tr('Village', 'ഗ്രാമം')}<input name="place" maxlength="70" required></label>
     <label>${tr('District', 'ജില്ല')}<select name="district">${[...districts, 'Other'].map((d) => `<option>${d}</option>`).join('')}</select></label>`
     }
     <label>${tr('Note (optional)', 'കുറിപ്പ് (വേണമെങ്കിൽ)')}<textarea rows="3" name="note" maxlength="600"></textarea></label>
     <p class="sub">${tr('The photo and note stay in this browser.', 'ചിത്രവും കുറിപ്പും ഈ ബ്രൗസറിൽ സൂക്ഷിക്കും.')}</p>
     <button class="btn primary">${tr('Save photo', 'ചിത്രം സൂക്ഷിക്കൂ')}</button></form>`,
    );
    $('record').onsubmit = async (e) => {
      e.preventDefault();
      const form = e.currentTarget,
        data = new FormData(form);
      form.querySelector('button').disabled = true;
      try {
        let field = data.get('field');
        if (!field) {
          const name = data.get('fieldName').trim(),
            place = data.get('place').trim();
          if (!name || !place) {
            notify(tr('Enter a field and village.', 'പാടവും ഗ്രാമവും നൽകൂ.'));
            return;
          }
          field = id();
          await save('fields', [{ id: field, name, place, district: data.get('district') }]);
        }
        await pref('selected', field);
        await save('rows', [
          {
            id: id(),
            field,
            type: 'scout',
            tags: [],
            time: new Date().toISOString(),
            note: data.get('note').trim(),
            photo: shot.analysis?.photo || shot.photo,
            vision: shot.analysis?.text || null,
          },
        ]);
        $('sheet').close();
        location.hash = 'observations';
        notify(tr('Scan saved', 'സ്കാൻ സൂക്ഷിച്ചു'));
      } catch {
        storageIssue();
      } finally {
        form.querySelector('button').disabled = false;
      }
    };
  } catch {
    storageIssue();
  }
}
function scan(previous) {
  main.innerHTML = `<div class="heading">${back()}
    <a class="more" href="#observations">${tr('Saved scans', 'സൂക്ഷിച്ച സ്കാനുകൾ')}${icon('chevron-right')}</a>
    </div><div id="scan"></div>`;
  scanner = mountScanner($('scan'), {
    tr,
    icon,
    resizePhoto,
    notify,
    saveNote: saveScan,
    photoContext: ms => {
      const rows = replay?.rows || (!sample && state.historical && state.rows);
      return rows?.length ? describeTime(rows,ms,!!replay,tr) : '';
    },
    referenceTopic: key => {
      const topic=entries.find(entry=>entry.key===key);
      return topic && {name:label(topic.name),look:label(topic.look)};
    },
    enlarge: (src,title) => {
      modal(title, '<img class="full-leaf" alt="">');
      const image=$('inside').querySelector('.full-leaf');
      image.alt=title;
      image.src=src;
    },
    previous,
  });
  main.querySelector('h1').textContent = tr('Scan a leaf', 'ഇല സ്കാൻ ചെയ്യൂ');
  main.querySelector('[data-id=save]').textContent = tr('Save scan', 'സ്കാൻ സൂക്ഷിക്കൂ');
  if (!station) return;
  const block = document.createElement('details');
  block.innerHTML = `<summary>${tr('Local YOLOv8 pilot', 'ലോക്കൽ YOLOv8 പരീക്ഷണം')}</summary>
 <p class="sub">${tr('This experimental laptop test draws boxes around possible brown marks. It can miss spots and mark other objects.', 'ചിത്രം തിരഞ്ഞെടുത്ത ശേഷം നിങ്ങളുടെ മോഡൽ ലാപ്ടോപ്പിൽ പ്രവർത്തിപ്പിക്കാം. പാടുകൾ നേരിട്ട് പരിശോധിക്കൂ.')}</p>
 <button class="btn" id="detect">${tr('Check with YOLO', 'YOLO ഉപയോഗിക്കൂ')}</button><p id="report" role="status"></p><canvas hidden id="marks"></canvas>`;
  main.querySelector('.scan-layout .box:last-child').append(block);
  const detect = $('detect'),
    report = $('report'),
    marks = $('marks');
  const preview = main.querySelector('[data-id=photo]');
  preview.onload = () => {
    marks.hidden = true;
    report.textContent = '';
  };
  detect.onclick = async () => {
    const photo = scanner.snapshot().photo,
      session = scanner;
    if (!photo) {
      notify(tr('Choose a photo first.', 'ആദ്യം ചിത്രം തിരഞ്ഞെടുക്കൂ.'));
      return;
    }
    detect.disabled = true;
    marks.hidden = true;
    report.textContent = tr('Checking…', 'പരിശോധിക്കുന്നു…');
    try {
      const form = new FormData(),
        blob = await (await fetch(photo)).blob();
      form.set('file', blob, 'leaf.jpg');
      const res = await api('scan', form);
      const image = await createImageBitmap(blob);
      if (session !== scanner || scanner.snapshot().photo !== photo) {
        image.close();
        return;
      }
      marks.width = image.width;
      marks.height = image.height;
      const ctx = marks.getContext('2d');
      ctx.drawImage(image, 0, 0);
      image.close();
      ctx.strokeStyle = '#ffe347';
      ctx.lineWidth = Math.max(2, marks.width / 320);
      for (const b of res.boxes)
        ctx.strokeRect(
          b.x * marks.width,
          b.y * marks.height,
          b.w * marks.width,
          b.h * marks.height,
        );
      report.textContent =
        res.boxes.length +
        tr(
          ' possible marks. A photo alone cannot confirm disease.',
          ' സാധ്യതയുള്ള പാടുകൾ. ചിത്രം മാത്രം ഉപയോഗിച്ച് രോഗം ഉറപ്പിക്കാനാവില്ല.',
        );
      marks.hidden = false;
    } catch {
      report.textContent = tr(
        'Check your local detector file and the Python packages.',
        'മോഡൽ ഫയലും പാക്കേജുകളും പരിശോധിക്കൂ.',
      );
    } finally {
      detect.disabled = false;
    }
  };
}
let survey;
const notebookRoutes = ['notes', 'insights', 'backups'];
function notebook() {
  const labels = [
    tr('Survey', 'സർവേ'), tr('Insights', 'ഫലങ്ങൾ'),
    tr('Data', 'ഡാറ്റ'),
  ];
  main.innerHTML = `<h1>${tr('Notebook', 'കുറിപ്പുകൾ')}</h1>
    <nav class="book-tabs" aria-label="${tr('Notebook sections', 'കുറിപ്പുകൾ')}">
      ${notebookRoutes.map((path, i) => `<a href="#${path}" ${route === path ? 'aria-current="page"' : ''}>${labels[i]}</a>`).join('')}
    </nav><div id="fieldbook"></div>`;
  survey = mountFieldbook($('fieldbook'), { route, lang, icon, esc, notify });
}
async function observations(session) {
  main.innerHTML = `<a class="back" href="#scan">${icon('arrow-left')}${tr('Scan a leaf', 'ഇല സ്കാൻ ചെയ്യൂ')}</a>
    <h1>${tr('Saved scans', 'സൂക്ഷിച്ച സ്കാനുകൾ')}</h1>
    <div class="box" id="records"></div><a class="box tools" href="./notebook.html#log">${icon('notebook-pen')}${tr('Field log & exports', 'പാടരേഖയും ഡൗൺലോഡുകളും')}${icon('chevron-right')}</a>`;
  try {
    const [rows, fields] = await Promise.all([readAll('rows'), readAll('fields')]);
    if (session !== epoch) return;
    const records = rows
      .filter((r) => r.type === 'scout')
      .sort((a, b) => b.time.localeCompare(a.time));
    const field = (r) => fields.find((f) => f.id === r.field)?.name || tr('Paddy field', 'പാടം');
    const photo = (r) =>
      /^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(r.photo)
        ? `<img loading="lazy" src="${esc(r.photo)}" alt="">`
        : '';
    $('records').innerHTML = records.length
      ? records
          .map(
            (r, i) =>
              `<button class="row" data-note="${i}">${photo(r) || icon('book-open')}<span><strong>${esc(field(r))}</strong>${esc(stamp(r.time))}</span>${icon('chevron-right')}</button>`,
          )
          .join('')
      : `<div class="empty">${icon('notebook-pen')}<strong>${tr('No saved observations yet', 'ഇതുവരെ കുറിപ്പുകളില്ല')}</strong>${tr('Scan a leaf and save the photo here to compare it later.', 'ഇല സ്കാൻ ചെയ്ത് പിന്നീട് താരതമ്യം ചെയ്യാൻ സൂക്ഷിക്കൂ.')}<a class="btn primary" href="#scan">${tr('Scan a leaf', 'ഇല സ്കാൻ ചെയ്യൂ')}</a></div>`;
    $('records').onclick = (e) => {
      const row = e.target.closest('[data-note]');
      if (!row) return;
      const r = records[+row.dataset.note];
      modal(
        field(r),
        `<p class="sub">${esc(stamp(r.time))}</p>${photo(r)}<p>${esc(r.note)}</p><p>${esc(r.vision)}</p>`,
      );
    };
  } catch {
    if (session === epoch) {
      $('records').textContent = tr('Browser storage is unavailable.', 'സംഭരണം ലഭ്യമല്ല.');
      storageIssue();
    }
  }
}
function render() {
  const path = location.hash.slice(1);
  if (['log', 'photos', 'regional'].includes(path)) {
    location.replace('./notebook.html#' + path);
    return;
  }
  survey?.dispose();
  survey = null;
  const previous = scanner?.snapshot();
  scanner?.dispose();
  scanner = null;
  $('sheet').close();
  epoch++;
  route = ['field', 'guide', 'scan', 'observations', ...notebookRoutes].includes(path) ? path : 'home';
  document.documentElement.lang = lang === 'ml' ? 'ml' : 'en-IN';
  $('language').lang = tr('ml', 'en');
  $('language').innerHTML = icon('languages') + tr('മലയാളം', 'English');
  const items = [
    ['home', 'house', tr('Home', 'ഹോം')],
    ['guide', 'book-open', tr('Field guide', 'വഴികാട്ടി')],
    ['notes', 'notebook-pen', tr('Notebook', 'കുറിപ്പുകൾ')],
  ];
  $('dock').innerHTML = items
    .map(
      ([key, s, title]) =>
        `<a href="#${key}" ${route === key || (key === 'notes' && notebookRoutes.includes(route)) || (key === 'home' && ['field', 'scan', 'observations'].includes(route)) ? 'aria-current="page"' : ''}>${icon(s)}${title}</a>`,
    )
    .join('');
  if (notebookRoutes.includes(route)) notebook();
  else if (route === 'observations') observations(epoch);
  else ({ home, field, guide, scan: () => scan(previous) })[route]();
  document.title = main.querySelector('h1').textContent + ' · SKIDO-TRAP';
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
$('dock').addEventListener('click', e => {
  if (route === 'notes' && e.target.closest('a[href="#notes"]')) survey?.home();
});
$('language').onclick = () => {
  if (survey && !survey.canRender()) return;
  lang = tr('ml', 'en');
  pref('lang', lang).catch(() => {});
  try {
    localStorage.lang = lang;
  } catch {}
  if (survey) {
    // Keep the active interview and its step when the header language changes.
    const resume = survey.resume();
    const y = window.scrollY;
    render();
    survey.reopen(resume);
    window.scrollTo(0, y);
  } else render();
};
async function start() {
  try {
    const prefs = await readAll('prefs');
    lang = prefs.find((p) => p.id === 'lang')?.value || setting('lang') || 'en';
    const saved = prefs.find((p) => p.id === 'skido-history')?.value;
    if (saved?.length && !station) {
      state = makeSnapshot(parseExport(JSON.stringify(saved)));
      sample = false;
      remembered = true;
    }
  } catch {}
  if (station) {
    await refresh();
    setInterval(refresh, 30000);
  }
  window.addEventListener('hashchange', render);
  render();
  if (!station && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => {});
}
start();
