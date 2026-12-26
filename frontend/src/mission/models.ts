// Everything solid in the mission: the captain's ship, drones, the station, rocks.
// All of it is shaped here from numbers, so nothing has to be downloaded.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { seeded, type Random } from "./questions";
import { FLAME_FRAGMENT, FLAME_VERTEX, noiseTable } from "./shaders";

export interface PanelMaps {
  color: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
}

/** Metal plates: seams, slightly different grays, small hatches and rivets. */
export function panelMaps(seed: number, size: number): PanelMaps {
  const random = seeded(seed);
  const sheet = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    return canvas.getContext("2d")!;
  };
  const [color, rough, bump] = [sheet(), sheet(), sheet()];
  color.fillStyle = "#d3d8de";
  rough.fillStyle = "#7c7c7c";
  bump.fillStyle = "#909090";
  for (const layer of [color, rough, bump]) layer.fillRect(0, 0, size, size);
  const split = (x: number, y: number, w: number, h: number, depth: number) => {
    if (depth > 0 && Math.max(w, h) > size / 22) {
      const cut = 0.3 + random() * 0.4;
      if (w > h) {
        split(x, y, w * cut, h, depth - 1);
        split(x + w * cut, y, w * (1 - cut), h, depth - 1);
      } else {
        split(x, y, w, h * cut, depth - 1);
        split(x, y + h * cut, w, h * (1 - cut), depth - 1);
      }
      return;
    }
    const shade = 206 + Math.floor(random() * 30);
    const dark = random() < 0.045;
    color.fillStyle = dark ? `rgb(${shade - 95},${shade - 88},${shade - 78})` : `rgb(${shade},${shade + 3},${shade + 8})`;
    color.fillRect(x, y, w, h);
    rough.fillStyle = `hsl(0 0% ${dark ? 34 : 38 + random() * 26}%)`;
    rough.fillRect(x, y, w, h);
    bump.fillStyle = `hsl(0 0% ${52 + random() * 10}%)`;
    bump.fillRect(x, y, w, h);
    const seam = Math.max(1, size / 700);
    color.strokeStyle = "rgba(34,40,48,.62)";
    bump.strokeStyle = "#1c1c1c";
    rough.strokeStyle = "#b4b4b4";
    for (const layer of [color, rough, bump]) {
      layer.lineWidth = seam;
      layer.strokeRect(x, y, w, h);
    }
    if (random() < 0.3 && w > size / 40 && h > size / 40) {
      const [hx, hy, hw, hh] = [x + w * 0.25, y + h * 0.3, w * 0.35, h * 0.3];
      color.fillStyle = "rgba(46,54,64,.55)";
      color.fillRect(hx, hy, hw, hh);
      bump.fillStyle = "#5a5a5a";
      bump.fillRect(hx, hy, hw, hh);
    }
  };
  split(0, 0, size, size, 8);
  // Streaks of wear along the direction of flight.
  for (let i = 0; i < 260; i++) {
    const [x, y, long] = [random() * size, random() * size, (0.02 + random() * 0.09) * size];
    color.fillStyle = `rgba(${random() < 0.5 ? "20,24,30" : "255,255,255"},${0.03 + random() * 0.05})`;
    color.fillRect(x, y, Math.max(1, size / 900), long);
  }
  const texture = (layer: CanvasRenderingContext2D, isColor = false) => {
    const map = new THREE.CanvasTexture(layer.canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    if (isColor) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  };
  return { color: texture(color, true), rough: texture(rough), bump: texture(bump) };
}

interface Slice {
  z: number;
  w: number;
  h: number;
  y?: number;
  x?: number;
  /** 2 is an ellipse; higher is boxier. */
  square?: number;
}

