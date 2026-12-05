"use strict";

const get = id => document.getElementById(id);
const world = get("world");
const menu = get("menu");
const mobile = matchMedia("(pointer: coarse)").matches;
const keys = new Set();
const walkKeys = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"
]);
const visited = new Set(["tverskaya"]);
const input = { right: 0, forward: 0, turn: 0, fast: false };
let landscape;
let places;
let placeId = "tverskaya";
let running = false;
let lockHeld = false;
let lookPointer = null;
let stickPointer = null;
let stickX = 0;
let stickY = 0;
let lastFrame = 0;
let frameId = 0;
let soundscape;
let soundEnabled = false;

function makeSoundscape() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  const context = new Audio();
  const master = context.createGain();
  master.gain.value = .55;
  master.connect(context.destination);

  function noise(seconds) {
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    return buffer;
  }

  const ambience = context.createBufferSource();
  const rainShape = context.createBiquadFilter();
  rainShape.type = "lowpass";
  rainShape.frequency.value = 1010;
  const rainVolume = context.createGain();
  rainVolume.gain.value = .26;
  ambience.buffer = noise(3);
  ambience.loop = true;
  ambience.connect(rainShape).connect(rainVolume).connect(master);
  ambience.start();

  const stepNoise = noise(.2);
  return {
    active(on) {
      const transition = on ? context.resume() : context.suspend();
      transition.catch(() => {});
    },
    step() {
      if (context.state !== "running") return;
      const at = context.currentTime;
      const hit = context.createBufferSource();
      hit.buffer = stepNoise;
      hit.playbackRate.value = .87 + Math.random() * .28;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 380 + Math.random() * 230;
      const gain = context.createGain();
      gain.gain.setValueAtTime(.001, at);
      gain.gain.linearRampToValueAtTime(.43, at + .014);
      gain.gain.exponentialRampToValueAtTime(.002, at + .16);
      hit.connect(filter).connect(gain).connect(master);
      hit.start(at);
      hit.stop(at + .17);
    }
  };
}

function reportPlace(id) {
  if (placeId !== id) {
    placeId = id;
    get("place").textContent = places.find(place => place.id === id).name;
  }
  visited.add(id);
  get("visited-count").textContent = `${visited.size} / ${places.length}`;
}

function frame(now) {
  if (!running) return;
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .08) : 0;
  lastFrame = now;
  input.forward = Number(keys.has("KeyW") || keys.has("ArrowUp")) - Number(keys.has("KeyS") || keys.has("ArrowDown")) - stickY;
  input.right = Number(keys.has("KeyD")) - Number(keys.has("KeyA")) + stickX;
  input.turn = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
  input.fast = keys.has("ShiftLeft") || keys.has("ShiftRight");
  const state = landscape.update(dt, input);
  if (state.step && soundEnabled) soundscape?.step();
  if (state.place !== placeId) reportPlace(state.place);
  landscape.draw();
  frameId = requestAnimationFrame(frame);
}

function requestLock() {
  if (mobile || !landscape.canvas.requestPointerLock) return;
  const result = landscape.canvas.requestPointerLock();
  result?.catch(() => {
    get("hint").textContent = "WASD — идти · удерживайте мышь для обзора";
  });
}

function updateStick(x, y) {
  const size = get("joystick").clientWidth;
  const { left, top } = get("joystick").getBoundingClientRect();
  const radius = size * .29;
  const dx = (x - left - size / 2) / radius;
  const dy = (y - top - size / 2) / radius;
  const length = Math.max(1, Math.hypot(dx, dy));
  stickX = dx / length;
  stickY = dy / length;
  get("stick").style.transform = `translate(${stickX * radius}px, ${stickY * radius}px)`;
}

function clearMotion() {
  keys.clear();
  lookPointer = null;
  stickPointer = null;
  stickX = 0;
  stickY = 0;
  get("stick").style.transform = "";
}

function beginWalking() {
  if (menu.open) menu.close();
  landscape.canvas.focus({ preventScroll: true });
  running = true;
  requestLock();
  soundscape?.active(soundEnabled);
  lastFrame = 0;
  frameId = requestAnimationFrame(frame);
}

function showMenu(guide = false) {
  if (!running && !menu.open) return;
  if (running) {
    running = false;
    cancelAnimationFrame(frameId);
    clearMotion();
    if (document.pointerLockElement === landscape.canvas) document.exitPointerLock();
    soundscape?.active(false);
  }
  get("menu-title").textContent = guide ? "Места для прогулки" : "Пауза";
  get("menu-guide").hidden = guide;
  const content = get("menu-body");
  if (guide) {
    const list = document.createElement("ul");
    for (const place of places) {
      const item = document.createElement("li");
      const name = document.createElement("strong");
      const hint = document.createElement("small");
      name.textContent = place.name;
      hint.textContent = visited.has(place.id) ? "Вы уже были здесь." : place.direction;
      item.append(name, hint);
      list.append(item);
    }
    content.replaceChildren(list);
  } else {
    const tip = document.createElement("p");
    tip.textContent = mobile
      ? "Двигайтесь джойстиком в левом углу. Проведите пальцем по улице, чтобы осмотреться."
      : "Двигайтесь клавишами WASD. Удерживайте Shift, чтобы идти быстрее. Стрелками влево и вправо тоже можно поворачивать.";
    content.replaceChildren(tip);
  }
  if (!menu.open) menu.showModal();
  get("resume").focus();
}

