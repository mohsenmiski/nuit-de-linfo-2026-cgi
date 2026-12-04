"use client";

import { useEffect, useState } from "react";
import { TIMELINE } from "@/data/timeline";
import { onMemoryRestored, useMuseumProgress } from "@/hooks/useMuseumProgress";

export default function MemoryToast() {
  const [current, setCurrent] = useState<string | null>(null);
  const { count, total } = useMuseumProgress();

  useEffect(() => {
    let timer: number | undefined;
    const off = onMemoryRestored((id) => {
      setCurrent(id);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCurrent(null), 4800);
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);

  const item = current ? TIMELINE.find((t) => t.id === current) : undefined;

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
      {item && (
        <p key={item.id} className="memory-toast flex items-center gap-3 border-t border-cosmic/40 bg-ink/70 px-5 py-2.5 text-xs text-ivory/85 backdrop-blur-md">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-cosmic shadow-[0_0_10px_rgba(127,180,214,1)]" />
          <span className="uppercase tracking-[0.22em] text-cosmic">Souvenir restauré</span>
          <span className="hidden font-display text-sm italic sm:inline">{item.title}</span>
          <span className="tabular-nums text-mist">
            {count}/{total}
          </span>
        </p>
      )}
    </div>
  );
}
