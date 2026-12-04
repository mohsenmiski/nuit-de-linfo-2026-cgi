"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BRONZE, drawnTexture, makeGlowTexture, mulberry32, roundedRect } from "../shared";
import type { CompProps } from "./types";

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const useGlow = () => useMemo(() => makeGlowTexture(0.12), []);

function usePoints(n: number) {
  return useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return g;
  }, [n]);
}

function useSeeds(n: number, seed: number) {
  return useMemo(() => {
    const r = mulberry32(seed);
    return Array.from({ length: n }, () => [r(), r(), r(), r()]);
  }, [n, seed]);
}

function Glow({ map, color, scale, opacity = 0.6, position = [0, 0, 0] }: { map: THREE.Texture; color: THREE.ColorRepresentation; scale: number; opacity?: number; position?: [number, number, number] }) {
  return (
    <sprite position={position} scale={scale}>
      <spriteMaterial map={map} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

/** Ray casting: is (x, y) inside the closed outline? */
function inside(pts: THREE.Vector2[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

// 2027 · Hoverboard

export function Hoverboard({ accent, progress }: CompProps) {
  const board = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Mesh[]>([]);
  const deck = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(roundedRect(1.7, 0.46, 0.22), { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 });
    g.center();
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const trail = usePoints(90);
  const seeds = useSeeds(90, 2027);
  const glow = useGlow();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = ease((progress() - 0.05) / 0.6);
    const x = Math.sin(t * 0.55) * 1.1;
    const lift = -0.75 + 0.18 + k * 0.32 + Math.sin(t * 2.1) * 0.03;
    if (board.current) {
      board.current.position.set(x, lift, 0);
      board.current.rotation.z = -Math.cos(t * 0.55) * 0.16;
      board.current.rotation.y = Math.cos(t * 0.55) * 0.25;
    }
    rings.current.forEach((r, i) => {
      if (!r) return;
      const ph = (t * 0.9 + i / 3) % 1;
      r.position.set(x, lift - 0.06 - ph * (lift + 0.74), 0);
      r.scale.setScalar(0.5 + ph * 0.9);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * (0.25 + 0.5 * k);
    });
    const pos = trail.attributes.position as THREE.BufferAttribute;
    const dir = Math.cos(t * 0.55) >= 0 ? -1 : 1; // behind the board
    seeds.forEach(([a, b, c], i) => {
      const life = (t * 0.8 + a) % 1;
      pos.setXYZ(i, x + dir * life * 1.4 + (b - 0.5) * 0.2, lift - 0.04 - life * 0.12, (c - 0.5) * 0.4);
    });
    pos.needsUpdate = true;
  });
  return (
    <group rotation={[0.32, 0, 0]} position={[0, -0.3, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.76, 0]}>
        <planeGeometry args={[5, 1.3]} />
        <meshStandardMaterial color="#0d1014" roughness={0.35} metalness={0.4} />
      </mesh>
      {[-0.42, 0.42].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.755, z]}>
          <planeGeometry args={[5, 0.025]} />
          <meshBasicMaterial color={accent} toneMapped={false} />
        </mesh>
      ))}
      <group ref={board}>
        <mesh geometry={deck}>
          <meshStandardMaterial color="#e9e4da" roughness={0.25} metalness={0.3} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
          <planeGeometry args={[1.5, 0.3]} />
          <meshBasicMaterial color={accent} toneMapped={false} transparent opacity={0.9} />
        </mesh>
        <Glow map={glow} color={accent} scale={1.6} opacity={0.5} position={[0, -0.12, 0]} />
      </group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, 0]}
          ref={(el) => {
            if (el) rings.current[i] = el;
          }}
        >
          <ringGeometry args={[0.42, 0.46, 64]} />
          <meshBasicMaterial color={accent} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <points geometry={trail}>
        <pointsMaterial map={glow} size={0.06} color={accent} transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}

// 2029 · Printed organs

function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.9);
  s.bezierCurveTo(0.9, -0.25, 0.95, 0.55, 0.45, 0.64);
  s.bezierCurveTo(0.2, 0.68, 0.04, 0.52, 0, 0.36);
  s.bezierCurveTo(-0.04, 0.52, -0.2, 0.68, -0.45, 0.64);
  s.bezierCurveTo(-0.95, 0.55, -0.9, -0.25, 0, -0.9);
  return s;
}

