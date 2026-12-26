// GLSL used by the mission scene. All of it is generated here; there are no image files.
import * as THREE from "three";
import { seeded } from "./questions";

let table: THREE.Data3DTexture | null = null;

/**
 * Random numbers for `noise`. Working them out in the shader instead makes some
 * graphics drivers take minutes to prepare it. Each entry holds four neighbors
 * (this one, +x, +y, +x+y), so one lookup of noise needs only two reads.
 */
export function noiseTable(): THREE.Data3DTexture {
  if (table) return table;
  const size = 64;
  const random = seeded(2024);
  const values = Uint8Array.from({ length: size ** 3 }, () => Math.floor(random() * 256));
  const data = new Uint8Array(size ** 3 * 4);
  const at = (x: number, y: number, z: number) => values[(z * size + (y % size)) * size + (x % size)];
  for (let z = 0, i = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++, i += 4) data.set([at(x, y, z), at(x + 1, y, z), at(x, y + 1, z), at(x + 1, y + 1, z)], i);
  table = new THREE.Data3DTexture(data, size, size, size);
  table.needsUpdate = true;
  return table;
}

/** Value noise and layered noise, shared by the sky, planets, fire and shields. */
export const NOISE = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
float noise(vec3 x) {
  vec3 whole = floor(x);
  vec3 f = x - whole;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec3 i = ivec3(whole) & 63;
  vec4 a = texelFetch(uNoise, i, 0);
  vec4 b = texelFetch(uNoise, ivec3(i.xy, (i.z + 1) & 63), 0);
  vec4 c = mix(a, b, f.z);
  vec2 d = mix(c.xy, c.zw, f.y);
  return mix(d.x, d.y, f.x);
}
const mat3 TURN = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64);
float fbm(vec3 p, int octaves) {
  float sum = 0.0;
  float size = 0.5;
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    sum += size * noise(p);
    p = TURN * p * 2.03;
    size *= 0.5;
  }
  return sum;
}
float ridged(vec3 p, int octaves) {
  float sum = 0.0;
  float size = 0.5;
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
    sum += size * n * n;
    p = TURN * p * 2.07;
    size *= 0.5;
  }
  return sum;
}
`;

export const FULLSCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const SKY_VERTEX = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** Clouds of glowing gas with dark dust lanes. Drawn once per stop into a cube map. */
export const SKY_FRAGMENT = /* glsl */ `
${NOISE}
varying vec3 vDirection;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;
uniform float uSeed;
uniform vec3 uSun;
uniform vec3 uSunColor;
void main() {
  vec3 d = normalize(vDirection);
  vec3 p = d * 1.7 + uSeed;
  vec3 warp = vec3(fbm(p * 1.4, 5), fbm(p * 1.4 + 7.3, 5), fbm(p * 1.4 + 13.1, 5));
  float gas = fbm(p * 1.3 + warp * 2.2, 7);
  // Most of the gas gathers in one band across the sky.
  vec3 axis = normalize(vec3(sin(uSeed), 1.2, cos(uSeed * 1.7)));
  float band = exp(-pow(dot(d, axis) * 2.1 + (warp.x - 0.5) * 1.3, 2.0));
  float glow = smoothstep(0.42, 0.95, gas + band * 0.32);
  float dust = smoothstep(0.38, 0.72, fbm(p * 4.2 + warp * 3.0, 6));
  vec3 color = mix(uColorA, uColorB, smoothstep(0.3, 0.7, warp.y));
  color = mix(color, uColorC, smoothstep(0.52, 0.78, warp.z) * 0.8);
  color *= glow * glow * (0.35 + 1.5 * (1.0 - dust * 0.85));
  color += uColorB * band * 0.035 + vec3(0.0035, 0.0045, 0.009);
  float sun = max(dot(d, uSun), 0.0);
  color += uSunColor * (pow(sun, 900.0) * 14.0 + pow(sun, 60.0) * 0.22 + pow(sun, 8.0) * 0.03);
  gl_FragColor = vec4(color, 1.0);
}`;

/** The surface of a planet at a direction. Shared by the color and the bump passes. */
const SURFACE = /* glsl */ `
uniform float uKind;
uniform float uSeed;
float heightAt(vec3 d) {
  float result = 0.0;
  vec3 p = d * 1.9 + uSeed;
  vec3 warp = vec3(fbm(p * 1.3, 5), fbm(p * 1.3 + 4.7, 5), fbm(p * 1.3 + 9.2, 5));
  if (uKind > 3.5) {
    // Gas giant: bands that swirl into each other.
    float bend = (warp.x - 0.5) * 0.24 + (fbm(d * vec3(5.0, 16.0, 5.0) + uSeed, 5) - 0.5) * 0.12;
    result = 0.5 + 0.5 * sin((d.y + bend) * 26.0 + uSeed) * (0.5 + 0.5 * fbm(vec3(d.y * 9.0, 0.0, uSeed), 3));
  } else {
    float land = fbm(p + warp * 1.1, 8);
    float peaks = ridged(p * 2.6 + warp * 0.7, 7);
    result = uKind > 2.5 ? ridged(p * 1.6 + warp * 0.9, 8) : land * 0.72 + peaks * smoothstep(0.42, 0.66, land) * 0.42;
  }
  return result;
}
vec3 directionAt(vec2 uv) {
  float around = uv.x * 6.2831853;
  float down = (1.0 - uv.y) * 3.14159265;
  return vec3(-cos(around) * sin(down), cos(down), sin(around) * sin(down));
}
`;

/** Color in rgb; alpha says how much it shines (water) or glows (lava, city lights). */
export const PLANET_COLOR = /* glsl */ `
${NOISE}
${SURFACE}
varying vec2 vUv;
uniform vec3 uTintA;
uniform vec3 uTintB;
void main() {
  vec3 d = directionAt(vUv);
  float h = heightAt(d);
  float detail = fbm(d * 34.0 + uSeed, 5);
  vec3 color;
  float extra = 0.0;
  if (uKind < 0.5) {
    // A living world: sea, beaches, forest, rock, snow.
    float sea = 0.47;
    float cold = smoothstep(0.62, 0.92, abs(d.y) + (detail - 0.5) * 0.3 + max(h - 0.55, 0.0));
    if (h < sea) {
      float deep = smoothstep(sea, sea - 0.17, h);
      color = mix(vec3(0.03, 0.27, 0.34), vec3(0.004, 0.035, 0.12), deep);
      extra = 1.0;
    } else {
      float up = (h - sea) / (1.0 - sea);
      float dry = smoothstep(0.42, 0.62, fbm(d * 3.0 + uSeed * 2.0, 5) + 0.18 - abs(d.y) * 0.4);
      color = mix(vec3(0.035, 0.13, 0.03), vec3(0.42, 0.29, 0.13), dry);
      color = mix(vec3(0.55, 0.46, 0.3), color, smoothstep(0.0, 0.05, up));
      color = mix(color, vec3(0.2, 0.17, 0.14), smoothstep(0.28, 0.5, up));
      color = mix(color, vec3(0.85, 0.89, 0.95), smoothstep(0.5, 0.64, up));
      color *= 0.72 + detail * 0.65;
    }
    color = mix(color, vec3(0.8, 0.87, 0.95) * (0.8 + detail * 0.35), cold);
    extra *= 1.0 - cold;
  } else if (uKind < 1.5) {
    // Desert world.
    color = mix(uTintA, uTintB, smoothstep(0.32, 0.72, h));
    color = mix(color, uTintB * 1.5, smoothstep(0.66, 0.85, h));
    color *= 0.6 + detail * 0.85;
  } else if (uKind < 2.5) {
    // Ice world, with blue cracks.
    float cracks = smoothstep(0.62, 0.78, ridged(d * 5.0 + uSeed, 6));
    color = mix(vec3(0.62, 0.75, 0.86), vec3(0.92, 0.96, 1.0), smoothstep(0.35, 0.65, h));
    color = mix(color, uTintA, cracks * 0.8) * (0.72 + detail * 0.5);
    extra = 0.35;
  } else if (uKind < 3.5) {
    // Lava world: black crust over fire.
    float fire = smoothstep(0.52, 0.72, h) * (0.35 + 1.1 * smoothstep(0.35, 0.65, fbm(d * 4.0 + uSeed * 3.0, 5)));
    color = mix(vec3(0.028, 0.022, 0.022), vec3(0.1, 0.075, 0.07), detail);
    extra = fire;
  } else {
    color = mix(uTintA, uTintB, h);
    color = mix(color, vec3(1.0, 0.93, 0.82), smoothstep(0.62, 0.95, h) * 0.55);
    // One great storm.
    vec3 center = normalize(vec3(0.8, -0.32, 0.55));
    float storm = smoothstep(0.24, 0.05, length((d - center) * vec3(1.0, 1.9, 1.0)));
    color = mix(color, uTintB * vec3(1.35, 0.72, 0.55), storm * 0.8);
    color *= 0.82 + 0.36 * fbm(d * vec3(9.0, 42.0, 9.0) + uSeed, 5);
  }
  gl_FragColor = vec4(color, extra);
}`;

/** Which way the ground faces (rgb), and how cloudy the air is (alpha). */
export const PLANET_BUMP = /* glsl */ `
${NOISE}
${SURFACE}
varying vec2 vUv;
uniform float uStep;
void main() {
  vec3 d = directionAt(vUv);
  vec3 side = normalize(cross(abs(d.y) > 0.99 ? vec3(1, 0, 0) : vec3(0, 1, 0), d));
  vec3 up = cross(d, side);
  float sea = uKind < 0.5 ? 0.47 : -1.0;
  float here = max(heightAt(d), sea);
  float a = max(heightAt(normalize(d + side * uStep)), sea);
  float b = max(heightAt(normalize(d + up * uStep)), sea);
  float strength = uKind > 3.5 ? 0.0 : (uKind > 2.5 ? 0.05 : 0.075);
  vec3 normal = normalize(d - (side * (a - here) + up * (b - here)) / uStep * strength);
  vec3 p = d * vec3(2.2, 3.4, 2.2) + uSeed * 1.9;
  vec3 warp = vec3(fbm(p, 5), fbm(p + 3.1, 5), fbm(p + 6.4, 5));
  float cloud = smoothstep(0.53, 0.8, fbm(p * 1.6 + warp * 1.9, 8) + 0.01);
  gl_FragColor = vec4(normal * 0.5 + 0.5, cloud);
}`;

export const PLANET_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vUp;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vUp = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const PLANET_FRAGMENT = /* glsl */ `
${NOISE}
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vUp;
uniform sampler2D uColor;
uniform sampler2D uBump;
uniform mat3 uSpin;
uniform vec3 uSun;
uniform vec3 uSunColor;
uniform vec3 uAir;
uniform float uKind;
uniform float uClouds;
uniform float uTime;
void main() {
  vec4 surface = texture2D(uColor, vUv);
  vec4 bump = texture2D(uBump, vUv);
  vec3 normal = normalize(uSpin * (bump.rgb * 2.0 - 1.0));
  vec3 view = normalize(cameraPosition - vWorld);
  float facing = dot(vUp, uSun);
  float day = smoothstep(-0.12, 0.25, facing);
  float light = max(dot(normal, uSun), 0.0) * day;
  // Clouds drift slowly over the ground and shade it.
  vec2 drift = vec2(uTime * 0.0011, 0.0);
  float cloud = texture2D(uBump, vUv + drift).a * uClouds;
  float shadow = texture2D(uBump, vUv + drift + vec2(0.004, 0.003)).a * uClouds;
  vec3 color = surface.rgb * (light * uSunColor * 1.75 * (1.0 - shadow * 0.55) + uAir * 0.012);
  if (uKind < 0.5 || (uKind > 1.5 && uKind < 2.5)) {
    vec3 half_ = normalize(uSun + view);
    float shine = pow(max(dot(normalize(mix(normal, vUp, 0.6)), half_), 0.0), 90.0);
    color += uSunColor * shine * surface.a * day * (1.0 - cloud) * 2.2;
  }
  if (uKind < 0.5) {
    // City lights on the night side.
    float land = 1.0 - surface.a;
    float region = smoothstep(0.5, 0.74, fbm(vec3(vUv * vec2(74.0, 37.0), 3.0), 5));
    float street = 1.3 * pow(noise(vec3(vUv * vec2(1000.0, 500.0), 7.0)), 5.0) + 0.3 * pow(noise(vec3(vUv * vec2(380.0, 190.0), 1.0)), 3.0);
    color += vec3(1.0, 0.64, 0.3) * region * street * land * (1.0 - smoothstep(-0.18, 0.04, facing)) * 1.1 * (1.0 - cloud);
  }
  if (uKind > 2.5 && uKind < 3.5) {
    float pulse = 0.85 + 0.15 * sin(uTime * 0.7 + vUv.x * 40.0);
    color += vec3(3.4, 0.72, 0.09) * surface.a * surface.a * pulse;
  }
  vec3 dusk = mix(vec3(1.0, 0.42, 0.2), vec3(1.0), smoothstep(-0.05, 0.35, facing));
  color = mix(color, dusk * uSunColor * (0.02 + max(facing, 0.0) * 1.05), cloud * 0.85 * smoothstep(-0.1, 0.1, facing));
  float rim = pow(1.0 - max(dot(vUp, view), 0.0), 3.2);
  color += uAir * rim * smoothstep(-0.25, 0.45, facing) * 1.1;
  gl_FragColor = vec4(color, 1.0);
}`;

/** The thin glowing air around a planet, drawn on a slightly larger shell. */
export const AIR_FRAGMENT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vUp;
uniform vec3 uSun;
uniform vec3 uAir;
uniform float uStrength;
void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float edge = max(dot(-vUp, view), 0.0);
  float glow = pow(smoothstep(0.0, 0.42, edge), 2.6);
  float lit = smoothstep(-0.35, 0.55, dot(vUp, uSun));
  gl_FragColor = vec4(uAir * glow * lit * uStrength, 1.0);
}`;

