"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BRONZE, COSMIC, archPath, makeGlowTexture, mulberry32 } from "../shared";
import type { CompProps } from "./types";

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const useGlow = () => useMemo(() => makeGlowTexture(0.12), []);

export function Crowd({ progress }: CompProps) {
  const N = 700;
  const glow = useGlow();
  const { geo, seeds } = useMemo(() => {
    const rnd = mulberry32(2011);
    const g = new THREE.BufferGeometry();
    const col = new Float32Array(N * 3);
    const red = new THREE.Color("#e4473a");
    const white = new THREE.Color("#fff3e0");
    const seeds = Array.from({ length: N }, (_, i) => {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd());
      (rnd() < 0.55 ? red : white).toArray(col, i * 3);
      return { x: Math.cos(a) * r * 2.8, z: Math.sin(a) * r * 1.6, h: rnd(), ph: rnd() * 6 };
    });
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { geo: g, seeds };
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const rise = ease(progress() / 0.7);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    seeds.forEach((s, i) => {
      const wave = Math.sin(t * 1.4 - Math.hypot(s.x, s.z) * 1.6 + s.ph * 0.2) * 0.08;
      pos.setXYZ(i, s.x, -1.2 + s.h * 0.25 + rise * (0.6 + s.h * 2.2) * (1 - Math.hypot(s.x / 2.8, s.z / 1.6) * 0.35) + wave, s.z);
    });
    pos.needsUpdate = true;
  });
  return (
    <points geometry={geo}>
      <pointsMaterial map={glow} size={0.1} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}

export function Pillars({ accent, progress }: CompProps) {
  const ring = useRef<THREE.Mesh>(null);
  const flame = useRef<THREE.Sprite>(null);
  const glow = useGlow();
  useFrame(({ clock }) => {
    const k = ease((progress() - 0.1) / 0.5);
    if (ring.current) {
      ring.current.position.y = 3.2 - k * 2.05;
      ring.current.rotation.z = (1 - k) * 0.5;
    }
    if (flame.current) {
      flame.current.material.opacity = k * (0.75 + Math.sin(clock.elapsedTime * 2.3) * 0.15);
      flame.current.scale.setScalar(0.4 + k * 1.3);
    }
  });
  return (
    <group position={[0, -0.9, 0]} rotation={[0.18, 0.5, 0]}>
      {[
        [-0.85, -0.85],
        [0.85, -0.85],
        [-0.85, 0.85],
        [0.85, 0.85],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.16, 0.19, 1.1, 24]} />
            <meshStandardMaterial color="#e9e1d4" roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.15, 0]}>
            <boxGeometry args={[0.44, 0.1, 0.44]} />
            <meshStandardMaterial color={BRONZE} metalness={0.85} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <mesh ref={ring} position={[0, 3.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.2, 0.05, 12, 96]} />
        <meshStandardMaterial color={BRONZE} metalness={0.95} roughness={0.25} emissive={BRONZE} emissiveIntensity={0.25} />
      </mesh>
      <sprite ref={flame} position={[0, 0.9, 0]}>
        <spriteMaterial map={glow} color={accent} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

export function Globe({ accent, progress }: CompProps) {
  const N = 195;
  const dots = useRef<THREE.InstancedMesh>(null);
  const band = useRef<THREE.MeshBasicMaterial>(null);
  const group = useRef<THREE.Group>(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const warm = useMemo(() => new THREE.Color("#e0643c"), []);
  const cool = useMemo(() => new THREE.Color(accent), [accent]);
  const on = useMemo(() => new THREE.Color(accent), [accent]);
  const off = useMemo(() => new THREE.Color("#3a3630"), []);
  useFrame(({ clock }) => {
    const k = ease((progress() - 0.05) / 0.6);
    if (group.current) group.current.rotation.y = clock.elapsedTime * 0.12;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      m.makeScale(0.03, 0.03, 0.03).setPosition(Math.cos(a) * 2.05, Math.sin(a * 5) * 0.06, Math.sin(a) * 2.05);
      dots.current?.setMatrixAt(i, m);
      dots.current?.setColorAt(i, i / N < k ? on : off);
    }
    if (dots.current) {
      dots.current.instanceMatrix.needsUpdate = true;
      if (dots.current.instanceColor) dots.current.instanceColor.needsUpdate = true;
    }
    band.current?.color.copy(warm).lerp(cool, k);
  });
  return (
    <group rotation={[0.35, 0, 0.2]}>
      <group ref={group}>
        <mesh>
          <sphereGeometry args={[1.35, 48, 32]} />
          <meshStandardMaterial color="#0d2236" roughness={0.6} metalness={0.1} />
        </mesh>
        <mesh>
          <sphereGeometry args={[1.37, 24, 16]} />
          <meshBasicMaterial color={COSMIC} wireframe transparent opacity={0.18} />
        </mesh>
      </group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.5, 0.025, 8, 128]} />
        <meshBasicMaterial ref={band} color="#e0643c" toneMapped={false} />
      </mesh>
      <instancedMesh ref={dots} args={[undefined, undefined, N]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

function archFrame(r: number, spring: number, t = 0.08) {
  const outer = archPath(0, 0, r + t, spring);
  const s = new THREE.Shape(outer.getPoints(40));
  s.holes.push(archPath(0, 0, r, spring));
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 32 });
}

