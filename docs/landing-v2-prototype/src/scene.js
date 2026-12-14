import * as THREE from 'three';
import { buildAtlas } from './atlas.js';

// A quiet curved floor. The camera walks forward through ages 16 to 22,
// and one real object from each part of life stands beside the path.
export const MOMENTS = [
  { age: 16, d: 7, t: '零用錢第一次直接匯進你的帳戶。' },
  { age: 16, d: 10, t: '一週七杯手搖。你沒算過。' },
  { age: 17, d: 3, t: '陌生人說：時薪 800，在家就能做。' },
  { age: 17, d: 1, t: '第一張薪資單，數字跟老闆說的不一樣。' },
  { age: 18, d: 5, t: '手機月租，從這個月開始自己付。' },
  { age: 18, d: 9, t: '新手機 0 元帶回家，分 30 期。' },
  { age: 19, d: 11, t: '學貸，開始算利息之前。' },
  { age: 20, d: 6, t: '第一次自己買 0050。' },
  { age: 20, d: 4, t: '又一封「包裹地址不完整」的簡訊。' },
  { age: 21, d: 2, t: '朋友的帳戶，被列為警示帳戶。' },
  { age: 22, d: 8, t: '搬出去，第一份租約。' },
  { age: 22, d: 0, t: '每兩個月，對一次發票。' },
];
const GAP = 6.5, Z0 = -5;
const zOf = (i) => Z0 - i * GAP;

const BEND = `
  vec4 bend(vec4 mv){ mv.y -= mv.z*mv.z*0.0042; return mv; }`;
const PAGE = 'vec3(0.949,0.953,0.957)';

