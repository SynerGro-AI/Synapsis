// The 3D world of the mission. The React side only says which stop it is and what the
// learner typed; everything seen on screen follows from that number.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { buildDrone, buildPod, buildReticle, buildShip, buildStation, panelMaps, rockGeometry, type PanelMaps, type Ship } from "./models";
import { seeded, type Action, type Target } from "./questions";
import * as glsl from "./shaders";

export interface StageOptions {
  /** Phones and tablets: smaller textures and fewer particles. */
  light: boolean;
  /** The learner asked their device for less motion. */
  still: boolean;
  onSound?: (name: SoundName) => void;
  /** The graphics gave out, for example on a phone low on memory. */
  onLost?: () => void;
}
export type SoundName = "fire" | "boom" | "miss" | "jump" | "arrive" | "shield" | "crackle" | "dock" | "alarm";

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** What each stop looks like. Colors are chosen to sit well together. */
const PLACES = [
  { kind: 0, tintA: 0x2a5a8a, tintB: 0x7fb0d8, air: 0x4d9dff, sun: 0xfff1dc, sky: [0x0a2a5e, 0x2b1c66, 0x0f6a72], ring: 0 },
  { kind: 4, tintA: 0x9a6a42, tintB: 0xe8c79a, air: 0xffc48a, sun: 0xffe2b8, sky: [0x4a1f52, 0x8a3324, 0x1d2f6e], ring: 0xe4cda8 },
  { kind: 2, tintA: 0x2f7fc4, tintB: 0xdff2ff, air: 0x9fd8ff, sun: 0xe8f4ff, sky: [0x0c4a6a, 0x123a7a, 0x3fa7a0], ring: 0 },
  { kind: 1, tintA: 0x6b2f1a, tintB: 0xd08a4e, air: 0xff9a5c, sun: 0xffd9a8, sky: [0x6e2a1c, 0x3a1d5c, 0xb0602a], ring: 0 },
  { kind: 3, tintA: 0x201818, tintB: 0x3a2a26, air: 0xff5a24, sun: 0xffc9a0, sky: [0x5a1420, 0x2a1240, 0x9a3a1a], ring: 0 },
  { kind: 4, tintA: 0x1f4f7a, tintB: 0x8fd0e0, air: 0x7ad8ff, sun: 0xf2f6ff, sky: [0x123c7c, 0x4a2a86, 0x1b8a8a], ring: 0xa8c8dc },
  { kind: 1, tintA: 0x4a4458, tintB: 0xb8a8c0, air: 0xc8a8ff, sun: 0xfff0f8, sky: [0x3c1c6e, 0x7a2a6a, 0x1c3a7a], ring: 0 },
] as const;

interface Task {
  start: number;
  long: number;
  step: (t: number, seconds: number) => void;
  done: () => void;
}

