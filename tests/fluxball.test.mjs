import test from "node:test";
import assert from "node:assert/strict";
import {
  BALL_R,
  BALL_TYPES,
  BOSS_ORDER,
  BUMPER_R,
  CORE_R,
  CUSTOM_OPTIONS,
  EVENTS,
  SPECIAL_INFO,
  FLIPPER_DEFS,
  MAX_BALL_SPEED,
  MODES,
  PLAY_H,
  PLAY_W,
  POWER_INFO,
  POWER_ORDER,
  TABLES,
  TARGET_R,
  TIME_ATTACK_SECONDS,
  activateFlux,
  beginRun,
  cancelPlunger,
  clamp,
  createRun,
  buildCustomTable,
  creditsEarned,
  customTableIssues,
  dailyTableForDate,
  decodeCustomChoice,
  decodeRun,
  drainSounds,
  encodeCustomChoice,
  encodeRun,
  masteryEarned,
  normalizeCustomChoice,
  eventForDate,
  formatScore,
  generateEndlessTable,
  hashText,
  jackpotBase,
  modeById,
  nudge,
  pauseRun,
  pressFlipper,
  resumeRun,
  setPlunger,
  shareResultText,
  snapshotHud,
  tableById,
  tableGeometry,
  tableLayoutIssues,
  updateRun,
} from "../src/lib/fluxball/engine.ts";
import { utcDayKey } from "../src/lib/daily-date.ts";

function newRun(overrides = {}) {
  return createRun({ tableId: "cyber-city", mode: "classic", ballTypeId: "chrome", ...overrides });
}

function startRun(overrides = {}) {
  const g = newRun(overrides);
  beginRun(g);
  g.balls = [];
  return g;
}

function setBall(g, x, y, vx = 0, vy = 0) {
  g.balls = [
    {
      id: 900,
      x,
      y,
      vx,
      vy,
      inLane: false,
      awaiting: false,
      stuck: 0,
      trail: [],
    },
  ];
}

function step(g, seconds, dt = 1 / 120) {
  let left = seconds;
  while (left > 0) {
    const slice = Math.min(dt, left);
    updateRun(g, slice);
    left -= slice;
  }
}

function hitBumperOnce(g, index = 0) {
  const b = g.bumpers[index];
  setBall(g, b.x, b.y + b.r + BALL_R + 1.5, 0, -260);
  step(g, 0.1);
  g.balls = [];
}

function hitTargetOnce(g, index) {
  const t = g.targets[index];
  setBall(g, t.x, t.y - (TARGET_R + BALL_R + 1.5), 0, 280);
  step(g, 0.1);
  g.balls = [];
}

function hitOrbitOnce(g, index) {
  const orbit = g.table.orbits[index];
  setBall(g, orbit.x, orbit.y, 0, -40);
  updateRun(g, 1 / 240);
  g.balls = [];
}

function hitCoreOnce(g) {
  const core = g.table.core;
  setBall(g, core.x, core.y + CORE_R + BALL_R + 1.5, 0, -260);
  step(g, 0.1);
  g.balls = [];
}

function drainBall(g) {
  if (g.balls.length === 0) return;
  g.balls[0].awaiting = false;
  g.balls[0].inLane = false;
  g.balls[0].y = PLAY_H + 60;
  updateRun(g, 1 / 240);
}

test("table catalog has six complete themed tables inside the playfield", () => {
  assert.equal(TABLES.length, 6);
  assert.equal(new Set(TABLES.map((t) => t.id)).size, 6);
  assert.deepEqual(
    TABLES.map((t) => t.id),
    ["cyber-city", "galaxy-wars", "inferno", "deep-blue", "haunted-house", "machine-world"]
  );
  for (const table of TABLES) {
    assert.ok(table.name.length > 2);
    assert.ok(table.tagline.length > 4);
    assert.ok(table.feature.length > 4);
    assert.ok(BOSS_ORDER.includes(table.boss), `${table.id} boss is in the boss roster`);
    assert.equal(table.bumpers.length, 3);
    assert.equal(table.targets.length, 4);
    assert.equal(table.missions.length, 4);
    assert.equal(new Set(table.missions.map((m) => m.kind)).size, 4);
    for (const point of [...table.bumpers, ...table.targets, table.spinner, ...table.orbits, table.core]) {
      assert.ok(point.x > 24 && point.x < PLAY_W - 24, `${table.id} x inside playfield`);
      assert.ok(point.y > 32 && point.y < 600, `${table.id} y inside playfield`);
    }
    for (const m of table.missions) {
      assert.ok(m.goal >= 1 && Number.isInteger(m.goal));
      assert.ok(m.title.length > 2 && m.detail.length > 4);
    }
    // Pickups do not overlap each other.
    const circles = [
      ...table.bumpers.map((p) => ({ ...p, r: BUMPER_R })),
      ...table.targets.map((p) => ({ ...p, r: TARGET_R })),
      { ...table.core, r: CORE_R },
      { ...table.spinner, r: 12 },
    ];
    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        const d = Math.hypot(circles[i].x - circles[j].x, circles[i].y - circles[j].y);
        assert.ok(d > circles[i].r + circles[j].r, `${table.id} pickups ${i} and ${j} do not overlap`);
      }
    }
  }
});

test("table lookup, modes, balls and powers are well formed", () => {
  assert.equal(tableById("inferno")?.name, "Inferno");
  assert.equal(tableById("missing"), null);
  assert.equal(MODES.length, 6);
  assert.equal(new Set(MODES.map((m) => m.id)).size, 6);
  for (const id of ["classic", "mayhem", "time", "bossrush", "daily", "endless"]) {
    assert.ok(modeById(id));
  }
  assert.equal(modeById("nope"), null);
  assert.equal(BALL_TYPES.length, 5);
  assert.equal(BALL_TYPES[0].id, "chrome");
  assert.equal(BALL_TYPES[0].cost, 0);
  assert.equal(BALL_TYPES.find((b) => b.id === "gold")?.multiplier, 1.25);
  assert.equal(POWER_ORDER.length, 12);
  assert.equal(new Set(POWER_ORDER).size, 12);
  for (const id of POWER_ORDER) {
    const info = POWER_INFO[id];
    assert.ok(info && info.name.length > 2 && info.blurb.length > 4 && info.color.startsWith("#"));
  }
});

