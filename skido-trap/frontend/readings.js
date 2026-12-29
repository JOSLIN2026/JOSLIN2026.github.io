export const isLowVpd = r => r.air != null && r.air >= 22 && r.air <= 34 && r.rh >= 80 && r.vpd != null && r.vpd <= 0.6;
export const consecutive = gap => gap >= 45 && gap <= 75;
export function makeSnapshot(data = []) {
  const rows = data.map((r) => {
    const vpd =
      r.air == null
        ? null
        : Math.round(6108 * Math.exp((17.27 * r.air) / (r.air + 237.3)) * (1 - r.humidity / 100)) /
          10000;
    return {
      ts: Date.parse(r.time) / 1000,
      air: r.air,
      rh: r.humidity,
      soil: r.soil,
      water: r.water,
      vpd,
      probe: r.soil != null ? 'soil' : r.water != null ? 'water' : 'off',
      wet_index: r.wet_index,
      adc: r.adc,
      plate: r.wet_index != null ? 2 : r.adc != null ? 1 : 0,
    };
  });
  const latest = rows.at(-1),
    now = latest?.ts || 0;
  let minutes = 0;
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i],
      gap = i < rows.length - 1 ? rows[i + 1].ts - r.ts : 60;
    if (!isLowVpd(r) || !consecutive(gap)) break;
    minutes = Math.floor((now - r.ts) / 60);
  }
  const advice = [
    {
      rule: 'bph',
      state: latest?.vpd == null ? 'waiting' : minutes >= 180 ? 'inspect' : 'monitor',
      minutes,
      goal: 180,
      message:
        latest?.vpd == null
          ? 'Air temperature and humidity are missing.'
          : minutes >= 180
            ? 'The recorded interval reached the scouting threshold. Inspect tiller bases before drawing conclusions.'
            : 'At the last sample, the continuous low-VPD interval was under three hours.',
      ml:
        latest?.vpd == null
          ? 'താപനിലയോ ഈർപ്പമോ ലഭ്യമല്ല.'
          : minutes >= 180
            ? 'രേഖപ്പെടുത്തിയ സമയത്ത് ഈർപ്പം കൂടി. നെൽച്ചുവടുകൾ പരിശോധിക്കുക.'
            : 'കുറഞ്ഞ VPD മൂന്ന് മണിക്കൂർ തികഞ്ഞിട്ടില്ല.',
    },
    {
      rule: 'brown_spot',
      state: 'waiting',
      minutes: 0,
      goal: 480,
      message:
        'A saved wetness total cannot verify an unbroken wet period. The live station needs a validated sensor.',
      ml: 'തുടർച്ചയായ ഇലനനവ് അളക്കാൻ പരിശോധിച്ച സെൻസർ ആവശ്യമാണ്.',
    },
  ];
  return {
    rows,
    advice,
    latest,
    points: rows
      .filter((r) => now - r.ts <= 86400)
      .map((r) => [r.ts, r.air, r.rh, r.vpd, r.water, r.wet_index, r.soil, r.adc]),
    historical: !!latest,
    config: { node: null },
    alerts: [],
    archive_count: rows.length,
    total: rows.length,
    now,
  };
}
export function parseExport(raw, simulation = false) {
  const text = raw.replace(/^\uFEFF/, '').trim();
  let rows;
  if (text.startsWith('[')) rows = JSON.parse(text);
  else {
    const lines = text.split(/\r?\n/),
      cols = lines.shift().split(',');
    const database = ['utc', 'air', 'rh', 'soil', 'water', 'adc', 'wet_index'].every((k) =>
      cols.includes(k),
    );
    if (
      !database &&
      !['time_utc', 'air_c', 'humidity_pct', 'probe_mode', 'probe_c'].every((k) => cols.includes(k))
    )
      throw Error('Choose a SKIDO-Home CSV or JSON export.');
    rows = lines.filter(Boolean).map((l) => {
      const fields = l.split(',');
      if (fields.length !== cols.length) throw Error('Incomplete CSV row.');
      const o = Object.fromEntries(cols.map((v, i) => [v, fields[i]]));
      const num = (v) => (!v ? null : Number(v));
      if (database)
        return {
          time: o.utc,
          air: num(o.air),
          humidity: num(o.rh),
          water: num(o.water),
          soil: num(o.soil),
          adc: num(o.adc),
          wet_index: num(o.wet_index),
          wet: o.wet_minutes_24h ? Number(o.wet_minutes_24h) / 60 : null,
        };
      return {
        time: o.time_utc,
        air: num(o.air_c),
        humidity: num(o.humidity_pct),
        soil: o.probe_mode === 'soil' ? num(o.probe_c) : null,
        water: o.probe_mode === 'water' ? num(o.probe_c) : null,
        adc: num(o.plate_adc),
        wet_index: num(o.plate_index),
        wet: null,
      };
    });
  }
  if (!Array.isArray(rows) || !rows.length || rows.length > (simulation ? 10080 : 5000))
    throw Error(simulation ? 'Use up to 10,080 simulated readings.' : 'Use an export with 1 to 5,000 rows.');
  const data = new Map();
  for (const r of rows) {
    if (
      !r ||
      typeof r.time !== 'string' ||
      !/(Z|[+-]\d\d:\d\d)$/.test(r.time) ||
      !Number.isFinite(Date.parse(r.time))
    )
      throw Error('A timestamp or timezone is missing.');
    const clean = { time: new Date(r.time).toISOString() };
    for (const [name, min, max] of [
      ['air', -10, 65],
      ['humidity', 0, 100],
      ['soil', -55, 125],
      ['water', -55, 125],
      ['wet', 0, 24],
      ['adc', 0, 4095],
      ['wet_index', 0, 100],
    ]) {
      const v = r[name] ?? null;
      if (v !== null && (!Number.isFinite(v) || v < min || v > max))
        throw Error('Invalid sensor value.');
      clean[name] = v;
    }
    if (
      (clean.air === null) !== (clean.humidity === null) ||
      (clean.air == null && clean.water == null && clean.soil == null && clean.wet == null) ||
      (clean.soil != null && clean.water != null)
    )
      throw Error('Incomplete or inconsistent sensor readings.');
    if (data.has(clean.time) && JSON.stringify(data.get(clean.time)) !== JSON.stringify(clean))
      throw Error('Conflicting timestamps in this file.');
    data.set(clean.time, clean);
  }
  return [...data.values()].sort((a, b) => a.time.localeCompare(b.time));
}
