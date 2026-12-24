// Comps de las tres páginas (TFT Academy, MetaTFT y BunnyMuffins), cada una con el tier que le da su página.
// Genera data/comps19.js, que es lo que muestra la tier list.
// Uso:
//   node tools/comps-paginas.js                 baja todo de internet (lo corre todos los días la acción de GitHub)
//   node tools/comps-paginas.js --desde <dir>   usa archivos ya bajados: comps_data.json, comps_stats.json, tftacademy.json, tftacademy_patch.json
// Si una página falla, quedan sus comps de la última vez, con su fecha.
// BunnyMuffins no deja leer su página con un script (pide verificación de navegador): sus comps salen de
// tools/bunnymuffins-raw.json, que se actualiza aparte.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const OUT = path.join(root, 'data/comps19.js');
const URLS = {
  comps_data: 'https://api-hc.metatft.com/tft-comps-api/comps_data?queue=1100',
  comps_stats: 'https://api-hc.metatft.com/tft-comps-api/comps_stats?queue=1100&patch=current&days=2&rank=CHALLENGER,DIAMOND,EMERALD,GRANDMASTER,MASTER,PLATINUM&permit_filter_adjustment=true',
  tftacademy: 'https://tftacademy.com/api/tierlist/comps?set=19',
  tftacademy_patch: 'https://tftacademy.com/tierlist/comps/__data.json',
};
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const k = process.argv.indexOf('--desde');
const dir = k > 0 ? path.resolve(process.argv[k + 1]) : null;
async function get(name) {
  if (dir) return JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8'));
  const r = await fetch(URLS[name], { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  return r.json();
}
function load(file) {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), box);
  return box.window;
}

const D = load('data/set19.js').TFT_DATA;
const AUG = load('data/augments19.js').TFT_AUGMENTS.augments;
const champ = Object.fromEntries(D.champions.map(c => [c.id, c]));
const traits = Object.fromEntries(D.traits.map(t => [t.id, t]));
const itemIds = new Set([...D.items, ...D.components].map(i => i.id));
const raros = new Set(); // ids que la app no conoce (se avisa al final)
const items = list => (list || []).filter(i => itemIds.has(i) || (raros.add(i), false)).slice(0, 3);
const known = u => champ[u.id] || (raros.add(u.id), false);
const unicos = units => units.filter((u, i) => units.findIndex(x => x.id === u.id) === i); // un mismo campeón en varias casillas: queda la primera
const augs = list => [...new Set(list.filter(a => AUG[a] || (raros.add(a), false)))].slice(0, 8);
const today = new Date().toLocaleDateString('sv', { timeZone: 'America/Argentina/Buenos_Aires' });

// Carries y tanques principales: los que llevan 3 ítems (primero el carry que marca la página)
function roles(units, main) {
  const full = units.filter(u => u.items.length === 3).map(u => u.id);
  const tanks = full.filter(id => champ[id].tank && id !== main);
  const carries = full.filter(id => !tanks.includes(id)).sort((a, b) => (b === main) - (a === main) || champ[b].cost - champ[a].cost);
  if (main && !carries.includes(main) && units.some(u => u.id === main)) carries.unshift(main);
  return { carries: carries.slice(0, 2), tanks: tanks.slice(0, 1) };
}
// Ubica a los que no traen posición: tanques adelante, cuerpo a cuerpo en la segunda fila, el resto atrás
function place(units) {
  const used = new Set(units.filter(u => u.row != null).map(u => u.row * 7 + u.col));
  units.filter(u => u.row == null).forEach(u => {
    const c = champ[u.id];
    const rows = c.tank ? [0, 1, 2, 3] : c.melee ? [1, 0, 2, 3] : [3, 2, 1, 0];
    const cols = c.tank || c.melee ? [3, 2, 4, 1, 5, 0, 6] : u.items.length ? [6, 0, 5, 1, 4, 2, 3] : [0, 1, 2, 3, 4, 5, 6];
    for (const r of rows) {
      const col = cols.find(x => !used.has(r * 7 + x));
      if (col != null) { u.row = r; u.col = col; used.add(r * 7 + col); break; }
    }
  });
  return units;
}
const comp = o => ({ situationalTier: null, trend: null, early: [], notes: '', ...o, key: roles(o.units, o.carry) });