const cityModule = import("./city.js");
cityModule.catch(() => {});

get("start").addEventListener("click", async () => {
  const status = get("load-status");
  const start = get("start");
  start.disabled = true;
  status.textContent = "Загружаем улицу…";
  try {
    const city = await cityModule;
    places = city.places;
    landscape = city.createCity(world, mobile);
    landscape.draw();
    get("intro").hidden = true;
    get("hud").hidden = false;
    get("joystick").hidden = !mobile;
    beginWalking();
  } catch (error) {
    console.error(error);
    status.textContent = "Не удалось запустить 3D-город. Включите WebGL в браузере или попробуйте другой браузер.";
    start.disabled = false;
  }
});

get("pause").addEventListener("click", () => showMenu());
get("guide").addEventListener("click", () => showMenu(true));
get("menu-guide").addEventListener("click", () => showMenu(true));
get("resume").addEventListener("click", beginWalking);
get("restart").addEventListener("click", () => {
  landscape.reset();
  visited.clear();
  reportPlace("tverskaya");
  beginWalking();
});
menu.addEventListener("cancel", event => {
  event.preventDefault();
  beginWalking();
});

function toggleSound() {
  soundscape ??= makeSoundscape();
  if (!soundscape) {
    get("sound").textContent = get("menu-sound").textContent = "Звук недоступен";
    return;
  }
  soundEnabled = !soundEnabled;
  for (const id of ["sound", "menu-sound"]) {
    const button = get(id);
    button.textContent = soundEnabled ? "Звук вкл." : "Звук выкл.";
    button.setAttribute("aria-label", soundEnabled ? "Выключить звук" : "Включить звук");
    button.setAttribute("aria-pressed", soundEnabled);
  }
  soundscape.active(soundEnabled && running);
}
get("sound").addEventListener("click", toggleSound);
get("menu-sound").addEventListener("click", toggleSound);

document.addEventListener("keydown", event => {
  if (!running || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === "Escape" || event.code === "KeyG") {
    event.preventDefault();
    showMenu(event.code === "KeyG");
    return;
  }
  if (!walkKeys.has(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
});
document.addEventListener("keyup", event => keys.delete(event.code));
document.addEventListener("pointerlockchange", () => {
  const locked = Boolean(landscape && document.pointerLockElement === landscape.canvas);
  if (lockHeld && !locked && running) showMenu();
  lockHeld = locked;
});
document.addEventListener("pointerlockerror", () => {
  if (running) get("hint").textContent = "WASD — идти · удерживайте мышь для обзора";
});
document.addEventListener("mousemove", event => {
  if (running && lockHeld) landscape.look(event.movementX * .00215, event.movementY * .00215);
});
window.addEventListener("blur", clearMotion);
window.addEventListener("resize", () => {
  if (!landscape) return;
  landscape.resize();
  if (!running) landscape.draw();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && running) showMenu();
});

world.addEventListener("pointerdown", event => {
  if (!running || lockHeld || lookPointer || event.button !== 0) return;
  world.setPointerCapture(event.pointerId);
  lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
world.addEventListener("pointermove", event => {
  if (!running || lockHeld || lookPointer?.id !== event.pointerId) return;
  const sensitivity = event.pointerType === "touch" ? .0047 : .0027;
  landscape.look((event.clientX - lookPointer.x) * sensitivity, (event.clientY - lookPointer.y) * sensitivity);
  lookPointer.x = event.clientX;
  lookPointer.y = event.clientY;
});
world.addEventListener("lostpointercapture", event => {
  if (lookPointer?.id === event.pointerId) lookPointer = null;
});

const joystick = get("joystick");
joystick.addEventListener("pointerdown", event => {
  if (!running || stickPointer !== null) return;
  stickPointer = event.pointerId;
  joystick.setPointerCapture(stickPointer);
  updateStick(event.clientX, event.clientY);
});
joystick.addEventListener("pointermove", event => {
  if (stickPointer === event.pointerId) updateStick(event.clientX, event.clientY);
});
joystick.addEventListener("lostpointercapture", event => {
  if (stickPointer !== event.pointerId) return;
  stickPointer = null;
  stickX = 0;
  stickY = 0;
  get("stick").style.transform = "";
});