test("createRun sets up classic, mayhem, time attack and boss rush modes", () => {
  const classic = createRun({ tableId: "galaxy-wars", mode: "classic", ballTypeId: "gold" });
  assert.equal(classic.status, "ready");
  assert.equal(classic.tableId, "galaxy-wars");
  assert.equal(classic.table.name, "Galaxy Wars");
  assert.equal(classic.ballsLeft, 3);
  assert.equal(classic.ballTypeId, "gold");
  assert.equal(classic.flux, 0);
  assert.equal(classic.boss.active, false);
  assert.equal(classic.boss.name, "SPACE DESTROYER");
  assert.equal(classic.balls.length, 0);
  assert.equal(classic.missions.every((m) => m.progress === 0 && !m.done), true);

  const mayhem = createRun({ mode: "mayhem" });
  assert.equal(mayhem.flux, 100);
  assert.equal(mayhem.nextPower, 0);
  assert.equal(mayhem.ballsLeft, 3);

  const time = createRun({ mode: "time" });
  assert.equal(time.timeLeft, TIME_ATTACK_SECONDS);

  const rush = createRun({ mode: "bossrush" });
  assert.equal(rush.boss.active, true);
  assert.equal(rush.boss.hp, 8);
  assert.equal(rush.boss.maxHp, 8);
  assert.equal(rush.boss.index, 0);
  assert.equal(rush.boss.name, BOSS_ORDER[0]);

  const fallback = createRun({ tableId: "unknown", mode: "unknown", ballTypeId: "unknown" });
  assert.equal(fallback.mode, "classic");
  assert.equal(fallback.tableId, TABLES[0].id);
  assert.equal(fallback.ballTypeId, "chrome");
});

test("daily challenge picks the same table and event for a date", () => {
  const a = createRun({ mode: "daily", date: "2026-12-18" });
  const b = createRun({ mode: "daily", date: "2026-12-18" });
  assert.equal(a.tableId, b.tableId);
  assert.equal(a.tableId, dailyTableForDate("2026-12-18").id);
  assert.deepEqual(a.event, b.event);
  assert.deepEqual(a.event, eventForDate("2026-12-18"));
  assert.ok(EVENTS.some((e) => e.id === a.event.id));
  assert.equal(a.event.name.length > 4, true);
  const seen = new Set();
  for (let day = 1; day <= 28; day++) {
    const date = `2026-01-${String(day).padStart(2, "0")}`;
    seen.add(eventForDate(date).id);
  }
  assert.ok(seen.size >= 2, "events vary across dates");
  const legacy = createRun({ mode: "classic", event: "ignored" });
  assert.equal(legacy.event, null);
});

function clearEndlessMissions(g) {
  let guard = 0;
  while (!g.missions.every((m) => m.done) && guard++ < 500) {
    const active = g.missions.find((m) => !m.done);
    if (!active) break;
    if (active.kind === "targets") {
      const index = g.targets.findIndex((t) => !t.down && t.cooldown <= 0);
      if (index < 0) {
        if (g.targets.every((t) => t.down) && g.bankReset > 0) step(g, 1.4);
        else step(g, 0.25);
        continue;
      }
      hitTargetOnce(g, index);
    } else if (active.kind === "bumpers") {
      const index = g.bumpers.findIndex((b) => b.cooldown <= 0);
      if (index < 0) {
        step(g, 0.16);
        continue;
      }
      hitBumperOnce(g, index);
    } else if (active.kind === "orbit") {
      if (g.orbitCooldown[0] > 0 || g.orbitCooldown[1] > 0) {
        step(g, 1.7);
        continue;
      }
      hitOrbitOnce(g, 0);
    } else if (active.kind === "spinner") {
      if (g.spinner.cooldown > 0) {
        step(g, 1.5);
        continue;
      }
      setBall(g, g.spinner.x, g.spinner.y, 0, -30);
      updateRun(g, 1 / 240);
      g.balls = [];
      step(g, 1.5);
    } else if (active.kind === "jackpot") {
      if (g.jackpotCooldown > 0 || g.coreCooldown > 0) {
        step(g, 0.7);
        continue;
      }
      hitCoreOnce(g);
    }
  }
  return guard;
}

function hitCoreKeepAwaiting(g) {
  const core = g.table.core;
  setBall(g, core.x, core.y + CORE_R + BALL_R + 1.5, 0, -260);
  step(g, 0.1);
}

test("flipper geometry is symmetric, bounded and leaves a fair ball gap", () => {
  const [left, right] = FLIPPER_DEFS;
  const tip = (def, angle) => ({
    x: def.pivot.x + Math.cos(angle) * def.length,
    y: def.pivot.y + Math.sin(angle) * def.length,
  });
  const restLeft = tip(left, left.rest);
  const restRight = tip(right, right.rest);
  const upLeft = tip(left, left.up);
  const upRight = tip(right, right.up);
  const gap = Math.hypot(restRight.x - restLeft.x, restRight.y - restLeft.y) - 2 * left.radius;
  assert.ok(gap > BALL_R * 2 + 3 && gap < 64, "resting flippers leave a fair gap");
  assert.ok(upLeft.y < restLeft.y - 10 && upRight.y < restRight.y - 10, "flippers swing upward");
  assert.equal(left.pivot.x + right.pivot.x, 370, "flippers sit on the table centre line");
  assert.equal(left.pivot.y, right.pivot.y);
  assert.equal(left.length, right.length);
  assert.ok(upLeft.x < 185 && upRight.x > 185, "raised flipper tips stay on their own side");
  for (const p of [restLeft, restRight, upLeft, upRight]) {
    assert.ok(p.x > 14 + left.radius && p.x < 356 - left.radius, "flipper tip stays inside the side walls");
    assert.ok(p.y > 560 && p.y < 670, "flipper tip stays above the drain");
  }
});

