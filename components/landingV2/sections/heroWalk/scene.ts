/**
 * The hero walk's three.js scene (spec 6.1, second pass): one long desk under
 * one moving desk lamp. The camera walks down it from 16 to 22 and stops
 * above each real object lying on it: paper that curls and casts a contact
 * shadow, phones with a lit screen behind glass. No floating cards, no fades:
 * depth comes from the light falling off and from fog into the page color.
 * Loaded with a dynamic import() so three.js is not in the main bundle.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { cameraZ, objectZ, WALK } from "../../motion/plateau";
import { drawDocument, type AtlasPalette, type DocArt } from "./atlas";
import type { Moment } from "../../data";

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

/** Canvas pixels per world unit. */
const PX = 300;
/** Fixed placements, so the desk is the same on every visit. */
const YAW = [-0.1, 0.06, -0.05, 0.09, -0.07, 0.12, -0.04, 0.08, -0.11, 0.05, -0.08, 0.1];
// The objects' own materials.
const DESK = "#c4c7cb";
const PHONE_BODY = "#1c1e21";
const PASSBOOK_COVER = "#1f5a4a";

function rgb(css: string, fallback: string): THREE.Color {
  const c = new THREE.Color();
  try {
    c.setStyle(css.trim());
  } catch {
    c.setStyle(fallback);
  }
  return c;
}

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createFloor(canvas: HTMLCanvasElement, opts: FloorOptions): Floor {
  const { moments, small, reduce, palette, onActive } = opts;
  const page = rgb(palette.page, "#f2f3f4");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(page, 6, small ? 15 : 16);
  const camera = new THREE.PerspectiveCamera(small ? 50 : 38, 1, 0.1, 60);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => {
    disposables.push(x);
    return x;
  };

  // A soft room for the glass and the glossy paper to reflect.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = keep(pmrem.fromScene(room, 0.04).texture);
  room.dispose();
  pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.22;

  // The desk: a matte laminate with a faint mottle, long enough for the walk.
  const n = moments.length;
  const deskLen = WALK.gap * n + 40;
  const mott = document.createElement("canvas");
  mott.width = mott.height = 512;
  {
    const c = mott.getContext("2d");
    if (c) {
      const r = seeded(91);
      c.fillStyle = "#808080";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 9000; i++) {
        const v = 118 + Math.floor(r() * 20);
        c.fillStyle = `rgba(${v},${v},${v},.5)`;
        c.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
      }
    }
  }
  const mottTex = keep(new THREE.CanvasTexture(mott));
  mottTex.wrapS = mottTex.wrapT = THREE.RepeatWrapping;
  mottTex.repeat.set(10, (deskLen / 24) * 10);
  const desk = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(24, deskLen)),
    keep(new THREE.MeshStandardMaterial({ color: rgb(DESK, DESK), roughness: 0.92, roughnessMap: mottTex, bumpMap: mottTex, bumpScale: 0.6 })),
  );
  desk.rotation.x = -Math.PI / 2;
  desk.position.z = -deskLen / 2 + 14;
  desk.receiveShadow = true;
  scene.add(desk);

  // Light: a cool sky fill and one desk lamp that follows the walk.
  scene.add(new THREE.HemisphereLight(0xeef1f6, 0x6e7278, 0.5));
  const lamp = new THREE.SpotLight(0xfff3e2, small ? 60 : 70, 0, 0.46, 0.7, 2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.015;
  lamp.shadow.radius = 6;
  lamp.shadow.camera.near = 2;
  lamp.shadow.camera.far = 16;
  scene.add(lamp, lamp.target);

  // The objects.
  const scale = small ? 2 : 3;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (cv: HTMLCanvasElement) => {
    const t = keep(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };

  // A soft contact shadow, the dark that gathers where a thing meets the desk.
  const aoCv = document.createElement("canvas");
  aoCv.width = aoCv.height = 256;
  {
    const c = aoCv.getContext("2d");
    if (c) {
      c.filter = "blur(22px)";
      c.fillStyle = "rgba(20,22,26,1)";
      c.beginPath();
      c.roundRect(48, 48, 160, 160, 18);
      c.fill();
    }
  }
  const aoTex = keep(new THREE.CanvasTexture(aoCv));
  const aoMat = keep(new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, opacity: 0.42, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
  const contact = (w: number, h: number, strength = 1) => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w * 1.45, h * 1.32)), strength === 1 ? aoMat : keep(Object.assign(aoMat.clone(), { opacity: 0.42 * strength })));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.0005;
    return m;
  };

  /** A sheet that lies on the desk, its edges lifted by `curl`. */
  const sheet = (art: DocArt, rough: number, fold = false) => {
    const w = art.w / PX;
    const h = art.h / PX;
    const geo = keep(new THREE.PlaneGeometry(w, h, small ? 16 : 28, small ? 20 : 36));
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k) / w;
      const y = pos.getY(k) / h;
      // Edges rise, the long axis more: paper that sat in a bag or a pocket.
      let z = art.curl * (Math.pow(Math.abs(y) * 2, 2.2) + Math.pow(Math.abs(x) * 2, 3) * 0.4);
      if (fold) z = 0.05 * Math.abs(x) * 2 + 0.012 * Math.pow(Math.abs(y) * 2, 2);
      pos.setZ(k, z);
    }
    geo.computeVertexNormals();
    const glossy = art.kind === "glossy";
    const mat = keep(
      glossy
        ? new THREE.MeshPhysicalMaterial({ map: tex(art.canvas), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ map: tex(art.canvas), roughness: rough, side: THREE.DoubleSide }),
    );
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  /** A phone lying face up: an aluminium body and a lit screen under glass. */
  const phone = (art: DocArt) => {
    const w = art.w / PX;
    const h = art.h / PX;
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      keep(new RoundedBoxGeometry(w + 0.06, 0.055, h + 0.08, 5, 0.1)),
      keep(new THREE.MeshPhysicalMaterial({ color: rgb(PHONE_BODY, PHONE_BODY), metalness: 0.7, roughness: 0.32, clearcoat: 0.4 })),
    );
    body.position.y = 0.0275;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body, contact(w + 0.06, h + 0.08, 1.3));
    // The screen, with its rounded corners and the camera cut-out.
    const cv = document.createElement("canvas");
    cv.width = art.canvas.width;
    cv.height = art.canvas.height;
    const c = cv.getContext("2d");
    if (c) {
      const s = cv.width / art.w;
      c.beginPath();
      c.roundRect(0, 0, cv.width, cv.height, 30 * s);
      c.clip();
      c.drawImage(art.canvas, 0, 0);
      c.fillStyle = "#000";
      c.beginPath();
      c.roundRect((art.w / 2 - 38) * s, 10 * s, 76 * s, 22 * s, 11 * s);
      c.fill();
    }
    const map = tex(cv);
    const screen = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(w, h)),
      keep(
        new THREE.MeshPhysicalMaterial({
          map,
          emissive: 0xffffff,
          emissiveMap: map,
          emissiveIntensity: 0.32,
          roughness: 0.08,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
          transparent: true,
          alphaTest: 0.5,
        }),
      ),
    );
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.0565;
    screen.receiveShadow = true;
    g.add(screen);
    return g;
  };

  const r = seeded(7);
  const items = moments.map((m, i) => {
    const arts = drawDocument(m.d, scale, palette);
    const g = new THREE.Group();
    const x = small ? 0 : 1.3;
    g.position.set(x, 0.008, objectZ(i));
    g.rotation.y = YAW[i % YAW.length];
    if (m.d === "cup") {
      // A week of drink stickers, dropped on the desk one on another.
      arts.forEach((a, k) => {
        const piece = sheet(a, 0.8);
        piece.renderOrder = k;
        const ang = (k / arts.length) * Math.PI * 2 + r() * 0.6;
        piece.position.set(Math.cos(ang) * 0.38 * (0.4 + r() * 0.6), k * 0.009, Math.sin(ang) * 0.45 * (0.4 + r() * 0.6));
        piece.rotation.z = (r() - 0.5) * 1.1;
        g.add(piece);
      });
      g.add(contact(1.1, 1.2, 0.6));
    } else if (m.d === "transfer") {
      // The passbook lies open: a cloth cover under the printed page.
      const art = arts[0];
      const cover = new THREE.Mesh(
        keep(new RoundedBoxGeometry(art.w / PX + 0.06, 0.03, art.h / PX + 0.06, 2, 0.012)),
        keep(new THREE.MeshStandardMaterial({ color: rgb(PASSBOOK_COVER, PASSBOOK_COVER), roughness: 0.85 })),
      );
      cover.position.y = 0.015;
      cover.castShadow = cover.receiveShadow = true;
      const pageMesh = sheet(art, 0.75, true);
      pageMesh.position.y = 0.032;
      g.add(cover, pageMesh, contact(art.w / PX + 0.06, art.h / PX + 0.06, 1.1));
    } else if (arts[0].kind === "phone") {
      g.add(phone(arts[0]));
    } else {
      g.add(sheet(arts[0], arts[0].kind === "glossy" ? 0.35 : 0.82), contact(arts[0].w / PX, arts[0].h / PX, 0.7));
    }
    scene.add(g);
    return g;
  });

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

  // The camera stands D in front of an object and looks down on it.
  const D = small ? 2.6 : 2.9;
  const HEIGHT = small ? 3.0 : 2.3;
  // At the top of the page the passbook already lies in view, past the words.
  const INTRO = small ? 0.3 : 0.25;
  // On a phone the words take the top half, so the object sits lower.
  const AHEAD = small ? 1.1 : 0;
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
    const cz = reduce ? cameraZ(0.06, n, D, INTRO) : cameraZ(sp, n, D, INTRO);
    const lookX = small ? 0 : 0.85;
    camera.position.set(lookX - 0.15 + smx * 0.25, HEIGHT - smy * 0.12, cz);
    camera.lookAt(lookX + smx * 0.1, 0, cz - D - AHEAD);
    // The lamp hangs up and to the left of where the camera looks.
    lamp.position.set(lookX - 2.2, 4.6, cz - D + 0.6);
    lamp.target.position.set(lookX + 0.35, 0, cz - D);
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
