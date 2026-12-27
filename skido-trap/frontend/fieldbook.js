import { questions, parts, skip } from './survey-questions.js';
import {
  storageKey, choices, numeric, answered, complete, ready, validNumber, newInterview,
  readRows, writeRows, mergeBackup, summarize, surveyCSV,
} from './survey-data.js';

const permission = '“I’m a student studying how farmers check their rice crops. Could I ask about your last harvest and get your views on an idea? It takes about eight minutes. You can skip questions or stop at any time. I’ll save your answers on this device and in private backups, without your name. I may share combined results in project presentations. Is that okay?”|“നെൽകർഷകർ കൃഷി പരിശോധിക്കുന്നത് എങ്ങനെയെന്ന് പഠിക്കുന്ന ഒരു വിദ്യാർഥിയാണ് ഞാൻ. കഴിഞ്ഞ കൃഷിയെക്കുറിച്ചും ഒരു ആശയത്തെക്കുറിച്ചുള്ള അഭിപ്രായവും ചോദിക്കട്ടെ? ഏകദേശം എട്ട് മിനിറ്റ് എടുക്കും. ഏതു ചോദ്യവും ഒഴിവാക്കാം. എപ്പോൾ വേണമെങ്കിലും നിർത്താം. പേരില്ലാതെ ഉത്തരങ്ങൾ ഈ ഉപകരണത്തിലും സ്വകാര്യ ബാക്കപ്പിലും സൂക്ഷിക്കും. എല്ലാവരുടെയും ഫലങ്ങൾ ചേർത്ത് പ്രോജക്ട് അവതരണത്തിൽ കാണിച്ചേക്കാം. സമ്മതമാണോ?”';
const instructions = 'Interview an adult who managed a rice crop. Use one entry per grower. If they decline, nothing is recorded.|നെൽകൃഷി നടത്തിയ പ്രായപൂർത്തിയായ ഒരാളോട് ചോദിക്കുക. ഒരാൾക്ക് ഒരു എൻട്രി മാത്രം. സമ്മതമില്ലെങ്കിൽ ഒന്നും സൂക്ഷിക്കില്ല.';
const ask='Ask in order. Any question can be skipped. Avoid names, phone numbers and exact addresses.|ക്രമത്തിൽ ചോദിക്കുക. ഏതു ചോദ്യവും ഒഴിവാക്കാം. പേര്, ഫോൺ നമ്പർ, കൃത്യമായ വിലാസം എന്നിവ എഴുതരുത്.';
const concept='“Imagine a device in the rice field that tracks heat and humidity. When conditions persist, it might send a message asking you to check a specific part of the crop. You could compare a photo with a guide. A warning can be wrong, and the device can miss problems. A field visit is still needed.”|“പാടത്തെ ചൂടും ഈർപ്പവും അളക്കുന്ന ഒരു ഉപകരണം ഉണ്ടെന്ന് കരുതൂ. ചില സാഹചര്യങ്ങൾ തുടർന്നാൽ ചെടിയുടെ ഒരു പ്രത്യേക ഭാഗം പരിശോധിക്കാൻ സന്ദേശം വന്നേക്കാം. ഫോട്ടോ എടുത്ത് ചിത്രസഹായിയുമായി താരതമ്യം ചെയ്യാം. മുന്നറിയിപ്പ് തെറ്റാം. ചില പ്രശ്നങ്ങൾ കണ്ടെത്താതെയും പോകാം. വയലിൽ നേരിട്ട് പരിശോധിക്കണം.”';