async function tftacademy() {
  const j = await get('tftacademy');
  let parche = null;
  try { parche = JSON.stringify(await get('tftacademy_patch')).match(/"(\d+\.\d+[a-z]?)"/)?.[1] || null; } catch { /* es opcional */ }
  const unit = u => {
    const o = { id: u.apiName, star: u.stars || 1, items: items(u.items) };
    if (u.boardIndex != null) { o.row = Math.floor(u.boardIndex / 7); o.col = u.boardIndex % 7; }
    return o;
  };
  // displayIndex >= 1000 son guías que la tier list de la página no muestra
  const comps = j.guides.filter(g => g.isPublic && g.displayIndex < 1000 && /^[SABCX]$/.test(g.tier))
    .sort((a, b) => a.displayIndex - b.displayIndex).map(g => {
      const units = place(unicos(g.finalComp.map(unit).filter(known)));
      const on = new Set(units.map(u => u.id));
      return comp({
        id: 'tfta-' + g.compSlug.replace(/^set-\d+-/, ''), source: 'tftacademy', name: g.title.trim(), tier: g.tier, carry: g.mainChampion?.apiName || null,
        style: `${g.style} (${g.difficulty[0]}${g.difficulty.slice(1).toLowerCase()})`, url: 'https://tftacademy.com/tierlist/comps/' + g.compSlug,
        units, early: place(unicos(g.earlyComp.map(unit).filter(known))), augments: augs((g.augments || []).map(a => a.apiName)),
        faltantes: (g.levelUpUnits || []).map(u => u.apiName).filter(id => champ[id] && !on.has(id)).map(id => ({ id, fuente: 'tftacademy-nivel' })),
      });
    });
  return { parche, actualizado: today, comps };
}

async function metatft() {
  const data = await get('comps_data'), stats = await get('comps_stats');
  const places = Object.fromEntries((stats.results || []).map(s => [s.cluster, s.places]));
  const list = Object.values(data.results.data.cluster_details).map(c => {
    const p = places[c.Cluster];
    if (!p || p.length < 8) return null;
    const n = p.slice(0, 8), games = n.reduce((a, b) => a + b, 0);
    return games ? { c, games, avg: n.reduce((a, x, i) => a + x * (i + 1), 0) / games, top4: n.slice(0, 4).reduce((a, b) => a + b, 0) / games } : null;
  }).filter(Boolean);
  const total = list.reduce((a, x) => a + x.games, 0);
  // Tier por puesto promedio, igual que en tools/fuentes.js; las que se juegan muy poco no entran
  const ranked = list.filter(x => x.games >= total * 0.005).sort((a, b) => a.avg - b.avg);
  const comps = ranked.map(({ c, games, avg, top4 }, i) => {
    const q = i / ranked.length;
    const builds = {}; // los 3 ítems más usados de cada campeón
    (c.builds || []).filter(b => b.num_items === 3).forEach(b => { if (!builds[b.unit] || b.count > builds[b.unit].count) builds[b.unit] = b; });
    const units = place(c.units_string.split(',').map(s => s.trim()).filter(Boolean)
      .map(id => ({ id, star: (c.stars || []).includes(id) ? 3 : 2, items: items(builds[id]?.buildName) })).filter(known));
    const names = c.name_string.split(',').map(s => s.trim());
    // el nombre de MetaTFT: rasgo y campeones principales (solo los que están en el tablero)
    const label = id => traits[id]?.name || (units.some(u => u.id === id) && champ[id]?.name) || (/^DA_([A-Za-z]+?)(?:19)?_HeroAugment/.test(id) && RegExp.$1 + ' Hero');
    const lvl = +(/\d+/.exec(c.levelling || '') || [])[0];
    const main = names.find(id => champ[id] && units.some(u => u.id === id));
    return comp({
      id: 'meta-' + names.map(s => s.replace(/^DA_|19/g, '')).join('-').toLowerCase(), source: 'metatft', name: [...new Set(names.map(label).filter(Boolean))].join(' '),
      tier: q < 0.10 ? 'S' : q < 0.35 ? 'A' : q < 0.70 ? 'B' : 'C', carry: main || null, style: lvl ? (lvl >= 8 ? `Fast ${lvl}` : `Reroll at ${lvl}`) : '',
      url: 'https://www.metatft.com/comps', units, stats: { avg: +avg.toFixed(2), top4: Math.round(top4 * 100), games },
    });
  });
  const seen = {}; // ids únicos y estables de un día al otro
  comps.forEach(c => { seen[c.id] = (seen[c.id] || 0) + 1; if (seen[c.id] > 1) c.id += '-' + seen[c.id]; });
  const rp = stats.resolved_patch;
  return { parche: rp ? rp.patch + (rp.b_patch_version || '') : null, actualizado: today, comps };
}

