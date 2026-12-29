// Lee data/comps19.js como datos: nunca se ejecuta lo que se baja.
// Devuelve el archivo rearmado desde el JSON, o null si no tiene la forma esperada.
const ID = /^[\w.+-]+$/;
const unit = u => u && ID.test(u.id) && Number.isInteger(u.row) && Number.isInteger(u.col) && Array.isArray(u.items) && u.items.every(i => ID.test(i));
const ids = a => a == null || (Array.isArray(a) && a.every(i => typeof i === 'string' && ID.test(i)));
const comp = c => c && typeof c.id === 'string' && typeof c.name === 'string' && !/[<>]/.test(c.id + c.name)
  && [null, undefined, 'S', 'A', 'B', 'C'].includes(c.situationalTier) && ['S', 'A', 'B', 'C', 'X'].includes(c.tier)
  && Array.isArray(c.units) && c.units.every(unit) && (c.early == null || (Array.isArray(c.early) && c.early.every(unit))) && ids(c.augments);
function limpiar(text) {
  const m = /window\.TFT_COMPS\s*=\s*([\s\S]*?);?\s*$/.exec(text);
  if (!m) return null;
  let d;
  try { d = JSON.parse(m[1]); } catch { return null; }
  if (!d || typeof d.paginas !== 'object' || !Array.isArray(d.comps)) return null;
  const ok = d.comps.filter(comp);
  if (!ok.length || ok.length < d.comps.length / 2) return null; // cambió el formato: quedan las anteriores
  d.comps = ok;
  return 'window.TFT_COMPS = ' + JSON.stringify(d) + ';\n';
}
module.exports = { limpiar };
