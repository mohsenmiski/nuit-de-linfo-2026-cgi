"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CATEGORY_LIGHT, itemsForYear, stagingFor } from "@/data/archive";
import type { TimelineItem } from "@/data/timeline";
import { live } from "../store";
import { BRONZE, COSMIC, makeGlowTexture, makeShaftTexture, mulberry32 } from "./shared";
import { Burst, Capsule, Collider, Fusion, Helix, Protein, Spacetime } from "./compositions/science";
import { BlackHole, Comet, Mirror, Moon, Orbit, Transit } from "./compositions/space";
import { GoBoard, Network, Phone, Signal } from "./compositions/digital";
import { Arches, Arrival, Crowd, Globe, Pillars, Portal, Restored } from "./compositions/earth";
import { Bionic, Clone, Dream, Elevator, Hoverboard, Leaf, Organ, Whale, Wormhole } from "./compositions/future";
import type { CompProps } from "./compositions/types";

export const STEP = 26;
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

function Composition({ item, ...p }: CompProps & { item: TimelineItem }) {
  switch (stagingFor(item).composition) {
    case "signal":
      return <Signal {...p} />;
    case "orbit":
      return <Orbit {...p} />;
    case "phone":
      return <Phone {...p} />;
    case "collider":
      return <Collider {...p} />;
    case "transit":
      return <Transit {...p} />;
    case "helix":
      return <Helix {...p} variant={item.id.startsWith("crispr") ? "cut" : "assemble"} />;
    case "crowd":
      return <Crowd {...p} />;
    case "burst":
      return <Burst {...p} />;
    case "comet":
      return <Comet {...p} />;
    case "pillars":
      return <Pillars {...p} />;
    case "globe":
      return <Globe {...p} />;
    case "spacetime":
      return <Spacetime {...p} />;
    case "goboard":
      return <GoBoard {...p} />;
    case "blackhole":
      return <BlackHole {...p} />;
    case "capsule":
      return <Capsule {...p} />;
    case "protein":
      return <Protein {...p} seed={item.year} />;
    case "mirror":
      return <Mirror {...p} />;
    case "network":
      return <Network {...p} seed={item.year} />;
    case "fusion":
      return <Fusion {...p} />;
    case "moon":
      return <Moon {...p} />;
    case "portal":
      return <Portal {...p} />;
    case "hoverboard":
      return <Hoverboard {...p} />;
    case "organ":
      return <Organ {...p} />;
    case "whale":
      return <Whale {...p} />;
    case "clone":
      return <Clone {...p} />;
    case "bionic":
      return <Bionic {...p} />;
    case "elevator":
      return <Elevator {...p} />;
    case "dream":
      return <Dream {...p} />;
    case "wormhole":
      return <Wormhole {...p} />;
    case "leaf":
      return <Leaf {...p} />;
    case "arches":
      return <Arches {...p} />;
  }
}

function Plinth({ accent, y }: { accent: string; y: number }) {
  const shaft = useMemo(() => makeShaftTexture(), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.58 - y, 0]}>
        <ringGeometry args={[2.3, 2.34, 128]} />
        <meshBasicMaterial color={BRONZE} transparent opacity={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.58 - y, 0]}>
        <ringGeometry args={[1.5, 1.51, 128]} />
        <meshBasicMaterial color={accent} transparent opacity={0.45} />
      </mesh>
      <mesh position={[0, 3.2 - y, -0.6]}>
        <planeGeometry args={[4.4, 12]} />
        <meshBasicMaterial map={shaft} color={accent} transparent opacity={0.12} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

