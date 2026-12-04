"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { getState, live, setState } from "../store";
import BlockBreaker from "./BlockBreaker";
import { ARCHIVE, ARENA, HALL_END } from "./layout";
import { BRONZE, COSMIC, archPath, displayFont, drawnTexture, makeShaftTexture, mulberry32, worldUV } from "./shared";

const HALL_FOG = new THREE.Color("#ece2cf");
const ARCHIVE_FOG = new THREE.Color("#0b0a09");
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const band = (p: number, a: number, b: number) => ease((p - a) / (b - a));

const TEX = "/textures/museum/";

function useStone() {
  const [sDiff, sNor, sArm, pDiff, pNor] = useLoader(THREE.TextureLoader, [
    `${TEX}white_stucco_diff_1k.jpg`,
    `${TEX}white_stucco_nor_1k.jpg`,
    `${TEX}white_stucco_arm_1k.jpg`,
    `${TEX}rectangular_paving_diff_1k.jpg`,
    `${TEX}rectangular_paving_nor_1k.jpg`,
  ]);
  return useMemo(() => {
    for (const t of [sDiff, sNor, sArm, pDiff, pNor]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    }
    sDiff.colorSpace = pDiff.colorSpace = THREE.SRGBColorSpace;
    pNor.repeat.set(1, 1);
    const stucco = new THREE.MeshStandardMaterial({
      map: sDiff,
      normalMap: sNor,
      roughnessMap: sArm,
      aoMap: sArm,
      color: "#eee1cc",
      roughness: 1,
    });
    const mirrored = !live.lowPower;
    const floor = new THREE.MeshStandardMaterial({
      normalMap: pNor,
      normalScale: new THREE.Vector2(0.5, 0.5),
      color: "#e2d8c8",
      roughness: 0.16,
      envMapIntensity: 1.2,
      transparent: mirrored,
      opacity: mirrored ? 0.74 : 1,
    });
    const marble = new THREE.MeshStandardMaterial({ color: "#f1ebe1", roughness: 0.28 });
    const obsidian = new THREE.MeshStandardMaterial({ color: "#0e0d0c", roughness: 0.16, metalness: 0.2 });
    const bronze = new THREE.MeshStandardMaterial({
      color: BRONZE,
      roughness: 0.35,
      metalness: 0.9,
      emissive: BRONZE,
      emissiveIntensity: 0.15,
    });
    const vault = stucco.clone();
    vault.side = THREE.BackSide;
    const darkStone = stucco.clone();
    darkStone.color = new THREE.Color("#3f362d");
    return { stucco, vault, floor, marble, obsidian, bronze, darkStone };
  }, [sDiff, sNor, sArm, pDiff, pNor]);
}

