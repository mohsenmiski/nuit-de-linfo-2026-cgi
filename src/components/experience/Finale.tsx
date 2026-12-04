"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Undo2, X } from "lucide-react";
import { DECADES, yearsOfDecade } from "@/data/archive";
import { useMuseumProgress } from "@/hooks/useMuseumProgress";
import { sound } from "@/lib/sound";
import { getState, live, onExperienceEvent, resetGame, setGame, setState, useExperience } from "./store";

type Phase = "crack" | "play" | "remember" | "rebuild" | "summary";
type Brick = { el: HTMLElement; x: number; y: number; w: number; h: number; alive: boolean };
type Ball = { x: number; y: number; vx: number; vy: number; held: boolean };
type Piece = { el: HTMLDivElement; x: number; y: number; vx: number; vy: number; r: number; vr: number; t: number };

const BALL_R = 9;
const PADDLE_H = 10;

function collectBricks(): Brick[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const all = Array.from(document.querySelectorAll<HTMLElement>("[data-brick]"));
  const out: Brick[] = [];
  for (const el of all) {
    if (el.closest("[data-finale-ui]")) continue;
    if (el.querySelector("[data-brick]")) continue; // only the innermost bricks
    const visible =
      typeof el.checkVisibility === "function" ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : el.offsetParent !== null;
    if (!visible) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.right < 0 || r.left > vw || r.bottom < 0 || r.top > vh) continue;
    const rail = el.closest(".year-rail");
    if (rail) {
      const rr = rail.getBoundingClientRect();
      if (r.left < rr.left - 2 || r.right > rr.right + 2) continue;
    }
    out.push({ el, x: r.left, y: r.top, w: r.width, h: r.height, alive: true });
  }
  return out;
}

/** Copy what a clone would otherwise lose by leaving its parents. */
function inheritedStyle(el: HTMLElement) {
  const cs = getComputedStyle(el);
  const props = ["color", "font-family", "font-size", "font-weight", "font-style", "letter-spacing", "line-height", "text-transform", "text-align", "white-space"];
  return props.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";");
}

