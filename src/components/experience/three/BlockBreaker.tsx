"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { DECADES, FIRST_EXHIBIT_YEAR, isSpeculativeYear, yearsOfDecade, type Decade } from "@/data/archive";
import { sound } from "@/lib/sound";
import { SPARKS, emit, getState, live, setGame, setState, useExperience, type PowerKind } from "../store";
import { ARENA } from "./layout";
import { BRONZE, COSMIC, displayFont, drawnTexture, makeGlowTexture, mulberry32, roundedRect, sansFont } from "./shared";

const W = ARENA.W;
const H = ARENA.H;
const KEEPER_Y = -H / 2 + 0.75;
const KEEPER_H = 0.16;
const KW = 2.4;
const KW_WIDE = 3.8;
const LOST_Y = KEEPER_Y - 0.9;
const R = 0.22;
const SPEED = 11;
const HITS = 3;
const BLOCK_W = 2.3;
const BLOCK_H = 3.3;
const BLOCK_Y = 1.9;
const MIN_ANGLE = THREE.MathUtils.degToRad(14);
const MAX_BALLS = 3;
const MAX_DROPS = 6;
const ROMAN = ["I", "II", "III", "IV", "V"];

const SHIELD_N = 16;
const SHIELD_GAP = 4;
const SHIELD_RX = 1.5;
const SHIELD_RY = 2.05;
const SHIELD_S = 0.34;
const PHASE_PERIOD = 4.2;
const PHASE_SOLID = 2.8;
const HEAL_AFTER = 5;

const POWER_INFO: Record<PowerKind, { color: string; glyph: string; seconds: number }> = {
  multi: { color: "#9fd0ff", glyph: "×3", seconds: 0 },
  pierce: { color: "#f0c47a", glyph: "✦", seconds: 8 },
  slow: { color: "#b9a6ff", glyph: "◔", seconds: 6 },
  wide: { color: "#8fe0b8", glyph: "↔", seconds: 12 },
};
const POWER_KINDS = Object.keys(POWER_INFO) as PowerKind[];

type Rect = { x: number; y: number; w: number; h: number };
type Block = Rect & {
  decade: Decade;
  index: number;
  baseX: number;
  hits: number;
  flash: number;
  /** 1 = solid, 0 = out of phase (2030s). */
  solid: number;
  lastHit: number;
  heal: number;
  cracks: { x: number; y: number; seed: number }[];
  redraw: () => void;
};
type Shard = Rect & { year: number; decadeId: string; born: number; flash: number };
type Ball = { pos: THREE.Vector2; vel: THREE.Vector2; held: boolean; trail: THREE.Vector2[]; pierced: Map<string, number> };
type Drop = { id: number; kind: PowerKind; x: number; y: number };

const blockX = (i: number) => (i - 2) * 3.2;

function shardLayout(d: Decade, index: number): Shard[] {
  const years = yearsOfDecade(d);
  const cols = years.length <= 3 ? 1 : 2;
  const rows = Math.ceil(years.length / cols);
  const w = cols === 1 ? 1.8 : 1.06;
  const h = 0.6;
  const gap = 0.14;
  const totalH = rows * h + (rows - 1) * gap;
  return years.map((year, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    return {
      year,
      decadeId: d.id,
      x: blockX(index) + (cols === 1 ? 0 : (c - 0.5) * (w + gap)),
      y: BLOCK_Y + totalH / 2 - h / 2 - r * (h + gap),
      w,
      h,
      born: -1e9,
      flash: 0,
    };
  });
}

/** Closest-point test between the ball and a rectangle. Returns the contact normal or null. */
function hitRect(p: THREE.Vector2, r: Rect, out: THREE.Vector2) {
  const cx = THREE.MathUtils.clamp(p.x, r.x - r.w / 2, r.x + r.w / 2);
  const cy = THREE.MathUtils.clamp(p.y, r.y - r.h / 2, r.y + r.h / 2);
  const dx = p.x - cx;
  const dy = p.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 > R * R) return null;
  if (d2 < 1e-8) {
    const ox = r.w / 2 - Math.abs(p.x - r.x);
    const oy = r.h / 2 - Math.abs(p.y - r.y);
    if (ox < oy) out.set(Math.sign(p.x - r.x) || 1, 0);
    else out.set(0, Math.sign(p.y - r.y) || 1);
    return { cx, cy, depth: R + Math.min(ox, oy) };
  }
  const d = Math.sqrt(d2);
  out.set(dx / d, dy / d);
  return { cx, cy, depth: R - d };
}

function shieldRects(cx: number, cy: number, t: number, out: Rect[]) {
  out.length = 0;
  const rot = t * 0.45;
  for (let i = 0; i < SHIELD_N - SHIELD_GAP; i++) {
    const a = rot + (i / SHIELD_N) * Math.PI * 2;
    out.push({ x: cx + Math.cos(a) * SHIELD_RX, y: cy + Math.sin(a) * SHIELD_RY, w: SHIELD_S, h: SHIELD_S });
  }
  return out;
}

// decade monolith

