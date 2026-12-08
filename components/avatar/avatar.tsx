"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { SkeletonUtils } from "three-stdlib";
import { LoopOnce, LoopRepeat, type Group, type Object3D, type SkinnedMesh } from "three";
import { CHARACTERS, CHARACTER_SCALE, type CharacterId } from "@/lib/characters";

type Props = {
  character: CharacterId;
  /** Name of the clip to play. Change `animRef.current` and the avatar cross-fades. */
  animRef: MutableRefObject<string>;
  /** Which clips to load besides idle. Default: all of them. Pass [] for idle only. */
  clips?: string[];
  /** Called once, the moment the avatar first becomes visible in its starting pose. */
  onReady?: () => void;
};

/** Clips that play once and hold, instead of looping. */
const ONE_SHOT = new Set(["stand_up"]);

export function Avatar({ character, animRef, clips, onReady }: Props) {
  const def = CHARACTERS[character];
  const names = clips ?? Object.keys(def.clips);
  const gltfs = useGLTF([def.model, ...names.map((n) => def.clips[n])]);
  const base = gltfs[0];

  // Each player needs their own skeleton, so clone the loaded scene.
  const scene = useMemo(() => SkeletonUtils.clone(base.scene), [base.scene]);
  const group = useRef<Group>(null);
  const animations = useMemo(() => gltfs.flatMap((g) => g.animations), [gltfs]);
  const { actions, mixer } = useAnimations(animations, group);
  const current = useRef("");
  const shown = useRef(false);

  useEffect(() => {
    scene.traverse((o: Object3D) => {
      if ((o as SkinnedMesh).isSkinnedMesh) o.frustumCulled = false;
    });
  }, [scene]);

  useFrame(() => {
    const want = actions[animRef.current] ? animRef.current : "idle";
    if (want !== current.current && actions[want]) {
      const next = actions[want]!;
      const prev = current.current ? actions[current.current] : null;
      next.reset();
      if (ONE_SHOT.has(want)) {
        next.setLoop(LoopOnce, 1);
        next.clampWhenFinished = true;
      } else {
        next.setLoop(LoopRepeat, Infinity);
        next.clampWhenFinished = false;
      }
      if (prev) next.fadeIn(0.2).play();
      else next.play(); // first pose: no fade, so there is never a T-pose frame
      prev?.fadeOut(0.2);
      current.current = want;
      if (!shown.current) mixer.update(0); // pose the skeleton before the first draw
    }
    // Stay hidden until the first real pose is applied, then show.
    if (!shown.current && current.current && group.current) {
      group.current.visible = true;
      shown.current = true;
      onReady?.();
    }
  });

  return (
    <group ref={group} scale={CHARACTER_SCALE} visible={false}>
      <primitive object={scene} />
    </group>
  );
}
