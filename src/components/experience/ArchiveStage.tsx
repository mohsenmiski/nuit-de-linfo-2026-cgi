"use client";

import { useEffect, useRef, useState } from "react";
import { Hammer, ListOrdered, RotateCcw } from "lucide-react";
import { DECADES, yearsOfDecade } from "@/data/archive";
import { forgetMemories, useMuseumProgress } from "@/hooks/useMuseumProgress";
import ReplayIntroButton from "@/components/ui/ReplayIntroButton";
import { SPARKS, getState, live, onExperienceEvent, resetGame, setState, useExperience, type PowerKind } from "./store";

const POWER_NAMES: Record<PowerKind, string> = { multi: "Multi-souvenir", pierce: "Clarté", slow: "Temps ralenti", wide: "Gardien large" };

export default function ArchiveStage() {
  const broken = useExperience((s) => s.broken);
  const finale = useExperience((s) => s.finale);
  const [status, setStatus] = useState("");
  const [launched, setLaunched] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  const { count, total } = useMuseumProgress();
  const allBroken = broken.length === DECADES.length;

  useEffect(
    () =>
      onExperienceEvent((e) => {
        if (e.type === "decade-hit") {
          const d = DECADES.find((x) => x.id === e.decadeId);
          if (d && e.hits < 3) setStatus(`${d.label} : la structure se fissure (${e.hits} sur 3).`);
        }
        if (e.type === "decade-broken") {
          const d = DECADES.find((x) => x.id === e.decadeId);
          if (d) setStatus(`${d.label} est ouverte. Années retrouvées : ${yearsOfDecade(d).join(", ")}. Cliquez sur une année pour y entrer.`);
        }
        if (e.type === "year-hit") setStatus(`Entrée dans ${e.year}.`);
        if (e.type === "power") setStatus(`${POWER_NAMES[e.kind]} !`);
        if (e.type === "spark-lost")
          setStatus(
            e.forgot
              ? "Le souvenir s’est échappé. Vous oubliez un peu : les fissures se referment. Les décennies ouvertes le restent."
              : `Un souvenir a échappé au Gardien. ${e.sparks} ${e.sparks === 1 ? "étincelle restante" : "étincelles restantes"}.`,
          );
        if (e.type === "all-broken") setStatus("Toutes les décennies sont ouvertes. Quelque chose retient encore vos souvenirs…");
      }),
    [],
  );

  const toNdc = (e: React.PointerEvent) => {
    live.aim.mode = "pointer";
    live.aim.x = (e.clientX / window.innerWidth) * 2 - 1;
    live.aim.y = -(e.clientY / window.innerHeight) * 2 + 1;
  };
  const launch = () => {
    live.launches += 1;
    setLaunched(true);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      live.aim.mode = "angle";
      live.steer = e.key === "ArrowLeft" ? -1 : 1;
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      launch();
    }
  };
  const onKeyUp = (e: React.KeyboardEvent) => {
    if ((e.key === "ArrowLeft" && live.steer < 0) || (e.key === "ArrowRight" && live.steer > 0)) live.steer = 0;
  };

  return (
    <>
      <section id="archive" aria-labelledby="archive-title" className="relative h-svh overflow-hidden">
        <div
          id="archive-surface"
          ref={surface}
          role="application"
          tabIndex={0}
          aria-label="L’archive des souvenirs, un casse-briques. Les flèches gauche et droite visent le souvenir, puis déplacent le Gardien. Espace lance le souvenir. L’index des années propose les mêmes années sans jouer."
          aria-describedby="archive-status"
          className="archive-surface absolute inset-x-0 top-[13svh] bottom-0 cursor-crosshair touch-none outline-none"
          onPointerMove={toNdc}
          onPointerDown={toNdc}
          onPointerUp={(e) => {
            toNdc(e);
            launch();
          }}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onBlur={() => (live.steer = 0)}
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 px-5 pt-20 sm:px-10 sm:pt-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p data-brick className="eyebrow text-cosmic!">
                L’archive des souvenirs
              </p>
              <h2 id="archive-title" className="mt-2 font-display text-3xl font-light text-ivory sm:text-4xl">
                <BrickWords
                  text={allBroken ? "Toutes les décennies sont ouvertes." : broken.length ? "Continuez à briser. Les années reviennent." : "Brisez une décennie."}
                />
              </h2>
            </div>
            <div className="flex items-center gap-5">
              {allBroken && finale !== "running" && (
                <button
                  type="button"
                  data-brick
                  onClick={() => setState({ finale: "running" })}
                  className="finale-call pointer-events-auto inline-flex items-center gap-2 border border-bronze/70 px-3 py-1.5 text-[0.7rem] uppercase tracking-[0.24em] text-ivory transition-colors hover:bg-bronze/20"
                >
                  <Hammer aria-hidden className="h-3.5 w-3.5" />
                  {finale === "done" ? "Briser à nouveau le musée" : "Briser le musée"}
                </button>
              )}
              <button
                type="button"
                data-brick
                onClick={() => setState({ indexOpen: true })}
                className="pointer-events-auto inline-flex items-center gap-2 border-b border-bronze/50 pb-1 text-[0.7rem] uppercase tracking-[0.24em] text-mist transition-colors hover:border-bronze hover:text-ivory"
              >
                <ListOrdered aria-hidden className="h-3.5 w-3.5" />
                Index des années
              </button>
            </div>
          </div>
        </div>

        <ScorePopups />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5 sm:px-10 sm:pb-7">
          <div className="flex flex-wrap items-end justify-between gap-3 text-xs text-mist">
            <div className="grid max-w-md">
              <p
                data-brick
                aria-hidden={launched}
                className={`col-start-1 row-start-1 self-end transition-opacity duration-700 ${launched ? "opacity-0" : "opacity-100"}`}
              >
                <span className="hidden sm:inline">Visez avec le pointeur et cliquez pour lancer le souvenir, puis guidez le Gardien pour le garder en jeu. </span>
                <span className="sm:hidden">Touchez pour lancer le souvenir, puis glissez pour guider le Gardien. </span>
                Trois coups ouvrent une décennie. Cliquez sur une année pour y entrer.
                <span className="hidden sm:inline"> Clavier : ← → viser et déplacer, Espace pour lancer.</span>
              </p>
              <div className={`col-start-1 row-start-1 self-end transition-opacity duration-700 ${launched ? "opacity-100" : "opacity-0"}`}>
                <GameHud />
              </div>
            </div>
            <p id="archive-status" aria-live="polite" className="min-h-[1.2em] max-w-sm text-right text-ivory/80">
              {status}
            </p>
          </div>
        </div>
      </section>

      <Colophon count={count} total={total} />
    </>
  );
}