export default function Finale() {
  const finale = useExperience((s) => s.finale);
  const game = useExperience((s) => s.game);
  const { count, total } = useMuseumProgress();
  const [phase, setPhase] = useState<Phase>("crack");
  const [left, setLeft] = useState(0);
  const [broke, setBroke] = useState(0);
  const [flood, setFlood] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const piecesLayer = useRef<HTMLDivElement>(null);
  const skipRef = useRef<() => void>(() => {});
  const summaryBtn = useRef<HTMLButtonElement>(null);

  useEffect(
    () =>
      onExperienceEvent((e) => {
        if (e.type !== "all-broken") return;
        window.setTimeout(() => {
          const st = getState();
          if (st.stage === "museum" && st.finale !== "running") setState({ finale: "running" });
        }, 2800);
      }),
    [],
  );

  // Demo shortcut: ?finale opens every decade and goes straight to the finale.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("finale")) return;
    let tries = 0;
    const iv = window.setInterval(() => {
      const st = getState();
      tries++;
      if (!st.worldReady && tries < 40) return;
      window.clearInterval(iv);
      const all = DECADES.map((d) => d.id);
      setState({ broken: all, landed: DECADES.flatMap(yearsOfDecade) });
      document.getElementById("archive")?.scrollIntoView({ behavior: "instant" });
      window.setTimeout(() => setState({ finale: "running" }), 2600);
    }, 250);
    return () => window.clearInterval(iv);
  }, []);

  useEffect(() => {
    if (finale !== "running") return;
    const root = document.documentElement;
    const reduced = live.reducedMotion;
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      cv.width = vw * dpr;
      cv.height = vh * dpr;
      cv.style.width = `${vw}px`;
      cv.style.height = `${vh}px`;
    };
    resize();

    document.getElementById("archive")?.scrollIntoView({ behavior: "instant" });
    root.dataset.finale = "running";
    live.steer = 0;

    let bricks: Brick[] = [];
    let balls: Ball[] = [];
    const pieces: Piece[] = [];
    let ph: Phase = "crack";
    let t0 = performance.now();
    let playStart = 0;
    let last = performance.now();
    let paddleX = vw / 2;
    let pointerX: number | null = null;
    let steer = 0;
    let combo = 0;
    let flooded = false;
    let ending = false;
    let chain = 0;
    let respawnAt = 0;
    let raf = 0;
    const timers: number[] = [];
    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const paddleW = () => Math.max(120, Math.min(220, vw * 0.16));
    const paddleY = () => vh - 46;
    const speed = () => Math.max(460, Math.min(860, Math.min(vw, vh) * 1.05));
    const cracks = Array.from({ length: 14 }, (_, i) => {
      const pts: [number, number][] = [[vw / 2, vh / 2]];
      let a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      let x = vw / 2;
      let y = vh / 2;
      const len = Math.max(vw, vh) * (0.4 + Math.random() * 0.5);
      for (let s = 0; s < len; s += 26) {
        a += (Math.random() - 0.5) * 0.5;
        x += Math.cos(a) * 26;
        y += Math.sin(a) * 26;
        pts.push([x, y]);
      }
      return pts;
    });

    const shake = () => {
      if (reduced) return;
      for (const sel of [".archive-header", "#archive"]) {
        const el = document.querySelector<HTMLElement>(sel);
        if (!el) continue;
        el.classList.remove("finale-shake");
        void el.offsetWidth;
        el.classList.add("finale-shake");
      }
    };

    const shatter = (b: Brick, ix: number, iy: number) => {
      b.alive = false;
      const cols = Math.max(2, Math.min(6, Math.round(b.w / 44)));
      const rows = Math.max(1, Math.min(3, Math.round(b.h / 26)));
      const style = inheritedStyle(b.el);
      const html = b.el.outerHTML;
      if (!reduced && pieces.length < 260) {
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) {
            const j = () => (Math.random() - 0.5) * 12;
            const x0 = (c / cols) * 100;
            const x1 = ((c + 1) / cols) * 100;
            const y0 = (r / rows) * 100;
            const y1 = ((r + 1) / rows) * 100;
            const poly = `polygon(${x0 + (c ? j() : 0)}% ${y0}%, ${x1 + (c < cols - 1 ? j() : 0)}% ${y0}%, ${x1}% ${y1 + (r < rows - 1 ? j() : 0)}%, ${x0}% ${y1}%)`;
            const el = document.createElement("div");
            el.setAttribute("aria-hidden", "true");
            el.style.cssText = `position:fixed;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;clip-path:${poly};pointer-events:none;will-change:transform;${style}`;
            el.innerHTML = html;
            const inner = el.firstElementChild as HTMLElement | null;
            if (inner) {
              inner.removeAttribute("id");
              inner.removeAttribute("data-brick");
              inner.style.margin = "0";
              inner.style.width = `${b.w}px`;
              inner.style.height = `${b.h}px`;
              inner.style.opacity = "1";
              inner.style.transform = "none";
              inner.classList.remove("finale-call");
            }
            el.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
            piecesLayer.current?.appendChild(el);
            const cx = b.x + ((x0 + x1) / 200) * b.w;
            const cy = b.y + ((y0 + y1) / 200) * b.h;
            pieces.push({
              el,
              x: 0,
              y: 0,
              vx: (cx - ix) * 3 + (Math.random() - 0.5) * 260,
              vy: (cy - iy) * 3 - 180 - Math.random() * 320,
              r: 0,
              vr: (Math.random() - 0.5) * 9,
              t: 0,
            });
          }
      }
      b.el.classList.add("brick-gone");
      shake();
    };

    const scoreBrick = (b: Brick) => {
      combo += 1;
      const g = getState().game;
      setGame({ score: g.score + 50 * combo, bestCombo: Math.max(g.bestCombo, combo) });
      setBroke((n) => n + 1);
      setLeft(bricks.filter((x) => x.alive).length);
      sound.smash(Math.min(1, 0.5 + combo * 0.08));
      void b;
    };

    const startPlay = () => {
      bricks = collectBricks();
      setLeft(bricks.length);
      ph = "play";
      setPhase("play");
      playStart = performance.now();
      balls = [{ x: paddleX, y: paddleY() - BALL_R - 2, vx: 0, vy: 0, held: true }];
      later(700, launch);
    };
    const launch = () => {
      for (const b of balls) {
        if (!b.held) continue;
        b.held = false;
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
        b.vx = Math.cos(a) * speed();
        b.vy = Math.sin(a) * speed();
        sound.launch();
      }
    };

    const finish = () => {
      if (ph === "remember" || ph === "rebuild" || ph === "summary") return;
      ph = "remember";
      balls = [];
      for (const b of bricks) if (b.alive) {
        b.alive = false;
        b.el.classList.add("brick-gone");
      }
      setLeft(0);
      setPhase("remember");
      sound.remember();
      later(reduced ? 1800 : 3600, () => {
        ph = "rebuild";
        setPhase("rebuild");
        const gone = Array.from(document.querySelectorAll<HTMLElement>(".brick-gone"));
        gone.forEach((el, i) => {
          later(reduced ? 0 : i * 35, () => {
            el.classList.remove("brick-gone");
            el.classList.add("brick-rebuild");
            later(1000, () => el.classList.remove("brick-rebuild"));
          });
        });
        later(reduced ? 300 : Math.min(2200, gone.length * 35 + 900), () => {
          ph = "summary";
          setPhase("summary");
          later(50, () => summaryBtn.current?.focus());
        });
      });
    };
    skipRef.current = finish;

    const hit = (b: Ball, r: { x: number; y: number; w: number; h: number }) => {
      const cx = Math.max(r.x, Math.min(b.x, r.x + r.w));
      const cy = Math.max(r.y, Math.min(b.y, r.y + r.h));
      const dx = b.x - cx;
      const dy = b.y - cy;
      if (dx * dx + dy * dy > BALL_R * BALL_R) return null;
      return { cx, cy, nx: Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) || 1 : 0, ny: Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy) || -1 };
    };

    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const age = (now - t0) / 1000;
      const crackA = ph === "crack" ? Math.min(1, age * 1.6) : ph === "play" ? Math.max(0, 1 - (now - playStart) / 900) : 0;
      if (crackA > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(210,232,255,${0.85 * crackA})`;
        ctx.shadowColor = "rgba(127,180,214,0.9)";
        ctx.shadowBlur = 10;
        ctx.lineWidth = 1.4;
        const grow = ph === "crack" ? Math.min(1, age * 1.4) : 1;
        for (const pts of cracks) {
          ctx.beginPath();
          const n = Math.max(2, Math.floor(pts.length * grow));
          pts.slice(0, n).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.stroke();
        }
        ctx.restore();
      }

      if (ph === "play") {
        const pw = paddleW();
        if (pointerX !== null) paddleX += Math.max(-1600 * dt, Math.min(1600 * dt, pointerX - paddleX));
        paddleX += steer * 900 * dt;
        paddleX = Math.max(pw / 2, Math.min(vw - pw / 2, paddleX));
        const py = paddleY();
        const sp = speed();

        if (respawnAt && now > respawnAt) {
          respawnAt = 0;
          balls = [{ x: paddleX, y: py - BALL_R - 2, vx: 0, vy: 0, held: true }];
          later(500, launch);
        }
        const playAge = (now - playStart) / 1000;
        if (!flooded && playAge > 20 && balls.length) {
          flooded = true;
          setFlood(true);
          const src = balls.find((b) => !b.held) ?? balls[0];
          for (const da of [-0.6, 0.6]) {
            const a = Math.atan2(src.vy || -1, src.vx) + da;
            balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * sp, vy: -Math.abs(Math.sin(a) * sp), held: false });
          }
        }
        if (playAge > 40 && now > chain) {
          chain = now + 90;
          const b = bricks.find((x) => x.alive);
          if (b) {
            shatter(b, b.x + b.w / 2, b.y + b.h / 2);
            scoreBrick(b);
          }
        }

        for (const b of balls) {
          if (b.held) {
            b.x = paddleX;
            b.y = py - BALL_R - 2;
            continue;
          }
          const n = Math.ceil((sp * dt) / 6);
          for (let k = 0; k < n; k++) {
            b.x += (b.vx * dt) / n;
            b.y += (b.vy * dt) / n;
            if (b.x < BALL_R && b.vx < 0) b.vx *= -1;
            if (b.x > vw - BALL_R && b.vx > 0) b.vx *= -1;
            if (b.y < BALL_R + 2 && b.vy < 0) b.vy *= -1;
            if (b.vy > 0 && b.y + BALL_R >= py && b.y < py + PADDLE_H && Math.abs(b.x - paddleX) <= pw / 2 + BALL_R) {
              const off = Math.max(-1, Math.min(1, (b.x - paddleX) / (pw / 2)));
              const a = -Math.PI / 2 + off * 1.05;
              b.vx = Math.cos(a) * sp;
              b.vy = Math.sin(a) * sp;
              b.y = py - BALL_R;
              combo = 0;
              sound.keeper(off);
            }
            for (const br of bricks) {
              if (!br.alive) continue;
              const c = hit(b, br);
              if (!c) continue;
              if (c.nx) b.vx = Math.abs(b.vx) * c.nx;
              else b.vy = Math.abs(b.vy) * c.ny;
              shatter(br, c.cx, c.cy);
              scoreBrick(br);
              break;
            }
          }
          // never skim sideways forever
          if (Math.abs(b.vy) < sp * 0.25) {
            b.vy = Math.sign(b.vy || -1) * sp * 0.25;
            const l = Math.hypot(b.vx, b.vy);
            b.vx *= sp / l;
            b.vy *= sp / l;
          }
        }
        const before = balls.length;
        balls = balls.filter((b) => b.y < vh + 30);
        if (before && !balls.length && !respawnAt) respawnAt = now + 600;
        if (!ending && !bricks.some((x) => x.alive)) {
          ending = true;
          later(600, finish);
        }

        ctx.save();
        const grad = ctx.createLinearGradient(paddleX - pw / 2, 0, paddleX + pw / 2, 0);
        grad.addColorStop(0, "#8a6a3a");
        grad.addColorStop(0.5, "#e2c08a");
        grad.addColorStop(1, "#8a6a3a");
        ctx.shadowColor = "rgba(127,180,214,0.8)";
        ctx.shadowBlur = 18;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(paddleX - pw / 2, py, pw, PADDLE_H, PADDLE_H / 2);
        ctx.fill();
        for (const b of balls) {
          ctx.shadowColor = "rgba(191,226,255,1)";
          ctx.shadowBlur = 26;
          ctx.fillStyle = "#f4fbff";
          ctx.beginPath();
          ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        p.t += dt;
        p.vy += 1500 * dt;
        p.vx *= 1 - dt * 0.4;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt;
        p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0) rotate(${p.r}rad)`;
        p.el.style.opacity = String(Math.max(0, 1 - p.t / 2.4));
        if (p.t > 2.4 || p.y > vh + 200) {
          p.el.remove();
          pieces.splice(i, 1);
        }
      }
    };

    const onMove = (e: PointerEvent) => {
      pointerX = e.clientX;
    };
    const onDown = () => ph === "play" && launch();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      } else if (ph === "play" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        pointerX = null;
        steer = e.key === "ArrowLeft" ? -1 : 1;
      } else if (ph === "play" && (e.key === " " || e.key === "Enter") && !(e.target as HTMLElement)?.closest?.("button")) {
        e.preventDefault();
        launch();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if ((e.key === "ArrowLeft" && steer < 0) || (e.key === "ArrowRight" && steer > 0)) steer = 0;
    };
    const overlay = cv.parentElement!;
    overlay.addEventListener("pointermove", onMove);
    overlay.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", resize);

    sound.shatter();
    shake();
    t0 = performance.now();
    last = t0;
    raf = requestAnimationFrame(step);
    later(reduced ? 600 : 2200, startPlay);

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
      overlay.removeEventListener("pointermove", onMove);
      overlay.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", resize);
      pieces.forEach((p) => p.el.remove());
      document.querySelectorAll(".brick-gone, .brick-rebuild").forEach((el) => el.classList.remove("brick-gone", "brick-rebuild"));
      delete root.dataset.finale;
    };
  }, [finale]);

  if (finale !== "running") return null;

  const close = (again: boolean) => {
    setPhase("crack");
    setBroke(0);
    setFlood(false);
    if (again) {
      setState({ broken: [], landed: [], finale: "idle" });
      resetGame();
    } else setState({ finale: "done" });
    window.setTimeout(() => document.getElementById("archive-surface")?.focus({ preventScroll: true }), 50);
  };

  return (
    <div data-finale-ui className="fixed inset-0 z-[60] cursor-none select-none" role="dialog" aria-modal="true" aria-label="Finale : briser le musée">
      <div ref={piecesLayer} aria-hidden className="pointer-events-none absolute inset-0" />
      <canvas ref={canvas} aria-hidden className="absolute inset-0" />

      {phase === "crack" && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p className="reveal-step eyebrow text-cosmic!">Toutes les décennies sont ouvertes</p>
          <p className="reveal-step mt-4 max-w-2xl font-display text-4xl font-light leading-tight text-ivory sm:text-6xl" style={{ animationDelay: "0.2s" }}>
            C’est le musée lui-même qui retient vos souvenirs. <span className="text-bronze">Brisez-le.</span>
          </p>
        </div>
      )}

      {phase === "play" && (
        <div className="pointer-events-none absolute inset-x-0 top-16 flex flex-col items-center gap-1 text-center" aria-live="polite">
          <p className="rounded-full bg-ink/70 px-4 py-1 text-[0.66rem] uppercase tracking-[0.28em] text-mist">
            <span className="tabular-nums text-ivory">{left}</span> morceaux du musée restants · score{" "}
            <span className="tabular-nums text-ivory">{game.score.toLocaleString("fr")}</span>
          </p>
          {flood && <p className="score-pop font-display text-2xl text-bronze">Vos souvenirs refluent en masse</p>}
        </div>
      )}

      {(phase === "crack" || phase === "play") && (
        <button
          type="button"
          onClick={() => skipRef.current()}
          className="absolute right-4 bottom-4 z-10 inline-flex cursor-pointer items-center gap-2 rounded-full border border-ivory/20 bg-ink/70 px-4 py-2 text-[0.66rem] uppercase tracking-[0.24em] text-mist hover:text-ivory"
        >
          <X aria-hidden className="h-3.5 w-3.5" /> Passer <span className="sr-only">la finale</span>
        </button>
      )}

      <div
        aria-hidden={phase !== "remember"}
        className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-white px-6 text-center transition-opacity ${
          phase === "remember" ? "opacity-100 duration-[900ms]" : "opacity-0 duration-[1200ms]"
        }`}
      >
        {phase === "remember" && (
          <>
            <p className="reveal-step font-display text-5xl font-light tracking-[0.06em] text-[#1a1611] sm:text-7xl" style={{ animationDelay: "0.5s" }}>
              Vous vous souvenez de 2046.
            </p>
            <p className="reveal-step mt-5 max-w-md text-base text-[#4b3d2a]" style={{ animationDelay: "1.3s" }}>
              Tout ce que vous aviez perdu au retour est de nouveau là.
            </p>
          </>
        )}
      </div>

      {phase === "summary" && (
        <div className="absolute inset-0 flex cursor-auto items-center justify-center bg-ink/55 px-5 backdrop-blur-sm">
          <div className="reveal-step w-full max-w-md border-t border-bronze/60 bg-ink/90 p-8 text-center">
            <p className="eyebrow text-cosmic!">Le musée est de nouveau entier</p>
            <p className="mt-3 font-display text-3xl font-light text-ivory">Souvenirs restaurés</p>
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 text-left text-xs uppercase tracking-[0.2em] text-mist">
              <div>
                <dt>Score</dt>
                <dd className="mt-1 font-display text-2xl tracking-normal text-ivory tabular-nums">{game.score.toLocaleString("fr")}</dd>
              </div>
              <div>
                <dt>Meilleure série</dt>
                <dd className="mt-1 font-display text-2xl tracking-normal text-bronze tabular-nums">×{Math.max(1, game.bestCombo)}</dd>
              </div>
              <div>
                <dt>Morceaux du site brisés</dt>
                <dd className="mt-1 font-display text-2xl tracking-normal text-ivory tabular-nums">{broke}</dd>
              </div>
              <div>
                <dt>Souvenirs lus</dt>
                <dd className="mt-1 font-display text-2xl tracking-normal text-ivory tabular-nums">
                  {count}/{total}
                </dd>
              </div>
            </dl>
            <p className="mt-6 text-sm leading-relaxed text-mist">Toutes les années sont ouvertes dans l’en-tête. Entrez dans l’une d’elles pour restaurer ses souvenirs.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button ref={summaryBtn} type="button" onClick={() => close(false)} className="exhibit-btn is-primary">
                <Undo2 aria-hidden className="h-4 w-4" /> Retour à l’archive
              </button>
              <button type="button" onClick={() => close(true)} className="exhibit-btn">
                <RotateCcw aria-hidden className="h-4 w-4" /> Rejouer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
