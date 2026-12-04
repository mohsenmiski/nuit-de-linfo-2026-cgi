"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FastForward } from "lucide-react";
import { INTRO_CAPTIONS } from "./captions";
import IntroFallback from "./IntroFallback";
import type { IntroHandle } from "./engine/createIntro";
import "./intro.css";

const EARTH_TEXTURE = "/textures/earth/earth_blue_marble_2048.jpg";
const SEEN_KEY = "moh-intro-seen";

type Mode = "loading" | "webgl" | "fallback" | "done";

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function IntroExperience() {
  const [mode, setMode] = useState<Mode>("loading");
  const [caption, setCaption] = useState(-1);
  const [reducedMotion, setReducedMotion] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const hazeRef = useRef<HTMLDivElement>(null);
  const whiteRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const handleRef = useRef<IntroHandle | null>(null);
  const finishedRef = useRef(false);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (whiteRef.current) whiteRef.current.style.opacity = "1";
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* storage unavailable: fine */
    }
    document.getElementById("museum-site")?.removeAttribute("inert");
    window.scrollTo(0, 0);
    document.documentElement.dataset.intro = "done";
    handleRef.current?.dispose();
    handleRef.current = null;
    setMode("done");
  }, []);

  const fadeToWhite = useCallback(
    (seconds: number) => {
      const white = whiteRef.current;
      if (!white) return finish();
      white.style.transition = `opacity ${seconds}s ease-in`;
      requestAnimationFrame(() => {
        white.style.opacity = "1";
      });
      window.setTimeout(finish, seconds * 1000 + 80);
    },
    [finish],
  );

  const skip = useCallback(() => {
    if (finishedRef.current) return;
    handleRef.current?.stop();
    setCaption(-1);
    fadeToWhite(0.7);
  }, [fadeToWhite]);

  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.intro === "skip") return; // already seen: CSS hides this layer
    const site = document.getElementById("museum-site");
    site?.setAttribute("inert", "");
    skipRef.current?.focus({ preventScroll: true });

    let cancelled = false;
    let handle: IntroHandle | null = null;

    const run = async () => {
      await Promise.resolve();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setReducedMotion(reduce);
      const forceFallback = new URLSearchParams(window.location.search).get("intro") === "fallback";
      if (reduce || forceFallback || !hasWebGL() || !stageRef.current || !hazeRef.current || !whiteRef.current) {
        if (!cancelled) setMode("fallback");
        return;
      }
      const lowPower =
        window.matchMedia("(pointer: coarse)").matches ||
        window.innerWidth < 768 ||
        (navigator.hardwareConcurrency ?? 8) <= 4;
      let timedOut = false;
      try {
        const { createIntro } = await import("./engine/createIntro");
        const pending = createIntro({
          container: stageRef.current,
          haze: hazeRef.current,
          white: whiteRef.current,
          lowPower,
          earthTextureUrl: EARTH_TEXTURE,
          onCaption: (i) => setCaption(i),
          onComplete: () => finish(),
          onFailure: () => fadeToWhite(0.8),
        });
        const timeout = new Promise<never>((_, reject) =>
          window.setTimeout(() => {
            timedOut = true;
            reject(new Error("Intro took too long to load"));
          }, 12000),
        );
        pending.then((h) => (timedOut || cancelled) && h.dispose()).catch(() => {});
        handle = await Promise.race([pending, timeout]);
        if (cancelled) return;
        handleRef.current = handle;
        setMode("webgl");
        handle.play();
      } catch (err) {
        console.warn("[intro] 3D sequence unavailable, using fallback:", err);
        if (!cancelled) setMode("fallback");
      }
    };
    run();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKey);
      handle?.dispose();
      handleRef.current = null;
    };
  }, [finish, fadeToWhite, skip]);

  if (mode === "done") return null;

  const current = caption >= 0 ? INTRO_CAPTIONS[caption] : null;

  return (
    <div className="intro-root fixed inset-0 z-[60] overflow-hidden bg-black" role="region" aria-label="Introduction cinématographique">
      <div ref={stageRef} className="absolute inset-0" />

      {mode === "fallback" && (
        <IntroFallback
          reducedMotion={reducedMotion}
          earthTexture={EARTH_TEXTURE}
          onCaption={setCaption}
          onEnd={() => fadeToWhite(reducedMotion ? 0.4 : 1.6)}
        />
      )}

      <div ref={hazeRef} aria-hidden className="pointer-events-none absolute inset-0 opacity-0" style={{ background: "#e8cfa6" }} />

      <div aria-live="polite" className="pointer-events-none absolute bottom-24 left-6 right-6 sm:bottom-14 sm:left-12">
        {current && (
          <div key={caption} className="intro-caption">
            <p className="eyebrow text-[0.66rem]! text-ivory/70!">{current.eyebrow}</p>
            <p className="mt-2 font-display text-3xl font-light text-ivory sm:text-4xl">{current.text}</p>
          </div>
        )}
      </div>

      <button
        ref={skipRef}
        type="button"
        onClick={skip}
        className="absolute bottom-6 right-6 flex items-center gap-2 rounded-full border border-ivory/25 bg-black/30 px-4 py-2 text-[0.68rem] uppercase tracking-[0.24em] text-ivory/80 backdrop-blur-sm transition-colors hover:border-ivory/60 hover:text-ivory sm:bottom-12 sm:right-12"
      >
        Passer l’intro
        <FastForward aria-hidden className="h-3.5 w-3.5" />
      </button>

      <div ref={whiteRef} aria-hidden className="pointer-events-none absolute inset-0 bg-white opacity-0" />
    </div>
  );
}