function Monolith({ sim, index, glass }: { sim: React.RefObject<Block[]>; index: number; glass: THREE.Material }) {
  const decade = DECADES[index];
  const group = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Mesh>(null);
  const labelMat = useRef<THREE.MeshBasicMaterial>(null);
  const crackMat = useRef<THREE.MeshBasicMaterial>(null);
  const edgeMat = useRef<THREE.LineBasicMaterial>(null);
  const glowRef = useRef<THREE.Sprite>(null);
  const glow = useMemo(() => makeGlowTexture(0.05), []);

  const { body, edges } = useMemo(() => {
    const shape = roundedRect(BLOCK_W, BLOCK_H, 0.14);
    const body = new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 6 });
    body.translate(0, 0, -0.4);
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(BLOCK_W + 0.06, BLOCK_H + 0.06, 0.86));
    return { body, edges };
  }, []);

  const label = useMemo(
    () =>
      drawnTexture(512, 736, (ctx, w, h) => {
        const d = decade;
        const spaced = (px: string) => {
          if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = px;
        };
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(194,154,91,0.95)";
        ctx.font = `500 30px ${sansFont()}`;
        spaced("10px");
        ctx.fillText(`ARCHIVE ${ROMAN[index]}`, w / 2, 90);
        spaced("0px");
        ctx.fillStyle = "rgba(243,237,226,0.95)";
        ctx.font = `300 150px ${displayFont()}`;
        ctx.fillText(String(d.from), w / 2, h * 0.36);
        ctx.strokeStyle = "rgba(194,154,91,0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.34, h * 0.5);
        ctx.lineTo(w * 0.66, h * 0.5);
        ctx.stroke();
        ctx.fillText(String(d.to), w / 2, h * 0.64);
        ctx.fillStyle = "rgba(167,163,154,0.8)";
        ctx.font = `400 26px ${sansFont()}`;
        spaced("6px");
        ctx.fillText(d.from >= 2027 ? "SPÉCULATIF" : d.to >= 2027 ? "HISTOIRE · VISION" : "HISTOIRE", w / 2, h - 90);
      }),
    [decade, index],
  );

  const crack = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 368;
    const ctx = c.getContext("2d")!;
    const tex = new THREE.CanvasTexture(c);
    const drawOne = (ix: number, iy: number, seed: number) => {
      const rnd = mulberry32(seed);
      const px = (ix / BLOCK_W + 0.5) * c.width;
      const py = (0.5 - iy / BLOCK_H) * c.height;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineCap = "round";
      const rays = 6 + Math.floor(rnd() * 4);
      for (let i = 0; i < rays; i++) {
        let a = (i / rays) * Math.PI * 2 + rnd() * 0.6;
        let x = px;
        let y = py;
        const len = 40 + rnd() * 150;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < len; s += 12) {
          a += (rnd() - 0.5) * 0.6;
          x += Math.cos(a) * 12;
          y += Math.sin(a) * 12;
          ctx.lineTo(x, y);
          if (rnd() < 0.12) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(a + 1) * 18, y + Math.sin(a + 1) * 18);
            ctx.moveTo(x, y);
          }
        }
        ctx.stroke();
      }
    };
    const redraw = (points: { x: number; y: number; seed: number }[]) => {
      ctx.clearRect(0, 0, c.width, c.height);
      points.forEach((p) => drawOne(p.x, p.y, p.seed));
      tex.needsUpdate = true;
    };
    return { tex, redraw };
  }, []);

  useEffect(() => {
    const block = sim.current[index];
    block.redraw = () => crack.redraw(block.cracks);
    block.redraw();
  }, [sim, index, crack]);

  useFrame(({ clock }, dt) => {
    const block = sim.current[index];
    block.flash = Math.max(0, block.flash - dt * 2.2);
    block.heal = Math.max(0, block.heal - dt * 1.2);
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const strain = block.hits / HITS;
    const shake = live.reducedMotion ? 0 : block.flash * 0.06;
    g.position.set(block.x + (Math.random() - 0.5) * shake, block.y + Math.sin(t * 0.6 + index) * 0.05, 0);
    g.rotation.y = Math.sin(t * 0.3 + index * 1.3) * 0.08;
    const s = block.solid;
    if (bodyRef.current) bodyRef.current.visible = s > 0.5;
    if (labelMat.current) {
      labelMat.current.color.setScalar(0.85 + block.flash * 1.5 + strain * 0.3);
      labelMat.current.opacity = 0.25 + 0.75 * s;
    }
    if (crackMat.current) crackMat.current.opacity = (0.55 + block.flash * 0.45) * (0.3 + 0.7 * s);
    if (edgeMat.current) {
      edgeMat.current.opacity = 0.25 + 0.6 * s + block.heal * 0.6;
      edgeMat.current.color.set(block.heal > 0.05 ? COSMIC : BRONZE);
    }
    if (glowRef.current) {
      glowRef.current.material.opacity = (0.12 + strain * 0.35 + block.flash * 0.6 + block.heal * 0.5) * (0.4 + 0.6 * s);
      glowRef.current.scale.setScalar(2.6 + strain * 1.2 + block.flash + block.heal);
    }
  });

  return (
    <group ref={group}>
      <sprite ref={glowRef} position={[0, 0, -0.1]} scale={2.6}>
        <spriteMaterial map={glow} color={COSMIC} transparent opacity={0.12} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <mesh ref={bodyRef} geometry={body} material={glass} />
      {/* on the front face: transparent planes inside transmissive glass would vanish */}
      <mesh position={[0, 0, 0.445]}>
        <planeGeometry args={[BLOCK_W * 0.92, BLOCK_H * 0.92]} />
        <meshBasicMaterial ref={labelMat} map={label} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.45]}>
        <planeGeometry args={[BLOCK_W, BLOCK_H]} />
        <meshBasicMaterial ref={crackMat} map={crack.tex} color="#cfe6ff" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial ref={edgeMat} color={BRONZE} transparent opacity={0.85} />
      </lineSegments>
    </group>
  );
}

