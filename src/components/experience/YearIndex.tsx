"use client";

import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import { DECADES, FIRST_EXHIBIT_YEAR, isSpeculativeYear, itemsForYear, yearsOfDecade } from "@/data/archive";
import { useMuseumProgress } from "@/hooks/useMuseumProgress";
import { openYear } from "./navigation";
import { setState, useExperience } from "./store";

export default function YearIndex() {
  const open = useExperience((s) => s.indexOpen);
  const ref = useRef<HTMLDialogElement>(null);
  const { isRestored } = useMuseumProgress();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={() => setState({ indexOpen: false })}
      aria-labelledby="index-title"
      className="year-index m-auto max-h-[88svh] w-[min(980px,94vw)] overflow-y-auto border border-bronze/25 bg-[#0d0c0b]/95 p-0 text-ivory backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone bg-[#0d0c0b] px-6 py-4">
        <div>
          <p className="eyebrow text-cosmic!">Index des années</p>
          <h2 id="index-title" className="mt-1 font-display text-2xl font-light">
            Toutes les années de l’archive
          </h2>
        </div>
        <button type="button" onClick={() => setState({ indexOpen: false })} className="p-2 text-mist hover:text-ivory" aria-label="Fermer l’index des années">
          <X aria-hidden className="h-5 w-5" />
        </button>
      </div>
      <div className="grid gap-8 px-6 py-6 sm:grid-cols-2 lg:grid-cols-3">
        {DECADES.map((d) => (
          <section key={d.id} aria-labelledby={`idx-${d.id}`}>
            <h3 id={`idx-${d.id}`} className="eyebrow border-b border-stone pb-2">
              {d.label}
            </h3>
            <ul className="mt-2">
              {yearsOfDecade(d).map((y) => {
                const items = itemsForYear(y);
                const spec = isSpeculativeYear(y);
                const done = items.every((i) => isRestored(i.id));
                return (
                  <li key={y}>
                    <button
                      type="button"
                      onClick={() => void openYear(y)}
                      className="group grid w-full grid-cols-[3.4rem_minmax(0,1fr)_1rem] items-baseline gap-2 py-2 text-left"
                    >
                      <span className={`font-display text-xl tabular-nums ${spec ? "text-cosmic" : "text-bronze"} group-hover:text-ivory`}>{y}</span>
                      <span className="text-sm leading-snug text-mist group-hover:text-ivory">
                        {items.map((i) => i.title).join(" · ")}
                        {spec && <span className="ml-2 text-[0.6rem] uppercase tracking-[0.18em] text-cosmic">Spéculatif</span>}
                        {y === FIRST_EXHIBIT_YEAR && <span className="ml-2 text-[0.6rem] uppercase tracking-[0.18em] text-bronze">Objet 01</span>}
                      </span>
                      {done ? <Check aria-label="souvenir retrouvé" className="h-3.5 w-3.5 text-cosmic" /> : <span />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  );
}