// Tableros del team builder de teamfight.lol que enlaza la guía: [campeón, casilla * 4 + estrellas, ...ítems]
function bunnymuffins() {
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'bunnymuffins-raw.json'), 'utf8'));
  const alias = { DA_Ahri19: 'DA_19_Ahri', DA_SeraphineIndie19: 'DA_Seraphine19_Indie' };
  const id = s => { const x = (s[0] === '3' ? 'DA_19_' : s[0] === '4' ? 'DA_' : '') + s.slice(1); return alias[x] || x; };
  const comps = raw.comps.map(c => {
    const units = c.unidades.filter(u => u[0][0] !== '5') // 5 = objetos del tablero (Beach Pop, Infernal), no campeones
      .map(([ch, n, ...its]) => ({ id: id(ch), star: [2, 3, 3, 1][n % 4], items: items(its.map(id)), row: Math.floor(((n >> 2) - 1) / 7), col: ((n >> 2) - 1) % 7 })).filter(known);
    const main = units.filter(u => u.items.length === 3 && !champ[u.id].tank).sort((a, b) => b.star - a.star || champ[b.id].cost - champ[a.id].cost)[0];
    return comp({
      id: 'bunny-' + c.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-'), source: 'bunnymuffins', name: c.nombre, tier: c.tier, carry: main?.id || null,
      style: c.estilo, url: 'https://bunnymuffins.lol/meta/', units, augments: augs(c.aumentos.map(id)),
    });
  });
  return { parche: raw.parche, actualizado: raw.actualizado, comps };
}

(async () => {
  const paginas = {
    tftacademy: { nombre: 'TFT Academy', url: 'https://tftacademy.com/tierlist/comps', leer: tftacademy },
    metatft: { nombre: 'MetaTFT', url: 'https://www.metatft.com/comps', leer: metatft },
    bunnymuffins: { nombre: 'BunnyMuffins', url: 'https://bunnymuffins.lol/meta/', leer: bunnymuffins },
  };
  const antes = fs.existsSync(OUT) ? load('data/comps19.js').TFT_COMPS : { paginas: {}, comps: [] };
  const comps = [];
  let fallas = 0;
  for (const [id, p] of Object.entries(paginas)) {
    const { leer, ...info } = p;
    let r;
    try {
      r = await leer();
      if (r.comps.length < 10) throw new Error(`solo trajo ${r.comps.length} comps`);
    } catch (e) {
      fallas++;
      console.error(`AVISO ${info.nombre}: ${e.message}. Quedan las comps anteriores.`);
      r = { ...antes.paginas[id], comps: antes.comps.filter(c => c.source === id) };
    }
    paginas[id] = { ...info, parche: r.parche || null, actualizado: r.actualizado || null };
    comps.push(...r.comps);
    console.log(`${info.nombre}: ${r.comps.length} comps · parche ${r.parche} · ` + ['S', 'A', 'B', 'C', 'X'].map(t => `${t} ${r.comps.filter(c => c.tier === t).length}`).join(' · '));
  }
  if (fallas === Object.keys(paginas).length || !comps.length) throw new Error('no se pudo leer ninguna página');
  if (raros.size) console.log('Ids que la app no conoce (se saltean):', [...raros].join(', '));
  fs.writeFileSync(OUT, '// Generado por tools/comps-paginas.js — no editar a mano\nwindow.TFT_COMPS = {\n"paginas": ' + JSON.stringify(paginas)
    + ',\n"comps": [\n' + comps.map(c => JSON.stringify(c)).join(',\n') + '\n]};\n');
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