export function Organ({ accent, progress }: CompProps) {
  const N = 18;
  const slice = useMemo(() => new THREE.ExtrudeGeometry(heartShape(), { depth: 0.032, bevelEnabled: false, curveSegments: 24 }), []);
  const layers = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => {
        const z = -0.36 + (0.72 * i) / (N - 1);
        return { z, f: Math.sqrt(Math.max(0.06, 1 - (z / 0.42) ** 2)) };
      }),
    [],
  );
  const meshes = useRef<THREE.Mesh[]>([]);
  const heart = useRef<THREE.Group>(null);
  const nozzle = useRef<THREE.Group>(null);
  const tissue = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b9434f", emissive: "#ff5a6e", emissiveIntensity: 0.18, roughness: 0.45, transparent: true, opacity: 0.92 }), []);
  const fresh = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e0606d", emissive: "#ff5a6e", emissiveIntensity: 0.9, roughness: 0.35 }), []);
  const glow = useGlow();
  useEffect(
    () => () => {
      tissue.dispose();
      fresh.dispose();
    },
    [tissue, fresh],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = clamp01((progress() - 0.04) / 0.62);
    const printed = k * N;
    meshes.current.forEach((m, i) => {
      if (!m) return;
      m.visible = i < printed;
      m.material = i < printed - 1 || k >= 1 ? tissue : fresh;
    });
    const done = k >= 1;
    const beat = done ? Math.pow(Math.max(0, Math.sin(t * 2.8)), 10) * 0.07 + Math.pow(Math.max(0, Math.sin(t * 2.8 - 0.5)), 10) * 0.04 : 0;
    if (heart.current) {
      heart.current.scale.setScalar(1 + beat);
      heart.current.rotation.y = Math.sin(t * 0.35) * 0.6;
    }
    if (nozzle.current) {
      const cur = layers[Math.min(N - 1, Math.floor(printed))];
      nozzle.current.visible = !done;
      nozzle.current.position.set(Math.sin(t * 6) * 0.6, 1.05, cur.z);
    }
  });
  return (
    <group position={[0, -0.25, 0]}>
      <Glow map={glow} color="#ff6b7a" scale={3.2} opacity={0.22} position={[0, 0, -0.6]} />
      <group ref={heart}>
        {layers.map(({ z, f }, i) => (
          <mesh
            key={i}
            geometry={slice}
            position={[0, 0, z]}
            scale={[f, f, 1]}
            ref={(el) => {
              if (el) meshes.current[i] = el;
            }}
          />
        ))}
        <group ref={nozzle}>
          <mesh rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.07, 0.18, 16]} />
            <meshStandardMaterial color="#d8dde3" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.32, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.5, 6]} />
            <meshBasicMaterial color={accent} toneMapped={false} />
          </mesh>
          <Glow map={glow} color={accent} scale={0.35} opacity={0.9} position={[0, -0.58, 0]} />
        </group>
      </group>
      {[-1.25, 1.25].map((x) => (
        <mesh key={x} position={[x, 0.1, 0]}>
          <boxGeometry args={[0.04, 2.3, 0.04]} />
          <meshStandardMaterial color={BRONZE} metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 1.24, 0]}>
        <boxGeometry args={[2.54, 0.04, 0.04]} />
        <meshStandardMaterial color={BRONZE} metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

// 2031 · Talking to whales

function whaleShape() {
  const s = new THREE.Shape();
  s.moveTo(1.3, 0.05);
  s.bezierCurveTo(1.32, 0.36, 0.9, 0.44, 0.25, 0.38);
  s.bezierCurveTo(-0.45, 0.32, -1.0, 0.16, -1.32, 0.05);
  s.lineTo(-1.58, 0.34);
  s.quadraticCurveTo(-1.72, 0.34, -1.74, 0.28);
  s.lineTo(-1.5, 0.0);
  s.lineTo(-1.74, -0.26);
  s.quadraticCurveTo(-1.72, -0.32, -1.58, -0.3);
  s.lineTo(-1.32, -0.03);
  s.bezierCurveTo(-1.0, -0.14, -0.4, -0.32, 0.3, -0.3);
  s.bezierCurveTo(0.95, -0.3, 1.3, -0.24, 1.3, 0.05);
  return s;
}

export function Whale({ accent, progress }: CompProps) {
  const body = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(whaleShape(), { depth: 0.3, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 5, curveSegments: 32 });
    g.center();
    return g;
  }, []);
  const whale = useRef<THREE.Group>(null);
  const calls = useRef<THREE.Mesh[]>([]);
  const answers = useRef<THREE.Mesh[]>([]);
  const bubbles = usePoints(70);
  const seeds = useSeeds(70, 2031);
  const glow = useGlow();
  const HEAD = useMemo(() => new THREE.Vector3(0.68, 0.05, 0), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = ease((progress() - 0.05) / 0.6);
    if (whale.current) {
      whale.current.position.set(-0.9 + Math.sin(t * 0.3) * 0.15, Math.sin(t * 0.6) * 0.08, 0);
      whale.current.rotation.z = Math.sin(t * 0.6 + 0.8) * 0.05;
    }
    calls.current.forEach((r, i) => {
      if (!r) return;
      const ph = (t * 0.35 + i / 4) % 1;
      r.position.copy(HEAD);
      r.scale.setScalar(0.2 + ph * 2.2);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.55;
    });
    answers.current.forEach((r, i) => {
      if (!r) return;
      const ph = (t * 0.35 + i / 4 + 0.5) % 1;
      r.scale.setScalar(0.15 + ph * 1.6);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * 0.6 * clamp01((k - 0.35) / 0.3);
    });
    const pos = bubbles.attributes.position as THREE.BufferAttribute;
    seeds.forEach(([a, b, c], i) => {
      const life = (t * 0.15 + a) % 1;
      pos.setXYZ(i, -2.2 + b * 4.4 + Math.sin(t + i) * 0.05, -1.3 + life * 2.8, -0.8 + c * 1.2);
    });
    pos.needsUpdate = true;
  });
  return (
    <group position={[0, -0.1, 0]}>
      <group ref={whale}>
        <mesh geometry={body}>
          <meshStandardMaterial color="#243548" roughness={0.5} metalness={0.15} emissive={accent} emissiveIntensity={0.08} />
        </mesh>
        <mesh position={[1.12, -0.04, 0.29]}>
          <sphereGeometry args={[0.03, 12, 8]} />
          <meshBasicMaterial color="#e8f4ff" toneMapped={false} />
        </mesh>
        <mesh position={[0.72, -0.3, 0.3]} rotation={[0.5, 0.3, -0.5]} scale={[0.32, 0.05, 0.13]}>
          <sphereGeometry args={[1, 20, 12]} />
          <meshStandardMaterial color="#1a2a3a" roughness={0.6} />
        </mesh>
        <mesh position={[0.35, -0.26, 0]} scale={[1.05, 0.08, 0.3]}>
          <sphereGeometry args={[1, 32, 12]} />
          <meshStandardMaterial color="#8da2b5" roughness={0.6} />
        </mesh>
      </group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) calls.current[i] = el;
          }}
        >
          <ringGeometry args={[0.48, 0.5, 96, 1, -0.9, 1.8]} />
          <meshBasicMaterial color={accent} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <group position={[1.9, 0.05, 0]}>
        <mesh>
          <sphereGeometry args={[0.09, 24, 16]} />
          <meshStandardMaterial color={BRONZE} metalness={0.8} roughness={0.3} emissive={BRONZE} emissiveIntensity={0.6} />
        </mesh>
        <Glow map={glow} color={BRONZE} scale={0.8} opacity={0.6} />
        {[0, 1, 2, 3].map((i) => (
          <mesh
            key={i}
            ref={(el) => {
              if (el) answers.current[i] = el;
            }}
          >
            <ringGeometry args={[0.48, 0.5, 96, 1, Math.PI - 0.9, 1.8]} />
            <meshBasicMaterial color={BRONZE} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
      <points geometry={bubbles}>
        <pointsMaterial map={glow} size={0.05} color="#bfe6ff" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}

// 2033 · Cloning the mammoth

function mammothShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.9, -0.2);
  s.lineTo(-0.86, -0.95);
  s.lineTo(-0.6, -0.95);
  s.lineTo(-0.55, -0.36);
  s.lineTo(0.25, -0.36);
  s.lineTo(0.3, -0.95);
  s.lineTo(0.56, -0.95);
  s.lineTo(0.6, -0.26);
  s.quadraticCurveTo(0.86, -0.12, 0.95, -0.36);
  s.quadraticCurveTo(1.04, -0.76, 1.2, -0.8);
  s.lineTo(1.23, -0.7);
  s.quadraticCurveTo(1.12, -0.6, 1.1, -0.3);
  s.quadraticCurveTo(1.1, 0.05, 0.95, 0.3);
  s.quadraticCurveTo(0.86, 0.64, 0.6, 0.56);
  s.quadraticCurveTo(0.45, 0.5, 0.35, 0.46);
  s.quadraticCurveTo(0.0, 0.64, -0.5, 0.46);
  s.quadraticCurveTo(-0.96, 0.3, -1.0, 0.0);
  s.lineTo(-0.9, -0.2);
  return s;
}

