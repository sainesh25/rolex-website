"use client";

import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import type * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { WATCH_MODEL_URL, buildWatchObject } from "@/lib/watch/modelBuilder";
import { bindMaterials } from "@/lib/watch/materials";
import { dispatchInit, setState, useExperienceState, type QualityTier } from "@/lib/store";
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
    dispatchInit({ type: "ASSETS_LOADED", source: "glb" });
  }, []);

  return <RolexModel watchRoot={root} materials={materials} />;
}

/** Identical geometry built on the device — used if the GLB cannot load. */
function ProceduralWatch({ tier }: { tier: QualityTier }) {
  const materials = useWatchMaterials(tier);
  const root = useMemo(() => {
    const object = buildWatchObject(materials.materials);
    bindMaterials(object, materials);
    return object;
  }, [materials]);

  useEffect(() => {
    setState({ loaded: true, modelSource: "procedural", loadProgress: 1 });
    dispatchInit({ type: "ASSETS_LOADED", source: "procedural" });
  }, []);

  // Procedural geometries are owned here, so dispose them with the component.
  useEffect(() => {
    return () => {
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      });
    };
  }, [root]);

  return <RolexModel watchRoot={root} materials={materials} />;
}

interface ModelBoundaryProps {
  fallback: ReactNode;
  onError?: (message: string) => void;
  children: ReactNode;
}

class ModelErrorBoundary extends Component<ModelBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError?.(error?.message ?? String(error));
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Last-resort boundary: a failure here escalates to the static fallback. */
class FatalBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    dispatchInit({ type: "ERROR", detail: error?.message ?? "Model initialization failed" });
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function ModelLoader({ tier }: { tier: QualityTier }) {
  const attempt = useExperienceState((s) => s.init.attempt);

  // On retry, drop a failed/cached GLTF promise before the new attempt renders.
  useMemo(() => {
    if (attempt > 0) useGLTF.clear(WATCH_MODEL_URL);
  }, [attempt]);

  return (
    <FatalBoundary>
      <ModelErrorBoundary
        key={attempt}
        fallback={<ProceduralWatch tier={tier} />}
        onError={(message) => dispatchInit({ type: "MODEL_FALLBACK", detail: message })}
      >
        <Suspense fallback={null}>
          <GlbWatch tier={tier} />
        </Suspense>
      </ModelErrorBoundary>
    </FatalBoundary>
  );
}

useGLTF.preload(WATCH_MODEL_URL, false, true);
