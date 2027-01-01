import * as THREE from "three";

/** Shared vertex shader for full-screen-ish additive planes. */
const QUAD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * Procedural caustics (iterative wave interference, after the classic
 * "tileable water caustic" formulation). Rendered additively on a light card
 * that hovers above the watch during the underwater chapter.
 */
const CAUSTICS_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uScale;
  varying vec2 vUv;

  float caustic(vec2 uv, float time) {
    vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
    vec2 i = p;
    float c = 1.0;
    const float inten = 0.0052;
    for (int n = 0; n < 4; n++) {
      float t = time * (1.0 - (3.5 / float(n + 1)));
      i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
    }
    c /= 4.0;
    c = 1.17 - pow(c, 1.4);
    return pow(abs(c), 7.0);
  }

  void main() {
    vec2 uv = (vUv - 0.5) * uScale;
    float c = caustic(uv + vec2(0.13, 0.71), uTime * 0.42);
    float c2 = caustic(uv * 1.63 + vec2(0.47, 0.19), uTime * 0.31 + 11.0);
    float v = clamp(c * 0.75 + c2 * 0.55, 0.0, 2.0);

    // Soft circular falloff so the card never shows a hard edge.
    float d = length(vUv - vec2(0.5));
    float mask = smoothstep(0.52, 0.05, d);

    vec3 col = mix(uColorA, uColorB, clamp(v * 0.7, 0.0, 1.0));
    gl_FragColor = vec4(col * v * mask * uIntensity, v * mask * uIntensity);
  }
`;

export function createCausticsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: QUAD_VERTEX,
    fragmentShader: CAUSTICS_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uScale: { value: 2.1 },
      uColorA: { value: new THREE.Color(0x2fb7e8) },
      uColorB: { value: new THREE.Color(0xbff4ff) },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/** Volumetric light shafts: radial god-rays in a large plane behind the watch. */
const GODRAY_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash(float n) { return fract(sin(n) * 43758.5453); }

  void main() {
    vec2 origin = vec2(0.5, 0.02);
    vec2 d = vUv - origin;
    float r = length(d);
    float a = atan(d.x, -d.y);

    float shafts = 0.0;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      shafts += sin(a * (7.0 + fi * 5.0) + uTime * (0.12 + fi * 0.05) + fi * 2.1) * 0.5 + 0.5;
      shafts += 0.45 * sin(a * (17.0 + fi * 3.0) - uTime * 0.18 + fi);
    }
    shafts = pow(clamp(shafts / 6.0, 0.0, 1.0), 2.4);

    float falloff = smoothstep(1.15, 0.06, r);
    float haze = 0.05 * exp(-r * 2.0);
    float v = (shafts * falloff + haze) * uIntensity;

    gl_FragColor = vec4(uColor * v, v);
  }
`;

export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: QUAD_VERTEX,
    fragmentShader: GODRAY_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColor: { value: new THREE.Color(0x7fd8ff) },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
}

/** Drifting marine snow / floating particles. */
const PARTICLE_VERTEX = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSpread;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float t = uTime * (0.12 + aSeed * 0.2);
    p.y = mod(p.y - t * 0.9 + uSpread * 0.5, uSpread) - uSpread * 0.5;
    p.x += sin(t * 1.7 + aSeed * 22.0) * 0.5;
    p.z += cos(t * 1.3 + aSeed * 13.0) * 0.4;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    vAlpha = smoothstep(40.0, 8.0, dist) * (0.35 + aSeed * 0.65);
    gl_PointSize = aSize * uPixelRatio * (34.0 / max(dist, 0.6));
    gl_Position = projectionMatrix * mv;
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.0, d);
    vec3 col = mix(uColor, vec3(1.0), glow * 0.35);
    gl_FragColor = vec4(col, glow * glow * vAlpha * uOpacity);
  }
`;

export function createParticleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PARTICLE_VERTEX,
    fragmentShader: PARTICLE_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uSpread: { value: 26 },
      uColor: { value: new THREE.Color(0x9fe4ff) },
      uOpacity: { value: 0 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

export function buildParticles(count: number): THREE.BufferGeometry {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);
  let seed = 90210;
  const rnd = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rnd() - 0.5) * 26;
    positions[i * 3 + 1] = (rnd() - 0.5) * 26;
    positions[i * 3 + 2] = (rnd() - 0.5) * 20 - 2;
    seeds[i] = rnd();
    sizes[i] = 0.5 + rnd() * 1.6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
  return geo;
}

/** Lacquered display pedestal top: radial gradient + engraved rings + gloss. */
const PEDESTAL_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uReveal;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float ringA = smoothstep(0.012, 0.0, abs(r - 0.62));
    float ringB = smoothstep(0.008, 0.0, abs(r - 0.83));
    float ringC = smoothstep(0.006, 0.0, abs(r - 0.93));
    float rings = ringA + ringB * 0.6 + ringC * 0.45;

    float sheen = pow(clamp(1.0 - r, 0.0, 1.0), 2.2);
    float sweep = 0.5 + 0.5 * sin((p.x * 0.6 + p.y * 0.3) * 3.0 - uTime * 0.35);
    float fade = smoothstep(1.0, 0.82, r);

    vec3 col = uColor * (0.16 + sheen * 0.5) + uAccent * rings * 0.9;
    col += uAccent * sheen * sweep * 0.08;
    float alpha = fade * (0.55 + rings * 0.45) * uReveal;
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createPedestalMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: QUAD_VERTEX,
    fragmentShader: PEDESTAL_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uColor: { value: new THREE.Color(0x1b1d22) },
      uAccent: { value: new THREE.Color(0xc9a86a) },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}