test("Endless Flux allows repeatable fair tables with reachable targets", () => {
  assert.deepEqual(tableLayoutIssues(generateEndlessTable(2026, 1)), []);
  const a = generateEndlessTable(123456, 1);
  const b = generateEndlessTable(123456, 1);
  assert.deepEqual(a, b, "same seed and round give the same table");
  assert.equal(a.id, "endless");
  assert.equal(a.bumpers.length, 3);
  assert.equal(a.targets.length, 4);
  assert.equal(a.missions.length, 4);
  assert.equal(new Set(a.missions.map((m) => m.kind)).size, 4, "four different mission types");

  const layouts = new Set();
  const names = new Set();
  const features = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    for (let round = 1; round <= 8; round++) {
      const table = generateEndlessTable(seed, round);
      const issues = tableLayoutIssues(table);
      assert.deepEqual(issues, [], `seed ${seed} round ${round}: ${issues.join("; ")}`);
      assert.ok(table.name.length > 4);
      assert.ok(table.tagline.includes(`round ${round}`));
      assert.ok(table.bumpers.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
      const sig = JSON.stringify({
        bumpers: table.bumpers.map((p) => [Math.round(p.x), Math.round(p.y)]),
        targets: table.targets.map((p) => [Math.round(p.x), Math.round(p.y)]),
        spinner: [Math.round(table.spinner.x), Math.round(table.spinner.y)],
        core: [Math.round(table.core.x), Math.round(table.core.y)],
      });
      layouts.add(sig);
      names.add(table.name);
      features.add(table.feature);
    }
  }
  assert.ok(layouts.size >= 80, `layouts vary across runs (${layouts.size} unique)`);
  assert.ok(names.size >= 20, `names vary across runs (${names.size} unique)`);
  assert.ok(features.size >= 12, `formations vary across runs (${features.size} unique)`);

  const first = generateEndlessTable(77, 1);
  const second = generateEndlessTable(77, 2);
  assert.notEqual(first.tagline, second.tagline);
  assert.notDeepEqual(
    JSON.stringify([first.bumpers, first.targets, first.spinner, first.core]),
    JSON.stringify([second.bumpers, second.targets, second.spinner, second.core]),
    "the next round rolls a new layout"
  );
});

test("Endless Flux run setup starts at round one with seed and table data", () => {
  const g = createRun({ mode: "endless", seed: 42, ballTypeId: "chrome" });
  assert.equal(g.mode, "endless");
  assert.equal(g.tableId, "endless");
  assert.equal(g.round, 1);
  assert.equal(g.endlessSeed, 42);
  assert.equal(g.ballsLeft, 3);
  assert.equal(g.status, "ready");
  assert.equal(g.boss.active, false);
  assert.equal(g.missions.length, 4);
  assert.equal(g.event, null);
  const hud = snapshotHud(g);
  assert.equal(hud.round, 1);
  assert.equal(hud.tableName, g.table.name);
  assert.equal(hud.tableTagline, g.table.tagline);
  assert.equal(hud.tableFeature, g.table.feature);
  assert.equal(hud.tableBoss, g.table.boss);
  assert.equal(hud.eventName, "");
  assert.equal(hud.tableId, "endless");
  const same = createRun({ mode: "endless", seed: 42 });
  assert.deepEqual(same.table, g.table);
  const random = createRun({ mode: "endless" });
  assert.ok(Number.isInteger(random.endlessSeed) && random.endlessSeed >= 1);
  const r2 = createRun({ mode: "endless", seed: 42, round: 2 });
  assert.equal(r2.round, 2);
  assert.notDeepEqual(r2.table.bumpers, g.table.bumpers);
});

test("Endless Flux clears a table, rolls a new fair round and keeps score and balls", () => {
  const g = startRun({ mode: "endless", seed: 2026, round: 1 });
  const firstTable = g.table;
  assert.ok(clearEndlessMissions(g) < 500, "missions can be completed on the generated table");
  assert.equal(g.missions.every((m) => m.done), true);
  assert.equal(g.boss.active, true);
  assert.equal(g.boss.maxHp, 6);

  for (let n = 0; n < 6; n++) {
    step(g, 0.7);
    const roundBefore = g.round;
    hitCoreKeepAwaiting(g);
    if (g.round === roundBefore) g.balls = [];
  }
  assert.equal(g.round, 2, "boss defeat rolls the next round");
  assert.equal(g.tableId, "endless");
  assert.notEqual(g.table.tagline, firstTable.tagline);
  assert.notDeepEqual(g.table.bumpers, firstTable.bumpers);
  assert.deepEqual(tableLayoutIssues(g.table), [], "the new round is fair");
  assert.equal(g.status, "playing");
  assert.equal(g.balls.length, 1);
  assert.equal(g.balls[0].awaiting, true, "a fresh ball waits on the plunger");
  assert.equal(g.ballsLeft, 3, "clearing a table costs no ball");
  assert.equal(g.boss.active, false);
  assert.equal(g.boss.hp, 6);
  assert.equal(g.mastered, false);
  assert.equal(g.stats.bosses, 1);
  assert.ok(g.score >= 250000, "boss bonus is paid");
  assert.deepEqual(g.missions.every((m) => !m.done && m.progress === 0), true);
  assert.equal(g.missions.length, 4);
  assert.equal(g.event, null);
  assert.equal(snapshotHud(g).round, 2);

  const scoreBefore = g.score;
  assert.ok(clearEndlessMissions(g) < 500, "round two missions can be completed");
  assert.equal(g.boss.active, true);
  for (let n = 0; n < 6; n++) {
    step(g, 0.7);
    const roundBefore = g.round;
    hitCoreKeepAwaiting(g);
    if (g.round === roundBefore) g.balls = [];
  }
  assert.equal(g.round, 3);
  assert.ok(g.score > scoreBefore);
  assert.deepEqual(tableLayoutIssues(g.table), []);
  assert.equal(g.missions.length, 4);
  assert.equal(g.balls[0].awaiting, true);
  assert.ok(shareResultText(g).includes("Round 3"));
});

test("Endless Flux uses normal ball loss and ends after three drains", () => {
  const g = createRun({ mode: "endless", seed: 5 });
  beginRun(g);
  for (let n = 1; n <= 3; n++) {
    const ball = g.balls.find((b) => b.awaiting);
    assert.ok(ball, "a ball waits on the plunger");
    ball.awaiting = false;
    ball.inLane = false;
    ball.y = PLAY_H + 60;
    updateRun(g, 1 / 240);
    if (n < 3) {
      assert.equal(g.ballsLeft, 3 - n);
      assert.equal(g.status, "playing");
    }
  }
  assert.equal(g.ballsLeft, 0);
  assert.equal(g.status, "over");
  const hud = snapshotHud(g);
  assert.equal(hud.mode, "endless");
  assert.equal(hud.status, "over");
});