export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 4000);
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly grade: ShaderPass;
  private last = performance.now();
  private readonly sun = new THREE.DirectionalLight(0xffffff, 3.4);
  private readonly fill = new THREE.HemisphereLight(0x6f8fd0, 0x140c10, 0.35);
  private readonly flash = new THREE.PointLight(0xffa860, 0, 120, 1.6);
  private readonly maps: PanelMaps;
  private readonly ship: Ship;
  private readonly tasks = new Set<Task>();
  private readonly options: StageOptions;
  private readonly bakery = new FullScreenQuad();
  private readonly sunWay = new THREE.Vector3(-0.55, 0.32, -0.42).normalize();

  private planet: THREE.Group | null = null;
  private planetMaterial: THREE.ShaderMaterial | null = null;
  private planetBakes: THREE.WebGLRenderTarget[] = [];
  private skyCube: THREE.WebGLCubeRenderTarget | null = null;
  private skyLight: THREE.WebGLRenderTarget | null = null;
  private readonly stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly warp: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly tunnel: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly shield: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rocks: THREE.InstancedMesh[] = [];
  private readonly rockSpin: { mesh: THREE.InstancedMesh; index: number; at: THREE.Vector3; size: number; axis: THREE.Vector3; speed: number }[] = [];
  private readonly drone: THREE.Group;
  private readonly boulder: THREE.Mesh;
  private readonly station: THREE.Group;
  private readonly reticle = buildReticle();
  private target: THREE.Object3D | null = null;

  private seed = 1;
  private stop = 0;
  private placeNow = -1;
  private moving: Promise<void> = Promise.resolve();
  private action: Action = "aim";
  private time = 0;
  private thrust = 0.35;
  private shake = 0;
  private shieldWanted = 0;
  private warpNow = 0;
  private travel = 0;
  private readonly lookAt = new THREE.Vector3(0, 0, -8);
  private readonly cameraWant = new THREE.Vector3(7, 3.4, 15);
  private readonly lookWant = new THREE.Vector3(0, 0, -10);
  private pointer = new THREE.Vector2();
  private frame = 0;
  private slow = 0;
  private frames = 0;
  private sharpness: number;
  private quality = 2;
  private closed = false;

  constructor(canvas: HTMLCanvasElement, options: StageOptions) {
    this.options = options;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !options.light;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sharpness = Math.min(window.devicePixelRatio || 1, options.light ? 1.6 : 2);
    this.renderer.setPixelRatio(this.sharpness);

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.46, 0.66, 1);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uFringe: { value: 0.004 }, uTime: { value: 0 }, uRed: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: glsl.GRADE_FRAGMENT,
    });
    this.composer.addPass(this.grade);

    this.maps = panelMaps(11, options.light ? 512 : 1024);
    this.ship = buildShip(this.maps);
    this.scene.add(this.ship.group, this.sun, this.sun.target, this.fill, this.flash);
    this.sun.castShadow = !options.light;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 80 });

    this.stars = this.makeStars(options.light ? 2200 : 5200);
    this.warp = this.makeWarp(options.light ? 420 : 900);
    this.tunnel = this.makeTunnel();
    this.shield = this.makeShield();
    this.drone = buildDrone(this.maps);
    this.station = buildStation(this.maps);
    this.boulder = new THREE.Mesh(rockGeometry(seeded(8), options.light ? 24 : 48), this.rockMaterial());
    this.makeRocks();
    this.scene.add(this.stars, this.warp, this.tunnel, this.shield);

    canvas.addEventListener("pointermove", this.onPointer);
    canvas.addEventListener("webglcontextlost", this.onLost);
    this.frame = requestAnimationFrame(this.tick);
  }

  // ---------- Set up ----------

  private onLost = () => {
    if (!this.closed) this.options.onLost?.();
  };

  private onPointer = (event: PointerEvent) => {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1);
  };

  private makeStars(count: number) {
    const random = seeded(42);
    const [points, sizes, colors] = [new Float32Array(count * 3), new Float32Array(count), new Float32Array(count * 3)];
    const p = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      p.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize().multiplyScalar(1500);
      p.toArray(points, i * 3);
      const bright = random() ** 7;
      sizes[i] = 1.5 + bright * 5.5;
      const warm = random();
      const strength = 0.35 + bright * 1.6;
      colors.set([strength * (warm > 0.72 ? 1 : 0.78), strength * 0.88, strength * (warm > 0.72 ? 0.66 : 1)], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.ShaderMaterial({
      vertexShader: glsl.STAR_VERTEX,
      fragmentShader: glsl.STAR_FRAGMENT,
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uFade: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(geometry, material);
    stars.frustumCulled = false;
    return stars;
  }

  private makeWarp(count: number) {
    const random = seeded(9);
    const [points, ends, speeds, colors]: [number[], number[], number[], number[]] = [[], [], [], []];
    for (let i = 0; i < count; i++) {
      const around = random() * Math.PI * 2;
      const far = 4.5 + random() ** 0.6 * 46;
      const [x, y, z] = [Math.cos(around) * far, Math.sin(around) * far, random() * 260];
      const speed = 0.6 + random() * 0.8;
      const blue = random();
      for (const end of [0, 1]) {
        points.push(x, y, z);
        ends.push(end);
        speeds.push(speed);
        colors.push(0.55 + blue * 0.6, 0.95 + blue * 0.4, 1.9);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute("aEnd", new THREE.Float32BufferAttribute(ends, 1));
    geometry.setAttribute("aSpeed", new THREE.Float32BufferAttribute(speeds, 1));
    geometry.setAttribute("aColor", new THREE.Float32BufferAttribute(colors, 3));
    const lines = new THREE.LineSegments(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: glsl.WARP_VERTEX,
        fragmentShader: glsl.PLAIN_COLOR_FRAGMENT,
        uniforms: { uTravel: { value: 0 }, uWarp: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    lines.frustumCulled = false;
    lines.visible = false;
    return lines;
  }

  private makeTunnel() {
    const geometry = new THREE.CylinderGeometry(30, 12, 420, 64, 1, true);
    geometry.rotateX(Math.PI / 2);
    const tunnel = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: glsl.FULLSCREEN_VERTEX.replace("vec4(position.xy, 0.0, 1.0)", "projectionMatrix * modelViewMatrix * vec4(position, 1.0)"),
        fragmentShader: glsl.TUNNEL_FRAGMENT,
        uniforms: { uNoise: { value: glsl.noiseTable() }, uTravel: { value: 0 }, uWarp: { value: 0 }, uTint: { value: new THREE.Color(0x1d5cff) } },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    tunnel.position.z = -170;
    tunnel.visible = false;
    return tunnel;
  }

  private makeShield() {
    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 64),
      new THREE.ShaderMaterial({
        vertexShader: glsl.PLANET_VERTEX,
        fragmentShader: glsl.SHIELD_FRAGMENT,
        uniforms: {
          uNoise: { value: glsl.noiseTable() },
          uLevel: { value: 0 },
          uTime: { value: 0 },
          uHit: { value: new THREE.Vector3(0, 0, -1) },
          uHitAge: { value: 9 },
          uTint: { value: new THREE.Color(0x3fb4ff) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    shield.scale.set(7.2, 3.6, 9.8);
    shield.position.z = -0.6;
    shield.visible = false;
    return shield;
  }

  /** Fine gray speckle for rock. */
  private grit(): THREE.CanvasTexture {
    if (this.gritMap) return this.gritMap;
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ink = canvas.getContext("2d")!;
    ink.fillStyle = "#b9b9b9";
    ink.fillRect(0, 0, size, size);
    const random = seeded(31);
    for (let i = 0; i < 5200; i++) {
      const [r, dark] = [0.4 + random() ** 4 * 9, random()];
      const [x, y] = [random() * size, random() * size];
      ink.fillStyle = dark < 0.6 ? `rgba(40,36,34,${0.05 + random() * 0.12})` : `rgba(255,250,240,${0.04 + random() * 0.1})`;
      for (const dx of [0, x < 10 ? size : -size]) {
        ink.beginPath();
        ink.arc(x + dx, y, r, 0, 7);
        ink.fill();
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    this.gritMap = map;
    return map;
  }
  private gritMap: THREE.CanvasTexture | null = null;

  private rockMaterial() {
    return new THREE.MeshStandardMaterial({ color: 0xa89a8c, roughness: 0.95, metalness: 0.05, bumpMap: this.grit(), bumpScale: 2.4, map: this.grit() });
  }

  private makeRocks() {
    const random = seeded(23);
    const material = this.rockMaterial();
    for (let shape = 0; shape < 3; shape++) {
      const mesh = new THREE.InstancedMesh(rockGeometry(random, this.options.light ? 9 : 18), material, this.options.light ? 18 : 34);
      for (let index = 0; index < mesh.count; index++) {
        const around = random() * Math.PI * 2;
        const far = 20 + random() * 80;
        this.rockSpin.push({
          mesh,
          index,
          at: new THREE.Vector3(Math.cos(around) * far, Math.sin(around) * far * 0.42 - 3, -25 - random() * 190),
          size: 0.18 + random() ** 5 * 4.2,
          axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
          speed: 0.05 + random() * 0.3,
        });
      }
      mesh.frustumCulled = false;
      this.rocks.push(mesh);
      this.scene.add(mesh);
    }
  }

  // ---------- Places ----------

  /** Start at a stop: a sky, a planet, and whatever the question is about. */
  setStop(seed: number, stop: number, action: Action, target: Target): void {
    this.seed = seed;
    this.stop = stop;
    this.buildPlace(stop);
    this.setScene(action, target);
  }

  /** Fly on to the next stop. A good jump has already brought the ship there. */
  goTo(stop: number, action: Action, target: Target): void {
    this.stop = stop;
    if (this.placeNow === stop) {
      this.setScene(action, target);
      return;
    }
    this.moving = this.hop(stop, action, target);
  }

  private async hop(stop: number, action: Action, target: Target) {
    const strength = this.options.still ? 0.25 : 0.9;
    this.say("jump");
    this.scene.remove(this.drone, this.boulder, this.station, this.reticle);
    this.target = null;
    await this.run(0.45, (t) => {
      this.warpNow = ease(t) * strength;
      this.thrust = 0.35 + t;
    });
    this.buildPlace(stop);
    this.setScene(action, target);
    await this.run(0.8, (t) => {
      this.warpNow = (1 - easeOut(t)) * strength;
      this.thrust = 1.35 - easeOut(t);
    });
    this.warpNow = 0;
    this.thrust = 0.35;
  }

  private buildPlace(where: number) {
    this.placeNow = where;
    const random = seeded(this.seed * 131 + where * 17);
    const place = PLACES[(where + (this.seed % PLACES.length)) % PLACES.length];
    const { light } = this.options;
    this.sunWay.set((random() < 0.5 ? -1 : 1) * (0.45 + random() * 0.4), 0.25 + random() * 0.35, -0.3 + random() * 0.8).normalize();
    const sunColor = new THREE.Color(place.sun);
    this.sun.color.copy(sunColor);
    this.sun.position.copy(this.sunWay).multiplyScalar(36);

    // Sky: painted once into a cube, which also lights the ship and shows in its reflections.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(500, 48, 32),
      new THREE.ShaderMaterial({
        vertexShader: glsl.SKY_VERTEX,
        fragmentShader: glsl.SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uNoise: { value: glsl.noiseTable() },
          uColorA: { value: new THREE.Color(place.sky[0]) },
          uColorB: { value: new THREE.Color(place.sky[1]) },
          uColorC: { value: new THREE.Color(place.sky[2]) },
          uSeed: { value: 2 + random() * 40 },
          uSun: { value: this.sunWay },
          uSunColor: { value: sunColor },
        },
      }),
    );
    const room = new THREE.Scene();
    room.add(sky);
    this.skyCube?.dispose();
    this.skyLight?.dispose();
    this.skyCube = new THREE.WebGLCubeRenderTarget(light ? 512 : 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const { toneMapping } = this.renderer;
    this.renderer.toneMapping = THREE.NoToneMapping;
    new THREE.CubeCamera(1, 1000, this.skyCube).update(this.renderer, room);
    this.scene.background = this.skyCube.texture;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.skyLight = pmrem.fromCubemap(this.skyCube.texture);
    pmrem.dispose();
    this.scene.environment = this.skyLight.texture;
    this.scene.environmentIntensity = 2.6;
    sky.geometry.dispose();
    sky.material.dispose();

    this.buildPlanet(place, random, sunColor);
    this.renderer.toneMapping = toneMapping;
    this.renderer.setRenderTarget(null);
  }

  private buildPlanet(place: (typeof PLACES)[number], random: () => number, sunColor: THREE.Color) {
    if (this.planet) {
      this.scene.remove(this.planet);
      dispose(this.planet);
      for (const bake of this.planetBakes) bake.dispose();
    }
    const wide = this.options.light ? 1024 : 2048;
    const uniforms = {
      uNoise: { value: glsl.noiseTable() },
      uKind: { value: place.kind },
      uSeed: { value: 3 + random() * 60 },
      uTintA: { value: new THREE.Color(place.tintA) },
      uTintB: { value: new THREE.Color(place.tintB) },
      uStep: { value: 5 / wide },
    };
    this.planetBakes = [glsl.PLANET_COLOR, glsl.PLANET_BUMP].map((fragmentShader) => {
      const bake = new THREE.WebGLRenderTarget(wide, wide / 2, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        wrapS: THREE.RepeatWrapping,
        anisotropy: 8,
      });
      const material = new THREE.ShaderMaterial({ vertexShader: glsl.FULLSCREEN_VERTEX, fragmentShader, uniforms });
      this.bakery.material = material;
      this.renderer.setRenderTarget(bake);
      this.bakery.render(this.renderer);
      material.dispose();
      return bake;
    });
    const air = new THREE.Color(place.air);
    const size = 78 + random() * 34;
    const planet = new THREE.Group();
    const side = random() < 0.5 ? 1 : -1;
    planet.position.set(side * (92 + random() * 34), -26 + random() * 46, -250 - random() * 40);
    this.planetMaterial = new THREE.ShaderMaterial({
      vertexShader: glsl.PLANET_VERTEX,
      fragmentShader: glsl.PLANET_FRAGMENT,
      uniforms: {
        uNoise: { value: glsl.noiseTable() },
        uColor: { value: this.planetBakes[0].texture },
        uBump: { value: this.planetBakes[1].texture },
        uSpin: { value: new THREE.Matrix3() },
        uSun: { value: this.sunWay },
        uSunColor: { value: sunColor },
        uAir: { value: air },
        uKind: { value: place.kind },
        uClouds: { value: [1, 0.12, 0.35, 0.1, 0][place.kind] },
        uTime: { value: 0 },
      },
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(size, 128, 96), this.planetMaterial);
    ball.name = "ball";
    ball.rotation.set(0.25, random() * 6, 0.18);
    planet.add(ball);
    const haze = new THREE.Mesh(
      new THREE.SphereGeometry(size * 1.09, 96, 64),
      new THREE.ShaderMaterial({
        vertexShader: glsl.PLANET_VERTEX,
        fragmentShader: glsl.AIR_FRAGMENT,
        uniforms: { uSun: { value: this.sunWay }, uAir: { value: air }, uStrength: { value: place.kind === 3 || place.kind === 1 ? 0.55 : 1.15 } },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    planet.add(haze);
    if (place.ring) {
      const [inner, outer] = [size * 1.35, size * 2.25];
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, 180, 1),
        new THREE.ShaderMaterial({
          vertexShader: glsl.PLANET_VERTEX,
          fragmentShader: glsl.RING_FRAGMENT,
          uniforms: {
            uNoise: { value: glsl.noiseTable() },
            uCenter: { value: planet.position },
            uInner: { value: inner },
            uOuter: { value: outer },
            uTint: { value: new THREE.Color(place.ring) },
            uSun: { value: this.sunWay },
            uPlanet: { value: size },
          },
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
        }),
      );
      ring.rotation.set(1.28, 0.24, 0);
      planet.add(ring);
    }
    this.planet = planet;
    this.scene.add(planet);
  }

  /** Put the right thing in front of the ship and move the camera to see it. */
  private setScene(action: Action, target: Target) {
    this.action = action;
    this.scene.remove(this.drone, this.boulder, this.station, this.reticle);
    this.target = null;
    this.shieldWanted = 0;
    this.thrust = 0.35;
    this.ship.group.rotation.set(0, 0, 0);
    this.ship.group.position.set(0, 0, 0);
    const rocky = target === "rock";
    // Nothing else should look like the target.
    for (const rocks of this.rocks) rocks.visible = action === "jump" || action === "power";
    if (action === "aim") {
      this.target = rocky ? this.boulder : this.drone;
      this.target.position.set(3.4, 4.6, -36);
      this.target.scale.setScalar(rocky ? 3 : 2);
      this.target.visible = true;
      this.reticle.position.copy(this.target.position);
      this.reticle.scale.setScalar(rocky ? 4.9 : 6.2);
      this.scene.add(this.target, this.reticle);
      this.cameraWant.set(-7.2, 5, 14.5);
      this.lookWant.set(1.6, 1.6, -17);
    } else if (action === "cargo") {
      this.station.position.set(-17, 2.5, -26);
      this.station.rotation.set(0.1, 0.62, 0.06);
      this.scene.add(this.station);
      this.cameraWant.set(15.5, 4.6, 15.5);
      this.lookWant.set(-3.6, 1, -11);
    } else if (action === "power") {
      this.cameraWant.set(12.5, 4.2, -14.5);
      this.lookWant.set(0, 0.1, -0.5);
    } else {
      this.cameraWant.set(8.6, 4.6, 15.5);
      this.lookWant.set(1.5, 0.4, -14);
    }
    if (this.frames < 3) {
      this.camera.position.copy(this.cameraWant);
      this.lookAt.copy(this.lookWant);
    }
  }

  setUpgrades({ plating }: { plating: boolean }): void {
    this.ship.setPlating(plating);
  }

  // ---------- Things that happen ----------

  /** Run an effect for some seconds. Resolves when it ends, or at once if the stage closes. */
  private run(seconds: number, step: Task["step"]): Promise<void> {
    if (this.closed) return Promise.resolve();
    return new Promise((done) => this.tasks.add({ start: this.time, long: seconds, step, done }));
  }

  /**
   * Act out an answer. `reach` is where it lands compared with the right one: 1 is
   * exact, 0.5 is half as far, 1.5 is half as far again.
   */
  async act(reach: number, right: boolean): Promise<void> {
    await this.moving;
    if (this.action === "aim") await this.shoot(reach, right);
    else if (this.action === "power") await this.holdShields(reach, right);
    else if (this.action === "cargo") await this.loadCargo(right);
    else await this.jump(reach, right);
  }

  private say(name: SoundName) {
    this.options.onSound?.(name);
  }

  private async shoot(reach: number, right: boolean) {
    const target = this.target;
    if (!target) return;
    const from = this.ship.muzzle.clone().applyMatrix4(this.ship.group.matrixWorld);
    const to = from.clone().lerp(target.position, right ? 1 : reach);
    const torpedo = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 5, 9) }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.5, 1.5), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    torpedo.add(core, halo);
    const trail = this.trail(0x3aa0ff);
    this.scene.add(torpedo, trail.mesh);
    this.say("fire");
    this.scene.remove(this.reticle);
    const camera = this.cameraWant.clone();
    const look = this.lookWant.clone();
    await this.run(0.95, (t) => {
      const go = t * t * 0.55 + t * 0.45;
      torpedo.position.lerpVectors(from, to, go);
      torpedo.position.y += Math.sin(go * Math.PI) * 0.7;
      trail.add(torpedo.position);
      this.flash.position.copy(torpedo.position);
      this.flash.color.set(0x55b4ff);
      this.flash.intensity = 60;
      if (!this.options.still) {
        this.cameraWant.lerpVectors(camera, new THREE.Vector3(-5.4, 3.6, 2), go);
        this.lookWant.lerpVectors(look, to, go * 0.75);
      }
    });
    this.scene.remove(torpedo);
    dispose(torpedo);
    void this.run(0.6, (t) => trail.fade(1 - t)).then(() => {
      this.scene.remove(trail.mesh);
      dispose(trail.mesh);
    });
    if (right) {
      this.say("boom");
      target.visible = false;
      this.shake = 0.5;
      void this.explode(target.position, 7.5, 0xff7a2a, true);
      await this.run(1.9, () => undefined);
    } else {
      // It bursts where the learner's number sent it, and the target answers back.
      this.say("miss");
      void this.explode(to, 2.6, 0x4aa8ff, false);
      await this.run(0.75, () => undefined);
      this.cameraWant.copy(camera);
      this.lookWant.copy(look);
      await this.run(0.3, () => undefined);
      await this.struck(target.position);
    }
    this.cameraWant.copy(camera);
    this.lookWant.copy(look);
    if (!right) this.scene.add(this.reticle);
  }

  /** Something hits the ship: the shield lights up where it lands. */
  private async struck(from: THREE.Vector3) {
    const bolt = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 3.4, 6, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 1.6, 0.7) }));
    const to = new THREE.Vector3(1.2, 0.8, -8.2);
    bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    this.scene.add(bolt);
    this.say("alarm");
    this.shieldWanted = 0.9;
    await this.run(0.42, (t) => bolt.position.lerpVectors(from, to, t));
    this.scene.remove(bolt);
    dispose(bolt);
    this.say("crackle");
    this.shield.material.uniforms.uHit.value.copy(to).normalize();
    this.shield.material.uniforms.uHitAge.value = 0;
    this.shake = 1;
    void this.run(1.2, (t) => (this.grade.uniforms.uRed.value = Math.sin(clamp01(t * 1.4) * Math.PI) * 0.8));
    void this.sparks(new THREE.Vector3(0.8, 0.5, -4), 90, 7, 0xffa040, 1.1);
    await this.run(1.3, (t) => {
      this.ship.group.rotation.z = Math.sin(t * 13) * 0.07 * (1 - t);
      this.ship.group.position.x = Math.sin(t * 9) * 0.3 * (1 - t);
    });
    this.shieldWanted = 0;
  }

  private async holdShields(reach: number, right: boolean) {
    this.say("shield");
    this.shield.material.uniforms.uTint.value.set(right ? 0x3fb4ff : reach > 1 ? 0xffa640 : 0x7f6bff);
    // Fill to what was typed: too little leaves gaps, too much overloads.
    const level = right ? 1 : clamp01(reach * 0.55);
    await this.run(0.9, (t) => (this.shieldWanted = level * easeOut(t)));
    const storm = this.stormCloud();
    this.scene.add(storm.points);
    this.say("crackle");
    let struck = 0;
    const random = seeded(this.stop + 3);
    await this.run(2.2, (t) => {
      storm.move(t);
      if (t > 0.22 + struck * 0.13 && struck < 5) {
        struck++;
        const at = new THREE.Vector3(random() * 2 - 1, random() * 1.2 - 0.4, -1).normalize();
        this.shield.material.uniforms.uHit.value.copy(at);
        this.shield.material.uniforms.uHitAge.value = 0;
        this.shake = right ? 0.22 : 0.7;
        if (!right) {
          this.shieldWanted = level * (struck % 2 ? 0.12 : 0.6);
          void this.sparks(at.clone().multiply(new THREE.Vector3(2.4, 0.8, 4.5)), 55, 6, 0xc08aff, 0.9);
          this.grade.uniforms.uRed.value = 0.65;
        }
      }
      if (!right) this.ship.group.rotation.z = Math.sin(t * 24) * 0.05 * (1 - t);
      this.grade.uniforms.uRed.value *= 0.96;
    });
    this.scene.remove(storm.points);
    dispose(storm.points);
    this.grade.uniforms.uRed.value = 0;
    this.shieldWanted = right ? 0.3 : 0;
  }

  private async loadCargo(right: boolean) {
    this.say("dock");
    const from = this.station.localToWorld(new THREE.Vector3(0, 0, 6.8));
    const count = 7;
    const pods = Array.from({ length: count }, () => buildPod(this.maps));
    this.scene.add(...pods);
    const random = seeded(this.stop + 40);
    const stray = pods.map(() => new THREE.Vector3(random() * 26 - 6, random() * 18 - 7, random() * 22 - 4));
    const door = new THREE.Vector3(-0.6, -0.5, 1.6);
    await this.run(2.6, (t) => {
      pods.forEach((pod, i) => {
        const go = clamp01(t * 1.9 - i * 0.13);
        pod.visible = go > 0 && !(right && go >= 1);
        const end = right || i < 2 ? door : stray[i];
        pod.position.lerpVectors(from, end, ease(go));
        pod.position.y += Math.sin(go * Math.PI) * (2.2 + (i % 3) * 0.7);
        const spin = right ? 0.8 : 3.4;
        pod.rotation.set(t * spin * (1 + i * 0.2), t * spin * 1.3 + i, 0);
        pod.scale.setScalar(right || i < 2 ? 1 - 0.55 * clamp01((go - 0.8) * 5) : 1);
      });
    });
    if (right) this.shieldWanted = 0.25;
    else this.say("miss");
    await this.run(0.5, () => undefined);
    this.shieldWanted = 0;
    this.scene.remove(...pods);
    pods.forEach(dispose);
  }

  private async jump(reach: number, right: boolean) {
    this.say("jump");
    const camera = this.cameraWant.clone();
    const look = this.lookWant.clone();
    const strength = this.options.still ? 0.25 : 1;
    await this.run(0.8, (t) => {
      this.thrust = 0.35 + t * 1.2;
      this.cameraWant.set(1.6 + 3.8 * (1 - t), 2.2 + (1 - t), 15.5);
      this.lookWant.set(0, 0.4, -30);
      this.warpNow = ease(t) * 0.35 * strength;
    });
    // The new place is prepared while the tunnel hides the view.
    await this.run(0.5, (t) => (this.warpNow = (0.35 + 0.65 * t) * strength));
    const wrongWay = !right;
    this.buildPlace(this.stop + (wrongWay ? 100 : 1));
    await this.run(right ? 0.9 : 0.6 + 0.4 * reach, (_t, seconds) => {
      this.warpNow = strength;
      if (wrongWay) {
        this.shake = 0.5;
        this.ship.group.rotation.z = Math.sin(seconds * 17) * 0.12;
      }
    });
    this.say(right ? "arrive" : "miss");
    const planet = this.planet;
    const home = planet?.position.clone();
    await this.run(1.25, (t) => {
      this.warpNow = (1 - easeOut(t)) * strength;
      this.thrust = 1.5 - easeOut(t) * 1.15;
      if (planet && home) planet.position.copy(home).add(new THREE.Vector3(0, 0, -900 * (1 - easeOut(t))));
      if (wrongWay) {
        this.ship.group.rotation.z = 0.5 * (1 - easeOut(t)) * Math.sin(t * 9);
        this.ship.group.rotation.x = 0.16 * Math.sin(t * 7) * (1 - t);
      }
      this.cameraWant.lerp(camera, 0.05);
      this.lookWant.lerp(look, 0.05);
    });
    this.warpNow = 0;
    this.thrust = 0.35;
    this.ship.group.rotation.set(0, 0, 0);
    this.cameraWant.copy(camera);
    this.lookWant.copy(look);
    if (wrongWay) {
      void this.sparks(new THREE.Vector3(1.8, 0, 3.4), 80, 6, 0x7fc4ff, 1.2);
      this.shake = 0.6;
      await this.run(0.7, () => undefined);
    }
  }

  /** The last arrival: the living world fills the view. */
  async arriveHome(): Promise<void> {
    this.scene.remove(this.drone, this.boulder, this.station);
    for (const rocks of this.rocks) rocks.visible = false;
    this.action = "jump";
    this.say("jump");
    await this.run(0.7, (t) => {
      this.warpNow = ease(t) * (this.options.still ? 0.25 : 1);
      this.thrust = 0.35 + t;
    });
    // The first entry in PLACES is the living world.
    this.buildPlace(PLACES.length * 3 - (this.seed % PLACES.length));
    this.say("arrive");
    this.cameraWant.set(-8, 2.6, 15);
    this.lookWant.set(3, 1.4, -26);
    const planet = this.planet;
    if (planet) planet.position.set(62, -34, -205);
    await this.run(2.4, (t) => {
      this.warpNow = (1 - easeOut(clamp01(t * 1.8))) * (this.options.still ? 0.25 : 1);
      this.thrust = 1.3 - easeOut(t) * 0.95;
      if (planet) planet.position.z = -205 - 700 * (1 - easeOut(t));
    });
    this.warpNow = 0;
  }

  // ---------- Effects ----------

  private trail(tint: number) {
    const count = 46;
    const points = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const color = new THREE.Color(tint);
    const material = new THREE.PointsMaterial({ size: 0.85, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: softDot() });
    const mesh = new THREE.Points(geometry, material);
    mesh.frustumCulled = false;
    const path: THREE.Vector3[] = [];
    return {
      mesh,
      add(at: THREE.Vector3) {
        path.unshift(at.clone());
        path.length = Math.min(path.length, count);
        for (let i = 0; i < count; i++) {
          (path[i] ?? path[path.length - 1]).toArray(points, i * 3);
          const bright = i < path.length ? (1 - i / count) ** 2 * 2.6 : 0;
          colors.set([color.r * bright, color.g * bright, color.b * bright], i * 3);
        }
        geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
      },
      fade(left: number) {
        material.opacity = left;
      },
    };
  }

  private async sparks(at: THREE.Vector3, count: number, speed: number, tint: number, long: number) {
    const [points, moves, lives] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count)];
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.randomDirection().multiplyScalar(speed * (0.25 + Math.random() ** 2 * 1.5));
      v.toArray(moves, i * 3);
      lives[i] = long * (0.35 + Math.random() * 0.65);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
    geometry.setAttribute("aVelocity", new THREE.BufferAttribute(moves, 3));
    geometry.setAttribute("aLife", new THREE.BufferAttribute(lives, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: glsl.SPARK_VERTEX,
      fragmentShader: glsl.STAR_FRAGMENT,
      uniforms: { uAge: { value: 0 }, uScale: { value: 95 * this.sharpness }, uTint: { value: new THREE.Color(tint) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cloud = new THREE.Points(geometry, material);
    cloud.position.copy(at);
    cloud.frustumCulled = false;
    this.scene.add(cloud);
    await this.run(long, (_t, seconds) => (material.uniforms.uAge.value = seconds));
    this.scene.remove(cloud);
    dispose(cloud);
  }

  private async explode(at: THREE.Vector3, size: number, tint: number, debris: boolean) {
    const card = new THREE.PlaneGeometry(2, 2);
    const layer = (fragmentShader: string, scale: number, uniforms: Record<string, THREE.IUniform>) => {
      const mesh = new THREE.Mesh(
        card,
        new THREE.ShaderMaterial({
          vertexShader: glsl.FULLSCREEN_VERTEX.replace("vec4(position.xy, 0.0, 1.0)", "projectionMatrix * modelViewMatrix * vec4(position, 1.0)"),
          fragmentShader,
          uniforms: { uAge: { value: 0 }, uTint: { value: new THREE.Color(tint) }, ...uniforms },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      mesh.position.copy(at);
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      return mesh;
    };
    const fires = [0, 1, 2].map((i) => {
      const fire = layer(glsl.FIREBALL_FRAGMENT, size * (0.75 + i * 0.22), { uNoise: { value: glsl.noiseTable() }, uSeed: { value: i * 7.7 + this.stop } });
      fire.position.add(new THREE.Vector3((i - 1) * size * 0.16, ((i * 2) % 3) * size * 0.09, i * 0.2));
      return fire;
    });
    const shock = layer(glsl.SHOCK_FRAGMENT, size * 2.7, {});
    void this.sparks(at, this.options.light ? 220 : 520, size * 3.4, tint, 2);
    const shards = debris
      ? Array.from({ length: 16 }, () => {
          const shard = new THREE.Mesh(this.rocks[0].geometry, this.target === this.boulder ? this.boulder.material : (this.drone.children[0] as THREE.Mesh).material);
          shard.position.copy(at);
          shard.scale.setScalar(size * (0.03 + Math.random() * 0.08));
          this.scene.add(shard);
          return { shard, way: new THREE.Vector3().randomDirection().multiplyScalar(size * (1 + Math.random() * 1.7)), spin: Math.random() * 7 };
        })
      : [];
    this.flash.position.copy(at).add(new THREE.Vector3(0, 0, 4));
    this.flash.color.set(tint);
    await this.run(1.9, (t, seconds) => {
      fires.forEach((fire, i) => {
        fire.material.uniforms.uAge.value = clamp01(t * 1.12 - i * 0.05);
        fire.quaternion.copy(this.camera.quaternion);
      });
      shock.material.uniforms.uAge.value = clamp01(t * 1.7);
      shock.quaternion.copy(this.camera.quaternion);
      this.flash.intensity = size * 130 * Math.exp(-seconds * 3.4);
      for (const { shard, way, spin } of shards) {
        shard.position.copy(at).addScaledVector(way, easeOut(t) * 1.5);
        shard.rotation.set(seconds * spin, seconds * spin * 0.7, 0);
      }
    });
    this.flash.intensity = 0;
    this.scene.remove(...fires, shock, ...shards.map(({ shard }) => shard));
    for (const mesh of [...fires, shock]) mesh.material.dispose();
    card.dispose();
  }

  private stormCloud() {
    const count = this.options.light ? 420 : 1100;
    const random = seeded(this.stop + 11);
    const start = Array.from({ length: count }, () => new THREE.Vector3((random() - 0.5) * 34, (random() - 0.5) * 18, -120 - random() * 90));
    const points = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const hot = random();
      colors.set([0.7 + hot, 0.25 + hot * 0.45, 1.7 + hot], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const cloud = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ size: 0.62, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, map: softDot() }),
    );
    cloud.frustumCulled = false;
    return {
      points: cloud,
      move(t: number) {
        start.forEach((at, i) => {
          const z = at.z + t * 250;
          // Flow around the ship instead of through it.
          const near = Math.exp(-((z / 11) ** 2));
          const off = Math.hypot(at.x / 7.4, at.y / 3.8) || 0.01;
          const push = off < 1.15 ? 1 + near * (1.15 / off - 1) : 1;
          points.set([at.x * push, at.y * push, z], i * 3);
        });
        geometry.attributes.position.needsUpdate = true;
      },
    };
  }

  // ---------- Every frame ----------

  /** `covered` is how much of the bottom of the picture lies under the question panel. */
  resize(width: number, height: number, covered = 0): void {
    if (!width || !height) return;
    const same = width === this.size.width && height === this.size.height && this.renderer.getPixelRatio() === this.sharpness;
    this.size = { width, height, covered };
    if (same) return;
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, 0, this.lift, width, height);
    this.renderer.setPixelRatio(this.sharpness);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(this.sharpness);
    this.composer.setSize(width, height);
    this.stars.material.uniforms.uScale.value = this.sharpness;
  }
  private lift = 0;
  private size = { width: 0, height: 0, covered: 0 };

  private tick = () => {
    if (this.closed) return;
    this.frame = requestAnimationFrame(this.tick);
    const now = performance.now();
    const passed = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.time += passed;
    this.frames++;
    this.watchSpeed(passed);

    for (const task of [...this.tasks]) {
      const seconds = this.time - task.start;
      const t = clamp01(seconds / task.long);
      task.step(t, seconds);
      if (t >= 1) {
        this.tasks.delete(task);
        task.done();
      }
    }

    const { time } = this;
    const still = this.options.still;
    this.travel += passed * (4 + this.warpNow * 330);
    this.ship.update(time, this.thrust);
    this.ship.group.position.y = still ? 0 : Math.sin(time * 0.7) * 0.12;
    this.ship.group.rotation.x += ((still ? 0 : Math.sin(time * 0.5) * 0.012) - this.ship.group.rotation.x) * 0.04;

    this.stars.material.uniforms.uTime.value = still ? 0 : time;
    this.stars.material.uniforms.uFade.value = 1 - this.warpNow * 0.85;
    this.stars.position.copy(this.camera.position);
    const warping = this.warpNow > 0.002;
    this.warp.visible = this.tunnel.visible = warping;
    if (warping) {
      for (const { uniforms } of [this.warp.material, this.tunnel.material]) {
        uniforms.uTravel.value = this.travel;
        uniforms.uWarp.value = this.warpNow;
      }
    }
    this.scene.backgroundIntensity = 1 - this.warpNow * 0.75;
    if (this.planet) {
      const ball = this.planet.getObjectByName("ball")!;
      ball.rotation.y += passed * 0.006;
      this.planet.visible = this.warpNow < 0.7;
      if (this.planetMaterial) {
        this.planetMaterial.uniforms.uTime.value = time;
        ball.updateMatrixWorld();
        this.planetMaterial.uniforms.uSpin.value.setFromMatrix4(ball.matrixWorld);
      }
    }
    if (this.rocks[0].visible) {
      const place = new THREE.Object3D();
      for (const { mesh, index, at, size, axis, speed } of this.rockSpin) {
        place.position.copy(at);
        place.position.z = ((at.z + this.travel * 0.5 + 215) % 230) - 215;
        // Keep the lane in front of the camera clear.
        place.quaternion.setFromAxisAngle(axis, time * speed);
        place.scale.setScalar(this.warpNow > 0.3 ? 0.0001 : size);
        place.updateMatrix();
        mesh.setMatrixAt(index, place.matrix);
      }
      for (const mesh of this.rocks) mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.target?.visible) {
      this.target.position.y = 4.6 + (still ? 0 : Math.sin(time * 1.1) * 0.35);
      this.reticle.position.copy(this.target.position);
      this.reticle.quaternion.copy(this.camera.quaternion);
      this.reticle.rotateZ(still ? 0 : time * 0.35);
      if (this.target === this.boulder) this.boulder.rotation.set(time * 0.13, time * 0.2, 0);
      else {
        this.drone.lookAt(0, 0, 0);
        const spinner = this.drone.getObjectByName("spinner");
        if (spinner) spinner.rotation.z = time * 1.7;
      }
    }
    const wheel = this.station.getObjectByName("wheel");
    if (wheel) wheel.rotation.z = time * 0.08;

    const shield = this.shield.material.uniforms;
    shield.uLevel.value += (this.shieldWanted - shield.uLevel.value) * Math.min(1, passed * 9);
    shield.uHitAge.value += passed;
    shield.uTime.value = time;
    this.shield.visible = shield.uLevel.value > 0.01;

    // The camera glides to where it should be, drifts a little, and follows the pointer.
    const follow = 1 - Math.exp(-passed * 2.6);
    // A tall or narrow picture needs the camera farther back to fit the ship in.
    const back = this.camera.aspect < 1.25 ? 1 + (1.25 - this.camera.aspect) * 0.75 : 1;
    const want = this.cameraWant.clone().multiplyScalar(back);
    if (!still) want.add(new THREE.Vector3(Math.sin(time * 0.21) * 0.7 + this.pointer.x * 1.1, Math.cos(time * 0.17) * 0.35 - this.pointer.y * 0.7, 0));
    this.camera.position.lerp(want, follow);
    this.lookAt.lerp(this.lookWant, follow);
    this.camera.lookAt(this.lookAt);
    this.shake = Math.max(0, this.shake - passed * 1.5);
    if (this.shake > 0 && !still) {
      const much = this.shake ** 2 * 0.28;
      this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * much, (Math.random() - 0.5) * much, 0));
      this.camera.rotation.z += (Math.random() - 0.5) * much * 0.06;
    }
    // Slide the picture up as the question panel grows, so the ship stays in sight.
    const { width, height, covered } = this.size;
    const lift = Math.min(covered, height * 0.5) * 0.46;
    if (Math.abs(lift - this.lift) > 0.5) {
      this.lift += (lift - this.lift) * Math.min(1, passed * 5);
      this.camera.setViewOffset(width, height, 0, this.lift, width, height);
    }
    const lens = 42 + this.warpNow * 34;
    if (Math.abs(this.camera.fov - lens) > 0.05) {
      this.camera.fov = lens;
      this.camera.updateProjectionMatrix();
    }
    this.grade.uniforms.uFringe.value = 0.004 + this.warpNow * 0.09 + this.shake * 0.03;
    this.grade.uniforms.uTime.value = time % 10;
    if (this.quality > 0) this.composer.render();
    else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  /** Slow device: draw fewer pixels first, then give up the glow. */
  private watchSpeed(passed: number) {
    if (this.frames < 40) return;
    this.slow = this.slow * 0.96 + passed * 0.04;
    if (this.slow < 0.036 || this.frames % 45 !== 0) return;
    if (this.quality === 2) {
      this.quality = 1;
      this.sharpness = Math.min(this.sharpness, 1);
    } else if (this.quality === 1 && this.sharpness > 0.7) this.sharpness = 0.7;
    else if (this.quality === 1) this.quality = 0;
    else return;
    this.slow = 0;
    this.renderer.shadowMap.enabled = false;
    this.resize(this.size.width, this.size.height, this.size.covered);
  }

  dispose(): void {
    this.closed = true;
    cancelAnimationFrame(this.frame);
    this.renderer.domElement.removeEventListener("pointermove", this.onPointer);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.onLost);
    for (const task of this.tasks) task.done();
    this.tasks.clear();
    this.scene.traverse((item) => dispose(item));
    for (const item of [this.drone, this.boulder, this.station, this.reticle]) dispose(item);
    this.gritMap?.dispose();
    for (const map of Object.values(this.maps)) map.dispose();
    for (const bake of this.planetBakes) bake.dispose();
    this.skyCube?.dispose();
    this.skyLight?.dispose();
    this.bakery.dispose();
    glsl.noiseTable().dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}

let dot: THREE.CanvasTexture | null = null;
function softDot(): THREE.CanvasTexture {
  if (dot) return dot;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ink = canvas.getContext("2d")!;
  const shade = ink.createRadialGradient(32, 32, 0, 32, 32, 32);
  shade.addColorStop(0, "rgba(255,255,255,1)");
  shade.addColorStop(0.35, "rgba(255,255,255,.35)");
  shade.addColorStop(1, "rgba(255,255,255,0)");
  ink.fillStyle = shade;
  ink.fillRect(0, 0, 64, 64);
  dot = new THREE.CanvasTexture(canvas);
  return dot;
}

function dispose(root: THREE.Object3D): void {
  root.traverse((item) => {
    const { geometry, material } = item as Partial<THREE.Mesh>;
    geometry?.dispose();
    for (const one of Array.isArray(material) ? material : material ? [material] : []) one.dispose();
  });
}
