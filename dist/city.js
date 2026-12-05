import * as T from "./vendor/three.module.js";

export const places = [
  { id: "tverskaya", name: "Тверская улица", direction: "Старт у освещённых витрин." },
  { id: "theatre", name: "Театральная площадь", direction: "Пройдите до первого перекрёстка и поверните налево, к колоннам." },
  { id: "square", name: "Красная площадь", direction: "Идите прямо по улице, затем направо к красной звезде." }
];

const start = { x: 7.3, z: 62, yaw: .095 };
const eye = 1.68;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = T.MathUtils.clamp;
let seed = 41;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function groundTexture(style) {
  return canvasTexture(512, 512, (g, w, h) => {
    const palettes = {
      asphalt: ["#292e37", "#31363e", "#353943"],
      paving: ["#49444a", "#50494b", "#595157", "#625954"],
      walk: ["#555355", "#5d5857", "#625f59"]
    };
    const colors = palettes[style];
    g.fillStyle = colors[0];
    g.fillRect(0, 0, w, h);
    if (style !== "asphalt") {
      const row = style === "paving" ? 33 : 75;
      const stone = style === "paving" ? 53 : 125;
      for (let y = -row; y < h; y += row) {
        for (let x = -stone + (Math.round(y / row) % 2) * stone / 2; x < w; x += stone) {
          g.fillStyle = colors[Math.floor(random() * colors.length)];
          g.fillRect(x + 2, y + 2, stone - 4, row - 4);
          g.fillStyle = "#b5a28a25";
          g.fillRect(x + 3, y + 2, stone - 6, 2);
          g.fillStyle = "#19182355";
          g.fillRect(x + 3, y + row - 3, stone - 6, 2);
        }
      }
    }
    for (let i = 0; i < 11000; i += 1) {
      g.fillStyle = random() > .5 ? "#e1dded20" : "#03081025";
      g.fillRect(random() * w, random() * h, 1 + random() * 4, 1 + random() * 2);
    }
  });
}

function facadeTexture(palette, columns, rows, shopfront) {
  const windows = [];
  const map = canvasTexture(768, 512, (g, w, h) => {
    const plaster = g.createLinearGradient(0, 0, 0, h);
    plaster.addColorStop(0, palette[0]);
    plaster.addColorStop(1, palette[1]);
    g.fillStyle = plaster;
    g.fillRect(0, 0, w, h);
    const cellW = w / columns;
    const floorH = (h - 22) / rows;
    for (let floor = 0; floor < rows; floor += 1) {
      const y = 10 + floor * floorH;
      const storefront = shopfront && floor === rows - 1;
      g.fillStyle = storefront ? "#303039" : "#dbbc8c25";
      g.fillRect(0, y + floorH - 10, w, storefront ? 14 : 4);
      g.fillStyle = "#00000046";
      g.fillRect(0, y + floorH - 8, w, 2);
      for (let column = 0; column < columns; column += 1) {
        const windowW = cellW * (storefront ? .77 : .47);
        const windowH = floorH * (storefront ? .67 : .61);
        const left = (column + .5) * cellW - windowW / 2;
        const top = y + floorH * .15;
        const lit = random() < (storefront ? .82 : .37);
        g.fillStyle = storefront ? "#15212b" : palette[2];
        g.fillRect(left - 5, top - 4, windowW + 10, windowH + 10);
        g.fillStyle = "#03071299";
        g.fillRect(left - 2, top + 2, windowW + 4, windowH + 5);
        if (!storefront) {
          g.fillStyle = palette[2];
          g.fillRect(left - 8, top + windowH + 3, windowW + 16, 3);
          if (column % 2 === 0 || floor === 0) {
            g.beginPath();
            g.moveTo(left - 7, top - 4);
            g.lineTo(left + windowW / 2, top - 11);
            g.lineTo(left + windowW + 7, top - 4);
            g.fill();
          }
        }
        const color = storefront ? "#e6b278" : random() > .49 ? "#eab977" : "#ccc2a9";
        g.fillStyle = lit ? color : "#152336";
        g.fillRect(left, top, windowW, windowH);
        if (lit) {
          windows.push([left + 1, top + 1, windowW - 2, windowH - 2, color]);
          g.fillStyle = "#30252455";
          g.fillRect(left + windowW * .64, top + windowH * .48, windowW * .26, windowH * .52);
          g.fillRect(left + windowW * .15, top + windowH * .7, windowW * .35, windowH * .3);
        }
        g.fillStyle = "#403637";
        g.fillRect(left + windowW / 2 - 1, top, 2, windowH);
        g.fillRect(left, top + windowH / 3, windowW, 2);
      }
    }
    for (let i = 0; i < 3600; i += 1) {
      g.fillStyle = random() > .5 ? "#dfc09719" : "#110d171a";
      g.fillRect(random() * w, random() * h, 1 + random() * 6, 1 + random() * 2);
    }
  });
  const emission = canvasTexture(768, 512, g => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 768, 512);
    for (const [x, y, w, h, color] of windows) {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
      g.fillStyle = "#030308a9";
      g.fillRect(x + w * .5, y, 2, h);
      g.fillRect(x, y + h * .33, w, 2);
      g.fillRect(x + w * .64, y + h * .58, w * .19, h * .42);
    }
  });
  return new T.MeshStandardMaterial({ map, emissive: 0xffcf9a, emissiveMap: emission, emissiveIntensity: .72, roughness: .88 });
}

