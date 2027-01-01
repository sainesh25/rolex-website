import type { EnvironmentId } from "./store";

export interface LightSpec {
  color: string;
  intensity: number;
  position: [number, number, number];
}

export interface EnvPreset {
  id: EnvironmentId;
  label: string;
  tagline: string;
  background: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  ambient: { color: string; intensity: number };
  key: LightSpec;
  rim: LightSpec;
  fill: LightSpec;
  envIntensity: number;
  lume: number;
  underwater: number;
  pedestal: number;
  exposure: number;
  bloom: number;
  lightformers: [string, string, string, string];
  keyLightColorCss: string;
}

export const ENVIRONMENTS: Record<EnvironmentId, EnvPreset> = {
  studio: {
    id: "studio",
    label: "Luxury studio",
    tagline: "Softbox cyclorama, warm ivory key",
    background: "#0b0c0f",
    fogColor: "#0b0c0f",
    fogNear: 16,
    fogFar: 42,
    ambient: { color: "#cfd6e2", intensity: 0.35 },
    key: { color: "#fff4e2", intensity: 22, position: [6.5, 7.5, 9] },
    rim: { color: "#9fc4ff", intensity: 30, position: [-8, 4.5, -7] },
    fill: { color: "#dfe6f2", intensity: 8, position: [-3, -5, 8] },
    envIntensity: 1.15,
    lume: 0.1,
    underwater: 0,
    pedestal: 1,
    exposure: 1.05,
    bloom: 0.32,
    lightformers: ["#fff6ea", "#f3f7ff", "#e8eef8", "#7fa4ff"],
    keyLightColorCss: "#fff4e2",
  },
  midnight: {
    id: "midnight",
    label: "Midnight black",
    tagline: "Single blade of cold light",
    background: "#03040a",
    fogColor: "#03040a",
    fogNear: 10,
    fogFar: 34,
    ambient: { color: "#3b4c7a", intensity: 0.14 },
    key: { color: "#bcd4ff", intensity: 16, position: [4.5, 6.5, 10] },
    rim: { color: "#4f7dff", intensity: 42, position: [-7, 2, -8] },
    fill: { color: "#22304f", intensity: 3, position: [2, -5, 6] },
    envIntensity: 0.55,
    lume: 0.5,
    underwater: 0,
    pedestal: 0.35,
    exposure: 0.95,
    bloom: 0.55,
    lightformers: ["#9fc0ff", "#2b3f68", "#0d1220", "#5b7cff"],
    keyLightColorCss: "#bcd4ff",
  },
  emerald: {
    id: "emerald",
    label: "Emerald showroom",
    tagline: "Rolex green lacquer and brass",
    background: "#03110c",
    fogColor: "#041711",
    fogNear: 12,
    fogFar: 38,
    ambient: { color: "#2f8f6a", intensity: 0.22 },
    key: { color: "#f2ffe9", intensity: 19, position: [6, 7, 9] },
    rim: { color: "#2fd48a", intensity: 36, position: [-7.5, 3.5, -7] },
    fill: { color: "#0e6b45", intensity: 5, position: [-3, -4.5, 8] },
    envIntensity: 0.95,
    lume: 0.2,
    underwater: 0,
    pedestal: 0.8,
    exposure: 1.0,
    bloom: 0.42,
    lightformers: ["#e8fff2", "#1f7d57", "#0a3b28", "#33d68d"],
    keyLightColorCss: "#f2ffe9",
  },
  underwater: {
    id: "underwater",
    label: "Underwater ocean",
    tagline: "300 metres, caustics and marine snow",
    background: "#031a26",
    fogColor: "#04202e",
    fogNear: 6,
    fogFar: 26,
    ambient: { color: "#3ea6c8", intensity: 0.42 },
    key: { color: "#9fe8ff", intensity: 17, position: [3, 12, 6] },
    rim: { color: "#1f9bd6", intensity: 28, position: [-8, 2, -6] },
    fill: { color: "#0b5470", intensity: 6, position: [4, -6, 4] },
    envIntensity: 0.8,
    lume: 0.75,
    underwater: 1,
    pedestal: 0,
    exposure: 0.95,
    bloom: 0.7,
    lightformers: ["#a9ecff", "#1b7fa8", "#0a3a4d", "#2fd0ff"],
    keyLightColorCss: "#9fe8ff",
  },
  daylight: {
    id: "daylight",
    label: "Natural daylight",
    tagline: "Overcast sky, neutral bounce",
    background: "#c9d6e4",
    fogColor: "#c9d6e4",
    fogNear: 22,
    fogFar: 60,
    ambient: { color: "#ffffff", intensity: 0.9 },
    key: { color: "#ffffff", intensity: 20, position: [7, 10, 8] },
    rim: { color: "#cfe2ff", intensity: 12, position: [-7, 5, -6] },
    fill: { color: "#eef4ff", intensity: 10, position: [-4, -5, 7] },
    envIntensity: 1.25,
    lume: 0.0,
    underwater: 0,
    pedestal: 0.25,
    exposure: 1.0,
    bloom: 0.2,
    lightformers: ["#ffffff", "#dfeaf7", "#c8d6e8", "#eef4ff"],
    keyLightColorCss: "#ffffff",
  },
  lume: {
    id: "lume",
    label: "Night luminous",
    tagline: "Chromalight glow in absolute dark",
    background: "#020306",
    fogColor: "#020306",
    fogNear: 9,
    fogFar: 30,
    ambient: { color: "#0b2a30", intensity: 0.1 },
    key: { color: "#0d2a33", intensity: 1.2, position: [3, 4, 9] },
    rim: { color: "#0a3b4a", intensity: 6, position: [-6, 3, -7] },
    fill: { color: "#04121a", intensity: 1, position: [0, -4, 6] },
    envIntensity: 0.16,
    lume: 1,
    underwater: 0,
    pedestal: 0.15,
    exposure: 0.9,
    bloom: 1.15,
    lightformers: ["#0e2b33", "#05161d", "#020a0e", "#12414f"],
    keyLightColorCss: "#0d2a33",
  },
};

export const ENVIRONMENT_LIST: EnvPreset[] = Object.values(ENVIRONMENTS);

export const ENVIRONMENT_ORDER: EnvironmentId[] = [
  "studio",
  "midnight",
  "emerald",
  "underwater",
  "daylight",
  "lume",
];
