/* Divide cada modelo en 1.000 piezas y escribe piezas.json: a qué pieza pertenece cada triángulo.
   Se corre UNA sola vez. Los números de las piezas son permanentes: si se vuelve a correr después de que
   alguien se haya llevado algo, los huecos caerían en otro sitio.
   Uso, desde la carpeta del repositorio y con three@0.160.0 instalado: node piezas/partir.mjs */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const req = createRequire(process.env.THREE_DESDE || import.meta.url);
const { MeshoptDecoder } = await import(pathToFileURL(req.resolve('three/addons/libs/meshopt_decoder.module.js')));
await MeshoptDecoder.ready;
export const POR_MODELO = 1000;

export function leer(path) { // positions (in metres) and triangles, in the same order the page draws them
  const g = JSON.parse(fs.readFileSync(path, 'utf8')), uri = g.buffers[0].uri, bin = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  const T = { 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array, 5120: Int8Array }, MAX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
  const view = i => { const v = g.bufferViews[i], x = v.extensions?.EXT_meshopt_compression; if (!x) return { b: new Uint8Array(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)), stride: v.byteStride };
    const out = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, bin.subarray(x.byteOffset || 0, (x.byteOffset || 0) + x.byteLength), x.mode, x.filter); return { b: out, stride: x.byteStride }; };
  const read = (i, n) => { const a = g.accessors[i], { b, stride } = view(a.bufferView), C = T[a.componentType], st = (n > 1 && stride) || n * C.BYTES_PER_ELEMENT, out = new Float64Array(a.count * n);
    const dv = new DataView(b.buffer), m = { 5121: 'getUint8', 5120: 'getInt8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) { const v = dv[m]((a.byteOffset || 0) + k * st + j * C.BYTES_PER_ELEMENT, true); out[k * n + j] = a.normalized ? Math.max(-1, v / MAX[a.componentType]) : v; } return out; };
  const nodes = g.nodes.filter(n => n.mesh !== undefined); if (nodes.length !== 1 || g.meshes[0].primitives.length !== 1) throw new Error('se esperaba una sola malla: ' + path);
  const p = g.meshes[0].primitives[0], pos = read(p.attributes.POSITION, 3), idx = Uint32Array.from(read(p.indices, 1)), s = nodes[0].scale || [1, 1, 1];
  for (let i = 0; i < pos.length; i++) pos[i] *= s[i % 3];
  return { pos, idx };
}

export function vecinos(pos, idx) { // triangles that share an edge, joining vertices that sit at the same place
  const ids = new Map(), w = new Uint32Array(pos.length / 3); for (let i = 0; i < w.length; i++) { const k = pos[i * 3] + ',' + pos[i * 3 + 1] + ',' + pos[i * 3 + 2]; if (!ids.has(k)) ids.set(k, ids.size); w[i] = ids.get(k); }
  const edges = new Map(), n = idx.length / 3, adj = Array.from({ length: n }, () => []);
  for (let t = 0; t < n; t++) for (let j = 0; j < 3; j++) { const a = w[idx[t * 3 + j]], b = w[idx[t * 3 + (j + 1) % 3]], k = a < b ? a * 1e6 + b : b * 1e6 + a, e = edges.get(k); if (e) { for (const o of e) { adj[o].push(t); adj[t].push(o); } e.push(t); } else edges.set(k, [t]); }
  return adj;
}

export function partir(pos, idx, K = POR_MODELO) {
  const n = idx.length / 3, c = new Float64Array(n * 3), area = new Float64Array(n), adj = vecinos(pos, idx);
  for (let t = 0; t < n; t++) { const P = [0, 1, 2].map(j => [0, 1, 2].map(k => pos[idx[t * 3 + j] * 3 + k])); for (let k = 0; k < 3; k++) c[t * 3 + k] = (P[0][k] + P[1][k] + P[2][k]) / 3;
    const u = P[1].map((v, k) => v - P[0][k]), v = P[2].map((q, k) => q - P[0][k]); area[t] = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }
  const d2 = (a, x, y, z) => (c[a * 3] - x) ** 2 + (c[a * 3 + 1] - y) ** 2 + (c[a * 3 + 2] - z) ** 2, dist = (a, b) => Math.sqrt(d2(a, c[b * 3], c[b * 3 + 1], c[b * 3 + 2]));
  // seeds: each one as far as possible from the ones before
  // (never on a sliver or a crumb floating loose, or there would be pieces nobody could see or take)
  const isla = new Int32Array(n).fill(-1), islaArea = []; for (let t = 0; t < n; t++) { if (isla[t] >= 0) continue; const i = islaArea.length, q = [t]; isla[t] = i; islaArea.push(0); while (q.length) { const x = q.pop(); islaArea[i] += area[x]; for (const o of adj[x]) if (isla[o] < 0) { isla[o] = i; q.push(o); } } }
  const media = area.reduce((a, b) => a + b, 0) / K, sirve = t => area[t] > media * .002 && islaArea[isla[t]] > media * .4;
  let first = 0; while (!sirve(first)) first++;
  let seeds = [first]; const far = new Float64Array(n).fill(Infinity);
  while (seeds.length < K) { const s = seeds[seeds.length - 1]; let best = -1, bi = 0; for (let t = 0; t < n; t++) { const d = d2(t, c[s * 3], c[s * 3 + 1], c[s * 3 + 2]); if (d < far[t]) far[t] = d; if (far[t] > best && sirve(t)) { best = far[t]; bi = t; } } seeds.push(bi); }
  let own;
  for (let it = 0; it < 9; it++) { // grow all the pieces at once over the surface, then move each seed to the middle of its piece
    own = new Int32Array(n).fill(-1); const D = new Float64Array(n).fill(Infinity), heap = [];
    const push = e => { let i = heap.length; heap.push(e); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= e[0]) break; heap[i] = heap[k]; i = k; } heap[i] = e; } return top; };
    seeds.forEach((s, i) => { D[s] = 0; push([0, s, i]); });
    while (heap.length) { const [d, t, i] = pop(); if (own[t] >= 0) continue; own[t] = i; for (const o of adj[t]) if (own[o] < 0) { const e = d + dist(t, o); if (e < D[o]) { D[o] = e; push([e, o, i]); } } }
    for (let t = 0; t < n; t++) if (own[t] < 0) { let b = Infinity; seeds.forEach((s, i) => { const d = dist(t, s); if (d < b) { b = d; own[t] = -2 - i; } }); } // loose islands go with the nearest piece
    for (let t = 0; t < n; t++) if (own[t] < -1) own[t] = -2 - own[t];
    if (it === 8) break;
    const m = new Float64Array(K * 4); for (let t = 0; t < n; t++) { const o = own[t] * 4, a = area[t] + 1e-12; m[o] += c[t * 3] * a; m[o + 1] += c[t * 3 + 1] * a; m[o + 2] += c[t * 3 + 2] * a; m[o + 3] += a; }
    const bd = new Float64Array(K).fill(Infinity), next = seeds.slice(); for (let t = 0; t < n; t++) { const i = own[t], o = i * 4, d = d2(t, m[o] / m[o + 3], m[o + 1] / m[o + 3], m[o + 2] / m[o + 3]); if (d < bd[i] && sirve(t)) { bd[i] = d; next[i] = t; } } seeds = next;
  }
  const ren = new Map(), out = new Uint16Array(n); for (let t = 0; t < n; t++) { if (!ren.has(own[t])) ren.set(own[t], ren.size); out[t] = ren.get(own[t]); }
  if (ren.size !== K) throw new Error(`salieron ${ren.size} piezas`);
  return { out, area };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const modelos = JSON.parse(fs.readFileSync('modelos/lista.json', 'utf8')), piezas = {};
  for (const m of modelos) { const { pos, idx } = leer(`modelos/${m}.gltf.json`), { out, area } = partir(pos, idx), a = new Float64Array(POR_MODELO), k = new Uint32Array(POR_MODELO);
    out.forEach((p, t) => { a[p] += area[t]; k[p]++; }); const o = [...a].sort((x, y) => x - y), q = [...k].sort((x, y) => x - y);
    console.log(m.padEnd(42), `lado mediano ${(Math.sqrt(o[500]) * 100).toFixed(0)} cm (${(Math.sqrt(o[10]) * 100).toFixed(0)} a ${(Math.sqrt(o[989]) * 100).toFixed(0)}), triángulos ${q[0]} / ${q[500]} / ${q[999]}`);
    piezas[m] = Buffer.from(out.buffer).toString('base64'); }
  fs.writeFileSync('piezas/piezas.json', JSON.stringify({ porModelo: POR_MODELO, modelos, piezas }));
}
