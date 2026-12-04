"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Minus, Plus, RotateCcw, Undo2 } from "lucide-react";
import { useMuseumProgress } from "@/hooks/useMuseumProgress";
import { OUTCOME_INFO, OUTCOMES, POCKETS, TABLE_STAKE, chipsFor, type ChipAllocation } from "@/lib/futureCasino";
import { sound } from "@/lib/sound";
import { EMPTY_ALLOCATION, live, useExperience } from "../store";
import ChipIcon from "./ChipIcon";
import FutureCard from "./FutureCard";
import {
  confirmBet,
  finishMessage,
  leaveCasino,
  meetDealer,
  outroToArchive,
  skipOutro,
  spinAgain,
  startAgain,
} from "./outro";

const delay = (s: number) => ({ animationDelay: `${live.reducedMotion ? s * 0.15 : s}s` });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function SkipButton({ label = "Passer" }: { label?: string }) {
  return (
    <button type="button" onClick={skipOutro} className="casino-link fixed right-5 bottom-5 z-10 sm:right-8 sm:bottom-8">
      {label} <span className="sr-only">l’animation</span>
      <kbd className="ml-2 hidden text-[0.6rem] text-[#a7a39a] sm:inline">Esc</kbd>
    </button>
  );
}

function HouseRules() {
  return (
    <details className="group mt-4 text-left">
      <summary className="casino-link inline-block cursor-pointer list-none">Règles de la maison</summary>
      <ul className="mt-3 space-y-1.5 text-[0.72rem] leading-relaxed text-[#F2EBDD]/75">
        <li>Les jetons de mémoire se gagnent en explorant : +1 par souvenir découvert, +2 par année terminée, +1 pour un exploit spécial (l’exposition 01). Rien n’est compté deux fois.</li>
        <li>Ce n’est pas de l’argent. Ils ne peuvent être ni achetés, ni transférés, ni encaissés.</li>
        <li>La table prend {TABLE_STAKE} jetons par tour. Les souvenirs ne se perdent jamais : vos jetons vous reviennent après le tour.</li>
        <li>
          La roue compte {POCKETS.length} cases, {POCKETS.length / 4} par avenir : chaque avenir a la même chance, 1 sur 4. La case est tirée par le générateur
          aléatoire cryptographique de votre navigateur avant que la roue ne tourne ; l’animation ne fait que la montrer.
        </li>
        <li>Le Croupier est une IA. Il interprète le résultat ; il ne le choisit jamais.</li>
        <li>C’est un jeu sur ce qui compte pour vous. Ce n’est pas une prévision.</li>
        <li className="italic text-[#C6A56A]">La maison se souvient toujours.</li>
      </ul>
    </details>
  );
}

