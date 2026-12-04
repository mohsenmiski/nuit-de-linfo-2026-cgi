"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OUTCOME_INFO, OUTCOMES, POCKETS } from "@/lib/futureCasino";
import { sound } from "@/lib/sound";
import { getState, live, useExperience } from "../store";
import { makeGlowTexture, mulberry32 } from "./shared";

// Anchored where the camera was at the click (local −z = the way the visitor faced), so the journey is continuous.

const OBSIDIAN = new THREE.Color("#080B12");
const GOLD = "#C6A56A";
const IVORY = "#F2EBDD";
const BLUE = "#557DAD";
const ATMO_BLUE = new THREE.Color(0.35, 0.62, 1.0);
const ATMO_DULL = new THREE.Color(0.62, 0.5, 0.36);
const CASINO = new THREE.Vector3(0, -1.2, -150);
const EARTH = new THREE.Vector3(-190, 40, -1300);
const EARTH_R = 60;
const WHEEL_R = 3.2;
const POCKET_IN = 1.75;
const POCKET_OUT = 2.45;
const SEG = (Math.PI * 2) / POCKETS.length;

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const inOut3 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const span = (x: number, a: number, b: number) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
const mod = (a: number, n: number) => ((a % n) + n) % n;

const NOISE = /* glsl */ `
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
`;

function makeEarth(map: THREE.Texture) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uDecay: { value: 0 },
      uFade: { value: 0 },
      uTime: { value: 0 },
      uSun: { value: new THREE.Vector3(0.55, 0.3, 0.78).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vDir;
      void main(){
        vUv = uv;
        vDir = normalize(position);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uDecay; uniform float uFade; uniform float uTime; uniform vec3 uSun;
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vDir;
      ${NOISE}
      void main(){
        vec3 tex = texture2D(uMap, vUv).rgb;
        float lum = dot(tex, vec3(0.299, 0.587, 0.114));
        float ocean = smoothstep(0.0, 0.06, tex.b - max(tex.r, tex.g) * 0.95);
        float n = fbm(vDir * 3.1);
        float spread = smoothstep(0.0, 0.3, uDecay * 1.1 - n * 0.75);
        vec3 land = mix(vec3(lum) * 0.9, vec3(0.45, 0.35, 0.23) * (0.55 + lum), 0.7);
        vec3 sea = mix(vec3(lum) * 0.6, vec3(0.12, 0.14, 0.15), 0.5);
        vec3 dull = mix(tex, vec3(lum), uDecay * 0.25);
        vec3 col = mix(dull, mix(land, sea, ocean), spread * 0.55);
        col *= 1.0 - uDecay * 0.4 * smoothstep(0.5, 0.72, n);
        float cl = fbm(vDir * 4.2 + vec3(uTime * 0.006, 0.0, uTime * 0.004));
        float clouds = smoothstep(0.56, 0.86, cl) * 0.45;
        col = mix(col, mix(vec3(0.95), vec3(0.62, 0.57, 0.5), uDecay), clouds);
        col = mix(col, vec3(0.42, 0.37, 0.31), uDecay * 0.16);
        float diff = max(dot(normalize(vNormalW), uSun), 0.0);
        vec3 lit = col * (0.03 + diff * 1.15);
        gl_FragColor = vec4(lit * uFade, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return mat;
}

function makeAtmosphere() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0.35, 0.62, 1.0) }, uIntensity: { value: 1.3 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal; varying vec3 vView;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uIntensity;
      varying vec3 vNormal; varying vec3 vView;
      void main(){
        float f = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.6);
        gl_FragColor = vec4(uColor * f * uIntensity, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function makeDealer(n: number) {
  const rnd = mulberry32(2046);
  const pos = new Float32Array(n * 3);
  const r = new Float32Array(n);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const k = rnd();
    v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    const shell = 0.82 + rnd() * 0.18;
    if (k < 0.36) v.set(v.x * 0.42, v.y * 0.55, v.z * 0.42).multiplyScalar(shell).add(new THREE.Vector3(0, 1.25, 0));
    else if (k < 0.44) {
      const a = rnd() * Math.PI * 2;
      v.set(Math.cos(a) * 0.17, 0.5 + rnd() * 0.3, Math.sin(a) * 0.17);
    } else {
      v.set(v.x * 1.25, Math.abs(v.y) * 0.75, v.z * 0.5).multiplyScalar(shell);
      v.y -= 0.28;
      if (rnd() < 0.3) v.y -= rnd() * 0.5; // fades out below the shoulders
    }
    pos.set([v.x, v.y, v.z], i * 3);
    r[i] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aRand", new THREE.BufferAttribute(r, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uScale: { value: 800 },
      uGold: { value: new THREE.Color(GOLD) },
      uBlue: { value: new THREE.Color(BLUE) },
    },
    vertexShader: /* glsl */ `
      attribute float aRand; uniform float uTime; uniform float uOpacity; uniform float uScale;
      uniform vec3 uGold; uniform vec3 uBlue;
      varying float vA; varying vec3 vC;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * 1.3 + p.y * 6.0 + aRand * 6.0) * 0.012;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float flick = 0.55 + 0.45 * sin(uTime * (1.5 + aRand * 2.0) + aRand * 40.0);
        float band = 1.0 - smoothstep(0.0, 0.05, abs(fract(p.y * 0.7 - uTime * 0.22) - 0.5));
        vA = uOpacity * (0.45 + 0.75 * flick) * (0.8 + band);
        vC = mix(uGold, uBlue, smoothstep(0.45, 1.0, aRand) * 0.8);
        gl_PointSize = (0.03 + aRand * 0.035) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying vec3 vC;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vC, a * vA);
      }`,
  });
  return { geo, mat };
}