export const RING_FRAGMENT = /* glsl */ `
${NOISE}
varying vec3 vWorld;
varying vec2 vUv;
uniform vec3 uCenter;
uniform float uInner;
uniform float uOuter;
uniform vec3 uTint;
uniform vec3 uSun;
uniform float uPlanet;
void main() {
  float r = (length(vWorld - uCenter) - uInner) / (uOuter - uInner);
  if (r < 0.0 || r > 1.0) discard;
  float bands = fbm(vec3(r * 34.0, 1.0, 2.0), 5);
  float alpha = smoothstep(0.24, 0.66, bands) * smoothstep(0.0, 0.05, r) * smoothstep(1.0, 0.9, r);
  alpha *= 1.0 - 0.92 * smoothstep(0.03, 0.0, abs(r - 0.62));
  // The planet's shadow falls across the ring.
  vec3 from = vWorld - uCenter;
  float along = dot(from, uSun);
  float off = length(from - uSun * along);
  float shadow = along < 0.0 ? smoothstep(uPlanet * 0.94, uPlanet * 1.04, off) : 1.0;
  gl_FragColor = vec4(uTint * (0.5 + bands) * (0.05 + shadow * 1.25), alpha * 0.85);
}`;

export const STAR_VERTEX = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
varying vec3 vColor;
uniform float uTime;
uniform float uScale;
uniform float uFade;
void main() {
  float twinkle = 0.82 + 0.18 * sin(uTime * (0.6 + fract(aSize * 7.0)) + aSize * 90.0);
  vColor = aColor * twinkle * uFade;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale;
}`;

export const STAR_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float glow = pow(max(1.0 - r, 0.0), 2.4);
  gl_FragColor = vec4(vColor * glow * 2.2, 1.0);
}`;

