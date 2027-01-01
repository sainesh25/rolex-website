/** WebGL capability detection (browser only). */

export interface WebGLSupport {
  supported: boolean;
  webgl2: boolean;
  webgl1: boolean;
  renderer: string;
  reason: string | null;
}

export function detectWebGLSupport(): WebGLSupport {
  if (typeof document === "undefined") {
    return { supported: false, webgl2: false, webgl1: false, renderer: "server", reason: "No DOM" };
  }
  if (typeof WebGLRenderingContext === "undefined") {
    return {
      supported: false,
      webgl2: false,
      webgl1: false,
      renderer: "none",
      reason: "WebGLRenderingContext is not available",
    };
  }

  const canvas = document.createElement("canvas");
  let webgl2 = false;
  let webgl1 = false;
  let renderer = "unknown";
  let reason: string | null = null;

  try {
    const gl2 = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    webgl2 = !!gl2;
    if (gl2) {
      const dbg = gl2.getExtension("WEBGL_debug_renderer_info");
      renderer = String(
        (dbg ? gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl2.getParameter(gl2.RENDERER)) ??
          "unknown",
      );
      gl2.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  }

  if (!webgl2) {
    try {
      const c1 = document.createElement("canvas");
      const gl1 = c1.getContext("webgl") ?? c1.getContext("experimental-webgl");
      webgl1 = !!gl1;
      if (gl1 && typeof WebGLRenderingContext !== "undefined") {
        (gl1 as WebGLRenderingContext)
          .getExtension("WEBGL_lose_context")
          ?.loseContext();
      }
    } catch (error) {
      reason = reason ?? (error instanceof Error ? error.message : String(error));
    }
  }

  const supported = webgl2 || webgl1;
  if (!supported && !reason) {
    reason = "The browser refused to create a WebGL context";
  }

  return { supported, webgl2, webgl1, renderer, reason };
}
