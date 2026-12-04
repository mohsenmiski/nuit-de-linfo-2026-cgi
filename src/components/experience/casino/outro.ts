"use client";

import gsap from "gsap";
import { forgetMemories } from "@/hooks/useMuseumProgress";
import { sound } from "@/lib/sound";
import { TIMELINE } from "@/data/timeline";
import {
  OUTCOMES,
  POCKETS,
  TABLE_STAKE,
  drawPocket,
  houseReading,
  isCard,
  sanitizeContext,
  type ChipAllocation,
  type FutureCardData,
} from "@/lib/futureCasino";
import { returnToArchive } from "../navigation";
import { EMPTY_ALLOCATION, getState, live, resetGame, setCasino, setState } from "../store";

const C = () => live.casino;
const phase = () => getState().casino.phase;
let current: gsap.core.Timeline | null = null;
let fetchAbort: AbortController | null = null;
let dealt: Promise<{ card: FutureCardData; source: "dealer" | "house" }> | null = null;

const slow = (s: number) => (live.reducedMotion ? Math.min(0.6, s * 0.15) : s);
const run = (tl: gsap.core.Timeline) => {
  current?.kill();
  current = tl;
  return tl;
};

function resetLive() {
  Object.assign(C(), {
    exit: 0,
    view: "table",
    lights: 0,
    dark: 0,
    ball: 0,
    spinning: false,
    winner: -1,
    glow: 0,
    particles: 0,
    dealer: 0.5,
    chip: 0,
    leave: 0,
    decay: 0,
  });
}

