"use client";

import { useEffect, useRef, useState } from "react";

type Stage = { id: string; seconds: number; captions: number[] };

const STAGES: Stage[] = [
  { id: "void", seconds: 2.4, captions: [] },
  { id: "bang", seconds: 3, captions: [0] },
  { id: "forming", seconds: 3, captions: [1] },
  { id: "ages", seconds: 6, captions: [2, 3, 4, 5] },
  { id: "space", seconds: 3, captions: [6] },
  { id: "paris", seconds: 3.6, captions: [7] },
  { id: "museum", seconds: 3.6, captions: [8] },
  { id: "doors", seconds: 3, captions: [] },
];

type Props = {
  reducedMotion: boolean;
  earthTexture: string;
  onCaption: (i: number) => void;
  onEnd: () => void;
};

function arch(cx: number, base: number, w: number, spring: number) {
  const r = w / 2;
  return `M${cx - r} ${base} V${spring} A${r} ${r} 0 0 1 ${cx + r} ${spring} V${base} Z`;
}

export default function IntroFallback({ reducedMotion, earthTexture, onCaption, onEnd }: Props) {
  const [stage, setStage] = useState(0);
  const cb = useRef({ onCaption, onEnd });
  useEffect(() => {
    cb.current = { onCaption, onEnd };
  });

  useEffect(() => {
    const speed = reducedMotion ? 0.6 : 1;
    const timers: number[] = [];
    let t = 0;
    STAGES.forEach((s, i) => {
      timers.push(window.setTimeout(() => setStage(i), t * 1000));
      const per = (s.seconds * speed) / Math.max(1, s.captions.length);
      if (s.captions.length === 0) timers.push(window.setTimeout(() => cb.current.onCaption(-1), t * 1000));
      s.captions.forEach((c, k) => {
        timers.push(window.setTimeout(() => cb.current.onCaption(c), (t + k * per) * 1000));
      });
      t += s.seconds * speed;
    });
    timers.push(window.setTimeout(() => cb.current.onEnd(), t * 1000));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [reducedMotion]);

  const id = STAGES[stage].id;
  const inSpace = ["void", "bang", "forming", "ages", "space", "paris"].includes(id);
  const atMuseum = id === "museum" || id === "doors";

  return (
    <div className="fb-root absolute inset-0" data-stage={id} aria-hidden>
      <div className={`fb-layer fb-stars ${inSpace ? "is-on" : ""}`} />
      <div className="fb-bang" />
      <div className="fb-earth-wrap">
        <div className="fb-earth" style={{ backgroundImage: `url(${earthTexture})` }} />
      </div>

      <div className={`fb-layer fb-museum ${atMuseum ? "is-on" : ""}`}>
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className="h-full w-full">
          <defs>
            <linearGradient id="fb-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#4d6290" />
              <stop offset="0.7" stopColor="#f2c48c" />
            </linearGradient>
            <radialGradient id="fb-light">
              <stop offset="0" stopColor="#fff" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1600" height="900" fill="url(#fb-sky)" />
          <rect y="760" width="1600" height="140" fill="#e2d3b8" />
          <rect x="60" y="520" width="1480" height="240" fill="#e3d2b1" />
          <path d="M50 520 L90 470 H1510 L1550 520 Z" fill="#4b5563" />
          {Array.from({ length: 24 }, (_, i) => (
            <g key={i}>
              <rect x={100 + i * 60} y="560" width="22" height="60" fill="#2b3138" />
              <path d={arch(111 + i * 60, 750, 26, 690)} fill="#2b3138" />
            </g>
          ))}
          <rect x="680" y="430" width="240" height="330" fill="#d8c6a4" />
          <path d="M670 430 L720 340 H880 L930 430 Z" fill="#4b5563" />
          <path d="M700 470 L800 440 L900 470 Z" fill="#eadcbf" />
          <circle cx="800" cy="458" r="9" fill="#f2ead8" stroke="#d8b25e" strokeWidth="3" />
          <text x="800" y="500" textAnchor="middle" fontFamily="Georgia, serif" fontSize="15" letterSpacing="4" fill="#4a3820">
            MUSÉE DE L&apos;HUMANITÉ
          </text>
          <path d="M520 780 L800 560 L1080 780 Z" fill="#bfd0da" fillOpacity="0.55" stroke="#3a4047" strokeWidth="3" />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M${520 + (i + 1) * 56} 780 L${800 + (i + 1) * 28} ${780 - (8 - i) * 24.4} M${520 + (i + 1) * 56} 780 L${520 + (i + 1) * 28} ${780 - (i + 1) * 24.4}`} stroke="#3a4047" strokeOpacity="0.5" strokeWidth="1.5" />
          ))}
          <rect x="700" y="700" width="200" height="80" fill="#fff8ea" />
          <ellipse className="fb-door-light" cx="800" cy="720" rx="300" ry="300" fill="url(#fb-light)" />
          <g className="fb-door fb-door-left">
            <rect x="740" y="700" width="60" height="80" fill="#9fb4c0" stroke="#3a4047" strokeWidth="3" />
          </g>
          <g className="fb-door fb-door-right">
            <rect x="800" y="700" width="60" height="80" fill="#9fb4c0" stroke="#3a4047" strokeWidth="3" />
          </g>
        </svg>
      </div>
    </div>
  );
}