export function mountFieldbook(root, { route, lang, icon, esc, notify }) {
  const pick = selector => root.querySelector(selector);
  const t = pair => pair.split('|')[lang === 'ml' ? 1 : 0] || pair.split('|')[0];
  const currency = n => n === null ? '—' : '₹' + n.toLocaleString('en-IN');
  const date = value => new Date(value).toLocaleDateString(lang === 'ml' ? 'ml-IN' : 'en-IN',
    { day: 'numeric', month: 'short', year: 'numeric' });
  const btn = (key, name, style = 'btn', symbol = '') =>
    `<button type="button" data-do="${key}" class="${style}">${symbol ? icon(symbol) : ''}${t(name)}</button>`;
  const privacy = t('Saved only in this browser. Back up after each visit.|ഈ ബ്രൗസറിൽ മാത്രം സൂക്ഷിക്കുന്നു. ഓരോ സന്ദർശനത്തിനു ശേഷവും ബാക്കപ്പ് എടുക്കുക.');
  const backupLink = `<a class="more" href="#backups">${t('Back up or import|ബാക്കപ്പും ഇറക്കുമതിയും')}</a>`;
  const label = r => esc(r.a.area?.trim() || t('Paddy grower|നെൽകർഷകൻ')) + ' · ' + r.id.slice(-6).toUpperCase();
  const initial = { notes: 'home', insights: 'insights', backups: 'data' }[route];
  const controller = new AbortController();
  const { signal } = controller;
  let scene = initial, rows = [], record = null, filter = 'all', search = '', step = 0;
  let blocked = false, unsaved = false;

  function load() {
    try {
      rows = readRows();
      blocked = false;
    } catch {
      blocked = true;
    }
  }

  function commit(next) {
    try {
      if (blocked) throw Error();
      writeRows(rows, next);
      rows = next;
      unsaved = false;
      return true;
    } catch {
      unsaved = true;
      notify(t('Could not save. Check storage and other open tabs.|സേവ് ചെയ്യാനായില്ല. സ്റ്റോറേജും മറ്റു ടാബുകളും പരിശോധിക്കുക.'));
      return false;
    }
  }

  function save(state = 'draft') {
    const next = { ...record, updated: new Date().toISOString(), step, state, a: { ...record.a } };
    const ok = commit([next, ...rows.filter(r => r.id !== next.id)]);
    const status = pick('#survey-status');
    if (status) {
      status.textContent = ok ? t('Draft saved|ഡ്രാഫ്റ്റ് സൂക്ഷിച്ചു') : t('Unsaved changes|സേവ് ആയില്ല');
      status.classList.toggle('survey-bad', !ok);
    }
    return ok;
  }

  // The compact notebook view and the printable report use the same denominators.
  function overview(result) {
    const { total, fields: f } = result;
    const fraction = (field, option) => field.n ? `${field.counts[option] || 0} / ${field.n}` : '—';
    const metric = (value, title) => `<div><strong>${value}</strong><span>${t(title)}</span></div>`;
    return `<section class="box survey-summary" aria-label="${t('Survey summary|സർവേ സംഗ്രഹം')}">
      <div class="heading"><h2>${t('Survey summary|സർവേ സംഗ്രഹം')}</h2>
      ${scene === 'home' ? `<a class="more" href="#insights">${t('View insights|ഫലങ്ങൾ കാണുക')}</a>` : ''}</div>
      <div class="survey-numbers">
        ${metric(total, 'Completed interviews|പൂർത്തിയായ അഭിമുഖങ്ങൾ')}
        ${metric(fraction(f.issue, 'yes'), 'Suspected pests or disease|കീടമോ രോഗമോ സംശയിച്ചു')}
        ${metric(fraction(f.timing, 'late'), 'Found out too late|അറിയാൻ വൈകി')}
        ${metric(fraction(f.trial, 'pilot'), 'Would try a field pilot|പാടത്ത് പരീക്ഷിക്കാൻ താൽപര്യം')}
      </div>
      <p class="sub">${t('Each fraction uses only those who answered that question. Drafts are excluded.|ഓരോ ചോദ്യത്തിനും ഉത്തരം നൽകിയവരെ മാത്രം കണക്കാക്കുന്നു. ഡ്രാഫ്റ്റുകൾ ഉൾപ്പെടില്ല.')}</p>
    </section>`;
  }

  const draftCount = n => n + ' ' + t(n === 1 ? 'draft|ഡ്രാഫ്റ്റ്' : 'drafts|ഡ്രാഫ്റ്റുകൾ');

  function homeView() {
    const result = summarize(rows);
    return `<section class="sky survey-cover">
      <h2>${t('Paddy field survey|നെൽകർഷക സർവേ')}</h2>
      <p>${t('About 8 minutes per farmer|ഒരു കർഷകന് ഏകദേശം 8 മിനിറ്റ്')}</p>
      ${btn('new', 'New interview|പുതിയ അഭിമുഖം', 'btn primary', 'notebook-pen')}
    </section>
    ${result.total ? overview(result) : ''}
    <section class="box">
      <div class="heading"><h2>${t('Interview log|അഭിമുഖങ്ങൾ')}</h2>
        ${result.total ? btn('export', 'Export CSV|CSV എടുക്കുക', 'more', 'download') : ''}
      </div>
      <p class="sub">${result.total} ${t('completed|പൂർത്തിയായി')} · ${draftCount(result.drafts)}</p>
      ${rows.length ? `<div class="survey-tools">
        <input id="survey-search" type="search" aria-label="${t('Search|തിരയുക')}" placeholder="${t('Search area or ID|സ്ഥലം അല്ലെങ്കിൽ ID')}" value="${esc(search)}">
        <select id="survey-filter" aria-label="${t('Interview status|നില')}">
        ${[['all', 'All interviews|എല്ലാം'], ['draft', 'Drafts|ഡ്രാഫ്റ്റുകൾ'], ['done', 'Completed|പൂർത്തിയായി']].map(([id, text]) =>
          `<option value="${id}" ${filter === id ? 'selected' : ''}>${t(text)}</option>`).join('')}</select>
      </div>` : ''}
      <div id="survey-list"></div>
    </section>
    <div class="heading survey-storage"><p class="sub">${privacy}</p>${backupLink}</div>
    <details class="box"><summary>${t('Interview guide|അഭിമുഖ സഹായി')}</summary>
      <p>${t('Ask permission first. Start with the last harvest and let farmers describe their own experience before mentioning SKIDO. Record doubts and seasons without pests, too.|ആദ്യം അനുമതി ചോദിക്കുക. SKIDO വിവരിക്കുന്നതിന് മുൻപ് കഴിഞ്ഞ കൃഷിയുടെ അനുഭവങ്ങൾ കേൾക്കുക. സംശയങ്ങളും കീടബാധ ഇല്ലാത്ത സീസണുകളും ഉൾപ്പെടുത്തുക.')}</p>
    </details>`;
  }

  function list() {
    const matches = rows.filter(r => (filter === 'all' || filter === r.state) &&
      ((r.a.area || '') + ' ' + r.id).toLowerCase().includes(search.trim().toLowerCase()));
    pick('#survey-list').innerHTML = matches.length ? matches.map(r =>
      `<button class="row" data-do="open-${r.id}"><span><strong>${label(r)}</strong>
       ${date(r.created)}${r.a.season ? ' · ' + t(questions.find(q => q.key === 'season').kind[r.a.season]) : ''}</span>
       <span class="survey-tag ${r.state}">${t(r.state === 'draft' ? 'Draft|ഡ്രാഫ്റ്റ്' : 'Complete|പൂർത്തിയായി')}</span>
       ${icon('chevron-right')}</button>`).join('') :
      `<p class="survey-empty">${t(rows.length ? 'No matching interviews.|പൊരുത്തമുള്ള അഭിമുഖങ്ങളില്ല.' :
        'Finish an interview to see results here, or import your Fieldbook backup under Data.|ഫലങ്ങൾ കാണാൻ ഒരു അഭിമുഖം പൂർത്തിയാക്കുക അല്ലെങ്കിൽ ഡാറ്റയിൽ പഴയ ബാക്കപ്പ് ചേർക്കുക.')}</p>`;
  }

  function question(q) {
    const k = q.key, value = record.a[k] || '';
    const attrs = `name="${k}" aria-labelledby="label-${k}" autocomplete="off"`;
    let control;
    if (choices(q)) {
      control = `<div class="survey-options">${[...Object.entries(q.kind), ['', skip]].map(([id, text]) =>
        `<label><input type="radio" name="${k}" value="${id}" ${id && value === id ? 'checked' : ''}>${t(text)}</label>`).join('')}</div>`;
    } else if (q.kind === 'note') {
      control = `<textarea ${attrs} maxlength="600" rows="3">${esc(value)}</textarea>`;
    } else {
      control = `<input type="text" ${attrs} ${numeric(q) ? 'inputmode="numeric"' : ''}
        maxlength="${q.kind === 'year' ? 4 : numeric(q) ? 8 : 60}" value="${esc(value)}">`;
    }
    return `<fieldset id="q-${k}" ${q.show(record.a) ? '' : 'hidden'}>
      <legend id="label-${k}">${t(q.title)}</legend>
      ${q.hint ? `<p class="sub">${t(q.hint)}</p>` : ''}${control}</fieldset>`;
  }

  function answer(q) {
    if (!answered(record.a, q.key)) return '—';
    const value = record.a[q.key];
    if (choices(q)) return t(q.kind[value]);
    return q.kind === 'money' ? currency(Number(value)) : esc(value);
  }

  function review(editable) {
    return parts.slice(0, 3).map((title, page) =>
      `<section class="box"><div class="heading"><h3>${t(title)}</h3>
      ${editable ? btn('jump' + page, 'Edit|തിരുത്തുക', 'more') : ''}</div><dl>
      ${questions.filter(q => q.page === page && q.show(record.a)).map(q =>
        `<dt>${t(q.title)}</dt><dd>${answer(q)}</dd>`).join('')}</dl></section>`).join('');
  }

  function consent() {
    return `<section class="survey-inner"><div class="box"><h2>${t('Ask for permission|അനുമതി ചോദിക്കുക')}</h2>
      <p class="survey-read">${t(permission)}</p><p class="sub">${t(instructions)}</p></div>
      <div class="survey-actions">${btn('home', 'Declined · exit|സമ്മതമില്ല')}
      ${btn('agree', 'Agreed · start|സമ്മതിച്ചു · തുടങ്ങാം', 'btn primary')}</div></section>`;
  }

  const removeButton = () => btn('delete', 'Delete interview|അഭിമുഖം നീക്കുക', 'more survey-bad');

  function form() {
    const last = step === 3;
    return `<section class="survey-inner"><div class="heading sub">
      <span>${t('Step|ഘട്ടം')} ${step + 1} / 4</span>
      <span id="survey-status">${t('Draft saved|ഡ്രാഫ്റ്റ് സൂക്ഷിച്ചു')}</span></div>
      <progress max="4" value="${step + 1}"></progress><h2>${t(parts[step])}</h2>
      ${step === 2 ? `<div class="box survey-message"><b>${t('Now read aloud|ഇപ്പോൾ വായിച്ചു കേൾപ്പിക്കുക')}</b>
       <p class="survey-read">${t(concept)}</p></div>` : ''}
      <p class="sub">${t(last ? 'Review with the farmer. A dash means skipped. Answer at least one question per section to finish.|കർഷകനോടൊപ്പം പരിശോധിക്കുക. ഓരോ ഭാഗത്തും ഒരു ഉത്തരമെങ്കിലും വേണം. ഒഴിവാക്കിയതിന് വര കാണാം.' : ask)}</p>
      ${last ? review(true) : `<div class="box">${questions.filter(q => q.page === step).map(question).join('')}</div>`}
      <div class="survey-actions sticky">${step ? btn('back', 'Back|മുൻപ്') : ''}
        ${btn('pause', 'Save & exit|സൂക്ഷിച്ച് മടങ്ങുക', 'more')}
        ${btn('next', last ? 'Submit interview|സമർപ്പിക്കുക' : step === 2 ? 'Review|പരിശോധിക്കുക' : 'Continue|തുടരുക', 'btn primary')}
      </div>${removeButton()}</section>`;
  }

  function detail() {
    return `<section class="survey-inner"><div class="heading"><h2>${label(record)}</h2>
      ${btn('home', 'All interviews|എല്ലാ അഭിമുഖങ്ങളും', 'more')}</div>
      <p class="sub">${date(record.created)} · ${t('Completed with consent|സമ്മതത്തോടെ പൂർത്തിയാക്കി')}</p>
      ${review(false)}${removeButton()}</section>`;
  }

  function insights() {
    const result = summarize(rows);
    if (!result.total) {
      return `<div class="box"><h2>${t('Survey insights|സർവേ ഫലങ്ങൾ')}</h2>
        <p>${t('Complete your first interview or restore a Fieldbook backup to see results.|ഫലങ്ങൾ കാണാൻ അഭിമുഖം പൂർത്തിയാക്കുകയോ ബാക്കപ്പ് ചേർക്കുകയോ ചെയ്യുക.')}</p>
        <a class="more" href="#notes">${t('Paddy field survey|നെൽകർഷക സർവേ')}</a></div>`;
    }
    const chart = key => {
      const q = questions.find(item => item.key === key);
      const { counts, n, eligible } = result.fields[key];
      if (!eligible) return '';
      const segments = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      return `<section class="box"><h3>${t(q.title)}</h3>
        <p class="sub">${n} / ${eligible} ${t('eligible respondents answered|പേർ മറുപടി നൽകി')}</p>
        ${segments.map(([value, count]) => `<div class="survey-stat"><span>${t(q.kind[value])}</span>
          <b>${count} · ${Math.round(100 * count / n)}%</b></div>
          <div class="survey-track"><span style="width:${100 * count / n}%"></span></div>`).join('')}
      </section>`;
    };
    const cost = (key, title) => {
      const { median, n } = result.fields[key];
      return `<section class="box"><h3>${t(title)}</h3>
        <strong class="survey-rupees">${currency(median)}</strong>
        <p class="sub">${t('Median of reported amounts|രേഖപ്പെടുത്തിയ തുകകളുടെ മധ്യവില')} · n = ${n}</p></section>`;
    };
    return `<div class="survey-report">
      <div class="heading"><h2>${t('Survey insights|സർവേ ഫലങ്ങൾ')}</h2>
        ${btn('print', 'Print / PDF|പ്രിന്റ് / PDF')}</div>
      ${overview(result)}
      <h2>${t('Last crop|കഴിഞ്ഞ കൃഷി')}</h2>
      <p class="sub">${t('These growers reported suspected problems. Diagnoses are unverified.|കർഷകർ സംശയിച്ച പ്രശ്നങ്ങൾ മാത്രം. രോഗനിർണയം സ്ഥിരീകരിച്ചിട്ടില്ല.')}</p>
      <div class="survey-grid">
        ${['issue', 'suspect', 'first', 'timing', 'checks', 'barrier', 'advice', 'action', 'alerts', 'size', 'season'].map(chart).join('')}
        ${cost('spend', 'Cost per incident|ഒരു സംഭവത്തിന്റെ ചെലവ്')}
      </div>
      <h2>${t('Response to SKIDO|SKIDO സംബന്ധിച്ച അഭിപ്രായം')}</h2>
      <p class="sub">${t('These responses measure interest only. They cannot establish sales or prediction accuracy.|താൽപര്യവും തുകയും അഭിപ്രായങ്ങൾ മാത്രമാണ്. പ്രവചന കൃത്യതയോ യഥാർഥ വിൽപ്പനയോ ഇതിലൂടെ അളക്കാൻ കഴിയില്ല.')}</p>
      <div class="survey-grid">
        ${['use', 'channel', 'signal', 'photo', 'pay', 'trial'].map(chart).join('')}
        ${cost('price', 'Possible seasonal rent per farm among interested renters|വാടകയ്ക്ക് താൽപര്യമുള്ളവർ പറഞ്ഞ ഒരു സീസണിലെ സ്വന്തം വിഹിതം')}
      </div>
      <section class="box private-notes">
        <h3>${t('Interview notes|അഭിമുഖ കുറിപ്പുകൾ')}</h3>
        <p class="sub">${t('Private notes are excluded from the printed report.|പ്രിന്റ് ചെയ്യുന്ന റിപ്പോർട്ടിൽ സ്വകാര്യ കുറിപ്പുകൾ ഉൾപ്പെടില്ല.')}</p>
        ${questions.filter(q => q.kind === 'note').map(q => {
          const { n, values } = result.fields[q.key];
          return `<details><summary>${t(q.title)} (${n})</summary>${values.map(v => `<blockquote>${esc(v)}</blockquote>`).join('')}</details>`;
        }).join('')}
      </section>
    </div>`;
  }

  function data() {
    const n = complete(rows).length;
    return `<section class="survey-inner"><h2>${t('Data & backups|ഡാറ്റയും ബാക്കപ്പും')}</h2>
      <p class="sub">${n} ${t('completed|പൂർത്തിയായി')} · ${draftCount(rows.length - n)}</p>
      <section class="box"><h3>${t('Keep a private copy|സ്വകാര്യ പകർപ്പ് സൂക്ഷിക്കുക')}</h3>
        <p>${privacy} ${t('The JSON file includes notes and drafts. Keep it private.|JSON ഫയലിൽ കുറിപ്പുകളും ഡ്രാഫ്റ്റുകളും ഉൾപ്പെടും. സുരക്ഷിതമായി സൂക്ഷിക്കുക.')}</p>
        ${btn('backup', 'Back up all interviews|എല്ലാം ബാക്കപ്പ് എടുക്കുക', 'btn primary', 'download')}
      </section>
      <section class="box"><h3>${t('Bring in existing interviews|പഴയ അഭിമുഖങ്ങൾ ചേർക്കുക')}</h3>
        <p>${t('In the original Fieldbook or on another device, select Data → Back up all interviews. Choose the saved JSON file here. Existing IDs are skipped.|പഴയ ഫീൽഡ്ബുക്കിലോ മറ്റൊരു ഉപകരണത്തിലോ ഡാറ്റയിൽ നിന്ന് ബാക്കപ്പ് എടുക്കുക. സൂക്ഷിച്ച JSON ഫയൽ ഇവിടെ തിരഞ്ഞെടുക്കുക. ഇവിടെ ഉള്ള അതേ ID വീണ്ടും ചേർക്കില്ല.')}</p>
        ${btn('import', 'Restore a backup|ബാക്കപ്പ് ചേർക്കുക', 'btn', 'file-up')}
        <input id="survey-restore" type="file" accept="application/json,.json" hidden>
      </section>
      <section class="box"><h3>${t('Analyse in a spreadsheet|സ്പ്രെഡ്ഷീറ്റിൽ വിശകലനം ചെയ്യുക')}</h3>
        <p>${t('One row per completed interview. Includes private notes. Use Insights for a printable summary.|പൂർത്തിയായ ഓരോ അഭിമുഖത്തിനും ഒരു വരി. സ്വകാര്യ കുറിപ്പുകൾ ഉൾപ്പെടും. സംഗ്രഹത്തിന് ഫലങ്ങൾ തുറക്കുക.')}</p>
        ${btn('export', 'Export CSV|CSV എടുക്കുക', 'btn', 'download')}
      </section></section>`;
  }

  function download(csv) {
    if (!(csv ? complete(rows) : rows).length) {
      return notify(t(csv ? 'No completed interviews yet.|പൂർത്തിയായ അഭിമുഖങ്ങളില്ല.' : 'No interviews to back up.|അഭിമുഖങ്ങളില്ല.'));
    }
    const content = csv ? surveyCSV(rows) : JSON.stringify({ format: storageKey, records: rows }, null, 2);
    const url = URL.createObjectURL(new Blob([content], { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'SKIDO-Fieldbook-' + new Date().toISOString().slice(0, 19).replaceAll(':', '-') + (csv ? '.csv' : '.json');
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function restore(file) {
    if (!file) return;
    try {
      if (file.size > 12000000) throw Error();
      const content = await file.text();
      if (signal.aborted) return;
      const { merged, added, duplicates } = mergeBackup(rows, JSON.parse(content));
      const message = added + t(' new interviews. | പുതിയ അഭിമുഖങ്ങൾ. ') + duplicates + t(' duplicates skipped.| തനിപ്പകർപ്പുകൾ ഒഴിവാക്കി.');
      if (!added) return notify(message);
      if (confirm(message + ' ' + t('Add them?|ചേർക്കട്ടേ?')) && commit(merged)) {
        location.hash = 'notes';
        notify(message);
      }
    } catch {
      notify(t('Choose a valid Fieldbook JSON backup. Nothing imported.|ശരിയായ JSON ബാക്കപ്പ് തിരഞ്ഞെടുക്കുക. ഒന്നും ചേർത്തിട്ടില്ല.'));
    }
  }

  function render(top = true) {
    const screens = { home: homeView, insights, data, consent, form, detail };
    root.innerHTML = blocked
      ? `<p class="box">${t('Cannot read interviews. Check browser storage before continuing. Keep existing data.|ബ്രൗസർ സ്റ്റോറേജ് പരിശോധിക്കുക. പഴയ വിവരങ്ങൾ മായ്ക്കരുത്.')}</p>`
      : screens[scene]();
    if (scene === 'home' && !blocked) list();
    if (top) {
      root.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  function home() {
    scene = 'home';
    filter = 'all';
    search = '';
    record = null;
    load();
    render();
  }

  function canRender() {
    const invalid = pick('fieldset:not([hidden]) input:invalid');
    if (invalid) invalid.reportValidity();
    return !invalid && (!unsaved || scene !== 'form' || save());
  }

  function select(action) {
    if (action === 'delete') {
      if (confirm(t('Delete this interview from this browser? Earlier exports are unaffected.|ഈ അഭിമുഖം ബ്രൗസറിൽ നിന്ന് മായ്ക്കട്ടേ? നേരത്തെ എടുത്ത പകർപ്പുകൾ മാറില്ല.')) &&
          commit(rows.filter(r => r.id !== record.id))) {
        home();
        notify(t('Interview deleted|നീക്കി'));
      }
      return;
    }
    if (!canRender()) return;
    if (action === 'home' || action === 'pause') return home();
    if (action === 'backup' || action === 'export') return download(action === 'export');
    if (action === 'print') return window.print();
    if (action === 'import') return pick('#survey-restore').click();
    if (action === 'new') scene = 'consent';
    else if (action === 'agree') {
      record = newInterview(lang);
      step = 0;
      if (!save()) return;
      scene = 'form';
    } else if (action.startsWith('open-')) {
      const stored = rows.find(r => r.id === action.slice(5));
      if (!stored) return home();
      record = { ...stored, a: { ...stored.a } };
      scene = record.state === 'done' ? 'detail' : 'form';
      step = record.step;
    } else if (scene === 'form') {
      if (action === 'next' && step === 3) {
        if (!ready(record.a)) return notify(t('Add one answer per section or save as a draft.|ഓരോ ഭാഗത്തും ഒരു ഉത്തരമെങ്കിലും ചേർക്കുക അല്ലെങ്കിൽ ഡ്രാഫ്റ്റായി സൂക്ഷിക്കുക.'));
        if (save('done')) {
          home();
          notify(t('Interview saved. Summary updated.|അഭിമുഖം സൂക്ഷിച്ചു. ഫലങ്ങൾ പുതുക്കി.'));
        }
        return;
      }
      const old = step;
      if (action === 'next') step++;
      else if (action === 'back') step--;
      else if (action.startsWith('jump')) step = Number(action.slice(4));
      if (!save()) { step = old; return; }
    }
    render();
  }

  function edit(el) {
    if (el.id === 'survey-search') { search = el.value; list(); return; }
    if (scene !== 'form' || !el.name) return;
    const q = questions.find(q => q.key === el.name);
    if (!q) return;
    const a = record.a;
    if (numeric(q) && el.value !== '' && !validNumber(q, el.value)) {
      el.setCustomValidity(t(q.kind === 'year' ? 'Enter a valid harvest year.|ശരിയായ വർഷം നൽകുക.' : 'Enter whole rupees.|രൂപ അക്കത്തിൽ മാത്രം എഴുതുക.'));
      delete a[q.key];
    } else {
      el.setCustomValidity('');
      if (el.value.trim()) a[q.key] = el.value;
      else delete a[q.key];
    }
    // Changing "Yes" to "No" must remove incident details from both the UI and data.
    for (const field of questions) {
      const visible = field.show(a);
      if (!visible) delete a[field.key];
      const item = pick('#q-' + field.key);
      if (!item || item.hidden === !visible) continue;
      item.hidden = !visible;
      if (!visible) item.querySelectorAll('input,textarea').forEach(x => {
        if (x.type === 'radio') x.checked = false;
        else x.value = '';
        x.setCustomValidity('');
      });
    }
    save();
  }

  root.tabIndex = -1;
  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-do]');
    if (button) select(button.dataset.do);
  }, { signal });
  root.addEventListener('input', event => edit(event.target), { signal });
  root.addEventListener('change', event => {
    const el = event.target;
    if (el.id === 'survey-filter') { filter = el.value; list(); }
    if (el.id === 'survey-restore') { restore(el.files[0]); el.value = ''; }
  }, { signal });
  window.addEventListener('storage', e => {
    if (e.key !== storageKey && e.key !== null) return;
    if (scene === 'form') {
      notify(t('Interviews changed in another tab. Reopen this draft before editing.|മറ്റൊരു ടാബിൽ മാറ്റം വന്നു. ഡ്രാഫ്റ്റ് വീണ്ടും തുറക്കുക.'));
    } else {
      if (scene === 'detail') scene = 'home';
      load();
      render(false);
    }
  }, { signal });
  window.addEventListener('beforeunload', event => {
    if (unsaved || pick('input:invalid')) { event.preventDefault(); event.returnValue = true; }
  }, { signal });
  load();
  render(false);
  return {
    dispose: () => controller.abort(),
    canRender,
    home: () => { if (canRender()) home(); },
    resume: () => ({ scene, record, step, filter, search }),
    reopen: state => {
      ({ scene, record, step, filter, search } = state);
      render(false);
    },
  };
}