function Shield({ rects }: { rects: React.RefObject<Rect[]> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(() => {
    const im = mesh.current;
    if (!im) return;
    const list = rects.current;
    for (let i = 0; i < SHIELD_N - SHIELD_GAP; i++) {
      const r = list[i];
      if (r) m.makeTranslation(r.x, r.y, 0.1);
      else m.makeScale(0, 0, 0);
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, SHIELD_N - SHIELD_GAP]} frustumCulled={false}>
      <boxGeometry args={[SHIELD_S, SHIELD_S, 0.22]} />
      <meshStandardMaterial color={BRONZE} metalness={0.85} roughness={0.3} emissive={BRONZE} emissiveIntensity={0.35} />
    </instancedMesh>
  );
}

// year shard

function YearShard({ sim, decadeId, index, targeted }: { sim: React.RefObject<Map<string, Shard[]>>; decadeId: string; index: number; targeted: React.RefObject<number | null> }) {
  const shard = sim.current.get(decadeId)![index];
  const group = useRef<THREE.Group>(null);
  const plate = useRef<THREE.MeshStandardMaterial>(null);
  const edgeMat = useRef<THREE.LineBasicMaterial>(null);
  const speculative = isSpeculativeYear(shard.year);
  const accent = speculative ? COSMIC : BRONZE;
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(roundedRect(shard.w, shard.h, 0.08), { depth: 0.16, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -0.08);
    return { g, edges: new THREE.EdgesGeometry(new THREE.BoxGeometry(shard.w, shard.h, 0.18)) };
  }, [shard.w, shard.h]);
  const label = useMemo(
    () =>
      drawnTexture(384, 192, (ctx, w, h) => {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#f3ede2";
        ctx.font = `400 104px ${displayFont()}`;
        ctx.fillText(String(shard.year), w / 2, shard.year === FIRST_EXHIBIT_YEAR ? h * 0.42 : h * 0.52);
        if (shard.year === FIRST_EXHIBIT_YEAR) {
          ctx.fillStyle = BRONZE;
          ctx.font = `500 22px ${sansFont()}`;
          if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "6px";
          ctx.fillText("EXPOSITION 01", w / 2, h * 0.84);
        }
      }),
    [shard.year],
  );

  useFrame(({ clock }, dt) => {
    const shard = sim.current.get(decadeId)![index];
    shard.flash = Math.max(0, shard.flash - dt * 1.5);
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const age = t - shard.born;
    const k = THREE.MathUtils.clamp((age - 0.25) / 0.7, 0, 1);
    const s = 1 - Math.pow(1 - k, 3);
    g.scale.setScalar(Math.max(0.001, s * (1 + shard.flash * 0.12)));
    g.position.set(shard.x, shard.y + Math.sin(t * 0.9 + shard.year) * 0.04 + (1 - s) * 0.4, 0);
    g.rotation.x = Math.sin(t * 0.5 + shard.year) * 0.12;
    const aimed = targeted.current === shard.year;
    const collected = getState().game.collected.includes(shard.year);
    if (plate.current) plate.current.emissiveIntensity = 0.05 + (collected ? 0.1 : 0) + (aimed ? 0.25 : 0) + shard.flash * 1.5;
    if (edgeMat.current) edgeMat.current.opacity = aimed || collected ? 1 : 0.6;
  });

  return (
    <group ref={group}>
      <mesh geometry={geo.g}>
        <meshStandardMaterial ref={plate} color="#0d1117" emissive={accent} emissiveIntensity={0.05} roughness={0.5} metalness={0.2} envMapIntensity={0.25} transparent opacity={0.92} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <planeGeometry args={[Math.min(shard.w, 1.2), Math.min(shard.w, 1.2) / 2]} />
        <meshBasicMaterial map={label} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <lineSegments geometry={geo.edges}>
        <lineBasicMaterial ref={edgeMat} color={accent} transparent opacity={0.6} />
      </lineSegments>
    </group>
  );
}

// disintegration

type BurstSpec = { id: number; x: number; y: number; t0: number };
const PIECES = 90;
const DUST = 260;

