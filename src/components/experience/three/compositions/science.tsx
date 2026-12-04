"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BRONZE, makeGlowTexture, mulberry32 } from "../shared";
import type { CompProps } from "./types";

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const glowTex = () => makeGlowTexture(0.12);

function Glow({ color, scale = 1, opacity = 0.8, position = [0, 0, 0] as [number, number, number] }: { color: THREE.ColorRepresentation; scale?: number; opacity?: number; position?: [number, number, number] }) {
  const tex = useMemo(() => glowTex(), []);
  return (
    <sprite scale={scale} position={position}>
      <spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

export function Helix({ accent, progress, variant }: CompProps & { variant: "assemble" | "cut" }) {
  const N = 44;
  const group = useRef<THREE.Group>(null);
  const beads = useRef<THREE.InstancedMesh>(null);
  const rungs = useRef<THREE.InstancedMesh>(null);
  const blades = useRef<THREE.Group>(null);
  const cutGlow = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => glowTex(), []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const colors = useMemo(() => {
    const c1 = new THREE.Color(accent);
    const c2 = new THREE.Color(BRONZE);
    return Array.from({ length: N }, (_, i) => (i % 2 ? c1 : c2));
  }, [accent]);

  useFrame(({ clock }) => {
    const p = progress();
    const t = clock.elapsedTime;
    if (group.current) group.current.rotation.y = t * 0.35;
    const built = variant === "assemble" ? Math.floor(ease(p * 1.3) * N) : N;
    const cut = variant === "cut" ? ease((p - 0.35) / 0.3) : 0;
    const mid = N / 2;
    for (let i = 0; i < N; i++) {
      const y = (i - mid) * 0.085;
      const th = i * 0.42;
      const shift = variant === "cut" && i >= mid ? cut * 0.35 : 0;
      a.set(Math.cos(th) * 0.55, y + shift, Math.sin(th) * 0.55);
      b.set(Math.cos(th + Math.PI) * 0.55, y + shift, Math.sin(th + Math.PI) * 0.55);
      const vis = i < built ? 1 : 0;
      m.compose(a, q.identity(), new THREE.Vector3().setScalar(0.09 * vis));
      beads.current?.setMatrixAt(i * 2, m);
      m.compose(b, q, new THREE.Vector3().setScalar(0.09 * vis));
      beads.current?.setMatrixAt(i * 2 + 1, m);
      const gap = variant === "cut" && Math.abs(i - mid + 0.5) < 1.2 && cut > 0.5;
      const len = a.distanceTo(b);
      const mid3 = a.clone().add(b).multiplyScalar(0.5);
      q.setFromUnitVectors(up, b.clone().sub(a).normalize());
      m.compose(mid3, q, new THREE.Vector3(1, len * (gap ? 0 : vis), 1));
      rungs.current?.setMatrixAt(i, m);
      rungs.current?.setColorAt(i, colors[i]);
      q.identity();
    }
    if (beads.current) beads.current.instanceMatrix.needsUpdate = true;
    if (rungs.current) {
      rungs.current.instanceMatrix.needsUpdate = true;
      if (rungs.current.instanceColor) rungs.current.instanceColor.needsUpdate = true;
    }
    if (blades.current) {
      const close = ease((p - 0.15) / 0.25);
      blades.current.children[0].rotation.z = 0.6 - close * 0.6;
      blades.current.children[1].rotation.z = -0.6 + close * 0.6;
      blades.current.visible = variant === "cut" && p < 0.75;
    }
    if (cutGlow.current) cutGlow.current.material.opacity = variant === "cut" ? Math.sin(Math.min(1, cut) * Math.PI) * 0.9 : 0;
  });

  return (
    <group>
      <group ref={group}>
        <instancedMesh ref={beads} args={[undefined, undefined, N * 2]}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#e9eef2" emissive={accent} emissiveIntensity={0.5} roughness={0.25} metalness={0.2} />
        </instancedMesh>
        <instancedMesh ref={rungs} args={[undefined, undefined, N]}>
          <cylinderGeometry args={[0.018, 0.018, 1, 6]} />
          <meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.35} roughness={0.4} />
        </instancedMesh>
      </group>
      {variant === "cut" && (
        <>
          <group ref={blades} position={[0.9, 0, 0.3]}>
            {[0, 1].map((k) => (
              <mesh key={k}>
                <boxGeometry args={[1.1, 0.04, 0.02]} />
                <meshStandardMaterial color={BRONZE} metalness={0.9} roughness={0.25} emissive={BRONZE} emissiveIntensity={0.3} />
              </mesh>
            ))}
          </group>
          <sprite ref={cutGlow} scale={1.4}>
            <spriteMaterial map={tex} color={accent} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
        </>
      )}
    </group>
  );
}

export function Collider({ accent, progress }: CompProps) {
  const R = 2;
  const COUNT = 140;
  const beams = useRef<THREE.Points>(null);
  const flash = useRef<THREE.Sprite>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 2 * 3), 3));
    const col = new Float32Array(COUNT * 2 * 3);
    const c1 = new THREE.Color(accent);
    const c2 = new THREE.Color("#ffffff");
    for (let i = 0; i < COUNT * 2; i++) (i < COUNT ? c1 : c2).toArray(col, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [accent]);
  const tex = useMemo(() => glowTex(), []);
  const magnets = useMemo(() => Array.from({ length: 28 }, (_, i) => (i / 28) * Math.PI * 2), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = progress();
    const speed = 0.4 + p * 2.2;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < COUNT; i++) {
      const th = (i / COUNT) * Math.PI * 2 * 0.3 + t * speed;
      pos.setXYZ(i, Math.cos(th) * (R + 0.03), 0.03, Math.sin(th) * (R + 0.03));
      const th2 = (i / COUNT) * Math.PI * 2 * 0.3 - t * speed + 2;
      pos.setXYZ(COUNT + i, Math.cos(th2) * (R - 0.03), -0.03, Math.sin(th2) * (R - 0.03));
    }
    pos.needsUpdate = true;
    if (flash.current) {
      const f = p > 0.45 ? Math.pow(Math.max(0, Math.sin(t * 2.2)), 16) : 0;
      flash.current.material.opacity = f;
      flash.current.scale.setScalar(0.4 + f * 1.4);
    }
  });

  return (
    <group rotation={[0.55, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R, 0.07, 12, 160]} />
        <meshStandardMaterial color="#9aa3ad" metalness={0.9} roughness={0.3} />
      </mesh>
      {magnets.map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * R, 0, Math.sin(a) * R]} rotation={[0, -a, 0]}>
          <boxGeometry args={[0.12, 0.2, 0.32]} />
          <meshStandardMaterial color="#1f4f8f" metalness={0.5} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[R, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.36, 0.36, 0.5, 24, 1, true]} />
        <meshStandardMaterial color={BRONZE} metalness={0.8} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <points ref={beams} geometry={geo}>
        <pointsMaterial map={tex} size={0.12} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <sprite ref={flash} position={[R, 0, 0]}>
        <spriteMaterial map={tex} color="#fff6e0" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