export function Clone({ accent, progress }: CompProps) {
  const shape = useMemo(() => mammothShape(), []);
  const solid = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 16 });
    g.translate(0, 0, -0.225);
    return g;
  }, [shape]);
  const tusk = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.98, -0.2, 0.16), new THREE.Vector3(1.32, -0.42, 0.22), new THREE.Vector3(1.4, -0.05, 0.24)]), 24, 0.03, 8), []);
  const N = 1300;
  const { start, target } = useMemo(() => {
    const outline = shape.getPoints(48);
    const r = mulberry32(2033);
    const target = new Float32Array(N * 3);
    const start = new Float32Array(N * 3);
    let i = 0;
    while (i < N) {
      const x = -1.05 + r() * 2.35;
      const y = -0.98 + r() * 1.66;
      if (!inside(outline, x, y)) continue;
      target.set([x, y, (r() - 0.5) * 0.5], i * 3);
      const a = r() * Math.PI * 2;
      const rad = 1.6 + r() * 1.4;
      start.set([Math.cos(a) * rad - 1.6, (r() - 0.5) * 2.4, Math.sin(a) * rad * 0.5], i * 3);
      i++;
    }
    return { start, target };
  }, [shape]);
  const cloud = usePoints(N);
  const cloneMat = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useGlow();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = clamp01((progress() - 0.04) / 0.62);
    const pos = cloud.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const own = ease(clamp01(k * 1.35 - (i / N) * 0.35));
      const sx = start[i * 3];
      const sy = start[i * 3 + 1];
      const sz = start[i * 3 + 2];
      const swirl = (1 - own) * 0.25;
      pos.setXYZ(
        i,
        sx + (target[i * 3] - sx) * own + Math.sin(t * 1.3 + i) * swirl,
        sy + (target[i * 3 + 1] - sy) * own + Math.cos(t * 1.1 + i) * swirl,
        sz + (target[i * 3 + 2] - sz) * own,
      );
    }
    pos.needsUpdate = true;
    if (cloneMat.current) cloneMat.current.opacity = 0.75 * clamp01((k - 0.82) / 0.18);
  });
  return (
    <group position={[0, -0.25, 0]} rotation={[0.1, -0.25, 0]}>
      <group position={[-1.55, -0.3, -0.4]} scale={0.62}>
        <mesh geometry={solid}>
          <meshStandardMaterial color="#8c7a61" roughness={0.9} />
        </mesh>
        <mesh geometry={tusk}>
          <meshStandardMaterial color="#d9ccb0" roughness={0.6} />
        </mesh>
      </group>
      <group position={[0.75, 0, 0]} scale={0.95}>
        <points geometry={cloud}>
          <pointsMaterial map={glow} size={0.05} color={accent} transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </points>
        <mesh geometry={solid}>
          <meshStandardMaterial ref={cloneMat} color="#6b5a48" roughness={0.8} transparent opacity={0} emissive={accent} emissiveIntensity={0.15} />
        </mesh>
        <mesh geometry={tusk}>
          <meshStandardMaterial color="#efe6d2" roughness={0.5} emissive={accent} emissiveIntensity={0.2} />
        </mesh>
      </group>
    </group>
  );
}