function glowTexture() {
  return canvasTexture(96, 96, (g, w, h) => {
    const glow = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    glow.addColorStop(0, "#fff9eeeb");
    glow.addColorStop(.14, "#fff4d8ac");
    glow.addColorStop(.34, "#ffd6954a");
    glow.addColorStop(.7, "#fba85b12");
    glow.addColorStop(1, "#fba85b00");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  });
}

function reflectionTexture() {
  return canvasTexture(128, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 2) {
      const progress = y / h;
      const opacity = Math.sin(progress * Math.PI) * (.12 + random() * .48);
      const half = w * (.12 + progress * .24) * (.6 + random() * .4);
      const offset = (random() - .5) * 13 + w / 2;
      const fade = g.createLinearGradient(offset - half, 0, offset + half, 0);
      fade.addColorStop(0, "#ffc87b00");
      fade.addColorStop(.44, `rgba(255,158,76,${opacity})`);
      fade.addColorStop(.59, `rgba(255,205,126,${opacity * .91})`);
      fade.addColorStop(1, "#ffc87b00");
      g.fillStyle = fade;
      g.fillRect(0, y, w, 2);
    }
  });
}

function buildCity(scene) {
  const blocks = new Map();
  const barriers = [];
  const dummy = new T.Object3D();
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const unitPlane = new T.PlaneGeometry(1, 1);
  const mat = (color, roughness = .79, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const colors = {
    stone: mat(0xa6a092),
    curb: mat(0x80766b),
    dark: mat(0x212834, .51, .38),
    roof: mat(0x41494e),
    brick: mat(0x884a40),
    redStone: mat(0xb87561),
    trim: mat(0xdac5a0),
    ground: mat(0x393e3d),
    paint: mat(0xc0ad8e),
    gold: mat(0xd8a05a, .55, .28),
    lamp: new T.MeshBasicMaterial({ color: 0xffe6ae }),
    green: mat(0x355852),
    foliage: mat(0x4f4f3e)
  };

  function box(x, y, z, w, h, d, material, rotation = 0) {
    if (!blocks.has(material)) blocks.set(material, []);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotation, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    blocks.get(material).push(dummy.matrix.clone());
  }

  function mesh(geometry, material, x, y, z) {
    const node = new T.Mesh(geometry, material);
    node.position.set(x, y, z);
    scene.add(node);
    return node;
  }

  function solid(x, z, w, d) {
    barriers.push({ left: x - w / 2, right: x + w / 2, top: z - d / 2, bottom: z + d / 2 });
  }

  const groundMaps = Object.fromEntries(["asphalt", "paving", "walk"].map(name => [name, groundTexture(name)]));

  function paving(name, x, z, w, d, y, tileSize) {
    const texture = groundMaps[name].clone();
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(w / tileSize, d / tileSize);
    const material = new T.MeshStandardMaterial({ map: texture, roughness: name === "asphalt" ? .48 : .62, metalness: .14 });
    const floor = mesh(unitPlane, material, x, y, z);
    floor.scale.set(w, d, 1);
    floor.rotation.x = -Math.PI / 2;
  }

  box(0, -.28, -24, 450, .48, 380, colors.ground);
  paving("asphalt", 0, -16, 15, 207, .005, 9);
  paving("asphalt", -31, -26, 47, 10.5, .012, 8);
  paving("walk", -10, -16, 5, 205, .085, 4);
  paving("walk", 10, -16, 5, 205, .085, 4);
  paving("paving", 51, -87, 81, 57, .065, 4.7);
  paving("paving", -31.5, -31, 39, 15.5, .07, 4.5);
  for (const side of [-1, 1]) {
    for (let z = -115; z < 79; z += 6) {
      if ((side === -1 && z >= -36 && z <= -19) || (side === 1 && z < -55)) continue;
      box(side * 7.5, .048, z, .24, .12, 5.94, colors.curb);
    }
  }
  for (let z = -118; z < 83; z += 6.4) {
    if ((z > -33 && z < -20) || (z > -70 && z < -57)) continue;
    box(0, .009, z, .11, .011, 2.15, colors.paint);
  }
  for (const z of [-20, -35, -61]) {
    for (let x = -6.2; x < 6.5; x += 1.42) box(x, .014, z, .65, .006, 3, colors.paint);
  }

  const glow = glowTexture();
  const reflection = reflectionTexture();
  const reflected = new T.MeshBasicMaterial({ map: reflection, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 });
  const glowMaterial = new T.SpriteMaterial({ map: glow, color: 0xffc48d, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .85 });
  const globe = new T.SphereGeometry(.20, 10, 7);
  const pole = new T.CylinderGeometry(.047, .092, 4.65, 8);
  const column = new T.CylinderGeometry(.42, .54, 6.4, 14);
  const trunk = new T.CylinderGeometry(.10, .22, 3.8, 8);
  const branch = new T.CylinderGeometry(.023, .087, 2.3, 5);
  const treeTop = new T.IcosahedronGeometry(1.25, 1);

  function glowAt(x, y, z, size) {
    const light = new T.Sprite(glowMaterial);
    light.position.set(x, y, z);
    light.scale.setScalar(size);
    scene.add(light);
  }

  function wetLight(x, z, w, d, y = .095) {
    const streak = mesh(unitPlane, reflected, x, y, z);
    streak.scale.set(w, d, 1);
    streak.rotation.x = -Math.PI / 2;
  }

  function lamppost(x, z) {
    mesh(pole, colors.dark, x, 2.4, z);
    box(x, .19, z, .43, .38, .43, colors.dark);
    box(x, 4.55, z, .31, .12, .31, colors.dark);
    mesh(globe, colors.lamp, x, 4.78, z);
    glowAt(x, 4.78, z, 3.75);
    wetLight(x, z + 1.45, 5.4, 10.2);
    if (Math.abs(x) < 9) wetLight(x * .60, z + 3.5, 6.2, 14.8, .019);
  }

  const palette = [
    ["#a0907b", "#80766e", "#c5b399"],
    ["#a07969", "#765e61", "#c3a78a"],
    ["#a4a29a", "#766e69", "#c2b9a3"],
    ["#9f856e", "#847263", "#d0b596"]
  ];
  const facadePlain = palette.map(colors => facadeTexture(colors, 4, 5, false));

  function sign(text, x, y, z, angle) {
    const texture = canvasTexture(384, 80, (g, w, h) => {
      g.fillStyle = "#181c29";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#82735c";
      g.lineWidth = 3;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = "#f4ce98";
      g.font = "600 38px Georgia";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w / 2, h / 2 + 1, w - 20);
    });
    const board = mesh(unitPlane, new T.MeshBasicMaterial({ map: texture }), x, y, z);
    board.scale.set(4.0, .77, 1);
    board.rotation.y = angle;
  }

  function building(side, first, last, h, style, text) {
    const d = last - first;
    const z = (first + last) / 2;
    const width = 17 + (style % 2) * 2.5;
    const x = side * (13.05 + width / 2);
    const street = facadeTexture(palette[style], Math.round(d / 4.5), Math.floor(h / 3.55), true);
    const plain = facadePlain[style];
    const sides = [side < 0 ? street : plain, side > 0 ? street : plain, colors.roof, colors.dark, plain, plain];
    mesh(new T.BoxGeometry(width, h, d), sides, x, h / 2, z);
    solid(x, z, width, d);
    for (const level of [.29 * h, .67 * h, h - .18]) {
      box(x, level, z, width + .48, .17, d + .45, colors.stone);
    }
    box(x, h + .33, z, width + .7, .66, d + .6, colors.roof);
    const front = side * 13.02;
    for (let offset = -d / 2 + 1.1; offset < d / 2; offset += Math.max(5.5, d / 4)) {
      box(front, h * .46, z + offset, .34, h * .91, .24, colors.stone);
    }
    if (text) {
      sign(text, side * 12.6, 3.35, z + 1.5, -side * Math.PI / 2);
      box(side * 12.15, 2.90, z + 1.5, 1.8, .15, 4.25, colors.dark);
      wetLight(side * 11.1, z + 2.3, 4.3, 6.9);
    }
  }

  building(-1, 48, 83, 20, 0, "КНИГИ");
  building(1, 42, 84, 23, 2, "КАФЕ");
  building(-1, 7, 45, 25, 2, "ЦВЕТЫ");
  building(1, 3, 39, 19, 1, "ЧАЙ");
  building(-1, -18, 4, 17.5, 3, "");
  building(1, -26, 0, 23, 0, "ГОСТИНИЦА");
  building(1, -54, -29, 19.5, 2, "");
  building(-1, -68, -42, 22, 1, "МЕТРО");
  building(-1, -113, -71, 23, 0, "");
  for (let z = 68; z > -117; z -= 17) {
    if (z > -40 && z < -19) continue;
    lamppost(-8.35, z);
    if (z > -57) lamppost(8.35, z + 5.6);
  }

  function tree(x, z) {
    mesh(trunk, colors.dark, x, 1.89, z);
    for (let i = 0; i < 4; i += 1) {
      const angle = i * Math.PI / 2;
      const limb = mesh(branch, colors.dark, x + Math.cos(angle) * .46, 3.25 + .16 * i, z + Math.sin(angle) * .46);
      limb.rotation.z = Math.cos(angle) * -.5;
      limb.rotation.x = Math.sin(angle) * .5;
      const crown = mesh(treeTop, colors.foliage, x + Math.cos(angle) * .76, 4.15 + .35 * (i % 2), z + Math.sin(angle) * .76);
      crown.scale.set(.85, .75, .9);
      crown.rotation.y = random() * 3;
    }
  }

  function bench(x, z, rotation = 0) {
    box(x, .54, z, 1.87, .1, .53, colors.gold, rotation);
    box(x, .91, z - .24, 1.87, .36, .12, colors.dark, rotation);
    for (const side of [-1, 1]) box(x + side * .65, .27, z, .11, .5, .43, colors.dark, rotation);
    solid(x, z, 1.85, .64);
  }

  for (const z of [55, 17, -48]) tree(10.85, z);
  for (const z of [37, -8, -51, -88]) tree(-11.25, z);
  bench(10.9, 29);
  bench(-10.9, -50);

  const carPaint = [mat(0x463c40, .37, .31), mat(0x38505e, .35, .29), mat(0x646264, .33, .3)];
  const autoGlass = mat(0x2a3848, .23, .36);
  const autoRed = new T.MeshBasicMaterial({ color: 0xe63c3d });
  const tyre = new T.CylinderGeometry(.33, .33, .22, 14);
  const wheel = new T.CylinderGeometry(.17, .17, .23, 12);
  function parkedCar(x, z, style) {
    const paint = carPaint[style];
    box(x, .62, z, 1.8, .47, 4.35, paint);
    box(x, .82, z - .04, 1.77, .14, 4.13, paint);
    box(x, 1.09, z + .14, 1.54, .52, 2.28, autoGlass);
    box(x, 1.37, z + .12, 1.49, .10, 2, paint);
    box(x, 1.12, z + .31, 1.58, .54, .12, paint);
    box(x, .51, z + 2.155, 1.79, .13, .12, colors.dark);
    box(x, .51, z - 2.155, 1.79, .13, .12, colors.dark);
    for (const side of [-1, 1]) {
      box(x + side * .62, .78, z + 2.177, .37, .13, .035, autoRed);
      box(x + side * .60, .79, z - 2.15, .37, .14, .048, colors.trim);
      box(x + side * .87, 1.04, z - .52, .26, .12, .23, paint);
      for (const end of [-1, 1]) {
        mesh(tyre, colors.dark, x + side * .815, .36, z + end * 1.42).rotation.z = Math.PI / 2;
        mesh(wheel, colors.stone, x + side * .842, .36, z + end * 1.42).rotation.z = Math.PI / 2;
      }
    }
    solid(x, z, 1.88, 4.35);
  }
  parkedCar(5.2, 51, 1);
  parkedCar(-5.65, 36, 0);
  parkedCar(5.4, 14, 2);
  parkedCar(-5.52, -7, 1);
  parkedCar(5.5, -46, 0);

  // The colonnade is visible from the turn off the avenue.
  const theatreX = -34;
  const theatreZ = -48;
  const stageFace = facadeTexture(palette[2], 8, 4, true);
  mesh(new T.BoxGeometry(29, 16, 15), [colors.stone, colors.stone, colors.roof, colors.dark, stageFace, colors.stone], theatreX, 8, theatreZ);
  solid(theatreX, theatreZ, 29, 15);
  for (let i = 0; i < 4; i += 1) box(theatreX, .14 + i * .235, -39.6 - i * .50, 25 - i * .5, .28, 4.6 - i * .43, colors.stone);
  for (let i = 0; i < 8; i += 1) {
    const x = theatreX - 10.7 + i * 3.05;
    mesh(column, colors.trim, x, 4.03, -38.55);
    box(x, .88, -38.55, 1.25, .38, 1.25, colors.stone);
    box(x, 7.19, -38.55, 1.27, .3, 1.27, colors.trim);
  }
  box(theatreX, 7.65, -38.8, 26, .8, 4, colors.trim);
  const pediment = new T.Shape();
  pediment.moveTo(-13.2, 0);
  pediment.lineTo(0, 4.1);
  pediment.lineTo(13.2, 0);
  pediment.closePath();
  mesh(new T.ExtrudeGeometry(pediment, { depth: 2.85, bevelEnabled: false }), colors.stone, theatreX, 8.03, -40.05);
  for (const x of [-47, -38, -27, -20]) {
    lamppost(x, -31);
    wetLight(x, -34, 3.5, 7.4);
  }
  bench(-44, -23);
  bench(-25, -23);
  tree(-46, -22);

  const brickMap = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = "#503e3c";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 24) {
      for (let x = -86 + (y / 24 % 2) * 40; x < w; x += 86) {
        g.fillStyle = ["#854d45", "#996053", "#78443d", "#8d5045"][Math.floor(random() * 4)];
        g.fillRect(x, y, 84, 22);
        g.fillStyle = "#c9896d2e";
        g.fillRect(x + 2, y, 80, 2);
      }
    }
  });
  brickMap.wrapS = brickMap.wrapT = T.RepeatWrapping;
  brickMap.repeat.set(3.2, 2.1);
  const wall = new T.MeshStandardMaterial({ map: brickMap, color: 0xffd0b6, roughness: .91 });
  mesh(new T.BoxGeometry(72, 7.7, 2.65), wall, 53, 3.87, -112);
  solid(53, -112, 72, 2.65);
  box(53, 7.35, -112, 72, .24, 2.84, colors.redStone);
  for (let x = 18.3; x < 89; x += 2.35) {
    box(x, 8.12, -111.94, .94, 1.01, 2.63, colors.brick);
    box(x, 8.67, -111.98, 1.05, .16, 2.69, colors.redStone);
  }

  const towerX = 29;
  const towerZ = -111;
  for (const [width, height, y] of [[8.9, 11.8, 5.9], [6.9, 8.2, 15.8], [5.65, 5.2, 22.45], [3.7, 4.5, 27.1]]) {
    mesh(new T.BoxGeometry(width, height, width), wall, towerX, y, towerZ);
    box(towerX, y + height / 2, towerZ, width + .58, .48, width + .58, colors.redStone);
  }
  solid(towerX, towerZ, 9.2, 8.9);
  for (const [dx, dz] of [[-1.42, -1.42], [-1.42, 1.42], [1.42, -1.42], [1.42, 1.42]]) {
    box(towerX + dx, 27.65, towerZ + dz, .36, 4.6, .36, colors.trim);
  }
  const clockMap = canvasTexture(128, 128, (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.strokeStyle = "#edbe7e";
    g.fillStyle = "#1a1b29";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, 0, 58, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = "#f4daab";
    for (let i = 0; i < 12; i += 1) {
      g.save();
      g.rotate(i * Math.PI / 6);
      g.beginPath();
      g.moveTo(0, -48);
      g.lineTo(0, -37);
      g.stroke();
      g.restore();
    }
    g.beginPath();
    g.moveTo(-12, -22);
    g.lineTo(0, 0);
    g.lineTo(25, 7);
    g.stroke();
  });
  const clockMaterial = new T.MeshBasicMaterial({ map: clockMap, transparent: true });
  const clockFront = mesh(unitPlane, clockMaterial, towerX, 22.5, towerZ + 2.84);
  clockFront.scale.set(3.27, 3.27, 1);
  const clockSide = mesh(unitPlane, clockMaterial, towerX - 2.84, 22.5, towerZ);
  clockSide.scale.copy(clockFront.scale);
  clockSide.rotation.y = -Math.PI / 2;
  const steeple = mesh(new T.ConeGeometry(2.27, 9.8, 4), colors.green, towerX, 33.85, towerZ);
  steeple.rotation.y = Math.PI / 4;
  mesh(new T.SphereGeometry(.36, 10, 8), colors.gold, towerX, 38.87, towerZ);
  const star = new T.Shape();
  for (let i = 0; i < 10; i += 1) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? .54 : 1.35;
    if (i === 0) star.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    else star.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  star.closePath();
  const starMaterial = new T.MeshBasicMaterial({ color: 0xff4851, side: T.DoubleSide });
  const starGeometry = new T.ShapeGeometry(star);
  mesh(starGeometry, starMaterial, towerX, 40.1, towerZ);
  mesh(starGeometry, starMaterial, towerX, 40.1, towerZ).rotation.y = Math.PI / 2;
  const redGlow = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xe94e4e, opacity: .65, depthWrite: false, blending: T.AdditiveBlending }));
  redGlow.position.set(towerX, 40.1, towerZ);
  redGlow.scale.setScalar(5);
  scene.add(redGlow);

  const cathedralX = 77;
  const cathedralZ = -77;
  mesh(new T.BoxGeometry(10.5, 6.8, 9.5), wall, cathedralX, 3.4, cathedralZ);
  solid(cathedralX, cathedralZ, 11, 10);
  box(cathedralX, 5.95, cathedralZ, 11, .37, 10, colors.trim);
  const domeProfile = [[0, 0], [.51, .09], [.77, .23], [.91, .46], [.9, .66], [.7, .92], [.39, 1.11], [.14, 1.28], [.05, 1.39]]
    .map(([x, y]) => new T.Vector2(x, y));
  const dome = new T.LatheGeometry(domeProfile, 32);
  function cupola(dx, dz, base, size, colorsPair, offset) {
    const x = cathedralX + dx;
    const z = cathedralZ + dz;
    const textured = canvasTexture(256, 96, (g, w, h) => {
      g.fillStyle = colorsPair[0];
      g.fillRect(0, 0, w, h);
      g.fillStyle = colorsPair[1];
      for (let x = -110; x < w; x += 34) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 12, 0);
        g.lineTo(x + 111, h);
        g.lineTo(x + 99, h);
        g.fill();
      }
    });
    const shaft = mesh(new T.CylinderGeometry(size * .49, size * .58, base - 4, 10), offset ? colors.brick : colors.redStone, x, (base + 4) / 2, z);
    shaft.rotation.y = .3;
    const top = mesh(dome, new T.MeshStandardMaterial({ map: textured, roughness: .62 }), x, base, z);
    top.scale.setScalar(size);
    box(x, base + size * 1.44, z, .1, .76, .1, colors.gold);
    box(x, base + size * 1.48, z, .47, .10, .1, colors.gold);
  }
  cupola(0, 0, 14.4, 2.23, ["#679187", "#d3b786"], false);
  cupola(-3.48, 2.65, 10.4, 1.65, ["#638d75", "#d0b591"], true);
  cupola(3.36, 2.65, 9.6, 1.81, ["#a7574f", "#e1bb88"], true);
  cupola(-3.48, -2.52, 11.0, 1.67, ["#c59c5e", "#7d9e87"], true);
  cupola(3.36, -2.52, 10.75, 1.56, ["#6e8299", "#d5c6ab"], true);
  for (const [x, z] of [[16, -69], [28, -62], [44, -64], [61, -65], [81, -62], [85, -88], [63, -104], [44, -104], [22, -102]]) lamppost(x, z);
  for (const [x, z] of [[30, -101], [46, -102], [56, -101], [76, -71], [79, -82]]) wetLight(x, z, 9, 13, .08);

  for (let i = 0; i < 25; i += 1) {
    const x = -88 + i * 7.8;
    const z = -136 - random() * 32;
    box(x, 3.6 + random() * 3, z, 8 + random() * 10, 10 + random() * 10, 10, colors.roof);
  }
  for (const [material, matrices] of blocks) {
    const batch = new T.InstancedMesh(unitBox, material, matrices.length);
    matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
    batch.instanceMatrix.needsUpdate = true;
    scene.add(batch);
  }
  return barriers;
}

