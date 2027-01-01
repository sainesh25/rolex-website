"use client";

import { Component, type ReactNode } from "react";
import { dispatchInit } from "@/lib/store";

interface SceneBoundaryState {
  failed: boolean;
}

/**
 * Catches renderer-level failures (WebGL context creation, shader errors thrown
 * during render) and escalates them to the init state machine, which switches
 * the page to the static fallback. Remount with `key={attempt}` to retry.
 */
export class SceneBoundary extends Component<{ children: ReactNode }, SceneBoundaryState> {
  state: SceneBoundaryState = { failed: false };

  static getDerivedStateFromError(): SceneBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    dispatchInit({ type: "ERROR", detail: error?.message ?? "Renderer initialization failed" });
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