test("Endless Flux auto-flip sessions on generated tables stay fair", () => {
  for (const seed of [7, 42, 1337]) {
    for (let round = 1; round <= 3; round++) {
      const g = createRun({ mode: "endless", seed, round, ballTypeId: "chrome" });
      beginRun(g);
      let hold = false;
      let chargeTime = 0;
      let flipTimer = 0;
      let flipHold = false;
      for (let frame = 0; frame < 60 * 10; frame++) {
        updateRun(g, 1 / 60);
        const awaiting = g.balls.find((b) => b.awaiting);
        if (awaiting) {
          if (!hold) {
            setPlunger(g, true);
            hold = true;
            chargeTime = 0;
          }
          chargeTime += 1 / 60;
          if (chargeTime > 0.55) {
            setPlunger(g, false);
            hold = false;
          }
        } else {
          hold = false;
        }
        flipTimer += 1 / 60;
        if (flipHold) {
          if (flipTimer > 0.14) {
            pressFlipper(g, "left", false);
            pressFlipper(g, "right", false);
            flipHold = false;
            flipTimer = 0;
          }
        } else if (flipTimer > 0.5 && g.balls.some((b) => b.y > 540 && !b.awaiting)) {
          pressFlipper(g, "left", true);
          pressFlipper(g, "right", true);
          flipHold = true;
          flipTimer = 0;
        }
        for (const ball of g.balls) {
          assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y), "finite position");
          assert.ok(Number.isFinite(ball.vx) && Number.isFinite(ball.vy), "finite velocity");
          if (!ball.awaiting) {
            assert.ok(ball.x >= 0 && ball.x <= PLAY_W, `x stays in table for seed ${seed} round ${round}`);
            assert.ok(ball.y >= -10 && ball.y <= PLAY_H + 40, `y stays in table for seed ${seed} round ${round}`);
          }
        }
        assert.ok(g.score >= 0 && Number.isFinite(g.score));
        if (g.status === "over") break;
      }
      assert.ok(g.score > 0, `seed ${seed} round ${round} scores during play`);
      assert.ok(["playing", "over"].includes(g.status));
      assert.equal(g.round, round, "a short session does not skip rounds");
    }
  }
});

test("beginRun loads a ball in the launch lane and launch sends it up", () => {
  const g = newRun();
  updateRun(g, 1 / 60);
  assert.equal(g.balls.length, 0, "a ready run does not simulate");
  beginRun(g);
  assert.equal(g.status, "playing");
  assert.equal(g.balls.length, 1);
  const ball = g.balls[0];
  assert.equal(ball.awaiting, true);
  assert.equal(ball.inLane, true);
  assert.ok(ball.x > 356 && ball.y > 650);

  // Tap launch: short charge still clears the lane.
  setPlunger(g, true);
  step(g, 0.1);
  assert.ok(g.plungerCharge > 0.05 && g.plungerCharge < 0.3);
  setPlunger(g, false);
  assert.equal(g.balls[0].awaiting, false);
  assert.ok(g.balls[0].vy < -1100);
  const startY = g.balls[0].y;
  step(g, 0.2);
  assert.ok(g.balls[0].y < startY, "the ball climbs the lane");

  // Full charge gives more speed than a tap.
  const g2 = newRun();
  beginRun(g2);
  setPlunger(g2, true);
  step(g2, 1.2);
  assert.equal(g2.plungerCharge, 1);
  setPlunger(g2, false);
  assert.ok(g2.balls[0].vy < -1350);
});

test("cancelPlunger drops the charge without launching", () => {
  const g = newRun();
  beginRun(g);
  setPlunger(g, true);
  step(g, 0.4);
  assert.ok(g.plungerCharge > 0.3);
  cancelPlunger(g);
  assert.equal(g.plungerHeld, false);
  assert.equal(g.plungerCharge, 0);
  assert.equal(g.balls[0].awaiting, true);
  assert.ok(Math.abs(g.balls[0].vy) < 5, "the ball rests on the plunger");
});

test("a launched ball curves around the top and enters the playfield", () => {
  const g = newRun();
  beginRun(g);
  setPlunger(g, true);
  step(g, 0.9);
  setPlunger(g, false);
  let maxUp = 0;
  let leftLane = false;
  for (let i = 0; i < 150; i++) {
    updateRun(g, 1 / 60);
    const ball = g.balls[0];
    if (!ball) break;
    if (ball.inLane === false && ball.x < 340) leftLane = true;
    if (ball.y < 120) maxUp++;
    assert.ok(ball.x >= BALL_R - 1 && ball.x <= PLAY_W - BALL_R + 1);
    assert.ok(ball.y > -20 && ball.y < PLAY_H + 60);
  }
  assert.ok(maxUp > 0, "ball travels to the top of the table");
  assert.equal(leftLane, true, "ball leaves the launch lane");
  assert.ok(g.score > 0, "the top rollovers and bumpers award points");
  assert.equal(g.ballsLeft, 3);
});

test("the one-way gate stops a ball from falling back down the launch lane", () => {
  const g = startRun();
  setBall(g, 373, 104, 0, 180);
  step(g, 0.35);
  const ball = g.balls[0];
  assert.ok(ball);
  assert.ok(ball.y < LANE_GUARD_Y, `ball stays above the lane gate, y=${ball.y.toFixed(1)}`);
  assert.ok(ball.vy < 0, "the gate bounces the ball back up");
});

const LANE_GUARD_Y = 170;

test("walls reflect a fast ball and the speed cap holds", () => {
  const g = startRun();
  setBall(g, 60, 300, -900, 0);
  step(g, 0.08);
  let ball = g.balls[0];
  assert.ok(ball.vx > 0, "left wall sends the ball right");
  setBall(g, 200, 300, 1500, 1200);
  updateRun(g, 1 / 240);
  ball = g.balls[0];
  assert.ok(Math.hypot(ball.vx, ball.vy) <= MAX_BALL_SPEED + 1);
});

test("flippers swing up when pressed, rest when released and kick a ball upward", () => {
  const g = startRun();
  const rest = g.flippers[0].angle;
  pressFlipper(g, "left", true);
  step(g, 0.02);
  assert.ok(g.flippers[0].angle < rest, "left flipper swings up");
  assert.ok(g.flippers[0].omega < 0);
  step(g, 0.04);
  pressFlipper(g, "left", false);
  step(g, 0.12);
  assert.ok(Math.abs(g.flippers[0].angle - rest) < 0.02, "left flipper returns to rest");

  const rightRest = g.flippers[1].angle;
  pressFlipper(g, "right", true);
  step(g, 0.06);
  assert.ok(g.flippers[1].angle > rightRest, "right flipper swings up");
  pressFlipper(g, "right", false);

  // Put a ball on the left flipper and flip.
  const g2 = startRun();
  setBall(g2, 156, 636, 0, 160);
  pressFlipper(g2, "left", true);
  step(g2, 0.09);
  const ball = g2.balls[0];
  assert.ok(ball, "ball is still in play");
  assert.ok(ball.vy < -400, `flipper sends the ball upward, vy=${ball.vy.toFixed(0)}`);
  const speed = Math.hypot(ball.vx, ball.vy);
  assert.ok(speed <= MAX_BALL_SPEED + 1);
});

