// The entrance: the letters fade in; on leaving, the stone turns into its mesh and the mesh into vapor,
// first the title and then the question. The text stays in the page for screen readers.
// The title is cut from the rock and the mesh of the model 1324 (titulo-piedra.webp, titulo-malla.webp).
export const DURA = 10.5; // seconds from the click until nothing is left
const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D piedra, malla; uniform vec2 res; uniform float t, tin, tout, unit, split, calm; out vec4 o;
float h(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<3;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
vec2 curl(vec2 p){ float e=.09, c=fbm(p); return vec2(fbm(p+vec2(0,e))-c, c-fbm(p+vec2(e,0)))/e; }
// one layer: q = 0 is the title, q = 1 the question; each reads only its own side of 'split'
vec4 capa(vec2 px, float q){
  float U = unit*mix(1.,.55,q); vec2 p = px/U;           // unit: the height of the title's letters
  float zona = fbm(p*.55+3.);                            // some parts go before others
  float a = smoothstep(0., 1., (tin - q*.7)/1.3);        // a plain fade in
  float s = tout - q*4.6;                                // on leaving, the question waits for the title
  float m = (1.-q)*smoothstep(0., .9, s - zona*1.9);     // stone to mesh
  float b = clamp((s - (1.-q)*1.7 - zona*2.4)/4.2, 0., 1.), bb = b*b*(3.-2.*b); // and to vapor
  if (b >= 1. || a <= 0.) return vec4(0.);
  float d = pow(b,1.35), k = d*(1.-calm);
  vec2 w = curl(p*.6 + vec2(.05*t,-.16*t))*.4 + curl(p*1.3 + vec2(-.05*t,-.22*t))*.07;
  vec2 u = p + w*k*1.25; u.y -= bb*1.1*(1.-calm);
  if (q > .5 && u.y*U > split + U) return vec4(0.);
  if (textureLod(piedra, u*U/res, 7.).a < .001) return vec4(0.); // nothing near: skip the costly part
  int N = k > .001 ? 16 : 1; float lod = sqrt(k)*log2(max(U*.12,1.)), r = pow(k,.7)*.2, rot = h(px)*6.283; vec4 c = vec4(0.);
  for(int i=0;i<N;i++){ float f=float(i); vec2 j = (u + vec2(cos(f*2.4+rot),sin(f*2.4+rot))*sqrt((N > 1 ? (f+.5)/16. : 0.))*r)*U;
    float side = smoothstep(-1., 1., (j.y-split)*(1.-2.*q)); vec2 x = j/res;
    vec4 A = textureLod(piedra,x,lod); if (m > 0.) A = mix(A, textureLod(malla,x,lod), m);
    c += A*side; }
  c /= float(N);
  float wisp = mix(1., smoothstep(.28,.72,fbm(p*1.3+w*.8+vec2(0.,-.35*t)))*1.7, k);
  c.rgb = mix(c.rgb, vec3(.8,.79,.74)*c.a, k*.7);        // the breath loses the colour of the stone
  return c*wisp*a*pow(1.-b,1.25)*(1.+k*mix(4.,2.4,q));
}
void main(){ o = min(capa(gl_FragCoord.xy,0.) + capa(gl_FragCoord.xy,1.), vec4(1.));
}`;
export function entrada(canvas) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {}; for (const k of ['piedra', 'malla', 'res', 't', 'tin', 'tout', 'unit', 'split', 'calm']) u[k] = gl.getUniformLocation(pr, k);
  const tex = [0, 1].map(i => { gl.activeTexture(gl.TEXTURE0 + i); const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; });
  gl.uniform1i(u.piedra, 0); gl.uniform1i(u.malla, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const hoja = document.createElement('canvas'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let el = null, t0 = 0, out = 0, raf = 0, gone = null, unit = 1, split = 0;
  const measure = () => {
    const s = Math.min(devicePixelRatio || 1, 2), box = canvas.getBoundingClientRect(); if (!box.width || !el) return;
    canvas.width = hoja.width = Math.round(box.width * s); canvas.height = hoja.height = Math.round(box.height * s);
    const c = hoja.getContext('2d'), Q = el.querySelector('.q').getBoundingClientRect(), I = [...el.querySelectorAll('img')];
    I.forEach((im, i) => { // first the stone, then its mesh, both with the question under them
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, hoja.width, hoja.height); c.scale(s, s); c.imageSmoothingQuality = 'high';
      const b = I[0].getBoundingClientRect(); c.drawImage(im, b.left - box.left, b.top - box.top, b.width, b.height);
      for (const w of el.querySelectorAll('.w')) {
        const st = getComputedStyle(w), g = document.createRange(); g.selectNodeContents(w); const r = g.getBoundingClientRect();
        c.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; c.fillStyle = st.color;
        const m = c.measureText(w.textContent), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent;
        c.fillText(w.textContent, r.left - box.left, r.top - box.top + (r.height - up - dn) / 2 + up);
      }
      gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, hoja); gl.generateMipmap(gl.TEXTURE_2D);
    });
    unit = I[0].getBoundingClientRect().height * .29 * s; split = canvas.height - (Q.top - box.top) * s; gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const draw = now => {
    raf = 0; const t = Math.max(0, now - t0) / 1000, o = out ? Math.max(0, now - out) / 1000 : 0;
    gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform1f(u.t, o); gl.uniform1f(u.tin, t); gl.uniform1f(u.tout, out ? o : -9); gl.uniform1f(u.unit, unit); gl.uniform1f(u.split, split); gl.uniform1f(u.calm, calm.matches ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (out && o > DURA) { removeEventListener('resize', cambia); gl.getExtension('WEBGL_lose_context')?.loseContext(); if (gone) gone(); return; }
    if (out || t < 2.2) raf = requestAnimationFrame(draw); // once visible it holds still and costs nothing
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const cambia = () => { measure(); go(); }; addEventListener('resize', cambia);
  return {
    async show(next) { el = next; await Promise.all([...el.querySelectorAll('img')].map(i => i.decode())); measure(); t0 = performance.now(); if (out) out = t0; go(); },
    leave(then) { if (out || !el) return; out = performance.now(); gone = then; go(); }
  };
}
