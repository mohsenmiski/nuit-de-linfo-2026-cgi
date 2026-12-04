"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BRONZE, drawnTexture, makeGlowTexture, mulberry32, roundedRect, sansFont } from "../shared";
import type { CompProps } from "./types";

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function Signal({ accent, progress }: CompProps) {
  const N = 150;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<THREE.Group>(null);
  const seeds = useMemo(() => {
    const rnd = mulberry32(140);
    return Array.from({ length: N }, () => ({ a: rnd() * Math.PI * 2, tilt: (rnd() - 0.5) * 0.9, off: rnd(), sp: 0.15 + rnd() * 0.2, len: 0.08 + rnd() * 0.22 }));
  }, []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const glow = useMemo(() => makeGlowTexture(0.1), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const density = 0.3 + ease(progress() / 0.6) * 0.7;
    seeds.forEach((s, i) => {
      const life = (t * s.sp + s.off) % 1;
      const r = 0.25 + life * 2.3;
      const dir = new THREE.Vector3(Math.cos(s.a), s.tilt, Math.sin(s.a)).normalize();
      q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      const vis = i / N < density ? 1 - life : 0;
      m.compose(dir.multiplyScalar(r), q, new THREE.Vector3(s.len * vis, 0.03 * vis, 0.03 * vis));
      mesh.current?.setMatrixAt(i, m);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
    rings.current?.children.forEach((c, i) => {
      const k = (t * 0.35 + i / 3) % 1;
      c.scale.setScalar(0.3 + k * 2.4);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.4;
    });
  });
  return (
    <group rotation={[0.35, 0, 0]}>
      <instancedMesh ref={mesh} args={[undefined, undefined, N]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </instancedMesh>
      <group ref={rings}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1, 0.006, 6, 96]} />
            <meshBasicMaterial color={BRONZE} transparent opacity={0.3} />
          </mesh>
        ))}
      </group>
      <sprite scale={1.2}>
        <spriteMaterial map={glow} color="#e9f5ff" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

export function Phone({ progress }: CompProps) {
  const W = 0.62;
  const H = 1.16;
  const group = useRef<THREE.Group>(null);
  const body = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(roundedRect(W, H, 0.09), { depth: 0.1, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 16 });
    g.translate(0, 0, -0.05);
    return g;
  }, []);
  const screen = useMemo(
    () =>
      drawnTexture(320, 480, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#0b1c33");
        g.addColorStop(1, "#1d3f6b");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.font = `600 13px ${sansFont()}`;
        ctx.textAlign = "center";
        ctx.fillText("9:41", w / 2, 15);
        const hues = [205, 140, 35, 0, 280, 190, 55, 120, 330, 20, 250, 170, 90, 300, 10, 60];
        for (let i = 0; i < 16; i++) {
          const x = 22 + (i % 4) * 72;
          const y = 40 + Math.floor(i / 4) * 86;
          ctx.fillStyle = `hsl(${hues[i]} 55% 52%)`;
          ctx.beginPath();
          ctx.roundRect(x, y, 56, 56, 12);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.fillRect(x, y, 56, 26);
        }
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(0, h - 92, w, 92);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = `hsl(${[120, 205, 35, 15][i]} 55% 50%)`;
          ctx.beginPath();
          ctx.roundRect(22 + i * 72, h - 78, 56, 56, 12);
          ctx.fill();
        }
      }),
    [],
  );
  useFrame(({ clock }) => {
    const p = progress();
    const turn = ease((p - 0.35) / 0.3) * Math.PI;
    if (group.current) {
      group.current.rotation.y = -0.35 + turn + Math.sin(clock.elapsedTime * 0.5) * 0.12;
      group.current.rotation.x = 0.08 + Math.sin(clock.elapsedTime * 0.4) * 0.04;
    }
  });
  return (
    <group ref={group} scale={2.1} position={[0, 0.1, 0]}>
      <mesh geometry={body}>
        <meshStandardMaterial color="#c6c9ce" metalness={1} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0, 0.0625]}>
        <shapeGeometry args={[roundedRect(W - 0.02, H - 0.02, 0.08)]} />
        <meshStandardMaterial color="#050505" roughness={0.06} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.02, 0.064]}>
        <planeGeometry args={[0.46, 0.69]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.47, 0.064]}>
        <ringGeometry args={[0.035, 0.045, 32]} />
        <meshBasicMaterial color="#3a3a3a" />
      </mesh>
      <mesh position={[0, 0.46, 0.064]}>
        <planeGeometry args={[0.1, 0.012]} />
        <meshBasicMaterial color="#222" />
      </mesh>
      <mesh position={[0, -0.47, -0.0625]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[W - 0.01, 0.2]} />
        <meshStandardMaterial color="#0d0d0d" roughness={0.5} />
      </mesh>
      <mesh position={[0.2, 0.48, -0.064]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[0.025, 24]} />
        <meshStandardMaterial color="#111" roughness={0.1} />
      </mesh>
    </group>
  );
}