test("bumpers bounce and score 100 base points and charge Flux", () => {
  const g = startRun();
  const bumper = g.bumpers[0];
  setBall(g, bumper.x, bumper.y - bumper.r - BALL_R - 1.5, 0, 260);
  step(g, 0.1);
  assert.equal(g.stats.bumperHits, 1);
  assert.equal(g.score, 100);
  assert.equal(g.flux, 4);
  assert.ok(g.bumpers[0].pulse > 0);
  assert.equal(g.combo, 1);
  assert.ok(g.balls[0].vy < -300, "bumper kicks the ball up");
  assert.ok(g.missions.find((m) => m.kind === "bumpers").progress >= 1);
  assert.ok(drainSounds(g).includes("bumper"));
});

test("ball types change scoring: plasma bumper bonus, gold multiplier", () => {
  const chrome = startRun({ ballTypeId: "chrome" });
  hitBumperOnce(chrome);
  assert.equal(chrome.score, 100);

  const plasma = startRun({ ballTypeId: "plasma" });
  hitBumperOnce(plasma);
  assert.equal(plasma.score, 150);

  const gold = startRun({ ballTypeId: "gold" });
  hitBumperOnce(gold);
  assert.equal(gold.score, 125);
});

test("drop targets score, complete a bank and reset after a short pause", () => {
  const g = startRun();
  for (let i = 0; i < 4; i++) {
    assert.equal(g.targets[i].down, false);
    hitTargetOnce(g, i);
    assert.equal(g.targets[i].down, true, `target ${i} drops`);
  }
  assert.equal(g.stats.targetHits, 4);
  assert.equal(g.targets.every((t) => t.down), true);
  assert.ok(g.bankReset > 0, "bank reset timer is running");
  assert.ok(g.score >= 4 * 500 + 5000, "bank clear award is added");
  assert.equal(g.targets.some((t) => t.down === false) || true, true);

  // Wait for the bank to rise again (no balls needed for timers).
  step(g, 1.3);
  assert.equal(g.targets.every((t) => !t.down), true, "targets reset after the pause");
  assert.equal(g.missions.find((m) => m.kind === "targets").progress, 4);
});

test("fireball bursts targets, lightning builds combo and target lock doubles", () => {
  const fire = startRun({ ballTypeId: "fireball" });
  hitTargetOnce(fire, 0);
  assert.equal(fire.score, 500 + 300);
  assert.equal(fire.combo, 1, "target hit counts once");

  const lightning = startRun({ ballTypeId: "lightning" });
  hitTargetOnce(lightning, 0);
  assert.equal(lightning.score, 500);
  assert.equal(lightning.combo, 3, "target hit plus two combo steps");

  const locked = startRun();
  locked.nextPower = POWER_ORDER.indexOf("targetlock");
  locked.flux = 100;
  assert.equal(activateFlux(locked), true);
  hitTargetOnce(locked, 0);
  assert.equal(locked.score, 1000);
});

test("spinner awards six rotations of 250 points", () => {
  const g = startRun({ tableId: "galaxy-wars" });
  setBall(g, g.spinner.x, g.spinner.y, 0, -60);
  updateRun(g, 1 / 240);
  g.balls = [];
  assert.ok(g.spinner.timer > 0);
  step(g, 1.1);
  assert.equal(g.stats.spins, 6);
  assert.ok(g.score >= 1500);
  assert.ok(g.missions.find((m) => m.kind === "spinner").progress >= 6);
});

test("loop and ramp sensors score 3000 and 2500 with a cooldown", () => {
  const g = startRun();
  hitOrbitOnce(g, 0);
  assert.equal(g.stats.loops, 1);
  assert.ok(g.score >= 3000);
  hitOrbitOnce(g, 0);
  assert.equal(g.stats.loops, 1, "second pass is blocked by the cooldown");
  step(g, 1.7);
  hitOrbitOnce(g, 0);
  assert.equal(g.stats.loops, 2);
  hitOrbitOnce(g, 1);
  assert.equal(g.stats.ramps, 1);
  assert.ok(g.score >= 3000 + 3000 + 2500);
  assert.equal(g.missions.find((m) => m.kind === "orbit").progress, 3);
});

test("jackpot pays 25,000 and waits for its cooldown", () => {
  const g = startRun();
  hitCoreOnce(g);
  assert.equal(g.stats.jackpots, 1);
  assert.ok(g.score >= 25000, "jackpot pays at least 25,000");
  assert.ok(g.jackpotCooldown > 3);
  const afterFirst = g.score;
  hitCoreOnce(g);
  assert.equal(g.stats.jackpots, 1, "jackpot does not repeat during cooldown");
  assert.equal(g.score, afterFirst);
  assert.equal(g.missions.find((m) => m.kind === "jackpot").progress, 1);
  step(g, 4.2);
  hitCoreOnce(g);
  assert.equal(g.stats.jackpots, 2);
});

test("combo and score boost raise the multiplier", () => {
  const g = startRun();
  g.combo = 4;
  g.comboTimer = 3;
  hitBumperOnce(g);
  // Combo 4 gives x2, then the hit adds one combo.
  assert.equal(g.score, 200);
  step(g, 0.2);
  g.combo = 4;
  g.comboTimer = 3;
  g.nextPower = POWER_ORDER.indexOf("scoreboost");
  g.flux = 100;
  activateFlux(g);
  g.combo = 4;
  g.comboTimer = 3;
  const before = g.score;
  hitBumperOnce(g);
  assert.equal(g.score - before, 400, "score boost doubles the combo total");
  assert.equal(snapshotHud(g).fluxReady, false);
  step(g, 3.1);
  assert.equal(g.combo, 0, "combo resets when the timer runs out");
});