/** Light streaks for a jump. Each line has a head (0) and a tail (1). */
export const WARP_VERTEX = /* glsl */ `
attribute float aEnd;
attribute float aSpeed;
attribute vec3 aColor;
uniform float uTravel;
uniform float uWarp;
varying vec3 vColor;
void main() {
  vec3 p = position;
  p.z = mod(p.z + uTravel * aSpeed, 260.0) - 220.0;
  p.z -= aEnd * uWarp * 46.0 * aSpeed;
  vColor = aColor * (1.0 - aEnd) * uWarp * smoothstep(-220.0, -90.0, p.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

export const PLAIN_COLOR_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() { gl_FragColor = vec4(vColor, 1.0); }`;

export const TUNNEL_FRAGMENT = /* glsl */ `
${NOISE}
varying vec2 vUv;
uniform float uTravel;
uniform float uWarp;
uniform vec3 uTint;
void main() {
  float around = vUv.x * 6.2831853;
  vec3 p = vec3(cos(around) * 2.4, sin(around) * 2.4, vUv.y * 5.0 + uTravel * 0.03);
  float streak = fbm(vec3(p.xy * 3.0, p.z * 0.7), 5);
  float glow = smoothstep(0.48, 0.82, streak);
  float ends = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  gl_FragColor = vec4((uTint * glow * 1.6 + vec3(0.5, 0.7, 1.0) * pow(glow, 4.0)) * uWarp * ends, 1.0);
}`;

