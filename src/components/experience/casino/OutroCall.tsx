"use client";

import { useEffect, useState } from "react";
import ChipIcon from "./ChipIcon";

export default function OutroCall({ year }: { year: number }) {
  const [busy, setBusy] = useState(false);

  // prefetch the casino while the visitor reads the end of the exhibition
  useEffect(() => {
    void import("../three/OutroWorld");
    void import("./CasinoOverlay");
  }, []);

  return (
    <div className="flex flex-col items-center text-center">
      <p className="text-[0.66rem] uppercase tracking-[0.34em] text-[#C6A56A]">Fin de l’exposition</p>
      <p className="mt-2 font-display text-3xl font-light tracking-[0.08em] text-ivory sm:text-4xl">{year} — Terminée</p>
      <p className="mt-4 max-w-md font-display text-lg italic text-mist sm:text-xl">Vous avez retrouvé un nouveau fragment de l’histoire humaine.</p>
      <button
        type="button"
        disabled={busy}
        aria-describedby="outro-hint"
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          const { enterOutro } = await import("./outro");
          enterOutro();
        }}
        className="outro-btn mt-8"
      >
        <ChipIcon className="h-4 w-4" />
        Entrer dans l’épilogue
      </button>
      <p id="outro-hint" className="mt-3 text-[0.68rem] uppercase tracking-[0.24em] text-mist/80">
        Découvrez la suite.
      </p>
    </div>
  );
}