test("finishing all missions starts the boss, and beating it unlocks the super jackpot", () => {
  const g = startRun();
  // Targets: 6 hits across two banks.
  for (let n = 0; n < 6; n++) {
    if (g.bankReset > 0) {
      step(g, 1.3);
      step(g, 0.3);
    }
    hitTargetOnce(g, n % 4);
  }
  // Bumpers: 6 hits with cooldown gaps.
  for (let n = 0; n < 6; n++) {
    hitBumperOnce(g, n % 3);
    step(g, 0.16);
  }
  // Orbits: 3 completions.
  for (let n = 0; n < 3; n++) {
    hitOrbitOnce(g, n % 2);
    step(g, 1.7);
  }
  const missions = Object.fromEntries(g.missions.map((m) => [m.kind, m]));
  assert.equal(missions.targets.done, true, "target mission done");
  assert.equal(missions.bumpers.done, true, "bumper mission done");
  assert.equal(missions.orbit.done, true, "orbit mission done");
  assert.equal(g.boss.active, false, "boss waits for the final mission");
  assert.equal(g.boss.defeated, 0);

  step(g, 0.7);
  hitCoreOnce(g);
  const finalJackpot = g.missions.find((m) => m.kind === "jackpot");
  assert.equal(finalJackpot.done, true);
  assert.equal(g.boss.active, true, "boss enters after the last mission");
  assert.equal(g.boss.hp, 6);
  assert.equal(g.boss.name, "THE TITAN");

  for (let n = 0; n < 6; n++) {
    step(g, 0.7);
    hitCoreOnce(g);
  }
  assert.equal(g.boss.hp, 0);
  assert.equal(g.boss.active, false);
  assert.equal(g.boss.defeated, 1);
  assert.equal(g.mastered, true, "table is mastered");
  assert.equal(g.stats.bosses, 1);
  assert.equal(jackpotBase(g), 100000);

  step(g, 1.4);
  const before = g.score;
  hitCoreOnce(g);
  assert.equal(g.stats.jackpots, 2);
  assert.ok(g.score - before >= 100000, "super jackpot pays at least 100,000");
  assert.equal(snapshotHud(g).jackpotLabel, "SUPER JACKPOT");
});

test("boss rush walks through the boss roster with rising health", () => {
  const g = startRun({ mode: "bossrush" });
  assert.equal(g.boss.active, true);
  assert.equal(g.boss.hp, 8);
  for (let n = 0; n < 8; n++) {
    step(g, 0.7);
    hitCoreOnce(g);
  }
  assert.equal(g.boss.defeated, 1);
  assert.equal(g.boss.active, true, "the next boss enters at once");
  assert.equal(g.boss.index, 1);
  assert.equal(g.boss.name, BOSS_ORDER[1]);
  assert.equal(g.boss.maxHp, 10);
  assert.equal(g.boss.hp, 10);
  assert.equal(g.mastered, false);
  assert.equal(snapshotHud(g).jackpotLabel, "BOSS CORE");
});

test("Flux meter triggers each of the twelve power-ups in order", () => {
  const g = startRun();
  assert.equal(activateFlux(g), false, "not ready at zero Flux");
  for (let i = 0; i < POWER_ORDER.length; i++) {
    const a = newRun();
    beginRun(a);
    a.flux = 100;
    a.nextPower = i;
    const beforeBalls = a.ballsLeft;
    assert.equal(activateFlux(a), true, `power ${POWER_ORDER[i]} fires`);
    assert.equal(a.flux, 0);
    assert.equal(a.nextPower, (i + 1) % POWER_ORDER.length);
    const id = POWER_ORDER[i];
    if (id === "multiball") {
      assert.ok(a.balls.length >= 3, "multiball puts three balls on the table");
      assert.equal(a.balls.every((ball) => !ball.awaiting), true);
    } else if (id === "extraball") {
      assert.equal(a.ballsLeft, beforeBalls + 1);
    } else if (id === "shield") {
      assert.equal(a.shields, 1);
    } else if (id === "ballsave") {
      assert.ok(a.saveTimer > 0);
    } else {
      assert.equal(a.effects[0]?.id, id, `${id} effect is active`);
      assert.ok(a.effects[0].time > 0);
    }
  }
  void g;
});

test("slow time slows the ball and magnet mode pulls it toward a bumper", () => {
  const normal = startRun();
  setBall(normal, 200, 250, 0, 0);
  step(normal, 0.3);
  const normalY = normal.balls[0].y;

  const slow = startRun();
  slow.nextPower = POWER_ORDER.indexOf("slowtime");
  slow.flux = 100;
  activateFlux(slow);
  setBall(slow, 200, 250, 0, 0);
  step(slow, 0.3);
  const slowY = slow.balls[0].y;
  assert.ok(slowY < normalY, "slow time gives shorter travel");

  const control = startRun();
  setBall(control, 108, 330, 0, -60);
  step(control, 0.25);
  const controlBall = control.balls[0];
  assert.ok(controlBall && controlBall.x < 108.2, "control ball falls nearly straight");

  const magnet = startRun();
  magnet.nextPower = POWER_ORDER.indexOf("magnet");
  magnet.flux = 100;
  activateFlux(magnet);
  setBall(magnet, 108, 330, 0, -60);
  step(magnet, 0.25);
  const ball = magnet.balls[0];
  assert.ok(ball, "ball still in play");
  assert.ok(ball.x > 109, `magnet pulls the ball toward the bumpers, x=${ball.x.toFixed(1)}`);
  assert.ok(ball.x > controlBall.x + 0.8, "magnet moves the ball more than gravity alone");
});

test("multiball drains do not cost a ball until every ball is gone", () => {
  const g = newRun();
  beginRun(g);
  g.nextPower = POWER_ORDER.indexOf("multiball");
  g.flux = 100;
  activateFlux(g);
  assert.ok(g.balls.length >= 3);
  const count = g.balls.length;
  drainBall(g);
  assert.equal(g.balls.length, count - 1);
  assert.equal(g.ballsLeft, 3, "one drain in multiball is free");
  assert.equal(g.status, "playing");
  while (g.balls.some((ball) => !ball.awaiting)) drainBall(g);
  assert.equal(g.ballsLeft, 2, "the last drain costs a ball");
  assert.equal(g.balls.length, 1);
  assert.equal(g.balls[0].awaiting, true);
});

test("ball save and energy shield each rescue one drain", () => {
  const save = newRun();
  beginRun(save);
  save.nextPower = POWER_ORDER.indexOf("ballsave");
  save.flux = 100;
  activateFlux(save);
  drainBall(save);
  assert.equal(save.ballsLeft, 3);
  assert.equal(save.saveTimer, 0);
  assert.equal(save.balls[0].awaiting, true);
  drainBall(save);
  assert.equal(save.ballsLeft, 2, "the next drain counts");

  const shield = newRun();
  beginRun(shield);
  shield.nextPower = POWER_ORDER.indexOf("shield");
  shield.flux = 100;
  activateFlux(shield);
  drainBall(shield);
  assert.equal(shield.shields, 0);
  assert.equal(shield.ballsLeft, 3);
  assert.equal(shield.balls[0].awaiting, true);
});

