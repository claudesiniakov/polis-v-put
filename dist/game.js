"use strict";

const get = id => document.getElementById(id);
const world = get("world");
const menu = get("menu");
const mobile = matchMedia("(pointer: coarse)").matches;
const modules = Promise.all([import("./farm.js"), import("./round.js")]);
modules.catch(() => {});
let rules;
let scene;
let round;
let audio;
let muted = false;
let active = false;
let press = null;
let lastFrame = 0;
let frameId = 0;
let cueUntil = 0;
let markUntil = 0;
let best = 0;
const storageKey = "goat-snow-best";
try { best = Math.max(0, Number(localStorage.getItem(storageKey)) || 0); } catch { /* local storage can be disabled */ }

function makeAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  const context = new Audio();
  const master = context.createGain();
  master.gain.value = .62;
  master.connect(context.destination);
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

  function crunch(at, volume, length, tone) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    const texture = context.createBiquadFilter();
    texture.type = "bandpass";
    texture.frequency.value = tone;
    texture.Q.value = .85;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(.001, at);
    envelope.gain.linearRampToValueAtTime(volume, at + .028);
    envelope.gain.exponentialRampToValueAtTime(.001, at + length);
    source.connect(texture).connect(envelope).connect(master);
    source.start(at, Math.random());
    source.stop(at + length);
  }

  function bleat(at, kid) {
    const voice = context.createOscillator();
    voice.type = "sawtooth";
    const note = (kid ? 299 : 205) * (.93 + Math.random() * .14);
    voice.frequency.setValueAtTime(note * 1.12, at);
    voice.frequency.linearRampToValueAtTime(note, at + .12);
    voice.frequency.linearRampToValueAtTime(note * .79, at + .59);
    const vibrato = context.createOscillator();
    vibrato.frequency.value = 9.5;
    const pitchDepth = context.createGain();
    pitchDepth.gain.value = kid ? 21 : 16;
    vibrato.connect(pitchDepth).connect(voice.frequency);
    const vowels = context.createBiquadFilter();
    vowels.type = "bandpass";
    vowels.frequency.setValueAtTime(1160, at);
    vowels.frequency.linearRampToValueAtTime(1680, at + .27);
    vowels.frequency.linearRampToValueAtTime(1090, at + .58);
    vowels.Q.value = 1.5;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(.002, at);
    for (let i = 0; i < 6; i += 1) {
      envelope.gain.linearRampToValueAtTime(.17 - i * .016, at + .034 + i * .087);
      envelope.gain.linearRampToValueAtTime(.039, at + .077 + i * .087);
    }
    envelope.gain.exponentialRampToValueAtTime(.001, at + .64);
    voice.connect(vowels).connect(envelope).connect(master);
    voice.start(at);
    vibrato.start(at);
    voice.stop(at + .65);
    vibrato.stop(at + .65);
  }

  return {
    active(on) { (on ? context.resume() : context.suspend()).catch(() => {}); },
    play(event) {
      if (context.state !== "running") return;
      const at = context.currentTime;
      if (event.type === "reload") {
        for (let i = 0; i < 6; i += 1) crunch(at + i * .173, .35 - i * .028, .14, i % 2 ? 1320 : 920);
      } else if (event.type === "hit") {
        crunch(at, .32, .13, 930);
        bleat(at + .055, event.kind === "kid");
      } else if (event.type === "throw") {
        crunch(at, .22, .17, 520);
      } else if (event.type === "damage") {
        crunch(at, .45, .22, 380);
      } else if (event.type === "loaded") {
        crunch(at, .18, .16, 1050);
      }
    }
  };
}