export function createFloor(canvas, { reduce, onActive }) {
  const small = innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.setClearColor(0xf2f3f4, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(small ? 62 : 42, 1, 0.1, 120);

  // grid floor
  const pts = [];
  const X = 26, ZN = 8, ZF = zOf(MOMENTS.length) - 30;
  for (let x = -X; x <= X; x += 1.6) pts.push(x, 0, ZN, x, 0, ZF);
  for (let z = ZN; z >= ZF; z -= 1.6) pts.push(-X, 0, z, X, 0, z);
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `${BEND} varying float vD; void main(){ vec4 mv = bend(modelViewMatrix*vec4(position,1.)); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vD; void main(){ float a = smoothstep(46.,10.,vD)*smoothstep(0.,3.,vD)*.16; gl_FragColor = vec4(.08,.09,.1,a); }` });
  scene.add(new THREE.LineSegments(gg, gm));

  // shared shader for textured planes on the bent floor
  const planeMat = (map, extra = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: extra.depthWrite ?? true, side: THREE.DoubleSide,
    uniforms: { uMap: { value: map }, uOp: { value: extra.op ?? 1 }, uTile: { value: new THREE.Vector4(0, 0, 1, 1) }, uLift: { value: 0 } },
    vertexShader: `${BEND} uniform vec4 uTile; varying vec2 vUv; varying float vD; void main(){ vUv = uTile.xy + uv*uTile.zw; vec4 mv = bend(modelViewMatrix*vec4(position,1.)); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uOp; varying vec2 vUv; varying float vD;
      void main(){ vec4 c = texture2D(uMap, vUv); if(c.a < .02) discard; float f = smoothstep(42.,12.,vD); gl_FragColor = vec4(mix(${PAGE}, c.rgb, f), c.a*uOp*smoothstep(.5,2.5,vD)); }` });

  // the objects
  const { canvas: ac, tiles } = buildAtlas(MOMENTS.map((m) => m.d), 3);
  const atlas = new THREE.CanvasTexture(ac); atlas.colorSpace = THREE.NoColorSpace; atlas.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const shadowCv = document.createElement('canvas'); shadowCv.width = shadowCv.height = 128;
  { const c = shadowCv.getContext('2d'); const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(20,23,26,.35)'); g.addColorStop(1, 'rgba(20,23,26,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
  const shadowTex = new THREE.CanvasTexture(shadowCv);
  const W = small ? 1.25 : 1.4, H = W * 4 / 3;
  const D = small ? 4.6 : 4.3; // how far the camera stops from each object
  const items = MOMENTS.map((m, i) => {
    const side = i % 2 ? 1 : -1;
    const mat = planeMat(atlas); mat.uniforms.uTile.value.set(...tiles[i]);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
    const g = new THREE.Group(); g.add(mesh); mesh.position.y = H / 2;
    const x = small ? 0 : 1.25;
    g.position.set(x, 0, zOf(i)); g.rotation.y = Math.atan2(-x, D); mesh.rotation.x = -0.04;
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.6, W * 0.7), planeMat(shadowTex, { depthWrite: false, op: 0.9 }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.01, 0.15); g.add(sh);
    scene.add(g);
    return { g, mesh, side, x, lift: 0 };
  });

  // big age numerals painted on the floor
  const ages = [...new Set(MOMENTS.map((m) => m.age))];
  ages.forEach((a) => {
    const i = MOMENTS.findIndex((m) => m.age === a);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d');
    c.font = "800 400px 'Barlow Condensed','Noto Sans TC',sans-serif"; c.fillStyle = 'rgba(20,23,26,.07)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(a), 256, 280);
    const tex = new THREE.CanvasTexture(cv);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), planeMat(tex, { depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(small ? 0 : -1.4, 0.005, zOf(i) + 1.6); scene.add(m);
  });

  let w = 0, h = 0;
  function resize() { w = canvas.clientWidth; h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  resize(); addEventListener('resize', resize);

  // the camera stops in front of each object, then glides to the next
  const N = MOMENTS.length, stops = MOMENTS.map((_, i) => zOf(i) + D), zStart = stops[0] + 7;
  const plateau = (f) => { let g = Math.min(1, Math.max(0, (f - 0.28) / 0.44)); return g * g * (3 - 2 * g); };
  const zAt = (p) => { const u = p * N; if (u < 1) return zStart + (stops[0] - zStart) * plateau(Math.min(1, u * 1.4)); if (u >= N) return stops[N - 1]; const k = Math.floor(u); return stops[k - 1] + (stops[k] - stops[k - 1]) * plateau(u - k); };
  let progress = 0, sp = 0, mx = 0, my = 0, smx = 0, smy = 0, running = true, active = -1;
  function frame() {
    sp += (progress - sp) * (reduce ? 1 : 0.08);
    smx += (mx - smx) * 0.04; smy += (my - smy) * 0.04;
    const cz = zAt(sp);
    camera.position.set(smx * 0.35, (small ? 2.3 : 1.75) - smy * 0.15, cz);
    camera.lookAt(smx * 0.2 + (small ? 0 : 0.35), small ? 0.35 : 0.95, cz - 8);
    // the object about 6 units ahead is the one we talk about
    let best = -1, bd = 1e9;
    items.forEach((it, i) => { const d = Math.abs((cz - D) - zOf(i)); if (d < bd && d < GAP * 0.35) { bd = d; best = i; } });
    if (sp < 0.02) best = -1;
    if (best !== active) { active = best; onActive && onActive(best); }
    items.forEach((it, i) => {
      it.lift += ((i === active ? 1 : 0) - it.lift) * 0.08;
      it.mesh.position.y = H / 2 + it.lift * 0.35;
      it.g.rotation.y = Math.atan2(-it.x, D) * (1 - it.lift * 0.4);
      const appear = Math.min(1, Math.max(0, (sp - 0.03) / 0.025));
      it.mesh.material.uniforms.uOp.value = appear * (0.55 + 0.45 * Math.max(it.lift, i === active || active === -1 ? 1 : 0.35));
      it.g.children[1].material.uniforms.uOp.value = appear * 0.9;
    });
    renderer.render(scene, camera);
  }
  function loop() { if (running) frame(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  return { set progress(v) { progress = v; }, pointer(x, y) { mx = x; my = y; }, run(b) { running = b; } };
}