export default function ExhibitionWorld({ year }: { year: number }) {
  const { camera, scene, size, gl } = useThree();
  const items = useMemo(() => itemsForYear(year), [year]);
  const narrow = size.width / Math.max(1, size.height) < 0.9;

  const stations = useMemo(() => {
    const last = items.length + 1;
    return Array.from({ length: last + 1 }, (_, k) => {
      const item = k > 0 && k <= items.length ? items[k - 1] : null;
      const cat = (item ?? items[k === 0 ? 0 : items.length - 1]).category;
      const light = CATEGORY_LIGHT[cat];
      const side = item ? ((k - 1) % 2 === 0 ? 1 : -1) : 0;
      return {
        k,
        item,
        z: -k * STEP,
        x: narrow ? 0 : side * 3.1,
        y: narrow && item ? 1.35 : 0,
        accent: light.accent,
        fog: new THREE.Color(item?.status === "speculative" ? "#0a0f16" : light.fog),
      };
    });
  }, [items, narrow]);

  const groups = useRef<THREE.Group[]>([]);
  const key = useRef<THREE.PointLight>(null);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), la: new THREE.Vector3(), lb: new THREE.Vector3(), c: new THREE.Color(), acc: new THREE.Color() }), []);

  const dust = useMemo(() => {
    const N = live.lowPower ? 900 : 2200;
    const rnd = mulberry32(year);
    const len = stations.length * STEP + 30;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos.set([(rnd() - 0.5) * 28, -2.5 + rnd() * 11, 12 - rnd() * len], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [stations.length, year]);
  const dustMat = useRef<THREE.PointsMaterial>(null);
  const glow = useMemo(() => makeGlowTexture(0.2), []);
  const lines = useMemo(() => {
    const out: { x: number; z: number; h: number; c: string }[] = [];
    const rnd = mulberry32(year + 1);
    for (let z = 10; z > -stations.length * STEP - 10; z -= 7) for (const s of [-1, 1]) out.push({ x: s * (11 + rnd() * 3), z: z - rnd() * 4, h: 4 + rnd() * 8, c: rnd() < 0.25 ? BRONZE : COSMIC });
    return out;
  }, [stations.length, year]);

  useEffect(() => {
    if (!scene.fog) scene.fog = new THREE.Fog("#000000", 8, 36);
  }, [scene]);

  const root = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    // the outro owns the camera from the click on
    if (live.casino.active) {
      if (root.current) root.current.visible = live.casino.exit < 0.34;
      return;
    }
    const s = THREE.MathUtils.clamp(live.exhibition, 0, stations.length - 1);
    const k = Math.min(stations.length - 2, Math.floor(s));
    const f = s - k;
    const A = stations[k];
    const B = stations[k + 1];
    const dist = narrow ? 10.5 : 8.6;
    tmp.a.set(A.x * 0.16, A.y + 0.55, A.z + dist);
    tmp.b.set(B.x * 0.16, B.y + 0.55, B.z + dist);
    tmp.la.set(A.x * 0.16, A.y + 0.15, A.z);
    tmp.lb.set(B.x * 0.16, B.y + 0.15, B.z);
    const e = ease(f);
    camera.position.lerpVectors(tmp.a, tmp.b, e);
    camera.position.y += Math.sin(e * Math.PI) * 1.1;
    camera.position.x += Math.sin(e * Math.PI) * (B.x - A.x) * 0.08;
    if (!live.reducedMotion) {
      const t = clock.elapsedTime;
      camera.position.x += Math.sin(t * 0.23) * 0.12;
      camera.position.y += Math.sin(t * 0.31) * 0.06;
    }
    tmp.la.lerp(tmp.lb, e);
    camera.lookAt(tmp.la);

    tmp.c.copy(A.fog).lerp(B.fog, e);
    (scene.background as THREE.Color | null)?.copy?.(tmp.c);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(tmp.c);
      fog.near = 9;
      fog.far = 38;
    }
    scene.environmentIntensity = 0.45;
    gl.toneMappingExposure = 1.05;
    tmp.acc.set(A.accent).lerp(new THREE.Color(B.accent), e);
    if (key.current) {
      key.current.color.copy(tmp.acc);
      key.current.position.set(camera.position.x + 2, camera.position.y + 3, camera.position.z - 3);
    }
    if (dustMat.current) dustMat.current.color.copy(tmp.acc).lerp(new THREE.Color("#ffffff"), 0.4);

    groups.current.forEach((g, i) => g && (g.visible = Math.abs(s - i) < 1.7));
  });

  const progressOf = (k: number) => () => THREE.MathUtils.clamp(live.exhibitionRaw - k, 0, 1);

  return (
    <group ref={root}>
      <hemisphereLight args={["#cfd8e6", "#1a1612", 0.55]} />
      <directionalLight position={[4, 10, 6]} intensity={1.6} color="#fff1dc" />
      <pointLight ref={key} intensity={40} distance={20} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.6, -stations.length * STEP * 0.5 + 10]}>
        <planeGeometry args={[60, stations.length * STEP + 60]} />
        <meshStandardMaterial color="#0b0a09" roughness={0.32} metalness={0.3} />
      </mesh>
      {lines.map((l, i) => (
        <mesh key={i} position={[l.x, l.h / 2 - 2.6, l.z]}>
          <boxGeometry args={[0.035, l.h, 0.035]} />
          <meshBasicMaterial color={l.c} transparent opacity={0.5} />
        </mesh>
      ))}
      <points geometry={dust}>
        <pointsMaterial ref={dustMat} map={glow} size={0.07} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>

      {stations.map((st, i) => (
        <group
          key={st.k}
          position={[st.x, st.y, st.z]}
          ref={(el) => {
            if (el) groups.current[i] = el;
          }}
        >
          <Plinth accent={st.accent} y={st.y} />
          {st.item ? (
            <Composition item={st.item} accent={st.accent} progress={progressOf(st.k)} />
          ) : st.k === 0 ? (
            <Arrival accent={st.accent} progress={progressOf(0)} />
          ) : (
            <group position={[0, -2.05, -1.5]} scale={0.55}>
              <Restored accent={st.accent} count={items.length} />
            </group>
          )}
        </group>
      ))}
    </group>
  );
}
