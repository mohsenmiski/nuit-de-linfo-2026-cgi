import * as THREE from "three";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { c, ctx };
}

export function makeGlowTexture() {
  const { c, ctx } = canvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.15, "rgba(255,255,255,0.85)");
  g.addColorStop(0.4, "rgba(255,255,255,0.25)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeInscriptionTexture() {
  const { c, ctx } = canvas(2048, 256);
  ctx.clearRect(0, 0, 2048, 256);
  ctx.fillStyle = "#4a3820";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '500 128px Georgia, "Times New Roman", serif';
  if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "22px";
  ctx.fillText("MUSÉE DE L'HUMANITÉ", 1024, 136);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** One 6 m × 18 m bay of the palace facade, repeated along the wings. */
export function makeFacadeTexture() {
  const { c, ctx } = canvas(256, 768);
  const stone = "#dcc9a7";
  ctx.fillStyle = stone;
  ctx.fillRect(0, 0, 256, 768);
  for (let i = 0; i < 2600; i++) {
    const v = 190 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgba(${v},${v - 18},${v - 48},0.25)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 768, 2, 2);
  }
  ctx.strokeStyle = "rgba(120,96,64,0.22)";
  ctx.lineWidth = 1;
  for (let y = 0; y < 768; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (const x of [0, 232]) {
    ctx.fillStyle = "#e6d6b8";
    ctx.fillRect(x, 0, 24, 768);
    ctx.fillStyle = "rgba(90,70,45,0.28)";
    ctx.fillRect(x === 0 ? 24 : 228, 0, 4, 768);
  }
  const cornice = (y: number, h: number) => {
    ctx.fillStyle = "#eadcc0";
    ctx.fillRect(0, y, 256, h);
    ctx.fillStyle = "rgba(70,52,30,0.45)";
    ctx.fillRect(0, y + h, 256, 5);
  };
  const glass = (x: number, y: number, w: number, h: number) => {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "#3c4652");
    g.addColorStop(0.5, "#1d232b");
    g.addColorStop(1, "#4a525b");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#e9e1d0";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    for (let k = 1; k < 4; k++) {
      ctx.moveTo(x, y + (h * k) / 4);
      ctx.lineTo(x + w, y + (h * k) / 4);
    }
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  ctx.fillStyle = "#1c2026";
  ctx.beginPath();
  ctx.moveTo(72, 768);
  ctx.lineTo(72, 600);
  ctx.arc(128, 600, 56, Math.PI, 0);
  ctx.lineTo(184, 768);
  ctx.fill();
  glass(80, 600, 96, 150);
  ctx.fillStyle = "#efe2c8";
  ctx.fillRect(118, 532, 20, 26);
  cornice(512, 14);
  glass(84, 300, 88, 170);
  ctx.fillStyle = "#e9dbbf";
  for (let x = 84; x < 172; x += 11) ctx.fillRect(x + 2, 476, 6, 24);
  ctx.fillRect(80, 470, 96, 6);
  ctx.fillRect(80, 498, 96, 6);
  ctx.beginPath();
  ctx.moveTo(72, 296);
  ctx.lineTo(128, 256);
  ctx.lineTo(184, 296);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(70,52,30,0.4)";
  ctx.fillRect(72, 296, 112, 4);
  cornice(228, 16);
  glass(98, 120, 60, 76);
  ctx.fillStyle = "#e9dbbf";
  ctx.fillRect(92, 112, 72, 6);
  cornice(0, 22);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

export function makeSlateTexture() {
  const { c, ctx } = canvas(128, 128);
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 16; r++) {
    for (let k = -1; k < 9; k++) {
      const x = k * 16 + (r % 2 ? 8 : 0);
      const v = 64 + ((r * 5 + k * 11) % 7) * 4;
      ctx.fillStyle = `rgb(${v},${v + 8},${v + 22})`;
      ctx.beginPath();
      ctx.roundRect(x + 1, r * 8, 14, 9, [0, 0, 4, 4]);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
