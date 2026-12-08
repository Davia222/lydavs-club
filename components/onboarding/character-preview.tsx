"use client";

import { Suspense, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Avatar } from "@/components/avatar/avatar";
import type { CharacterId } from "@/lib/characters";

export function CharacterPreview({ id }: { id: CharacterId }) {
  const anim = useRef("idle");
  return (
    <Canvas camera={{ position: [0, 1.1, 3.6], fov: 32 }} dpr={[1, 2]}>
      <ambientLight intensity={1.3} />
      <directionalLight position={[2, 4, 3]} intensity={2.2} />
      <pointLight position={[-2, 1.5, -1]} intensity={4} color="#ff4d7e" />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]}>
        <circleGeometry args={[1.1, 48]} />
        <meshStandardMaterial color="#2a1740" />
      </mesh>
      <Suspense fallback={null}>
        <Avatar key={id} character={id} animRef={anim} clips={[]} />
      </Suspense>
      <OrbitControls
        enablePan={false}
        minDistance={2.2}
        maxDistance={5}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={Math.PI / 2}
        target={[0, 0.9, 0]}
      />
    </Canvas>
  );
}
