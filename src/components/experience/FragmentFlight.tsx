"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { DECADES, yearsOfDecade } from "@/data/archive";
import { sound } from "@/lib/sound";
import { getState, live, onExperienceEvent, setState } from "./store";

export default function FragmentFlight() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(
    () =>
      onExperienceEvent((e) => {
        if (e.type !== "decade-broken") return;
        const d = DECADES.find((x) => x.id === e.decadeId);
        const root = layer.current;
        if (!d || !root) return;
        const years = yearsOfDecade(d);
        // wait one frame so the header has rendered the (still invisible) chips
        requestAnimationFrame(() => {
          years.forEach((year, i) => {
            const chip = document.querySelector<HTMLElement>(`[data-year-chip="${year}"]`);
            const land = () => {
              const st = getState();
              if (!st.landed.includes(year)) setState({ landed: [...st.landed, year] });
              sound.land();
            };
            if (!chip || live.reducedMotion) return land();
            const r = chip.getBoundingClientRect();
            const dot = document.createElement("div");
            dot.className = "fragment-dot";
            root.appendChild(dot);
            const tx = r.left + r.width / 2;
            const ty = r.top + r.height / 2;
            const midX = (e.x + tx) / 2 + (i - years.length / 2) * 40;
            const midY = Math.min(e.y, ty) + (e.y - ty) * 0.25;
            gsap.set(dot, { x: e.x + (Math.random() - 0.5) * 80, y: e.y + (Math.random() - 0.5) * 120, scale: 0.4, opacity: 0 });
            const tl = gsap.timeline({ delay: 0.35 + i * 0.12, onComplete: () => dot.remove() });
            tl.to(dot, { opacity: 1, scale: 1, duration: 0.25 });
            tl.to(dot, { x: midX, y: midY, duration: 0.55, ease: "power1.out" });
            tl.to(dot, { x: tx, y: ty, duration: 0.6, ease: "power2.in", onComplete: land });
            tl.to(dot, { scale: 2.4, opacity: 0, duration: 0.35 });
          });
        });
      }),
    [],
  );

  return <div ref={layer} aria-hidden className="pointer-events-none fixed inset-0 z-[41]" />;
}
