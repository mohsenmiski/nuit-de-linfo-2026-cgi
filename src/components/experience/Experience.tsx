"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { sound } from "@/lib/sound";
import EntranceJourney from "./EntranceJourney";
import ArchiveStage from "./ArchiveStage";
import ArchiveHeader from "./ArchiveHeader";
import YearIndex from "./YearIndex";
import FragmentFlight from "./FragmentFlight";
import Finale from "./Finale";
import YearExhibition from "./YearExhibition";
import MemoryToast from "@/components/ui/MemoryToast";
import { handlePopState, openYear, registerVeil, returnToArchive, yearFromHash } from "./navigation";
import { getState, hydrateExperience, live, onExperienceEvent, setState, useExperience } from "./store";

const WorldCanvas = dynamic(() => import("./WorldCanvas"), { ssr: false });
const CasinoOverlay = dynamic(() => import("./casino/CasinoOverlay"), { ssr: false });

export default function Experience() {
  const introDone = useExperience((s) => s.introDone);
  const worldReady = useExperience((s) => s.worldReady);
  const stage = useExperience((s) => s.stage);
  const year = useExperience((s) => s.year);
  const sound_ = useExperience((s) => s.sound);
  const whiteRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    hydrateExperience();
    live.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    live.lowPower =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4;
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";

    const root = document.documentElement;
    const check = () => {
      if (root.dataset.intro !== "pending" && !getState().introDone) setState({ introDone: true });
    };
    check();
    const mo = new MutationObserver(check);
    mo.observe(root, { attributes: true, attributeFilter: ["data-intro"] });
    window.addEventListener("popstate", handlePopState);
    return () => {
      mo.disconnect();
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useEffect(() => {
    if (!introDone) return;
    const deep = yearFromHash();
    let started = false;
    const clear = () => {
      if (started) return;
      started = true;
      live.revealStart = -1; // the camera glide starts with the clearing
      if (deep) {
        live.exhibition = 0;
        setState({ stage: "exhibition", year: deep });
      }
      const el = whiteRef.current;
      if (!el) return setRevealed(true);
      gsap.to(el, {
        opacity: 0,
        duration: live.reducedMotion ? 0.3 : 2.6,
        delay: 0.3,
        ease: "power2.inOut",
        onStart: () => setRevealed(true),
        onComplete: () => {
          el.style.visibility = "hidden";
        },
      });
    };
    if (worldReady) clear();
    const t = window.setTimeout(clear, 6000);
    return () => window.clearTimeout(t);
  }, [introDone, worldReady]);

  useEffect(
    () =>
      onExperienceEvent((e) => {
        if (e.type === "year-hit") void openYear(e.year, { fromDive: true });
      }),
    [],
  );

  useEffect(() => {
    sound.setEnabled(sound_);
  }, [sound_]);
  useEffect(() => {
    const unlock = () => {
      const st = getState();
      if (st.sound && st.stage === "museum" && st.archiveReached) sound.startDrone();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  return (
    <>
      {introDone && <WorldCanvas />}

      <ArchiveHeader />

      <div className="relative z-10">
        {stage === "museum" ? (
          <>
            <EntranceJourney revealed={revealed} />
            <ArchiveStage />
          </>
        ) : (
          stage === "exhibition" && year !== null && <YearExhibition key={year} year={year} onBack={() => void returnToArchive()} />
        )}
      </div>

      {stage === "outro" && <CasinoOverlay />}

      <FragmentFlight />
      <YearIndex />
      <MemoryToast />
      <Finale />

      <div ref={registerVeil} aria-hidden className="pointer-events-none fixed inset-0 z-[45] bg-ink opacity-0" />

      <div ref={whiteRef} aria-hidden className="white-frame-js pointer-events-none fixed inset-0 z-[55] bg-white" />
    </>
  );
}