/** Engine flame: a cone that flickers and fades toward the tail. */
export const FLAME_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vView;
void main() {
  vUv = uv;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vView = normalize(-view.xyz);
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * view;
}`;

export const FLAME_FRAGMENT = /* glsl */ `
${NOISE}
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vView;
uniform float uTime;
uniform float uPower;
uniform vec3 uTint;
void main() {
  float along = vUv.y;
  float core = pow(abs(dot(normalize(vNormalView), normalize(vView))), 1.7);
  float flicker = 0.72 + 0.5 * noise(vec3(vUv.x * 9.0, along * 7.0 - uTime * 16.0, uTime * 2.0));
  float fade = pow(1.0 - along, 1.6);
  vec3 color = mix(uTint, vec3(0.85, 0.95, 1.0), pow(fade, 3.0));
  gl_FragColor = vec4(color * core * fade * flicker * uPower * 1.25, 1.0);
}`;

/** A bubble of energy with a honeycomb pattern that lights up where it is struck. */
export const SHIELD_FRAGMENT = /* glsl */ `
${NOISE}
varying vec3 vWorld;
varying vec3 vUp;
varying vec2 vUv;
uniform float uLevel;
uniform float uTime;
uniform vec3 uHit;
uniform float uHitAge;
uniform vec3 uTint;
float honeycomb(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 cell = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - cell.xy * s, p - (cell.zw + 0.5) * s);
  vec2 q = abs(dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw);
  return max(dot(q, s * 0.5), q.x);
}
void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float edge = pow(1.0 - abs(dot(vUp, view)), 2.4);
  float lines = smoothstep(0.42, 0.5, honeycomb(vUv * vec2(46.0, 26.0)));
  float ripple = distance(normalize(vUp), normalize(uHit));
  float ring = exp(-pow((ripple - uHitAge * 1.5) * 7.0, 2.0)) * exp(-uHitAge * 2.2);
  float spot = exp(-ripple * 3.0) * exp(-uHitAge * 3.0);
  float shimmer = 0.7 + 0.3 * noise(vUp * 5.0 + uTime * 0.6);
  float glow = edge * 0.75 * shimmer + lines * (0.07 + edge * 0.4) + (ring * 1.6 + spot * 1.4) * (0.4 + lines);
  gl_FragColor = vec4(uTint * glow * uLevel, 1.0);
}`;

/** A ball of fire on a flat card that always faces the camera. */
export const FIREBALL_FRAGMENT = /* glsl */ `
${NOISE}
varying vec2 vUv;
uniform float uAge;
uniform float uSeed;
uniform vec3 uTint;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  vec3 ball = vec3(p, sqrt(1.0 - r * r));
  float grow = 1.0 - pow(1.0 - min(uAge * 1.8, 1.0), 3.0);
  float smoke = fbm(ball * 2.6 + vec3(uSeed, uSeed, uAge * 1.6), 6);
  float shape = smoothstep(0.98, 0.25, r / max(grow, 0.02) + (smoke - 0.5) * 1.5);
  float heat = shape * (1.35 - uAge * 1.25) + (smoke - 0.5) * 0.9 * shape;
  vec3 color = mix(uTint * 0.5, vec3(1.0, 0.45, 0.1), smoothstep(0.15, 0.5, heat));
  color = mix(color, vec3(1.0, 0.86, 0.55), smoothstep(0.5, 0.95, heat));
  float fade = smoothstep(1.0, 0.45, uAge);
  gl_FragColor = vec4(color * max(heat, 0.0) * 3.6 * fade * shape, 1.0);
}`;

export const SHOCK_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform float uAge;
uniform vec3 uTint;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float at = 1.0 - pow(1.0 - min(uAge, 1.0), 2.5);
  float ring = exp(-pow((r - at * 0.92) * 24.0, 2.0)) + 0.16 * smoothstep(at, at * 0.4, r) * step(r, at);
  gl_FragColor = vec4(uTint * ring * pow(max(1.0 - uAge, 0.0), 1.5) * 1.8, 1.0);
}`;