/** Skin a smooth body over a row of cross-sections. */
export function loft(slices: Slice[], around = 48, repeat = 2): THREE.BufferGeometry {
  const [points, uvs, indices]: [number[], number[], number[]] = [[], [], []];
  const power = (value: number, n: number) => Math.sign(value) * Math.abs(value) ** (2 / n);
  slices.forEach(({ z, w, h, y = 0, x = 0, square = 2.4 }) => {
    for (let i = 0; i <= around; i++) {
      const angle = (i / around) * Math.PI * 2;
      points.push(x + w * power(Math.cos(angle), square), y + h * power(Math.sin(angle), square), z);
      uvs.push((i / around) * repeat, z * 0.13);
    }
  });
  const row = around + 1;
  for (let s = 0; s < slices.length - 1; s++)
    for (let i = 0; i < around; i++) {
      const a = s * row + i;
      indices.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Join the lighting across the seam where the loop closes.
  const normals = geometry.getAttribute("normal");
  for (let s = 0; s < slices.length; s++) {
    const [first, last] = [s * row, s * row + around];
    const n = new THREE.Vector3().fromBufferAttribute(normals, first).add(new THREE.Vector3().fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, n.x, n.y, n.z);
    normals.setXYZ(last, n.x, n.y, n.z);
  }
  return geometry;
}

/** Fill in extra slices along a smooth curve, so the body has no corners. */
function smooth(slices: Slice[], steps = 7): Slice[] {
  const out: Slice[] = [];
  const at = (i: number) => slices[Math.max(0, Math.min(slices.length - 1, i))];
  const blend = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < slices.length - 1; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const mix = (key: "w" | "h" | "y" | "x" | "square", empty: number) =>
        blend(at(i - 1)[key] ?? empty, at(i)[key] ?? empty, at(i + 1)[key] ?? empty, at(i + 2)[key] ?? empty, t);
      out.push({
        z: at(i).z + (at(i + 1).z - at(i).z) * t,
        w: Math.max(0.002, mix("w", 0)),
        h: Math.max(0.002, mix("h", 0)),
        y: mix("y", 0),
        x: mix("x", 0),
        square: Math.max(1.8, mix("square", 2.4)),
      });
    }
  out.push(slices[slices.length - 1]);
  return out;
}

const glow = (color: number, strength: number) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) });