export function Portal({ accent, progress }: CompProps) {
  const geo = useMemo(() => archFrame(0.95, 1.4), []);
  const flow = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(300 * 3), 3));
    return g;
  }, []);
  const seeds = useMemo(() => {
    const r = mulberry32(2026);
    return Array.from({ length: 300 }, () => [r(), r(), r()]);
  }, []);
  const glow = useGlow();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const speed = 0.2 + progress() * 0.5;
    const pos = flow.attributes.position as THREE.BufferAttribute;
    seeds.forEach(([a, b, c], i) => {
      const life = (t * speed + a) % 1;
      pos.setXYZ(i, (b - 0.5) * 1.6 * (1 - life * 0.5), 0.1 + c * 2.1, -3 + life * 6);
    });
    pos.needsUpdate = true;
  });
  return (
    <group position={[0, -1.1, 0]}>
      <mesh geometry={geo}>
        <meshStandardMaterial color="#f3ede2" emissive={accent} emissiveIntensity={0.8} roughness={0.4} />
      </mesh>
      <points geometry={flow}>
        <pointsMaterial map={glow} size={0.08} color={accent} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <sprite position={[0, 1.3, -0.4]} scale={2.6}>
        <spriteMaterial map={glow} color="#ffffff" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

export function Arches({ accent, progress }: CompProps) {
  const geo = useMemo(() => archFrame(0.38, 0.6, 0.06), []);
  const N = 12;
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);
  const motes = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(200 * 3), 3));
    return g;
  }, []);
  const seeds = useMemo(() => {
    const r = mulberry32(46);
    return Array.from({ length: 200 }, () => [r(), r(), r()]);
  }, []);
  const glow = useGlow();
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const k = ease((progress() - 0.05) / 0.6);
    mats.current.forEach((m, i) => m && (m.emissiveIntensity = i / N < k ? 1.2 : 0.05));
    if (group.current) group.current.rotation.y = t * 0.1;
    const pos = motes.attributes.position as THREE.BufferAttribute;
    seeds.forEach(([a, b, c], i) => {
      const life = (t * 0.12 + a) % 1;
      const ang = b * Math.PI * 2;
      const r = 0.2 + c * 1.6;
      pos.setXYZ(i, Math.cos(ang) * r, -1 + life * 3.2, Math.sin(ang) * r);
    });
    pos.needsUpdate = true;
  });
  return (
    <group position={[0, -0.6, 0]} rotation={[0.3, 0, 0]}>
      <group ref={group}>
        {Array.from({ length: N }, (_, i) => {
          const a = (i / N) * Math.PI * 2;
          return (
            <mesh key={i} geometry={geo} position={[Math.sin(a) * 1.8, -0.5, Math.cos(a) * 1.8]} rotation={[0, a, 0]}>
              <meshStandardMaterial
                ref={(el) => {
                  if (el) mats.current[i] = el;
                }}
                color="#f3ede2"
                emissive={accent}
                emissiveIntensity={0.05}
                roughness={0.5}
              />
            </mesh>
          );
        })}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
        <ringGeometry args={[1.6, 2.0, 96]} />
        <meshStandardMaterial color="#e8dfd0" roughness={0.6} />
      </mesh>
      <points geometry={motes}>
        <pointsMaterial map={glow} size={0.06} color={BRONZE} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}

export function Arrival({ accent, progress }: CompProps) {
  const N = 40;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const r = mulberry32(3);
    return Array.from({ length: N }, () => ({ a: r() * Math.PI * 2, rad: 1.2 + r() * 1.3, y: (r() - 0.5) * 1.4, s: 0.06 + r() * 0.16, sp: 0.1 + r() * 0.25, rot: r() * 6 }));
  }, []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  const glow = useGlow();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const spread = 1 + ease(progress()) * 1.5;
    seeds.forEach((s, i) => {
      const a = s.a + t * s.sp;
      e.set(s.rot + t * 0.5, s.rot + t * 0.3, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(Math.cos(a) * s.rad * spread, s.y * spread, Math.sin(a) * s.rad * spread), q, new THREE.Vector3(s.s * 1.6, s.s, 0.02));
      mesh.current?.setMatrixAt(i, m);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <instancedMesh ref={mesh} args={[undefined, undefined, N]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#141a22" emissive={accent} emissiveIntensity={0.35} roughness={0.15} metalness={0.5} />
      </instancedMesh>
      <mesh>
        <sphereGeometry args={[0.2, 24, 16]} />
        <meshBasicMaterial color="#f4fbff" toneMapped={false} />
      </mesh>
      <sprite scale={2.2}>
        <spriteMaterial map={glow} color="#bfe2ff" transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

export function Restored({ accent, count }: { accent: string; count: number }) {
  const group = useRef<THREE.Group>(null);
  const glow = useGlow();
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = clock.elapsedTime * 0.4;
  });
  return (
    <group>
      <sprite scale={3}>
        <spriteMaterial map={glow} color={accent} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <mesh>
        <sphereGeometry args={[0.24, 24, 16]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <group ref={group} rotation={[0.4, 0, 0]}>
        {Array.from({ length: count }, (_, i) => (
          <mesh key={i} position={[Math.cos((i / count) * Math.PI * 2) * 1.1, 0, Math.sin((i / count) * Math.PI * 2) * 1.1]}>
            <sphereGeometry args={[0.07, 16, 12]} />
            <meshBasicMaterial color={accent} toneMapped={false} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.1, 0.005, 6, 96]} />
          <meshBasicMaterial color={BRONZE} />
        </mesh>
      </group>
    </group>
  );
}