function Burst({ spec, onDone }: { spec: BurstSpec; onDone: (id: number) => void }) {
  const pieces = useRef<THREE.InstancedMesh>(null);
  const dust = useRef<THREE.Points>(null);
  const dustMat = useRef<THREE.PointsMaterial>(null);
  const glow = useMemo(() => makeGlowTexture(0.2), []);
  const sim = useMemo(() => {
    const rnd = mulberry32(spec.id * 13 + 1);
    const p = Array.from({ length: PIECES }, () => ({
      pos: new THREE.Vector3(spec.x + (rnd() - 0.5) * BLOCK_W, spec.y + (rnd() - 0.5) * BLOCK_H, (rnd() - 0.5) * 0.8),
      vel: new THREE.Vector3((rnd() - 0.5) * 6, (rnd() - 0.2) * 5, 1 + rnd() * 5),
      rot: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6),
      spin: new THREE.Vector3((rnd() - 0.5) * 8, (rnd() - 0.5) * 8, (rnd() - 0.5) * 8),
      s: 0.06 + rnd() * 0.16,
    }));
    const dpos = new Float32Array(DUST * 3);
    const dvel = new Float32Array(DUST * 3);
    const dcol = new Float32Array(DUST * 3);
    const b = new THREE.Color(BRONZE);
    const c = new THREE.Color(COSMIC);
    for (let i = 0; i < DUST; i++) {
      dpos.set([spec.x + (rnd() - 0.5) * BLOCK_W, spec.y + (rnd() - 0.5) * BLOCK_H, (rnd() - 0.5) * 0.6], i * 3);
      const a = rnd() * Math.PI * 2;
      const sp = 1 + rnd() * 4;
      dvel.set([Math.cos(a) * sp, Math.sin(a) * sp + 0.6, rnd() * 3], i * 3);
      const col = rnd() < 0.3 ? b : c;
      dcol.set([col.r, col.g, col.b], i * 3);
    }
    const dgeo = new THREE.BufferGeometry();
    dgeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
    dgeo.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
    return { p, dgeo, dvel };
  }, [spec]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  const finished = useRef(false);

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const age = clock.elapsedTime - spec.t0;
    if (age > 2.6 && !finished.current) {
      finished.current = true;
      onDone(spec.id);
      return;
    }
    const fade = Math.max(0, 1 - age / 2.2);
    const mesh = pieces.current;
    if (mesh) {
      sim.p.forEach((pc, i) => {
        pc.vel.multiplyScalar(1 - dt * 1.4);
        pc.vel.y -= dt * 1.2;
        pc.pos.addScaledVector(pc.vel, dt);
        pc.rot.x += pc.spin.x * dt;
        pc.rot.y += pc.spin.y * dt;
        pc.rot.z += pc.spin.z * dt;
        q.setFromEuler(pc.rot);
        sc.setScalar(pc.s * Math.pow(fade, 0.7));
        m.compose(pc.pos, q, sc);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    const pos = sim.dgeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < DUST; i++) {
      sim.dvel[i * 3] *= 1 - dt * 0.9;
      sim.dvel[i * 3 + 1] = sim.dvel[i * 3 + 1] * (1 - dt * 0.9) + dt * 0.35;
      sim.dvel[i * 3 + 2] *= 1 - dt * 0.9;
      pos.array[i * 3] += sim.dvel[i * 3] * dt;
      pos.array[i * 3 + 1] += sim.dvel[i * 3 + 1] * dt;
      pos.array[i * 3 + 2] += sim.dvel[i * 3 + 2] * dt;
    }
    pos.needsUpdate = true;
    if (dustMat.current) dustMat.current.opacity = fade;
  });

  return (
    <group>
      <instancedMesh ref={pieces} args={[undefined, undefined, PIECES]} frustumCulled={false}>
        <tetrahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#1d2633" emissive={COSMIC} emissiveIntensity={0.6} roughness={0.15} metalness={0.5} />
      </instancedMesh>
      <points ref={dust} geometry={sim.dgeo} frustumCulled={false}>
        <pointsMaterial ref={dustMat} map={glow} size={0.22} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}

// the game

const newBall = (x: number): Ball => ({
  pos: new THREE.Vector2(x, KEEPER_Y + KEEPER_H / 2 + R + 0.02),
  vel: new THREE.Vector2(),
  held: true,
  trail: [],
  pierced: new Map(),
});

export default function BlockBreaker() {
  const { camera, size, clock } = useThree();
  const broken = useExperience((s) => s.broken);
  const lowPower = live.lowPower;

  const glass = useMemo(
    () =>
      lowPower
        ? new THREE.MeshStandardMaterial({ color: "#10161d", roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.55 })
        : new THREE.MeshPhysicalMaterial({
            color: "#a9bccc",
            roughness: 0.12,
            metalness: 0,
            transmission: 0.92,
            thickness: 0.9,
            ior: 1.45,
            attenuationColor: new THREE.Color("#0b1824"),
            attenuationDistance: 0.9,
            clearcoat: 1,
            clearcoatRoughness: 0.1,
            envMapIntensity: 1.4,
          }),
    [lowPower],
  );

  const blocksRef = useRef<Block[]>(
    DECADES.map((decade, i) => ({
      decade,
      index: i,
      baseX: blockX(i),
      x: blockX(i),
      y: BLOCK_Y,
      w: BLOCK_W,
      h: BLOCK_H,
      hits: 0,
      flash: 0,
      solid: 1,
      lastHit: 0,
      heal: 0,
      cracks: [],
      redraw: () => {},
    })),
  );
  const shardsRef = useRef<Map<string, Shard[]>>(new Map(DECADES.map((d, i) => [d.id, shardLayout(d, i)])));
  const shieldRef = useRef<Rect[]>([]);

  const [bursts, setBursts] = useState<BurstSpec[]>([]);
  const targeted = useRef<number | null>(null);

  const g = useRef({
    balls: [newBall(0)] as Ball[],
    keeperX: 0,
    keeperW: KW,
    keeperFlash: 0,
    drops: [] as Drop[],
    powers: { pierce: 0, slow: 0, wide: 0 } as Record<"pierce" | "slow" | "wide", number>,
    powersKey: "",
    respawnAt: -1,
    lastKind: "" as PowerKind | "",
    paused: false,
    lastWall: 0,
    brokenCount: getState().broken.length,
  });
  const lastLaunch = useRef(live.launches);
  const ballRefs = useRef<THREE.Group[]>([]);
  const trailRefs = useRef<THREE.Sprite[][]>([[], [], []]);
  const keeperRef = useRef<THREE.Group>(null);
  const keeperBody = useRef<THREE.Mesh>(null);
  const keeperCaps = useRef<THREE.Mesh[]>([]);
  const keeperGlow = useRef<THREE.Sprite>(null);
  const keeperMat = useRef<THREE.MeshStandardMaterial>(null);
  const dropRefs = useRef<THREE.Group[]>([]);
  const ballMats = useRef<THREE.SpriteMaterial[]>([]);
  const guide = useRef<THREE.Points>(null);
  const guideMat = useRef<THREE.PointsMaterial>(null);
  const glowTex = useMemo(() => makeGlowTexture(0.1), []);
  const guideGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
    geo.setDrawRange(0, 0);
    return geo;
  }, []);
  const powerTex = useMemo(
    () =>
      Object.fromEntries(
        POWER_KINDS.map((k) => [
          k,
          drawnTexture(128, 128, (ctx, w, h) => {
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#0b0a09";
            ctx.font = `600 ${POWER_INFO[k].glyph.length > 1 ? 56 : 70}px ${sansFont()}`;
            ctx.fillText(POWER_INFO[k].glyph, w / 2, h / 2 + 4);
          }),
        ]),
      ) as unknown as Record<PowerKind, THREE.Texture>,
    [],
  );

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -ARENA.center.z), []);
  const v3 = useMemo(() => new THREE.Vector3(), []);
  const n2 = useMemo(() => new THREE.Vector2(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);

  const toScreen = (x: number, y: number) => {
    v3.set(x + ARENA.center.x, y + ARENA.center.y, ARENA.center.z).project(camera);
    return { x: ((v3.x + 1) / 2) * size.width, y: ((1 - v3.y) / 2) * size.height };
  };

  type Solid = { rect: Rect; block?: Block; shard?: Shard; shield?: boolean };
  const solids = (): Solid[] => {
    const out: Solid[] = [];
    const b = getState().broken;
    for (const block of blocksRef.current) {
      if (!b.includes(block.decade.id)) {
        if (block.solid > 0.5) out.push({ rect: block, block });
      } else for (const sh of shardsRef.current.get(block.decade.id)!) out.push({ rect: sh, shard: sh });
    }
    if (!b.includes("d2020")) for (const r of shieldRef.current) out.push({ rect: r, shield: true });
    return out;
  };

  const score = (points: number, x: number, y: number, label?: string, comboUp = true) => {
    const game = getState().game;
    const combo = comboUp ? game.combo + 1 : game.combo;
    const mult = Math.max(1, combo);
    const sp = toScreen(x, y);
    setGame({ score: game.score + points * mult, combo, bestCombo: Math.max(game.bestCombo, combo) });
    emit({ type: "score", points: points * mult, combo, x: sp.x, y: sp.y, label });
  };

  const maybeDrop = (x: number, y: number, guaranteed: boolean) => {
    const s = g.current;
    if (s.drops.length >= MAX_DROPS || (!guaranteed && Math.random() > 0.15)) return;
    const choices = POWER_KINDS.filter((k) => k !== s.lastKind);
    const kind = choices[Math.floor(Math.random() * choices.length)];
    s.lastKind = kind;
    s.drops.push({ id: Math.random(), kind, x, y });
  };

  const breakBlock = (block: Block) => {
    const now = clock.elapsedTime;
    const next = [...getState().broken, block.decade.id];
    shardsRef.current.get(block.decade.id)!.forEach((s, i) => (s.born = now + i * 0.08));
    setState({ broken: next });
    setBursts((list) => [...list, { id: Date.now() + Math.random(), x: block.x, y: block.y, t0: now }]);
    const sp = toScreen(block.x, block.y);
    emit({ type: "decade-broken", decadeId: block.decade.id, x: sp.x, y: sp.y });
    sound.shatter();
    score(500, block.x, block.y, `${block.decade.label} open`, false);
    maybeDrop(block.x, block.y - BLOCK_H / 2, true);
    if (next.length === DECADES.length) emit({ type: "all-broken" });
  };

  const damage = (block: Block, cx: number, cy: number, now: number) => {
    // a memory wedged between two structures must not shatter them in a blink
    if (now - block.lastHit < 0.35) return;
    block.hits += 1;
    block.flash = 1;
    block.lastHit = now;
    block.cracks.push({ x: cx - block.x, y: cy - block.y, seed: Math.floor(Math.random() * 1e6) });
    block.redraw();
    sound.hit(block.hits / HITS);
    emit({ type: "decade-hit", decadeId: block.decade.id, hits: block.hits });
    score(100, cx, cy);
    if (block.hits >= HITS) breakBlock(block);
    else maybeDrop(cx, cy, false);
  };

  const healOne = (block: Block) => {
    if (block.hits <= 0) return;
    block.hits -= 1;
    block.cracks.pop();
    block.redraw();
    block.heal = 1;
  };

  const loseSpark = () => {
    const game = getState().game;
    const sparks = game.sparks - 1;
    sound.lost();
    if (sparks <= 0) {
      const st = getState();
      blocksRef.current.forEach((b) => !st.broken.includes(b.decade.id) && healOne(b));
      setGame({ sparks: SPARKS, combo: 0 });
      emit({ type: "spark-lost", sparks: SPARKS, forgot: true });
    } else {
      setGame({ sparks, combo: 0 });
      emit({ type: "spark-lost", sparks, forgot: false });
    }
  };

  const activate = (kind: PowerKind, now: number) => {
    const s = g.current;
    sound.power();
    if (kind === "multi") {
      const flying = s.balls.find((b) => !b.held);
      const src = flying ?? s.balls[0];
      const base = flying ? Math.atan2(src.vel.y, src.vel.x) : Math.PI / 2;
      for (const da of [-0.5, 0.5]) {
        if (s.balls.length >= MAX_BALLS) break;
        const nb = newBall(src.pos.x);
        nb.pos.copy(src.pos);
        nb.held = false;
        const a = THREE.MathUtils.clamp(base + da, MIN_ANGLE, Math.PI - MIN_ANGLE);
        nb.vel.set(Math.cos(a), Math.abs(Math.sin(a))).multiplyScalar(SPEED);
        s.balls.push(nb);
      }
    } else {
      s.powers[kind] = now + POWER_INFO[kind].seconds;
    }
  };

  useFrame(({ clock: clk }, dtRaw) => {
    const dtReal = Math.min(dtRaw, 0.05);
    const now = clk.elapsedTime;
    const st = getState();
    const s = g.current;
    const active = st.stage === "museum" && live.entrance > 0.965 && !live.dive && st.finale !== "running";

    if (st.broken.length < s.brokenCount) {
      for (const b of blocksRef.current) {
        b.hits = 0;
        b.cracks = [];
        b.flash = 0;
        b.redraw();
      }
      s.balls = [newBall(s.keeperX)];
      s.drops = [];
    }
    s.brokenCount = st.broken.length;

    if (live.dive || st.stage !== "museum") s.paused = true;
    else if (s.paused) {
      s.paused = false;
      s.balls = [newBall(s.keeperX)];
      s.drops = [];
    }

    // powers
    const slow = now < s.powers.slow;
    const pierce = now < s.powers.pierce;
    const wide = now < s.powers.wide;
    const key = POWER_KINDS.filter((k) => k !== "multi" && now < s.powers[k as "slow"]).join(",") + (s.balls.length > 1 ? ",multi" : "");
    if (key !== s.powersKey) {
      s.powersKey = key;
      setGame({ powers: key.split(",").filter(Boolean) as PowerKind[] });
    }
    const dt = active ? dtReal * (slow ? 0.55 : 1) : 0;

    // decade behaviours
    const t = now;
    for (const b of blocksRef.current) {
      if (st.broken.includes(b.decade.id)) continue;
      if (b.index === 1) b.x = b.baseX + Math.sin(t * 0.55) * 0.28; // 2010s drift
      if (b.index === 3) {
        const c = t % PHASE_PERIOD;
        const warn = c > PHASE_SOLID - 0.5 && c < PHASE_SOLID ? (Math.sin(t * 40) > 0 ? 1 : 0.35) : 1;
        b.solid = c < PHASE_SOLID ? warn : 0;
      }
      if (b.index === 4 && active && b.hits > 0 && now - b.lastHit > HEAL_AFTER) {
        healOne(b);
        b.lastHit = now;
        sound.heal();
      }
    }
    if (!st.broken.includes("d2020")) shieldRects(blocksRef.current[2].x, BLOCK_Y, t, shieldRef.current);
    else shieldRef.current.length = 0;

    // input
    const held = s.balls.find((b) => b.held);
    let pointerX: number | null = null;
    let pointed: Shard | null = null;
    let angle = live.aimAngle;
    if (live.aim.mode === "pointer") {
      ndc.set(live.aim.x, live.aim.y);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(plane, v3)) {
        const lx = v3.x - ARENA.center.x;
        const ly = v3.y - ARENA.center.y;
        pointerX = lx;
        for (const list of shardsRef.current.values()) {
          if (!st.broken.includes(list[0].decadeId)) continue;
          for (const sh of list) if (now - sh.born > 0.9 && Math.abs(lx - sh.x) < sh.w / 2 + 0.08 && Math.abs(ly - sh.y) < sh.h / 2 + 0.08) pointed = sh;
        }
        if (held) angle = Math.atan2(ly - held.pos.y, lx - held.pos.x);
      }
    } else if (held && live.steer) {
      live.aim.angle -= live.steer * 1.5 * dtReal;
      angle = live.aim.angle;
    }
    if (angle < 0) angle = angle < -Math.PI / 2 ? Math.PI - MIN_ANGLE : MIN_ANGLE;
    angle = THREE.MathUtils.clamp(angle, MIN_ANGLE, Math.PI - MIN_ANGLE);
    live.aimAngle = angle;
    live.aim.angle = angle;
    targeted.current = pointed ? pointed.year : null;

    s.keeperW += ((wide ? KW_WIDE : KW) - s.keeperW) * Math.min(1, dtReal * 8);
    if (active && !held) {
      if (live.aim.mode === "pointer" && pointerX !== null) {
        const d = pointerX - s.keeperX;
        s.keeperX += THREE.MathUtils.clamp(d, -30 * dtReal, 30 * dtReal);
      } else if (live.steer) s.keeperX += live.steer * 13 * dtReal;
    }
    s.keeperX = THREE.MathUtils.clamp(s.keeperX, -W / 2 + s.keeperW / 2, W / 2 - s.keeperW / 2);
    s.keeperFlash = Math.max(0, s.keeperFlash - dtReal * 3);

    // click / Space: enter a pointed year, or release the memory
    if (live.launches !== lastLaunch.current) {
      lastLaunch.current = live.launches;
      if (active && pointed) {
        pointed.flash = 1;
        const sp = toScreen(pointed.x, pointed.y);
        live.dive = { year: pointed.year, t0: now, x: pointed.x + ARENA.center.x, y: pointed.y + ARENA.center.y, z: ARENA.center.z };
        emit({ type: "year-hit", year: pointed.year, x: sp.x, y: sp.y });
        sound.enter();
      } else if (active && held) {
        held.held = false;
        held.vel.set(Math.cos(angle), Math.sin(angle)).multiplyScalar(SPEED);
        held.trail.length = 0;
        sound.launch();
      }
    }

    // balls
    if (s.respawnAt > 0 && now > s.respawnAt) {
      s.respawnAt = -1;
      s.balls = [newBall(s.keeperX)];
    }
    for (const b of s.balls) if (b.held) b.pos.set(s.keeperX, KEEPER_Y + KEEPER_H / 2 + R + 0.02);

    if (dt > 0) {
      const list = solids();
      for (const b of s.balls) {
        if (b.held) continue;
        const speed = b.vel.length() || SPEED;
        const steps = Math.ceil((speed * dt) / 0.08);
        const h = dt / steps;
        for (let k = 0; k < steps; k++) {
          b.pos.addScaledVector(b.vel, h);
          let bounced = false;
          if (b.pos.x < -W / 2 + R && b.vel.x < 0) {
            b.pos.x = -W / 2 + R;
            b.vel.x *= -1;
            bounced = true;
          } else if (b.pos.x > W / 2 - R && b.vel.x > 0) {
            b.pos.x = W / 2 - R;
            b.vel.x *= -1;
            bounced = true;
          }
          if (b.pos.y > H / 2 - R && b.vel.y > 0) {
            b.pos.y = H / 2 - R;
            b.vel.y *= -1;
            bounced = true;
          }
          if (bounced && now - s.lastWall > 0.08) {
            s.lastWall = now;
            sound.wall();
          }

          const top = KEEPER_Y + KEEPER_H / 2;
          if (b.vel.y < 0 && b.pos.y - R <= top && b.pos.y > KEEPER_Y - 0.15 && Math.abs(b.pos.x - s.keeperX) <= s.keeperW / 2 + R * 0.7) {
            const off = THREE.MathUtils.clamp((b.pos.x - s.keeperX) / (s.keeperW / 2), -1, 1);
            const a = Math.PI / 2 - off * 1.05;
            b.vel.set(Math.cos(a), Math.sin(a)).multiplyScalar(SPEED);
            b.pos.y = top + R;
            s.keeperFlash = 1;
            sound.keeper(off);
            if (getState().game.combo) setGame({ combo: 0 });
          }

          for (const solid of list) {
            if (solid.block && solid.block.solid < 0.5) continue;
            const c = hitRect(b.pos, solid.rect, n2);
            if (!c) continue;
            if (solid.shard && now - solid.shard.born < 0.9) continue; // still forming
            const key = solid.block?.decade.id ?? (solid.shard ? String(solid.shard.year) : "");
            const passes = pierce && !solid.shield;
            if (passes) {
              if ((b.pierced.get(key) ?? -1) > now - 0.35) continue;
              b.pierced.set(key, now);
            } else {
              b.pos.addScaledVector(n2, c.depth + 0.001);
              const vn = b.vel.dot(n2);
              if (vn < 0) b.vel.addScaledVector(n2, -2 * vn);
            }
            if (solid.shield) {
              if (now - s.lastWall > 0.08) {
                s.lastWall = now;
                sound.wall();
              }
            } else if (solid.shard) {
              const sh = solid.shard;
              sh.flash = 1;
              const game = getState().game;
              if (!game.collected.includes(sh.year)) {
                setGame({ collected: [...game.collected, sh.year] });
                sound.collect();
                score(250, sh.x, sh.y, `${sh.year} recovered`);
              } else score(20, sh.x, sh.y);
            } else if (solid.block) damage(solid.block, c.cx, c.cy, now);
            if (!passes) break;
          }
          // keep the memory from skimming sideways forever
          const minVy = SPEED * 0.28;
          if (Math.abs(b.vel.y) < minVy) {
            b.vel.y = Math.sign(b.vel.y || 1) * minVy;
            b.vel.setLength(SPEED);
          }
        }
        b.trail.unshift(b.pos.clone());
        if (b.trail.length > 10) b.trail.pop();
      }
      const before = s.balls.length;
      s.balls = s.balls.filter((b) => b.held || b.pos.y > LOST_Y);
      if (before > 0 && s.balls.length === 0) {
        loseSpark();
        s.respawnAt = now + 0.9;
      }

      // falling power-ups
      s.drops = s.drops.filter((d) => {
        d.y -= 2.3 * dt;
        if (Math.abs(d.x - s.keeperX) < s.keeperW / 2 + 0.25 && Math.abs(d.y - KEEPER_Y) < 0.3) {
          activate(d.kind, now);
          const sp = toScreen(d.x, d.y);
          emit({ type: "power", kind: d.kind, x: sp.x, y: sp.y });
          score(150, d.x, d.y, undefined, false);
          return false;
        }
        return d.y > LOST_Y;
      });
    }

    // during the finale the game lives in the page, not here
    const inFinale = st.finale === "running";
    if (keeperRef.current) keeperRef.current.visible = !inFinale;
    for (let i = 0; i < MAX_BALLS; i++) {
      const grp = ballRefs.current[i];
      const b = s.balls[i];
      if (grp) {
        grp.visible = !!b && !inFinale && !(live.dive && st.stage === "museum" && i > 0);
        if (b) {
          grp.position.set(b.pos.x, b.pos.y, 0.35);
          const pulse = b.held ? 1 + Math.sin(now * 3) * 0.08 : 1;
          grp.scale.setScalar(live.dive ? Math.max(0.01, 1 - (now - live.dive.t0) * 2) : pulse);
        }
      }
      if (ballMats.current[i]) ballMats.current[i].color.set(pierce ? "#ffd58a" : "#bfe2ff");
      trailRefs.current[i].forEach((sp, j) => {
        if (!sp) return;
        const p = b && !b.held ? b.trail[j] : undefined;
        sp.visible = !!p;
        if (p) {
          sp.position.set(p.x, p.y, 0.3);
          sp.material.opacity = 0.5 * (1 - j / 10);
          sp.material.color.set(pierce ? "#ffcc7a" : slow ? "#b9a6ff" : "#9fd0ff");
          sp.scale.setScalar(0.7 * (1 - j / 12));
        }
      });
    }
    if (keeperRef.current) {
      keeperRef.current.position.set(s.keeperX, KEEPER_Y, 0.2);
      const body = s.keeperW - KEEPER_H;
      if (keeperBody.current) keeperBody.current.scale.x = body;
      keeperCaps.current.forEach((c, i) => c && c.position.set((i ? 1 : -1) * body / 2, 0, 0));
      if (keeperMat.current) keeperMat.current.emissiveIntensity = 0.35 + s.keeperFlash * 1.2;
      if (keeperGlow.current) {
        keeperGlow.current.scale.set(s.keeperW * 1.6, 0.9 + s.keeperFlash * 0.5, 1);
        keeperGlow.current.material.opacity = 0.35 + s.keeperFlash * 0.5;
        keeperGlow.current.material.color.set(wide ? POWER_INFO.wide.color : COSMIC);
      }
    }
    for (let i = 0; i < MAX_DROPS; i++) {
      const grp = dropRefs.current[i];
      if (!grp) continue;
      const d = s.drops[i];
      grp.visible = !!d;
      if (d) {
        grp.position.set(d.x, d.y, 0.4);
        grp.rotation.z = Math.sin(now * 3 + i) * 0.25;
        const mat = (grp.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.color.set(POWER_INFO[d.kind].color);
        ((grp.children[1] as THREE.Sprite).material as THREE.SpriteMaterial).color.set(POWER_INFO[d.kind].color);
        const label = (grp.children[2] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (label.map !== powerTex[d.kind]) {
          label.map = powerTex[d.kind];
          label.needsUpdate = true;
        }
      }
    }

    // aim guide: predicted path from the resting memory
    const showGuide = active && !!held && !pointed;
    if (guide.current && guideMat.current) {
      guide.current.visible = showGuide;
      if (showGuide && held) {
        const pos = guideGeo.attributes.position as THREE.BufferAttribute;
        const col = guideGeo.attributes.color as THREE.BufferAttribute;
        const p = held.pos.clone();
        const v = new THREE.Vector2(Math.cos(angle), Math.sin(angle));
        const list = solids();
        let dots = 0;
        let travelled = 0;
        let sinceDot = 0;
        let hit = false;
        while (travelled < 16 && dots < 60 && !hit) {
          p.addScaledVector(v, 0.05);
          travelled += 0.05;
          sinceDot += 0.05;
          if (p.x < -W / 2 + R || p.x > W / 2 - R) v.x *= -1;
          if (p.y > H / 2 - R) v.y *= -1;
          for (const sl of list) {
            if (hitRect(p, sl.rect, n2)) {
              hit = true;
              break;
            }
          }
          if (sinceDot >= 0.36 || hit) {
            sinceDot = 0;
            const fade = 1 - travelled / 16;
            pos.setXYZ(dots, p.x, p.y, 0.05);
            const kk = hit ? 1.6 : 0.9 * fade;
            col.setXYZ(dots, 0.5 * kk, 0.75 * kk, 0.9 * kk);
            dots++;
          }
        }
        guideGeo.setDrawRange(0, dots);
        pos.needsUpdate = true;
        col.needsUpdate = true;
        guideMat.current.opacity = 0.9;
      }
    }
  });

  return (
    <group position={ARENA.center}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 0.06), 0.2, 0]}>
          <boxGeometry args={[0.05, H - 0.4, 0.05]} />
          <meshBasicMaterial color={BRONZE} />
        </mesh>
      ))}
      <mesh position={[0, H / 2 + 0.06, 0]}>
        <boxGeometry args={[W + 0.17, 0.05, 0.05]} />
        <meshBasicMaterial color={BRONZE} />
      </mesh>
      {Array.from({ length: 40 }, (_, i) => (
        <mesh key={i} position={[-W / 2 + 0.2 + (i * (W - 0.4)) / 39, LOST_Y + 0.3, 0]}>
          <boxGeometry args={[0.12, 0.02, 0.02]} />
          <meshBasicMaterial color={COSMIC} transparent opacity={0.35} />
        </mesh>
      ))}

      <group ref={keeperRef}>
        <sprite ref={keeperGlow} position={[0, -0.1, -0.1]}>
          <spriteMaterial map={glowTex} color={COSMIC} transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
        <mesh ref={keeperBody}>
          <boxGeometry args={[1, KEEPER_H, 0.22]} />
          <meshStandardMaterial ref={keeperMat} color={BRONZE} metalness={0.85} roughness={0.28} emissive={BRONZE} emissiveIntensity={0.35} />
        </mesh>
        {[0, 1].map((i) => (
          <mesh
            key={i}
            ref={(el) => {
              if (el) keeperCaps.current[i] = el;
            }}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[KEEPER_H / 2, KEEPER_H / 2, 0.22, 16]} />
            <meshStandardMaterial color={BRONZE} metalness={0.85} roughness={0.28} emissive={BRONZE} emissiveIntensity={0.35} />
          </mesh>
        ))}
        <mesh position={[0, KEEPER_H / 2 + 0.005, 0.11]}>
          <boxGeometry args={[0.6, 0.012, 0.01]} />
          <meshBasicMaterial color={COSMIC} />
        </mesh>
      </group>

      <points ref={guide} geometry={guideGeo} frustumCulled={false}>
        <pointsMaterial ref={guideMat} map={glowTex} size={0.2} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>

      {DECADES.map((d, i) =>
        broken.includes(d.id) ? (
          yearsOfDecade(d).map((y, k) => <YearShard key={y} sim={shardsRef} decadeId={d.id} index={k} targeted={targeted} />)
        ) : (
          <Monolith key={d.id} sim={blocksRef} index={i} glass={glass} />
        ),
      )}
      {!broken.includes("d2020") && <Shield rects={shieldRef} />}
      {bursts.map((b) => (
        <Burst key={b.id} spec={b} onDone={(id) => setBursts((l) => l.filter((x) => x.id !== id))} />
      ))}

      {Array.from({ length: MAX_DROPS }, (_, i) => (
        <group
          key={i}
          visible={false}
          ref={(el) => {
            if (el) dropRefs.current[i] = el;
          }}
        >
          <mesh>
            <circleGeometry args={[0.3, 32]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <sprite scale={1.5}>
            <spriteMaterial map={glowTex} color="#ffffff" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
          <mesh position={[0, 0, 0.01]}>
            <planeGeometry args={[0.5, 0.5]} />
            <meshBasicMaterial map={powerTex.multi} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {Array.from({ length: MAX_BALLS }, (_, i) => (
        <group key={i}>
          <group
            ref={(el) => {
              if (el) ballRefs.current[i] = el;
            }}
            visible={i === 0}
          >
            <mesh>
              <sphereGeometry args={[R, 24, 16]} />
              <meshBasicMaterial color="#f4fbff" toneMapped={false} />
            </mesh>
            <sprite scale={1.6}>
              <spriteMaterial
                ref={(el) => {
                  if (el) ballMats.current[i] = el;
                }}
                map={glowTex}
                color="#bfe2ff"
                transparent
                opacity={0.9}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                toneMapped={false}
              />
            </sprite>
            {i === 0 && <pointLight color="#cfe8ff" intensity={2.5} distance={5} />}
          </group>
          {Array.from({ length: 10 }, (_, j) => (
            <sprite
              key={j}
              ref={(el) => {
                if (el) trailRefs.current[i][j] = el;
              }}
              visible={false}
            >
              <spriteMaterial map={glowTex} color="#9fd0ff" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
            </sprite>
          ))}
        </group>
      ))}
    </group>
  );
}
