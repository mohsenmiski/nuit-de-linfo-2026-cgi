import * as THREE from "three";
import type { IntroState } from "./state";
import { makeGlowTexture } from "./textures";

export const EARTH_R = 5;
export const LOUVRE = { lat: 48.8606, lon: 2.3376 };

/** Matches THREE.SphereGeometry's UV layout (u = 0 at longitude -180°). */
export function latLonToVector(lat: number, lon: number, r = 1) {
  const phi = ((lon + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) / 180) * Math.PI;
  return new THREE.Vector3(
    -Math.cos(phi) * Math.sin(theta),
    Math.cos(theta),
    Math.sin(phi) * Math.sin(theta),
  ).multiplyScalar(r);
}

const NOISE = /* glsl */ `
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
`;

function makeStars(count: number, pixelRatio: number) {
  const pos = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const early = new Float32Array(count);
  const tint = new Float32Array(count);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.randomDirection().multiplyScalar(320 + Math.random() * 520);
    pos.set([v.x, v.y, v.z], i * 3);
    size[i] = 0.6 + Math.pow(Math.random(), 4) * 2.6;
    early[i] = Math.random() < 0.035 ? 1 : 0;
    tint[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aEarly", new THREE.BufferAttribute(early, 1));
  geo.setAttribute("aTint", new THREE.BufferAttribute(tint, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uReveal: { value: 0 }, uTime: { value: 0 }, uPR: { value: pixelRatio } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aEarly; attribute float aTint;
      uniform float uReveal; uniform float uTime; uniform float uPR;
      varying float vAlpha; varying vec3 vColor;
      void main(){
        vAlpha = mix(aEarly * 0.7, 1.0, uReveal) * (0.7 + 0.3 * sin(uTime * 1.3 + aTint * 40.0));
        vColor = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.88, 0.74), aTint);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPR * 1.7;
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha; varying vec3 vColor;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d) * vAlpha;
        gl_FragColor = vec4(vColor * a, a);
      }`,
  });
  return new THREE.Points(geo, mat);
}

function makeBang(count: number, pixelRatio: number) {
  const dir = new Float32Array(count * 3);
  const target = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  const seed = new Float32Array(count);
  const size = new Float32Array(count);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.randomDirection();
    dir.set([v.x, v.y, v.z], i * 3);
    v.randomDirection();
    target.set([v.x, v.y, v.z], i * 3);
    speed[i] = 0.25 + Math.pow(Math.random(), 0.6) * 0.75;
    seed[i] = Math.random();
    size[i] = 0.5 + Math.random() * 1.6;
  }
  const geo = new THREE.BufferGeometry();
  // position is required by three.js but unused (the shader computes it)
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  geo.setAttribute("aTarget", new THREE.BufferAttribute(target, 3));
  geo.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uExpand: { value: 0 },
      uGather: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uPR: { value: pixelRatio },
      uR: { value: EARTH_R },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aDir; attribute vec3 aTarget; attribute float aSpeed; attribute float aSeed; attribute float aSize;
      uniform float uExpand; uniform float uGather; uniform float uTime; uniform float uPR; uniform float uR;
      varying vec3 vColor; varying float vFade;
      void main(){
        float g = clamp(uGather * 1.6 - aSeed * 0.6, 0.0, 1.0);
        g = g * g * (3.0 - 2.0 * g);
        vec3 burst = aDir * aSpeed * uExpand * 44.0;
        float ang = uExpand * 1.6 * (aSeed - 0.5) + uGather * 2.5 * aSeed;
        burst.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * burst.xz;
        vec3 target = aTarget * uR * (1.0 + 0.05 * sin(aSeed * 50.0 + uTime * 2.0));
        vec3 p = mix(burst, target, g);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPR * 95.0 / max(-mv.z, 0.1), 0.0, 48.0);
        vec3 hot = vec3(1.0, 0.95, 0.86);
        vec3 tone = aSeed > 0.62 ? vec3(0.45, 0.66, 1.0) : vec3(1.0, 0.55, 0.22);
        vColor = mix(hot, tone, smoothstep(0.04, 0.5, uExpand));
        vColor = mix(vColor, vec3(1.0, 0.42, 0.1), g);
        vFade = 1.0 - 0.5 * g;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor; varying float vFade;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * uOpacity * vFade;
        gl_FragColor = vec4(vColor * a, a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

function makeEarthMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uMap: { value: map },
      uMolten: { value: 1 },
      uOcean: { value: 0 },
      uLife: { value: 0 },
      uIce: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uSun: { value: new THREE.Vector3(-0.55, 0.3, 0.78).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPosL;
      void main(){
        vUv = uv;
        vPosL = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uMolten; uniform float uOcean; uniform float uLife; uniform float uIce;
      uniform float uOpacity; uniform float uTime; uniform vec3 uSun;
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPosL;
      ${NOISE}
      void main(){
        vec3 tex = texture2D(uMap, vUv).rgb;
        float lum = dot(tex, vec3(0.299, 0.587, 0.114));
        float ocean = smoothstep(0.0, 0.06, tex.b - max(tex.r, tex.g) * 0.95);
        vec3 rock = mix(vec3(0.16, 0.12, 0.09), vec3(0.34, 0.27, 0.2), clamp(lum * 2.5, 0.0, 1.0));
        vec3 land = mix(rock, tex, uLife);
        vec3 sea = mix(rock * 0.55, tex, uOcean);
        vec3 col = mix(land, sea, ocean);

        float lat = abs(vUv.y - 0.5) * 2.0;
        float n = fbm(vPosL * 1.4);
        float iceEdge = 1.0 - uIce * 0.6;
        float ice = smoothstep(iceEdge, iceEdge + 0.06, lat + (n - 0.5) * 0.12) * step(0.001, uIce);
        col = mix(col, vec3(0.86, 0.9, 0.96), ice);

        float m = fbm(vPosL * 0.9 + vec3(0.0, uTime * 0.08, 0.0));
        vec3 lava = mix(vec3(0.12, 0.02, 0.01), vec3(0.9, 0.22, 0.03), smoothstep(0.42, 0.7, m));
        vec3 lavaGlow = vec3(1.0, 0.55, 0.15) * smoothstep(0.62, 0.8, m);

        float diff = max(dot(normalize(vNormalW), uSun), 0.0);
        vec3 lit = col * (0.035 + diff * 1.15);
        vec3 moltenLit = lava * (0.35 + diff * 0.9) + lavaGlow * 1.4;
        vec3 outCol = mix(lit, moltenLit, uMolten);
        gl_FragColor = vec4(outCol, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function makeAtmosphere() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: { uColor: { value: new THREE.Color() }, uIntensity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal; varying vec3 vView;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uIntensity;
      varying vec3 vNormal; varying vec3 vView;
      void main(){
        float f = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.6);
        gl_FragColor = vec4(uColor * f * uIntensity, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.04, 64, 48), mat);
}

export function buildCosmos(earthTex: THREE.Texture, lowPower: boolean, pixelRatio: number) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 4000);

  const stars = makeStars(lowPower ? 1400 : 3200, pixelRatio);
  scene.add(stars);

  const bang = makeBang(lowPower ? 3200 : 9000, pixelRatio);
  scene.add(bang);

  const glowTex = makeGlowTexture();
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xfff0d2,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  scene.add(glow);

  const tilt = new THREE.Group();
  tilt.rotation.z = THREE.MathUtils.degToRad(23.4);
  scene.add(tilt);
  const earthGroup = new THREE.Group();
  tilt.add(earthGroup);
  const earthMat = makeEarthMaterial(earthTex);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, lowPower ? 64 : 112, lowPower ? 48 : 80), earthMat);
  earthGroup.add(earth);
  const atmosphere = makeAtmosphere();
  tilt.add(atmosphere);

  const louvreLocal = latLonToVector(LOUVRE.lat, LOUVRE.lon);
  const marker = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xe0b46e,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    }),
  );
  marker.position.copy(louvreLocal).multiplyScalar(EARTH_R * 1.01);
  earthGroup.add(marker);

  const atmoMolten = new THREE.Color(1.0, 0.42, 0.12);
  const atmoBlue = new THREE.Color(0.35, 0.62, 1.0);
  const louvreDir = new THREE.Vector3();
  const base = new THREE.Vector3();
  const end = new THREE.Vector3();
  const look = new THREE.Vector3();

  /** Rotation angle (≥ current + ¾ turn) that brings Paris to face the camera (+z). */
  function rotationFacingLouvre(current: number) {
    const theta = Math.atan2(louvreLocal.x, louvreLocal.z);
    const k = Math.ceil((current + Math.PI * 0.75 + theta) / (Math.PI * 2));
    return -theta + k * Math.PI * 2;
  }

  function update(S: IntroState, t: number) {
    const su = (stars.material as THREE.ShaderMaterial).uniforms;
    su.uReveal.value = S.starReveal;
    su.uTime.value = t;

    const bu = (bang.material as THREE.ShaderMaterial).uniforms;
    bang.visible = S.burstOpacity > 0.001;
    bu.uExpand.value = S.expand;
    bu.uGather.value = S.gather;
    bu.uOpacity.value = S.burstOpacity;
    bu.uTime.value = t;

    glow.visible = S.glow > 0.001;
    glow.material.opacity = S.glow;
    glow.scale.setScalar(S.glowScale);

    tilt.visible = S.earthOpacity > 0.001;
    earth.scale.setScalar(S.earthScale);
    earthGroup.rotation.y = S.rot;
    const eu = earthMat.uniforms;
    eu.uOpacity.value = S.earthOpacity;
    eu.uMolten.value = S.molten;
    eu.uOcean.value = S.ocean;
    eu.uLife.value = S.life;
    eu.uIce.value = S.ice;
    eu.uTime.value = t;

    const au = (atmosphere.material as THREE.ShaderMaterial).uniforms;
    (au.uColor.value as THREE.Color).copy(atmoMolten).lerp(atmoBlue, 1 - S.molten);
    au.uIntensity.value = S.earthOpacity * (1.1 + S.ocean * 0.5) * S.earthScale;

    marker.material.opacity = S.marker * (0.75 + 0.25 * Math.sin(t * 4));
    marker.scale.setScalar(0.45 + 0.1 * Math.sin(t * 4));

    earthGroup.updateMatrixWorld(true);
    louvreDir.copy(louvreLocal).transformDirection(earthGroup.matrixWorld);
    base.set(0, S.camY, S.camDist);
    if (S.travel > 0) {
      end.copy(louvreDir).multiplyScalar(EARTH_R * (1 + S.alt));
      camera.position.lerpVectors(base, end, S.travel);
      look.copy(louvreDir).multiplyScalar(EARTH_R * S.travel);
    } else {
      camera.position.copy(base);
      look.set(0, 0, 0);
    }
    camera.lookAt(look);
  }

  return { scene, camera, update, rotationFacingLouvre, textures: [glowTex] };
}
