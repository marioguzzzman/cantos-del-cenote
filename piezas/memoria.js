/* La memoria del cenote: qué piezas faltan. Un sí o no por pieza, 30.000 en total, 3.750 bytes. Nada sobre quién se las llevó.
   Esta versión es un ensayo: recuerda en este navegador y avisa a sus otras pestañas. Para que el hueco sea de todos hay
   que cambiarla por un servicio compartido que ofrezca las mismas cuatro funciones:
     leer()        -> Promise<Uint8Array>            el estado completo, un bit por pieza
     tomar(n)      -> Promise<{ ok, quedan }>        ok es falso si alguien se la llevó antes
     escuchar(fn)                                    fn(n) cuando otra persona toma la pieza n; fn(null) si todo cambió
     vaciar()                                        solo en el ensayo: todas las piezas vuelven a su sitio
   Las piezas se cuentan de 1 a 30.000. */
export const TOTAL = 30000, BYTES = Math.ceil(TOTAL / 8);
export const falta = (bits, n) => (bits[(n - 1) >> 3] >> ((n - 1) & 7) & 1) === 1;
export const marcar = (bits, n) => { bits[(n - 1) >> 3] |= 1 << ((n - 1) & 7); };
export const contar = bits => { let c = 0; for (let b of bits) while (b) { c += b & 1; b >>= 1; } return c; };

export function memoriaLocal(clave = 'cantos-del-cenote:piezas') {
  let respaldo = new Uint8Array(BYTES); // if this browser stores nothing, the memory lasts as long as the page
  const leer = () => { try { const t = localStorage.getItem(clave); if (t) { const b = Uint8Array.from(atob(t), c => c.charCodeAt(0)); if (b.length === BYTES) return b; } else return new Uint8Array(BYTES); } catch (e) {} return respaldo.slice(); };
  const guardar = b => { respaldo = b.slice(); try { localStorage.setItem(clave, btoa(String.fromCharCode(...b))); return true; } catch (e) { return false; } };
  let guarda = true; try { localStorage.setItem(clave + ':prueba', '1'); localStorage.removeItem(clave + ':prueba'); } catch (e) { guarda = false; }
  const actual = () => guarda ? leer() : respaldo.slice();
  const canal = typeof BroadcastChannel === 'function' ? new BroadcastChannel(clave) : null;
  return {
    compartida: false,
    leer: async () => actual(),
    tomar: async n => { const b = actual(); if (falta(b, n)) return { ok: false, quedan: TOTAL - contar(b) }; marcar(b, n); guardar(b); canal?.postMessage(n); return { ok: true, quedan: TOTAL - contar(b) }; },
    escuchar: fn => { if (canal) canal.onmessage = e => fn(e.data); },
    vaciar: async () => { guardar(new Uint8Array(BYTES)); canal?.postMessage(null); },
  };
}