// 2035 · A bionic hand that feels

const FINGERS = [
  { x: -0.21, len: [0.24, 0.16, 0.13] },
  { x: -0.07, len: [0.28, 0.19, 0.14] },
  { x: 0.07, len: [0.27, 0.18, 0.14] },
  { x: 0.2, len: [0.22, 0.15, 0.12] },
];

export function Bionic({ accent, progress }: CompProps) {
  const joints = useRef<THREE.Group[]>([]);
  const thumb = useRef<THREE.Group>(null);
  const hand = useRef<THREE.Group>(null);
  const warm = useRef<THREE.Sprite>(null);
  const pulses = usePoints(48);
  const seeds = useSeeds(48, 2035);
  const glow = useGlow();
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#cfd3da", metalness: 0.9, roughness: 0.22 }), []);
  const joint = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1a1d22", emissive: accent, emissiveIntensity: 1.4, roughness: 0.3 }), [accent]);
  useEffect(
    () => () => {
      metal.dispose();
      joint.dispose();
    },
    [metal, joint],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = ease((progress() - 0.05) / 0.6);
    const curl = 0.15 + k * 0.55;
    joints.current.forEach((j, i) => j && (j.rotation.x = curl * (0.8 + (i % 3) * 0.25)));
    if (thumb.current) thumb.current.rotation.z = 0.9 - k * 0.5;
    if (hand.current) hand.current.rotation.y = -0.5 + Math.sin(t * 0.3) * 0.25;
    if (warm.current) warm.current.material.opacity = 0.35 + k * 0.5 + Math.sin(t * 3) * 0.05;
    const pos = pulses.attributes.position as THREE.BufferAttribute;
    seeds.forEach(([a, b], i) => {
      const f = FINGERS[i % 4];
      const life = (t * (0.35 + k * 0.6) + a) % 1;
      const y = 0.75 - life * 2.3;
      const x = y > 0.1 ? f.x : y > -0.45 ? f.x * ((y + 0.45) / 0.55) : 0;
      pos.setXYZ(i, x + (b - 0.5) * 0.03, y, 0.1);
    });
    pos.needsUpdate = true;
  });
  return (
    <group position={[0.1, -0.15, 0]} rotation={[0.25, 0, 0]}>
      <group ref={hand}>
        <mesh material={metal} position={[0, -1.15, 0]}>
          <cylinderGeometry args={[0.17, 0.2, 1.1, 32]} />
        </mesh>
        <mesh material={joint} position={[0, -0.58, 0]}>
          <torusGeometry args={[0.17, 0.025, 12, 48]} />
        </mesh>
        <mesh material={metal} position={[0, -0.22, 0]}>
          <boxGeometry args={[0.6, 0.62, 0.16]} />
        </mesh>
        {FINGERS.map((f, fi) => (
          <group key={fi} position={[f.x, 0.1, 0]}>
            {(() => {
              let node: React.ReactNode = null;
              for (let p = 2; p >= 0; p--) {
                const len = f.len[p];
                node = (
                  <group
                    ref={(el) => {
                      if (el) joints.current[fi * 3 + p] = el;
                    }}
                    position={[0, p === 0 ? 0 : f.len[p - 1], 0]}
                  >
                    <mesh material={joint}>
                      <sphereGeometry args={[0.042, 16, 12]} />
                    </mesh>
                    <mesh material={metal} position={[0, len / 2, 0]}>
                      <cylinderGeometry args={[0.036, 0.04, len - 0.02, 14]} />
                    </mesh>
                    {node}
                  </group>
                );
              }
              return node;
            })()}
          </group>
        ))}
        <group ref={thumb} position={[-0.3, -0.25, 0.04]}>
          <mesh material={joint}>
            <sphereGeometry args={[0.045, 16, 12]} />
          </mesh>
          <mesh material={metal} position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.04, 0.045, 0.3, 14]} />
          </mesh>
        </group>
        <points geometry={pulses}>
          <pointsMaterial map={glow} size={0.08} color={accent} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </points>
      </group>
      <sprite ref={warm} position={[0, 0.38, 0.32]} scale={0.9}>
        <spriteMaterial map={glow} color="#ffb070" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

