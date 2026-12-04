import * as THREE from "three";
import gsap from "gsap";
import { buildCosmos } from "./cosmos";
import { buildMuseum } from "./museum";
import { createInitialState } from "./state";

export type IntroOptions = {
  container: HTMLElement;
  haze: HTMLElement;
  white: HTMLElement;
  lowPower: boolean;
  earthTextureUrl: string;
  onCaption: (index: number) => void;
  onComplete: () => void;
  onFailure: () => void;
};

export type IntroHandle = {
  play: () => void;
  stop: () => void;
  dispose: () => void;
};

/** Vertical FOV that guarantees at least `minH` degrees horizontally (portrait screens). */
function fitFov(camera: THREE.PerspectiveCamera, baseV: number, minH: number) {
  const needed = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(minH / 2)) / camera.aspect) * 180) / Math.PI;
  camera.fov = Math.min(100, Math.max(baseV, needed));
  camera.updateProjectionMatrix();
}

export async function createIntro(opts: IntroOptions): Promise<IntroHandle> {
  const { container, haze, white, lowPower } = opts;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);

  const renderer = new THREE.WebGLRenderer({ antialias: !lowPower, powerPreference: "high-performance" });
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  canvas.setAttribute("aria-hidden", "true");

  let disposed = false;
  let earthTex: THREE.Texture | null = null;
  const cleanupFns: (() => void)[] = [];

  const disposeScene = (scene: THREE.Scene) => {
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((m) => m.dispose());
    });
  };

  try {
    earthTex = await new THREE.TextureLoader().loadAsync(opts.earthTextureUrl);
  } catch (err) {
    renderer.dispose();
    throw err;
  }
  earthTex.colorSpace = THREE.SRGBColorSpace;
  earthTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const cosmos = buildCosmos(earthTex, lowPower, pixelRatio);
  const museum = buildMuseum(renderer, lowPower);
  const S = createInitialState();

  container.appendChild(canvas);

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    museum.setSize(w, h);
    cosmos.camera.aspect = w / h;
    museum.camera.aspect = w / h;
    fitFov(cosmos.camera, 45, 50);
    fitFov(museum.camera, 50, 60);
  };
  resize();
  window.addEventListener("resize", resize);
  cleanupFns.push(() => window.removeEventListener("resize", resize));

  const onContextLost = (e: Event) => {
    e.preventDefault();
    opts.onFailure();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  cleanupFns.push(() => canvas.removeEventListener("webglcontextlost", onContextLost));

  // Pre-compile shaders so the scene switch never stutters.
  cosmos.update(S, 0);
  museum.update(S);
  renderer.compile(cosmos.scene, cosmos.camera);
  museum.warmUp();

  museum
    .loadAssets(() => !disposed && S.scene === 0)
    .catch((err) => console.warn("Museum assets unavailable, using the procedural look.", err));

  // Master timeline (seconds)
  const tl = gsap.timeline({ paused: true, onComplete: () => !disposed && opts.onComplete() });
  const cap = (i: number, at: number) => tl.call(() => opts.onCaption(i), [], at);

  // 1. Empty space — a few distant particles, slow drift
  tl.to(S, { camDist: 30, duration: 3.2, ease: "sine.inOut" }, 0);

  // 2. Big Bang — a point of light swells, then bursts outward
  tl.to(S, { glow: 1, glowScale: 1.4, duration: 0.7, ease: "power2.in" }, 2.5);
  tl.to(S, { burstOpacity: 1, duration: 0.15 }, 3.15);
  tl.to(S, { glowScale: 46, duration: 2.6, ease: "expo.out" }, 3.2);
  tl.to(S, { glow: 0, duration: 2.6, ease: "power2.out" }, 3.3);
  tl.to(S, { expand: 1, duration: 5.2, ease: "expo.out" }, 3.2);
  tl.to(S, { starReveal: 1, duration: 4, ease: "sine.out" }, 4);
  tl.to(S, { camDist: 36, duration: 4.5, ease: "sine.out" }, 3.2);
  cap(0, 3.6);

  // 3. Earth forms — matter gathers into a molten sphere
  tl.to(S, { gather: 1, duration: 4.6, ease: "power2.inOut" }, 7.6);
  tl.to(S, { spin: 0.35, duration: 2 }, 9);
  tl.to(S, { earthOpacity: 1, earthScale: 1, duration: 3, ease: "power2.out" }, 10);
  tl.to(S, { burstOpacity: 0, duration: 1.6 }, 11.4);
  tl.to(S, { camDist: 18, camY: 2, duration: 5, ease: "power2.inOut" }, 8.6);
  cap(1, 9.2);

  // 4. Earth through time — rotation speeds up while the planet ages
  tl.to(S, { spin: 2.2, duration: 2, ease: "sine.in" }, 12.8);
  tl.to(S, { molten: 0, duration: 2.6, ease: "sine.inOut" }, 12.8);
  tl.to(S, { ocean: 1, duration: 2, ease: "sine.inOut" }, 13.9);
  tl.to(S, { life: 1, duration: 2.2, ease: "sine.inOut" }, 15.9);
  tl.to(S, { ice: 1, duration: 1.1, yoyo: true, repeat: 1, ease: "sine.inOut" }, 18.2);
  tl.to(S, { camDist: 15, duration: 8, ease: "sine.inOut" }, 13);
  cap(2, 13.9);
  cap(3, 15.9);
  cap(4, 18.2);
  cap(5, 20.5);

  // 5. Reveal the universe — pull back, Earth suspended in space
  tl.to(S, { spin: 0.12, duration: 2.5, ease: "sine.out" }, 21.6);
  tl.to(S, { camDist: 62, camY: 9, duration: 5, ease: "power2.inOut" }, 21.8);
  cap(6, 23);

  // 6. Travel toward Paris
  tl.set(S, { spin: 0 }, 26.8);
  tl.to(S, { rot: () => cosmos.rotationFacingLouvre(S.rot), duration: 7.5, ease: "power2.inOut" }, 26.8);
  tl.to(S, { travel: 1, duration: 7.5, ease: "power2.inOut" }, 26.8);
  tl.to(S, { marker: 1, duration: 1.5 }, 29.5);
  cap(7, 29.6);
  tl.to(S, { alt: 0.04, marker: 0, duration: 2.6, ease: "power2.in" }, 34.2);
  tl.to(haze, { opacity: 1, duration: 1.7, ease: "power1.in" }, 35);

  // 7. Museum approach — out of the haze, down toward the entrance
  tl.set(S, { scene: 1 }, 36.8);
  tl.to(haze, { opacity: 0, duration: 2.8, ease: "power1.out" }, 36.9);
  tl.to(S, { fogNear: 60, fogFar: 520, duration: 4.5, ease: "power1.out" }, 36.8);
  tl.to(S, { museumT: 1, duration: 7.6, ease: "power1.inOut" }, 36.8);
  cap(8, 37.6);

  // 8–9. Museum entrance, doors open, light pours out
  cap(-1, 43.8);
  tl.to(S, { doors: 1, duration: 3.4, ease: "power2.inOut" }, 44.2);
  tl.to(S, { doorLight: 1, duration: 3.2, ease: "power1.in" }, 44.4);
  tl.to(S, { push: 1, duration: 4.2, ease: "power2.in" }, 45.4);

  // 10. White transition — the last frame is pure white
  tl.to(white, { opacity: 1, duration: 2.1, ease: "power1.in" }, 47.4);
  tl.set(white, { opacity: 1 }, 49.6);

  // Single render loop
  let elapsed = 0;
  const tick = (_time: number, deltaMs: number) => {
    const dt = Math.min(deltaMs / 1000, 0.05);
    elapsed += dt;
    S.rot += S.spin * dt;
    if (S.scene === 0) {
      cosmos.update(S, elapsed);
      renderer.toneMappingExposure = 1;
      renderer.render(cosmos.scene, cosmos.camera);
    } else {
      museum.update(S);
      renderer.toneMappingExposure = 0.9;
      museum.render();
    }
  };
  gsap.ticker.add(tick);
  cleanupFns.push(() => gsap.ticker.remove(tick));

  return {
    play: () => {
      tl.play(0);
    },
    stop: () => tl.pause(),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      tl.kill();
      cleanupFns.forEach((fn) => fn());
      disposeScene(cosmos.scene);
      disposeScene(museum.scene);
      museum.dispose();
      [...cosmos.textures, ...museum.textures].forEach((t) => t.dispose());
      earthTex?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
