"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ChevronDown } from "lucide-react";
import { getState, live, setState } from "./store";

const LINES: { from: number; to: number; align: "left" | "right" | "center"; eyebrow?: string; body: React.ReactNode; small?: string }[] = [
  {
    from: 0.13,
    to: 0.28,
    align: "left",
    eyebrow: "2046 → 2026",
    body: "Vous revenez de 2046.",
    small: "Le voyage dans le temps a réussi. Le retour ne s’est pas passé comme prévu.",
  },
  {
    from: 0.31,
    to: 0.46,
    align: "right",
    eyebrow: "Quelque chose ne va pas",
    body: (
      <>
        Vos souvenirs du futur
        <br />
        <span className="memory-fading">s’effacent</span>.
      </>
    ),
    small: "Des noms, des dates, des visages. Chaque pas en arrière dans le temps en emporte un peu plus.",
  },
  {
    from: 0.49,
    to: 0.63,
    align: "left",
    eyebrow: "L’archive",
    body: "Quarante ans d’accomplissements humains sont conservés sous le Louvre.",
    small: "De 2006 à 2046. L’histoire jusqu’à aujourd’hui, et ce dont vous vous souvenez de la suite.",
  },
  {
    from: 0.66,
    to: 0.79,
    align: "center",
    eyebrow: "Votre mission",
    body: "Brisez les décennies. Retrouvez les années. Restaurez vos souvenirs.",
  },
];

export default function EntranceJourney({ revealed }: { revealed: boolean }) {
  const section = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = section.current;
    if (!el) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom top",
        onUpdate: (self) => {
          live.entrance = self.progress;
          if (self.progress > 0.94 && !getState().archiveReached) setState({ archiveReached: true });
        },
        onRefresh: (self) => {
          live.entrance = self.progress;
        },
      });

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: live.reducedMotion ? true : 0.9 },
      });
      tl.to("[data-identity]", { yPercent: -60, opacity: 0, duration: 0.1 }, 0.015);
      tl.to("[data-cue]", { opacity: 0, duration: 0.03 }, 0.005);
      gsap.utils.toArray<HTMLElement>("[data-line]").forEach((line) => {
        const from = Number(line.dataset.from);
        const to = Number(line.dataset.to);
        const words = line.querySelectorAll("[data-depth]");
        tl.fromTo(line, { opacity: 0, filter: "blur(10px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.035 }, from);
        words.forEach((w) => {
          const depth = Number((w as HTMLElement).dataset.depth);
          tl.fromTo(w, { y: 90 * depth }, { y: -90 * depth, duration: to - from }, from);
        });
        tl.to(line, { opacity: 0, filter: "blur(8px)", duration: 0.03 }, to - 0.03);
      });
      tl.fromTo("[data-descend]", { opacity: 0 }, { opacity: 1, duration: 0.03 }, 0.82);
      tl.to("[data-descend]", { opacity: 0, duration: 0.03 }, 0.93);
      tl.set({}, {}, 1);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={section} id="entrance" aria-label="Entrée du musée" className="relative h-[620vh]">
      <div className="sticky top-0 h-svh overflow-hidden">
        <div data-identity className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          {revealed && (
            <>
              <p className="reveal-step eyebrow text-[#6d5532]!" style={{ animationDelay: "1.2s" }}>
                Une archive du futur, conservée au Louvre en 2026
              </p>
              <h1
                className="reveal-step mt-6 font-display text-5xl font-light tracking-[0.14em] text-[#1a1611] sm:text-7xl lg:text-8xl"
                style={{ animationDelay: "1.6s" }}
              >
                MUSÉE DE L’HUMANITÉ
              </h1>
              <p className="reveal-step mt-5 font-display text-2xl tracking-[0.34em] text-[#8a6d40] sm:text-3xl" style={{ animationDelay: "2.1s" }}>
                2006 — 2046
              </p>
            </>
          )}
        </div>

        <div data-cue className="absolute inset-x-0 bottom-10">
          {revealed && (
            <p
              className="reveal-step flex flex-col items-center gap-2 text-[0.68rem] uppercase tracking-[0.32em] text-[#4b3d2a]"
              style={{ animationDelay: "3.2s" }}
            >
              Faites défiler pour entrer
              <ChevronDown aria-hidden className="h-4 w-4 animate-bounce" />
            </p>
          )}
        </div>

        {LINES.map((l, i) => (
          <div
            key={i}
            data-line
            data-from={l.from}
            data-to={l.to}
            className={`absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 opacity-0 sm:px-14 ${
              l.align === "left" ? "text-left" : l.align === "right" ? "text-right" : "text-center"
            }`}
          >
            <div className={`max-w-3xl ${l.align === "right" ? "ml-auto" : l.align === "center" ? "mx-auto" : ""}`}>
              {l.eyebrow && (
                <p data-depth="0.4" className="eyebrow text-[#7a5f37]!">
                  {l.eyebrow}
                </p>
              )}
              <p data-depth="1" className="wall-text mt-4 font-display text-4xl font-light leading-[1.08] text-[#16120d] sm:text-6xl">
                {l.body}
              </p>
              {l.small && (
                <p data-depth="1.6" className={`mt-6 max-w-md text-base leading-relaxed text-[#3d3326] ${l.align === "right" ? "ml-auto" : ""}`}>
                  {l.small}
                </p>
              )}
            </div>
          </div>
        ))}

        <p data-descend className="absolute inset-x-0 bottom-12 text-center text-[0.68rem] uppercase tracking-[0.36em] text-mist opacity-0">
          Descente vers l’archive
        </p>
      </div>
    </section>
  );
}