function BrickWords({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={`${text}-${i}`} data-brick className="inline-block">
          {w}
          {"\u00a0"}
        </span>
      ))}
    </>
  );
}

function GameHud() {
  const game = useExperience((s) => s.game);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.66rem] uppercase tracking-[0.22em] text-mist" aria-live="off">
      <p data-brick>
        Score <span className="ml-1 font-display text-base tracking-normal text-ivory tabular-nums">{game.score.toLocaleString("fr")}</span>
      </p>
      <p data-brick className={game.combo >= 2 ? "text-bronze" : ""}>
        Série <span className="ml-1 font-display text-base tracking-normal tabular-nums">×{Math.max(1, game.combo)}</span>
      </p>
      <p data-brick className="flex items-center gap-1.5" aria-label={`${game.sparks} étincelles sur ${SPARKS}`}>
        Étincelles
        {Array.from({ length: SPARKS }, (_, i) => (
          <span
            key={i}
            aria-hidden
            className={`inline-block h-2 w-2 rounded-full transition-all duration-500 ${i < game.sparks ? "bg-cosmic shadow-[0_0_8px_rgba(127,180,214,0.9)]" : "bg-stone"}`}
          />
        ))}
      </p>
      {game.powers.map((p) => (
        <p key={p} data-brick className="power-chip border px-2 py-0.5 text-ivory" style={{ borderColor: POWER_COLORS[p] }}>
          {POWER_NAMES[p]}
        </p>
      ))}
    </div>
  );
}