function timeLabel(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function setLabel(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function hud(state) {
  setLabel(get("timer"), timeLabel(state.time));
  setLabel(get("wave"), `Волна ${state.wave}`);
  const hearts = [..."♥".repeat(state.health), ..."♡".repeat(rules.LIVES - state.health)].join(" ");
  setLabel(get("health"), hearts);
  get("health").setAttribute("aria-label", `Жизни: ${state.health} из ${rules.LIVES}`);
  const snowballs = [..."●".repeat(state.ammo), ..."○".repeat(rules.MAGAZINE - state.ammo)].join(" ");
  setLabel(get("ammo"), snowballs);
  get("ammo").setAttribute("aria-label", `Снежки: ${state.ammo} из ${rules.MAGAZINE}`);
  setLabel(get("ammo-title"), state.reload ? "Лепим…" : "Снежки");
  get("reload-track").hidden = !state.reload;
  get("reload-fill").style.transform = `scaleX(${1 - state.reload / rules.RELOAD_TIME})`;
  get("reload").disabled = !!state.reload;
  get("cue").hidden = state.time >= cueUntil;
  get("tap-mark").hidden = state.time >= markUntil;
}

function cue(text, duration = 1.1) {
  if (!round) return;
  setLabel(get("cue"), text);
  get("cue").hidden = false;
  cueUntil = round.state.time + duration;
}

function feedback(event) {
  if (!muted) audio?.play(event);
  if (event.type === "throw") scene.throwPose();
  if (event.type === "hit" || event.type === "snow") scene.puff(event);
  if (event.type === "hit") {
    get("tap-mark").classList.add("hit");
    cue(event.health ? `Бе-е-е! Осталось попаданий: ${event.health}` : "Бе-е-е! Приручён");
  } else if (event.type === "reload") {
    cue("Лепим снежки…", rules.RELOAD_TIME);
  } else if (event.type === "empty") {
    cue("Снежки закончились · слепи новые");
  } else if (event.type === "wave") {
    cue(`Волна ${event.wave} · козлы идут чаще`, 1.8);
  } else if (event.type === "damage") {
    const flash = get("damage");
    flash.classList.remove("hit");
    flash.getBoundingClientRect();
    flash.classList.add("hit");
    cue("Козёл догнал тебя!");
  }
}

function frame(now) {
  if (!active) return;
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .085) : 0;
  lastFrame = now;
  round.advance(dt);
  for (const event of round.takeEvents()) feedback(event);
  scene.update(round.state, dt);
  hud(round.state);
  scene.draw();
  if (!round.state.health) {
    finish();
    return;
  }
  frameId = requestAnimationFrame(frame);
}

function shoot(x, y) {
  if (!active) return;
  const { origin, direction } = scene.aim(x, y);
  if (!round.shoot(origin, direction)) return;
  const marker = get("tap-mark");
  marker.style.left = x === undefined ? "50%" : `${x}px`;
  marker.style.top = y === undefined ? "50%" : `${y}px`;
  marker.classList.remove("hit");
  marker.hidden = false;
  markUntil = round.state.time + .54;
}

function resume() {
  if (menu.open) menu.close();
  scene.canvas.focus({ preventScroll: true });
  active = true;
  lastFrame = 0;
  audio?.active(!muted);
  frameId = requestAnimationFrame(frame);
}

function stop() {
  active = false;
  cancelAnimationFrame(frameId);
  press = null;
}

function pause() {
  if (!active) return;
  stop();
  audio?.active(false);
  setLabel(get("menu-title"), "Пауза");
  setLabel(get("menu-copy"), mobile
    ? "Нажимай прямо на козлов. Кнопка внизу пополняет запас снежков."
    : "Кликни в любую точку, чтобы бросить туда снежок. R — лепить новые.");
  get("results").hidden = true;
  get("resume").hidden = false;
  setLabel(get("restart"), "Начать заново");
  menu.showModal();
  get("resume").focus();
}

function finish() {
  stop();
  const { time, tamed } = round.state;
  best = Math.max(time, best);
  try { localStorage.setItem(storageKey, String(best)); } catch { /* time still persists for this page */ }
  setLabel(get("final-time"), timeLabel(time));
  setLabel(get("best-time"), timeLabel(best));
  setLabel(get("tamed"), String(tamed));
  setLabel(get("menu-title"), "Козлы догнали!");
  setLabel(get("menu-copy"), "Попробуй продержаться дольше. Бегущий козёл на миг остановится после каждого попадания.");
  get("results").hidden = false;
  get("resume").hidden = true;
  setLabel(get("restart"), "Ещё раз");
  menu.showModal();
  get("restart").focus();
}

function startRound() {
  round = rules.createRound();
  cueUntil = 0;
  markUntil = 0;
  scene.reset(round.state);
  hud(round.state);
  scene.draw();
  resume();
}

get("start").addEventListener("click", async () => {
  const start = get("start");
  const status = get("load-status");
  start.disabled = true;
  setLabel(status, "Готовим снежный маршрут…");
  try {
    try { audio ??= makeAudio(); } catch { audio = null; }
    audio?.active(!muted);
    const [farm, roundRules] = await modules;
    rules = roundRules;
    scene = farm.createFarm(world, mobile);
    get("intro").hidden = true;
    get("hud").hidden = false;
    startRound();
  } catch (error) {
    console.error(error);
    get("intro").hidden = false;
    get("hud").hidden = true;
    setLabel(status, "Не удалось запустить 3D. Проверьте поддержку WebGL в браузере.");
    start.disabled = false;
  }
});
get("pause").addEventListener("click", pause);
get("resume").addEventListener("click", resume);
get("restart").addEventListener("click", startRound);
get("reload").addEventListener("click", () => { if (active) round.reload(); });
menu.addEventListener("cancel", event => {
  event.preventDefault();
  if (round.state.health) resume();
});

function changeSound() {
  muted = !muted;
  for (const id of ["sound", "menu-sound"]) {
    const node = get(id);
    setLabel(node, muted ? "Звук выкл." : "Звук вкл.");
    node.setAttribute("aria-label", muted ? "Включить звук" : "Выключить звук");
    node.setAttribute("aria-pressed", String(!muted));
  }
  audio?.active(!muted && active);
}
get("sound").addEventListener("click", changeSound);
get("menu-sound").addEventListener("click", changeSound);

document.addEventListener("keydown", event => {
  if (!active || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === "Escape") {
    event.preventDefault();
    pause();
  } else if (event.code === "Space" && !event.target.closest?.("button")) {
    event.preventDefault();
    if (!event.repeat) shoot();
  } else if (event.code === "KeyR" && !event.repeat) {
    round.reload();
  }
});
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
window.addEventListener("blur", () => { press = null; });
window.addEventListener("resize", () => {
  if (!scene) return;
  scene.resize();
  if (!active) scene.draw();
});

world.addEventListener("pointerdown", event => {
  if (!active || event.button !== 0 || press) return;
  world.setPointerCapture(event.pointerId);
  press = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
});
world.addEventListener("pointermove", event => {
  if (press?.id !== event.pointerId) return;
  if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12) press.moved = true;
});
world.addEventListener("pointerup", event => {
  if (press?.id !== event.pointerId) return;
  if (!press.moved && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 12) {
    shoot(event.clientX, event.clientY);
  }
  press = null;
});
world.addEventListener("lostpointercapture", event => { if (press?.id === event.pointerId) press = null; });
