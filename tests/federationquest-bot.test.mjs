/**
 * Bot playtest for Federation Quest.
 *
 * A controller bot plays all 12 levels of the 4 galaxies with real inputs
 * only: it runs right, holds the fire button, jumps at walls, pits, spikes and
 * enemies, holds jump while rising, waits for timed beams to dim, and holds
 * ground in front of each boss while its bolts shoot down the boss orbs. It
 * never edits the run state, so a level counts as cleared only when real
 * inputs finish it, boss included.
 *
 * Run with: npm run test:federationquest-bot
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../node_modules/.cache/federationquest");
const C = require(path.join(dir, "content.js"));
const L = require(path.join(dir, "levels.js"));
const E = require(path.join(dir, "engine.js"));
const { T, TILE, PHYS, MAX_LIVES } = C;

const DT = 1 / 60;
const MAX_GAME_TIME = 200;

function tileAt(level, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= level.cols || ty >= C.ROWS) return T.EMPTY;
  return level.tiles[ty * level.cols + tx];
}

/** True if a body can stand on the top of the tile at (px, py). */
function floorAt(level, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  const t = tileAt(level, tx, ty);
  return t === T.GROUND || t === T.BLOCK || t === T.ROCK || t === T.PLATFORM;
}

/** True when floor sits within `depth` pixels below (px, feet). */
function floorUnder(level, px, feet, depth = 120) {
  const tx = Math.floor(px / TILE);
  const ty0 = Math.floor(feet / TILE);
  for (let ty = ty0; ty < C.ROWS; ty++) {
    const t = tileAt(level, tx, ty);
    if (t === T.GROUND || t === T.BLOCK || t === T.ROCK || t === T.PLATFORM) {
      return ty * TILE - feet <= depth;
    }
    if (ty * TILE - feet > depth) break;
  }
  return false;
}

