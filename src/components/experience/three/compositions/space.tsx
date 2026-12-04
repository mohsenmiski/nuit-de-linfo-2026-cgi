"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BRONZE, drawnTexture, makeGlowTexture, mulberry32 } from "../shared";
import type { CompProps } from "./types";

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

function useGlow() {
  return useMemo(() => makeGlowTexture(0.12), []);
}

function ellipse(a: number, b: number, n = 128) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(t) * a, 0, Math.sin(t) * b));
  }
  return pts;
}

export function Orbit({ accent, progress }: CompProps) {
  const glow = useGlow();
  const radii = [0.45, 0.68, 0.9, 1.12, 1.45, 1.72, 1.98, 2.2];
  const planets = useRef<THREE.Group>(null);
  const pluto = useRef<THREE.Mesh>(null);
  const plutoMat = useRef<THREE.MeshStandardMaterial>(null);
  const lines = useMemo(() => {
    const solid = radii.map((r) => new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ellipse(r, r)), new THREE.LineBasicMaterial({ color: BRONZE, transparent: true, opacity: 0.35 })));
    const p = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ellipse(2.55, 2.2)), new THREE.LineDashedMaterial({ color: accent, dashSize: 0.08, gapSize: 0.06 }));
    p.computeLineDistances();
    p.position.x = 0.5;
    p.rotation.z = 0.3;
    return { solid, pluto: p };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accent]);
  const col = useMemo(() => ({ a: new THREE.Color(BRONZE), b: new THREE.Color(accent) }), [accent]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = progress();
    planets.current?.children.forEach((c, i) => {
      const a = t * (0.9 / Math.sqrt(radii[i])) * 0.5 + i * 1.7;
      c.position.set(Math.cos(a) * radii[i], 0, Math.sin(a) * radii[i]);
    });
    if (pluto.current) {
      const a = t * 0.12;
      const v = new THREE.Vector3(Math.cos(a) * 2.55, 0, Math.sin(a) * 2.2).applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.3);
      pluto.current.position.set(v.x + 0.5, v.y, v.z);
    }
    const k = ease((p - 0.25) / 0.35);
    (lines.pluto.material as THREE.LineDashedMaterial).color.copy(col.a).lerp(col.b, k);
    if (plutoMat.current) plutoMat.current.emissive.copy(col.a).lerp(col.b, k);
  });

  return (
    <group rotation={[0.5, 0, 0.08]} scale={0.95}>
      <mesh>
        <sphereGeometry args={[0.2, 24, 16]} />
        <meshBasicMaterial color="#ffe2a8" toneMapped={false} />
      </mesh>
      <sprite scale={1.6}>
        <spriteMaterial map={glow} color="#ffcf80" transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {lines.solid.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
      <primitive object={lines.pluto} />
      <group ref={planets}>
        {radii.map((r, i) => (
          <mesh key={r}>
            <sphereGeometry args={[i < 4 ? 0.05 : 0.11 - (i - 4) * 0.012, 16, 12]} />
            <meshStandardMaterial color={i === 2 ? "#5d9bd6" : "#cbb89a"} roughness={0.6} />
          </mesh>
        ))}
      </group>
      <mesh ref={pluto}>
        <sphereGeometry args={[0.04, 12, 10]} />
        <meshStandardMaterial ref={plutoMat} color="#d9cdbd" emissive={BRONZE} emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

export function Transit({ accent, progress }: CompProps) {
  const glow = useGlow();
  const planet = useRef<THREE.Mesh>(null);
  const curve = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(160 * 3), 3));
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: accent }));
  }, [accent]);
  const history = useRef<number[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const period = 6;
    const ph = ((t % period) / period) * 2 - 1; // -1..1
    const x = ph * 2.2;
    if (planet.current) planet.current.position.set(x, 0.05, 1.05);
    const covered = Math.abs(x) < 0.82 ? 1 - Math.pow(Math.abs(x) / 0.82, 2) * 0.25 : 0;
    const flux = 1 - covered * 0.16 * (0.6 + progress() * 0.4);
    history.current.push(flux);
    if (history.current.length > 160) history.current.shift();
    const pos = curve.geometry.attributes.position as THREE.BufferAttribute;
    history.current.forEach((f, i) => pos.setXYZ(i, -2 + (i / 159) * 4, -1.55 + (f - 1) * 3, 0));
    curve.geometry.setDrawRange(0, history.current.length);
    pos.needsUpdate = true;
  });

  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.8, 48, 32]} />
        <meshBasicMaterial color="#ffd7a0" toneMapped={false} />
      </mesh>
      <sprite scale={3.4}>
        <spriteMaterial map={glow} color="#ffb766" transparent opacity={0.65} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <mesh ref={planet}>
        <sphereGeometry args={[0.13, 24, 16]} />
        <meshBasicMaterial color="#050505" />
      </mesh>
      <primitive object={curve} />
      <mesh position={[0, -1.55, -0.01]}>
        <planeGeometry args={[4.1, 0.005]} />
        <meshBasicMaterial color={BRONZE} transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