// 2037 · The space elevator

export function Elevator({ accent, progress }: CompProps) {
  const climbers = useRef<THREE.Group[]>([]);
  const station = useRef<THREE.Group>(null);
  const stars = useMemo(() => {
    const r = mulberry32(2037);
    const p = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) p.set([(r() - 0.5) * 7, -0.5 + r() * 4.5, -2 - r() * 2], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  const glow = useGlow();
  const BOTTOM = -1.3;
  const TOP = 2.25;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = ease((progress() - 0.05) / 0.62);
    climbers.current.forEach((c, i) => {
      if (!c) return;
      const u = i === 0 ? k * 0.96 : (t * 0.06 + i / 3) % 1;
      c.position.y = BOTTOM + (TOP - BOTTOM) * u;
    });
    if (station.current) station.current.rotation.y = t * 0.25;
  });
  return (
    <group position={[0, -0.35, 0]}>
      <points geometry={stars}>
        <pointsMaterial size={0.02} color="#dfe8ff" transparent opacity={0.8} />
      </points>
      <mesh position={[0, -4.6, -0.6]}>
        <sphereGeometry args={[3.3, 64, 48]} />
        <meshStandardMaterial color="#1c4a73" roughness={0.6} emissive="#0e2a45" emissiveIntensity={0.5} />
      </mesh>
      <Glow map={glow} color="#6fb6ff" scale={8.4} opacity={0.35} position={[0, -4.6, -1]} />
      <mesh position={[0, (BOTTOM + TOP) / 2, 0]}>
        <cylinderGeometry args={[0.007, 0.007, TOP - BOTTOM, 6]} />
        <meshBasicMaterial color={BRONZE} toneMapped={false} />
      </mesh>
      <group ref={station} position={[0, TOP + 0.05, 0]} rotation={[0.35, 0, 0]}>
        <mesh>
          <torusGeometry args={[0.55, 0.035, 16, 96]} />
          <meshStandardMaterial color="#e6e2da" metalness={0.6} roughness={0.3} emissive={accent} emissiveIntensity={0.3} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.12, 0.12, 0.16, 24]} />
          <meshStandardMaterial color="#d8d3ca" metalness={0.7} roughness={0.3} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0, (i * Math.PI) / 2, 0]} position={[0, 0, 0]}>
            <boxGeometry args={[1.1, 0.012, 0.012]} />
            <meshStandardMaterial color="#c9c3b8" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
      </group>
      {[0, 1, 2].map((i) => (
        <group
          key={i}
          ref={(el) => {
            if (el) climbers.current[i] = el;
          }}
        >
          <mesh>
            <boxGeometry args={[0.11, i === 0 ? 0.2 : 0.13, 0.11]} />
            <meshStandardMaterial color="#f0ebe2" metalness={0.5} roughness={0.3} emissive={accent} emissiveIntensity={i === 0 ? 0.8 : 0.3} />
          </mesh>
          <Glow map={glow} color={accent} scale={i === 0 ? 0.7 : 0.35} opacity={i === 0 ? 0.8 : 0.4} />
        </group>
      ))}
    </group>
  );
}

