"use client";

import gsap from "gsap";
import { ARCHIVE_YEARS } from "@/data/archive";
import { sound } from "@/lib/sound";
import { getState, live, setState } from "./store";

let veil: HTMLElement | null = null;
let busy = false;
let archiveScroll = 0;

export function registerVeil(el: HTMLElement | null) {
  veil = el;
}

const fade = (to: number, duration: number) =>
  new Promise<void>((resolve) => {
    if (!veil) return resolve();
    gsap.to(veil, { opacity: to, duration: live.reducedMotion ? 0.01 : duration, ease: "power2.inOut", onComplete: resolve });
  });

const yearHash = (y: number) => `#year-${y}`;

export function yearFromHash(hash = window.location.hash): number | null {
  const m = /^#year-(\d{4})$/.exec(hash);
  const y = m ? Number(m[1]) : NaN;
  return ARCHIVE_YEARS.includes(y) ? y : null;
}

export async function openYear(year: number, { fromDive = false, push = true } = {}) {
  if (busy || !ARCHIVE_YEARS.includes(year)) return;
  busy = true;
  const st = getState();
  if (st.stage === "museum") archiveScroll = window.scrollY;
  if (st.indexOpen) setState({ indexOpen: false });
  if (!fromDive) sound.enter();
  sound.stopDrone();
  if (fromDive) await new Promise((r) => setTimeout(r, live.reducedMotion ? 0 : 650));
  await fade(1, fromDive ? 0.55 : 0.7);
  if (push && window.location.hash !== yearHash(year)) history.pushState({ year }, "", yearHash(year));
  live.exhibition = 0;
  setState({ stage: "exhibition", year });
  window.scrollTo({ top: 0, behavior: "instant" });
  await new Promise((r) => setTimeout(r, 120));
  live.dive = null;
  await fade(0, 1.1);
  document.getElementById("exhibition-title")?.focus({ preventScroll: true });
  busy = false;
}

export async function returnToArchive({ push = true } = {}) {
  if (busy) return;
  busy = true;
  await fade(1, 0.6);
  if (push && window.location.hash) history.pushState({}, "", window.location.pathname + window.location.search);
  live.dive = null;
  live.entrance = 1;
  setState({ stage: "museum", year: null, archiveReached: true });
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  const archive = document.getElementById("archive");
  const top = archive ? archive.offsetTop : archiveScroll;
  window.scrollTo({ top: archiveScroll > 0 ? Math.max(top, archiveScroll) : top, behavior: "instant" });
  if (getState().sound) sound.startDrone();
  await fade(0, 0.9);
  document.getElementById("archive-surface")?.focus({ preventScroll: true });
  busy = false;
}

export function handlePopState() {
  const y = yearFromHash();
  const st = getState();
  if (st.stage === "outro") return; // the outro has its own way back
  if (y && (st.stage !== "exhibition" || st.year !== y)) void openYear(y, { push: false });
  else if (!y && st.stage === "exhibition") void returnToArchive({ push: false });
}