function bumpyRock(seed: number, detail = 5) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const rnd = mulberry32(seed);
  const craters = Array.from({ length: 26 }, () => ({
    c: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
    r: 0.06 + rnd() * 0.2,
  }));
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let h = 0;
    for (const cr of craters) {
      const d = v.distanceTo(cr.c) / cr.r;
      if (d < 1) h -= (1 - d * d) * cr.r * 0.25;
      else if (d < 1.3) h += (1.3 - d) * cr.r * 0.12;
    }
    h += Math.sin(v.x * 9 + seed) * Math.cos(v.y * 7) * 0.01;
    v.multiplyScalar(1 + h);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function Comet({ accent, progress }: CompProps) {
  const glow = useGlow();
  const geo = useMemo(() => {
    const g = bumpyRock(67, 4);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const neck = 1 - 0.35 * Math.exp(-x * x * 8);
      p.setY(i, p.getY(i) * neck);
      p.setZ(i, p.getZ(i) * neck);
      p.setX(i, x * 1.5);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const lander = useRef<THREE.Group>(null);
  const jets = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(200 * 3), 3));
    return g;
  }, []);
  const seeds = useMemo(() => {
    const rnd = mulberry32(9);
    return Array.from({ length: 200 }, () => [rnd(), rnd(), rnd()]);
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = progress();
    const k = THREE.MathUtils.clamp((p - 0.05) / 0.6, 0, 1);
    let y = 0;
    if (k < 0.5) y = 2.2 * (1 - k / 0.5);
    else if (k < 0.75) y = Math.sin(((k - 0.5) / 0.25) * Math.PI) * 0.5;
    else if (k < 0.9) y = Math.sin(((k - 0.75) / 0.15) * Math.PI) * 0.15;
    if (lander.current) {
      lander.current.position.set(0.7 + (1 - k) * 0.3, 0.62 + y, 0.25);
      lander.current.rotation.z = (1 - k) * 0.4 + Math.sin(t * 2) * 0.03 * (1 - k);
    }
    const pos = jets.attributes.position as THREE.BufferAttribute;
    seeds.forEach(([a, b, c], i) => {
      const life = (t * 0.25 + a) % 1;
      pos.setXYZ(i, -0.9 + (b - 0.5) * 0.5 - life * 1.4, 0.4 + life * 2.2 + (c - 0.5) * life, (c - 0.5) * 0.6 * (1 + life));
    });
    pos.needsUpdate = true;
  });

  return (
    <group rotation={[0.2, -0.4, 0]} scale={0.9}>
      <mesh geometry={geo}>
        <meshStandardMaterial color="#3a3835" roughness={1} />
      </mesh>
      <points geometry={jets}>
        <pointsMaterial map={glow} size={0.12} color="#cfe2f0" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <group ref={lander}>
        <mesh>
          <boxGeometry args={[0.16, 0.12, 0.16]} />
          <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.15, 0.01, 0.15]} />
          <meshStandardMaterial color="#1c2a4a" emissive={accent} emissiveIntensity={0.3} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[Math.cos((i / 3) * Math.PI * 2) * 0.12, -0.1, Math.sin((i / 3) * Math.PI * 2) * 0.12]} rotation={[0, 0, Math.cos((i / 3) * Math.PI * 2) * 0.5]}>
            <cylinderGeometry args={[0.006, 0.006, 0.14, 4]} />
            <meshStandardMaterial color="#d0d0d0" metalness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function BlackHole({ progress }: CompProps) {
  const glow = useGlow();
  const ring = useMemo(
    () =>
      drawnTexture(512, 512, (ctx, w, h) => {
        const img = ctx.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const dx = (x - w / 2) / (w / 2);
            const dy = (y - h / 2) / (h / 2);
            const r = Math.hypot(dx, dy);
            const a = Math.atan2(dy, dx);
            const ringV = Math.exp(-Math.pow((r - 0.5) / 0.09, 2));
            const beaming = 0.55 + 0.45 * Math.sin(a); // brighter at the bottom
            const v = ringV * beaming * (0.85 + 0.15 * Math.sin(a * 7 + r * 20));
            const i = (y * w + x) * 4;
            img.data[i] = 255;
            img.data[i + 1] = 150 + 90 * v;
            img.data[i + 2] = 60 + 80 * v;
            img.data[i + 3] = Math.min(255, v * 300);
          }
        ctx.putImageData(img, 0, 0);
      }),
    [],
  );
  const disc = useRef<THREE.Mesh>(null);
  const shadow = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const p = progress();
    if (disc.current) {
      disc.current.rotation.z = clock.elapsedTime * 0.05;
      (disc.current.material as THREE.MeshBasicMaterial).opacity = 0.35 + ease(p / 0.5) * 0.65;
      disc.current.scale.setScalar(4.2 - ease(p / 0.5) * 0.8);
    }
    if (shadow.current) shadow.current.scale.setScalar(0.5 + ease(p / 0.5) * 0.35);
  });
  return (
    <group>
      <sprite scale={5}>
        <spriteMaterial map={glow} color="#ff8a3a" transparent opacity={0.25} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <mesh ref={disc}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={ring} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh ref={shadow} position={[0, 0, 0.01]}>
        <circleGeometry args={[1, 64]} />
        <meshBasicMaterial color="#000000" />
      </mesh>
    </group>
  );
}