function Betting({ balance }: { balance: number }) {
  const stake = Math.max(1, Math.min(TABLE_STAKE, balance));
  const [alloc, setAlloc] = useState<ChipAllocation>(EMPTY_ALLOCATION);
  const [sent, setSent] = useState(false);
  const placed = OUTCOMES.reduce((s, o) => s + alloc[o], 0);
  const left = stake - placed;
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus({ preventScroll: true }), []);

  const change = (o: keyof ChipAllocation, d: number) => {
    setAlloc((a) => {
      const next = a[o] + d;
      if (next < 0 || (d > 0 && left <= 0)) return a;
      if (d > 0) sound.chip();
      return { ...a, [o]: next };
    });
  };

  return (
    <section
      aria-labelledby="bet-title"
      className="casino-panel stage-line pointer-events-auto absolute inset-x-3 bottom-3 max-h-[64svh] overflow-y-auto p-5 sm:inset-x-auto sm:top-1/2 sm:right-8 sm:bottom-auto sm:max-h-[calc(100svh-4rem)] sm:w-[25rem] sm:-translate-y-1/2 sm:p-6"
    >
      <p className="text-[0.62rem] uppercase tracking-[0.3em] text-[#C6A56A]">Le Croupier</p>
      <h2 id="bet-title" ref={head} tabIndex={-1} className="mt-2 font-display text-xl leading-snug text-[#F2EBDD] outline-none sm:text-2xl">
        Placez {stake === 1 ? "un jeton" : `${stake === 3 ? "trois" : "deux"} jetons`} sur les avenirs auxquels vous croyez.
      </h2>
      <p className="mt-2 text-xs leading-relaxed text-[#a7a39a]">
        Vous détenez {balance} {balance <= 1 ? "jeton" : "jetons"} de mémoire. Répartissez-les, ou misez tout sur un seul avenir.
      </p>

      <ul className="mt-4 space-y-2.5">
        {OUTCOMES.map((o) => {
          const info = OUTCOME_INFO[o];
          return (
            <li key={o} className="flex items-center gap-3 border-b border-[#C6A56A]/10 pb-2.5">
              <span aria-hidden className="h-8 w-1 shrink-0" style={{ background: info.color }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[#F2EBDD]">{info.name}</p>
                <p className="text-[0.7rem] leading-snug text-[#a7a39a]">{info.line}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" className="casino-step" disabled={alloc[o] === 0} onClick={() => change(o, -1)} aria-label={`Retirer un jeton de « ${info.name} »`}>
                  <Minus aria-hidden className="h-3.5 w-3.5" />
                </button>
                <span className="flex w-12 justify-center gap-0.5" aria-live="polite" aria-label={`${alloc[o]} sur « ${info.name} »`}>
                  {alloc[o] === 0 ? (
                    <span aria-hidden className="text-xs text-[#a7a39a]">–</span>
                  ) : (
                    Array.from({ length: alloc[o] }, (_, i) => <ChipIcon key={i} className="h-3.5 w-3.5" color={info.color} />)
                  )}
                </span>
                <button type="button" className="casino-step" disabled={left <= 0} onClick={() => change(o, 1)} aria-label={`Ajouter un jeton sur « ${info.name} »`}>
                  <Plus aria-hidden className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-[#a7a39a]" aria-live="polite">
        <span className="inline-flex items-center gap-1.5">
          {left > 0 ? (
            <>
              À placer&nbsp;:
              {Array.from({ length: left }, (_, i) => (
                <ChipIcon key={i} className="h-3.5 w-3.5" />
              ))}
            </>
          ) : (
            <>
              Votre mise&nbsp;:{" "}
              <span className="text-[#F2EBDD]">
                {OUTCOMES.filter((o) => alloc[o] > 0)
                  .map((o) => `${OUTCOME_INFO[o].short} ×${alloc[o]}`)
                  .join(" · ")}
              </span>
            </>
          )}
        </span>
        {placed > 0 && (
          <button type="button" className="casino-link" onClick={() => setAlloc(EMPTY_ALLOCATION)}>
            Effacer
          </button>
        )}
      </div>

      <button
        type="button"
        disabled={left !== 0 || sent}
        onClick={() => {
          if (sent) return;
          setSent(true);
          confirmBet(alloc, stake);
        }}
        className="outro-btn mt-5 w-full justify-center"
      >
        Confirmer la mise
      </button>
      <HouseRules />
    </section>
  );
}

function FallbackScene({ phase, pocket }: { phase: string; pocket: number }) {
  const wheel = useRef<HTMLDivElement>(null);
  const [decay, setDecay] = useState(0);
  useEffect(() => {
    let raf = 0;
    const from = 0;
    const aW = ((pocket + 0.5) / POCKETS.length) * 360;
    const tick = () => {
      const c = live.casino;
      const p = c.ball;
      const target = 360 * (live.reducedMotion ? 1 : 5) + aW;
      if (wheel.current) wheel.current.style.transform = `rotate(${-(from + target * (1 - Math.pow(1 - p, 3)))}deg)`;
      setDecay(c.decay);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pocket]);
  const conic = POCKETS.map((o, i) => `${OUTCOME_INFO[o].color} ${(i / POCKETS.length) * 360}deg ${((i + 1) / POCKETS.length) * 360 - 2}deg, #C6A56A 0 ${((i + 1) / POCKETS.length) * 360}deg`).join(", ");
  const earthy = phase === "leaving" || phase === "earth" || phase === "complete";
  return (
    <div aria-hidden className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#151922,#080B12_70%)]">
      {earthy ? (
        <div
          className="h-[min(60vw,60vh)] w-[min(60vw,60vh)] rounded-full bg-cover bg-center shadow-[0_0_80px_rgba(85,125,173,0.5)]"
          style={{ backgroundImage: "url(/textures/earth/earth_blue_marble_2048.jpg)", filter: `saturate(${1 - decay * 0.7}) sepia(${decay * 0.5}) brightness(${1 - decay * 0.3})` }}
        />
      ) : (
        <div className="relative">
          <span className="absolute -top-5 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-8 border-t-[14px] border-x-transparent border-t-[#F2EBDD]" />
          <div ref={wheel} className="h-[min(70vw,56vh)] w-[min(70vw,56vh)] rounded-full border-4 border-[#C6A56A]" style={{ background: `conic-gradient(${conic})` }}>
            <div className="absolute inset-[30%] rounded-full border-2 border-[#C6A56A] bg-[#080B12]" />
          </div>
        </div>
      )}
    </div>
  );
}

const finalTimes = () => (live.reducedMotion ? [0.2, 0.6, 1, 1.4, 2] : [0.6, 3.4, 6.6, 9.8, 12.6]);

export default function CasinoOverlay() {
  const casino = useExperience((s) => s.casino);
  const { phase, pocket, allocation, card, source } = casino;
  const { restored } = useMuseumProgress();
  const chips = chipsFor(restored);
  const outcome = pocket >= 0 ? POCKETS[pocket] : null;
  const webgl = useMemo(() => hasWebGL(), []);
  const spin = casino.round;
  const main = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (phase === "earth") finishMessage();
      else skipOutro();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  useEffect(() => {
    if (phase !== "earth") return;
    const t = window.setTimeout(finishMessage, finalTimes()[4] * 1000);
    return () => window.clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    const el = main.current?.querySelector<HTMLElement>("[data-focus]");
    if (el) window.setTimeout(() => el.focus({ preventScroll: true }), phase === "card" ? 2400 : 300);
  }, [phase]);

  const showCard = (phase === "card" || phase === "leaving") && card && outcome;
  const finalStage = phase === "earth" || phase === "complete";
  const FINAL_TIMES = phase === "complete" ? [0, 0, 0, 0, 0] : finalTimes();

  return (
    <div ref={main} className="fixed inset-0 z-30 text-[#F2EBDD]" role="region" aria-label="Le Casino du Futur">
      {!webgl && phase !== "exiting" && <FallbackScene phase={phase} pocket={pocket} />}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(8,11,18,0.65))]" aria-hidden />

      <div className="sr-only" aria-live="polite">
        {phase === "spinning" && "Rien ne va plus. La roue tourne."}
        {phase === "reveal" && outcome && `La roue s’est arrêtée sur « ${OUTCOME_INFO[outcome].name} ». Le Croupier a vu votre choix.`}
        {phase === "dealing" && "Le Croupier écrit votre Carte du Futur."}
        {phase === "card" && card && `Votre Carte du Futur : ${card.title}.`}
      </div>

      {(phase === "exiting" || phase === "leaving" || phase === "spinning") && <SkipButton />}

      {phase === "welcome" && (
        <section aria-labelledby="casino-title" className="pointer-events-auto absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#080B12] via-[#080B12]/80 to-transparent px-6 pt-24 pb-8 text-center sm:inset-x-auto sm:top-0 sm:bottom-0 sm:left-0 sm:flex sm:w-[min(32rem,46vw)] sm:flex-col sm:justify-center sm:bg-gradient-to-r sm:pt-0 sm:pl-14 sm:text-left">
          <p className="stage-line text-[0.66rem] uppercase tracking-[0.36em] text-[#C6A56A]" style={delay(0.2)}>
            Le Casino du Futur
          </p>
          <h1 id="casino-title" className="stage-line mt-3 font-display text-4xl font-light sm:text-5xl" style={delay(0.9)}>
            Bienvenue, voyageur du temps.
          </h1>
          <p className="stage-line mt-4 font-display text-lg italic text-[#d9d2c4] sm:text-xl" style={delay(2.2)}>
            Vous avez vu ce que l’humanité a bâti.
          </p>
          <p className="stage-line font-display text-lg italic text-[#d9d2c4] sm:text-xl" style={delay(3.6)}>
            Décidez maintenant ce qui, selon vous, mérite d’être sauvé.
          </p>
          <p className="stage-line mt-8 text-xs uppercase tracking-[0.3em] text-[#F2EBDD]" style={delay(5.4)}>
            Vos souvenirs ont de la valeur.
          </p>
          <p className="stage-line mt-1 text-sm text-[#a7a39a]" style={delay(6)}>
            Utilisez-les avec sagesse.
          </p>
          <p className="stage-line mt-4 inline-flex items-center justify-center gap-2 text-[0.66rem] uppercase tracking-[0.22em] text-[#a7a39a] sm:justify-start" style={delay(6.4)}>
            <ChipIcon className="h-4 w-4" /> Jetons de mémoire <span className="tabular-nums text-[#C6A56A]">{String(chips.total).padStart(2, "0")}</span>
          </p>
          <div className="stage-line mt-6" style={delay(6.9)}>
            <button type="button" data-focus onClick={meetDealer} className="outro-btn">
              Rencontrer le Croupier
            </button>
          </div>
        </section>
      )}

      {phase === "betting" && <Betting key={spin} balance={chips.total} />}

      {phase === "spinning" && (
        <p className="stage-line absolute inset-x-0 top-6 text-center text-[0.68rem] uppercase tracking-[0.36em] text-[#C6A56A]">Rien ne va plus</p>
      )}

      {(phase === "reveal" || phase === "dealing") && outcome && (
        <>
          <section className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-6 pt-8 text-center sm:pt-12">
            <p className="stage-line text-[0.66rem] uppercase tracking-[0.32em] text-[#a7a39a]">La roue s’arrête sur</p>
            <p className="stage-line mt-2 font-display text-3xl sm:text-4xl" style={{ ...delay(0.3), color: OUTCOME_INFO[outcome].color, textShadow: "0 0 24px rgba(0,0,0,0.8)" }}>
              {OUTCOME_INFO[outcome].name}
            </p>
          </section>
          <section className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center bg-gradient-to-t from-[#080B12]/90 to-transparent px-6 pt-16 pb-8 text-center sm:pb-10">
            <p className="stage-line text-xs uppercase tracking-[0.34em] text-[#F2EBDD]" style={delay(2.6)}>
              Le Croupier a vu votre choix.
            </p>
            <p className="stage-line mt-2 font-display text-xl italic text-[#d9d2c4]" style={delay(3.6)}>
              Voyons à quoi ressemble votre avenir.
            </p>
            <div className={`mt-6 flex flex-col items-center gap-3 transition-opacity duration-1000 ${phase === "dealing" ? "opacity-100" : "opacity-0"}`} aria-busy={phase === "dealing"}>
              <div className="gold-light" aria-hidden />
              <p className="text-[0.62rem] uppercase tracking-[0.3em] text-[#a7a39a]">Le Croupier lit vos souvenirs</p>
            </div>
          </section>
        </>
      )}

      {showCard && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#080B12]/45 px-3 py-4">
          <FutureCard
            key={`${pocket}-${spin}`}
            card={card}
            outcome={outcome}
            allocation={allocation}
            seed={pocket * 13 + spin}
            source={source ?? "house"}
            lingering={phase === "leaving"}
          >
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#C6A56A]/20 pt-5">
              <button type="button" data-focus onClick={leaveCasino} className="outro-btn is-small">
                Regarder au-delà de la table <ArrowRight aria-hidden className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={spinAgain} className="casino-link inline-flex items-center gap-1.5">
                <RotateCcw aria-hidden className="h-3.5 w-3.5" /> Relancer la roue
              </button>
            </div>
          </FutureCard>
        </div>
      )}

      {finalStage && (
        <section aria-labelledby="final-title" className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-end bg-gradient-to-t from-[#080B12]/70 via-transparent to-transparent px-6 pb-[6svh] text-center sm:pb-[8svh]">
          <h1 id="final-title" className="final-line font-display text-[clamp(1.9rem,5.4vw,4.2rem)] font-light tracking-[0.12em] text-[#F2EBDD]" style={delay(FINAL_TIMES[0])}>
            NOTRE TERRE EST PRÉCIEUSE.
          </h1>
          <p className="final-line mt-3 text-[clamp(0.85rem,1.8vw,1.25rem)] tracking-[0.28em] text-[#C6A56A]" style={delay(FINAL_TIMES[1])}>
            NE LA LAISSONS PAS DISPARAÎTRE D’ICI 2046.
          </p>
          <p className="final-line mt-6 font-display text-xl italic text-[#d9d2c4] sm:text-2xl" style={delay(FINAL_TIMES[2])}>
            L’avenir est encore entre nos mains.
          </p>
          <p className="stage-line mt-8 text-[0.64rem] uppercase leading-relaxed tracking-[0.3em] text-[#a7a39a]" style={delay(FINAL_TIMES[3])}>
            Nous avons tant construit.
            <br />
            Il nous reste tant à protéger.
          </p>
          {phase === "complete" ? (
            <nav aria-label="Et ensuite" className="stage-line mt-9 flex flex-col items-center gap-5 sm:flex-row sm:items-start sm:gap-10">
              <div className="flex flex-col items-center gap-2">
                <button type="button" data-focus onClick={startAgain} className="outro-btn is-small">
                  <RotateCcw aria-hidden className="h-3.5 w-3.5" /> Recommencer
                </button>
                <span className="text-[0.68rem] text-[#a7a39a]">Revivez une fois encore le voyage de l’humanité.</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <button type="button" onClick={() => void outroToArchive()} className="outro-btn is-small">
                  <Undo2 aria-hidden className="h-3.5 w-3.5" /> Retour à l’archive
                </button>
                <span className="text-[0.68rem] text-[#a7a39a]">Découvrez un autre chapitre de l’humanité.</span>
              </div>
            </nav>
          ) : (
            <button type="button" onClick={finishMessage} className="casino-link mt-9">
              Passer <span className="sr-only">aux choix</span>
            </button>
          )}
          <p className="mt-6 text-[0.6rem] text-[#a7a39a]/70">La Terre montrée ici est un 2046 imaginé : une possibilité, pas une prédiction.</p>
        </section>
      )}
    </div>
  );
}