export function GoBoard({ accent, progress }: CompProps) {
  const S = 2.6;
  const grid = useMemo(
    () =>
      drawnTexture(512, 512, (ctx, w) => {
        ctx.fillStyle = "#6b4a28";
        ctx.fillRect(0, 0, w, w);
        ctx.strokeStyle = "rgba(20,12,4,0.85)";
        ctx.lineWidth = 1.5;
        const step = (w - 40) / 18;
        for (let i = 0; i < 19; i++) {
          ctx.beginPath();
          ctx.moveTo(20, 20 + i * step);
          ctx.lineTo(w - 20, 20 + i * step);
          ctx.moveTo(20 + i * step, 20);
          ctx.lineTo(20 + i * step, w - 20);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(20,12,4,0.9)";
        [3, 9, 15].forEach((a) => [3, 9, 15].forEach((b) => ctx.fillRect(20 + a * step - 3, 20 + b * step - 3, 6, 6)));
      }),
    [],
  );
  const stones = useMemo(() => {
    const rnd = mulberry32(37);
    const used = new Set<string>();
    const out: { x: number; y: number; black: boolean }[] = [];
    while (out.length < 70) {
      const x = Math.floor(rnd() * 19);
      const y = Math.floor(rnd() * 19);
      const k = `${x},${y}`;
      if (used.has(k) || (x === 4 && y === 14)) continue;
      used.add(k);
      out.push({ x, y, black: out.length % 2 === 0 });
    }
    return out;
  }, []);
  const black = useRef<THREE.InstancedMesh>(null);
  const white = useRef<THREE.InstancedMesh>(null);
  const special = useRef<THREE.Group>(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const step = (S - (40 / 512) * S) / 18;
  const at = (i: number) => -S / 2 + (20 / 512) * S + i * step;
  useFrame(({ clock }) => {
    const k = ease((progress() - 0.05) / 0.55);
    let b = 0;
    let w = 0;
    stones.forEach((s, i) => {
      const show = i / stones.length < k ? 1 : 0;
      m.makeScale(0.06 * show, 0.03 * show, 0.06 * show).setPosition(at(s.x), 0.09, at(s.y));
      if (s.black) black.current?.setMatrixAt(b++, m);
      else white.current?.setMatrixAt(w++, m);
    });
    if (black.current) black.current.instanceMatrix.needsUpdate = true;
    if (white.current) white.current.instanceMatrix.needsUpdate = true;
    if (special.current) {
      const s = k > 0.85 ? 1 : 0;
      special.current.scale.setScalar(Math.max(0.001, s));
      special.current.children[1].scale.setScalar(1 + Math.sin(clock.elapsedTime * 3) * 0.15);
    }
  });
  return (
    <group rotation={[0.85, -0.35, 0]}>
      <mesh>
        <boxGeometry args={[S, 0.14, S]} />
        <meshStandardMaterial color="#5b3f22" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.071, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[S, S]} />
        <meshStandardMaterial map={grid} roughness={0.55} />
      </mesh>
      <instancedMesh ref={black} args={[undefined, undefined, 35]}>
        <sphereGeometry args={[1, 16, 10]} />
        <meshStandardMaterial color="#101010" roughness={0.25} />
      </instancedMesh>
      <instancedMesh ref={white} args={[undefined, undefined, 35]}>
        <sphereGeometry args={[1, 16, 10]} />
        <meshStandardMaterial color="#efece6" roughness={0.3} />
      </instancedMesh>
      <group ref={special} position={[at(4), 0.09, at(14)]}>
        <mesh scale={[0.06, 0.03, 0.06]}>
          <sphereGeometry args={[1, 16, 10]} />
          <meshStandardMaterial color="#101010" roughness={0.25} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.085, 0.1, 32]} />
          <meshBasicMaterial color={accent} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

export function Network({ accent, progress, seed = 1 }: CompProps & { seed?: number }) {
  const layers = [6, 9, 9, 6];
  const { nodes, edges, lines } = useMemo(() => {
    const rnd = mulberry32(seed);
    const nodes: THREE.Vector3[][] = layers.map((n, li) =>
      Array.from({ length: n }, (_, i) => new THREE.Vector3((li - 1.5) * 1.25, (i - (n - 1) / 2) * 0.36, (rnd() - 0.5) * 0.9)),
    );
    const edges: [THREE.Vector3, THREE.Vector3][] = [];
    for (let l = 0; l < layers.length - 1; l++) for (const a of nodes[l]) for (const b of nodes[l + 1]) if (rnd() < 0.55) edges.push([a, b]);
    const pts = edges.flatMap(([a, b]) => [a, b]);
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.18 }));
    return { nodes, edges, lines };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accent, seed]);
  const pulses = useRef<THREE.Points>(null);
  const pulseGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(80 * 3), 3));
    return g;
  }, []);
  const pulseSeeds = useMemo(() => {
    const rnd = mulberry32(seed + 9);
    return Array.from({ length: 80 }, () => ({ e: Math.floor(rnd() * edges.length), off: rnd() }));
  }, [edges.length, seed]);
  const glow = useMemo(() => makeGlowTexture(0.1), []);
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const rate = 0.25 + ease(progress() / 0.6) * 0.9;
    const pos = pulseGeo.attributes.position as THREE.BufferAttribute;
    pulseSeeds.forEach((s, i) => {
      const k = (t * rate + s.off) % 1;
      const [a, b] = edges[(s.e + Math.floor(t * rate + s.off)) % edges.length];
      pos.setXYZ(i, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
    });
    pos.needsUpdate = true;
    if (group.current) group.current.rotation.y = Math.sin(t * 0.2) * 0.35 - 0.2;
  });
  return (
    <group ref={group}>
      <primitive object={lines} />
      {nodes.flat().map((n, i) => (
        <mesh key={i} position={n}>
          <sphereGeometry args={[0.05, 12, 8]} />
          <meshStandardMaterial color="#e8f1f8" emissive={i % 5 ? accent : BRONZE} emissiveIntensity={0.9} />
        </mesh>
      ))}
      <points ref={pulses} geometry={pulseGeo}>
        <pointsMaterial map={glow} size={0.16} color="#ffffff" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}