function flame(length: number, radius: number, tint: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const geometry = new THREE.ConeGeometry(radius, length, 28, 12, true);
  // The wide end sits in the nozzle and the point trails behind the ship.
  geometry.translate(0, length / 2, 0);
  geometry.rotateX(Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: FLAME_VERTEX,
    fragmentShader: FLAME_FRAGMENT,
    uniforms: { uNoise: { value: noiseTable() }, uTime: { value: 0 }, uPower: { value: 1 }, uTint: { value: new THREE.Color(tint) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geometry, material);
}

export interface Ship {
  group: THREE.Group;
  /** Where shots leave the ship. */
  muzzle: THREE.Vector3;
  update(time: number, thrust: number): void;
  setPlating(gold: boolean): void;
}

/** The Meridian: a long-range explorer with swept wings and three engines. Nose toward -z. */
export function buildShip(maps: PanelMaps): Ship {
  const group = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xf4f7fb,
    map: maps.color,
    roughnessMap: maps.rough,
    bumpMap: maps.bump,
    bumpScale: 0.9,
    metalness: 0.42,
    roughness: 0.72,
    clearcoat: 0.45,
    clearcoatRoughness: 0.32,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22272f, map: maps.color, bumpMap: maps.bump, bumpScale: 1, metalness: 0.8, roughness: 0.42 });
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x1d5fae, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Main body
  add(
    loft(
      smooth([
        { z: -7.6, w: 0.03, h: 0.02, y: -0.16 },
        { z: -7.0, w: 0.3, h: 0.13, y: -0.14 },
        { z: -5.4, w: 0.66, h: 0.32, y: -0.06, square: 2.6 },
        { z: -3.2, w: 0.92, h: 0.55, y: 0.04, square: 2.8 },
        { z: -0.6, w: 1.12, h: 0.66, y: 0.06, square: 3.1 },
        { z: 2.2, w: 1.2, h: 0.68, y: 0.05, square: 3.3 },
        { z: 4.4, w: 0.98, h: 0.58, y: 0.04, square: 3 },
        { z: 5.3, w: 0.74, h: 0.46, y: 0.02, square: 2.6 },
      ]),
      64,
      3,
    ),
    skin,
  );
  // A darker keel, and a raised spine along the back
  add(
    loft(
      smooth([
        { z: -5.2, w: 0.05, h: 0.03, y: -0.34 },
        { z: -3.4, w: 0.42, h: 0.2, y: -0.46, square: 3 },
        { z: 0.5, w: 0.6, h: 0.26, y: -0.56, square: 3.4 },
        { z: 3.6, w: 0.5, h: 0.2, y: -0.5, square: 3 },
        { z: 4.8, w: 0.06, h: 0.04, y: -0.4 },
      ]),
      40,
      2,
    ),
    dark,
  );
  add(
    loft(
      smooth([
        { z: -2.1, w: 0.12, h: 0.05, y: 0.62 },
        { z: -1.2, w: 0.36, h: 0.2, y: 0.7, square: 3 },
        { z: 1.6, w: 0.4, h: 0.26, y: 0.76, square: 3.4 },
        { z: 4.2, w: 0.3, h: 0.24, y: 0.66, square: 3 },
        { z: 5.0, w: 0.14, h: 0.1, y: 0.5 },
      ]),
      36,
      1.5,
    ),
    dark,
  );
  // Cockpit glass
  add(
    loft(
      smooth([
        { z: -4.9, w: 0.03, h: 0.02, y: 0.24 },
        { z: -4.2, w: 0.34, h: 0.2, y: 0.36, square: 2.2 },
        { z: -3.2, w: 0.46, h: 0.3, y: 0.46, square: 2.3 },
        { z: -2.2, w: 0.38, h: 0.24, y: 0.56, square: 2.5 },
        { z: -1.6, w: 0.1, h: 0.08, y: 0.62 },
      ]),
      40,
      1,
    ),
    new THREE.MeshPhysicalMaterial({
      color: 0x05080f,
      metalness: 0.2,
      roughness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      iridescence: 0.8,
      iridescenceIOR: 1.6,
      envMapIntensity: 1.9,
    }),
  );
  for (const z of [-4.0, -3.2, -2.45]) {
    const frame = add(new THREE.TorusGeometry(0.47, 0.018, 8, 32, Math.PI), dark);
    frame.position.set(0, 0.44 + (z + 3.2) * 0.1, z);
    frame.scale.set(z < -3.5 ? 0.82 : z > -2.6 ? 0.9 : 1.01, z < -3.5 ? 0.5 : 0.7, 1);
  }

  // Wings: a swept outline given thickness
  const outline = new THREE.Shape();
  outline.moveTo(0.7, -2.4);
  outline.lineTo(1.7, -0.9);
  outline.lineTo(5.3, 2.7);
  outline.lineTo(5.5, 4.3);
  outline.lineTo(4.3, 3.8);
  outline.lineTo(2.4, 3.9);
  outline.lineTo(0.7, 4.3);
  outline.closePath();
  const wing = new THREE.ExtrudeGeometry(outline, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.16, bevelSegments: 5, steps: 1 });
  wing.rotateX(Math.PI / 2);
  const wingUv = wing.getAttribute("uv");
  for (let i = 0; i < wingUv.count; i++) wingUv.setXY(i, wingUv.getX(i) * 0.22, wingUv.getY(i) * 0.22);
  const stripe = new THREE.Shape();
  stripe.moveTo(2.4, 0.15);
  stripe.lineTo(5.05, 2.8);
  stripe.lineTo(5.1, 3.25);
  stripe.lineTo(2.4, 0.62);
  stripe.closePath();
  const stripeShape = new THREE.ExtrudeGeometry(stripe, { depth: 0.31, bevelEnabled: false });
  stripeShape.rotateX(Math.PI / 2);
  const cyan = glow(0x54d8ff, 3.2);
  const flames: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  const blinkers: THREE.Mesh[] = [];
  const nozzle = (parent: THREE.Object3D, x: number, y: number, z: number, radius: number, length: number) => {
    const ring = add(new THREE.CylinderGeometry(radius * 0.9, radius * 1.12, 0.62, 40, 1, true), dark, parent);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y, z);
    (ring.material as THREE.Material).side = THREE.DoubleSide;
    const lip = add(new THREE.TorusGeometry(radius * 1.05, radius * 0.09, 12, 44), trim, parent);
    lip.position.set(x, y, z + 0.3);
    const hot = add(new THREE.CircleGeometry(radius * 0.88, 36), glow(0x8fdcff, 1.7), parent);
    hot.position.set(x, y, z + 0.02);
    const fire = flame(length, radius * 0.92, 0x2f8dff);
    fire.position.set(x, y, z + 0.12);
    parent.add(fire);
    flames.push(fire);
  };
  for (const side of [1, -1]) {
    const half = new THREE.Group();
    half.scale.x = side;
    group.add(half);
    const plane = add(wing, skin, half);
    plane.position.y = 0.06;
    plane.rotation.z = -0.055;
    const paint = add(stripeShape, trim, half);
    paint.position.y = 0.165;
    paint.rotation.z = -0.055;
    // Engine pod under the wing root
    add(
      loft(
        smooth([
          { z: -1.5, w: 0.1, h: 0.08, x: 2.15, y: -0.1 },
          { z: -0.9, w: 0.4, h: 0.36, x: 2.15, y: -0.1 },
          { z: 0.8, w: 0.58, h: 0.52, x: 2.15, y: -0.08, square: 2.5 },
          { z: 3.4, w: 0.6, h: 0.54, x: 2.15, y: -0.08, square: 2.4 },
          { z: 4.6, w: 0.5, h: 0.46, x: 2.15, y: -0.08 },
        ]),
        44,
        2,
      ),
      skin,
      half,
    );
    const intake = add(new THREE.TorusGeometry(0.33, 0.055, 14, 40), trim, half);
    intake.position.set(2.15, -0.1, -0.98);
    const mouth = add(new THREE.CircleGeometry(0.31, 32), glow(0x1f6dff, 0.9), half);
    mouth.position.set(2.15, -0.1, -1.0);
    mouth.rotation.y = Math.PI;
    nozzle(half, 2.15, -0.08, 4.75, 0.48, 5.2);
    // Upright fin at the wing tip, with a light on top
    const fin = add(
      loft(
        smooth([
          { z: 2.5, w: 0.02, h: 0.05, x: 5.35, y: -0.1 },
          { z: 3.2, w: 0.075, h: 0.34, x: 5.38, y: 0.1 },
          { z: 4.3, w: 0.07, h: 0.72, x: 5.42, y: 0.42 },
          { z: 4.9, w: 0.02, h: 0.42, x: 5.44, y: 0.76 },
        ]),
        24,
        1,
      ),
      trim,
      half,
    );
    fin.rotation.z = -0.03;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), glow(side > 0 ? 0x3cff7a : 0xff3b3b, 4));
    lamp.position.set(5.42, 1.16, 4.7);
    half.add(lamp);
    blinkers.push(lamp);
    // Cannon, side light strips, small windows
    const barrel = add(new THREE.CylinderGeometry(0.05, 0.075, 2.3, 16), dark, half);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(3.35, -0.1, 0.1);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 3.3), cyan);
    strip.position.set(1.18, 0.12, 0.8);
    half.add(strip);
    for (let i = 0; i < 9; i++) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.13), glow(0xffd9a0, i % 4 === 1 ? 0.4 : 2.1));
      pane.position.set(1.02 + i * 0.012, 0.36 - i * 0.002, -1.9 + i * 0.27);
      pane.rotation.z = 0.35;
      half.add(pane);
    }
  }
  nozzle(group, 0, 0.02, 5.4, 0.42, 6.4);

  // Machinery on the spine
  const random = seeded(5);
  const parts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dark, 46);
  const place = new THREE.Matrix4();
  for (let i = 0; i < parts.count; i++)
    parts.setMatrixAt(
      i,
      place.compose(
        new THREE.Vector3((random() - 0.5) * 0.52, 0.93 + random() * 0.08, -0.7 + random() * 4.4),
        new THREE.Quaternion(),
        new THREE.Vector3(0.05 + random() * 0.14, 0.05 + random() * 0.13, 0.1 + random() * 0.36),
      ),
    );
  group.add(parts);
  const mast = add(new THREE.CylinderGeometry(0.012, 0.02, 0.9, 8), dark);
  mast.position.set(0, 1.4, 2.9);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), glow(0xffffff, 5));
  beacon.position.set(0, 1.86, 2.9);
  group.add(beacon);
  blinkers.push(beacon);

  return {
    group,
    muzzle: new THREE.Vector3(0, -0.35, -7.4),
    update(time, thrust) {
      for (const [i, fire] of flames.entries()) {
        fire.material.uniforms.uTime.value = time + i * 3.1;
        fire.material.uniforms.uPower.value = 0.35 + thrust * 0.9;
        fire.scale.set(1, 1, 0.45 + thrust * 1.05);
      }
      for (const [i, lamp] of blinkers.entries()) lamp.visible = (time * 0.8 + i * 0.31) % 1 < 0.42;
    },
    setPlating(gold) {
      skin.color.set(gold ? 0xffc65c : 0xf4f7fb);
      skin.metalness = gold ? 0.92 : 0.42;
      skin.roughness = gold ? 0.5 : 0.72;
    },
  };
}

