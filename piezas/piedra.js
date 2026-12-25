/* De un pedazo de superficie a una piedra que se puede imprimir: se le da espesor hacia dentro de la roca y se cierra.
   Medidas reales, en milímetros. También la ficha de cada pieza, leída del nombre de campo del modelo. */
const FORMACIONES = ['estalactitas', 'columna', 'colada', 'cortina', 'popotes', 'coraloides', 'disolucion'];
export const numero = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
export function ficha(modelo) { // 1324-coraloides-oliva-granulosa -> hora, formación, color, textura
  const [h, ...r] = modelo.split('-'), textura = r.pop(), formacion = FORMACIONES.includes(r[0]) ? r.shift() : null;
  return { hora: `${h.slice(0, 2)}:${h.slice(2)}`, formacion: formacion === 'disolucion' ? 'disolución' : formacion || 'sin identificar', color: r.join(' ').replace('violaceo', 'violáceo'), textura };
}
/* tri: nine numbers per triangle, in metres. Returns the closed solid, nine numbers per triangle, in mm, centred on 0 */
export function solido(tri) {
  const ids = new Map(), P = [], F = [];
  for (let i = 0; i < tri.length; i += 9) { const f = [0, 3, 6].map(j => { const p = [tri[i + j] * 1000, tri[i + j + 1] * 1000, tri[i + j + 2] * 1000], k = p.map(v => Math.round(v * 100)).join(); if (!ids.has(k)) { ids.set(k, P.length); P.push(p); } return ids.get(k); });
    if (f[0] !== f[1] && f[1] !== f[2] && f[0] !== f[2]) F.push(f); }
  if (!F.length) return { sol: new Float32Array(0), centro: [0, 0, 0], medidas: [0, 0, 0] };
  const N = P.map(() => [0, 0, 0]); let area = 0;
  for (const [a, b, c] of F) { const u = P[b].map((v, k) => v - P[a][k]), v = P[c].map((q, k) => q - P[a][k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    area += Math.hypot(...n) / 2; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i][k] += n[k]; }
  const edges = new Map(); for (const f of F) for (let j = 0; j < 3; j++) { const k = f[j] + '_' + f[(j + 1) % 3]; edges.set(k, (edges.get(k) || 0) + 1); }
  const cerrar = g => { const Q = P.map((p, i) => { const l = Math.hypot(...N[i]) || 1; return p.map((v, k) => v - N[i][k] / l * g); }), out = [];
    for (const [a, b, c] of F) out.push(P[a], P[b], P[c], Q[c], Q[b], Q[a]);
    for (const [k, n] of edges) { const [a, b] = k.split('_').map(Number), m = n - (edges.get(b + '_' + a) || 0); for (let i = 0; i < m; i++) out.push(P[b], P[a], Q[a], P[b], Q[a], Q[b]); } // walls along the broken edge
    return out; };
  const volumen = o => { let v = 0; for (let i = 0; i < o.length; i += 3) { const [a, b, c] = [o[i], o[i + 1], o[i + 2]]; v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return v / 6; };
  let g = Math.max(3, .3 * Math.sqrt(area)), out = cerrar(g); for (let i = 0; i < 5 && volumen(out) <= 0; i++) out = cerrar(g *= .5); // on a sharp tip a thick wall would turn inside out
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of out) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const centro = lo.map((v, k) => (v + hi[k]) / 2), sol = new Float32Array(out.length * 3); out.forEach((p, i) => { for (let k = 0; k < 3; k++) sol[i * 3 + k] = p[k] - centro[k]; });
  return { sol, centro, medidas: hi.map((v, k) => v - lo[k]) };
}
export function stl(sol, titulo) { // binary STL; the first 80 bytes carry the piece's number
  const n = sol.length / 9, b = new ArrayBuffer(84 + n * 50), d = new DataView(b);
  [...titulo.normalize('NFD').replace(/[^\x20-\x7e]/g, '')].slice(0, 80).forEach((c, i) => d.setUint8(i, c.charCodeAt(0))); d.setUint32(80, n, true);
  for (let t = 0; t < n; t++) { const o = t * 9, u = [0, 1, 2].map(k => sol[o + 3 + k] - sol[o + k]), v = [0, 1, 2].map(k => sol[o + 6 + k] - sol[o + k]);
    const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; let p = 84 + t * 50;
    for (const x of m) { d.setFloat32(p, x / l, true); p += 4; } for (let k = 0; k < 9; k++) { d.setFloat32(p, sol[o + k], true); p += 4; } }
  return b;
}