export function Burst({ accent, progress }: CompProps) {
  const lines = useMemo(() => {
    const rnd = mulberry32(42);
    const tracks: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 34; k++) {
      const pts: THREE.Vector3[] = [];
      const dir = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      const curl = (rnd() - 0.5) * 3;
      const len = 0.8 + rnd() * 1.4;
      for (let i = 0; i <= 40; i++) {
        const s = (i / 40) * len;
        const v = dir.clone().multiplyScalar(s);
        v.applyAxisAngle(new THREE.Vector3(0, 0, 1), curl * s * 0.6);
        pts.push(v);
      }
      tracks.push(new THREE.BufferGeometry().setFromPoints(pts));
    }
    const photon = (d: THREE.Vector3) => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), d.clone().multiplyScalar(2.6)]);
    const photons = [photon(new THREE.Vector3(1, 0.35, 0.2).normalize()), photon(new THREE.Vector3(-1, -0.3, -0.25).normalize())];
    return {
      tracks: tracks.map((g, i) => new THREE.Line(g, new THREE.LineBasicMaterial({ color: i % 3 ? "#ffd38a" : accent, transparent: true, opacity: 0.85 }))),
      photons: photons.map((g) => new THREE.Line(g, new THREE.LineBasicMaterial({ color: "#9dffb0" }))),
    };
  }, [accent]);
  const core = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => glowTex(), []);

  useFrame(({ clock }) => {
    const p = progress();
    const k = ease((p - 0.05) / 0.5);
    lines.tracks.forEach((l) => l.geometry.setDrawRange(0, Math.floor(41 * k)));
    lines.photons.forEach((l) => l.geometry.setDrawRange(0, k > 0.2 ? 2 : 0));
    if (core.current) core.current.material.opacity = 0.4 + Math.sin(clock.elapsedTime * 3) * 0.15 + (1 - k) * 0.5;
  });

  return (
    <group rotation={[0.3, -0.5, 0]}>
      {[0.6, 1.1, 1.6, 2.1].map((r, i) => (
        <mesh key={r} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[r, r, 2.4 + i * 0.4, 48, 1, true]} />
          <meshBasicMaterial color={i % 2 ? accent : BRONZE} transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      {lines.tracks.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
      {lines.photons.map((l, i) => (
        <primitive key={`p${i}`} object={l} />
      ))}
      <sprite ref={core} scale={0.9}>
        <spriteMaterial map={tex} color="#fff3d6" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

export function Spacetime({ accent, progress }: CompProps) {
  const geo = useMemo(() => new THREE.PlaneGeometry(6, 6, 70, 70).rotateX(-Math.PI / 2), []);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo]);
  const holes = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => glowTex(), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = progress();
    const inspiral = ease(p / 0.8);
    const sep = 0.9 * (1 - inspiral) + 0.02;
    const w = 1.5 + inspiral * 9;
    const ang = t * w;
    const h1 = new THREE.Vector2(Math.cos(ang) * sep, Math.sin(ang) * sep);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const amp = 0.05 + inspiral * 0.22;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      const r = Math.hypot(x, z);
      const d1 = Math.hypot(x - h1.x, z - h1.y);
      const d2 = Math.hypot(x + h1.x, z + h1.y);
      const well = -0.35 / (d1 + 0.35) - 0.35 / (d2 + 0.35);
      const wave = (Math.sin(r * 5 - t * w * 0.6 * 2 + Math.atan2(z, x) * 2) * amp) / (1 + r * 0.6);
      pos.setY(i, well * 0.6 + wave);
    }
    pos.needsUpdate = true;
    if (holes.current) {
      holes.current.children[0].position.set(h1.x, -0.32, h1.y);
      holes.current.children[1].position.set(-h1.x, -0.32, -h1.y);
      holes.current.visible = p < 0.82;
    }
    if (flash.current) {
      const f = Math.max(0, 1 - Math.abs(p - 0.84) * 8);
      flash.current.material.opacity = f;
      flash.current.scale.setScalar(0.5 + f * 3);
    }
  });

  return (
    <group rotation={[0.42, 0, 0]} position={[0, -0.2, 0]}>
      <mesh geometry={geo}>
        <meshBasicMaterial color={accent} wireframe transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <group ref={holes}>
        {[0, 1].map((k) => (
          <mesh key={k}>
            <sphereGeometry args={[0.13, 20, 14]} />
            <meshBasicMaterial color="#000000" />
          </mesh>
        ))}
      </group>
      <sprite ref={flash} position={[0, -0.25, 0]}>
        <spriteMaterial map={tex} color="#ffffff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

export function Capsule({ accent, progress }: CompProps) {
  const N = 320;
  const shell = useRef<THREE.InstancedMesh>(null);
  const strand = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160;
      pts.push(new THREE.Vector3(Math.sin(t * 19) * 0.45 * Math.sin(t * Math.PI), (t - 0.5) * 1.3, Math.cos(t * 23) * 0.45 * Math.sin(t * Math.PI)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.022, 6);
  }, []);
  const dirs = useMemo(() => {
    const out: THREE.Vector3[] = [];
    const g = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      out.push(new THREE.Vector3(Math.cos(g * i) * r, y, Math.sin(g * i) * r));
    }
    return out;
  }, []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const group = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const p = progress();
    const open = ease((p - 0.45) / 0.4);
    if (group.current) group.current.rotation.y = clock.elapsedTime * 0.2;
    dirs.forEach((d, i) => {
      const lift = d.y > 0.2 ? open * (d.y - 0.2) * 2.2 : 0;
      const r = 1.15 + lift;
      m.makeScale(0.07, 0.07, 0.07).setPosition(d.x * r, d.y * r + lift * 0.4, d.z * r);
      shell.current?.setMatrixAt(i, m);
    });
    if (shell.current) shell.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group}>
      <instancedMesh ref={shell} args={[undefined, undefined, N]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#f1e6d2" roughness={0.35} emissive={BRONZE} emissiveIntensity={0.12} />
      </instancedMesh>
      <mesh geometry={strand}>
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.4} roughness={0.3} />
      </mesh>
      <Glow color={accent} scale={2.2} opacity={0.25} />
    </group>
  );
}