/** An uncrewed raider drone: a faceted core, spinning blades and one red eye. */
export function buildDrone(maps: PanelMaps): THREE.Group {
  const drone = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: 0x3a3f49, map: maps.color, bumpMap: maps.bump, bumpScale: 2, metalness: 0.85, roughness: 0.38, clearcoat: 0.4, flatShading: true });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), shell);
  core.scale.set(1, 0.72, 1.25);
  drone.add(core);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), glow(0xff2a1c, 5.5));
  eye.position.z = 1.28;
  drone.add(eye);
  const socket = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.09, 12, 32), shell);
  socket.position.z = 1.24;
  drone.add(socket);
  const spinner = new THREE.Group();
  spinner.name = "spinner";
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(loft([{ z: -0.5, w: 0.05, h: 0.05, y: 2.5 }, { z: 0, w: 0.1, h: 1.25, y: 1.95 }, { z: 0.9, w: 0.04, h: 0.6, y: 2.6 }], 16, 1), shell);
    arm.add(blade);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), glow(0xff5a2a, 2.6));
    tip.position.set(0, 2.3, 0.35);
    arm.add(tip);
    spinner.add(arm);
  }
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.07, 10, 72), shell);
  spinner.add(hoop);
  drone.add(spinner);
  return drone;
}