function Hall() {
  const m = useStone();
  const shaftTex = useMemo(() => makeShaftTexture(), []);
  const shaftMat = useRef<THREE.MeshBasicMaterial>(null);
  const relicRefs = useRef<THREE.Mesh[]>([]);

  const mirror = useMemo(() => {
    if (live.lowPower) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const r = new Reflector(new THREE.PlaneGeometry(24, 98), {
      textureWidth: Math.round(window.innerWidth * dpr * 0.55),
      textureHeight: Math.round(window.innerHeight * dpr * 0.55),
      color: 0x8c8780,
      clipBias: 0.003,
      multisample: 0,
    });
    r.rotation.x = -Math.PI / 2;
    r.position.set(0, -0.012, -35);
    return r;
  }, []);
  useEffect(
    () => () => {
      if (!mirror) return;
      mirror.getRenderTarget().dispose();
      mirror.geometry.dispose();
      (mirror.material as THREE.Material).dispose();
    },
    [mirror],
  );

  const geo = useMemo(() => {
    const len = 92;
    const wall = new THREE.Shape();
    wall.moveTo(0, 0);
    wall.lineTo(len, 0);
    wall.lineTo(len, 10.5);
    wall.lineTo(0, 10.5);
    wall.lineTo(0, 0);
    for (let u = 5; u < len - 2; u += 6) wall.holes.push(archPath(u, 0, 2.1, 4.8));
    for (let u = 5; u < len - 2; u += 12) {
      const w = new THREE.Path();
      w.absellipse(u, 8.4, 0.55, 0.9, 0, Math.PI * 2, false, 0);
      wall.holes.push(w);
    }
    const arcade = worldUV(new THREE.ExtrudeGeometry(wall, { depth: 0.8, bevelEnabled: false, curveSegments: 20 }), 4);

    const end = new THREE.Shape();
    end.moveTo(-11, 0);
    end.lineTo(11, 0);
    end.lineTo(11, 17);
    end.lineTo(-11, 17);
    end.lineTo(-11, 0);
    end.holes.push(archPath(0, 0, 3.8, 6.2));
    const endWall = worldUV(new THREE.ExtrudeGeometry(end, { depth: 1.2, bevelEnabled: false, curveSegments: 40 }), 4);

    const vault = new THREE.CylinderGeometry(6.4, 6.4, len, 48, 1, true, Math.PI / 2, Math.PI);
    vault.rotateX(Math.PI / 2);
    worldUV(vault, 4);

    const floor = worldUV(new THREE.PlaneGeometry(24, 98).rotateX(-Math.PI / 2), 2.5);
    const aisleWall = worldUV(new THREE.BoxGeometry(0.6, 7.5, 92), 4);
    const aisleRoof = worldUV(new THREE.BoxGeometry(5.4, 0.4, 92), 4);
    return { arcade, endWall, vault, len, floor, aisleWall, aisleRoof };
  }, []);

  const piers = useMemo(() => {
    const out: number[] = [];
    for (let z = 7; z > HALL_END + 4; z -= 6) out.push(z); // between the arches
    return out;
  }, []);

  const inscription = useMemo(
    () =>
      drawnTexture(2048, 256, (ctx, w, h) => {
        ctx.fillStyle = "#8a6d40";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `400 120px ${displayFont()}`;
        if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "38px";
        ctx.fillText("L’ARCHIVE · 2006 — 2046", w / 2, h / 2);
      }),
    [],
  );

  useFrame(({ clock }) => {
    const hall = 1 - band(live.entrance, 0.72, 0.9);
    if (shaftMat.current) shaftMat.current.opacity = 0.3 * hall;
    // the mirror costs a second render: only while the hall can be seen
    if (mirror) mirror.visible = hall > 0.01;
    const t = clock.elapsedTime;
    relicRefs.current.forEach((r, i) => {
      if (!r) return;
      r.rotation.y = t * 0.4 + i;
      r.position.y = 1.62 + Math.sin(t * 0.8 + i) * 0.05;
    });
  });

  const relics = [-14, -32, -50, -68];

  return (
    <group>
      {mirror && <primitive object={mirror} />}
      <mesh geometry={geo.floor} material={m.floor} position={[0, 0, -35]} />
      <Dust />
      <mesh geometry={geo.arcade} material={m.stucco} position={[-6.4, 0, 9]} rotation={[0, Math.PI / 2, 0]} />
      <mesh geometry={geo.arcade} material={m.stucco} position={[5.6, 0, 9]} rotation={[0, Math.PI / 2, 0]} />
      <mesh geometry={geo.vault} material={m.vault} position={[0, 10.5, 9 - geo.len / 2]} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={geo.aisleWall} material={m.stucco} position={[s * 11.3, 3.75, 9 - 46]} />
          <mesh geometry={geo.aisleRoof} material={m.stucco} position={[s * 8.6, 7.4, 9 - 46]} />
        </group>
      ))}
      {piers.map((z) =>
        [-1, 1].map((s) => (
          <group key={`${z}${s}`} position={[s * 5.35, 0, z]}>
            <mesh geometry={COL} material={m.marble} position={[0, 2.35, 0]} />
            <mesh geometry={CAP} material={m.marble} position={[0, 4.85, 0]} />
            <mesh geometry={BASE} material={m.marble} position={[0, 0.12, 0]} />
          </group>
        )),
      )}
      <mesh geometry={geo.endWall} material={m.stucco} position={[0, 0, HALL_END]} />
      <mesh position={[0, 12.4, HALL_END + 1.25]}>
        <planeGeometry args={[14, 1.75]} />
        <meshStandardMaterial map={inscription} transparent roughness={0.5} metalness={0.6} />
      </mesh>
      {[-6, -18, -30, -42, -54, -66].map((z, i) => {
        const s = i % 2 ? 1 : -1;
        return (
          <mesh key={z} position={[s * -2.6, 4.6, z]} rotation={[0, 0, s * 0.5]}>
            <planeGeometry args={[1.8, 11]} />
            <meshBasicMaterial
              ref={i === 0 ? shaftMat : undefined}
              map={shaftTex}
              transparent
              opacity={0.3}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              fog={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}
      {relics.map((z, i) =>
        [-1, 1].map((s) => (
          <group key={`${z}${s}`} position={[s * 3.3, 0, z + s * 3]}>
            <mesh geometry={PLINTH} material={m.marble} position={[0, 0.55, 0]} />
            <mesh position={[0, 1.6, 0]}>
              <boxGeometry args={[0.8, 0.9, 0.8]} />
              <meshPhysicalMaterial color="#ffffff" roughness={0.04} transmission={0.92} thickness={0.1} transparent opacity={0.35} />
            </mesh>
            <mesh
              ref={(el) => {
                if (el) relicRefs.current[i * 2 + (s > 0 ? 1 : 0)] = el;
              }}
              position={[0, 1.62, 0]}
            >
              <octahedronGeometry args={[0.18, 0]} />
              <meshStandardMaterial color="#d9ecff" emissive={COSMIC} emissiveIntensity={2.2} roughness={0.2} />
            </mesh>
          </group>
        )),
      )}
      <Stairs bronze={m.bronze} obsidian={m.obsidian} stone={m.darkStone} />
    </group>
  );
}

const COL = new THREE.CylinderGeometry(0.22, 0.26, 4.5, 20);
const CAP = new THREE.BoxGeometry(0.7, 0.35, 0.7);
const BASE = new THREE.BoxGeometry(0.66, 0.24, 0.66);
const PLINTH = new THREE.BoxGeometry(0.95, 1.1, 0.95);
const STAIR_WALL = worldUV(new THREE.BoxGeometry(1, 18, 17), 4);
const STAIR_CEILING = worldUV(new THREE.BoxGeometry(9.4, 0.6, 17), 4);
const STEP_GLOW = new THREE.MeshBasicMaterial({ color: "#ffcf8a", transparent: true, opacity: 0.85 });
const RAIL_GLOW = new THREE.MeshBasicMaterial({ color: "#ffd9a0" });

function Dust() {
  const n = live.lowPower ? 300 : 900;
  const { geo, speed } = useMemo(() => {
    const rnd = mulberry32(11);
    const pos = new Float32Array(n * 3);
    const speed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 11;
      pos[i * 3 + 1] = 0.2 + rnd() * 9.5;
      pos[i * 3 + 2] = 8 - rnd() * 92;
      speed[i] = 0.025 + rnd() * 0.07;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo, speed };
  }, [n]);
  const sprite = useMemo(
    () =>
      drawnTexture(64, 64, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.35, "rgba(255,244,222,0.55)");
        g.addColorStop(1, "rgba(255,244,222,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }),
    [],
  );
  const mat = useRef<THREE.PointsMaterial>(null);
  useFrame(({ clock }, dt) => {
    const hall = 1 - band(live.entrance, 0.68, 0.86);
    if (mat.current) mat.current.opacity = 0.7 * hall;
    if (hall <= 0 || live.reducedMotion) return;
    const a = geo.attributes.position.array as Float32Array;
    const t = clock.elapsedTime;
    const step = Math.min(dt, 0.05);
    for (let i = 0; i < n; i++) {
      a[i * 3] += Math.sin(t * 0.27 + i * 1.7) * 0.06 * step;
      a[i * 3 + 1] += speed[i] * step;
      a[i * 3 + 2] += Math.cos(t * 0.19 + i) * 0.04 * step;
      if (a[i * 3 + 1] > 9.8) a[i * 3 + 1] = 0.2;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial
        ref={mat}
        map={sprite}
        color="#fff1d6"
        size={0.05}
        sizeAttenuation
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function Stairs({ bronze, obsidian, stone }: { bronze: THREE.Material; obsidian: THREE.Material; stone: THREE.Material }) {
  const steps = 24;
  const rise = 9 / steps;
  const run = 16 / steps;
  const z0 = HALL_END;
  return (
    <group>
      {Array.from({ length: steps }, (_, i) => (
        <group key={i} position={[0, -rise * (i + 1) + rise / 2 - 0.0, z0 - run * (i + 0.5)]}>
          <mesh material={obsidian}>
            <boxGeometry args={[7.4, rise, run]} />
          </mesh>
          <mesh material={bronze} position={[0, rise / 2 - 0.01, run / 2 - 0.03]}>
            <boxGeometry args={[7.4, 0.025, 0.05]} />
          </mesh>
          <mesh position={[0, rise / 2 - 0.05, run / 2 + 0.005]} material={STEP_GLOW}>
            <planeGeometry args={[7.2, 0.035]} />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} material={stone} position={[s * 4.2, -2, z0 - 8]} geometry={STAIR_WALL} />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`rail${s}`} material={RAIL_GLOW} position={[s * 3.68, -3.45, z0 - 8]} rotation={[-Math.atan2(9, 16), 0, 0]}>
          <boxGeometry args={[0.04, 0.04, Math.hypot(16, 9)]} />
        </mesh>
      ))}
      <pointLight color="#ffcf8a" intensity={14} distance={11} position={[0, -1.2, z0 - 4]} />
      <pointLight color="#ffcf8a" intensity={14} distance={11} position={[0, -6, z0 - 12]} />
      <mesh material={stone} position={[0, 9.2, z0 - 8]} geometry={STAIR_CEILING} />
    </group>
  );
}

function ArchiveChamber() {
  const rnd = useMemo(() => mulberry32(7), []);
  const strips = useMemo(() => {
    const out: { a: number; h: number }[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.3) continue; // the stair opening
      out.push({ a, h: 6 + rnd() * 10 });
    }
    return out;
  }, [rnd]);
  const grid = useMemo(
    () =>
      drawnTexture(1024, 640, (ctx, w, h) => {
        ctx.fillStyle = "#07090c";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(127,180,214,0.10)";
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, h);
          ctx.stroke();
        }
        for (let y = 0; y <= h; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(w, y + 0.5);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(127,180,214,0.22)";
        ctx.beginPath();
        ctx.arc(w / 2, h * 1.1, h * 0.95, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w / 2, h * 1.1, h * 0.7, Math.PI, 0);
        ctx.stroke();
      }),
    [],
  );
  const { x, y, z } = ARCHIVE;
  return (
    <group position={[x, y, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[24, 64]} />
        <meshStandardMaterial color="#0c0b0a" roughness={0.12} metalness={0.25} />
      </mesh>
      {[6, 10, 16].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[r, r + 0.05, 128]} />
          <meshBasicMaterial color={BRONZE} transparent opacity={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 11, 0]}>
        <cylinderGeometry args={[24, 24, 24, 64, 1, true, 0.2, Math.PI * 2 - 0.4]} />
        <meshStandardMaterial color="#121110" roughness={0.6} side={THREE.BackSide} />
      </mesh>
      {strips.map(({ a, h }, i) => (
        <mesh key={i} position={[Math.sin(a) * 23.8, h / 2 + 1, Math.cos(a) * 23.8]} rotation={[0, a, 0]}>
          <boxGeometry args={[0.04, h, 0.04]} />
          <meshBasicMaterial color={i % 5 ? COSMIC : BRONZE} transparent opacity={i % 5 ? 0.55 : 0.8} />
        </mesh>
      ))}
      <mesh position={[0, 23, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[24, 64]} />
        <meshStandardMaterial color="#0a0908" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, ARENA.center.y - y, ARENA.center.z - z - 1.2]}>
        <planeGeometry args={[ARENA.W + 4, ARENA.H + 3.2]} />
        <meshStandardMaterial map={grid} emissiveMap={grid} emissive="#ffffff" emissiveIntensity={0.6} roughness={0.85} />
      </mesh>
      <pointLight color="#ffd9a0" intensity={30} distance={40} position={[-14, 9, 4]} />
      <pointLight color="#ffd9a0" intensity={30} distance={40} position={[14, 9, 4]} />
      <pointLight color={COSMIC} intensity={90} distance={36} position={[0, 14, -4]} />
    </group>
  );
}

function CameraRig() {
  const { camera, size, gl, scene } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const fogColor = useMemo(() => new THREE.Color(), []);

  const curves = useMemo(() => {
    const aspect = size.width / Math.max(1, size.height);
    const half = THREE.MathUtils.degToRad(cam.fov / 2);
    const dist = Math.max(ARENA.H / 2 / (Math.tan(half) * 0.62), ARENA.W / 2 / (Math.tan(half) * aspect * 0.9));
    const c = ARENA.center;
    const keys = [
      { p: 0, pos: [0, 1.75, 5], look: [0, 2.5, -30] },
      { p: 0.34, pos: [0, 1.8, -34], look: [0, 2.2, -70] },
      { p: 0.66, pos: [0, 1.8, -72], look: [0, 0.6, -100] },
      { p: 0.8, pos: [0, 0.4, -88], look: [0, -2.6, -118] },
      { p: 0.91, pos: [0, c.y + 0.4, -102], look: [c.x, c.y, c.z] },
      { p: 1, pos: [c.x, c.y + 0.9, c.z + dist], look: [c.x, c.y + 0.9, c.z] },
    ];
    return {
      keys,
      pos: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...(k.pos as [number, number, number])))),
      look: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...(k.look as [number, number, number])))),
      dist,
    };
  }, [size.width, size.height, cam.fov]);

  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpLook = useMemo(() => new THREE.Vector3(), []);
  const dive = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    if (getState().stage !== "museum") return;
    const p = THREE.MathUtils.clamp(live.entrance, 0, 1);
    const keys = curves.keys;
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1].p) i++;
    const f = THREE.MathUtils.clamp((p - keys[i].p) / (keys[i + 1].p - keys[i].p), 0, 1);
    const t = (i + f) / (keys.length - 1);
    curves.pos.getPoint(t, tmpPos);
    curves.look.getPoint(t, tmpLook);

    const now = clock.elapsedTime;
    if (live.revealStart < 0) live.revealStart = now;
    const r = live.reducedMotion ? 1 : ease((now - live.revealStart) / 4.2);
    tmpPos.z += (1 - r) * 4.5;
    tmpPos.y += (1 - r) * 0.5;

    if (!live.reducedMotion) {
      tmpPos.x += Math.sin(now * 0.21) * 0.12 * (1 - p);
      tmpPos.y += Math.sin(now * 0.33) * 0.05;
    }

    const pt = pointer.current;
    const follow = live.reducedMotion ? 0 : 1 - band(p, 0.62, 0.8);
    pt.sx += (pt.x - pt.sx) * 0.04;
    pt.sy += (pt.y - pt.sy) * 0.04;
    tmpLook.x += pt.sx * 2.2 * follow;
    tmpLook.y -= pt.sy * 1.1 * follow;
    tmpPos.x += pt.sx * 0.18 * follow;

    if (live.dive) {
      const k = ease((now - live.dive.t0) / 0.9);
      dive.set(live.dive.x, live.dive.y, live.dive.z);
      tmpPos.lerp(dive, k * 0.85);
      tmpLook.lerp(dive, k);
    }

    cam.position.copy(tmpPos);
    cam.lookAt(tmpLook);

    const hall = 1 - band(p, 0.7, 0.92);
    const flash = live.reducedMotion ? 0 : 1 - ease((now - live.revealStart) / 3.4);
    gl.toneMappingExposure = 0.95 + flash * 5 * hall;
    fogColor.copy(ARCHIVE_FOG).lerp(HALL_FOG, hall);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(fogColor);
      fog.near = THREE.MathUtils.lerp(16, 22, hall);
      fog.far = THREE.MathUtils.lerp(80, 150, hall);
    }
    (scene.background as THREE.Color | null)?.copy?.(fogColor);
    scene.environmentIntensity = THREE.MathUtils.lerp(0.28, 0.9, hall);
    if (hemi.current) hemi.current.intensity = 1.2 * hall + 0.05;
    if (sun.current) sun.current.intensity = 2.8 * hall;
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#fff3df", "#9c8160", 1.2]} />
      <directionalLight ref={sun} color="#ffdcae" intensity={2.2} position={[-8, 20, 6]} />
    </>
  );
}

function ReadySignal() {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    requestAnimationFrame(() => setState({ worldReady: true }));
  });
  return null;
}

export default function MuseumWorld() {
  const { scene } = useThree();
  useEffect(() => {
    scene.fog = new THREE.Fog(HALL_FOG.clone(), 22, 150);
    scene.background = HALL_FOG.clone();
    return () => {
      scene.fog = null;
    };
  }, [scene]);
  return (
    <group>
      <CameraRig />
      <Hall />
      <ArchiveChamber />
      <BlockBreaker />
      <ReadySignal />
    </group>
  );
}