export function Protein({ accent, progress, seed = 5 }: CompProps & { seed?: number }) {
  const N = 72;
  const beads = useRef<THREE.InstancedMesh>(null);
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.7 }));
  }, [accent]);
  const { straight, folded } = useMemo(() => {
    const rnd = mulberry32(seed);
    const straight: THREE.Vector3[] = [];
    const folded: THREE.Vector3[] = [];
    const p = new THREE.Vector3();
    const dir = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < N; i++) {
      straight.push(new THREE.Vector3((i / (N - 1) - 0.5) * 5, Math.sin(i * 0.5) * 0.08, 0));
      if (i % 12 < 8) dir.applyAxisAngle(new THREE.Vector3(0, 1, 0.3).normalize(), 1.6);
      else dir.applyAxisAngle(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.9);
      p.addScaledVector(dir, 0.22);
      if (p.length() > 1.1) p.multiplyScalar(0.9);
      folded.push(p.clone());
    }
    const c = folded.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(N);
    folded.forEach((v) => v.sub(c));
    return { straight, folded };
  }, [seed]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const colorsSet = useRef(false);
  const group = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const k = ease((progress() - 0.08) / 0.55);
    const pos = line.geometry.attributes.position as THREE.BufferAttribute;
    if (group.current) group.current.rotation.y = clock.elapsedTime * 0.25;
    for (let i = 0; i < N; i++) {
      const local = THREE.MathUtils.clamp(k * 1.6 - Math.abs(i / N - 0.5) * 0.6, 0, 1);
      tmp.lerpVectors(straight[i], folded[i], ease(local));
      m.makeScale(0.075, 0.075, 0.075).setPosition(tmp);
      beads.current?.setMatrixAt(i, m);
      pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
      if (!colorsSet.current) beads.current?.setColorAt(i, new THREE.Color(accent).lerp(new THREE.Color(BRONZE), i / N));
    }
    colorsSet.current = true;
    pos.needsUpdate = true;
    if (beads.current) {
      beads.current.instanceMatrix.needsUpdate = true;
      if (beads.current.instanceColor) beads.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group ref={group}>
      <primitive object={line} />
      <instancedMesh ref={beads} args={[undefined, undefined, N]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial roughness={0.3} emissive="#ffffff" emissiveIntensity={0.15} />
      </instancedMesh>
    </group>
  );
}