/** The simple controller bot. It returns one input for the next frame. */
function botInput(g, mem) {
  const p = g.player;
  const level = g.level;
  const inp = { left: false, right: true, jump: false, shoot: true };
  if (g.status !== "playing" || p.dead) return inp;

  const feet = p.y + p.h;
  const front = p.x + p.w;
  let want = false;

  // A wall, step or block directly ahead: jump over it.
  for (let d = 2; d <= 10 && !want; d += 4) {
    for (let y = p.y + 6; y <= feet - 6; y += 8) {
      const t = tileAt(level, Math.floor((front + d) / TILE), Math.floor(y / TILE));
      if (t === T.GROUND || t === T.BLOCK || t === T.ROCK) {
        want = true;
        break;
      }
    }
  }

  // A pit ahead: no floor below Nova's feet within a short look-ahead. Only
  // probe below the feet, so a floating rock or platform overhead never hides
  // a real pit. A raised step or a lower terrace still counts as floor (the
  // wall check handles the step).
  for (let d = 4; d <= 22 && !want; d += 6) {
    let floor = false;
    for (const dy of [6, 46, 90, 140]) {
      if (floorAt(level, front + d, feet + dy)) {
        floor = true;
        break;
      }
    }
    if (!floor) want = true;
  }

  // Spikes ahead: jump before touching them. A look-ahead of 40px leaves
  // enough of the jump arc to clear a 3-tile spike strip and land clear.
  for (let d = 4; d <= 40 && !want; d += 6) {
    for (let dy = 8; dy <= p.h - 4; dy += 8) {
      if (tileAt(level, Math.floor((front + d) / TILE), Math.floor((p.y + dy) / TILE)) === T.SPIKE) {
        want = true;
        break;
      }
    }
  }

  // A landing zone that holds spikes or a pit: do not hop an enemy into it.
  let landingUnsafe = false;
  for (let d = 10; d <= 185; d += 10) {
    const tx = Math.floor((front + d) / TILE);
    let floor = false;
    let spike = false;
    for (let ty = 5; ty < C.ROWS; ty++) {
      const t = tileAt(level, tx, ty);
      if (t === T.GROUND || t === T.BLOCK || t === T.PLATFORM) {
        // Only count floor at or below the row that is out of reach from here.
        if (ty * TILE > p.y - 96) floor = true;
      }
      if (t === T.SPIKE) spike = true;
    }
    if (!floor || spike) landingUnsafe = true;
  }

  // True when a low ceiling (a tunnel roof or a floating rock) sits above the
  // jump arc just ahead: a hop there would bonk and land short.
  const headBlocked = () => {
    for (let t = 0.06; t <= 0.5; t += 0.08) {
      const px = front + PHYS.runSpeed * 0.9 * t - 4;
      for (let yy = p.y - 104; yy <= p.y - 6; yy += 14) {
        for (const dx of [0, 12]) {
          const tt = tileAt(level, Math.floor((px + dx) / TILE), Math.floor(yy / TILE));
          if (tt === T.GROUND || tt === T.BLOCK || tt === T.ROCK) return true;
        }
      }
    }
    return false;
  };
  const ceiling = headBlocked();

  // Ground enemies ahead: hop over them when the landing is safe and the jump
  // has clear air. Otherwise the held fire clears them from a distance. Never
  // hop toward an enemy that waits on a higher ledge: its bolts would pass
  // under it, so walk to the step and let the step jump land on top instead.
  let flee = false;
  for (const e of g.enemies) {
    if (e.state !== "alive") continue;
    const box =
      e.kind === "flyer"
        ? { x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h }
        : { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
    const gap = box.x - front;
    const vert = Math.abs(box.y - p.y);
    const reach = e.kind === "spiky" ? 84 : 70;
    const raised = e.kind !== "flyer" && box.y + box.h < feet - 12;
    if (gap > -14 && gap < reach && vert < 84 && (!landingUnsafe || gap < 24) && !ceiling && (!raised || gap < 24)) {
      want = true;
    }
    // A leaping Hopper or a Spike Mine at point-blank range on a narrow ledge:
    // hold ground, step back and let the blaster finish it instead of jumping in.
    const fleeAt = e.kind === "crawler" ? 48 : 26;
    if (p.onGround && e.kind !== "flyer" && gap > -10 && gap < fleeAt && vert < 72 && (e.kind !== "crawler" || landingUnsafe)) {
      flee = true;
    }
  }

  // Timed energy columns: never step into a lit column. Wait at a short line in
  // front of it until it dims, then run through the gap.
  let beamWait = false;
  const hurtL = p.x + 4;
  const hurtR = p.x + p.w - 4;
  for (const bm of g.beams) {
    if (bm.period <= 0) continue;
    const left = bm.x - 10;
    const right = bm.x + 10;
    if (hurtL > right + 2) continue;
    const m = (((g.time + bm.phase) % bm.period) + bm.period) % bm.period;
    const lit = m < bm.on;
    const untilLit = bm.period - m;
    if (hurtR < left) {
      // In front of the column: stop at the short line when the column is lit
      // or about to light, or when the dim gap left is too short to cross.
      if (left - hurtR <= 46 && (lit || untilLit < 0.55)) beamWait = true;
    } else if (lit) {
      // At the edge of the column as it lights: do not walk deeper into it.
      beamWait = true;
    }
  }

  // Boss: hold ground in front of the boss and keep firing. The bolt stream
  // shoots down each boss orb before it reaches Nova. The beacon behind the
  // boss stays locked until the boss is down, so there is no reason to move on.
  let bossHold = false;
  if (g.boss && g.boss.state !== "dead") {
    const bossLeft = g.boss.x - g.boss.w / 2;
    if (bossLeft - front <= 188) bossHold = true;
  }

  // Falling asteroids: on the ground Nova can wait, stay, step left or step
  // right. A jump waits while a rock sits in the jump arc. The choice is held
  // for a moment so the bot never jitters. The held blaster breaks rocks
  // ahead before they arrive.
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const meets = (t, x, y, pad) =>
    g.asteroids.some((a) => {
      if (a.vy <= 0) return false;
      return (
        Math.abs(a.x + a.vx * t - x) < a.r + p.w / 2 + pad &&
        Math.abs(a.y + a.vy * t - y) < a.r + p.h / 2 + pad
      );
    });
  const groundSafe = (vx, horizon = 1.6, pad = 8) => {
    for (let t = 0.05; t <= horizon; t += 0.05) if (meets(t, cx + vx * t, cy, pad)) return false;
    return true;
  };
  const jumpHazard = () => {
    // Use the real run speed when moving, and a quick start from rest when not.
    const jvx = p.vx > 0 ? Math.max(p.vx, 250) : 250;
    for (let t = 0.04; t <= 0.8; t += 0.04) {
      const y = cy + PHYS.jumpVel * t + 0.5 * PHYS.gravity * t * t;
      if (meets(t, cx + jvx * t, y, 12)) return true;
    }
    return false;
  };
  // True when the body would hit a wall at px.
  const bodyBlocked = (px) => {
    for (let y = p.y + 4; y < feet - 2; y += 8) {
      const t = tileAt(level, Math.floor(px / TILE), Math.floor(y / TILE));
      if (t === T.GROUND || t === T.BLOCK || t === T.ROCK) return true;
    }
    return false;
  };
  // True when Nova can step to px: open body space, floor at the same level,
  // or one small step down with no ground enemy waiting there.
  const spotOk = (px) => {
    if (bodyBlocked(px - 6) || bodyBlocked(px) || bodyBlocked(px + 6)) return false;
    if (floorUnder(level, px, feet, 8)) return true;
    if (!floorUnder(level, px, feet, 40)) return false;
    return !g.enemies.some((e) => e.state === "alive" && e.kind !== "flyer" && Math.abs(e.x - px) < 44);
  };
  // Best ground move away from a rock: stay (0), right (1) or left (-1).
  const escape = (horizon) => {
    if (groundSafe(0, horizon, 4)) return 0;
    const rightOk = spotOk(cx + 60);
    const leftOk = spotOk(cx - 60);
    if (rightOk && groundSafe(PHYS.runSpeed, 1.6, 8)) return 1;
    if (leftOk && groundSafe(-PHYS.runSpeed, 1.6, 8)) return -1;
    if (groundSafe(0, 1.6, 8)) return 0;
    return rightOk ? 1 : leftOk ? -1 : 0;
  };
  let dodging = false;
  let dodge = 0;
  let waiting = false;
  if (!p.onGround) {
    // In the air the bot keeps its jump input steady. Changing direction over
    // a pit can drop a jump short, so all asteroid dodging happens on ground.
    mem.dodgeTimer = 0;
  } else if (want && jumpHazard() && floorUnder(level, p.x + 20, feet, 8)) {
    // A rock sits in the jump arc. Do not jump yet. If standing here is safe,
    // wait for the rock to pass. If not, step away and jump after.
    mem.dodgeTimer = 0;
    want = false;
    if (groundSafe(0, 1.0, 4)) {
      waiting = true;
    } else {
      dodge = escape(1.6);
      dodging = true;
      mem.dodgeDir = dodge;
      mem.dodgeTimer = 0.24;
    }
  } else if (mem.dodgeTimer > 0) {
    mem.dodgeTimer -= 1 / 60;
    dodging = true;
    dodge = mem.dodgeDir;
  } else if (!groundSafe(inp.right ? PHYS.runSpeed : 0, 1.6, 8)) {
    dodge = escape(1.6);
    mem.dodgeDir = dodge;
    mem.dodgeTimer = 0.24;
    dodging = true;
  }

  if (waiting) {
    inp.right = false;
    inp.left = false;
  } else if (bossHold) {
    inp.right = false;
    inp.left = false;
    want = false;
  } else if (beamWait) {
    inp.right = false;
    inp.left = false;
    if (p.onGround) want = false;
  } else if (dodging) {
    inp.right = dodge > 0;
    inp.left = dodge < 0;
    want = false;
  } else if (flee && p.onGround) {
    inp.right = false;
    inp.left = true;
    want = false;
  }

  if (g.jumpBuffer > 0) mem.holding = true;
  if (p.onGround) {
    // A jump needs a fresh press. After a warp or respawn the engine ignores a
    // jump key that is already held, so release it for one frame first.
    inp.jump = want && mem.lastJump !== true;
  } else {
    // Hold jump while rising to keep full height. Release while falling so a
    // fresh press can be made the moment Nova lands. Never make a fresh press
    // in the air: that would light the suit jets after a stomp bounce and
    // carry the bot off its route.
    const hold = p.vy < -60 && mem.lastJump === true;
    inp.jump = hold;
    if (!hold) mem.holding = false;
  }
  mem.lastJump = inp.jump;
  return inp;
}

function playLevelWithBot(levelId) {
  const g = E.createRun({ level: levelId });
  E.beginRun(g);
  const mem = { holding: false, lastJump: false, dodgeTimer: 0, dodgeDir: 0 };
  const deaths = [];
  const hits = [];
  let frames = 0;
  let lastHits = 0;
  let maxX = g.player.x;

  while (g.status === "playing" && g.time < MAX_GAME_TIME) {
    const wasDead = g.player.dead;
    E.updateRun(g, DT, botInput(g, mem));
    frames++;
    if (g.player.x > maxX) maxX = g.player.x;
    if (g.player.dead && !wasDead) {
      deaths.push({ t: Number(g.time.toFixed(2)), x: Math.round(g.player.x), reason: g.failReason });
    }
    if (g.hitsTaken > lastHits) {
      lastHits = g.hitsTaken;
      hits.push({
        t: Number(g.time.toFixed(2)),
        x: Math.round(g.player.x),
        y: Math.round(g.player.y),
        near: g.enemies
          .filter((e) => e.state === "alive" && Math.abs(e.x - g.player.x) < 120)
          .map((e) => `${e.kind}@${Math.round(e.x)},${Math.round(e.y)}`),
        foes: g.foes.map((f) => `orb@${Math.round(f.x)},${Math.round(f.y)}`),
        beams: g.beams.filter((bm) => Math.abs(bm.x - g.player.x) < 80).map((bm) => `${bm.kind}@${Math.round(bm.x)}`),
        boss: g.boss ? `${g.boss.name}:${Math.round(g.boss.hp)}/${g.boss.maxHp}` : "-",
      });
    }
  }

  return {
    levelId,
    status: g.status,
    cleared: g.status === "clear" || g.status === "victory",
    time: g.time,
    frames,
    lives: g.lives,
    deaths: deaths.length,
    deathLog: deaths,
    hitsTaken: g.hitsTaken,
    hitLog: hits,
    shards: g.shards,
    shardTotal: g.level.shardTotal,
    cores: g.cores,
    x: g.player.x,
    goalX: g.level.goalX,
    maxX,
    failReason: g.failReason,
    stars: g.lastClear ? g.lastClear.stars : 0,
    leader: g.lastClear ? g.lastClear.leader : false,
    componentName: g.lastClear ? g.lastClear.componentName : "",
    nextLevel: g.lastClear ? g.lastClear.nextLevel : null,
    won: g.lastClear ? g.lastClear.won : false,
    bossDown: g.boss ? g.boss.state === "dead" : false,
    bossPhases: g.boss ? C.BOSSES[g.boss.kind].intervals.length : 0,
  };
}

test("a real-input bot clears all 12 levels and every boss", async (t) => {
  assert.equal(C.WORLD_COUNT, 4, "4 galaxies");
  assert.equal(C.LEVELS_PER_WORLD, 3, "3 levels per galaxy");
  assert.equal(C.LEVEL_COUNT, 12, "12 levels in total");
  for (let id = 1; id <= C.LEVEL_COUNT; id++) {
    const meta = C.levelMeta(id);
    const label = `level ${id} (${meta.name})`;
    await t.test(label, () => {
      const r = playLevelWithBot(id);
      const why = `status=${r.status} time=${r.time.toFixed(1)}s x=${Math.round(r.x)}/${Math.round(r.goalX)} maxX=${Math.round(r.maxX)} lives=${r.lives} deaths=${r.deaths} hits=${r.hitsTaken} fail=${r.failReason || "-"} log=${JSON.stringify(r.deathLog)} hits=${JSON.stringify(r.hitLog)}`;
      assert.equal(r.cleared, true, `the bot must finish ${label} with real inputs: ${why}`);
      assert.equal(r.deaths, 0, `the bot must finish ${label} without losing a life (${JSON.stringify(r.deathLog)}): ${why}`);
      assert.ok(r.lives >= MAX_LIVES, `no lives lost: ${why}`);
      assert.equal(r.hitsTaken, 0, `the bot must take no hits (${why})`);
      assert.equal(r.bossDown, true, `the bot must beat ${meta.boss} before the beacon opens: ${why}`);

      assert.equal(r.leader, meta.leader, `leader flag matches the level: ${why}`);
      if (meta.leader) {
        const wd = C.WORLDS[meta.world];
        assert.equal(r.componentName, wd.component.name, `the galaxy commander gives ${wd.component.name}: ${why}`);
      }
      assert.ok(r.stars >= 2, `a clean quick clear earns at least two stars: ${why}`);

      if (meta.finale) {
        assert.equal(r.won, true, `the finale ends in victory: ${why}`);
        assert.equal(r.nextLevel, null, "the campaign ends after level 12");
        assert.equal(r.bossPhases, 3, "the Galactic Overlord has 3 phases");
      } else {
        assert.equal(r.nextLevel, meta.id + 1, "the next level unlocks");
      }
    });
  }
});