/** A trading station: a big turning wheel with lit windows, around a central tower. */
export function buildStation(maps: PanelMaps): THREE.Group {
  const station = new THREE.Group();
  const hull = new THREE.MeshPhysicalMaterial({ color: 0xc9ced6, map: maps.color, bumpMap: maps.bump, bumpScale: 1.4, roughnessMap: maps.rough, metalness: 0.6, roughness: 0.7 });
  const wheel = new THREE.Group();
  wheel.name = "wheel";
  const rim = new THREE.TorusGeometry(9, 1.05, 24, 160);
  const rimUv = rim.getAttribute("uv");
  for (let i = 0; i < rimUv.count; i++) rimUv.setXY(i, rimUv.getX(i) * 14, rimUv.getY(i) * 2);
  wheel.add(new THREE.Mesh(rim, hull));
  const random = seeded(77);
  const panes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.13, 0.05), glow(0xffdca6, 2.6), 300);
  const place = new THREE.Object3D();
  for (let i = 0; i < panes.count; i++) {
    const around = (Math.floor(random() * 150) / 150) * Math.PI * 2;
    const row = (Math.floor(random() * 3) - 1) * 0.34;
    const front = random() < 0.5 ? 1 : -1;
    place.position.set(Math.cos(around) * (9 + row), Math.sin(around) * (9 + row), front * Math.sqrt(1.12 - row * row));
    place.rotation.set(0, 0, around + Math.PI / 2);
    place.updateMatrix();
    panes.setMatrixAt(i, place.matrix);
  }
  wheel.add(panes);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 16.4, 20), hull);
    spoke.rotation.z = (i / 4) * Math.PI;
    wheel.add(spoke);
  }
  station.add(wheel);
  const tower = new THREE.Mesh(
    loft(smooth([{ z: -6.5, w: 0.1, h: 0.1 }, { z: -5.6, w: 1.2, h: 1.2, square: 2 }, { z: -2, w: 1.7, h: 1.7, square: 2 }, { z: 2.4, w: 1.9, h: 1.9, square: 2 }, { z: 5, w: 1.1, h: 1.1, square: 2 }, { z: 6.6, w: 0.7, h: 0.7, square: 2 }]), 48, 3),
    hull,
  );
  station.add(tower);
  const dock = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.12, 14, 56), glow(0x4fd6ff, 3));
  dock.position.z = 6.7;
  station.add(dock);
  // Solar wings
  const cells = document.createElement("canvas");
  cells.width = cells.height = 256;
  const ink = cells.getContext("2d")!;
  ink.fillStyle = "#07142e";
  ink.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      ink.fillStyle = `hsl(${216 + ((x * 7 + y * 3) % 5) * 3} 72% ${17 + ((x + y * 5) % 4) * 2.5}%)`;
      ink.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
    }
  const solar = new THREE.CanvasTexture(cells);
  solar.colorSpace = THREE.SRGBColorSpace;
  solar.wrapS = solar.wrapT = THREE.RepeatWrapping;
  solar.repeat.set(3, 1);
  const panel = new THREE.MeshPhysicalMaterial({ map: solar, metalness: 0.4, roughness: 0.18, clearcoat: 1, side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 10), hull);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(side * 4, 0, -5);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.06, 2.6), panel);
    sail.position.set(side * 10, 0, -5);
    sail.rotation.x = 0.5;
    station.add(boom, sail);
  }
  return station;
}