function makeRain(scene, mobile) {
  const count = reducedMotion ? 0 : mobile ? 235 : 465;
  const drops = Array.from({ length: count }, () => ({
    x: (random() - .5) * 28,
    y: random() * 12,
    z: (random() - .5) * 31,
    fall: 8 + random() * 8,
    length: .095 + random() * .23
  }));
  const points = new Float32Array(count * 6);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage));
  const rain = new T.LineSegments(geometry, new T.LineBasicMaterial({
    color: 0xb9cbe1,
    transparent: true,
    opacity: .31,
    depthWrite: false
  }));
  rain.frustumCulled = false;
  scene.add(rain);
  return (dt, x, z) => {
    rain.position.set(x, 0, z);
    drops.forEach((drop, index) => {
      drop.y -= drop.fall * dt;
      if (drop.y < .12) {
        drop.y += 12;
        drop.x = (random() - .5) * 28;
        drop.z = (random() - .5) * 31;
      }
      const i = index * 6;
      points[i] = drop.x;
      points[i + 1] = drop.y;
      points[i + 2] = drop.z;
      points[i + 3] = drop.x + .042;
      points[i + 4] = drop.y + drop.length;
      points[i + 5] = drop.z;
    });
    geometry.attributes.position.needsUpdate = true;
  };
}

