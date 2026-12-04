// Every animated value of the intro: the GSAP timeline tweens it, the render loop reads it.
export type IntroState = {
  starReveal: number;
  glow: number;
  glowScale: number;
  expand: number;
  gather: number;
  burstOpacity: number;
  earthOpacity: number;
  earthScale: number;
  molten: number;
  ocean: number;
  life: number;
  ice: number;
  spin: number;
  rot: number;
  camDist: number;
  camY: number;
  travel: number;
  alt: number;
  marker: number;
  scene: number;
  fogNear: number;
  fogFar: number;
  museumT: number;
  doors: number;
  doorLight: number;
  push: number;
};

export function createInitialState(): IntroState {
  return {
    starReveal: 0,
    glow: 0,
    glowScale: 0.05,
    expand: 0,
    gather: 0,
    burstOpacity: 0,
    earthOpacity: 0,
    earthScale: 0.85,
    molten: 1,
    ocean: 0,
    life: 0,
    ice: 0,
    spin: 0,
    rot: 0,
    camDist: 34,
    camY: 0,
    travel: 0,
    alt: 0.45,
    marker: 0,
    scene: 0,
    fogNear: 0,
    fogFar: 45,
    museumT: 0,
    doors: 0,
    doorLight: 0,
    push: 0,
  };
}