function makeStream(n: number) {
  const rnd = mulberry32(7);
  const off = new Float32Array(n * 3);
  const delay = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    off.set([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1], i * 3);
    delay[i] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute("aOff", new THREE.BufferAttribute(off, 3));
  geo.setAttribute("aDelay", new THREE.BufferAttribute(delay, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uP: { value: 0 },
      uFrom: { value: new THREE.Vector3() },
      uTo: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color(GOLD) },
      uScale: { value: 800 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOff; attribute float aDelay;
      uniform float uP; uniform vec3 uFrom; uniform vec3 uTo; uniform float uScale;
      varying float vA;
      void main(){
        float t = clamp(uP * 1.7 - aDelay * 0.7, 0.0, 1.0);
        float e = t * t * (3.0 - 2.0 * t);
        vec3 a = uFrom + aOff * 0.18;
        vec3 b = mix(uFrom, uTo, 0.5) + vec3(0.0, 2.6, 0.0) + aOff * 1.3;
        vec3 c = uTo + aOff * 0.3;
        vec3 p = mix(mix(a, b, e), mix(b, c, e), e);
        vA = sin(t * 3.14159) * step(0.0001, uP);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 0.07 * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA);
      }`,
  });
  return { geo, mat };
}

function makeDust(n: number) {
  const rnd = mulberry32(11);
  const pos = new Float32Array(n * 3);
  const r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 3 + Math.sqrt(rnd()) * 22;
    pos.set([Math.cos(a) * d, rnd() * 14, Math.sin(a) * d], i * 3);
    r[i] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aRand", new THREE.BufferAttribute(r, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uScale: { value: 800 }, uColor: { value: new THREE.Color(GOLD) } },
    vertexShader: /* glsl */ `
      attribute float aRand; uniform float uTime; uniform float uScale; uniform float uOpacity;
      varying float vA;
      void main(){
        vec3 p = position;
        p.y = mod(p.y + uTime * (0.12 + aRand * 0.2), 14.0);
        p.x += sin(uTime * 0.2 + aRand * 20.0) * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = uOpacity * (0.25 + 0.75 * aRand) * smoothstep(0.0, 2.0, p.y) * smoothstep(14.0, 10.0, p.y);
        gl_PointSize = (0.03 + aRand * 0.05) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA);
      }`,
  });
  return { geo, mat };
}

function makeStars(n: number) {
  const rnd = mulberry32(99);
  const pos = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize().multiplyScalar(1800);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: "#dfe6f2", size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  return { geo, mat };
}

function Wheel({ rotor, pocketMats }: { rotor: React.RefObject<THREE.Group | null>; pocketMats: THREE.MeshStandardMaterial[] }) {
  return (
    <group position={[0, 0.02, 0]}>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[WHEEL_R, WHEEL_R + 0.12, 0.3, 96, 1, true]} />
        <meshStandardMaterial color="#0d1018" metalness={0.7} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[WHEEL_R, 0.06, 12, 128]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.28} emissive={GOLD} emissiveIntensity={0.12} />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[POCKET_OUT + 0.05, WHEEL_R, 96]} />
        <meshStandardMaterial color="#151922" metalness={0.5} roughness={0.25} />
      </mesh>
      <group ref={rotor}>
        {POCKETS.map((o, i) => (
          <mesh key={i} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} material={pocketMats[i]}>
            <ringGeometry args={[POCKET_IN, POCKET_OUT, 6, 1, i * SEG + SEG * 0.04, SEG * 0.92]} />
          </mesh>
        ))}
        {POCKETS.map((_, i) => {
          const a = i * SEG;
          const m = (POCKET_IN + POCKET_OUT) / 2;
          return (
            <mesh key={`s${i}`} position={[Math.cos(a) * m, 0.14, -Math.sin(a) * m]} rotation={[0, a, 0]}>
              <boxGeometry args={[POCKET_OUT - POCKET_IN, 0.12, 0.03]} />
              <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} />
            </mesh>
          );
        })}
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.35, POCKET_IN, 0.36, 64]} />
          <meshStandardMaterial color="#0b0e15" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.07, 0.16, 0.5, 24]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} />
        </mesh>
        {[0, 1, 2, 3].map((k) => (
          <group key={k} position={[0, 0.6, 0]} rotation={[0, (k * Math.PI) / 2, 0]}>
            <mesh position={[0.32, 0, 0]}>
              <boxGeometry args={[0.6, 0.04, 0.04]} />
              <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} />
            </mesh>
            <mesh position={[0.64, 0, 0]}>
              <sphereGeometry args={[0.055, 12, 12]} />
              <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function BettingSpots() {
  const allocation = useExperience((s) => s.casino.allocation);
  const span_ = (Math.PI * 0.82) / 4;
  const start = -Math.PI / 2 - Math.PI * 0.41;
  return (
    <group>
      {OUTCOMES.map((o, k) => {
        const a0 = start + k * span_;
        const mid = a0 + span_ / 2;
        const r = 4.75;
        const cx = Math.cos(mid) * r;
        const cz = -Math.sin(mid) * r;
        return (
          <group key={o}>
            <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[4.05, 5.45, 24, 1, a0 + 0.03, span_ - 0.06]} />
              <meshStandardMaterial color={OUTCOME_INFO[o].color} emissive={OUTCOME_INFO[o].color} emissiveIntensity={0.25} metalness={0.2} roughness={0.6} transparent opacity={0.75} />
            </mesh>
            {Array.from({ length: allocation[o] }, (_, j) => (
              <group key={j} position={[cx, 0.05 + j * 0.085, cz]} rotation={[0, j * 0.7, 0]}>
                <mesh>
                  <cylinderGeometry args={[0.3, 0.3, 0.07, 32]} />
                  <meshStandardMaterial color="#080B12" metalness={0.6} roughness={0.3} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.3, 0.022, 8, 40]} />
                  <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} emissive={GOLD} emissiveIntensity={0.2} />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
}

export default function OutroWorld() {
  const { camera, scene, gl, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const low = live.lowPower;

  const root = useRef<THREE.Group>(null);
  const rotor = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const beacon = useRef<THREE.Sprite>(null);
  const halo = useRef<THREE.Mesh>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const winLight = useRef<THREE.PointLight>(null);
  const rim = useRef<THREE.PointLight>(null);
  const earthGroup = useRef<THREE.Group>(null);
  const casinoGroup = useRef<THREE.Group>(null);
  const starPoints = useRef<THREE.Points>(null);

  const glowTex = useMemo(() => makeGlowTexture(0.12), []);
  const dealer = useMemo(() => makeDealer(low ? 1600 : 3200), [low]);
  const stream = useMemo(() => makeStream(low ? 220 : 420), [low]);
  const dust = useMemo(() => makeDust(low ? 300 : 700), [low]);
  const stars = useMemo(() => makeStars(low ? 1200 : 2600), [low]);
  const earthTex = useMemo(() => {
    const t = new THREE.TextureLoader().load("/textures/earth/earth_blue_marble_2048.jpg");
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  const earthMat = useMemo(() => makeEarth(earthTex), [earthTex]);
  const atmoMat = useMemo(() => makeAtmosphere(), []);
  const pocketMats = useMemo(
    () =>
      POCKETS.map(
        (o) =>
          new THREE.MeshStandardMaterial({
            color: OUTCOME_INFO[o].color,
            emissive: OUTCOME_INFO[o].color,
            emissiveIntensity: 0.35,
            metalness: 0.3,
            roughness: 0.45,
          }),
      ),
    [],
  );

  const s = useMemo(
    () => ({
      start: null as null | { fog: THREE.Color; fov: number },
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      tPos: new THREE.Vector3(),
      tLook: new THREE.Vector3(),
      tmp: new THREE.Vector3(),
      tmp2: new THREE.Vector3(),
      fov: 55,
      leaveFrom: null as null | { pos: THREE.Vector3; quat: THREE.Quaternion; fov: number },
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      q2: new THREE.Quaternion(),
      fogColor: new THREE.Color(),
      lastTickSeg: 0,
      lastTick: 0,
      wasSpinning: false,
      winnerPos: new THREE.Vector3(),
      sunLocal: new THREE.Vector3(0.75, 0.25, 0.62).normalize(),
      approach: new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 2.8, 22),
        new THREE.Vector3(0, 5, -50),
        new THREE.Vector3(0, 4.6, -118),
        new THREE.Vector3(0, 2.9, -139.4),
      ]),
    }),
    [],
  );

  useEffect(() => {
    const prevFar = cam.far;
    const prevFov = cam.fov;
    cam.far = 4000;
    cam.updateProjectionMatrix();
    s.start = { fog: (scene.fog as THREE.Fog | null)?.color.clone() ?? new THREE.Color("#000"), fov: cam.fov };
    s.fov = cam.fov;
    return () => {
      cam.far = prevFar;
      cam.fov = prevFov;
      cam.updateProjectionMatrix();
      live.casino.active = false;
      [dealer, stream, dust, stars].forEach((x) => {
        x.geo.dispose();
        x.mat.dispose();
      });
      earthTex.dispose();
      earthMat.dispose();
      atmoMat.dispose();
      glowTex.dispose();
      pocketMats.forEach((m) => m.dispose());
    };
  }, [cam, scene, s, dealer, stream, dust, stars, earthTex, earthMat, atmoMat, glowTex, pocketMats]);

  /** A camera view in the casino's local frame, adjusted for narrow screens. */
  const viewTarget = (view: string, aspect: number) => {
    const narrow = Math.min(1, aspect);
    const back = 1 / Math.max(0.55, narrow);
    const st = getState().casino;
    switch (view) {
      case "wheel": {
        const h = (WHEEL_R * 1.18) / (Math.tan(THREE.MathUtils.degToRad(22.5)) * narrow);
        s.tPos.set(0, h, h * 0.28);
        s.tLook.set(0, 0, -0.15);
        break;
      }
      case "pocket": {
        s.tmp.copy(s.winnerPos);
        s.tPos.set(s.tmp.x * 0.5, 4.6 * back, s.tmp.z * 0.5 + 3.4 * back);
        s.tLook.copy(s.tmp);
        break;
      }
      case "dealer":
        s.tPos.set(0, 3.1, 5.5 + 3 * (back - 1));
        s.tLook.set(0, 1.7, -5.4);
        break;
      case "card":
        s.tPos.set(0, 4, 11.5 * back);
        s.tLook.set(0, 1.3, -4);
        break;
      default:
        s.tPos.set(0, 4.1, 10.6 * back);
        s.tLook.set(0, st.phase === "welcome" ? 1.3 : 0.5, -1.5);
    }
    s.tPos.add(CASINO);
    s.tLook.add(CASINO);
  };

  useFrame(({ clock }, dt) => {
    const g = root.current;
    const c = live.casino;
    const o = c.origin;
    if (!g || !o || !s.start) return;
    const t = clock.elapsedTime;
    const aspect = size.width / Math.max(1, size.height);
    g.position.set(o.x, o.y, o.z);
    g.rotation.set(0, o.yaw, 0);
    g.updateMatrixWorld();

    // camera, in the local frame
    const e = c.exit;
    let fov = 45;
    if (e < 1) {
      const back = inOut3(span(e, 0, 0.34));
      s.pos.set(0, 0, 0).lerp(s.tmp.set(0, 2.8, 22), back);
      s.look.set(0, -0.4, -8.6).lerp(s.tmp.set(0, 0.5, -40), back);
      const fwd = inOut3(span(e, 0.42, 1));
      if (fwd > 0) {
        s.approach.getPoint(fwd, s.pos);
        const toLight = s.tmp.set(0, 5.5, 0).add(CASINO);
        s.look.lerp(toLight, smooth(fwd * 2.2));
        viewTarget("table", aspect);
        s.look.lerp(s.tLook, smooth(span(fwd, 0.55, 1)));
        s.pos.lerp(s.tPos, smooth(span(fwd, 0.7, 1)));
      }
      fov = THREE.MathUtils.lerp(s.start.fov, 45, smooth(span(e, 0.2, 0.9)));
    } else if (c.leave <= 0) {
      viewTarget(c.view, aspect);
      const k = 1 - Math.exp(-dt * (c.view === "wheel" || c.view === "pocket" ? 2.2 : 1.4));
      s.pos.lerp(s.tPos, k);
      s.look.lerp(s.tLook, k);
    }

    const camPosW = s.tmp2.copy(s.pos).applyMatrix4(g.matrixWorld);
    const lookW = s.tmp.copy(s.look).applyMatrix4(g.matrixWorld);
    if (c.leave > 0) {
      // Transition C: the camera pulls back, the Earth becomes the subject
      if (!s.leaveFrom) s.leaveFrom = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov };
      const l = c.leave;
      const move = inOut3(l);
      const endLocal = s.tmp2.set(-30, 26, 90);
      const endW = endLocal.applyMatrix4(g.matrixWorld);
      cam.position.copy(s.leaveFrom.pos).lerp(endW, move);
      const earthW = s.tmp.copy(EARTH).applyMatrix4(g.matrixWorld);
      const dist = cam.position.distanceTo(earthW);
      const ang = Math.atan(EARTH_R / dist);
      // the Earth fills ~38% of the short side and sits in the upper part of the frame, above the words
      const tanHalf = Math.tan(ang) / (0.38 * Math.min(1, aspect));
      const fovEnd = THREE.MathUtils.radToDeg(2 * Math.atan(tanHalf));
      earthW.y -= dist * tanHalf * 0.5 * smooth(span(l, 0.3, 1));
      s.m.lookAt(cam.position, earthW, cam.up);
      s.q.setFromRotationMatrix(s.m);
      cam.quaternion.copy(s.leaveFrom.quat).slerp(s.q, smooth(span(l, 0.05, 0.75)));
      fov = THREE.MathUtils.lerp(s.leaveFrom.fov, fovEnd, smooth(span(l, 0.15, 1)));
    } else {
      s.leaveFrom = null;
      cam.position.copy(camPosW);
      if (!live.reducedMotion && e >= 1) {
        cam.position.x += Math.sin(t * 0.21) * 0.05;
        cam.position.y += Math.sin(t * 0.29) * 0.04;
      }
      cam.lookAt(lookW);
    }
    if (Math.abs(cam.fov - fov) > 0.001) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    // atmosphere
    const dark = smooth(span(e, 0.02, 0.32));
    s.fogColor.copy(s.start.fog).lerp(OBSIDIAN, dark);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(s.fogColor);
      const near = e < 0.42 ? THREE.MathUtils.lerp(9, 2, dark) : THREE.MathUtils.lerp(2, 14, span(e, 0.42, 0.8));
      const far = e < 0.42 ? THREE.MathUtils.lerp(38, 14, dark) : THREE.MathUtils.lerp(14, 70, span(e, 0.42, 0.85));
      fog.near = near;
      fog.far = far + c.leave * 400;
    }
    (scene.background as THREE.Color | null)?.copy?.(s.fogColor);
    gl.toneMappingExposure = 1.0;
    scene.environmentIntensity = 0.12 + 0.4 * c.lights;

    const pxScale = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    starPoints.current?.position.copy(cam.position);
    const starMat = stars.mat;
    starMat.opacity = Math.max(dark * 0.9, c.leave);
    (starMat as THREE.PointsMaterial).size = 1.4 * Math.min(2, gl.getPixelRatio());

    // the golden light in the distance
    if (beacon.current) {
      const m = beacon.current.material as THREE.SpriteMaterial;
      const appear = smooth(span(e, 0.26, 0.48));
      m.opacity = appear * (1 - c.leave) * (0.75 + 0.25 * Math.sin(t * 1.7));
      beacon.current.scale.setScalar(4 + (1 - smooth(span(e, 0.6, 1))) * 10);
    }
    if (halo.current) {
      const hm = halo.current.material as THREE.MeshStandardMaterial;
      hm.emissiveIntensity = 0.4 + 1.6 * c.lights;
      const above = c.view === "wheel" || c.view === "pocket" ? 0 : 1;
      hm.opacity += (above - hm.opacity) * Math.min(1, dt * 3);
      halo.current.visible = hm.opacity > 0.02;
    }
    if (spot.current) spot.current.intensity = 160 * c.lights;
    if (rim.current) rim.current.intensity = 30 * c.lights * (0.4 + c.dealer * 0.6);
    dust.mat.uniforms.uTime.value = t;
    dust.mat.uniforms.uOpacity.value = smooth(span(e, 0.5, 1)) * (0.4 + 0.6 * c.lights);
    dust.mat.uniforms.uScale.value = pxScale;

    // the wheel
    const st = getState().casino;
    const pocket = st.pocket;
    const aW = (pocket + 0.5) * SEG;
    if (c.spinning || (c.ball > 0 && c.ball < 1)) {
      const p = c.ball;
      const wheelTurns = c.spinTurns * 0.55;
      c.wheel = c.spinFrom + wheelTurns * Math.PI * 2 * (1 - Math.pow(1 - p, 3));
      if (!s.wasSpinning) {
        s.wasSpinning = true;
        s.lastTickSeg = Math.floor((Math.PI / 2 - c.spinFrom) / SEG);
      }
      // the ball, relative to the rotor: many turns the other way, ending in the drawn pocket
      const rel0 = Math.PI / 2 - c.spinFrom;
      const D = mod(rel0 - aW, Math.PI * 2) + Math.PI * 2 * Math.round(c.spinTurns * 1.3);
      const rel = aW + D * Math.pow(1 - p, 4);
      const beta = c.wheel + rel;
      const drop = smooth(span(p, 0.6, 0.9));
      const r = THREE.MathUtils.lerp(2.86, (POCKET_IN + POCKET_OUT) / 2, drop);
      const bounce = Math.abs(Math.sin(span(p, 0.68, 0.98) * Math.PI * 4)) * (1 - span(p, 0.68, 0.98)) * 0.18;
      if (ball.current) {
        ball.current.visible = true;
        ball.current.position.set(Math.cos(beta) * r, THREE.MathUtils.lerp(0.3, 0.2, drop) + bounce, -Math.sin(beta) * r);
      }
      const seg = Math.floor(rel / SEG);
      if (seg !== s.lastTickSeg) {
        s.lastTickSeg = seg;
        const now = performance.now();
        if (now - s.lastTick > 45) {
          s.lastTick = now;
          sound.tick(1 - p);
        }
      }
    } else {
      s.wasSpinning = false;
      if (st.phase === "welcome" || st.phase === "betting") c.wheel += dt * 0.12;
      if (ball.current) {
        const show = pocket >= 0 && c.winner >= 0;
        ball.current.visible = show;
        if (show) {
          const beta = c.wheel + aW;
          const r = (POCKET_IN + POCKET_OUT) / 2;
          ball.current.position.set(Math.cos(beta) * r, 0.2, -Math.sin(beta) * r);
        }
      }
    }
    if (rotor.current) rotor.current.rotation.y = c.wheel;
    pocketMats.forEach((m, i) => {
      const win = c.winner === i;
      m.emissiveIntensity = win ? 0.35 + c.glow * 2.6 : 0.35 * (1 - c.glow * 0.6) * (0.4 + 0.6 * c.lights);
    });
    if (c.winner >= 0) {
      const a = c.wheel + aW;
      const r = (POCKET_IN + POCKET_OUT) / 2;
      s.winnerPos.set(Math.cos(a) * r, 0.25, -Math.sin(a) * r);
    }
    if (winLight.current) {
      winLight.current.position.set(s.winnerPos.x, 1.2, s.winnerPos.z);
      winLight.current.intensity = c.glow * 18;
      if (pocket >= 0) winLight.current.color.set(OUTCOME_INFO[POCKETS[pocket]].color);
    }

    // the Dealer and the stream of light
    dealer.mat.uniforms.uTime.value = t;
    dealer.mat.uniforms.uOpacity.value = c.dealer * smooth(span(e, 0.75, 1));
    dealer.mat.uniforms.uScale.value = pxScale;
    stream.mat.uniforms.uP.value = c.particles;
    stream.mat.uniforms.uScale.value = pxScale;
    stream.mat.uniforms.uFrom.value.copy(s.winnerPos);
    stream.mat.uniforms.uTo.value.set(0, 2.34, -5.4);
    if (pocket >= 0) stream.mat.uniforms.uColor.value.set(OUTCOME_INFO[POCKETS[pocket]].color).lerp(new THREE.Color(GOLD), 0.35);

    // the casino fades when we leave it
    if (casinoGroup.current) casinoGroup.current.visible = c.leave < 0.985;

    // Earth
    if (earthGroup.current) {
      const fade = smooth(span(e, 0.6, 0.95));
      earthGroup.current.visible = fade > 0;
      earthMat.uniforms.uFade.value = fade;
      earthGroup.current.children[0].rotation.y = t * 0.012;
      earthMat.uniforms.uTime.value = t;
      earthMat.uniforms.uDecay.value = c.decay;
      earthMat.uniforms.uSun.value.copy(s.sunLocal).applyQuaternion(g.quaternion);
      const au = atmoMat.uniforms;
      au.uColor.value.copy(ATMO_BLUE).lerp(ATMO_DULL, c.decay);
      au.uIntensity.value = (1.35 - c.decay * 0.45) * fade;
    }
  });

  return (
    <>
      <points ref={starPoints} geometry={stars.geo} material={stars.mat} frustumCulled={false} renderOrder={-1} />
      <group ref={root}>
        <group ref={earthGroup} position={EARTH.toArray()} rotation={[0, 0, THREE.MathUtils.degToRad(23.4)]}>
          <mesh material={earthMat}>
            <sphereGeometry args={[EARTH_R, low ? 64 : 112, low ? 48 : 80]} />
          </mesh>
          <mesh material={atmoMat}>
            <sphereGeometry args={[EARTH_R * 1.04, 64, 48]} />
          </mesh>
        </group>

        <group ref={casinoGroup} position={CASINO.toArray()}>
          <sprite ref={beacon} position={[0, 6.5, 0]}>
            <spriteMaterial map={glowTex} color={GOLD} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
          </sprite>
          <mesh ref={halo} position={[0, 6.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.4, 0.035, 8, 160]} />
            <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.4} metalness={1} roughness={0.3} transparent />
          </mesh>
          <spotLight ref={spot} position={[0, 9, 1.5]} angle={0.55} penumbra={0.8} distance={30} decay={1.6} color={IVORY} intensity={0} />
          <pointLight ref={winLight} distance={6} decay={1.5} intensity={0} />
          <pointLight ref={rim} position={[0, 3.2, -8]} color={BLUE} distance={14} intensity={0} />
          <hemisphereLight args={["#2a3142", "#0a0806", 0.35]} />

          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.9, 0]}>
            <circleGeometry args={[70, 96]} />
            <meshStandardMaterial color="#080B12" metalness={0.55} roughness={0.28} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.88, 0]}>
            <ringGeometry args={[11.9, 12, 160]} />
            <meshBasicMaterial color={GOLD} transparent opacity={0.45} />
          </mesh>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
            if (i === 8) return null; // keeps the view to the Earth open
            return (
              <group key={i} position={[Math.cos(a) * 22, 7, Math.sin(a) * 22]} rotation={[0, -a + Math.PI / 2, 0]}>
                <mesh>
                  <boxGeometry args={[1.1, 16, 1.1]} />
                  <meshStandardMaterial color="#151922" metalness={0.4} roughness={0.5} />
                </mesh>
                <mesh position={[0, 0, 0.56]}>
                  <boxGeometry args={[0.04, 16, 0.02]} />
                  <meshBasicMaterial color={GOLD} transparent opacity={0.55} />
                </mesh>
              </group>
            );
          })}
          <points geometry={dust.geo} material={dust.mat} frustumCulled={false} />

          <mesh position={[0, -0.45, 0]}>
            <cylinderGeometry args={[6.2, 5.6, 0.9, 96]} />
            <meshStandardMaterial color="#0d1018" metalness={0.6} roughness={0.32} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[6.2, 0.08, 12, 160]} />
            <meshStandardMaterial color={GOLD} metalness={1} roughness={0.28} emissive={GOLD} emissiveIntensity={0.1} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
            <circleGeometry args={[6.12, 96]} />
            <meshStandardMaterial color="#151922" roughness={0.85} metalness={0.1} />
          </mesh>
          <Wheel rotor={rotor} pocketMats={pocketMats} />
          <mesh ref={ball} visible={false}>
            <sphereGeometry args={[0.1, 20, 20]} />
            <meshStandardMaterial color={IVORY} metalness={0.3} roughness={0.15} emissive={IVORY} emissiveIntensity={0.15} />
          </mesh>
          <BettingSpots />

          <points geometry={dealer.geo} material={dealer.mat} position={[0, 0.9, -5.4]} scale={1.15} frustumCulled={false} />
          <mesh position={[0, 2.35, -5.75]}>
            <ringGeometry args={[0.9, 0.915, 96]} />
            <meshBasicMaterial color={GOLD} transparent opacity={0.35} depthWrite={false} />
          </mesh>
          <points geometry={stream.geo} material={stream.mat} frustumCulled={false} />
        </group>
      </group>
    </>
  );
}