/** A glowing cargo pod. */
export function buildPod(maps: PanelMaps): THREE.Group {
  const pod = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: 0xdf8a2b, map: maps.color, bumpMap: maps.bump, metalness: 0.45, roughness: 0.5 }),
  );
  body.rotation.x = Math.PI / 2;
  pod.add(body);
  for (const z of [-0.36, 0.36]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 6), glow(0x66e2ff, 3));
    band.position.z = z;
    band.rotation.z = Math.PI / 6;
    pod.add(band);
  }
  return pod;
}

/** Brackets and a ring that show what the ship is aiming at. Always faces the camera. */
export function buildReticle(): THREE.Group {
  const reticle = new THREE.Group();
  const line = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.5, 2.2), transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const arc = new THREE.Mesh(new THREE.RingGeometry(1, 1.035, 24, 1, (i * Math.PI) / 2 + 0.35, Math.PI / 2 - 0.7), line);
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.028), line);
    tick.position.set(Math.cos((i * Math.PI) / 2) * 1.12, Math.sin((i * Math.PI) / 2) * 1.12, 0);
    tick.rotation.z = (i * Math.PI) / 2;
    reticle.add(arc, tick);
  }
  reticle.renderOrder = 5;
  return reticle;
}

/** A lumpy rock with dents. */
export function rockGeometry(random: Random, detail: number): THREE.BufferGeometry {
  // Share corners between faces, so light rolls smoothly over the surface.
  const faces = new THREE.IcosahedronGeometry(1, detail);
  faces.deleteAttribute("normal");
  faces.deleteAttribute("uv");
  const geometry = mergeVertices(faces, 1e-4);
  const points = geometry.getAttribute("position");
  const waves = Array.from({ length: 10 }, (_, i) => ({
    way: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
    often: 0.7 + i * 0.85,
    shift: random() * 9,
    size: 0.2 / (1 + i * 1.25),
  }));
  const dents = Array.from({ length: 11 }, () => ({
    at: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
    wide: 0.14 + random() ** 2 * 0.5,
  }));
  const p = new THREE.Vector3();
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i).normalize();
    let r = 1;
    for (const { way, often, shift, size } of waves) r += Math.sin(p.dot(way) * often * 3 + shift) * size;
    for (const { at, wide } of dents) {
      const near = p.distanceTo(at) / wide;
      if (near < 1.25) r += near < 1 ? -0.2 * wide * (1 - near * near) * 2 : 0.05 * wide;
    }
    p.multiplyScalar(r);
    points.setXYZ(i, p.x, p.y * 0.86, p.z);
  }
  // Simple wrap-around coordinates, for the fine surface texture.
  const uv = new Float32Array(points.count * 2);
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i);
    uv.set([(p.x + p.z * 0.6) * 1.3, (p.y - p.z * 0.4) * 1.3], i * 2);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}
