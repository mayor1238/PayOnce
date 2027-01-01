// Reads STL files and draws them in 3D. The file never leaves the phone.
export function readSTL(buf) {
  const v = new DataView(buf), n = buf.byteLength > 84 ? v.getUint32(80, true) : 0;
  if (n && buf.byteLength >= 84 + n * 50 && n < 3e6) { const p = new Float32Array(n * 9); for (let i = 0, o = 84; i < n; i++, o += 50) for (let k = 0; k < 9; k++) p[i * 9 + k] = v.getFloat32(o + 12 + k * 4, true); return check(p); }
  const s = new TextDecoder().decode(buf); if (!/^\s*solid/i.test(s)) throw new Error('That is not an STL file.');
  return check(new Float32Array([...s.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].flatMap((m) => [+m[1], +m[2], +m[3]])));
}
function check(p) { if (p.length < 9 || p.length % 9 || p.some((n) => !Number.isFinite(n))) throw new Error('This STL file is empty or damaged.'); return p; }
// Size in mm and volume in cubic cm.
export function measure(p) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let vol = 0;
  for (let i = 0; i < p.length; i += 9) { for (let k = 0; k < 9; k++) { const a = k % 3, n = p[i + k]; if (n < lo[a]) lo[a] = n; if (n > hi[a]) hi[a] = n; }
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(i, i + 9); vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6; }
  return { lo, hi, size: hi.map((h, a) => h - lo[a]), cm3: Math.abs(vol) / 1000, faces: p.length / 9 };
}
// ---------- Sample parts, drawn by code ----------
const out = [], quad = (a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
function box(x, y, z, w, d, h) { const X = x + w, Y = y + d, Z = z + h; quad([x, y, z], [x, Y, z], [X, Y, z], [X, y, z]); quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]); quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z]); quad([x, Y, z], [x, Y, Z], [X, Y, Z], [X, Y, z]); quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]); quad([X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]); }
// A ring or part of one, standing up from z to z+h. R(angle) gives the outer edge.
function ring(cx, cy, z, r, R, h, from = 0, to = Math.PI * 2, n = 96) {
  const pt = (a, q, zz) => [cx + Math.cos(a) * q, cy + Math.sin(a) * q, zz], f = typeof R === 'function' ? R : () => R;
  for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n, A = f(a, i), B = f(b, i + 1), Z = z + h;
    quad(pt(a, A, z), pt(b, B, z), pt(b, B, Z), pt(a, A, Z)); quad(pt(a, r, z), pt(a, r, Z), pt(b, r, Z), pt(b, r, z)); quad(pt(a, r, Z), pt(a, A, Z), pt(b, B, Z), pt(b, r, Z)); quad(pt(a, r, z), pt(b, r, z), pt(b, B, z), pt(a, A, z)); }
  if (to - from < 6.28) { const e = (a, flip) => { const q = [pt(a, r, z), pt(a, f(a, 0), z), pt(a, f(a, 0), z + h), pt(a, r, z + h)]; quad(...(flip ? q.reverse() : q)); }; e(from); e(to, true); }
}
const make = (fn) => { out.length = 0; fn(); return new Float32Array(out); };
export const SAMPLES = [
  ['Sensor box', () => make(() => { box(0, 0, 0, 84, 54, 3); box(0, 0, 3, 84, 3, 27); box(0, 51, 3, 84, 3, 27); box(0, 3, 3, 3, 48, 27); box(81, 3, 3, 3, 14, 27); box(81, 37, 3, 3, 14, 27); box(81, 17, 3, 3, 20, 8); for (const [x, y] of [[10, 10], [74, 10], [10, 44], [74, 44]]) ring(x, y, 3, 1.5, 4, 8, 0, Math.PI * 2, 28); ring(8, -5, 0, 2.6, 6, 4, 0, Math.PI * 2, 36); ring(76, 59, 0, 2.6, 6, 4, 0, Math.PI * 2, 36); })],
  ['PVC pipe clip', () => make(() => { ring(0, 0, 0, 16.5, 21, 22, -Math.PI * .28, Math.PI * 1.28, 80); box(-32, -25, 0, 64, 5, 22); box(-16, -21, 0, 32, 4, 22); })],
  ['Motor gear', () => make(() => { const teeth = 16; ring(0, 0, 0, 6, (a) => 25 + 5 * Math.max(-1, Math.min(1, Math.cos(a * teeth) * 2.2)), 10, 0, Math.PI * 2, teeth * 20); ring(0, 0, 10, 6, 12, 8); })],
];
// ---------- Drawing ----------
const VS = 'attribute vec3 p,n;uniform vec3 c;uniform vec2 r,asp;uniform float k;varying float z;varying vec3 N;void main(){vec3 q=(p-c)*k;float s=sin(r.x),o=cos(r.x),S=sin(r.y),O=cos(r.y);vec3 a=vec3(o*q.x-s*q.y,s*q.x+o*q.y,q.z);N=vec3(o*n.x-s*n.y,s*n.x+o*n.y,n.z);z=p.z;gl_Position=vec4(a.x*asp.x,(a.z*O+a.y*S)*asp.y,(a.y*O-a.z*S)*.45,1.);}';
const FS = 'precision highp float;uniform vec3 col;uniform float cut;uniform vec3 hot;varying float z;varying vec3 N;void main(){if(z>cut){if(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),5.)>.5)discard;gl_FragColor=vec4(col*.75,1.);return;}vec3 n=normalize(N);float d=max(dot(n,normalize(vec3(-.45,-.7,.75))),0.)*.62+max(dot(n,normalize(vec3(.9,-.2,.25))),0.)*.2+.34;d*=.97+.03*sin(z*9.);vec3 o=col*d;if(cut<1e6&&cut-z<.9)o=mix(o,hot,.8);gl_FragColor=vec4(o,1.);}';
export function viewer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true }); const V = { ok: !!gl, yaw: .7, pitch: .5, part: null, color: 'white', done: 1, spin: true };
  if (!gl) return Object.assign(V, { load() {}, draw() {} });
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr); gl.enable(gl.DEPTH_TEST);
  const U = (n) => gl.getUniformLocation(pr, n), u = { c: U('c'), r: U('r'), asp: U('asp'), k: U('k'), col: U('col'), cut: U('cut'), hot: U('hot') }; let m, count = 0;
  V.load = (p) => {
    const n = new Float32Array(p.length); for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], l = Math.hypot(x, y, z) || 1; for (let k = 0; k < 9; k += 3) { n[i + k] = x / l; n[i + k + 1] = y / l; n[i + k + 2] = z / l; } }
    for (const [name, data] of [['p', p], ['n', n]]) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); }
    m = measure(p); count = p.length / 3;
  };
  V.draw = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !m) return; if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const s = Math.min(w, h);
    gl.uniform3f(u.c, ...m.lo.map((l, a) => (l + m.hi[a]) / 2)); gl.uniform2f(u.r, V.yaw, V.pitch); gl.uniform2f(u.asp, s / w, s / h); gl.uniform1f(u.k, 2.05 / Math.hypot(...m.size));
    gl.uniform3f(u.col, ...(V.color === 'red' ? [.92, .16, .13] : [1.18, 1.17, 1.13])); gl.uniform3f(u.hot, 1, .72, .1); gl.uniform1f(u.cut, V.done >= 1 ? 1e7 : (V.done ? m.lo[2] + V.done * m.size[2] : m.lo[2] - 2)); gl.drawArrays(gl.TRIANGLES, 0, count);
  };
  let hold = null; canvas.onpointerdown = (e) => { hold = [e.clientX, e.clientY]; V.spin = false; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (!hold) return; V.yaw += (e.clientX - hold[0]) * .01; V.pitch = Math.max(-.2, Math.min(1.5, V.pitch + (e.clientY - hold[1]) * .008)); hold = [e.clientX, e.clientY]; }; canvas.onpointerup = canvas.onpointercancel = () => { hold = null; };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  (function loop() { if (canvas.isConnected) { if (V.spin && !calm) V.yaw += .006; V.draw(); V.seen = true; } else if (V.seen) return gl.getExtension('WEBGL_lose_context')?.loseContext(); requestAnimationFrame(loop); })();
  return V;
}