// 2039 · Recorded dreams

export function Dream({ accent, progress }: CompProps) {
  const N = 900;
  const { geo, base } = useMemo(() => {
    const r = mulberry32(2039);
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const base: number[][] = [];
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const rad = Math.cbrt(r()) * 0.62;
      const th = r() * Math.PI * 2;
      const ph = Math.acos(2 * r() - 1);
      base.push([rad, th, ph, r()]);
      c.setHSL(0.55 + r() * 0.4, 0.7, 0.62);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { geo, base };
  }, []);
  const frames = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) =>
        drawnTexture(256, 168, (ctx, w, h) => {
          const r = mulberry32(390 + i);
          const sky = ctx.createLinearGradient(0, 0, 0, h);
          const hue = Math.floor(r() * 360);
          sky.addColorStop(0, `hsl(${hue},55%,${22 + r() * 20}%)`);
          sky.addColorStop(1, `hsl(${(hue + 60) % 360},60%,${45 + r() * 20}%)`);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, w, h);
          ctx.filter = "blur(6px)";
          for (let b = 0; b < 5; b++) {
            ctx.fillStyle = `hsla(${(hue + r() * 120) % 360},70%,${60 + r() * 25}%,0.7)`;
            ctx.beginPath();
            ctx.ellipse(r() * w, r() * h, 12 + r() * 50, 8 + r() * 35, r() * 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.filter = "none";
          ctx.strokeStyle = "rgba(255,255,255,0.6)";
          ctx.lineWidth = 3;
          ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
        }),
      ),
    [],
  );
  useEffect(() => () => frames.forEach((f) => f.dispose()), [frames]);
  const ring = useRef<THREE.Group>(null);
  const frameMats = useRef<THREE.MeshBasicMaterial[]>([]);
  const glow = useGlow();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = ease((progress() - 0.05) / 0.6);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const [rad, th, ph, s] = base[i];
      const a = th + t * (0.2 + s * 0.4);
      const rr = rad * (0.92 + Math.sin(t * 1.5 + s * 9) * 0.08);
      pos.setXYZ(i, rr * Math.sin(ph) * Math.cos(a), rr * Math.cos(ph) + Math.sin(t + s * 5) * 0.03, rr * Math.sin(ph) * Math.sin(a));
    }
    pos.needsUpdate = true;
    if (ring.current) ring.current.rotation.y = t * 0.18;
    frameMats.current.forEach((m, i) => m && (m.opacity = clamp01(k * 9 - i) * 0.9));
  });
  return (
    <group position={[0, 0, 0]}>
      <mesh>
        <sphereGeometry args={[0.7, 48, 32]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.05} transmission={0.95} thickness={0.2} transparent opacity={0.25} />
      </mesh>
      <points geometry={geo}>
        <pointsMaterial map={glow} size={0.05} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <mesh rotation={[Math.PI / 2 - 0.35, 0, 0.2]}>
        <torusGeometry args={[0.74, 0.02, 12, 96]} />
        <meshStandardMaterial color="#1a1c22" emissive={accent} emissiveIntensity={1.4} />
      </mesh>
      <group ref={ring} rotation={[0.18, 0, 0]}>
        {frames.map((tex, i) => {
          const a = (i / frames.length) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.sin(a) * 1.65, Math.sin(a * 2) * 0.18, Math.cos(a) * 1.65]} rotation={[0, a, 0]}>
              <planeGeometry args={[0.5, 0.33]} />
              <meshBasicMaterial
                ref={(el) => {
                  if (el) frameMats.current[i] = el;
                }}
                map={tex}
                transparent
                opacity={0}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

// 2042 · Through a wormhole

export function Wormhole({ accent, progress }: CompProps) {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.9, 0, 0.2),
        new THREE.Vector3(-1.1, 0.15, -0.6),
        new THREE.Vector3(0, -0.1, -1.4),
        new THREE.Vector3(1.1, 0.15, -0.6),
        new THREE.Vector3(1.9, 0, 0.2),
      ]),
    [],
  );
  const RINGS = 30;
  const SEG = 48;
  const { tunnel, frames } = useMemo(() => {
    const pos = new Float32Array(RINGS * SEG * 2 * 3);
    const col = new Float32Array(RINGS * SEG * 2 * 3);
    const frames = curve.computeFrenetFrames(RINGS - 1, false);
    let o = 0;
    for (let i = 0; i < RINGS; i++) {
      const u = i / (RINGS - 1);
      const c = curve.getPointAt(u);
      const r = 0.16 + 0.6 * Math.pow(Math.abs(2 * u - 1), 2.2);
      const n = frames.normals[i];
      const b = frames.binormals[i];
      for (let s = 0; s < SEG; s++) {
        for (const q of [s, s + 1]) {
          const a = (q / SEG) * Math.PI * 2;
          pos.set([c.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * r, c.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * r, c.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * r], o * 3);
          o++;
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { tunnel: g, frames };
  }, [curve]);
  const lines = useMemo(
    () => new THREE.LineSegments(tunnel, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })),
    [tunnel],
  );
  useEffect(() => () => (lines.material as THREE.Material).dispose(), [lines]);
  const gates = useMemo(() => {
    const quat = (i: number) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), frames.tangents[i]);
    return [
      { p: curve.getPointAt(0), q: quat(0) },
      { p: curve.getPointAt(1), q: quat(RINGS - 1) },
    ];
  }, [curve, frames]);
  const bead = useRef<THREE.Group>(null);
  const stream = usePoints(120);
  const seeds = useSeeds(120, 2042);
  const acc = useMemo(() => new THREE.Color(accent), [accent]);
  const glow = useGlow();
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = clamp01((progress() - 0.1) / 0.55);
    const col = tunnel.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < RINGS; i++) {
      const wave = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(i * 0.5 - t * 3), 3);
      const v = wave * (0.35 + 0.65 * k);
      for (let s = 0; s < SEG * 2; s++) {
        const j = i * SEG * 2 + s;
        col.setXYZ(j, acc.r * v, acc.g * v, acc.b * v);
      }
    }
    col.needsUpdate = true;
    const pos = stream.attributes.position as THREE.BufferAttribute;
    seeds.forEach(([a, b, c], i) => {
      const u = (t * 0.25 + a) % 1;
      curve.getPointAt(u, tmp);
      pos.setXYZ(i, tmp.x + (b - 0.5) * 0.12, tmp.y + (c - 0.5) * 0.12, tmp.z);
    });
    pos.needsUpdate = true;
    if (bead.current) {
      const u = ease(clamp01((k - 0.2) / 0.45));
      curve.getPointAt(u, tmp);
      bead.current.position.copy(tmp);
      bead.current.rotation.set(t * 0.8, t * 1.1, 0);
    }
  });
  return (
    <group position={[0, -0.15, 0]} rotation={[0.28, 0, 0]}>
      <primitive object={lines} />
      {gates.map((g, i) => (
        <group key={i} position={g.p} quaternion={g.q}>
          <mesh>
            <torusGeometry args={[0.8, 0.045, 16, 96]} />
            <meshStandardMaterial color={BRONZE} metalness={0.85} roughness={0.25} emissive={BRONZE} emissiveIntensity={0.35} />
          </mesh>
          <Glow map={glow} color={accent} scale={1.8} opacity={0.35} />
        </group>
      ))}
      <points geometry={stream}>
        <pointsMaterial map={glow} size={0.05} color="#ffffff" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <group ref={bead}>
        <mesh>
          <icosahedronGeometry args={[0.13, 1]} />
          <meshPhysicalMaterial color="#e8f6ff" roughness={0.05} metalness={0.1} transmission={0.6} thickness={0.3} emissive={accent} emissiveIntensity={0.6} />
        </mesh>
        <Glow map={glow} color="#ffffff" scale={0.7} opacity={0.7} />
      </group>
    </group>
  );
}