export function Fusion({ accent, progress }: CompProps) {
  const beams = useMemo(() => {
    const out: { pos: THREE.Vector3; quat: THREE.Quaternion; len: number }[] = [];
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const cone = 0.55 + (i % 2) * 0.25;
        const dir = new THREE.Vector3(Math.cos(a) * Math.sin(cone), (k ? -1 : 1) * Math.cos(cone), Math.sin(a) * Math.sin(cone));
        const start = dir.clone().multiplyScalar(2.5);
        const end = new THREE.Vector3(0, (k ? -1 : 1) * 0.22, 0);
        const mid = start.clone().add(end).multiplyScalar(0.5);
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), start.clone().sub(end).normalize());
        out.push({ pos: mid, quat, len: start.distanceTo(end) });
      }
    }
    return out;
  }, []);
  const beamMat = useRef<THREE.MeshBasicMaterial>(null);
  const flash = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => glowTex(), []);
  useFrame(({ clock }) => {
    const p = progress();
    const t = clock.elapsedTime;
    const fire = ease((p - 0.1) / 0.3);
    if (beamMat.current) beamMat.current.opacity = 0.15 + fire * 0.6;
    if (flash.current) {
      const ignite = p > 0.45 ? Math.pow(Math.max(0, Math.sin(t * 1.4)), 6) : 0;
      flash.current.material.opacity = ignite;
      flash.current.scale.setScalar(0.3 + ignite * 2.6);
    }
  });
  return (
    <group rotation={[0.25, 0, 0.1]}>
      {beams.map((b, i) => (
        <mesh key={i} position={b.pos} quaternion={b.quat}>
          <cylinderGeometry args={[0.012, 0.03, b.len, 6]} />
          <meshBasicMaterial ref={i === 0 ? beamMat : undefined} color="#a58cff" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      <mesh>
        <cylinderGeometry args={[0.13, 0.13, 0.44, 24, 1, true]} />
        <meshStandardMaterial color="#d4a537" metalness={1} roughness={0.2} side={THREE.DoubleSide} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      <sprite ref={flash}>
        <spriteMaterial map={tex} color="#fff2d2" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <mesh>
        <sphereGeometry args={[2.5, 32, 16]} />
        <meshBasicMaterial color={accent} wireframe transparent opacity={0.05} />
      </mesh>
    </group>
  );
}