export function enterOutro() {
  const st = getState();
  if (st.stage !== "exhibition" || st.casino.phase !== "idle") return;
  const cam = live.camera;
  if (cam) {
    const dir = cam.getWorldDirection(cam.position.clone());
    C().origin = { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: Math.atan2(-dir.x, -dir.z) };
  } else C().origin = { x: 0, y: 0, z: 0, yaw: 0 };
  resetLive();
  setCasino({ phase: "exiting", allocation: EMPTY_ALLOCATION, pocket: -1, card: null, source: null, round: 0 });
  sound.stopDrone();
  sound.enter();

  const page = document.querySelector<HTMLElement>(".exhibition");
  const tl = run(gsap.timeline());
  tl.to(page, { opacity: 0, duration: slow(0.9), ease: "power2.in" });
  tl.call(() => {
    document.documentElement.dataset.outro = "1";
    C().active = true;
    setState({ stage: "outro" });
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  tl.to(C(), { exit: 1, duration: slow(7.2), ease: "none" });
  tl.to(C(), { lights: 1, duration: slow(2.2), ease: "power2.out" }, "-=2.4");
  tl.call(() => setCasino({ phase: "welcome" }));
}

export function meetDealer() {
  if (phase() !== "welcome") return;
  C().view = "table";
  gsap.to(C(), { dealer: 0.75, duration: slow(1.4) });
  setCasino({ phase: "betting" });
}

/** The fair draw happens here, before any animation: the wheel only shows the result. */
export function confirmBet(allocation: ChipAllocation, stake: number) {
  if (phase() !== "betting") return;
  const placed = OUTCOMES.reduce((s, o) => s + allocation[o], 0);
  if (placed !== Math.min(stake, TABLE_STAKE) || placed < 1) return;
  const pocket = drawPocket();
  setCasino({ phase: "spinning", allocation, pocket, card: null, source: null, round: getState().casino.round + 1 });
  sound.chip();

  const c = C();
  c.view = "wheel";
  c.winner = -1;
  c.glow = 0;
  c.particles = 0;
  c.ball = 0;
  c.spinning = true;
  c.spinFrom = c.wheel;
  c.spinTurns = live.reducedMotion ? 1 : 5;
  const duration = live.reducedMotion ? 0.9 : 4.4;
  const tl = run(gsap.timeline({ delay: live.reducedMotion ? 0.1 : 0.9 }));
  // one parameter drives wheel and ball together: the scene turns it into a decelerating spin
  tl.to(c, { ball: 1, duration, ease: "none" });
  tl.call(() => {
    c.spinning = false;
    c.winner = pocket;
    sound.settle();
    setCasino({ phase: "reveal" });
    revealOutcome(allocation, POCKETS[pocket]);
  });
}

function revealOutcome(allocation: ChipAllocation, outcome: (typeof POCKETS)[number]) {
  const c = C();
  dealt = requestCard(allocation, outcome);
  const tl = run(gsap.timeline());
  tl.to(c, { glow: 1, duration: slow(0.9), ease: "power2.out" });
  tl.call(() => void (c.view = "pocket"));
  tl.to({}, { duration: slow(1.8) });
  tl.call(() => void (c.view = "dealer"));
  tl.to(c, { particles: 1, duration: slow(2.6), ease: "power1.inOut" });
  tl.to(c, { dealer: 1, duration: slow(1.2) }, "-=1.2");
  tl.call(() => {
    setCasino({ phase: "dealing" });
    const started = performance.now();
    void dealt!.then(({ card, source }) => {
      const wait = Math.max(0, (live.reducedMotion ? 300 : 2200) - (performance.now() - started));
      window.setTimeout(() => {
        if (phase() !== "dealing") return;
        c.view = "card";
        setCasino({ phase: "card", card, source });
        sound.reveal();
      }, wait);
    });
  });
}

/** Falls back to the house reading on any failure or after 22 s. */
async function requestCard(allocation: ChipAllocation, outcome: (typeof POCKETS)[number]) {
  const restored = readRestored();
  const years = [...new Set(TIMELINE.filter((t) => restored.includes(t.id)).map((t) => t.year))];
  const payload = { currentYear: getState().year, exploredYears: years, discoveredIds: restored, allocation, outcome };
  const ctx = sanitizeContext(payload)!;
  fetchAbort?.abort();
  const ctrl = new AbortController();
  fetchAbort = ctrl;
  const timer = window.setTimeout(() => ctrl.abort(), 22_000);
  try {
    const res = await fetch("/api/future-dealer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { card?: unknown; source?: string };
    if (!isCard(data.card)) throw new Error("bad card");
    return { card: data.card, source: data.source === "dealer" ? ("dealer" as const) : ("house" as const) };
  } catch {
    return { card: houseReading(ctx), source: "house" as const };
  } finally {
    window.clearTimeout(timer);
  }
}

function readRestored(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem("moh-memories-v2") ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function spinAgain() {
  if (phase() !== "card") return;
  const c = C();
  c.view = "table";
  gsap.to(c, { glow: 0, particles: 0, dealer: 0.75, duration: slow(0.8) });
  c.winner = -1;
  setCasino({ phase: "betting", card: null, source: null, pocket: -1 });
}

export function leaveCasino() {
  if (phase() !== "card") return;
  setCasino({ phase: "leaving" });
  const c = C();
  const tl = run(gsap.timeline());
  tl.to(c, { dealer: 0, glow: 0, duration: slow(2.2), ease: "power2.inOut" }, slow(0.8));
  tl.to(c, { lights: 0, duration: slow(3), ease: "power2.inOut" }, slow(1.6));
  tl.call(() => sound.earth(), [], slow(2));
  tl.to(c, { leave: 1, duration: slow(8), ease: "none" }, slow(2));
  tl.to(c, { decay: 0.75, duration: slow(10), ease: "power1.inOut" }, slow(8.5));
  tl.call(() => setCasino({ phase: "earth" }), [], slow(8.6));
}

export function finishMessage() {
  if (phase() !== "earth") return;
  setCasino({ phase: "complete" });
}

export function skipOutro() {
  const p = phase();
  if (p === "exiting" || p === "leaving") current?.progress(1);
  else if (p === "spinning" || p === "reveal") current?.progress(1);
}

function leaveOutroState() {
  current?.kill();
  current = null;
  fetchAbort?.abort();
  dealt = null;
  delete document.documentElement.dataset.outro;
}

export async function outroToArchive() {
  const p = phase();
  if (p !== "complete" && p !== "earth") return;
  setCasino({ phase: "idle" });
  leaveOutroState();
  await returnToArchive();
  C().active = false;
  resetLive();
}

export function startAgain() {
  const p = phase();
  if (p !== "complete" && p !== "earth") return;
  leaveOutroState();
  forgetMemories();
  setState({ broken: [], landed: [] });
  resetGame();
  try {
    sessionStorage.removeItem("moh-intro-seen");
  } catch {
    /* ignore */
  }
  window.location.replace(window.location.pathname);
}