// 2044 · Artificial forests

export function Leaf({ accent, progress }: CompProps) {
  const { branches, leaves } = useMemo(() => {
    const r = mulberry32(2044);
    const branches: THREE.Matrix4[] = [];
    const leaves: THREE.Matrix4[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const grow = (p: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
      const end = p.clone().addScaledVector(dir, len);
      const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
      branches.push(new THREE.Matrix4().compose(p.clone().lerp(end, 0.5), q, new THREE.Vector3(rad, len, rad)));
      if (depth === 0) {
        for (let l = 0; l < 7; l++) {
          const lp = end.clone().add(new THREE.Vector3((r() - 0.5) * 0.35, (r() - 0.3) * 0.25, (r() - 0.5) * 0.35));
          const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * Math.PI, r() * Math.PI, r() * Math.PI));
          leaves.push(new THREE.Matrix4().compose(lp, lq, new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + r() * 0.5)));
        }
        return;
      }
      const kids = depth === 3 ? 3 : 2 + Math.round(r());
      for (let c = 0; c < kids; c++) {
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize(), 0.45 + r() * 0.45);
        d.y = Math.max(0.25, d.y);
        grow(end, d.normalize(), len * (0.68 + r() * 0.12), rad * 0.62, depth - 1);
      }
    };
    grow(new THREE.Vector3(0, -1.35, 0), new THREE.Vector3(0, 1, 0), 0.95, 0.09, 3);
    return { branches, leaves };
  }, []);
  const trunk = useRef<THREE.InstancedMesh>(null);
  const foliage = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    branches.forEach((m, i) => trunk.current?.setMatrixAt(i, m));
    if (trunk.current) trunk.current.instanceMatrix.needsUpdate = true;
    leaves.forEach((m, i) => foliage.current?.setMatrixAt(i, m));
    if (foliage.current) foliage.current.instanceMatrix.needsUpdate = true;
  }, [branches, leaves]);
  const leafMat = useRef<THREE.MeshStandardMaterial>(null);
  const inGeo = usePoints(80);
  const outGeo = usePoints(80);
  const seeds = useSeeds(80, 44);
  const glow = useGlow();
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = ease((progress() - 0.05) / 0.6);
    if (leafMat.current) leafMat.current.emissiveIntensity = 0.1 + k * 1.3;
    if (group.current) group.current.rotation.y = t * 0.12;
    const pin = inGeo.attributes.position as THREE.BufferAttribute;
    const pout = outGeo.attributes.position as THREE.BufferAttribute;
    seeds.forEach(([a, b, c], i) => {
      const life = (t * 0.18 + a) % 1;
      const side = b < 0.5 ? -1 : 1;
      pin.setXYZ(i, side * (2.3 - life * 2.1), 0.1 + (c - 0.5) * 1.2 * (1 - life), (b - 0.5) * 1.4 * (1 - life));
      const life2 = (t * 0.22 + c) % 1;
      pout.setXYZ(i, (a - 0.5) * 1.6 * (1 + life2), 0.3 + life2 * 2.0, (b - 0.5) * 1.2);
    });
    pin.needsUpdate = true;
    pout.needsUpdate = true;
  });
  return (
    <group position={[0, -0.25, 0]}>
      <group ref={group}>
        <instancedMesh ref={trunk} args={[undefined, undefined, branches.length]}>
          <cylinderGeometry args={[0.7, 1, 1, 8]} />
          <meshStandardMaterial color="#4a4038" metalness={0.7} roughness={0.35} />
        </instancedMesh>
        <instancedMesh ref={foliage} args={[undefined, undefined, leaves.length]}>
          <circleGeometry args={[0.075, 6]} />
          <meshStandardMaterial ref={leafMat} color="#1c2a22" emissive={accent} emissiveIntensity={0.1} metalness={0.6} roughness={0.25} side={THREE.DoubleSide} />
        </instancedMesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.36, 0]}>
        <ringGeometry args={[0.2, 1.1, 64]} />
        <meshStandardMaterial color="#14110e" roughness={0.8} />
      </mesh>
      <points geometry={inGeo}>
        <pointsMaterial map={glow} size={0.07} color="#6d6a66" transparent opacity={0.55} depthWrite={false} />
      </points>
      <points geometry={outGeo}>
        <pointsMaterial map={glow} size={0.06} color={accent} transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}
