/**
 * The hero walk's three.js scene (port of docs/landing-v2-prototype/src/scene.js,
 * spec 6.1): a quiet curved grid floor; the camera walks from 16 to 22 and
 * stops in front of one real object per moment. Loaded with a dynamic
 * import() so three.js is not in the main bundle.
 */
import * as THREE from "three";
import { cameraZ, objectZ, WALK } from "../../motion/plateau";
import { buildAtlas, type AtlasPalette } from "./atlas";
import type { Moment } from "../../data";

const BEND = "vec4 bend(vec4 mv){ mv.y -= mv.z*mv.z*0.0042; return mv; }";

export interface FloorOptions {
  moments: Moment[];
  small: boolean;
  reduce: boolean;
  palette: AtlasPalette;
  onActive?: (i: number) => void;
}

export interface Floor {
  setProgress(p: number): void;
  pointer(x: number, y: number): void;
  run(on: boolean): void;
  dispose(): void;
}

function rgb(css: string): THREE.Color {
  const c = new THREE.Color();
  try {
    c.setStyle(css.trim());
  } catch {
    c.set(0xf2f3f4);
  }
  return c;
}

export function createFloor(canvas: HTMLCanvasElement, opts: FloorOptions): Floor {
  const { moments, small, reduce, palette, onActive } = opts;
  const page = rgb(palette.page);
  const ink = rgb(palette.ink);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
  renderer.setClearColor(page, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(small ? 62 : 42, 1, 0.1, 120);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => {
    disposables.push(x);
    return x;
  };
  const vec3 = (c: THREE.Color) => `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`;

  // The grid floor.
  const n = moments.length;
  const pts: number[] = [];
  const X = 26;
  const ZN = 8;
  const ZF = objectZ(n) - 30;
  for (let x = -X; x <= X; x += 1.6) pts.push(x, 0, ZN, x, 0, ZF);
  for (let z = ZN; z >= ZF; z -= 1.6) pts.push(-X, 0, z, X, 0, z);
  const gg = keep(new THREE.BufferGeometry());
  gg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const gm = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `${BEND} varying float vD; void main(){ vec4 mv = bend(modelViewMatrix*vec4(position,1.)); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vD; void main(){ float a = smoothstep(46.,10.,vD)*smoothstep(0.,3.,vD)*.16; gl_FragColor = vec4(${vec3(ink)},a); }`,
    }),
  );
  scene.add(new THREE.LineSegments(gg, gm));

  // Textured planes that bend with the floor and fade into the page color.
  const planeMat = (map: THREE.Texture, extra: { depthWrite?: boolean; op?: number } = {}) =>
    keep(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: extra.depthWrite ?? true,
        side: THREE.DoubleSide,
        uniforms: { uMap: { value: map }, uOp: { value: extra.op ?? 1 }, uTile: { value: new THREE.Vector4(0, 0, 1, 1) } },
        vertexShader: `${BEND} uniform vec4 uTile; varying vec2 vUv; varying float vD; void main(){ vUv = uTile.xy + uv*uTile.zw; vec4 mv = bend(modelViewMatrix*vec4(position,1.)); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uOp; varying vec2 vUv; varying float vD;
          void main(){ vec4 c = texture2D(uMap, vUv); if(c.a < .02) discard; float f = smoothstep(42.,12.,vD); gl_FragColor = vec4(mix(${vec3(page)}, c.rgb, f), c.a*uOp*smoothstep(.5,2.5,vD)); }`,
      }),
    );

  // The objects, from one atlas: 3x on desktop, 2x on phones.
  const { canvas: ac, tiles } = buildAtlas(
    moments.map((m) => m.d),
    small ? 2 : 3,
    palette,
  );
  const atlas = keep(new THREE.CanvasTexture(ac));
  atlas.colorSpace = THREE.NoColorSpace;
  atlas.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const shadowCv = document.createElement("canvas");
  shadowCv.width = shadowCv.height = 128;
  {
    const c = shadowCv.getContext("2d");
    if (c) {
      const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, "rgba(20,23,26,.35)");
      g.addColorStop(1, "rgba(20,23,26,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
  }
  const shadowTex = keep(new THREE.CanvasTexture(shadowCv));
  const W = small ? 1.25 : 1.4;
  const H = (W * 4) / 3;
  const D = small ? 4.6 : 4.9;
  const items = moments.map((_, i) => {
    const mat = planeMat(atlas);
    mat.uniforms.uTile.value.set(...tiles[i]);
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(W, H)), mat);
    const g = new THREE.Group();
    g.add(mesh);
    mesh.position.y = H / 2;
    const x = small ? 0 : 1.05;
    g.position.set(x, 0, objectZ(i));
    g.rotation.y = Math.atan2(-x, D);
    mesh.rotation.x = -0.04;
    const shMat = planeMat(shadowTex, { depthWrite: false, op: 0.9 });
    const sh = new THREE.Mesh(keep(new THREE.PlaneGeometry(W * 1.6, W * 0.7)), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.01, 0.15);
    g.add(sh);
    scene.add(g);
    return { g, mesh, mat, shMat, x, lift: 0 };
  });

  // Big faint age numerals lying flat on the floor, at each age's first object.
  const ages = [...new Set(moments.map((m) => m.age))];
  for (const a of ages) {
    const i = moments.findIndex((m) => m.age === a);
    const cv = document.createElement("canvas");
    cv.width = cv.height = 512;
    const c = cv.getContext("2d");
    if (!c) continue;
    c.font = `800 400px ${palette.num}`;
    c.fillStyle = "rgba(20,23,26,.07)";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(String(a), 256, 280);
    const tex = keep(new THREE.CanvasTexture(cv));
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(4.2, 4.2)), planeMat(tex, { depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(small ? 0 : -1.4, 0.005, objectZ(i) + 1.6);
    scene.add(m);
  }

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  let progress = 0;
  let sp = 0;
  let mx = 0;
  let my = 0;
  let smx = 0;
  let smy = 0;
  let running = true;
  let active = -1;
  let raf = 0;
  let visible = !document.hidden;

  const frame = () => {
    sp += (progress - sp) * (reduce ? 1 : 0.08);
    smx += (mx - smx) * 0.04;
    smy += (my - smy) * 0.04;
    const cz = reduce ? cameraZ(0.06, n, D) : cameraZ(sp, n, D);
    camera.position.set(smx * 0.35, (small ? 2.3 : 1.75) - smy * 0.15, cz);
    camera.lookAt(smx * 0.2 + (small ? 0 : 0.35), small ? 0.35 : 0.95, cz - 8);
    // The active object is the one the camera has stopped in front of.
    let best = -1;
    let bd = 1e9;
    items.forEach((_, i) => {
      const dd = Math.abs(cz - D - objectZ(i));
      if (dd < bd && dd < WALK.gap * 0.35) {
        bd = dd;
        best = i;
      }
    });
    if (sp < 0.02 && !reduce) best = -1;
    if (best !== active) {
      active = best;
      onActive?.(best);
    }
    // Objects stay hidden until p > 0.03, so the first screen is the headline and the floor.
    const appear = reduce ? 1 : Math.min(1, Math.max(0, (sp - 0.03) / 0.025));
    items.forEach((it, i) => {
      it.lift += ((i === active ? 1 : 0) - it.lift) * 0.08;
      it.mesh.position.y = H / 2 + it.lift * 0.35;
      it.g.rotation.y = Math.atan2(-it.x, D) * (1 - it.lift * 0.4);
      const full = i === active || active === -1 ? 1 : 0.35;
      it.mat.uniforms.uOp.value = appear * (0.55 + 0.45 * Math.max(it.lift, full));
      it.shMat.uniforms.uOp.value = appear * 0.9;
    });
    renderer.render(scene, camera);
  };
  const loop = () => {
    raf = 0;
    if (!running || !visible) return;
    frame();
    raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    if (!raf && running && visible) raf = requestAnimationFrame(loop);
  };
  const onVis = () => {
    visible = !document.hidden;
    kick();
  };
  document.addEventListener("visibilitychange", onVis);
  if (reduce) frame();
  else kick();

  return {
    setProgress(p) {
      progress = p;
    },
    pointer(x, y) {
      mx = x;
      my = y;
    },
    run(on) {
      running = on && !reduce;
      kick();
    },
    dispose() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    },
  };
}
