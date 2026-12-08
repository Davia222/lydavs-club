"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { BackSide, type Group, type Mesh, type MeshStandardMaterial, type PointLight } from "three";
import type { ClubDef, Obstacle } from "@/shared/clubs";

const KIND_COLOR: Record<Obstacle["kind"], string> = {
  booth: "#141018",
  bar: "#3a2a1e",
  speaker: "#101010",
  couch: "#5b2a4a",
  pillar: "#33283f",
  table: "#222222",
};

// Placeholder set dressing built from boxes. Swap these for real 3D props later.
export function ClubEnvironment({ club }: { club: ClubDef }) {
  const { w, d } = club.size;
  const p = club.palette;
  const tiles = useRef<Group>(null);
  const lightA = useRef<PointLight>(null);
  const lightB = useRef<PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    tiles.current?.children.forEach((child, i) => {
      const m = (child as Mesh).material as MeshStandardMaterial;
      m.emissiveIntensity = 0.35 + 0.45 * Math.max(0, Math.sin(t * 2.2 + i * 0.7));
    });
    lightA.current?.position.set(Math.cos(t * 0.6) * 7, 3.2, 2 + Math.sin(t * 0.6) * 4);
    lightB.current?.position.set(Math.cos(t * 0.6 + Math.PI) * 7, 3.2, 2 + Math.sin(t * 0.6 + Math.PI) * 4);
  });

  const dance: { x: number; z: number; c: string }[] = [];
  for (let ix = 0; ix < 6; ix++) for (let iz = 0; iz < 4; iz++)
    dance.push({ x: (ix - 2.5) * 2.2, z: 2 + (iz - 1.5) * 2.2, c: (ix + iz) % 2 ? p.neonA : p.neonB });

  return (
    <group>
      <fog attach="fog" args={[p.floor, 22, 50]} />
      <ambientLight intensity={1.3} />
      <hemisphereLight args={["#ffffff", p.wall, 0.9]} />
      <directionalLight position={[4, 9, 8]} intensity={1.6} />
      <pointLight ref={lightA} color={p.neonA} intensity={22} distance={16} />
      <pointLight ref={lightB} color={p.neonB} intensity={22} distance={16} />

      {/* floor */}
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={p.floor} roughness={0.7} />
      </mesh>
      <group ref={tiles}>
        {dance.map((t, i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} position={[t.x, 0.01, t.z]}>
            <planeGeometry args={[2.1, 2.1]} />
            <meshStandardMaterial color="#111" emissive={t.c} emissiveIntensity={0.5} />
          </mesh>
        ))}
      </group>

      {/* walls */}
      {[
        { pos: [0, 2, -d / 2], size: [w, 4, 0.3] },
        { pos: [0, 2, d / 2], size: [w, 4, 0.3] },
        { pos: [-w / 2, 2, 0], size: [0.3, 4, d] },
        { pos: [w / 2, 2, 0], size: [0.3, 4, d] },
      ].map((wall, i) => (
        <mesh key={i} position={wall.pos as [number, number, number]}>
          <boxGeometry args={wall.size as [number, number, number]} />
          <meshStandardMaterial color={p.wall} roughness={0.9} side={BackSide} />
        </mesh>
      ))}

      {/* neon strips */}
      <mesh position={[0, 3.3, -d / 2 + 0.2]}>
        <boxGeometry args={[w - 2, 0.12, 0.08]} />
        <meshStandardMaterial color="#000" emissive={p.neonA} emissiveIntensity={2} />
      </mesh>
      <mesh position={[-w / 2 + 0.2, 3.3, 0]}>
        <boxGeometry args={[0.08, 0.12, d - 2]} />
        <meshStandardMaterial color="#000" emissive={p.neonB} emissiveIntensity={2} />
      </mesh>
      <mesh position={[w / 2 - 0.2, 3.3, 0]}>
        <boxGeometry args={[0.08, 0.12, d - 2]} />
        <meshStandardMaterial color="#000" emissive={p.neonB} emissiveIntensity={2} />
      </mesh>

      {/* the same obstacle list the server collides against */}
      {club.obstacles.map((o, i) => (
        <group key={i} position={[o.x, o.h / 2, o.z]}>
          <mesh>
            <boxGeometry args={[o.w, o.h, o.d]} />
            <meshStandardMaterial color={KIND_COLOR[o.kind]} roughness={0.6} />
          </mesh>
          {(o.kind === "booth" || o.kind === "bar") && (
            <mesh position={[0, o.h / 2 + 0.02, 0]}>
              <boxGeometry args={[o.w * 0.96, 0.04, o.d * 0.9]} />
              <meshStandardMaterial color="#000" emissive={o.kind === "booth" ? p.neonA : p.neonB} emissiveIntensity={1.6} />
            </mesh>
          )}
        </group>
      ))}

      <Signature club={club} />
    </group>
  );
}

/** What makes each club feel like its country. Placeholder shapes until real assets arrive. */
function Signature({ club }: { club: ClubDef }) {
  const z = -club.size.d / 2 + 0.25;
  const p = club.palette;
  return (
    <group>
      <Text
        position={[0, 3.0, z + 0.06]}
        font="/fonts/unbounded-700.woff"
        fontSize={1.5}
        letterSpacing={0.12}
        color={p.neonA}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.05}
        outlineColor={p.neonA}
        outlineOpacity={0.35}
        outlineBlur="35%"
        material-toneMapped={false}
      >
        {club.sign}
      </Text>

      {club.id === "lagos" &&
        [-1, 0, 1].map((i) =>
          [-1, 1].map((side) => (
            <mesh key={`${i}-${side}`} position={[side * (10.5 + i * 0.7), 2, z]}>
              <boxGeometry args={[0.6, 3, 0.05]} />
              <meshStandardMaterial color={i === 0 ? "#f4f4f4" : "#0f8a4f"} emissive={i === 0 ? "#222" : "#063d22"} />
            </mesh>
          ))
        )}

      {club.id === "seoul" &&
        [-9, 9].map((x, i) => (
          <mesh key={x} position={[x, 2.4, z + 0.2]}>
            <torusGeometry args={[1.1, 0.07, 12, 48]} />
            <meshStandardMaterial color="#000" emissive={i ? p.neonB : p.neonA} emissiveIntensity={2.5} />
          </mesh>
        ))}

      {club.id === "nyc" &&
        Array.from({ length: 14 }).map((_, i) => (
          <mesh key={i} position={[-9.1 + i * 1.4, 1.2 + (i % 2) * 0.5, z + 0.02]}>
            <boxGeometry args={[1.3, 0.45, 0.06]} />
            <meshStandardMaterial color={i % 3 ? "#5a2a20" : "#7a3a2a"} />
          </mesh>
        ))}
    </group>
  );
}