export const SPARK_VERTEX = /* glsl */ `
attribute vec3 aVelocity;
attribute float aLife;
uniform float uAge;
uniform float uScale;
uniform vec3 uTint;
varying vec3 vColor;
void main() {
  float t = uAge / aLife;
  vec3 p = position + aVelocity * (1.0 - exp(-uAge * 2.2)) * 0.9;
  float left = max(1.0 - t, 0.0);
  vColor = mix(uTint, vec3(1.0, 0.95, 0.85), left * left) * left * 3.0;
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = left * uScale * (0.4 + aLife) / max(-view.z, 1.0);
}`;

/** Last touch on the whole picture: color fringes in a jump, darker corners, film grain. */
export const GRADE_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform float uFringe;
uniform float uTime;
uniform float uRed;
void main() {
  vec2 from = vUv - 0.5;
  float far = dot(from, from);
  vec2 shift = from * far * uFringe;
  vec3 color = vec3(texture2D(tDiffuse, vUv + shift).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - shift).b);
  color *= 1.0 - far * 0.95;
  color = mix(color, color * vec3(1.35, 0.62, 0.55) + vec3(0.05, 0.0, 0.0), uRed * smoothstep(0.02, 0.4, far));
  float grain = fract(sin(dot(vUv * 913.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  gl_FragColor = vec4(color + grain * 0.018, 1.0);
}`;
