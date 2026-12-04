"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, Undo2 } from "lucide-react";
import { ARCHIVE_YEARS, CATEGORY_LIGHT, FIRST_EXHIBIT_YEAR, decadeOfYear, isSpeculativeYear, itemsForYear, stagingFor } from "@/data/archive";
import { getExhibit } from "@/data/exhibits";
import { restoreMemory, useMuseumProgress } from "@/hooks/useMuseumProgress";
import StatusLabel from "@/components/ui/StatusLabel";
import { sound } from "@/lib/sound";
import { openYear } from "./navigation";
import { live } from "./store";
import OutroCall from "./casino/OutroCall";

const ROMAN = ["I", "II", "III", "IV", "V"];
const dwell = (f: number) => {
  const t = Math.min(1, Math.max(0, (f - 0.58) / 0.42));
  return t * t * (3 - 2 * t);
};

export default function YearExhibition({ year, onBack }: { year: number; onBack: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const items = itemsForYear(year);
  const decade = decadeOfYear(year);
  const decadeIndex = ["d2006", "d2010", "d2020", "d2030", "d2040"].indexOf(decade.id);
  const speculativeYear = isSpeculativeYear(year);
  const idx = ARCHIVE_YEARS.indexOf(year);
  const prev = ARCHIVE_YEARS[idx - 1];
  const next = ARCHIVE_YEARS[idx + 1];
  const { isRestored, count, total } = useMuseumProgress();
  const iphone = getExhibit("original-iphone")!;

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const sections = gsap.utils.toArray<HTMLElement>("[data-station]");
      const compute = () => {
        const y = window.scrollY;
        let raw = 0;
        sections.forEach((s, k) => {
          const top = s.offsetTop;
          const h = s.offsetHeight;
          if (y >= top) raw = k + Math.min(1, (y - top) / h);
        });
        live.exhibitionRaw = raw;
        const k = Math.floor(raw);
        live.exhibition = Math.min(sections.length - 1, k + dwell(raw - k));
      };
      ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: compute, onRefresh: compute });
      compute();

      sections.forEach((s) => {
        const inner = s.querySelector("[data-inner]");
        const reveal = s.querySelectorAll("[data-reveal]");
        if (s.dataset.station !== "0" && reveal.length) {
          gsap.fromTo(
            reveal,
            { opacity: 0, y: 60, filter: "blur(10px)" },
            { opacity: 1, y: 0, filter: "blur(0px)", stagger: 0.06, ease: "power2.out", scrollTrigger: { trigger: s, start: "top 80%", end: "top 10%", scrub: 0.8 } },
          );
        }
        s.querySelectorAll<HTMLElement>("[data-speed]").forEach((layer) => {
          const sp = Number(layer.dataset.speed);
          gsap.fromTo(layer, { y: 140 * sp }, { y: -140 * sp, ease: "none", scrollTrigger: { trigger: s, start: "top bottom", end: "bottom top", scrub: true } });
        });
        if (inner && s.dataset.last !== "1") {
          gsap.to(inner, { opacity: 0, ease: "none", scrollTrigger: { trigger: s, start: "bottom 98%", end: "bottom 58%", scrub: 0.6 } });
        }
        const memory = s.dataset.memory;
        if (memory) {
          ScrollTrigger.create({
            trigger: s,
            start: "top 35%",
            onEnter: () => {
              if (restoreMemory(memory)) sound.restore();
            },
          });
        }
      });

      gsap.from("[data-opening] [data-reveal]", { opacity: 0, y: 30, filter: "blur(12px)", duration: live.reducedMotion ? 0.01 : 1.6, stagger: 0.15, ease: "power3.out", delay: 0.4 });
    }, el);
    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [year]);

  return (
    <div ref={root} className="exhibition">
      <section data-station="0" data-opening aria-labelledby="exhibition-title" className="relative h-[175vh]">
        <div data-inner className="sticky top-0 flex h-svh flex-col items-center justify-center overflow-hidden px-6 text-center">
          <p data-reveal className="eyebrow text-cosmic!">
            Archive {ROMAN[decadeIndex]} · {decade.label}
          </p>
          <h1 id="exhibition-title" tabIndex={-1} data-reveal className="year-numeral font-display font-light leading-none text-ivory outline-none">
            <span data-speed="0.35" className="block">
              {year}
            </span>
          </h1>
          <p data-reveal className="mt-2 max-w-xl font-display text-xl italic text-mist sm:text-2xl">
            {items.length === 1 ? "Un souvenir est conservé ici." : `${items.length} souvenirs sont conservés ici.`}
          </p>
          {speculativeYear && (
            <p data-reveal className="mt-6 max-w-lg border border-dashed border-cosmic/50 px-4 py-2 text-xs uppercase tracking-[0.2em] text-cosmic">
              Cette année n’a pas encore eu lieu. Ce qui suit est une vision spéculative, pas de l’histoire.
            </p>
          )}
          {year === FIRST_EXHIBIT_YEAR && (
            <p data-reveal className="mt-6 text-xs uppercase tracking-[0.28em] text-bronze">
              Exposition 01 du Musée de l’Humanité
            </p>
          )}
          <p data-reveal className="absolute bottom-10 flex flex-col items-center gap-2 text-[0.66rem] uppercase tracking-[0.3em] text-mist">
            Faites défiler pour entrer en {year}
            <ChevronDown aria-hidden className="h-4 w-4 animate-bounce" />
          </p>
        </div>
      </section>

      {items.map((item, i) => {
        const left = i % 2 === 0;
        const st = stagingFor(item);
        const accent = CATEGORY_LIGHT[item.category].accent;
        const spec = item.status === "speculative";
        const isIphone = item.exhibitId === "original-iphone";
        return (
          <section
            key={item.id}
            data-station={i + 1}
            data-memory={item.id}
            aria-labelledby={`t-${item.id}`}
            className="relative h-[250vh]"
          >
            <div data-inner className="sticky top-0 h-svh overflow-hidden">
              <p
                aria-hidden
                data-speed="0.25"
                className={`pointer-events-none absolute top-[12%] whitespace-nowrap font-display text-[18vw] font-light leading-none text-ivory/[0.035] ${left ? "right-[-4vw]" : "left-[-4vw]"}`}
              >
                {item.category.split(" ")[0]}
              </p>
              <div
                className={`relative flex h-full items-end px-6 pb-16 sm:items-center sm:px-14 sm:pb-0 ${left ? "sm:justify-start" : "sm:justify-end"}`}
              >
                <article className={`exhibit-panel w-full max-w-xl sm:max-w-[min(36rem,54vw)] ${spec ? "is-speculative" : ""}`}>
                  <div data-reveal className="flex flex-wrap items-center gap-3">
                    <span className="eyebrow" style={{ color: accent }}>
                      {isIphone ? "Exposition 01" : `Souvenir ${String(i + 1).padStart(2, "0")}`} · {item.category}
                    </span>
                    <StatusLabel status={item.status} />
                  </div>
                  <h2 id={`t-${item.id}`} data-reveal className="mt-5 font-display text-[2.6rem] font-light leading-[1.02] text-ivory sm:text-6xl">
                    <span data-speed="0.15" className="block">
                      {item.title}
                    </span>
                  </h2>
                  <p data-reveal className="mt-3 font-display text-2xl text-bronze">
                    {item.year}
                  </p>
                  <p data-reveal className="mt-5 text-base leading-relaxed text-ivory/85 sm:text-lg">
                    {item.shortDescription}
                  </p>
                  {st.significance && (
                    <p data-reveal className="mt-5 border-l pl-4 font-display text-lg italic leading-snug text-mist sm:text-xl" style={{ borderColor: accent }}>
                      {st.significance}
                    </p>
                  )}
                  {isIphone && (
                    <ol data-reveal className="mt-6 hidden space-y-2 text-sm leading-relaxed text-ivory/75 lg:block">
                      {iphone.facts.map((f, n) => (
                        <li key={n} className="grid grid-cols-[1.4rem_minmax(0,1fr)]">
                          <span className="font-display text-bronze">{n + 1}</span>
                          {f}
                        </li>
                      ))}
                    </ol>
                  )}
                  <div data-reveal className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-mist">
                    {item.sourceUrl ? (
                      <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline decoration-stone underline-offset-4 hover:text-ivory">
                        Source&nbsp;: {item.sourceLabel}
                        <ArrowUpRight aria-hidden className="h-3.5 w-3.5" />
                        <span className="sr-only">(s’ouvre dans un nouvel onglet)</span>
                      </a>
                    ) : (
                      <span className="text-cosmic/80">Aucune source : ceci est imaginé, pas documenté.</span>
                    )}
                    {isRestored(item.id) && (
                      <span className="inline-flex items-center gap-1 text-cosmic">
                        <Check aria-hidden className="h-3.5 w-3.5" /> Souvenir restauré
                      </span>
                    )}
                  </div>
                  {isIphone && <p className="mt-4 text-[0.68rem] text-mist/60">Le téléphone est une reconstitution stylisée réalisée pour ce musée, pas une photographie.</p>}
                </article>
              </div>
            </div>
          </section>
        );
      })}

      <section data-station={items.length + 1} data-last="1" aria-label={`Fin de ${year}`} className="relative h-[150vh]">
        <div data-inner className="sticky top-0 flex h-svh flex-col items-center justify-end overflow-y-auto px-6 pt-20 pb-10 text-center sm:justify-center sm:pb-6">
          <ul data-reveal className="hidden space-y-1 font-display text-lg text-ivory/80 sm:block">
            {items.map((i) => (
              <li key={i.id} className="flex items-center justify-center gap-2">
                {isRestored(i.id) && <Check aria-hidden className="h-4 w-4 text-cosmic" />}
                {i.title}
              </li>
            ))}
          </ul>
          <p data-reveal className="mt-3 mb-10 text-[0.65rem] uppercase tracking-[0.22em] text-mist">
            Souvenirs retrouvés&nbsp;: {count}/{total}
          </p>
          <div data-reveal>
            <OutroCall year={year} />
          </div>
          <nav data-reveal aria-label="Poursuivre la visite" className="mt-10 flex flex-wrap items-center justify-center gap-3">
            {prev && (
              <button type="button" onClick={() => void openYear(prev)} className="exhibit-btn">
                <ArrowLeft aria-hidden className="h-4 w-4" /> {prev}
              </button>
            )}
            <button type="button" onClick={onBack} className="exhibit-btn">
              <Undo2 aria-hidden className="h-4 w-4" /> Retour à l’archive
            </button>
            {next && (
              <button type="button" onClick={() => void openYear(next)} className="exhibit-btn">
                {next} <ArrowRight aria-hidden className="h-4 w-4" />
              </button>
            )}
          </nav>
        </div>
      </section>
    </div>
  );
}