const POWER_COLORS: Record<PowerKind, string> = { multi: "#9fd0ff", pierce: "#f0c47a", slow: "#b9a6ff", wide: "#8fe0b8" };

type Pop = { id: number; text: string; x: number; y: number; big: boolean; color?: string };

function ScorePopups() {
  const [pops, setPops] = useState<Pop[]>([]);
  useEffect(
    () =>
      onExperienceEvent((e) => {
        let pop: Pop | null = null;
        if (e.type === "score") {
          const text = e.label ? `${e.label}  +${e.points}` : `+${e.points}`;
          pop = { id: Math.random(), text, x: e.x, y: e.y, big: !!e.label };
          if (e.combo >= 3 && e.combo % 1 === 0) {
            const streak = { id: Math.random(), text: `Série de souvenirs ×${e.combo}`, x: window.innerWidth / 2, y: window.innerHeight * 0.6, big: true, color: "#c29a5b" };
            setPops((l) => [...l.filter((p) => !p.text.startsWith("Série de souvenirs")), streak]);
            window.setTimeout(() => setPops((l) => l.filter((p) => p.id !== streak.id)), 1400);
          }
        }
        if (e.type === "power") pop = { id: Math.random(), text: POWER_NAMES[e.kind], x: e.x, y: e.y - 30, big: true, color: POWER_COLORS[e.kind] };
        if (!pop) return;
        const p = pop;
        setPops((l) => [...l.slice(-14), p]);
        window.setTimeout(() => setPops((l) => l.filter((x) => x.id !== p.id)), 1300);
      }),
    [],
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-20">
      {pops.map((p) => (
        <span
          key={p.id}
          className={`score-pop absolute -translate-x-1/2 whitespace-nowrap ${p.big ? "font-display text-2xl text-ivory" : "text-sm font-medium text-cosmic"}`}
          style={{ left: p.x, top: p.y, color: p.color }}
        >
          {p.text}
        </span>
      ))}
    </div>
  );
}

function Colophon({ count, total }: { count: number; total: number }) {
  return (
    <footer className="relative border-t border-stone bg-ink px-5 py-14 text-sm text-mist sm:px-10">
      <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="font-display text-2xl text-ivory">Musée de l’Humanité</p>
          <p className="mt-1 tracking-[0.3em] text-bronze">2006 — 2046</p>
          <p className="mt-5 max-w-md leading-relaxed">
            Tout ce qui est daté jusqu’en 2024 relève de l’histoire documentée, avec sa source. Tout ce qui commence en 2026 est une
            vision spéculative : ce dont nous nous souvenons de 2046, pas des faits.
          </p>
          <p className="mt-4 text-xs">
            Conçu pour La Nuit de l&rsquo;Info 2026. Souvenirs retrouvés sur cet appareil&nbsp;: {count}/{total}.
          </p>
        </div>
        <div className="space-y-3 text-xs leading-relaxed">
          <p>Images de la Terre : NASA Goddard Space Flight Center, &laquo;&nbsp;Blue Marble&nbsp;&raquo; (domaine public), via Wikimedia Commons.</p>
          <p>Textures du musée et ciel crépusculaire : Poly Haven (CC0). La cour du Louvre et la pyramide sont des reconstitutions stylisées ; l’intérieur du musée est une création originale.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-3 pt-3">
            <ReplayIntroButton />
            <button
              type="button"
              onClick={() => {
                forgetMemories();
                setState({ broken: [], landed: [], finale: "idle" });
                resetGame();
                if (getState().stage === "museum") window.location.reload();
              }}
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-mist transition-colors hover:text-ivory"
            >
              <RotateCcw aria-hidden className="h-3.5 w-3.5" />
              Réinitialiser l’archive
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
