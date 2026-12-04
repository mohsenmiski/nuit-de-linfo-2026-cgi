"use client";

import { Suspense, lazy } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import MuseumWorld from "./three/MuseumWorld";
import ExhibitionWorld from "./three/ExhibitionWorld";
import { live, useExperience } from "./store";

const OutroWorld = lazy(() => import("./three/OutroWorld"));

export default function WorldCanvas() {
  const stage = useExperience((s) => s.stage);
  const year = useExperience((s) => s.year);
  const casinoPhase = useExperience((s) => s.casino.phase);
  const low = live.lowPower;

  return (
    <div aria-hidden className="world-canvas pointer-events-none fixed inset-0 z-0">
      <Canvas
        dpr={[1, low ? 1.25 : 1.75]}
        gl={{ antialias: !low, powerPreference: "high-performance" }}
        camera={{ fov: 55, near: 0.1, far: 420, position: [0, 2.2, 9.5] }}
        onCreated={({ gl, scene, camera }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          const pmrem = new THREE.PMREMGenerator(gl);
          scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
          pmrem.dispose();
          live.camera = camera as THREE.PerspectiveCamera;
        }}
      >
        <Suspense fallback={null}>
          <group visible={stage === "museum"}>
            <MuseumWorld />
          </group>
        </Suspense>
        {(stage === "exhibition" || (stage === "outro" && casinoPhase === "exiting")) && year !== null && (
          <ExhibitionWorld key={year} year={year} />
        )}
        {stage === "outro" && (
          <Suspense fallback={null}>
            <OutroWorld />
          </Suspense>
        )}
      </Canvas>
    </div>
  );
}
