export const MAGAZINE = 4;
export const LIVES = 3;
export const RELOAD_TIME = 1.25;

const WAVE_TIME = 22;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const hitHeight = { kid: .66, adult: .95, leader: 1.06 };

export function goatLift(goat) {
  return goat.state === "peek" ? Math.sin(Math.PI * Math.min(1, goat.age / .83)) * .73 : 0;
}

export function createRound(random = Math.random) {
  let nextId = 0;
  let nextSpawn = .45;
  let totalSpawns = 0;
  let cooldown = 0;
  let grace = 0;
  const state = {
    x: 0, z: 0, time: 0, wave: 1, health: LIVES, ammo: MAGAZINE,
    tamed: 0, reload: 0, goats: [], balls: []
  };
  const events = [];

  function spawn() {
    const { wave, z } = state;
    const side = totalSpawns === 0 || random() > .5 ? 1 : -1;
    const charging = totalSpawns === 1 || (totalSpawns > 1 && random() < Math.min(.25 + wave * .088, .82));
    const leader = charging && wave >= 3 && random() < Math.min(.16 + wave * .052, .6);
    const kind = leader ? "leader" : charging || random() > .67 ? "adult" : "kid";
    const health = leader ? 3 : charging ? 2 : 1;
    const targetX = totalSpawns === 0 ? 1.6 : side * (1.3 + random() * 2.45);
    state.goats.push({
      id: nextId++, kind, charging, maxHealth: health, health,
      side, x: side * 7.3, z: z - 23 - random() * 4,
      targetX, rushX: targetX, facing: side * -1.02, state: "peek", age: 0,
      skin: Math.floor(random() * 4), phase: random() * 7
    });
    totalSpawns += 1;
  }

  function reload() {
    if (!state.health || state.reload) return false;
    state.reload = RELOAD_TIME;
    events.push({ type: "reload" });
    return true;
  }

  function shoot(origin, direction) {
    if (!state.health || state.reload || cooldown > 0) return false;
    if (!state.ammo) {
      events.push({ type: "empty" });
      cooldown = .22;
      return false;
    }
    state.ammo -= 1;
    cooldown = .23;
    const speed = 33;
    state.balls.push({
      id: nextId++, x: origin.x, y: origin.y, z: origin.z, age: 0,
      vx: direction.x * speed, vy: direction.y * speed + .25, vz: direction.z * speed
    });
    events.push({ type: "throw" });
    return true;
  }

  function change(goat, next) {
    goat.state = next;
    goat.age = 0;
  }

  function moveGoats(dt) {
    for (const goat of state.goats) {
      goat.age += dt;
      const dx = state.x - goat.x;
      const dz = state.z - goat.z;
      const towardPlayer = Math.atan2(dx, dz);
      if (goat.state === "peek") {
        const shift = clamp(goat.age / .88, 0, 1);
        const coverX = goat.side * 7.3;
        goat.x = coverX + (goat.targetX - coverX) * (shift * shift * (3 - 2 * shift));
        goat.facing = -goat.side * 1.2;
        if (shift === 1) change(goat, goat.charging ? "ready" : "watch");
      } else if (goat.state === "watch") {
        goat.facing = towardPlayer;
      } else if (goat.state === "ready") {
        goat.facing = towardPlayer;
        if (goat.age > (goat.health < goat.maxHealth ? .52 : 1.13) && dz > 0) {
          goat.rushX = clamp(state.x + (state.x - goat.x) * .1, -3.4, 3.4);
          change(goat, "charge");
        }
      } else if (goat.state === "charge") {
        const stride = (4.3 + Math.min(state.wave * .6, 4)) * dt;
        goat.x += clamp(goat.rushX - goat.x, -stride * .75, stride * .75);
        goat.z += stride;
        goat.facing = towardPlayer;
        if (Math.abs(dx) < .96 && Math.abs(dz) < 1.04) {
          if (grace <= 0) {
            state.health -= 1;
            grace = 1.45;
            events.push({ type: "damage", x: goat.x, z: goat.z });
          }
          change(goat, "leave");
        } else if (dz < -1.5) {
          change(goat, "leave");
        }
      } else if (goat.state === "bow" || goat.state === "tamed") {
        goat.facing = towardPlayer;
        if (goat.state === "bow" && goat.age > .83) change(goat, "ready");
        if (goat.state === "tamed" && goat.age > 1.35) change(goat, "leave");
      } else {
        goat.facing = goat.side * 1.57;
        goat.x += goat.side * dt * 2.5;
      }
    }
  }

  function moveBalls(dt) {
    for (const ball of state.balls) {
      const px = ball.x;
      const py = ball.y;
      const pz = ball.z;
      ball.age += dt;
      ball.vy -= 4.6 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.z += ball.vz * dt;
      const dx = ball.x - px;
      const dy = ball.y - py;
      const dz = ball.z - pz;
      const length = dx * dx + dy * dy + dz * dz;
      let firstHit = null;
      let firstPoint = Infinity;
      for (const goat of state.goats) {
        if (!goat.health || goat.state === "leave") continue;
        const height = hitHeight[goat.kind] + goatLift(goat);
        const radius = goat.kind === "kid" ? .70 : .88;
        const distance = clamp(((goat.x - px) * dx + (height - py) * dy + (goat.z - pz) * dz) / Math.max(length, .00001), 0, 1);
        if (distance < firstPoint && Math.hypot(
          px + dx * distance - goat.x,
          py + dy * distance - height,
          pz + dz * distance - goat.z
        ) < radius) {
          firstHit = goat;
          firstPoint = distance;
        }
      }
      if (firstHit) {
        const y = hitHeight[firstHit.kind] + goatLift(firstHit) + .42;
        firstHit.health -= 1;
        if (!firstHit.health) state.tamed += 1;
        change(firstHit, firstHit.health ? "bow" : "tamed");
        events.push({
          type: "hit", x: firstHit.x, y,
          z: firstHit.z, health: firstHit.health, kind: firstHit.kind
        });
        ball.spent = true;
      } else if (ball.y <= .03) {
        events.push({ type: "snow", x: ball.x, y: .07, z: ball.z });
        ball.spent = true;
      }
    }
    state.balls = state.balls.filter(ball => !ball.spent && ball.age < 1.7);
  }

  function advance(dt, strafe = 0) {
    if (!state.health || dt <= 0) return;
    state.time += dt;
    const wave = 1 + Math.floor(state.time / WAVE_TIME);
    if (wave !== state.wave) {
      state.wave = wave;
      events.push({ type: "wave", wave });
    }
    state.z -= (3.85 + Math.min((wave - 1) * .22, 1.7)) * dt;
    state.x = clamp(state.x + clamp(strafe, -1, 1) * dt * 4.85, -3.65, 3.65);
    cooldown = Math.max(0, cooldown - dt);
    grace = Math.max(0, grace - dt);
    if (state.reload > 0) {
      state.reload = Math.max(0, state.reload - dt);
      if (state.reload === 0) {
        state.ammo = MAGAZINE;
        events.push({ type: "loaded" });
      }
    }
    if (state.time >= nextSpawn) {
      spawn();
      const cadence = Math.max(.96, 3.04 - (wave - 1) * .30);
      nextSpawn = state.time + cadence * (.83 + random() * .28);
    }
    moveBalls(dt);
    moveGoats(dt);
    state.goats = state.goats.filter(goat => goat.z < state.z + 13 && Math.abs(goat.x) < 13);
  }

  return { state, shoot, reload, advance, takeEvents: () => events.splice(0) };
}