test("three drains end classic play and produce a share result", () => {
  const g = newRun();
  beginRun(g);
  g.score = 43210;
  drainBall(g);
  assert.equal(g.ballsLeft, 2);
  assert.equal(g.status, "playing");
  assert.equal(g.balls[0].awaiting, true);
  drainBall(g);
  assert.equal(g.ballsLeft, 1);
  drainBall(g);
  assert.equal(g.ballsLeft, 0);
  assert.equal(g.status, "over");
  assert.equal(g.balls.length, 0);
  const text = shareResultText(g);
  assert.match(text, /Cyber City/);
  assert.match(text, /43,210/);
  assert.match(text, /Classic Pinball/);
  assert.ok(drainSounds(g).includes("gameover"));
  // No updates after game over.
  const frozen = g.elapsed;
  step(g, 0.2);
  assert.equal(g.elapsed, frozen);
});

test("time attack returns balls until the clock runs out", () => {
  const g = newRun({ mode: "time" });
  beginRun(g);
  g.timeLeft = 5;
  drainBall(g);
  assert.equal(g.ballsLeft, 0, "time attack does not count balls");
  assert.equal(g.status, "playing");
  assert.equal(g.balls[0].awaiting, true);
  assert.ok(g.timeLeft < 5 && g.timeLeft > 4);
  g.timeLeft = 0.03;
  step(g, 0.1);
  assert.equal(g.status, "over");
  assert.equal(snapshotHud(g).timeLeft, 0);
});

test("nudging moves the ball and three fast nudges trigger a tilt lock", () => {
  const g = startRun();
  setBall(g, 200, 420, 0, 0);
  assert.equal(nudge(g, 1), true);
  assert.ok(g.balls[0].vx > 80);
  assert.equal(g.tilt, 36);
  assert.equal(g.stats.nudges, 1);
  assert.equal(nudge(g, 1), false, "nudge cooldown blocks a double tap");
  step(g, 0.33);
  assert.equal(nudge(g, -1), true);
  step(g, 0.33);
  assert.equal(nudge(g, 1), true);
  assert.ok(g.tilt >= 66, "third nudge raises the tilt warning");
  step(g, 0.33);
  assert.equal(nudge(g, 1), true);
  assert.ok(g.tilt >= 100);
  assert.ok(g.tiltLock > 1.4, "a fourth quick nudge locks the flippers");
  pressFlipper(g, "left", true);
  assert.equal(g.flippers[0].active, false);
  step(g, 1.7);
  assert.equal(g.tiltLock, 0);
  assert.equal(g.tilt, 0);
  pressFlipper(g, "left", true);
  assert.equal(g.flippers[0].active, true);
  // The nudge applies a small kick only to balls in play.
  const awaitRun = newRun();
  beginRun(awaitRun);
  assert.equal(nudge(awaitRun, 1), false);
});

test("pause freezes play and resume continues it", () => {
  const g = startRun();
  setBall(g, 200, 300, 0, 0);
  step(g, 0.1);
  const y = g.balls[0].y;
  pauseRun(g);
  assert.equal(g.status, "paused");
  updateRun(g, 0.5);
  assert.equal(g.balls[0].y, y);
  resumeRun(g);
  step(g, 0.1);
  assert.ok(g.balls[0].y > y);
});

test("HUD snapshot reports score, mission, jackpot and Flux readiness", () => {
  const g = startRun();
  let hud = snapshotHud(g);
  assert.equal(hud.score, 0);
  assert.equal(hud.tableName, "Cyber City");
  assert.equal(hud.ballTypeName, "Chrome Ball");
  assert.equal(hud.ballsInPlay, 0);
  assert.equal(hud.fluxReady, false);
  assert.equal(hud.nextPower, "multiball");
  assert.equal(hud.nextPowerName, "Multiball");
  assert.equal(hud.activeMission.title, "Hack the Network");
  assert.equal(hud.activeMission.goal, 6);
  assert.equal(hud.missionTotal, 4);
  assert.equal(hud.missionsDone, 0);
  assert.equal(hud.jackpotLabel, "JACKPOT");
  assert.equal(hud.jackpotValue, 25000);

  g.flux = 100;
  g.combo = 12;
  g.comboTimer = 3;
  hud = snapshotHud(g);
  assert.equal(hud.fluxReady, true);
  assert.equal(hud.multiplier, 4);
  assert.equal(hud.jackpotValue, 100000);
  g.nextPower = POWER_ORDER.indexOf("scoreboost");
  g.flux = 100;
  activateFlux(g);
  hud = snapshotHud(g);
  assert.equal(hud.effects.length, 1);
  assert.equal(hud.effects[0].name, "Score Boost");
  assert.equal(hud.multiplier, 8);
});

test("formatting and credits helpers", () => {
  assert.equal(formatScore(0), "0");
  assert.equal(formatScore(12500), "12,500");
  assert.equal(formatScore(1234567), "1,234,567");
  assert.equal(creditsEarned(0), 0);
  assert.equal(creditsEarned(499), 0);
  assert.equal(creditsEarned(500), 1);
  assert.equal(creditsEarned(5000), 10);
  assert.equal(creditsEarned(123456), 246);
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(utcDayKey(new Date("2026-12-18T12:00:00Z")), "2026-12-18");
  assert.equal(utcDayKey(new Date("2026-12-18T23:59:00-05:00")), "2026-12-18");
  assert.equal(utcDayKey(new Date("2026-12-19T00:00:00-05:00")), "2026-12-19");
  assert.equal(hashText("abc"), hashText("abc"));
  assert.notEqual(hashText("abc"), hashText("abd"));
});

test("fixed tables each have one unique special part", () => {
  const specials = TABLES.map((table) => table.special);
  assert.equal(new Set(specials).size, TABLES.length);
  for (const table of TABLES) {
    assert.ok(table.special && SPECIAL_INFO[table.special]);
  }
  assert.equal(tableById("cyber-city").special, "kickback");
  assert.equal(tableById("galaxy-wars").special, "double-ramp");
  assert.equal(tableById("inferno").special, "hot-bumpers");
  assert.equal(tableById("deep-blue").special, "shore-save");
  assert.equal(tableById("haunted-house").special, "high-jackpot");
  assert.equal(tableById("machine-world").special, "flux-boost");
});

test("high jackpot table raises the jackpot base", () => {
  const house = newRun({ tableId: "haunted-house" });
  const city = newRun({ tableId: "cyber-city" });
  assert.equal(jackpotBase(house), 32500);
  assert.equal(jackpotBase(city), 25000);
});

