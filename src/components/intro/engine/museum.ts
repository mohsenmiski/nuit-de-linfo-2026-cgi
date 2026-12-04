import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { IntroState } from "./state";
import { makeFacadeTexture, makeGlowTexture, makeInscriptionTexture, makeSlateTexture } from "./textures";

// Photo textures and the HDR sky: Poly Haven (CC0).

export const HAZE_COLOR = "#e8cfa6";
const BASE = 0.35; // the stone plinth of the pyramid

// The glass pyramid (real proportions: 35.4 m base, 21.6 m high)
const PYR_Z = -14;
const PYR_HALF = 17.7;
const PYR_H = 21.6;

const DOOR_HALF = 2.4;
const DOOR_H = 4.6;
const DOOR_Z = PYR_Z + PYR_HALF + 1.6;

const WING_X = 70; // inner facade of the side wings
const BACK_Z = -92; // inner facade of the back wing
const FRONT_Z = 66; // where the side wings end
const WALL_H = 18;
const WING_D = 16;
const BAY = 6;

const TEX = "/textures/museum/";
const SKY_HDR = "/textures/sky/qwantani_sunset_puresky_2k.hdr";

// helpers

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function worldUV<T extends THREE.BufferGeometry>(geo: T, unitsPerTile: number): T {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  const s = 1 / unitsPerTile;
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let u: number;
    let v: number;
    if (ax >= ay && ax >= az) [u, v] = [z, y];
    else if (ay >= ax && ay >= az) [u, v] = [x, z];
    else [u, v] = [x, y];
    uv[i * 2] = u * s;
    uv[i * 2 + 1] = v * s;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function archPath(cx: number, base: number, r: number, spring: number) {
  const p = new THREE.Path();
  p.moveTo(cx - r, base);
  p.lineTo(cx + r, base);
  p.lineTo(cx + r, spring);
  p.absarc(cx, spring, r, 0, Math.PI, false);
  p.lineTo(cx - r, base);
  return p;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main(){
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uSunDir;
  varying vec3 vDir;
  void main(){
    float h = vDir.y;
    vec3 c = mix(uHorizon, uTop, smoothstep(0.0, 0.5, h));
    c = mix(c, uBottom, smoothstep(0.0, -0.15, h));
    float s = max(dot(normalize(vDir), uSunDir), 0.0);
    c += vec3(1.0, 0.62, 0.32) * pow(s, 18.0) * 0.55 + vec3(1.0, 0.92, 0.75) * pow(s, 900.0) * 3.0;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

type Pbr = { diff: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture };

// scene

export function buildMuseum(renderer: THREE.WebGLRenderer, lowPower: boolean) {
  const scene = new THREE.Scene();
  const haze = new THREE.Color(HAZE_COLOR);
  scene.fog = new THREE.Fog(haze, 0, 45);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 3000);
  const rand = mulberry32(2046);
  const ownedTextures: THREE.Texture[] = [];
  const own = <T extends THREE.Texture>(t: T) => (ownedTextures.push(t), t);

  // Everything architectural lives in `world`, rotated so the facade faces the HDR sun.
  const world = new THREE.Group();
  scene.add(world);

  const fallbackSky = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color("#4d6290") },
        uHorizon: { value: new THREE.Color("#f2c48c") },
        uBottom: { value: new THREE.Color("#d6bb90") },
        uSunDir: { value: new THREE.Vector3(-0.8, 0.1, -0.6).normalize() },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
    }),
  );
  scene.add(fallbackSky);

  const hemi = new THREE.HemisphereLight("#ffe6c4", "#8c6c48", 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffd49c", 2.2);
  sun.position.set(-60, 55, 80);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -130;
  sc.right = 130;
  sc.top = 130;
  sc.bottom = -130;
  sc.near = 1;
  sc.far = 520;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  // materials
  const stucco = new THREE.MeshStandardMaterial({ color: "#e2d2b2", roughness: 0.9 }); // limestone walls
  const trim = new THREE.MeshStandardMaterial({ color: "#e8dabd", roughness: 0.85 }); // cornices
  const hall = new THREE.MeshStandardMaterial({ color: "#d8c6a4", roughness: 0.92 }); // pavilions
  const paving = new THREE.MeshStandardMaterial({ color: "#e2d3b8", roughness: 0.9 });
  const sand = new THREE.MeshStandardMaterial({ color: "#dcc9a5", roughness: 1 }); // garden gravel
  const iron = new THREE.MeshStandardMaterial({ color: "#1b1b1b", roughness: 0.4, metalness: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: "#3a4047", roughness: 0.32, metalness: 0.85 });
  const zinc = new THREE.MeshStandardMaterial({ color: "#69737e", roughness: 0.45, metalness: 0.55 });
  const bronze = new THREE.MeshStandardMaterial({ color: "#c29a5b", roughness: 0.3, metalness: 0.85 });
  const gilded = new THREE.MeshStandardMaterial({ color: "#d8b25e", roughness: 0.25, metalness: 1 });
  const arcStone = new THREE.MeshStandardMaterial({ color: "#dccab2", roughness: 0.8 });
  const pinkMarble = new THREE.MeshStandardMaterial({ color: "#c89b8f", roughness: 0.3 });
  const water = new THREE.MeshPhysicalMaterial({ color: "#0a1b22", roughness: 0.06, metalness: 0, envMapIntensity: 0.55, clearcoat: 1, clearcoatRoughness: 0.04 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#c9d8e0",
    roughness: 0.04,
    metalness: 0.15,
    transparent: true,
    opacity: 0.3,
    envMapIntensity: 2.4,
    side: THREE.DoubleSide,
    depthWrite: false,
    emissive: "#ffd9a0",
    emissiveIntensity: 0,
  });
  const lanternGlass = new THREE.MeshStandardMaterial({
    color: "#3a2410",
    emissive: "#ffb45e",
    emissiveIntensity: 9,
    roughness: 0.5,
  });
  const foliage = new THREE.MeshStandardMaterial({ color: "#47562c", roughness: 1 });
  const bark = new THREE.MeshStandardMaterial({ color: "#4a3b2c", roughness: 1 });
  const facadeTex = own(makeFacadeTexture());
  const facade = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.85 });
  const slate = new THREE.MeshStandardMaterial({ map: own(makeSlateTexture()), roughness: 0.5, metalness: 0.25 });
  const inscription = own(makeInscriptionTexture());
  const glowTex = own(makeGlowTexture());

  // mesh helpers
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    { cast = true, receive = true, parent = world as THREE.Object3D } = {},
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, tile: number) => worldUV(new THREE.BoxGeometry(w, h, d), tile);
  const extrude = (shape: THREE.Shape, depth: number, tile: number, segments = 24) =>
    worldUV(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: segments }), tile);
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, matrices: THREE.Matrix4[], cast = true) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, matrices.length));
    matrices.forEach((mx, i) => m.setMatrixAt(i, mx));
    m.count = matrices.length;
    m.castShadow = cast;
    m.receiveShadow = true;
    world.add(m);
    return m;
  };
  const M = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
      new THREE.Vector3(sx, sy, sz),
    );
  const beam = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, parent: THREE.Object3D = world) => {
    const dir = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r, r, dir.length(), 6);
    const m = new THREE.Mesh(g, mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const facadePlane = (len: number, h: number) => {
    const g = new THREE.PlaneGeometry(len, h);
    const uv = g.attributes.uv.array as Float32Array;
    for (let i = 0; i < uv.length; i += 2) uv[i] *= len / BAY;
    return g;
  };

  // ground: the courtyard, the axis and the garden
  const ground = add(worldUV(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), 14), sand, 0, 0, 0, { cast: false });
  ground.receiveShadow = true;
  add(worldUV(new THREE.PlaneGeometry(WING_X * 2, FRONT_Z - BACK_Z).rotateX(-Math.PI / 2), 3), paving, 0, 0.03, (FRONT_Z + BACK_Z) / 2, {
    cast: false,
  });
  add(worldUV(new THREE.PlaneGeometry(16, 190).rotateX(-Math.PI / 2), 3), paving, 0, 0.03, FRONT_Z + 95, { cast: false });

  // the glass pyramid
  add(box(PYR_HALF * 2 + 3, BASE, PYR_HALF * 2 + 3, 3), paving, 0, BASE / 2, PYR_Z);
  const pyr = new THREE.Group();
  pyr.position.set(0, BASE, PYR_Z);
  world.add(pyr);
  const pyrGeo = new THREE.ConeGeometry(PYR_HALF * Math.SQRT2, PYR_H, 4, 1, true).rotateY(Math.PI / 4);
  const pyrGlass = add(pyrGeo, glass, 0, PYR_H / 2, 0, { cast: false, receive: false, parent: pyr });
  pyrGlass.renderOrder = 2;
  {
    const N = lowPower ? 12 : 18;
    const P = new THREE.Vector3(0, PYR_H, 0);
    const corners = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([x, z]) => new THREE.Vector3(x * PYR_HALF, 0, z * PYR_HALF));
    const pts: number[] = [];
    for (let f = 0; f < 4; f++) {
      const A = corners[f];
      const B = corners[(f + 1) % 4];
      for (let k = 1; k < N; k++) {
        const q = A.clone().lerp(B, k / N);
        const e1 = q.clone().addScaledVector(P.clone().sub(A), 1 - k / N);
        const e2 = q.clone().addScaledVector(P.clone().sub(B), k / N);
        pts.push(q.x, q.y, q.z, e1.x, e1.y, e1.z, q.x, q.y, q.z, e2.x, e2.y, e2.z);
      }
      beam(A, P, 0.09, steel, pyr);
      beam(A, B, 0.12, steel, pyr);
    }
    const grid = new THREE.BufferGeometry();
    grid.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    grid.scale(1.003, 1, 1.003);
    pyr.add(new THREE.LineSegments(grid, new THREE.LineBasicMaterial({ color: "#2b3035", transparent: true, opacity: 0.85 })));
  }

  const innerLightMat = new THREE.MeshBasicMaterial({ color: "#2a2018", toneMapped: false, fog: false });
  add(new THREE.CircleGeometry(5.5, 48).rotateX(-Math.PI / 2), innerLightMat, 0, BASE + 0.02, PYR_Z, { cast: false, receive: false });
  add(new THREE.RingGeometry(5.5, 6.1, 48).rotateX(-Math.PI / 2), steel, 0, BASE + 0.03, PYR_Z, { cast: false });
  const innerGlow = new THREE.PointLight("#ffe2b0", 0, 70, 1.2);
  innerGlow.position.set(0, BASE + 4, PYR_Z);
  world.add(innerGlow);

  for (const sx of [-1, 1]) {
    add(box(0.22, DOOR_H + 0.4, 0.22, 1), steel, sx * (DOOR_HALF + 0.12), BASE + (DOOR_H + 0.4) / 2, DOOR_Z);
    add(box(0.22, DOOR_H + 0.4, 0.22, 1), steel, sx * (DOOR_HALF + 0.12), BASE + (DOOR_H + 0.4) / 2, DOOR_Z - 3.2);
    const side = add(new THREE.PlaneGeometry(3.2, DOOR_H + 0.4), glass, sx * (DOOR_HALF + 0.12), BASE + (DOOR_H + 0.4) / 2, DOOR_Z - 1.6, {
      cast: false,
    });
    side.rotation.y = Math.PI / 2;
  }
  add(box(DOOR_HALF * 2 + 0.5, 0.3, 3.5, 1), steel, 0, BASE + DOOR_H + 0.45, DOOR_Z - 1.6);
  add(new THREE.PlaneGeometry(DOOR_HALF * 2 + 0.2, DOOR_H + 0.5), innerLightMat, 0, BASE + (DOOR_H + 0.5) / 2, DOOR_Z - 3.1, {
    cast: false,
    receive: false,
  });
  const doorLamp = new THREE.PointLight("#fff2da", 0, 32, 1.4);
  doorLamp.position.set(0, BASE + 3, DOOR_Z + 2.2);
  world.add(doorLamp);

  const leaves: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * DOOR_HALF, BASE, DOOR_Z);
    const cx = (-side * DOOR_HALF) / 2;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF, DOOR_H, 0.04), glass);
    pane.position.set(cx, DOOR_H / 2, 0);
    hinge.add(pane);
    for (const [w, h, x, y] of [
      [DOOR_HALF, 0.12, cx, DOOR_H - 0.06],
      [DOOR_HALF, 0.16, cx, 0.08],
      [0.1, DOOR_H, -side * 0.05, DOOR_H / 2],
      [0.1, DOOR_H, -side * (DOOR_HALF - 0.05), DOOR_H / 2],
      [0.05, 1.2, -side * (DOOR_HALF - 0.35), DOOR_H * 0.45],
    ] as const) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), steel);
      f.position.set(x, y, 0);
      f.castShadow = true;
      hinge.add(f);
    }
    world.add(hinge);
    leaves.push(hinge);
  }

  const doorGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xfff6e6,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
      opacity: 0,
    }),
  );
  doorGlow.position.set(0, BASE + 2.4, DOOR_Z - 0.8);
  world.add(doorGlow);

  for (const [x, z] of [
    [PYR_HALF + 17, PYR_Z],
    [-(PYR_HALF + 17), PYR_Z],
    [0, PYR_Z - PYR_HALF - 17],
  ]) {
    const g = new THREE.ConeGeometry(2.6 * Math.SQRT2, 3.2, 4, 1, true).rotateY(Math.PI / 4);
    const m = add(g, glass, x, BASE + 1.6, z, { cast: false, receive: false });
    m.renderOrder = 2;
    add(box(6.2, BASE, 6.2, 3), paving, x, BASE / 2, z);
    const P = new THREE.Vector3(x, BASE + 3.2, z);
    for (const [cx, cz] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ])
      beam(new THREE.Vector3(x + cx * 2.6, BASE, z + cz * 2.6), P, 0.05, steel);
  }

  // triangular basins around the pyramid
  {
    const I = PYR_HALF + 3;
    const O = PYR_HALF + 24;
    const w = 6;
    const pieces: [number, number][][] = [
      [
        [w, I],
        [I, I],
        [O, O],
        [w, O],
      ],
      [
        [-w, I],
        [-w, O],
        [-O, O],
        [-I, I],
      ],
    ];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (const piece of pieces) {
        const pts = piece.map(([x, z]) => new THREE.Vector2(x * ca - z * sa, x * sa + z * ca));
        const toShape = (scale: number) => {
          const c = pts.reduce((acc, p) => acc.add(p), new THREE.Vector2()).multiplyScalar(1 / pts.length);
          // shape (x, y) → world (x, -y) after rotateX(-π/2)
          return new THREE.Shape(pts.map((p) => p.clone().sub(c).multiplyScalar(scale).add(c)).map((p) => new THREE.Vector2(p.x, -p.y)));
        };
        const rim = worldUV(new THREE.ExtrudeGeometry(toShape(1), { depth: 0.55, bevelEnabled: false }).rotateX(-Math.PI / 2), 3);
        add(rim, paving, 0, 0, PYR_Z, { cast: false });
        add(new THREE.ShapeGeometry(toShape(0.92)).rotateX(-Math.PI / 2), water, 0, 0.58, PYR_Z, { cast: false });
      }
    }
  }

  // the palace: three limestone wings with slate mansard roofs
  const dormers: THREE.Matrix4[] = [];
  const chimneys: THREE.Matrix4[] = [];
  const wing = (axis: "x" | "z", line: number, outward: number, from: number, to: number) => {
    const len = to - from;
    const mid = (from + to) / 2;
    const center = line + (outward * WING_D) / 2;
    const g = new THREE.Group();
    world.add(g);
    if (axis === "x") g.position.set(mid, 0, center);
    else {
      g.position.set(center, 0, mid);
      g.rotation.y = Math.PI / 2;
    }
    // in the group, the wing runs along x and the courtyard is on the side of -outward·z
    const inward = -outward;
    add(box(len, WALL_H, WING_D, 4), stucco, 0, WALL_H / 2, 0, { parent: g });
    const f = add(facadePlane(len, WALL_H), facade, 0, WALL_H / 2, (inward * WING_D) / 2 + inward * 0.03, { cast: false, parent: g });
    if (inward < 0) f.rotation.y = Math.PI;
    add(box(len, 0.7, WING_D + 1, 4), trim, 0, WALL_H + 0.1, 0, { parent: g });
    const roof = new THREE.Shape([
      new THREE.Vector2(-WING_D / 2, 0),
      new THREE.Vector2(WING_D / 2, 0),
      new THREE.Vector2(WING_D / 2 - 3.4, 5.6),
      new THREE.Vector2(-WING_D / 2 + 3.4, 5.6),
    ]);
    const rg = extrude(roof, len, 3, 1);
    rg.rotateY(Math.PI / 2).translate(-len / 2, WALL_H + 0.45, 0);
    add(rg, slate, 0, 0, 0, { parent: g });
    g.updateMatrixWorld(true);
    const wm = g.matrixWorld;
    for (let u = -len / 2 + BAY / 2; u < len / 2; u += BAY) {
      const p = new THREE.Vector3(u, WALL_H + 2.1, inward * (WING_D / 2 - 1.9)).applyMatrix4(wm);
      dormers.push(M(p.x, p.y, p.z, 1, 1, 1, axis === "x" ? 0 : Math.PI / 2));
      if (Math.round(u / BAY) % 3 === 0) {
        const c = new THREE.Vector3(u, WALL_H + 6.6, 0).applyMatrix4(wm);
        chimneys.push(M(c.x, c.y, c.z));
      }
    }
  };
  const SIDE_FROM = BACK_Z - WING_D;
  wing("x", BACK_Z, -1, -(WING_X + WING_D), WING_X + WING_D);
  for (const sx of [-1, 1]) wing("z", sx * WING_X, sx, SIDE_FROM, FRONT_Z);
  instanced(box(1.5, 2.2, 1.4, 2), stucco, dormers);
  instanced(new THREE.ConeGeometry(1.15, 1, 4, 1).rotateY(Math.PI / 4), slate, dormers.map((m) => m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.55, 0))));
  instanced(box(1.2, 2.2, 0.7, 2), stucco, chimneys);

  const pavilion = (x: number, z: number, w: number, d: number, h: number, roofH: number, front: number | null) => {
    add(box(w, h, d, 4), hall, x, h / 2, z);
    if (front !== null) {
      const f = add(facadePlane(w, WALL_H), facade, x, WALL_H / 2, z + front * (d / 2 + 0.04), { cast: false });
      if (front < 0) f.rotation.y = Math.PI;
      if (front === 0) f.visible = false;
    }
    add(box(w + 1, 0.8, d + 1, 4), trim, x, h + 0.2, z);
    const roof = new THREE.CylinderGeometry(0.42, 1, 1, 4, 1).rotateY(Math.PI / 4);
    const r = add(roof, slate, x, h + 0.6 + roofH / 2, z);
    r.scale.set((w / 2) * Math.SQRT2, roofH, (d / 2) * Math.SQRT2);
    add(box(w * 0.3, 1.6, d * 0.3, 2), zinc, x, h + 0.6 + roofH + 0.8, z);
    add(new THREE.ConeGeometry(0.6, 2.4, 8), gilded, x, h + 0.6 + roofH + 2.8, z);
  };
  const HZ = BACK_Z - WING_D / 2 + 3;
  pavilion(0, HZ, 26, WING_D + 8, 27, 11, 1);
  {
    const front = HZ + (WING_D + 8) / 2;
    const ped = new THREE.Shape([new THREE.Vector2(-11, 0), new THREE.Vector2(11, 0), new THREE.Vector2(0, 4.2)]);
    add(extrude(ped, 1.2, 3, 1), trim, 0, 21.4, front - 0.6);
    add(new THREE.CircleGeometry(1.5, 40), new THREE.MeshStandardMaterial({ color: "#f2ead8", roughness: 0.5 }), 0, 23.2, front + 0.62, { cast: false });
    add(new THREE.RingGeometry(1.5, 1.8, 40), gilded, 0, 23.2, front + 0.63, { cast: false });
    add(new THREE.PlaneGeometry(18, 2.25), new THREE.MeshStandardMaterial({ map: inscription, transparent: true, roughness: 0.6 }), 0, 19.6, front + 0.06, {
      cast: false,
    });
    for (const sx of [-1, 1]) for (const x of [6.5, 8.5]) add(new THREE.CylinderGeometry(0.4, 0.45, 18, 16), trim, sx * x, 9, front + 0.6);
  }
  for (const sx of [-1, 1]) {
    pavilion(sx * (WING_X + WING_D / 2), BACK_Z - WING_D / 2, 22, 22, 22, 8, null);
    pavilion(sx * (WING_X + WING_D / 2), FRONT_Z, 22, 18, 22, 8, 1);
    pavilion(sx * (WING_X + WING_D / 2) - sx * 2, (BACK_Z + FRONT_Z) / 2 - 8, 22, 22, 23, 9, null);
  }

  // Arc du Carrousel on the axis of the garden
  {
    const AZ = FRONT_Z + 58;
    const s = new THREE.Shape([new THREE.Vector2(-9.75, 0), new THREE.Vector2(9.75, 0), new THREE.Vector2(9.75, 10), new THREE.Vector2(-9.75, 10)]);
    s.holes.push(archPath(0, 0, 2.3, 6.4), archPath(-6.1, 0, 1.5, 4.6), archPath(6.1, 0, 1.5, 4.6));
    add(extrude(s, 6.7, 3, 24), arcStone, 0, 0, AZ - 3.35);
    add(box(20.4, 1.2, 7.4, 3), trim, 0, 10.6, AZ);
    add(box(19.5, 3.6, 6.7, 3), arcStone, 0, 13, AZ);
    add(box(20.2, 0.5, 7.2, 3), trim, 0, 15, AZ);
    for (const zz of [-1, 1])
      for (const x of [-8.4, -3.7, 3.7, 8.4]) {
        add(new THREE.CylinderGeometry(0.38, 0.42, 9.4, 16), pinkMarble, x, 5.2, AZ + zz * 3.75);
        add(box(1, 0.5, 1, 2), bronze, x, 10.1, AZ + zz * 3.75);
      }
    add(box(2.4, 1.6, 1.6, 2), bronze, 0, 16.1, AZ);
    for (const x of [-2.1, -0.7, 0.7, 2.1]) add(box(0.5, 1.6, 2.4, 2), bronze, x, 16, AZ + 1.4);
  }

  // lamps
  const posts: THREE.Matrix4[] = [];
  const lamps: THREE.Matrix4[] = [];
  const caps: THREE.Matrix4[] = [];
  const lanternAt = (x: number, z: number, h: number, y0 = 0) => {
    posts.push(M(x, y0 + h / 2, z, 1, h / 3.2, 1));
    lamps.push(M(x, y0 + h + 0.3, z));
    caps.push(M(x, y0 + h + 0.75, z));
  };
  for (const sx of [-1, 1]) {
    for (let z = DOOR_Z + 8; z <= 200; z += 12) lanternAt(sx * 8.5, z, 3.6);
    lanternAt(sx * 5.4, DOOR_Z + 2.5, 3.4, BASE);
  }
  instanced(new THREE.CylinderGeometry(0.07, 0.1, 3.2, 8), iron, posts);
  instanced(new THREE.BoxGeometry(0.42, 0.6, 0.42), lanternGlass, lamps, false);
  instanced(new THREE.ConeGeometry(0.38, 0.35, 4).rotateY(Math.PI / 4), iron, caps);

  // the garden beyond the courtyard: rows of clipped trees
  {
    const trunks: THREE.Matrix4[] = [];
    const crowns: THREE.Matrix4[] = [];
    const step = lowPower ? 12 : 8;
    for (let z = FRONT_Z + 24; z < 300; z += step)
      for (let x = 16; x < 75; x += step) {
        if (rand() < 0.15) continue;
        for (const sx of [-1, 1]) {
          const h = 3.5 + rand() * 1.5;
          const xx = sx * x + (rand() - 0.5) * 1.5;
          trunks.push(M(xx, h / 2, z, 1, h, 1));
          const s = 2.6 + rand() * 0.8;
          crowns.push(M(xx, h + s * 0.7, z, s, s * 0.9, s, rand() * 6));
        }
      }
    instanced(new THREE.CylinderGeometry(0.18, 0.26, 1, 6), bark, trunks);
    const g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = 1 + 0.16 * Math.sin(v.x * 7.1 + v.y * 3.3) * Math.cos(v.z * 6.4 - v.y * 2.1);
      p.setXYZ(i, v.x * n, v.y * n, v.z * n);
    }
    g.computeVertexNormals();
    instanced(g, foliage, crowns);
  }

  // Paris beyond the palace: limestone blocks under zinc roofs
  {
    const blocks: THREE.Matrix4[] = [];
    const roofs: THREE.Matrix4[] = [];
    for (let i = 0; i < (lowPower ? 160 : 360); i++) {
      const ang = Math.PI * (0.02 + rand() * 0.96);
      const dist = 150 + Math.pow(rand(), 0.7) * 380;
      const x = Math.cos(ang) * dist * 1.3;
      const z = -Math.sin(ang) * dist - 30;
      if (Math.abs(x) < WING_X + 40 && z > BACK_Z - 50) continue;
      const w = 12 + rand() * 18;
      const h = 16 + rand() * 6;
      const d = 12 + rand() * 18;
      const ry = rand() * 0.5;
      blocks.push(M(x, h / 2, z, w, h, d, ry));
      roofs.push(M(x, h + 1.6, z, w * 0.86, 3.2, d * 0.86, ry));
    }
    instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: "#ddd0b8", roughness: 0.95 }), blocks, false);
    instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: "#5d6670", roughness: 0.6, metalness: 0.3 }), roofs, false);
  }

  // camera path (in `world` space)
  const flight = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 80, 260),
    new THREE.Vector3(-6, 42, 175),
    new THREE.Vector3(3, 15, 90),
    new THREE.Vector3(0, 6, 44),
    new THREE.Vector3(0, BASE + 2.8, DOOR_Z + 14),
  ]);
  const lookFrom = new THREE.Vector3(0, 12, -40);
  const lookTo = new THREE.Vector3(0, BASE + 2.8, DOOR_Z - 2);
  const pushEnd = new THREE.Vector3(0, BASE + 2.4, DOOR_Z + 1.2);
  const pushLook = new THREE.Vector3(0, BASE + 2.4, DOOR_Z - 4);
  const flightEnd = flight.getPointAt(1);
  const look = new THREE.Vector3();
  const lightColor = new THREE.Color();

  const localSunDir = new THREE.Vector3(-0.86, 0.3, 0.5).normalize(); // raking light from the front-left
  const placeSun = () => {
    world.updateMatrixWorld(true);
    const dir = localSunDir.clone().transformDirection(world.matrixWorld);
    sun.position.copy(dir).multiplyScalar(220);
    sun.target.position.set(0, 0, 0);
  };
  placeSun();

  // post-processing (desktop only)
  let composer: EffectComposer | null = null;
  let gtao: GTAOPass | null = null;
  let bloom: UnrealBloomPass | null = null;
  if (!lowPower) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, 2, 2);
    gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.6, thickness: 1.5, scale: 1.1 });
    composer.addPass(gtao);
    // High threshold: only the lanterns and the light behind the doors glow, never the sunlit walls.
    bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.5, 0.6, 3.0);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  /** Render once off-screen so shaders compile before the museum is shown. */
  function warmUp() {
    if (composer) {
      composer.renderToScreen = false;
      composer.render();
      composer.renderToScreen = true;
    } else {
      renderer.compile(scene, camera);
    }
  }

  // asset loading (background)
  async function loadAssets(canChangeSky: () => boolean) {
    const loader = new THREE.TextureLoader();
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const loadPbr = async (name: string): Promise<Pbr> => {
      const [diff, nor, arm] = await Promise.all(
        ["diff", "nor", "arm"].map((k) => loader.loadAsync(`${TEX}${name}_${k}_1k.jpg`)),
      );
      diff.colorSpace = THREE.SRGBColorSpace;
      for (const t of [diff, nor, arm]) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = aniso;
        own(t);
      }
      return { diff, nor, arm };
    };
    const applyPbr = (mat: THREE.MeshStandardMaterial, t: Pbr, normal = 1) => {
      mat.map = t.diff;
      mat.normalMap = t.nor;
      mat.normalScale.setScalar(normal);
      mat.roughnessMap = t.arm;
      mat.aoMap = t.arm;
      mat.aoMapIntensity = 0.8;
      mat.needsUpdate = true;
    };

    const [stuccoTex, pavingTex, sandTex] = await Promise.all([
      loadPbr("white_stucco"),
      loadPbr("rectangular_paving"),
      loadPbr("coast_sand_01"),
    ]);
    applyPbr(stucco, stuccoTex, 0.9);
    applyPbr(trim, stuccoTex, 1.2);
    applyPbr(hall, stuccoTex, 0.9);
    applyPbr(paving, pavingTex, 1);
    applyPbr(sand, sandTex, 0.8);
    stucco.color.set("#e6d6b6");
    trim.color.set("#eadcbf");
    hall.color.set("#dccaa8");
    paving.color.set("#e6d8c0");
    sand.color.set("#e2d0ad");

    if (!canChangeSky()) return; // the museum is already on screen: keep the current sky
    const hdrLoader = new HDRLoader().setDataType(THREE.FloatType);
    const hdr = own(await hdrLoader.loadAsync(SKY_HDR));
    if (!canChangeSky()) return;
    hdr.mapping = THREE.EquirectangularReflectionMapping;

    // Find the sun (brightest pixel) and the horizon colour in the HDR.
    const { width: w, height: h, data } = hdr.image as { width: number; height: number; data: Float32Array };
    let best = 0;
    let bestIdx = 0;
    const horizon = new THREE.Vector3();
    let horizonN = 0;
    const hRow0 = Math.floor(h * (0.5 - 4 / 180));
    const hRow1 = Math.floor(h * (0.5 - 1 / 180));
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) {
        const i = (row * w + col) * 4;
        const l = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
        if (l > best) {
          best = l;
          bestIdx = row * w + col;
        }
        if (row >= hRow0 && row <= hRow1 && l < 4) {
          horizon.x += data[i];
          horizon.y += data[i + 1];
          horizon.z += data[i + 2];
          horizonN++;
        }
      }
    }
    const row = Math.floor(bestIdx / w);
    const col = bestIdx % w;
    const lon = ((col + 0.5) / w - 0.5) * Math.PI * 2;
    const lat = (1 - (row + 0.5) / h - 0.5) * Math.PI;
    const sunWorld = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    if (sunWorld.y < 0.02) sunWorld.y = 0.02;
    sunWorld.normalize();

    // Rotate the museum so the sun arrives from its front-left, at the HDR's real elevation.
    const worldAngle = Math.atan2(sunWorld.x, sunWorld.z);
    const localAngle = Math.atan2(localSunDir.x, localSunDir.z);
    world.rotation.y = worldAngle - localAngle;
    localSunDir.set(localSunDir.x, 0, localSunDir.z).normalize().multiplyScalar(Math.cos(Math.asin(sunWorld.y)));
    localSunDir.y = Math.max(sunWorld.y, 0.12); // keep a usable light angle
    localSunDir.normalize();
    placeSun();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = own(pmrem.fromEquirectangular(hdr).texture);
    pmrem.dispose();
    scene.environment = env;
    scene.environmentIntensity = 0.55;
    scene.background = hdr;
    scene.backgroundIntensity = 1;
    fallbackSky.visible = false;
    hemi.intensity = 0.15;
    sun.intensity = 2.4;
    sun.color.set("#ffcf98");
    if (horizonN > 0) {
      horizon.divideScalar(horizonN);
      const c = new THREE.Color(horizon.x, horizon.y, horizon.z);
      const max = Math.max(c.r, c.g, c.b, 1e-4);
      (scene.fog as THREE.Fog).color.copy(c.multiplyScalar(0.95 / max));
    }
    warmUp();
  }

  // per-frame
  const tmp = new THREE.Vector3();
  function update(S: IntroState) {
    const fog = scene.fog as THREE.Fog;
    fog.near = S.fogNear;
    fog.far = S.fogFar;

    const angle = S.doors * THREE.MathUtils.degToRad(72);
    leaves[0].rotation.y = angle;
    leaves[1].rotation.y = -angle;

    const v = 0.06 + S.doorLight * 16;
    innerLightMat.color.copy(lightColor.setRGB(v, v * 0.97, v * 0.92));
    doorLamp.intensity = S.doorLight * 140;
    doorGlow.material.opacity = Math.min(1, S.doorLight * 1.1);
    doorGlow.scale.setScalar(2 + S.doorLight * 14 + S.push * 26);
    innerGlow.intensity = 30 + S.doorLight * 900;
    glass.emissiveIntensity = S.doorLight * 0.35;

    if (S.push > 0) {
      tmp.lerpVectors(flightEnd, pushEnd, S.push);
      look.lerpVectors(lookTo, pushLook, S.push);
    } else {
      tmp.copy(flight.getPointAt(Math.min(1, Math.max(0, S.museumT))));
      const k = S.museumT * S.museumT * (3 - 2 * S.museumT);
      look.lerpVectors(lookFrom, lookTo, k);
    }
    world.updateMatrixWorld();
    camera.position.copy(tmp).applyMatrix4(world.matrixWorld);
    camera.lookAt(look.applyMatrix4(world.matrixWorld));
  }

  function render() {
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  function setSize(w: number, h: number) {
    composer?.setSize(w, h);
  }

  function dispose() {
    composer?.dispose();
    gtao?.dispose();
    ownedTextures.forEach((t) => t.dispose());
  }

  return {
    scene,
    camera,
    update,
    render,
    setSize,
    warmUp,
    loadAssets,
    dispose,
    textures: [] as THREE.Texture[],
  };
}
