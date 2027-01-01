"use client";

import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { WATCH_MODEL_URL, buildWatchObject } from "@/lib/watch/modelBuilder";
import { bindMaterials } from "@/lib/watch/materials";
import { setState, type QualityTier } from "@/lib/store";
import { useWatchMaterials } from "./WatchMaterials";
import { RolexModel } from "./RolexModel";

/** GLB asset (meshopt-compressed) shipped in /public/models. */
function GlbWatch({ tier }: { tier: QualityTier }) {
  const gltf = useGLTF(WATCH_MODEL_URL, false, true);
  const materials = useWatchMaterials(tier);

  const root = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.name = "RolexSubmariner";
    bindMaterials(clone, materials);
    return clone;
  }, [gltf, materials]);

  useEffect(() => {
    setState({ loaded: true, modelSource: "glb", loadProgress: 1 });
  }, []);

  return <RolexModel watchRoot={root} materials={materials} />;
}

/** Identical geometry built on the device — used only if the GLB cannot load. */
function ProceduralWatch({ tier }: { tier: QualityTier }) {
  const materials = useWatchMaterials(tier);
  const root = useMemo(() => {
    const object = buildWatchObject(materials.materials);
    bindMaterials(object, materials);
    return object;
  }, [materials]);

  useEffect(() => {
    setState({ loaded: true, modelSource: "procedural", loadProgress: 1 });
  }, []);

  return <RolexModel watchRoot={root} materials={materials} />;
}

class ModelErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function ModelLoader({ tier }: { tier: QualityTier }) {
  return (
    <ModelErrorBoundary fallback={<ProceduralWatch tier={tier} />}>
      <Suspense fallback={null}>
        <GlbWatch tier={tier} />
      </Suspense>
    </ModelErrorBoundary>
  );
}

useGLTF.preload(WATCH_MODEL_URL, false, true);
