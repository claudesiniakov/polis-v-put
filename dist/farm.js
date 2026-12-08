import { goatLift } from "./round.js";

const EYE = 1.64;
const TILE = 28;
const PAINTED_HORIZON = .454;
const palette = {
  ink: "#493c40",
  snow: "#fbefd9",
  crimson: "#a04f47",
  bark: "#795655"
};

function loadDrawing(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Не загружен рисунок ${src}`));
    image.src = src;
  });
}

const drawings = Promise.all([
  loadDrawing("./winter-lane.webp"),
  loadDrawing("./goat-cel.webp"),
  loadDrawing("./winter-house.webp"),
  loadDrawing("./pine-ink.webp")
]);
drawings.catch(() => {});

function randomFrom(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function makeTile(index) {
  const rand = randomFrom(73463 + index * 14977);
  const items = [];
  const z = offset => -index * TILE - offset;
  const farm = index === 0 || rand() < .55;
  const houseSide = index === 0 || rand() < .54 ? 1 : -1;
  if (farm) {
    items.push({ type: "house", x: houseSide * (index === 0 ? 8.6 : 8.8 + rand() * 2.8), z: z(index === 0 ? 17 : 10 + rand() * 14), height: 5.3 + rand() * 1.3, reverse: houseSide < 0 });
  }
  for (const side of [-1, 1]) {
    const count = farm ? 4 : 7;
    for (let i = 0; i < count; i += 1) {
      const decorated = index === 0 && side < 0 && i === 0;
      const x = side * (decorated ? 5.9 : 6.7 + rand() * (farm ? 15 : 12));
      const distance = decorated ? 13 : 3 + rand() * 23;
      if (farm && side === houseSide && Math.abs(x) < 11 && distance > 12 && distance < 22) continue;
      items.push({
        type: decorated ? "fir" : rand() < .48 ? "birch" : "fir",
        x, z: z(distance), height: decorated ? 5.1 : 3.6 + rand() * 4.7,
        reverse: side > 0, decorated, seed: rand()
      });
    }
    for (let i = 0; i < 6; i += 1) {
      items.push({ type: "drift", x: side * (4.3 + rand() * 2), z: z(2 + i * 4.2 + rand()), radius: .55 + rand() * 1.02, seed: rand() });
    }
    if (farm) {
      for (let distance = 3; distance < 24; distance += 2.75) {
        const open = rand() < .22;
        items.push({ type: "fence", x: side * 4.75, z: z(distance), open, height: .75 + rand() * .21 });
      }
    }
  }
  for (let i = 0; i < 23; i += 1) {
    items.push({ type: "snowmark", x: (rand() - .5) * 23, z: z(rand() * TILE), radius: .10 + rand() * .75, seed: rand() });
  }
  return items;
}

function tintedGoats(source) {
  return [null, [.13, 30, 11, -7], [.66, -64, -44, -33], [.59, -14, -43, -49]].map(tint => {
    if (!tint) return source;
    const canvas = document.createElement("canvas");
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const [strength, red, green, blue] = tint;
    for (let i = 0; i < image.data.length; i += 4) {
      const r = image.data[i];
      const g = image.data[i + 1];
      const b = image.data[i + 2];
      const a = image.data[i + 3];
      if (a === 0 || r < 66 || (g < r * .50 && b < r * .62)) continue;
      const mean = (r + g + b) / 3;
      image.data[i] = r + (mean - r) * strength + red;
      image.data[i + 1] = g + (mean - g) * strength + green;
      image.data[i + 2] = b + (mean - b) * strength + blue;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  });
}

function flatOval(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(.1, w), Math.max(.1, h), 0, 0, Math.PI * 2);
  ctx.fill();
}

function blob(ctx, x, y, radius, fill, shade) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = shade;
  ctx.lineWidth = Math.max(.6, radius * .048);
  ctx.beginPath();
  ctx.moveTo(x - radius * .93, y);
  ctx.bezierCurveTo(x - radius * 1.01, y - radius * .64, x - radius * .46, y - radius, x + radius * .02, y - radius);
  ctx.bezierCurveTo(x + radius * .62, y - radius * 1.08, x + radius, y - radius * .5, x + radius * .97, y + radius * .01);
  ctx.bezierCurveTo(x + radius * 1.03, y + radius * .63, x + radius * .55, y + radius, x + radius * .04, y + radius * .97);
  ctx.bezierCurveTo(x - radius * .51, y + radius, x - radius * .99, y + radius * .59, x - radius * .93, y);
  ctx.fill();
  ctx.stroke();
}

export async function createFarm(container, mobile) {
  const [backdrop, goatDrawing, farmhouse, fir] = await drawings;
  const goats = tintedGoats(goatDrawing);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error("Canvas 2D unavailable");
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Рисованная зимняя деревня");
  container.replaceChildren(canvas);
  const tiles = new Map();
  const powder = [];
  const flakes = [];
  const rand = randomFrom(727);
  for (let i = 0; i < (reduced ? 0 : mobile ? 32 : 52); i += 1) {
    flakes.push({ x: rand(), y: rand(), size: .8 + rand() * 2.4, speed: .014 + rand() * .054, phase: rand() * 6 });
  }

  let state;
  let width = 1;
  let height = 1;
  let focal = 1;
  let horizon = 1;
  let eye = EYE;
  let throwEffect = 0;
  let imageScale;
  let backdropX;
  let backdropY;
  let lane;

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, mobile ? 1.65 : 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.imageSmoothingQuality = "high";
    focal = Math.min(width * 1.37, height * 1.045);
    horizon = height * (width <= height ? .415 : .438);
    imageScale = Math.max(
      width / backdrop.width,
      horizon / (backdrop.height * PAINTED_HORIZON),
      (height - horizon) / (backdrop.height * (1 - PAINTED_HORIZON))
    );
    backdropX = (width - backdrop.width * imageScale) / 2;
    backdropY = horizon - backdrop.height * imageScale * PAINTED_HORIZON;
    lane = ctx.createLinearGradient(0, horizon, 0, height);
    lane.addColorStop(0, "#eee0cc00");
    lane.addColorStop(.35, "#ead9c637");
    lane.addColorStop(1, "#e5d1b570");
  }

  function project(x, y, z) {
    const scale = focal / (state.z - z);
    return { x: width / 2 + (x - state.x) * scale, y: horizon + (eye - y) * scale, scale };
  }

  function postcard() {
    ctx.fillStyle = "#ece0ce";
    ctx.fillRect(0, 0, width, height);
    const dw = backdrop.width * imageScale;
    const dh = backdrop.height * imageScale;
    ctx.drawImage(backdrop, backdropX, backdropY, dw, dh);
    ctx.fillStyle = lane;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const distances = [79, 40, 20, 12, 8, 5, 3, 1];
      if (side > 0) distances.reverse();
      for (const d of distances) {
        const z = state.z - d;
        const x = side * (3.16 + Math.sin(z * .12) * .55 + Math.cos(z * .43) * .14);
        const point = project(x, 0, z);
        ctx.lineTo(point.x, point.y);
      }
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawCel(image, point, size, reverse) {
    const w = size * image.width / image.height;
    ctx.save();
    ctx.translate(point.x, point.y);
    if (reverse) ctx.scale(-1, 1);
    ctx.drawImage(image, -w / 2, -size, w, size);
    ctx.restore();
  }

  function drawBirch(point, size, item) {
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.scale(size / 100, size / 100);
    if (item.reverse) ctx.scale(-1, 1);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#76636b";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#ede4d3";
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.quadraticCurveTo(1, -32, 2, -86);
    ctx.lineTo(3.7, -99);
    ctx.quadraticCurveTo(4.2, -62, 7, -.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = .8;
    for (const [join, turn, end] of [[-41,-14,-65], [-55,18,-79], [-66,-15,-84], [-79,13,-95], [-53,-22,-71]]) {
      ctx.beginPath();
      ctx.moveTo(3, join);
      ctx.quadraticCurveTo(turn * .83, end + 11, turn, end);
      ctx.moveTo(turn * .7, end + 4);
      ctx.lineTo(turn * .86, end - 5);
      ctx.stroke();
    }
    ctx.fillStyle = "#655660";
    for (let i = 1; i < 11; i += 1) {
      ctx.fillRect((i % 3 - 1) * 1.3 + 2.6, -i * 7.8, 1.7 + (i % 4) * .44, 1.05);
    }
    ctx.restore();
  }

  function drawDrift(point, item) {
    const r = point.scale * item.radius;
    const { x, y } = point;
    flatOval(ctx, x + r * .18, y, r * 1.16, r * .21, "#7b80952e");
    ctx.fillStyle = "#f4ead9";
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x - r * .52, y - r * .12, x - r * .42, y - r * .37);
    ctx.quadraticCurveTo(x + r * .10, y - r * (.22 + item.seed * .25), x + r * .52, y - r * .13);
    ctx.lineTo(x + r, y);
    ctx.quadraticCurveTo(x + r * .07, y + r * .2, x - r, y);
    ctx.fill();
  }

  function drawFence(point, item) {
    const top = project(item.x, item.height, item.z);
    const w = Math.max(1, point.scale * .105);
    if (!item.open) {
      const endDepth = state.z - (item.z - 2.75);
      if (endDepth > 1) {
        for (const rail of [.27, .54]) {
          const start = project(item.x, rail, item.z);
          const end = project(item.x, rail + .035, item.z - 2.75);
          ctx.beginPath();
          ctx.moveTo(start.x, start.y);
          ctx.lineTo(end.x, end.y);
          ctx.strokeStyle = palette.bark;
          ctx.lineWidth = w * .72;
          ctx.stroke();
          ctx.strokeStyle = "#d5b9a2";
          ctx.lineWidth = w * .18;
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = palette.bark;
    ctx.fillRect(top.x - w / 2, top.y, w, point.y - top.y);
    ctx.fillStyle = "#9c786f";
    ctx.fillRect(top.x - w * .37, top.y, w * .40, point.y - top.y);
    flatOval(ctx, top.x, top.y, w * .72, w * .34, palette.snow);
  }

  function spriteTag(text, x, y, scale, warning) {
    const size = Math.min(20, Math.max(10, scale * .24));
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    const w = ctx.measureText(text).width + size;
    const h = size * 1.47;
    ctx.fillStyle = warning ? "#f8d7a2" : "#fcf2d8";
    ctx.strokeStyle = "#7b5860";
    ctx.lineWidth = Math.max(.7, size * .075);
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h, h * .38);
    ctx.fill();
    ctx.stroke();
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = palette.ink;
    ctx.fillText(text, x, y - h * .48);
  }

  function drawGoat(item) {
    const goat = item.goat;
    const base = project(goat.x, 0, goat.z);
    const lift = goatLift(goat);
    const running = ["peek", "charge", "leave"].includes(goat.state);
    const bowing = goat.state === "bow" || goat.state === "tamed";
    const step = Math.sin(state.time * (goat.state === "charge" ? 15 : 10) + goat.phase);
    const bow = bowing ? Math.min(1, goat.age * 8) * (.8 + Math.sin(goat.age * 14) * .2) : 0;
    const tall = goat.kind === "kid" ? 1.47 : goat.kind === "leader" ? 2.28 : 1.94;
    const point = project(goat.x, lift + (running && !reduced ? Math.abs(step) * .09 : 0), goat.z);
    const size = point.scale * tall;
    const sprite = goats[goat.skin];
    const w = size * sprite.width / sprite.height * (goat.kind === "kid" ? 1.11 : 1);

    flatOval(ctx, base.x + .04 * base.scale, base.y, size * .28, size * .072, "#67597850");
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate((bow * .13 + (running && !reduced ? step * .055 : 0)) * goat.side);
    if (goat.facing < -.13) ctx.scale(-1, 1);
    ctx.scale(1 + .13 * bow, 1 - .25 * bow);
    if (running && !reduced) {
      const crop = Math.round(sprite.height * .76);
      const topHeight = size * crop / sprite.height;
      const legHeight = size - topHeight;
      const half = Math.floor(sprite.width / 2);
      ctx.drawImage(sprite, 0, 0, sprite.width, crop, -w / 2, -size, w, topHeight);
      ctx.drawImage(sprite, 0, crop, half, sprite.height - crop, -w / 2 - step * w * .031, -legHeight, w / 2, legHeight * (1 + step * .09));
      ctx.drawImage(sprite, half, crop, sprite.width - half, sprite.height - crop, step * w * .031, -legHeight, w / 2, legHeight * (1 - step * .09));
    } else {
      ctx.drawImage(sprite, -w / 2, -size, w, size);
    }
    ctx.restore();

    if (size < 22) return;
    if (bowing) {
      spriteTag("Бе-е-е!", point.x, point.y - size * .77 - 7, point.scale, false);
    } else if (goat.state === "ready" || goat.state === "charge") {
      spriteTag(goat.state === "ready" ? "На старт!" : "Бежит!", point.x, point.y - size - 13, point.scale, true);
    }
    if (goat.charging && goat.health > 0) {
      const r = Math.min(5.5, Math.max(2, point.scale * .054));
      for (let i = 0; i < goat.maxHealth; i += 1) {
        flatOval(ctx, point.x + (i - (goat.maxHealth - 1) / 2) * r * 2.8, point.y - size - r * 1.4, r, r, i < goat.health ? "#e5a464" : "#926d7e");
      }
    }
  }

  function drawTerrainAndActors() {
    const zone = Math.floor(-state.z / TILE);
    const visible = [];
    for (const index of tiles.keys()) {
      if (index < zone - 1 || index > zone + 3) tiles.delete(index);
    }
    for (let index = zone - 1; index <= zone + 3; index += 1) {
      if (!tiles.has(index)) tiles.set(index, makeTile(index));
      visible.push(...tiles.get(index));
    }
    for (const goat of state.goats) visible.push({ type: "goat", x: goat.x, z: goat.z, goat });
    for (const ball of state.balls) visible.push({ type: "ball", x: ball.x, z: ball.z, y: ball.y });
    for (const dust of powder) visible.push(dust);
    visible.sort((a, b) => a.z - b.z);
    for (const item of visible) {
      const depth = state.z - item.z;
      if (depth < .72 || depth > 92) continue;
      const base = project(item.x, 0, item.z);
      if (base.x < -width * 1.25 || base.x > width * 2.25) continue;
      ctx.globalAlpha = item.type === "goat" ? 1 : Math.max(.26, 1 - Math.max(0, depth - 22) / 95);
      if (item.type === "goat") {
        drawGoat(item);
      } else if (item.type === "ball" || item.type === "powder") {
        const point = project(item.x, item.y, item.z);
        const radius = Math.max(2, point.scale * (item.type === "ball" ? .105 : item.radius));
        blob(ctx, point.x, point.y, radius, "#fff5de", "#a9a7bc");
      } else if (item.type === "fir") {
        const size = base.scale * item.height;
        flatOval(ctx, base.x, base.y, size * .25, size * .062, "#736f8a30");
        drawCel(fir, base, size, item.reverse);
        if (item.decorated) {
          for (let i = 0; i < 12; i += 1) {
            const t = (i + 1) / 17;
            const x = base.x + Math.sin(i * 2.2) * size * (.10 + t * .14);
            const y = base.y - size * (.88 - t);
            flatOval(ctx, x, y, size * .016, size * .016, i % 2 ? "#e6a361" : "#c97268");
          }
        }
      } else if (item.type === "birch") {
        flatOval(ctx, base.x, base.y, base.scale * item.height * .15, base.scale * .10, "#736f8a24");
        drawBirch(base, item.height * base.scale, item);
      } else if (item.type === "house") {
        const size = base.scale * item.height;
        flatOval(ctx, base.x, base.y, size * .40, size * .093, "#736f8a42");
        drawCel(farmhouse, base, size, item.reverse);
      } else if (item.type === "fence") {
        drawFence(base, item);
      } else if (item.type === "drift") {
        drawDrift(base, item);
      } else {
        const r = base.scale * item.radius;
        flatOval(ctx, base.x, base.y, r, r * .14, item.seed < .5 ? "#a3a2b11e" : "#faf0da86");
      }
    }
    ctx.globalAlpha = 1;
  }

  function mitten() {
    const size = Math.min(width, height) * (mobile ? .146 : .13);
    ctx.save();
    ctx.translate(width * (mobile ? .86 : .885) - throwEffect * size * .7, height - size * .24 - throwEffect * size * .55);
    ctx.rotate(-.64 + throwEffect * .52);
    ctx.scale(size / 100, size / 100);
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.6;
    ctx.fillStyle = "#627a79";
    ctx.strokeStyle = palette.ink;
    ctx.beginPath();
    ctx.moveTo(-33, 75);
    ctx.lineTo(-27, -13);
    ctx.quadraticCurveTo(-3, -27, 24, -10);
    ctx.lineTo(35, 75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.crimson;
    ctx.beginPath();
    ctx.moveTo(-22, -9);
    ctx.quadraticCurveTo(-34, -26, -26, -55);
    ctx.quadraticCurveTo(-15, -73, 7, -65);
    ctx.quadraticCurveTo(23, -61, 26, -39);
    ctx.quadraticCurveTo(43, -49, 45, -35);
    ctx.quadraticCurveTo(44, -21, 28, -10);
    ctx.quadraticCurveTo(5, 1, -22, -9);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#edab86";
    ctx.lineWidth = 2.2;
    for (const offset of [-19, -10, -1, 8, 17]) {
      ctx.beginPath();
      ctx.moveTo(offset, -20);
      ctx.lineTo(offset + 2, -8);
      ctx.stroke();
    }
    if (throwEffect < .77) {
      blob(ctx, -8, -71, 29, "#fff2db", "#a096ac");
      flatOval(ctx, 1, -61, 13, 4.5, "#b0abc4ab");
      flatOval(ctx, -17, -83, 9.5, 3.6, "#fffaf1");
    }
    ctx.restore();
  }

  function draw() {
    if (!state) return;
    postcard();
    drawTerrainAndActors();
    for (const flake of flakes) {
      const x = (flake.x + Math.sin(state.time * .41 + flake.phase) * .033) * width;
      const y = ((flake.y + flake.speed * state.time) % 1) * height;
      flatOval(ctx, x, y, flake.size, flake.size * .73, "#fff9e0bc");
    }
    mitten();
  }

  function puff(event) {
    const random = randomFrom(Math.floor((state.time + 1) * 1e5));
    for (let i = 0; i < (reduced ? 3 : event.type === "hit" ? 9 : 4); i += 1) {
      powder.push({
        type: "powder", x: event.x, y: event.y, z: event.z,
        time: .28 + random() * .23, vx: (random() - .5) * 3.2,
        vy: .63 + random() * 1.38, vz: (random() - .5) * 2.3, radius: .035 + random() * .045
      });
    }
  }

  function update(nextState, dt) {
    state = nextState;
    eye = EYE + (reduced ? 0 : Math.sin(state.time * 8) * .018);
    throwEffect = Math.max(0, throwEffect - dt * 5);
    for (let i = powder.length - 1; i >= 0; i -= 1) {
      const part = powder[i];
      part.time -= dt;
      if (part.time <= 0) {
        powder.splice(i, 1);
        continue;
      }
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.z += part.vz * dt;
      part.vy -= dt * 4.8;
    }
  }

  function reset(nextState) {
    powder.length = 0;
    throwEffect = 0;
    update(nextState, 0);
  }

  function aim(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    const x = clientX === undefined ? 0 : (clientX - bounds.left - width / 2) / focal;
    const y = clientY === undefined ? (horizon - height / 2) / focal : (horizon - clientY + bounds.top) / focal;
    const length = Math.hypot(x, y, 1);
    const direction = { x: x / length, y: y / length, z: -1 / length };
    const origin = { x: state.x + direction.x * .43, y: eye + direction.y * .43, z: state.z + direction.z * .43 };
    return { origin, direction };
  }

  resize();
  return { canvas, resize, reset, update, draw, aim, puff, throwPose: () => { throwEffect = 1; } };
}
