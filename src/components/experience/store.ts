"use client";

import { useSyncExternalStore } from "react";
import type * as THREE from "three";
import { DECADES, yearsOfDecade } from "@/data/archive";
import type { ChipAllocation, FutureCardData } from "@/lib/futureCasino";

// Per-frame values live in `live`, so scrolling and the game never re-render React.

export type Stage = "museum" | "exhibition" | "outro";

export type OutroPhase =
  | "idle"
  | "exiting" // leaving the exhibition, travelling to the casino
  | "welcome" // the casino and the Dealer's introduction
  | "betting" // placing Memory Chips
  | "spinning"
  | "reveal" // the winning sector, particles to the Dealer
  | "dealing" // the Dealer writes the card (AI)
  | "card"
  | "leaving" // the casino falls away, Earth appears
  | "earth" // Earth in 2046 and the final message
  | "complete"; // the two final choices

export type CasinoState = {
  phase: OutroPhase;
  allocation: ChipAllocation;
  pocket: number;
  card: FutureCardData | null;
  source: "dealer" | "house" | null;
  round: number;
};
export const EMPTY_ALLOCATION: ChipAllocation = { green: 0, ai: 0, energy: 0, collapse: 0 };

type State = {
  introDone: boolean;
  worldReady: boolean;
  stage: Stage;
  year: number | null;
  broken: readonly string[];
  landed: readonly number[];
  archiveReached: boolean;
  sound: boolean;
  indexOpen: boolean;
  game: GameState;
  finale: "idle" | "running" | "done";
  casino: CasinoState;
};

export type PowerKind = "multi" | "pierce" | "slow" | "wide";
export type GameState = {
  score: number;
  combo: number;
  bestCombo: number;
  sparks: number;
  powers: readonly PowerKind[];
  collected: readonly number[];
};
export const SPARKS = 3;
const freshGame = (): GameState => ({ score: 0, combo: 0, bestCombo: 0, sparks: SPARKS, powers: [], collected: [] });

const ARCHIVE_KEY = "moh-archive-v1";
const SOUND_KEY = "moh-sound";

const initial: State = {
  introDone: false,
  worldReady: false,
  stage: "museum",
  year: null,
  broken: [],
  landed: [],
  archiveReached: false,
  sound: true,
  indexOpen: false,
  game: freshGame(),
  finale: "idle",
  casino: { phase: "idle", allocation: EMPTY_ALLOCATION, pocket: -1, card: null, source: null, round: 0 },
};

let state: State = initial;
const listeners = new Set<() => void>();

export const getState = () => state;

export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  if (patch.broken) {
    try {
      localStorage.setItem(ARCHIVE_KEY, JSON.stringify(patch.broken));
    } catch {
      /* storage unavailable */
    }
  }
  if (patch.sound !== undefined) {
    try {
      localStorage.setItem(SOUND_KEY, patch.sound ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }
  listeners.forEach((l) => l());
}

export function hydrateExperience() {
  let broken: string[] = [];
  let sound = true;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(ARCHIVE_KEY) ?? "[]");
    const valid = new Set(DECADES.map((d) => d.id));
    if (Array.isArray(parsed)) broken = parsed.filter((x): x is string => typeof x === "string" && valid.has(x));
    sound = localStorage.getItem(SOUND_KEY) !== "0";
  } catch {
    /* storage unavailable */
  }
  const landed = DECADES.filter((d) => broken.includes(d.id)).flatMap(yearsOfDecade);
  state = { ...state, broken, sound, landed };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function setGame(patch: Partial<GameState>) {
  setState({ game: { ...state.game, ...patch } });
}
export const resetGame = () => setState({ game: freshGame() });
export function setCasino(patch: Partial<CasinoState>) {
  setState({ casino: { ...state.casino, ...patch } });
}

export function useExperience<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(initial),
  );
}

// Events (game → HTML)

export type ExperienceEvent =
  | { type: "decade-broken"; decadeId: string; x: number; y: number }
  | { type: "decade-hit"; decadeId: string; hits: number }
  | { type: "year-hit"; year: number; x: number; y: number }
  | { type: "score"; points: number; combo: number; x: number; y: number; label?: string }
  | { type: "power"; kind: PowerKind; x: number; y: number }
  | { type: "spark-lost"; sparks: number; forgot: boolean }
  | { type: "all-broken" };

const eventListeners = new Set<(e: ExperienceEvent) => void>();
export function emit(e: ExperienceEvent) {
  eventListeners.forEach((l) => l(e));
}
export function onExperienceEvent(l: (e: ExperienceEvent) => void) {
  eventListeners.add(l);
  return () => {
    eventListeners.delete(l);
  };
}

// Per-frame values (not reactive)

export const live = {
  /** 0 at the doors, 1 when the camera has settled in the archive. */
  entrance: 0,
  revealStart: -1,
  /** Scroll position through the current exhibition, in stations (0 = opening). Raw and eased for the camera. */
  exhibition: 0,
  exhibitionRaw: 0,
  camera: null as THREE.PerspectiveCamera | null,
  aim: { mode: "pointer" as "pointer" | "angle", x: 0, y: 0.4, angle: Math.PI / 2 },
  steer: 0,
  /** Set by the game each frame: the current aim angle (radians, 0 = right, π/2 = up). */
  aimAngle: Math.PI / 2,
  launches: 0,
  dive: null as { year: number; t0: number; x: number; y: number; z: number } | null,
  reducedMotion: false,
  lowPower: false,
  casino: {
    active: false,
    origin: null as { x: number; y: number; z: number; yaw: number } | null,
    exit: 0, // 0..1 exhibition → casino
    view: "table" as "table" | "wheel" | "pocket" | "dealer" | "card",
    lights: 0,
    dark: 0,
    wheel: 0, // wheel rotation (radians)
    spinFrom: 0,
    spinTurns: 5,
    ball: 0, // 0..1 ball progress during a spin
    spinning: false,
    winner: -1,
    glow: 0,
    particles: 0,
    dealer: 0.35,
    chip: 0, // the golden object before the card
    leave: 0, // 0..1 casino → Earth
    decay: 0, // 0..1 Earth in 2046
  },
};