export function Mirror({ progress }: CompProps) {
  const R = 0.3;
  const hexes = useMemo(() => {
    const out: { x: number; y: number; wing: -1 | 0 | 1 }[] = [];
    const w = Math.sqrt(3) * R;
    for (let q = -2; q <= 2; q++)
      for (let r = -2; r <= 2; r++) {
        const s = -q - r;
        if (Math.abs(s) > 2 || (q === 0 && r === 0)) continue;
        const x = w * (q + r / 2);
        const y = 1.5 * R * r;
        const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
        if (ring === 2 && Math.abs(q) === 2 && Math.abs(r) === 0) continue;
        out.push({ x, y, wing: x < -w * 1.4 ? -1 : x > w * 1.4 ? 1 : 0 });
      }
    return out.slice(0, 18);
  }, []);
  const wings = useRef<THREE.Group[]>([]);
  useFrame(() => {
    const k = ease((progress() - 0.05) / 0.45);
    wings.current.forEach((g, i) => g && (g.rotation.y = (i ? -1 : 1) * (1 - k) * 1.5));
  });
  const gold = <meshStandardMaterial color="#d8a93c" metalness={1} roughness={0.16} envMapIntensity={1.6} />;
  const hex = (h: { x: number; y: number }, i: number, ox = 0) => (
    <mesh key={i} position={[h.x - ox, h.y, 0]} rotation={[Math.PI / 2, 0, Math.PI / 6]}>
      <cylinderGeometry args={[R * 0.97, R * 0.97, 0.04, 6]} />
      {gold}
    </mesh>
  );
  const pivot = Math.sqrt(3) * R * 1.2;
  return (
    <group rotation={[-0.25, 0.35, 0]} position={[0, 0.35, 0]}>
      {hexes.filter((h) => h.wing === 0).map((h, i) => hex(h, i))}
      {[-1, 1].map((side, k) => (
        <group
          key={side}
          position={[side * pivot, 0, 0]}
          ref={(el) => {
            if (el) wings.current[k] = el;
          }}
        >
          {hexes.filter((h) => h.wing === side).map((h, i) => hex(h, i, side * pivot))}
        </group>
      ))}
      <mesh position={[0, 0, 1.3]}>
        <cylinderGeometry args={[0.12, 0.12, 0.03, 16]} />
        <meshStandardMaterial color="#d8a93c" metalness={1} roughness={0.2} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
        const from = new THREE.Vector3(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0);
        const to = new THREE.Vector3(0, 0, 1.3);
        const mid = from.clone().add(to).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
        return (
          <mesh key={i} position={mid} quaternion={q}>
            <cylinderGeometry args={[0.008, 0.008, from.distanceTo(to), 4]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        );
      })}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[0, -1.2 - i * 0.06, -0.4]} rotation={[-Math.PI / 2 + 0.15, 0, Math.PI / 4]} scale={[1, 0.62, 1]}>
          <planeGeometry args={[2.8 - i * 0.12, 2.8 - i * 0.12]} />
          <meshStandardMaterial color="#c7b6e6" metalness={0.9} roughness={0.25} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

export function Moon({ accent, progress }: CompProps) {
  const geo = useMemo(() => bumpyRock(23, 5), []);
  const group = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.Sprite>(null);
  const glow = useGlow();
  useFrame(({ clock }) => {
    const p = progress();
    if (group.current) group.current.rotation.x = -1.15 + ease(p / 0.6) * 0.45;
    if (beacon.current) beacon.current.material.opacity = 0.5 + Math.sin(clock.elapsedTime * 3) * 0.4;
  });
  return (
    <group ref={group} scale={1.5}>
      <mesh geometry={geo}>
        <meshStandardMaterial color="#9a958d" roughness={1} />
      </mesh>
      <group position={[0.12, -0.97, 0.18]} rotation={[Math.PI, 0, 0]} scale={0.6}>
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[0.1, 0.08, 0.1]} />
          <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.35} />
        </mesh>
        <sprite ref={beacon} position={[0, 0.16, 0]} scale={0.25}>
          <spriteMaterial map={glow} color={accent} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      </group>
      <pointLight color="#fff1dc" intensity={30} distance={8} position={[2.5, 0.5, 2]} />
    </group>
  );
}