function addWalkers(scene) {
  const coats = [0x424957, 0x594642, 0x353c44];
  const body = new T.CapsuleGeometry(.18, .46, 3, 10);
  const head = new T.SphereGeometry(.112, 9, 8);
  const limb = new T.CapsuleGeometry(.07, .27, 3, 7);
  const hat = new T.ConeGeometry(.63, .22, 12);
  const cloth = new T.MeshStandardMaterial({ color: 0x2d3948, roughness: .8 });
  return [
    { x: -9.45, from: 55, to: 23, speed: .85 },
    { x: 10.1, from: -13, to: 18, speed: .64 },
    { x: -9.8, from: -53, to: -80, speed: .75 }
  ].map((path, i) => {
    const walker = new T.Group();
    scene.add(walker);
    walker.position.x = path.x;
    const coat = new T.MeshStandardMaterial({ color: coats[i], roughness: .82 });
    function part(geometry, material, x, y, z) {
      const node = new T.Mesh(geometry, material);
      node.position.set(x, y, z);
      walker.add(node);
      return node;
    }
    part(body, coat, 0, 1.14, 0);
    part(head, cloth, 0, 1.61, 0);
    part(hat, cloth, .1, 1.91, .02);
    const legs = [-.10, .10].map(x => part(limb, cloth, x, .37, 0));
    return time => {
      const distance = Math.abs(path.to - path.from);
      const progress = (time * path.speed + i * 4) % (2 * distance);
      const fraction = progress < distance ? progress / distance : (2 * distance - progress) / distance;
      walker.position.z = T.MathUtils.lerp(path.from, path.to, fraction);
      walker.rotation.y = (progress < distance) === (path.to > path.from) ? 0 : Math.PI;
      legs[0].position.z = Math.sin(time * 7) * .17;
      legs[1].position.z = -legs[0].position.z;
    };
  });
}

