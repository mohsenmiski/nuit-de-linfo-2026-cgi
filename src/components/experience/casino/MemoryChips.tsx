"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { onMemoryRestored, useMuseumProgress } from "@/hooks/useMuseumProgress";
import { chipsFor } from "@/lib/futureCasino";
import { live } from "../store";
import ChipIcon from "./ChipIcon";

/** French plural: 0 and 1 take the singular. */
const fr = (n: number, one: string, many: string) => `${n} ${n <= 1 ? one : many}`;

export default function MemoryChips({ compact = false }: { compact?: boolean }) {
  const { restored } = useMuseumProgress();
  const chips = chipsFor(restored);
  const target = useRef<HTMLSpanElement>(null);
  const last = useRef<number | null>(null);
  // Only a memory restored in this visit makes chips fly: loading saved progress (or hydrating) does not.
  const earned = useRef(false);
  useEffect(() => onMemoryRestored(() => void (earned.current = true)), []);

  useEffect(() => {
    const prev = last.current;
    last.current = chips.total;
    const fly = earned.current;
    earned.current = false;
    if (!fly || prev === null || chips.total <= prev || !target.current) return;
    const to = target.current.getBoundingClientRect();
    if (to.width === 0) return;
    const gained = chips.total - prev;
    for (let i = 0; i < Math.min(gained, 3); i++) {
      const el = document.createElement("div");
      el.className = "chip-flyer";
      el.setAttribute("aria-hidden", "true");
      el.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="#080B12" stroke="#C6A56A" stroke-width="1.6"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#C6A56A" stroke-opacity="0.45" stroke-width="0.8"/><circle cx="12" cy="12" r="2.3" fill="#C6A56A"/></svg>`;
      document.body.appendChild(el);
      const x0 = window.innerWidth / 2 - 14 + (i - 1) * 26;
      const y0 = window.innerHeight * 0.55;
      gsap.set(el, { x: x0, y: y0, scale: 1.6, opacity: 0 });
      const tl = gsap.timeline({ delay: i * 0.12, onComplete: () => el.remove() });
      if (live.reducedMotion) {
        tl.to(el, { opacity: 1, duration: 0.2 }).to(el, { opacity: 0, duration: 0.3, delay: 0.4 });
      } else {
        tl.to(el, { opacity: 1, scale: 1.3, duration: 0.35, ease: "power2.out" })
          .to(el, { x: to.left + to.width / 2 - 14, y: to.top + to.height / 2 - 14, scale: 0.5, rotate: 540, duration: 1.1, ease: "power3.inOut" })
          .to(el, { opacity: 0, duration: 0.2 });
      }
    }
    gsap.fromTo(target.current, { scale: 1 }, { scale: 1.35, duration: 0.18, yoyo: true, repeat: 1, delay: live.reducedMotion ? 0 : 1.4 });
  }, [chips.total]);

  const label = `${fr(chips.total, "jeton", "jetons")} de mémoire : ${fr(chips.discovered, "souvenir découvert", "souvenirs découverts")}, ${fr(chips.completed, "année terminée", "années terminées")}, ${fr(chips.special, "exploit spécial", "exploits spéciaux")}`;
  return (
    <p className="flex items-center gap-1.5 text-[0.62rem] uppercase tracking-[0.2em] text-mist" title={label}>
      <span className="sr-only">{label}</span>
      {!compact && (
        <span aria-hidden className="hidden lg:inline">
          Jetons de mémoire
        </span>
      )}
      <span ref={target} aria-hidden className="inline-flex items-center gap-1">
        <ChipIcon className="h-4 w-4" />
        <span className="tabular-nums text-[#C6A56A]">{String(chips.total).padStart(2, "0")}</span>
      </span>
    </p>
  );
}