test("high jackpot pays 32,500 on a real core hit", () => {
  for (const [tableId, expected] of [["haunted-house", 32500], ["cyber-city", 25000]]) {
    const g = startRun({ tableId });
    g.score = 0;
    g.combo = 0;
    g.missions = [];
    g.jackpotCooldown = 0;
    g.coreCooldown = 0;
    hitCoreKeepAwaiting(g);
    assert.equal(g.score, expected, tableId);
  }
  const mastered = startRun({ tableId: "haunted-house" });
  mastered.score = 0;
  mastered.combo = 0;
  mastered.missions = [];
  mastered.mastered = true;
  mastered.jackpotCooldown = 0;
  mastered.coreCooldown = 0;
  hitCoreKeepAwaiting(mastered);
  assert.equal(mastered.score, 100000);
});

test("ball prices match the new credit balance", () => {
  const costs = Object.fromEntries(BALL_TYPES.map((ball) => [ball.id, ball.cost]));
  assert.deepEqual(costs, { chrome: 0, plasma: 200, fireball: 400, lightning: 600, gold: 800 });
});

test("mastery goals count on fixed tables only", () => {
  const g = newRun();
  g.score = 250000;
  g.stats.bosses = 1;
  g.stats.maxCombo = 12;
  assert.deepEqual(masteryEarned(g), ["boss", "combo", "score"]);
  const endless = newRun({ mode: "endless" });
  endless.score = 999999;
  endless.stats.bosses = 3;
  endless.stats.maxCombo = 20;
  assert.deepEqual(masteryEarned(endless), []);
});

test("endless runs encode and decode to a paused save", () => {
  const g = newRun({ mode: "endless" });
  beginRun(g);
  g.score = 4321;
  g.round = 3;
  const raw = encodeRun(g);
  const restored = decodeRun(raw);
  assert.ok(restored);
  assert.equal(restored.status, "paused");
  assert.equal(restored.score, 4321);
  assert.equal(restored.round, 3);
  assert.equal(restored.endlessSeed, g.endlessSeed);
  assert.equal(restored.sounds.length, 0);
  assert.ok(restored.geometry.segments.length > 0);
  assert.equal(decodeRun("not json"), null);
  assert.equal(decodeRun(""), null);
  const classic = newRun();
  beginRun(classic);
  assert.equal(decodeRun(encodeRun(classic)), null);
});

test("custom table choices validate, encode and build a playable table", () => {
  const choice = { name: "Test Table", bumper: 1, target: 1, spinner: 3, palette: 4 };
  assert.deepEqual(normalizeCustomChoice(choice), choice);
  assert.equal(customTableIssues(choice).length, 0);
  assert.ok(customTableIssues({ name: "Blocked", bumper: 1, target: 2, spinner: 0, palette: 0 }).length > 0);
  const code = encodeCustomChoice(choice);
  assert.ok(code.startsWith("FB1-1-1-3-4-"));
  assert.deepEqual(decodeCustomChoice(code), choice);
  assert.equal(decodeCustomChoice("FB1-9-0-0-0-x"), null);
  assert.equal(decodeCustomChoice("bad"), null);
  const table = buildCustomTable(choice);
  assert.equal(table.id, "custom");
  assert.equal(table.name, "Test Table");
  assert.equal(table.special, undefined);
  assert.equal(tableGeometry().gates.length, 1);
  const g = createRun({ mode: "classic", custom: choice, ballTypeId: "chrome" });
  assert.equal(g.tableId, "custom");
  assert.equal(g.table.name, "Test Table");
  assert.ok(CUSTOM_OPTIONS.palettes.length >= 6);
});

test("every table geometry has a valid outer frame and launch lane", () => {
  for (const table of TABLES) {
    const geo = tableGeometry();
    assert.ok(geo.segments.length >= 25);
    assert.equal(geo.gates.length, 1);
    assert.ok(geo.segments.some((s) => s.kind === "sling" && s.side === "left"));
    assert.ok(geo.segments.some((s) => s.kind === "sling" && s.side === "right"));
    const slingLeft = geo.segments.find((s) => s.kind === "sling" && s.side === "left");
    assert.ok(slingLeft.bx > slingLeft.ax, "left slingshot faces the playfield");
    for (const s of geo.segments) {
      assert.ok(Number.isFinite(s.ax) && Number.isFinite(s.ay) && Number.isFinite(s.bx) && Number.isFinite(s.by));
      assert.ok(s.ax >= -1 && s.ax <= PLAY_W + 1);
      assert.ok(s.ay >= 0 && s.ay <= PLAY_H);
    }
  }
  assert.equal(tableGeometry().gates[0].kind, "gate");
});

test("every table plays a fair auto-flip session without breaking the ball", () => {
  for (const table of TABLES) {
    const g = createRun({ tableId: table.id, mode: "classic", ballTypeId: "chrome" });
    beginRun(g);
    let hold = false;
    let chargeTime = 0;
    let flipTimer = 0;
    let flipHold = false;
    for (let frame = 0; frame < 60 * 12; frame++) {
      updateRun(g, 1 / 60);
      const awaiting = g.balls.find((b) => b.awaiting);
      if (awaiting) {
        if (!hold) {
          setPlunger(g, true);
          hold = true;
          chargeTime = 0;
        }
        chargeTime += 1 / 60;
        if (chargeTime > 0.55) {
          setPlunger(g, false);
          hold = false;
        }
      } else {
        hold = false;
      }
      flipTimer += 1 / 60;
      if (flipHold) {
        if (flipTimer > 0.14) {
          pressFlipper(g, "left", false);
          pressFlipper(g, "right", false);
          flipHold = false;
          flipTimer = 0;
        }
      } else if (flipTimer > 0.5 && g.balls.some((b) => b.y > 540 && !b.awaiting)) {
        pressFlipper(g, "left", true);
        pressFlipper(g, "right", true);
        flipHold = true;
        flipTimer = 0;
      }
      for (const ball of g.balls) {
        assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y), "finite position");
        assert.ok(Number.isFinite(ball.vx) && Number.isFinite(ball.vy), "finite velocity");
        if (!ball.awaiting) {
          assert.ok(ball.x >= 0 && ball.x <= PLAY_W, `x stays in table for ${table.id}: ${ball.x}`);
          assert.ok(ball.y >= -10 && ball.y <= PLAY_H + 40, `y stays in table for ${table.id}: ${ball.y}`);
        }
      }
      assert.ok(g.score >= 0 && Number.isFinite(g.score));
      if (g.status === "over") break;
    }
    assert.ok(g.score > 0, `${table.id} scores during launch and play`);
    assert.ok(g.ballsLeft >= 0 && g.ballsLeft <= 4, "ball count stays sane");
    assert.ok(g.elapsed >= 2, "the run simulated");
    assert.ok(["playing", "over"].includes(g.status));
  }
});