function skyDome(scene) {
  const sky = new T.Mesh(new T.SphereGeometry(195, 32, 18), new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      low: { value: new T.Color(0x44495c) },
      high: { value: new T.Color(0x121e36) },
      haze: { value: new T.Color(0x65555d) }
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform vec3 low;
      uniform vec3 high;
      uniform vec3 haze;
      varying vec3 direction;
      void main() {
        vec3 dir = normalize(direction);
        float up = max(0., dir.y);
        vec3 c = mix(low, high, smoothstep(0., .72, up));
        float city = pow(max(0., dot(dir, normalize(vec3(.64, .04, -.77)))), 5.);
        float cloud = sin(dir.x * 17. + dir.z * 11. + dir.y * 19.) * sin(dir.y * 26. - dir.x * 8.);
        c = mix(c, haze, (city * .32 + cloud * .065) * (1. - smoothstep(.02, .38, up)));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  return sky;
}

function walkable(x, z, barriers) {
  const onStreet = x > -12.75 && x < 12.75 && z > -117 && z < 79;
  const inTheatre = x > -50 && x <= -12.75 && z > -41 && z < -19;
  const inSquare = x >= 12.75 && x < 89 && z > -112 && z < -60;
  if (!onStreet && !inTheatre && !inSquare) return false;
  const radius = .28;
  return !barriers.some(b => x > b.left - radius && x < b.right + radius && z > b.top - radius && z < b.bottom + radius);
}

export function createCity(container, mobile) {
  seed = 41;
  const renderer = new T.WebGLRenderer({ antialias: !mobile, powerPreference: "high-performance" });
  renderer.setClearColor(0x161d31);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.35 : 1.6));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.21;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute("aria-label", "Осмотрите ночную улицу");
  container.replaceChildren(renderer.domElement);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0x323d51, .013);
  const camera = new T.PerspectiveCamera(65, 1, .075, 225);
  camera.rotation.order = "YXZ";
  const sky = skyDome(scene);
  scene.add(new T.HemisphereLight(0xb9c9eb, 0x5b4b50, 1.62));
  const moonlight = new T.DirectionalLight(0xa6bee9, 1.17);
  moonlight.position.set(-18, 30, -14);
  scene.add(moonlight);
  const streetGlow = new T.DirectionalLight(0xffc180, .78);
  streetGlow.position.set(13, 12, 14);
  scene.add(streetGlow);
  const barriers = buildCity(scene);
  const rain = makeRain(scene, mobile);
  const walkers = addWalkers(scene);
  const velocity = new T.Vector2();
  let time = 0;
  let stride = 0;
  let footstep = 0;
  let yaw = start.yaw;
  let pitch = -.025;

  function reset() {
    velocity.set(0, 0);
    stride = 0;
    footstep = 0;
    yaw = start.yaw;
    pitch = -.025;
    camera.position.set(start.x, eye, start.z);
    camera.rotation.set(pitch, yaw, 0);
    sky.position.copy(camera.position);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    camera.aspect = Math.max(1, width) / Math.max(1, height);
    camera.fov = mobile && camera.aspect < 1 ? 76 : 65;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function look(dx, dy) {
    yaw -= dx;
    pitch = clamp(pitch - dy, -1.12, 1.12);
  }

  function update(dt, input) {
    const { position } = camera;
    time += dt;
    if (input.turn) yaw -= input.turn * dt * 1.7;
    const length = Math.max(1, Math.hypot(input.right, input.forward));
    const pace = (input.fast ? 5.85 : 2.85) / length;
    const desiredX = (input.right * Math.cos(yaw) - input.forward * Math.sin(yaw)) * pace;
    const desiredZ = (-input.right * Math.sin(yaw) - input.forward * Math.cos(yaw)) * pace;
    const eased = 1 - Math.exp(-dt * 10);
    velocity.x = T.MathUtils.lerp(velocity.x, desiredX, eased);
    velocity.y = T.MathUtils.lerp(velocity.y, desiredZ, eased);
    const lastX = position.x;
    const lastZ = position.z;
    if (walkable(position.x + velocity.x * dt, position.z, barriers)) position.x += velocity.x * dt;
    if (walkable(position.x, position.z + velocity.y * dt, barriers)) position.z += velocity.y * dt;
    const traveled = Math.hypot(position.x - lastX, position.z - lastZ);
    stride += traveled;
    footstep += traveled;
    const walking = Math.min(1, traveled / Math.max(.001, dt * 1.25));
    position.y = eye + (reducedMotion ? 0 : Math.sin(stride * 8.6) * .028 * walking);
    camera.rotation.set(pitch, yaw, reducedMotion ? 0 : Math.sin(stride * 4.3) * .006 * walking);
    sky.position.copy(position);
    rain(dt, position.x, position.z);
    walkers.forEach(walker => walker(time));
    const step = footstep > .87;
    if (step) footstep -= .87;
    return {
      step,
      place: position.x < -15 && position.z < -19 && position.z > -41 ? "theatre"
        : position.x > 14 && position.z < -60 ? "square" : "tverskaya"
    };
  }

  reset();
  resize();
  update(0, { right: 0, forward: 0, turn: 0 });
  return {
    canvas: renderer.domElement,
    reset,
    resize,
    update,
    look,
    draw: () => renderer.render(scene, camera)
  };
}
