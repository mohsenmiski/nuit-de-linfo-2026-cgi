"use client";

import { ListOrdered, Volume2, VolumeX } from "lucide-react";
import { DECADES, FIRST_EXHIBIT_YEAR, isSpeculativeYear, yearsOfDecade } from "@/data/archive";
import { useMuseumProgress } from "@/hooks/useMuseumProgress";
import { sound } from "@/lib/sound";
import { openYear, returnToArchive } from "./navigation";
import { getState, setState, useExperience } from "./store";
import MemoryChips from "./casino/MemoryChips";

export default function ArchiveHeader() {
  const reached = useExperience((s) => s.archiveReached);
  const stage = useExperience((s) => s.stage);
  const broken = useExperience((s) => s.broken);
  const landed = useExperience((s) => s.landed);
  const current = useExperience((s) => s.year);
  const soundOn = useExperience((s) => s.sound);
  const { count, total } = useMuseumProgress();
  const visible = stage !== "outro" && (reached || stage === "exhibition");

  return (
    <header
      className={`archive-header fixed inset-x-0 top-0 z-40 transition-[opacity,transform] duration-1000 ease-out ${
        visible ? "opacity-100" : "pointer-events-none -translate-y-3 opacity-0"
      }`}
      inert={!visible}
    >
      <div className="flex h-14 items-center gap-3 border-b border-bronze/20 bg-ink/55 px-3 backdrop-blur-md sm:gap-5 sm:px-6">
        <a
          href="#archive"
          onClick={(e) => {
            if (getState().stage === "exhibition") {
              e.preventDefault();
              void returnToArchive();
            }
          }}
          data-brick
          className="shrink-0 font-display text-lg tracking-[0.18em] text-ivory"
          aria-label="Musée de l’Humanité : retour à l’archive"
        >
          MdH
        </a>

        <nav aria-label="Années retrouvées" className="year-rail min-w-0 flex-1 overflow-x-auto">
          <ol className="flex w-max items-center gap-3 py-2 sm:gap-4">
            {DECADES.map((d) => {
              const open = broken.includes(d.id);
              return (
                <li key={d.id} className="flex items-center gap-1.5">
                  {!open ? (
                    <span data-brick className="flex items-center gap-1.5 text-[0.6rem] uppercase tracking-[0.18em] text-mist/50" title={`${d.label} : encore scellée`}>
                      <span aria-hidden className="block h-px w-6 bg-gradient-to-r from-transparent via-bronze/50 to-transparent" />
                      <span>
                        {d.from}–{String(d.to).slice(2)}
                      </span>
                      <span className="sr-only">scellée</span>
                    </span>
                  ) : (
                    <ol className="flex items-center gap-1" aria-label={d.label}>
                      {yearsOfDecade(d).map((y) => {
                        const here = landed.includes(y);
                        const spec = isSpeculativeYear(y);
                        const active = current === y;
                        return (
                          <li key={y}>
                            <button
                              type="button"
                              data-year-chip={y}
                              data-brick
                              tabIndex={here ? 0 : -1}
                              onClick={() => void openYear(y)}
                              aria-current={active ? "page" : undefined}
                              aria-label={`${y}${spec ? ", spéculative" : ""}${y === FIRST_EXHIBIT_YEAR ? ", exposition 01" : ""}`}
                              className={`year-chip relative px-1.5 py-0.5 font-display text-[0.95rem] tabular-nums transition-[opacity,color,background-color] duration-500 ${
                                here ? "opacity-100" : "pointer-events-none opacity-0"
                              } ${spec ? "text-cosmic" : "text-bronze"} ${active ? "bg-ivory/10 text-ivory!" : "hover:text-ivory"}`}
                            >
                              {y}
                              {spec && <span aria-hidden className="absolute inset-x-1 bottom-0 border-b border-dashed border-cosmic/60" />}
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <p data-brick className="hidden items-center gap-2 text-[0.62rem] uppercase tracking-[0.2em] text-mist md:flex" aria-label={`Souvenirs retrouvés : ${count} sur ${total}`}>
            <span aria-hidden className="relative block h-px w-16 bg-stone">
              <span className="absolute inset-y-0 left-0 bg-cosmic shadow-[0_0_8px_rgba(127,180,214,0.9)] transition-[width] duration-1000" style={{ width: `${(count / total) * 100}%` }} />
            </span>
            <span aria-hidden>
              Souvenirs <span className="tabular-nums text-ivory">{count}</span>/{total}
            </span>
          </p>
          <span className="text-[0.62rem] tabular-nums text-mist md:hidden" aria-label={`Souvenirs retrouvés : ${count} sur ${total}`}>
            {count}/{total}
          </span>
          <div data-brick>
            <MemoryChips />
          </div>
          <button
            type="button"
            data-brick
            onClick={() => setState({ indexOpen: true })}
            className="inline-flex items-center gap-1.5 text-[0.62rem] uppercase tracking-[0.2em] text-mist transition-colors hover:text-ivory"
          >
            <ListOrdered aria-hidden className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Index</span>
            <span className="sr-only sm:hidden">Index des années</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setState({ sound: next });
              sound.setEnabled(next);
              if (next && getState().stage === "museum") sound.startDrone();
            }}
            data-brick
            aria-pressed={soundOn}
            aria-label="Son"
            className="text-mist transition-colors hover:text-ivory"
          >
            {soundOn ? <Volume2 aria-hidden className="h-4 w-4" /> : <VolumeX aria-hidden className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
