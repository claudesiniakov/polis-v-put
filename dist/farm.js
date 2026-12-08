import * as T from "./vendor/three.module.js";
import { goatLift } from "./round.js";

const CHUNK = 38;
const eye = 1.65;
const geometry = {
  box: new T.BoxGeometry(1, 1, 1),
  plane: new T.PlaneGeometry(1, 1),
  sphere: new T.SphereGeometry(1, 14, 10),
  wool: new T.IcosahedronGeometry(1, 2),
  fir: new T.ConeGeometry(1, 1, 9),
  cylinder: new T.CylinderGeometry(1, 1, 1, 9)
};
const matte = color => new T.MeshStandardMaterial({ color, roughness: .88 });
const paint = color => new T.MeshBasicMaterial({ color });
const color = {
  white: matte(0xeaf5f1), snow: matte(0xe1eeee), ridge: matte(0xd0e5e9),
  pine: matte(0x326e60), pineDark: matte(0x25564e), pineLight: matte(0x467c65),
  wood: matte(0x6a483d), bark: matte(0x79564a), fence: matte(0xa48663),
  barn: matte(0xaa5e49), barnShadow: matte(0x864939), trim: matte(0xf1d1ac),
  roof: matte(0x3e5653), window: matte(0x456269), lamps: paint(0xffdf8c),
  silo: matte(0xa0b2aa), hay: matte(0xbb9a63), seed: matte(0x8e704c),
  hoof: matte(0x3a3430), eye: paint(0x211c1a), highlight: paint(0xfff9ec),
  pink: matte(0xd4937f), horn: matte(0xa9906d)
};
const coats = [
  [matte(0xe8c69d), matte(0xbe845e), matte(0xf8e3c2)],
  [matte(0xefeee1), matte(0xc8bab0), matte(0xfff2d9)],
  [matte(0x6b6660), matte(0x484644), matte(0xb9a892)],
  [matte(0xb67c58), matte(0x8d573f), matte(0xffe6bf)]
];
const dummy = new T.Object3D();

