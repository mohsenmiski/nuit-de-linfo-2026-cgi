"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { OUTCOME_INFO, OUTCOMES, type ChipAllocation, type FutureCardData, type FutureOutcome } from "@/lib/futureCasino";
import { mulberry32 } from "../three/shared";
import ChipIcon from "./ChipIcon";

function drawArtwork(cv: HTMLCanvasElement, outcome: FutureOutcome, seed: number) {
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const w = cv.width;
  const h = cv.height;
  const rnd = mulberry32(seed * 977 + OUTCOMES.indexOf(outcome) * 31 + 7);
  const col = OUTCOME_INFO[outcome].color;
  ctx.fillStyle = "#080B12";
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w * 0.5, h * 0.62, 0, w * 0.5, h * 0.62, w * 0.7);
  g.addColorStop(0, col + "cc");
  g.addColorStop(0.35, col + "33");
  g.addColorStop(1, "#080B1200");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(242,235,221,${0.15 + rnd() * 0.6})`;
    const r = rnd() * 1.4 * (w / 600);
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h * 0.7, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(198,165,106,0.45)";
  ctx.lineWidth = Math.max(1, w / 600);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.66, w * (0.16 + i * 0.075), h * (0.05 + i * 0.03), -0.12 + rnd() * 0.06, 0, Math.PI * 2);
    ctx.stroke();
  }
  const R = Math.min(w, h) * 0.17;
  const pg = ctx.createRadialGradient(w * 0.5 - R * 0.4, h * 0.6 - R * 0.4, R * 0.1, w * 0.5, h * 0.6, R);
  const earth: Record<FutureOutcome, [string, string]> = {
    green: ["#9fd1b4", "#1f3d33"],
    ai: ["#b5c9e6", "#1b2a40"],
    energy: ["#f0cf9c", "#4a3217"],
    collapse: ["#c9a48f", "#3a1d1d"],
  };
  pg.addColorStop(0, earth[outcome][0]);
  pg.addColorStop(1, earth[outcome][1]);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.6, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(1.5, w / 300);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.6, R * 1.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(242,235,221,0.75)";
  ctx.fillStyle = "rgba(242,235,221,0.85)";
  ctx.lineWidth = Math.max(1, w / 500);
  const cx = w * 0.5;
  const cy = h * 0.6;
  if (outcome === "green") {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.22;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 1.12, cy + Math.sin(a) * R * 1.12);
      ctx.quadraticCurveTo(cx + Math.cos(a) * R * 1.5, cy + Math.sin(a) * R * 1.35 - R * 0.2, cx + Math.cos(a) * R * (1.55 + rnd() * 0.3), cy + Math.sin(a) * R * (1.55 + rnd() * 0.3));
      ctx.stroke();
    }
  } else if (outcome === "ai") {
    const pts = Array.from({ length: 18 }, () => {
      const a = rnd() * Math.PI * 2;
      const d = R * (1.2 + rnd() * 0.9);
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7] as const;
    });
    pts.forEach(([x, y], i) => {
      const [x2, y2] = pts[(i * 7 + 3) % pts.length];
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.5, w / 260), 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (outcome === "energy") {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      ctx.globalAlpha = 0.3 + rnd() * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 1.15, cy + Math.sin(a) * R * 1.15);
      ctx.lineTo(cx + Math.cos(a) * R * (1.4 + rnd() * 0.7), cy + Math.sin(a) * R * (1.4 + rnd() * 0.7));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else {
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2;
      let x = cx + Math.cos(a) * R * 0.2;
      let y = cy + Math.sin(a) * R * 0.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += Math.cos(a + (rnd() - 0.5)) * R * 0.22;
        y += Math.sin(a + (rnd() - 0.5)) * R * 0.22;
        ctx.lineTo(x, y);
      }
      ctx.globalAlpha = 0.6;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(/\s+/);
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > max && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}

function cardImage(card: FutureCardData, outcome: FutureOutcome, allocation: ChipAllocation, seed: number) {
  const W = 1080;
  const H = 1500;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#080B12";
  ctx.fillRect(0, 0, W, H);
  const art = document.createElement("canvas");
  art.width = 1000;
  art.height = 520;
  drawArtwork(art, outcome, seed);
  ctx.drawImage(art, 40, 40);
  ctx.strokeStyle = "#C6A56A";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  const serif = "Georgia, 'Iowan Old Style', serif";
  const sans = "system-ui, -apple-system, 'Segoe UI', sans-serif";
  let y = 620;
  ctx.fillStyle = "#C6A56A";
  ctx.font = `500 22px ${sans}`;
  ctx.fillText(`CARTE DU FUTUR · ${OUTCOME_INFO[outcome].name.toUpperCase()} · MUSÉE DE L’HUMANITÉ`, 70, y);
  y += 70;
  ctx.fillStyle = "#F2EBDD";
  ctx.font = `300 58px ${serif}`;
  y = wrap(ctx, card.title, 70, y, W - 140, 66) + 10;
  ctx.font = `italic 30px ${serif}`;
  ctx.fillStyle = "#d9d2c4";
  y = wrap(ctx, card.vision, 70, y, W - 140, 42) + 20;
  ctx.font = `500 20px ${sans}`;
  ctx.fillStyle = "#C6A56A";
  ctx.fillText("VOTRE MISE", 70, y);
  y += 36;
  ctx.font = `26px ${sans}`;
  ctx.fillStyle = "#F2EBDD";
  ctx.fillText(
    OUTCOMES.filter((o) => allocation[o] > 0)
      .map((o) => `${OUTCOME_INFO[o].name} ×${allocation[o]}`)
      .join("   ·   "),
    70,
    y,
  );
  y += 56;
  ctx.font = `500 20px ${sans}`;
  ctx.fillStyle = "#C6A56A";
  ctx.fillText("2046 — IMAGINÉ, PAS PRÉDIT", 70, y);
  y += 38;
  ctx.font = `26px ${sans}`;
  ctx.fillStyle = "#d9d2c4";
  y = wrap(ctx, card.scenario2046, 70, y, W - 140, 38) + 26;
  ctx.font = `italic 34px ${serif}`;
  ctx.fillStyle = "#F2EBDD";
  y = wrap(ctx, `« ${card.dealerMessage} »`, 70, y, W - 140, 46);
  ctx.font = `22px ${sans}`;
  ctx.fillStyle = "#a7a39a";
  ctx.fillText("— Le Croupier du Futur", 70, Math.min(y + 10, H - 120));
  ctx.font = `18px ${sans}`;
  ctx.fillText("Une carte spéculative du Casino du Futur, 2046. Pas une prévision.", 70, H - 60);
  return cv.toDataURL("image/png");
}

export default function FutureCard({
  card,
  outcome,
  allocation,
  seed,
  source,
  lingering,
  children,
}: {
  card: FutureCardData;
  outcome: FutureOutcome;
  allocation: ChipAllocation;
  seed: number;
  source: "dealer" | "house";
  lingering: boolean;
  children?: React.ReactNode;
}) {
  const art = useRef<HTMLCanvasElement>(null);
  const [shared, setShared] = useState<string | null>(null);
  const info = OUTCOME_INFO[outcome];

  useEffect(() => {
    if (art.current) drawArtwork(art.current, outcome, seed);
  }, [outcome, seed]);

  const save = () => {
    const a = document.createElement("a");
    a.href = cardImage(card, outcome, allocation, seed);
    a.download = `carte-du-futur-${outcome}.png`;
    a.click();
  };
  const share = async () => {
    const text = `${card.title}\n\n${card.vision}\n\n« ${card.dealerMessage} » — Le Croupier du Futur, Musée de l’Humanité (Casino du Futur, 2046)`;
    try {
      if (navigator.share) {
        await navigator.share({ title: card.title, text, url: window.location.origin });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${window.location.origin}`);
      setShared("Copié dans le presse-papiers");
    } catch {
      setShared(null);
    }
  };

  return (
    <div className={`fc-stage w-full max-w-[34rem] ${lingering ? "fc-linger" : ""}`}>
      <div className="fc-flip">
        <div className="fc-face fc-front" aria-hidden>
          <div className="fc-medallion" />
        </div>
        <article className="fc-face fc-back fc-card flex max-h-[84svh] flex-col overflow-hidden" aria-labelledby="fc-title">
          <div className="relative shrink-0">
            <canvas ref={art} width={900} height={420} className="block aspect-[15/7] w-full" aria-hidden />
            <p className="absolute top-3 left-4 text-[0.6rem] uppercase tracking-[0.3em] text-[#C6A56A]">Carte du Futur · 2046</p>
            <p
              className="absolute right-4 bottom-3 border px-2 py-0.5 text-[0.6rem] uppercase tracking-[0.22em]"
              style={{ borderColor: info.color, color: "#F2EBDD", background: "rgba(8,11,18,0.6)" }}
            >
              {info.name}
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-5 sm:px-7">
            <h2 id="fc-title" tabIndex={-1} className="font-display text-2xl font-light leading-tight text-[#F2EBDD] outline-none sm:text-3xl">
              {card.title}
            </h2>
            <p className="mt-3 font-display text-lg italic leading-snug text-[#d9d2c4]">{card.vision}</p>

            <p className="mt-5 text-[0.6rem] uppercase tracking-[0.26em] text-[#C6A56A]">Votre mise</p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#F2EBDD]/85">
              {OUTCOMES.filter((o) => allocation[o] > 0).map((o) => (
                <li key={o} className="inline-flex items-center gap-1">
                  {Array.from({ length: allocation[o] }, (_, i) => (
                    <ChipIcon key={i} className="h-3.5 w-3.5" color={OUTCOME_INFO[o].color} />
                  ))}
                  <span className="ml-1">{OUTCOME_INFO[o].name}</span>
                </li>
              ))}
            </ul>

            <p className="mt-5 text-[0.6rem] uppercase tracking-[0.26em] text-[#C6A56A]">Tiré de l’archive</p>
            <ul className="mt-2 space-y-1.5 text-sm leading-snug text-[#F2EBDD]/85">
              {card.evidence.map((e, i) => (
                <li key={i} className="grid grid-cols-[0.9rem_minmax(0,1fr)]">
                  <span aria-hidden className="text-[#C6A56A]">·</span>
                  {e}
                </li>
              ))}
            </ul>

            <p className="mt-5 text-[0.6rem] uppercase tracking-[0.26em] text-[#984C4C]">Risques</p>
            <ul className="mt-2 space-y-1.5 text-sm leading-snug text-[#F2EBDD]/80">
              {card.risks.map((e, i) => (
                <li key={i} className="grid grid-cols-[0.9rem_minmax(0,1fr)]">
                  <span aria-hidden className="text-[#984C4C]">·</span>
                  {e}
                </li>
              ))}
            </ul>

            <div className="mt-5 border border-dashed border-[#557DAD]/50 p-3">
              <p className="text-[0.6rem] uppercase tracking-[0.26em] text-[#7fa3cf]">2046 · Spéculatif, imaginé, pas prédit</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#F2EBDD]/85">{card.scenario2046}</p>
            </div>

            <blockquote className="mt-5 border-l-2 border-[#C6A56A] pl-4">
              <p className="font-display text-xl italic leading-snug text-[#F2EBDD]">«&nbsp;{card.dealerMessage}&nbsp;»</p>
              <footer className="mt-1 text-xs text-[#a7a39a]">— Le Croupier du Futur</footer>
            </blockquote>

            <p className="mt-5 text-[0.68rem] leading-relaxed text-[#a7a39a]">
              {source === "dealer"
                ? "Interprété par le Croupier du Futur, une IA (un modèle de langage ouvert hébergé par Groq), à partir des souvenirs que vous avez découverts. Le résultat de la roue était aléatoire ; le Croupier n’a fait que le lire."
                : "Rédigé par la maison à partir des souvenirs que vous avez découverts : le Croupier était injoignable. Le résultat de la roue était aléatoire."}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <button type="button" onClick={save} className="casino-link inline-flex items-center gap-1.5">
                <Download aria-hidden className="h-3.5 w-3.5" /> Enregistrer la carte
              </button>
              <button type="button" onClick={() => void share()} className="casino-link inline-flex items-center gap-1.5">
                <Share2 aria-hidden className="h-3.5 w-3.5" /> Partager
              </button>
              {shared && (
                <span role="status" className="text-[0.68rem] text-[#a7a39a]">
                  {shared}
                </span>
              )}
            </div>
            {children}
          </div>
        </article>
      </div>
    </div>
  );
}
