"use client";

import { RotateCcw } from "lucide-react";

export default function ReplayIntroButton() {
  return (
    <button
      type="button"
      onClick={() => {
        try {
          sessionStorage.removeItem("moh-intro-seen");
        } catch {
          /* ignore */
        }
        window.location.replace(window.location.pathname);
      }}
      className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-mist transition-colors hover:text-ivory"
    >
      <RotateCcw aria-hidden className="h-3.5 w-3.5" />
      Revoir l’intro
    </button>
  );
}