function randomFrom(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function scaled(parent, shape, material, x, y, z, w, h, d) {
  const mesh = new T.Mesh(shape, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

function canvasMap(width, height, paintCanvas) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paintCanvas(canvas.getContext("2d"), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function pathMaterial() {
  const map = canvasMap(256, 512, (g, w, h) => {
    const random = randomFrom(971);
    const across = g.createLinearGradient(0, 0, w, 0);
    across.addColorStop(0, "#e1eeee");
    across.addColorStop(.13, "#c8dcd9");
    across.addColorStop(.38, "#c6cfc0");
    across.addColorStop(.50, "#d5d9c9");
    across.addColorStop(.72, "#becac0");
    across.addColorStop(.89, "#ccded9");
    across.addColorStop(1, "#e1eeee");
    g.fillStyle = across;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i += 1) {
      g.fillStyle = random() < .5 ? "#55717921" : "#f7fffd67";
      g.fillRect(13 + random() * (w - 26), random() * h, 1 + random() * 3, 1 + random() * 5);
    }
    for (let i = 0; i < 36; i += 1) {
      const row = Math.floor(i / 2);
      g.fillStyle = "#78989440";
      g.beginPath();
      g.ellipse(108 + (i % 2) * 28 + random() * 7, row * 28 + (i % 2) * 9, 3.2, 6, .13, 0, Math.PI * 2);
      g.fill();
    }
  });
  map.wrapT = T.RepeatWrapping;
  map.repeat.y = 4;
  return new T.MeshStandardMaterial({ map, roughness: .98 });
}

function makeShadow() {
  const map = canvasMap(64, 64, (g, w, h) => {
    const shadow = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    shadow.addColorStop(0, "#25485375");
    shadow.addColorStop(.5, "#3b60765e");
    shadow.addColorStop(1, "#3b607600");
    g.fillStyle = shadow;
    g.fillRect(0, 0, w, h);
  });
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
}

function chunkContent(index, path, shadowMaterial) {
  const root = new T.Group();
  root.position.z = -index * CHUNK;
  const road = scaled(root, geometry.plane, path, 0, .009, -CHUNK * .5, 8.6, CHUNK, 1);
  road.rotation.x = -Math.PI / 2;
  const random = randomFrom(index * 13997 + 60093);
  const batches = new Map();

  function batch(shape, material, x, y, z, w, h, d, ry = 0, rz = 0) {
    if (!batches.has(shape)) batches.set(shape, new Map());
    const materials = batches.get(shape);
    if (!materials.has(material)) materials.set(material, []);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, rz);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    materials.get(material).push(dummy.matrix.clone());
  }

  function box(material, x, y, z, w, h, d, ry, rz) {
    batch(geometry.box, material, x, y, z, w, h, d, ry, rz);
  }
  function snow(x, z, w, h, d) {
    batch(geometry.wool, color.snow, x, -.015, z, w, h, d);
  }
  function shadow(x, z, w, d) {
    const mesh = scaled(root, geometry.plane, shadowMaterial, x, .018, z, w, d, 1);
    mesh.rotation.x = -Math.PI / 2;
  }
  function tree(x, z, height, type = 0) {
    const radius = height * .255;
    const ry = random() * Math.PI;
    batch(geometry.cylinder, color.bark, x, height * .22, z, height * .047, height * .44, height * .047);
    for (let layer = 0; layer < 4; layer += 1) {
      const top = 1 - .155 * layer;
      const width = radius * top;
      const y = height * (.38 + layer * .15);
      const pine = [color.pine, color.pineDark, color.pineLight][(layer + type) % 3];
      batch(geometry.fir, pine, x, y, z, width, height * .44, width, ry + layer * .12);
      if (layer !== 1 || type !== 1) {
        batch(geometry.fir, color.snow, x - .07, y + height * .108, z + .08,
          width * .75, height * .275, width * .75, ry + layer * .12);
      }
    }
    if (Math.abs(x) < 14) shadow(x + .86, z + .35, radius * 2.85, radius * 2.15);
  }

  function fence(side, from, to) {
    const x = side * 6.2;
    for (let z = from; z > to; z -= 2.65) {
      box(color.fence, x, .53, z, .19, 1.15, .20);
      box(color.white, x, 1.12, z, .27, .11, .26);
      if (z - 2.65 <= to || Math.floor(-z) % 7 === 0) continue;
      for (const y of [.46, .78]) box(color.wood, x, y, z - 1.325, .11, .12, 2.72);
    }
  }

  function barn(side, z) {
    const x = side * 12.5;
    const wall = side * 8.68;
    box(color.barn, x, 2.35, z, 7.6, 4.7, 9.6);
    box(color.trim, x, .16, z, 7.73, .32, 9.82);
    for (const distance of [-4.62, 4.62]) box(color.trim, wall, 2.26, z + distance, .18, 4.54, .24);
    for (let lane = -4.1; lane < 4.5; lane += .48) box(color.barnShadow, wall, 2.32, z + lane, .035, 4.5, .045);
    for (const offset of [-2.0, 2.0]) {
      box(color.roof, x + offset, 5.26, z, 4.8, .25, 10.3, 0, offset === -2 ? .53 : -.53);
      box(color.snow, x + offset, 5.43, z, 4.8, .18, 10.42, 0, offset === -2 ? .53 : -.53);
    }
    box(color.trim, wall - side * .06, 1.36, z, .17, 2.58, 2.35);
    box(color.wood, wall - side * .16, 1.36, z, .10, 2.29, 2.08);
    box(color.trim, wall - side * .22, 1.34, z, .06, .105, 2.02);
    for (const offset of [-2.94, 2.94]) {
      box(color.trim, wall - side * .085, 2.63, z + offset, .18, 1.19, 1.18);
      box(color.window, wall - side * .2, 2.63, z + offset, .11, .99, .98);
      box(color.trim, wall - side * .265, 2.63, z + offset, .08, .075, .98);
      box(color.trim, wall - side * .265, 2.63, z + offset, .08, .99, .075);
    }
    box(color.lamps, wall - side * .25, 3.18, z, .13, .32, .25);
    for (const offset of [-4.9, 4.9]) {
      batch(geometry.fir, color.barn, x, 4.96, z + offset, 3.7, 2.05, .26, 0);
    }
    shadow(x - side, z + .8, 10, 13);
    const silo = x + side * 6;
    batch(geometry.cylinder, color.silo, silo, 3.35, z - 4.7, 1.8, 6.7, 1.8);
    batch(geometry.wool, color.white, silo, 6.62, z - 4.7, 1.86, 1.25, 1.86);
  }

  for (const side of [-1, 1]) {
    const farm = index % 4 === 0 || index % 4 === 1;
    if (farm) {
      fence(side, -2 - random() * 1.4, -35);
      if (side > 0) barn(side, index % 4 === 0 ? -17 : -28);
      for (let i = 0; i < 4; i += 1) {
        const z = -4 - i * 7.9;
        const x = side * (8.5 + random() * 2.2);
        if (side > 0 && z < -8 && z > -26) continue;
        batch(geometry.cylinder, color.hay, x, .59, z, .71, 1.06, .71, 0, Math.PI / 2);
        batch(geometry.cylinder, color.seed, x + side * .07, .59, z, .59, 1.0, .59, 0, Math.PI / 2);
        snow(x, z, 1.1, .17, 1.0);
      }
    }
    for (let i = 0; i < (farm ? 11 : 17); i += 1) {
      const x = side * ((farm ? 12 : 7.7) + random() * 29);
      const z = -1 - random() * 35;
      if (farm && side > 0 && Math.abs(x) < 17 && z < -8 && z > -28) continue;
      tree(x, z, 3.5 + random() * 6.5, i % 3);
    }
    for (let i = 0; i < 10; i += 1) {
      const z = -2 - i * 3.6 + random() * 2.3;
      const x = side * (5.4 + random() * 1.5);
      snow(x, z, .55 + random() * .8, .22 + random() * .42, .8 + random() * 1.35);
    }
  }
  for (const [shape, materials] of batches) {
    for (const [material, matrices] of materials) {
      const mesh = new T.InstancedMesh(shape, material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      root.add(mesh);
    }
  }
  return root;
}

const hornShape = new T.CatmullRomCurve3([
  new T.Vector3(0, 0, 0), new T.Vector3(.025, .14, -.04),
  new T.Vector3(.075, .25, -.115), new T.Vector3(.102, .31, -.197)
]);
const horn = new T.TubeGeometry(hornShape, 8, .043, 6);
const smile = new T.TubeGeometry(new T.CatmullRomCurve3([
  new T.Vector3(-.12, 0, 0), new T.Vector3(-.06, -.036, .026),
  new T.Vector3(.06, -.036, .026), new T.Vector3(.12, 0, 0)
]), 8, .013, 5);

function goatMesh(scene, goat, shadowMaterial) {
  const body = new T.Group();
  const head = new T.Group();
  scene.add(body);
  const [coat, patches, muzzle] = coats[goat.skin];
  const size = goat.kind === "kid" ? .75 : goat.kind === "leader" ? 1.17 : 1;
  body.scale.setScalar(size);
  const shadow = scaled(body, geometry.plane, shadowMaterial, 0, .025, 0, 1.9, 2.32, 1);
  shadow.rotation.x = -Math.PI / 2;
  scaled(body, geometry.wool, coat, 0, .92, -.03, .37, .415, .68);
  scaled(body, geometry.wool, patches, .055, .99, -.31, .346, .355, .395);
  scaled(body, geometry.wool, coat, 0, 1.055, .37, .272, .390, .27).rotation.x = .27;
  const tail = scaled(body, geometry.sphere, muzzle, 0, 1.195, -.65, .072, .099, .17);
  tail.rotation.x = .50;
  const feet = [];
  for (const x of [-.21, .21]) {
    for (const z of [-.38, .36]) {
      const joint = new T.Group();
      body.add(joint);
      joint.position.set(x, .685, z);
      scaled(joint, geometry.sphere, coat, 0, -.21, 0, .091, .263, .097);
      scaled(joint, geometry.sphere, color.hoof, 0, -.525, .045, .106, .12, .128);
      feet.push(joint);
    }
  }
  body.add(head);
  head.position.set(0, 1.275, .49);
  scaled(head, geometry.wool, coat, 0, .095, .03, .265, .281, .298);
  scaled(head, geometry.sphere, muzzle, 0, -.058, .255, .225, .153, .169);
  scaled(head, geometry.sphere, color.pink, 0, -.015, .408, .089, .043, .029);
  scaled(head, smile, color.hoof, 0, -.111, .393, 1, 1, 1);
  if (goat.kind !== "kid") {
    scaled(head, geometry.wool, muzzle, 0, -.19, .228, .11, .145, .106).rotation.x = -.35;
  }
  for (const side of [-1, 1]) {
    const ear = scaled(head, geometry.sphere, patches, side * .29, .145, -.018, .168, .080, .072);
    ear.rotation.z = side * -.32;
    const inner = scaled(head, geometry.sphere, color.pink, side * .320, .145, .045, .119, .048, .014);
    inner.rotation.z = ear.rotation.z;
    scaled(head, geometry.sphere, color.highlight, side * .156, .141, .235, .084, .081, .040);
    scaled(head, geometry.sphere, color.eye, side * .15, .14, .268, .045, .053, .021);
    scaled(head, geometry.sphere, color.highlight, side * .145, .159, .29, .014, .015, .009);
    const length = goat.kind === "kid" ? .45 : goat.kind === "leader" ? 1.28 : .95;
    scaled(head, horn, color.horn, side * .145, .294, -.073, side * length, length, length);
  }
  return { body, head, feet, tail, shadow };
}

function markerTexture(text, tint) {
  return canvasMap(256, 84, (g, w, h) => {
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, 26);
    g.fillStyle = tint;
    g.fill();
    g.strokeStyle = "#fffbdb";
    g.lineWidth = 3;
    g.stroke();
    g.font = "800 42px system-ui";
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.fillStyle = "#1a3b31";
    g.fillText(text, w / 2, h / 2 - 1);
  });
}

function addSky(scene) {
  const sky = new T.Mesh(new T.SphereGeometry(143, 25, 16), new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new T.Color(0xb7dbe0) },
      zenith: { value: new T.Color(0x71a4c6) },
      glow: { value: new T.Color(0xffe6af) }
    },
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 skyDirection;
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform vec3 glow;
      void main() {
        vec3 direction = normalize(skyDirection);
        float rise = smoothstep(0., .65, direction.y);
        float sunlight = max(0., dot(direction, normalize(vec3(-.57, .41, -.76))));
        vec3 color = mix(horizon, zenith, rise);
        color = mix(color, glow, pow(sunlight, 14.) * .38 + smoothstep(.9982, .9994, sunlight) * .53);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }
    `
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  return sky;
}

export function createFarm(container, mobile) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new T.WebGLRenderer({ antialias: !mobile, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.15 : 1.55));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute("aria-label", "Поле игры");
  container.replaceChildren(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0xb7dbe0);
  scene.fog = new T.FogExp2(0xb7dbe0, .0175);
  const light = new T.HemisphereLight(0xfff6df, 0x7dacc3, 2.18);
  const sun = new T.DirectionalLight(0xffdda1, 2.35);
  sun.position.set(-16, 24, -31);
  scene.add(light, sun);
  const camera = new T.PerspectiveCamera(64, 1, .05, 165);
  camera.rotation.order = "YXZ";
  scene.add(camera);
  const sky = addSky(scene);

  const hills = new T.Group();
  scene.add(hills);
  const hillRandom = randomFrom(1007);
  for (let i = 0; i < 9; i += 1) {
    scaled(hills, geometry.wool, i % 2 ? color.ridge : color.snow, -88 + i * 22, -3, -96 - hillRandom() * 14,
      17 + hillRandom() * 12, 7 + hillRandom() * 13, 12 + hillRandom() * 8);
  }
  const floor = scaled(scene, geometry.plane, color.snow, 0, -.035, -38, 290, 330, 1);
  floor.rotation.x = -Math.PI / 2;
  const path = pathMaterial();
  const shadowMaterial = makeShadow();
  const chunks = new Map();
  const visualGoats = new Map();
  const visualBalls = new Map();
  const effects = [];
  const whiteBall = matte(0xfafdf4);
  const readyMarker = new T.SpriteMaterial({ map: markerTexture("На старт!", "#f7d58d"), depthWrite: false });
  const chargeMarker = new T.SpriteMaterial({ map: markerTexture("Бежит!", "#f8b68c"), depthWrite: false });
  const bleatMarker = new T.SpriteMaterial({ map: markerTexture("Бе-е-е!", "#e4ef9a"), depthWrite: false });
  const bright = new T.MeshBasicMaterial({ color: 0xffc457 });
  const muted = new T.MeshBasicMaterial({ color: 0x46534c });
  const flakeCount = reduced ? 0 : mobile ? 66 : 125;
  const flakeRandom = randomFrom(4307);
  const flakes = Array.from({ length: flakeCount }, () => ({
    x: (flakeRandom() - .5) * 33, y: flakeRandom() * 12, z: (flakeRandom() - .62) * 45, fall: .46 + flakeRandom() * .57
  }));
  const points = new Float32Array(flakeCount * 3);
  const snowGeometry = new T.BufferGeometry();
  snowGeometry.setAttribute("position", new T.BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage));
  const snowfall = new T.Points(snowGeometry, new T.PointsMaterial({ size: .062, color: 0xf6fcff, opacity: .73, transparent: true, depthWrite: false }));
  snowfall.frustumCulled = false;
  scene.add(snowfall);

  const hand = new T.Group();
  camera.add(hand);
  const sleeve = matte(0x2e6354);
  const mitten = matte(0xac533f);
  scaled(hand, geometry.sphere, sleeve, .079, -.085, .06, .114, .148, .28).rotation.y = -.31;
  scaled(hand, geometry.wool, mitten, .022, .025, -.08, .085, .081, .135);
  const held = scaled(hand, geometry.wool, whiteBall, -.042, .12, -.18, .092, .086, .091);
  let throwEffect = 0;
  let yaw = 0;
  let pitch = -.055;

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    camera.aspect = width / height;
    camera.fov = mobile && camera.aspect < 1 ? 76 : 64;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function look(dx, dy) {
    yaw = T.MathUtils.clamp(yaw - dx, -1.23, 1.23);
    pitch = T.MathUtils.clamp(pitch - dy, -.64, .48);
  }

  function loadChunks(z) {
    const index = Math.floor(-z / CHUNK);
    for (const [key, chunk] of chunks) {
      if (key >= index - 1 && key <= index + 3) continue;
      chunk.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
      scene.remove(chunk);
      chunks.delete(key);
    }
    for (let current = index - 1; current <= index + 3; current += 1) {
      if (chunks.has(current)) continue;
      const chunk = chunkContent(current, path, shadowMaterial);
      chunks.set(current, chunk);
      scene.add(chunk);
    }
  }

  function showGoats(state) {
    const present = new Set();
    for (const goat of state.goats) {
      present.add(goat.id);
      if (!visualGoats.has(goat.id)) {
        const parts = goatMesh(scene, goat, shadowMaterial);
        parts.marker = new T.Sprite(readyMarker);
        parts.marker.scale.set(1.63, .535, 1);
        parts.body.add(parts.marker);
        parts.pips = [];
        for (let i = 0; i < goat.maxHealth; i += 1) {
          const point = scaled(parts.body, geometry.sphere, bright, (i - (goat.maxHealth - 1) / 2) * .17, 1.98, 0, .044, .044, .044);
          parts.pips.push(point);
        }
        visualGoats.set(goat.id, parts);
      }
      const parts = visualGoats.get(goat.id);
      const bowing = goat.state === "bow" || goat.state === "tamed";
      const running = ["peek", "charge", "leave"].includes(goat.state);
      const gait = state.time * (goat.state === "charge" ? 18 : 11) + goat.phase;
      const bow = bowing ? Math.min(1, goat.age * 8) * (.78 + .22 * Math.sin(goat.age * 19)) : 0;
      const leap = goatLift(goat);
      const bounce = running && !reduced ? Math.abs(Math.sin(gait)) * .055 : 0;
      parts.body.position.set(goat.x, leap + bounce, goat.z);
      parts.shadow.position.y = .025 - (leap + bounce) / parts.body.scale.y;
      parts.body.rotation.y = goat.facing;
      parts.head.rotation.x = bow * .97 + (goat.state === "ready" ? .30 : 0);
      parts.head.position.y = 1.275 - bow * .16;
      parts.feet.forEach((joint, i) => {
        joint.rotation.x = running ? Math.sin(gait + (i % 3 ? Math.PI : 0)) * .47 : i % 2 ? -.32 * bow : 0;
      });
      parts.tail.rotation.z = Math.sin(state.time * 7 + goat.phase) * .32;
      parts.marker.visible = goat.state === "ready" || goat.state === "charge" || bowing;
      parts.marker.material = bowing ? bleatMarker : goat.state === "charge" ? chargeMarker : readyMarker;
      parts.marker.position.set(0, 2.41 + Math.sin(gait) * .028, .04);
      for (const [i, point] of parts.pips.entries()) {
        point.visible = goat.charging && goat.health > 0;
        point.material = i < goat.health ? bright : muted;
      }
    }
    for (const [id, parts] of visualGoats) {
      if (present.has(id)) continue;
      scene.remove(parts.body);
      visualGoats.delete(id);
    }
  }

  function showBalls(balls) {
    const present = new Set();
    for (const ball of balls) {
      present.add(ball.id);
      if (!visualBalls.has(ball.id)) visualBalls.set(ball.id, scaled(scene, geometry.wool, whiteBall, 0, 0, 0, .10, .10, .10));
      visualBalls.get(ball.id).position.set(ball.x, ball.y, ball.z);
    }
    for (const [id, mesh] of visualBalls) {
      if (present.has(id)) continue;
      scene.remove(mesh);
      visualBalls.delete(id);
    }
  }

  function puff(event) {
    for (let i = 0; i < (event.type === "hit" ? 10 : 4); i += 1) {
      const mesh = scaled(scene, geometry.wool, whiteBall, event.x, event.y, event.z, .075, .075, .075);
      effects.push({ mesh, time: .39 + Math.random() * .15, vx: (Math.random() - .5) * 3, vy: .8 + Math.random() * 2, vz: (Math.random() - .5) * 3 });
    }
  }

  function update(state, dt) {
    loadChunks(state.z);
    floor.position.z = state.z - 40;
    hills.position.z = state.z;
    const bob = reduced ? 0 : Math.sin(state.time * 10) * .029;
    camera.position.set(state.x, eye + bob, state.z);
    sky.position.copy(camera.position);
    camera.rotation.set(pitch, yaw, reduced ? 0 : Math.sin(state.time * 5) * .005);
    throwEffect = Math.max(0, throwEffect - dt * 5);
    const knead = state.reload ? Math.sin(state.time * 36) * .045 : 0;
    hand.position.set(.252 - throwEffect * .14, -.234 + throwEffect * .16 + knead - bob * .62, -.51 - throwEffect * .38);
    held.visible = (state.ammo > 0 && !state.reload) || (state.reload > 0 && state.reload < .37);
    held.scale.setScalar(state.reload ? .073 : .094);
    showGoats(state);
    showBalls(state.balls);
    snowfall.position.set(state.x, 0, state.z);
    flakes.forEach((flake, i) => {
      flake.y -= flake.fall * dt;
      if (flake.y < .10) flake.y += 12;
      points[i * 3] = flake.x + Math.sin(state.time + i) * .38;
      points[i * 3 + 1] = flake.y;
      points[i * 3 + 2] = flake.z;
    });
    snowGeometry.attributes.position.needsUpdate = true;
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      const effect = effects[i];
      effect.time -= dt;
      if (effect.time < 0) {
        scene.remove(effect.mesh);
        effects.splice(i, 1);
      } else {
        effect.mesh.position.x += effect.vx * dt;
        effect.mesh.position.y += effect.vy * dt;
        effect.mesh.position.z += effect.vz * dt;
        effect.vy -= dt * 6;
        effect.mesh.scale.setScalar(.03 + effect.time * .11);
      }
    }
  }

  function reset(state) {
    yaw = 0;
    pitch = -.055;
    effects.forEach(effect => scene.remove(effect.mesh));
    effects.length = 0;
    throwEffect = 0;
    update(state, 0);
  }

  function aim() {
    const direction = new T.Vector3();
    camera.getWorldDirection(direction);
    const origin = camera.position.clone().addScaledVector(direction, .48);
    return { origin, direction };
  }

  resize();
  return {
    canvas: renderer.domElement, resize, reset, look, update, aim, puff,
    throwPose: () => { throwEffect = 1; },
    draw: () => renderer.render(scene, camera)
  };
}
