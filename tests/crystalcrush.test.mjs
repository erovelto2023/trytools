/**
 * Rules tests for Crystal Crush 2030.
 *
 * The engine is TypeScript. `npm run test:crystalcrush` compiles it to
 * node_modules/.cache/crystalcrush first; run the npm script, not bare node.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { CAMPAIGN_LEVELS, OBSTACLE_INFO, WORLDS } from "../node_modules/.cache/crystalcrush/content.js";
import {
  cellIndex,
  classifyCluster,
  createGame,
  drainFx,
  emptyStats,
  findClusters,
  hasValidMove,
  hintMove,
  initialObjective,
  neighbors8,
  neighborhood,
  objectiveMet,
  rowCells,
  columnCells,
  tickTime,
  trySwap,
  useBooster,
} from "../node_modules/.cache/crystalcrush/engine.js";
import {
  buildCampaignLevel,
  buildDailyLevel,
  buildEndlessLevel,
  previousDateKey,
  todayKey,
} from "../node_modules/.cache/crystalcrush/levels.js";
import {
  applyProgress,
  boosterReward,
  defaultProgress,
  keeperLevelFor,
  sanitizeProgress,
} from "../node_modules/.cache/crystalcrush/progress.js";
import { restoreGame, serializeGame } from "../node_modules/.cache/crystalcrush/snapshot.js";

const PATTERN = [
  [0, 0, 1, 2, 3, 4, 5, 0],
  [1, 2, 3, 4, 5, 0, 1, 2],
  [2, 3, 4, 5, 0, 1, 2, 3],
  [3, 4, 5, 0, 1, 2, 3, 4],
  [4, 5, 0, 1, 2, 3, 4, 5],
  [5, 0, 1, 2, 3, 4, 5, 0],
  [0, 1, 2, 3, 4, 5, 0, 1],
  [1, 2, 3, 4, 5, 0, 1, 2],
];

function patternCopy() {
  return PATTERN.map((row) => [...row]);
}

/** Gives a game a known board and a harmless objective that cannot finish by accident. */
function setupBoard(g, rows = patternCopy(), options = {}) {
  g.portals = [];
  g.nextUid = 1;
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const cell = g.board[r * 8 + c];
      Object.assign(cell, {
        color: rows[r][c],
        special: null,
        dir: null,
        overlay: null,
        overlayHp: 0,
        blocker: null,
        blockerHp: 0,
        treasure: false,
        portal: -1,
        uid: g.nextUid++,
      });
    }
  }
  g.def = {
    ...g.def,
    seconds: 0,
    event: options.event ?? g.def.event,
    obstacles: [],
    boss: null,
    objective: options.objective ?? { type: "collect", items: [{ color: 4, count: 99 }] },
  };
  g.boss = null;
  g.bossPhases = 0;
  g.objective = initialObjective(g.def);
  g.movesLeft = options.moves ?? 20;
  g.timeLeft = -1;
  g.timeFrozen = 0;
  g.score = 0;
  g.stars = 0;
  g.status = "playing";
  g.turn = 0;
  g.slimeTimer = 0;
  g.darkTimer = 0;
  g.combo = 0;
  g.lastSwap = null;
  g.stats = emptyStats();
  g.fx = [];
  return g;
}

/** Players swap (0,2) with (1,2) to complete a row of three 0s. */
function threeMatchRows() {
  const rows = patternCopy();
  rows[0][2] = 1;
  rows[1][2] = 0;
  return rows;
}

function clearedIndices(events) {
  const set = new Set();
  for (const event of events) {
    if (event.type === "clear") for (const cell of event.cells) set.add(cell.idx);
  }
  return set;
}

function putSpecial(g, r, c, kind, dir = null, color = 0) {
  const cell = g.board[r * 8 + c];
  cell.special = kind;
  cell.dir = dir;
  if (color >= 0) cell.color = color;
}

/* ------------------------------------------------------------------ */
/* Levels                                                              */
/* ------------------------------------------------------------------ */

test("all 250 campaign levels are valid and start with a fair board", () => {
  assert.equal(CAMPAIGN_LEVELS, 250);
  let bosses = 0;
  let timed = 0;
  for (let n = 1; n <= CAMPAIGN_LEVELS; n += 1) {
    const def = buildCampaignLevel(n);
    assert.equal(def.number, n);
    assert.equal(def.mode, "campaign");
    assert.equal(def.id, `campaign-${n}`);
    assert.ok(def.colors >= 3 && def.colors <= 6);
    assert.ok(def.stars[0] < def.stars[1] && def.stars[1] < def.stars[2], `stars ascend at ${n}`);
    if (n % 25 === 0) {
      bosses += 1;
      assert.ok(def.boss);
      assert.equal(def.objective.type, "boss");
      assert.equal(def.boss.name, WORLDS[(n / 25 - 1) | 0].boss.name);
    } else {
      assert.equal(def.boss, null);
    }
    if (def.objective.type === "obstacles") {
      const total = def.obstacles.reduce((sum, item) => sum + item.count, 0);
      assert.ok(def.objective.count > 0 && def.objective.count <= total, `obstacle goal fits level ${n}`);
    }
    if (def.objective.type === "rescue") {
      const rescue = def.obstacles
        .filter((item) => item.kind === "chain" || item.kind === "cage")
        .reduce((sum, item) => sum + item.count, 0);
      assert.ok(def.objective.count > 0 && def.objective.count <= rescue, `rescue goal fits level ${n}`);
    }
    if (def.objective.type === "treasure") {
      assert.ok(def.treasures >= def.objective.count, `treasures fit level ${n}`);
    }
    if (def.seconds > 0) {
      timed += 1;
      assert.equal(def.moves, 0);
    } else {
      assert.ok(def.moves >= 15);
    }

    const g = createGame(def);
    assert.equal(g.status, "playing");
    assert.equal(findClusters(g.board).length, 0, `level ${n} has no starting match`);
    assert.ok(hasValidMove(g), `level ${n} has a valid move`);
    const blockers = g.board.filter((cell) => cell.blocker).length;
    const expectedBlockers = def.obstacles
      .filter((item) => OBSTACLE_INFO[item.kind].layer === "blocker")
      .reduce((sum, item) => sum + item.count, 0);
    assert.equal(blockers, expectedBlockers, `blocker count at level ${n}`);
    assert.equal(g.portals.length, def.portals, `portal pairs at level ${n}`);
    assert.ok(g.board.filter((cell) => cell.color >= 0).length >= 34, `enough crystals at level ${n}`);
    if (def.boss) {
      assert.ok(g.boss);
      assert.equal(g.boss.hp, def.boss.hp);
      assert.equal(g.boss.maxHp, def.boss.hp);
    }
  }
  assert.equal(bosses, 10);
  assert.ok(timed > 10, "there are timed levels");
});

test("level, daily and endless seeds are stable", () => {
  const a = buildCampaignLevel(42);
  const b = buildCampaignLevel(42);
  assert.deepEqual(a, b);
  const ga = createGame(a);
  const gb = createGame(b);
  assert.deepEqual(
    ga.board.map((cell) => cell.color),
    gb.board.map((cell) => cell.color)
  );

  const daily = buildDailyLevel("2026-12-18");
  const same = buildDailyLevel("2026-12-18");
  const other = buildDailyLevel("2026-12-19");
  assert.equal(daily.id, "daily-2026-12-18");
  assert.deepEqual(daily, same);
  assert.notDeepEqual(daily.objective, other.objective === daily.objective ? null : other.objective);
  assert.notEqual(daily.seed, other.seed);
  assert.equal(createGame(daily).def.objective.type, "collect");

  const endless = buildEndlessLevel(3, 1234);
  assert.deepEqual(endless, buildEndlessLevel(3, 1234));
  assert.notDeepEqual(endless.seed, buildEndlessLevel(4, 1234).seed);
  assert.notDeepEqual(endless.seed, buildEndlessLevel(3, 4321).seed);
  assert.equal(endless.mode, "endless");
  assert.ok(endless.moves >= 14);
});

test("date helpers work across months and years", () => {
  assert.equal(todayKey(new Date(2026, 11, 18, 23, 59)), "2026-12-18");
  assert.equal(previousDateKey("2026-12-18"), "2026-12-17");
  assert.equal(previousDateKey("2026-01-01"), "2025-12-31");
  assert.equal(previousDateKey("2024-03-01"), "2024-02-29");
});

/* ------------------------------------------------------------------ */
/* Matches, swaps and scoring                                          */
/* ------------------------------------------------------------------ */

test("classifying matches gives the right special and score", () => {
  assert.deepEqual(classifyCluster(3, 0, 3), { kind: null, dir: null, points: 300 });
  assert.deepEqual(classifyCluster(4, 0, 4), { kind: "lightning", dir: "row", points: 600 });
  assert.deepEqual(classifyCluster(0, 4, 4), { kind: "lightning", dir: "col", points: 600 });
  assert.deepEqual(classifyCluster(5, 0, 5), { kind: "nova", dir: null, points: 1500 });
  assert.deepEqual(classifyCluster(3, 3, 5), { kind: "bomb", dir: null, points: 1200 });
  assert.deepEqual(classifyCluster(6, 0, 6), { kind: "chaos", dir: null, points: 2500 });
  assert.deepEqual(classifyCluster(5, 5, 9), { kind: "chaos", dir: null, points: 2500 });
});

test("T shape is found as one cluster and scores 1200", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  const rows = patternCopy();
  rows[0] = [0, 0, 0, 2, 3, 4, 5, 1];
  rows[1] = [1, 0, 2, 4, 5, 1, 2, 3];
  rows[2] = [2, 0, 4, 5, 1, 2, 3, 4];
  for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) g.board[r * 8 + c].color = rows[r][c];
  const clusters = findClusters(g.board);
  const t = clusters.find((cluster) => cluster.cells.includes(cellIndex(0, 1)));
  assert.ok(t);
  assert.equal(t.kind, "bomb");
  assert.equal(t.points, 1200);
  assert.ok(t.cells.length >= 5);
});

test("an invalid swap does nothing and costs no move", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  const before = g.board.map((cell) => cell.color);
  const movesBefore = g.movesLeft;
  const bad = trySwap(g, cellIndex(4, 4), cellIndex(4, 5));
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, "nomatch");
  assert.equal(g.movesLeft, movesBefore);
  assert.deepEqual(
    g.board.map((cell) => cell.color),
    before
  );
});

test("locked cells and blockers cannot be swapped", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  g.board[cellIndex(0, 1)].overlay = "ice";
  g.board[cellIndex(0, 1)].overlayHp = 1;
  g.board[cellIndex(6, 6)].blocker = "stone";
  g.board[cellIndex(6, 6)].blockerHp = 2;
  g.board[cellIndex(6, 6)].color = -1;
  const before = g.board.map((cell) => cell.color);
  assert.equal(trySwap(g, cellIndex(0, 1), cellIndex(0, 2)).ok, false);
  assert.equal(trySwap(g, cellIndex(6, 6), cellIndex(6, 5)).ok, false);
  assert.equal(g.movesLeft, 20);
  assert.deepEqual(
    g.board.map((cell) => cell.color),
    before
  );
});

test("a three-match clears the crystals, scores at least 300 and uses one move", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)), threeMatchRows());
  const result = trySwap(g, cellIndex(0, 2), cellIndex(1, 2));
  assert.equal(result.ok, true);
  assert.equal(g.movesLeft, 19);
  assert.equal(g.stats.moves, 1);
  const fx = drainFx(g);
  assert.ok(clearedIndices(fx).has(cellIndex(0, 0)));
  assert.ok(clearedIndices(fx).has(cellIndex(0, 1)));
  assert.ok(clearedIndices(fx).has(cellIndex(0, 2)));
  assert.ok(g.score >= 300);
  assert.ok((g.stats.collected[0] ?? 0) >= 3);
  assert.equal(findClusters(g.board).length, 0, "board settles with no matches");
  assert.ok(hasValidMove(g));
});

test("a four-match creates a Lightning crystal", () => {
  const rows = patternCopy();
  rows[0] = [0, 0, 1, 0, 2, 3, 4, 5];
  rows[1][2] = 0;
  const g = setupBoard(createGame(buildCampaignLevel(2)), rows);
  const result = trySwap(g, cellIndex(0, 2), cellIndex(1, 2));
  assert.equal(result.ok, true);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "spawn" && event.kind === "lightning"));
  assert.ok(g.stats.specialsMade.lightning >= 1);
});

test("a five-match creates a Nova crystal", () => {
  const rows = patternCopy();
  rows[0] = [0, 0, 1, 0, 0, 2, 3, 4];
  rows[1][2] = 0;
  const g = setupBoard(createGame(buildCampaignLevel(2)), rows);
  const result = trySwap(g, cellIndex(0, 2), cellIndex(1, 2));
  assert.equal(result.ok, true);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "spawn" && event.kind === "nova"));
  assert.ok(g.stats.specialsMade.nova >= 1);
});

test("evolved crystals add 25% to that match's score", () => {
  const rows = threeMatchRows();
  const plain = setupBoard(createGame(buildCampaignLevel(1)), rows);
  trySwap(plain, cellIndex(0, 2), cellIndex(1, 2));
  const evolved = setupBoard(createGame(buildCampaignLevel(1)), rows);
  evolved.evolved = [0];
  trySwap(evolved, cellIndex(0, 2), cellIndex(1, 2));
  assert.ok(evolved.score > plain.score, "evolved ruby scores more");
});

/* ------------------------------------------------------------------ */
/* Specials and combinations                                           */
/* ------------------------------------------------------------------ */

test("Lightning clears its row or column when it detonates", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  putSpecial(g, 3, 3, "lightning", "col", 0);
  const before = g.stats.specialsUsed.lightning;
  const ok = useBooster(g, "row", cellIndex(3, 0));
  assert.equal(ok, true);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "detonate" && event.kind === "lightning"));
  assert.equal(g.stats.specialsUsed.lightning, before + 1);
  const cleared = clearedIndices(fx);
  for (const idx of columnCells(3)) assert.ok(cleared.has(idx), `column cell ${idx} cleared`);
});

test("Nova detonation clears every crystal of its color", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  putSpecial(g, 3, 3, "nova", null, 0);
  const countZeroBefore = g.board.filter((cell) => cell.color === 0).length;
  assert.ok(countZeroBefore >= 4);
  const ok = useBooster(g, "row", cellIndex(3, 0));
  assert.equal(ok, true);
  assert.ok((g.stats.collected[0] ?? 0) >= countZeroBefore);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "detonate" && event.kind === "nova"));
});

test("double Lightning clears a cross and scores the combo bonus", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  putSpecial(g, 4, 3, "lightning", "row", 1);
  putSpecial(g, 4, 4, "lightning", "row", 2);
  const result = trySwap(g, cellIndex(4, 3), cellIndex(4, 4));
  assert.equal(result.ok, true);
  assert.equal(g.movesLeft, 19);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "detonate" && event.kind === "combo" && event.label === "DOUBLE LIGHTNING"));
  const cleared = clearedIndices(fx);
  for (const idx of rowCells(4)) assert.ok(cleared.has(idx));
  for (const idx of columnCells(3)) assert.ok(cleared.has(idx));
  assert.ok(g.score >= 5000);
});

test("double Bomb blasts a 5x5 area and double Nova clears the board", () => {
  const bombGame = setupBoard(createGame(buildCampaignLevel(1)));
  putSpecial(bombGame, 4, 3, "bomb", null, 1);
  putSpecial(bombGame, 4, 4, "bomb", null, 2);
  assert.equal(trySwap(bombGame, cellIndex(4, 3), cellIndex(4, 4)).ok, true);
  const bombCleared = clearedIndices(drainFx(bombGame));
  for (const idx of neighborhood(cellIndex(4, 3), 2)) assert.ok(bombCleared.has(idx), `5x5 cell ${idx}`);

  const novaGame = setupBoard(createGame(buildCampaignLevel(1)));
  putSpecial(novaGame, 4, 3, "nova", null, 1);
  putSpecial(novaGame, 4, 4, "nova", null, 2);
  assert.equal(trySwap(novaGame, cellIndex(4, 3), cellIndex(4, 4)).ok, true);
  const novaCleared = clearedIndices(drainFx(novaGame));
  assert.equal(novaCleared.size, 64);
});

test("Nova swapped with a normal crystal clears that crystal's color", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  putSpecial(g, 4, 3, "nova", null, 4);
  const colorTwoCells = g.board.filter((cell) => cell.color === 2).length;
  g.board[cellIndex(4, 4)].color = 2;
  assert.ok(colorTwoCells > 0);
  const result = trySwap(g, cellIndex(4, 3), cellIndex(4, 4));
  assert.equal(result.ok, true);
  assert.ok((g.stats.collected[2] ?? 0) >= colorTwoCells);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "detonate" && event.kind === "combo" && event.label === "COLOR NOVA"));
});

test("Chaos can swap with a normal crystal and trigger a surge", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  putSpecial(g, 4, 3, "chaos", null, 1);
  const result = trySwap(g, cellIndex(4, 3), cellIndex(4, 4));
  assert.equal(result.ok, true);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "detonate" && event.kind === "combo" && event.label === "CHAOS SURGE"));
});

/* ------------------------------------------------------------------ */
/* Obstacles, portals and treasure                                     */
/* ------------------------------------------------------------------ */

test("ice and chains crack on a match and free the crystal without clearing it", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)), threeMatchRows());
  g.board[cellIndex(0, 0)].overlay = "ice";
  g.board[cellIndex(0, 0)].overlayHp = 1;
  g.board[cellIndex(0, 1)].overlay = "chain";
  g.board[cellIndex(0, 1)].overlayHp = 1;
  assert.equal(trySwap(g, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  const fx = drainFx(g);
  const firstClear = fx.find((event) => event.type === "clear");
  assert.ok(firstClear);
  assert.equal(firstClear.cells.some((cell) => cell.idx === cellIndex(0, 0)), false, "ice crystal stays");
  assert.equal(firstClear.cells.some((cell) => cell.idx === cellIndex(0, 1)), false, "chained crystal stays");
  assert.ok(fx.some((event) => event.type === "obstacle" && event.kind === "ice" && event.broken));
  assert.ok(fx.some((event) => event.type === "obstacle" && event.kind === "chain" && event.broken));
  assert.ok(g.stats.rescued >= 1);
  assert.ok(g.objective.obstaclesHave >= 2);
  assert.equal(g.board[cellIndex(0, 0)].overlay, null);
});

test("stone takes damage from a match beside it and metal ignores normal matches", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)), threeMatchRows());
  g.board[cellIndex(1, 1)] = {
    ...g.board[cellIndex(1, 1)],
    color: -1,
    blocker: "stone",
    blockerHp: 5,
    uid: 0,
  };
  g.board[cellIndex(1, 3)] = {
    ...g.board[cellIndex(1, 3)],
    color: -1,
    blocker: "metal",
    blockerHp: 1,
    uid: 0,
  };
  assert.equal(trySwap(g, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "obstacle" && event.idx === cellIndex(1, 1)));
  assert.ok(g.board[cellIndex(1, 1)].blockerHp < 5, "stone took damage");
  assert.equal(g.board[cellIndex(1, 3)].blocker, "metal");
  assert.equal(g.board[cellIndex(1, 3)].blockerHp, 1, "metal was not hurt by a match");
});

test("metal breaks to a blast, and a destroyed void block clears its neighbors", () => {
  const metalGame = setupBoard(createGame(buildCampaignLevel(1)));
  metalGame.board[cellIndex(3, 3)] = {
    ...metalGame.board[cellIndex(3, 3)],
    color: -1,
    blocker: "metal",
    blockerHp: 1,
    uid: 0,
  };
  assert.equal(useBooster(metalGame, "hammer", cellIndex(3, 3)), true);
  assert.equal(metalGame.board[cellIndex(3, 3)].blocker, null);
  assert.ok(metalGame.stats.obstaclesCleared >= 1);

  const g = setupBoard(createGame(buildCampaignLevel(1)), threeMatchRows());
  const voidIdx = cellIndex(1, 0);
  g.board[voidIdx] = { ...g.board[voidIdx], color: -1, blocker: "voidBlock", blockerHp: 1, uid: 0 };
  assert.equal(trySwap(g, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  const fx = drainFx(g);
  const cleared = clearedIndices(fx);
  for (const idx of neighbors8(voidIdx)) {
    if (idx === cellIndex(0, 1) || idx === cellIndex(0, 0)) continue; // already part of the match
    assert.ok(cleared.has(idx), `void block neighbor ${idx} cleared`);
  }
  assert.equal(g.board[voidIdx].blocker, null);
});

test("portals echo a clear to their partner cell", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)), threeMatchRows());
  g.portals = [[cellIndex(0, 0), cellIndex(7, 7)]];
  g.board[cellIndex(0, 0)].portal = 0;
  g.board[cellIndex(7, 7)].portal = 0;
  assert.equal(trySwap(g, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  const fx = drainFx(g);
  assert.ok(clearedIndices(fx).has(cellIndex(7, 7)), "portal partner cleared");
});

test("treasure reveals when its crystal clears, and slime clears with its crystal", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)), threeMatchRows(), {
    objective: { type: "treasure", count: 1 },
  });
  g.board[cellIndex(0, 1)].treasure = true;
  g.board[cellIndex(0, 0)].overlay = "slime";
  g.board[cellIndex(0, 0)].overlayHp = 1;
  assert.equal(trySwap(g, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  const fx = drainFx(g);
  assert.ok(fx.some((event) => event.type === "treasure" && event.idx === cellIndex(0, 1)));
  assert.equal(g.stats.treasures, 1);
  assert.equal(g.objective.treasureHave, 1);
  assert.equal(g.status, "won");
  assert.ok(fx.some((event) => event.type === "obstacle" && event.kind === "slime" && event.broken));
  assert.ok(g.stats.obstaclesCleared >= 1);
});

/* ------------------------------------------------------------------ */
/* Boosters                                                            */
/* ------------------------------------------------------------------ */

test("boosters clear areas without spending a move", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  const moves = g.movesLeft;

  const rowGame = setupBoard(createGame(buildCampaignLevel(1)));
  assert.equal(useBooster(rowGame, "row", cellIndex(5, 2)), true);
  assert.equal(rowGame.movesLeft, moves);
  const rowCleared = clearedIndices(drainFx(rowGame));
  for (const idx of rowCells(5)) assert.ok(rowCleared.has(idx));
  assert.ok(rowGame.stats.boostersUsed === 1);

  const colGame = setupBoard(createGame(buildCampaignLevel(1)));
  assert.equal(useBooster(colGame, "column", cellIndex(2, 6)), true);
  const colCleared = clearedIndices(drainFx(colGame));
  for (const idx of columnCells(6)) assert.ok(colCleared.has(idx));

  const bombGame = setupBoard(createGame(buildCampaignLevel(1)));
  assert.equal(useBooster(bombGame, "bomb", cellIndex(4, 4)), true);
  const bombCleared = clearedIndices(drainFx(bombGame));
  for (const idx of neighborhood(cellIndex(4, 4), 1)) assert.ok(bombCleared.has(idx));

  const hammerGame = setupBoard(createGame(buildCampaignLevel(1)));
  assert.equal(useBooster(hammerGame, "hammer", cellIndex(2, 2)), true);
  assert.ok(clearedIndices(drainFx(hammerGame)).has(cellIndex(2, 2)));
});

test("rainbow wand, color collector, shuffle, extra moves and time freeze", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)));
  assert.equal(useBooster(g, "rainbow", cellIndex(2, 2)), true);
  assert.equal(g.board[cellIndex(2, 2)].special, "nova");
  assert.equal(g.stats.specialsMade.nova, 1);
  assert.equal(useBooster(g, "rainbow", cellIndex(2, 2)), false, "cannot upgrade a special twice");

  const collector = setupBoard(createGame(buildCampaignLevel(1)));
  const colorAtTarget = collector.board[cellIndex(3, 5)].color;
  const countBefore = collector.board.filter((cell) => cell.color === colorAtTarget).length;
  assert.equal(useBooster(collector, "collector", cellIndex(3, 5)), true);
  assert.ok((collector.stats.collected[colorAtTarget] ?? 0) >= countBefore);

  const shuffle = setupBoard(createGame(buildCampaignLevel(1)));
  assert.equal(useBooster(shuffle, "shuffle"), true);
  assert.equal(findClusters(shuffle.board).length, 0);
  assert.ok(hasValidMove(shuffle));

  const mover = setupBoard(createGame(buildCampaignLevel(1)));
  assert.equal(useBooster(mover, "moves"), true);
  assert.equal(mover.movesLeft, 25);
  assert.equal(useBooster(mover, "time"), false, "time freeze does nothing on a move level");

  const timed = setupBoard(createGame(buildCampaignLevel(1)));
  timed.def.seconds = 60;
  timed.def.moves = 0;
  timed.movesLeft = -1;
  timed.timeLeft = 60;
  assert.equal(useBooster(timed, "time"), true);
  assert.equal(timed.timeFrozen, 8);
  assert.equal(useBooster(timed, "moves"), true);
  assert.equal(timed.timeLeft, 75);
});

/* ------------------------------------------------------------------ */
/* Objectives, timer, boss                                             */
/* ------------------------------------------------------------------ */

test("filling the goal wins with a bonus, and running out of moves loses", () => {
  const win = setupBoard(createGame(buildCampaignLevel(1)), threeMatchRows(), {
    objective: { type: "collect", items: [{ color: 0, count: 3 }] },
    moves: 3,
  });
  assert.equal(trySwap(win, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  assert.equal(win.status, "won");
  assert.ok(win.score >= 300 + 5000);
  assert.ok(win.stars >= 1);

  const lose = setupBoard(createGame(buildCampaignLevel(1)), threeMatchRows(), { moves: 1 });
  assert.equal(trySwap(lose, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  assert.equal(lose.movesLeft, 0);
  assert.equal(lose.status, "lost");

  assert.equal(objectiveMet(win), true);
  assert.equal(objectiveMet(lose), false);
});

test("timed levels count down, freeze, and end at zero", () => {
  const g = setupBoard(createGame(buildCampaignLevel(1)), patternCopy(), {
    objective: { type: "score", target: 999999 },
  });
  g.def.seconds = 10;
  g.def.moves = 0;
  g.movesLeft = -1;
  g.timeLeft = 10;
  useBooster(g, "time");
  tickTime(g, 4);
  assert.equal(g.timeFrozen, 4);
  assert.equal(g.timeLeft, 10);
  tickTime(g, 5);
  assert.equal(g.timeFrozen, 0);
  assert.equal(g.timeLeft, 10);
  tickTime(g, 2.5);
  assert.equal(g.timeLeft, 7.5);
  tickTime(g, 20);
  assert.equal(g.timeLeft, 0);
  assert.equal(g.status, "lost");

  const winner = setupBoard(createGame(buildCampaignLevel(1)), patternCopy(), {
    objective: { type: "score", target: 100 },
  });
  winner.def.seconds = 5;
  winner.def.moves = 0;
  winner.movesLeft = -1;
  winner.timeLeft = 5;
  winner.score = 200;
  tickTime(winner, 6);
  assert.equal(winner.status, "won");
});

test("boss takes damage from matches, changes phase, and pays the boss bonus", () => {
  const g = setupBoard(createGame(buildCampaignLevel(25)), threeMatchRows());
  g.def = {
    ...g.def,
    objective: { type: "boss", bossId: "stone-titan", name: "STONE TITAN", mechanic: "Creates stone", hp: 100 },
  };
  g.objective = initialObjective(g.def);
  g.boss = { id: "stone-titan", name: "STONE TITAN", mechanic: "Creates stone", hp: 70, maxHp: 100 };
  g.bossPhases = 0;
  assert.equal(trySwap(g, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  assert.ok(g.stats.bossDamage > 0);
  assert.ok(g.boss.hp < 70);
  assert.ok(g.bossPhases >= 1, "a phase hazard was added");
  assert.equal(g.status, "playing");

  const finisher = setupBoard(createGame(buildCampaignLevel(25)), threeMatchRows());
  finisher.def = {
    ...finisher.def,
    objective: { type: "boss", bossId: "stone-titan", name: "STONE TITAN", mechanic: "Creates stone", hp: 100 },
  };
  finisher.objective = initialObjective(finisher.def);
  finisher.boss = { id: "stone-titan", name: "STONE TITAN", mechanic: "Creates stone", hp: 10, maxHp: 100 };
  finisher.bossPhases = 3;
  assert.equal(trySwap(finisher, cellIndex(0, 2), cellIndex(1, 2)).ok, true);
  assert.equal(finisher.boss.hp, 0);
  assert.equal(finisher.status, "won");
  assert.ok(finisher.score >= 300 + 5000 + 25000);
  assert.ok(finisher.stars >= 1);
});

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

test("Crystal Rush doubles points and Mega Combo starts at x2", () => {
  const def = buildCampaignLevel(12);
  const normal = setupBoard(createGame({ ...def, event: null }), threeMatchRows());
  trySwap(normal, cellIndex(0, 2), cellIndex(1, 2));

  const rush = setupBoard(createGame({ ...def, event: "rush" }), threeMatchRows());
  trySwap(rush, cellIndex(0, 2), cellIndex(1, 2));
  assert.equal(rush.score, normal.score * 2);

  const mega = setupBoard(createGame({ ...def, event: "megaCombo" }), threeMatchRows());
  trySwap(mega, cellIndex(0, 2), cellIndex(1, 2));
  assert.ok(mega.score > normal.score);
  assert.ok(mega.score >= 600);
});

test("start events place their crystals and blocks", () => {
  const def = buildCampaignLevel(12);
  const storm = createGame({ ...def, event: "magicStorm", obstacles: [] });
  assert.ok(storm.board.some((cell) => cell.special === "lightning" || cell.special === "bomb"));
  const prism = createGame({ ...def, event: "prismExplosion", obstacles: [] });
  assert.ok(prism.board.some((cell) => cell.special === "nova"));
  const voidGame = createGame({
    ...def,
    event: "voidInvasion",
    obstacles: [{ kind: "darkMatter", count: 2, hp: 2 }],
  });
  assert.ok(voidGame.board.filter((cell) => cell.blocker === "darkMatter").length >= 2);
});

/* ------------------------------------------------------------------ */
/* Progress and saves                                                  */
/* ------------------------------------------------------------------ */

test("progress sanitizes bad input and keeps good data", () => {
  const clean = sanitizeProgress({
    unlocked: 999,
    xp: -50,
    levels: { 3: { stars: 9, best: 12000 }, nope: { stars: 1, best: 1 }, 300: { stars: 3, best: 5 } },
    boosters: { hammer: 99, row: -4 },
    collection: { ruby: 12, notAThing: 5 },
    evolved: [0, 0, 9, "2"],
    bossKills: ["ice-king", "nope"],
    bestEndless: "7",
    dailyStreak: 4,
    lastDaily: "bad-date",
    stats: { levelsCleared: 500 },
  });
  assert.equal(clean.unlocked, 250);
  assert.equal(clean.xp, 0);
  assert.deepEqual(clean.levels["3"], { stars: 3, best: 12000 });
  assert.equal(clean.levels["nope"], undefined);
  assert.equal(clean.levels["300"], undefined);
  assert.equal(clean.boosters.hammer, 99);
  assert.equal(clean.boosters.row, 0);
  assert.equal(clean.collection.ruby, 12);
  assert.equal(clean.collection.notAThing, undefined);
  assert.deepEqual(clean.evolved, [0, 2]);
  assert.deepEqual(clean.bossKills, ["ice-king"]);
  assert.equal(clean.bestEndless, 7);
  assert.equal(clean.lastDaily, null);
  assert.equal(clean.stats.levelsCleared, 250);
  assert.deepEqual(defaultProgress().boosters.hammer, 2);
  assert.equal(defaultProgress().unlocked, 1);
  assert.equal(sanitizeProgress(null).unlocked, 1);
});

test("keeper levels grow with XP and booster rewards are stable", () => {
  assert.equal(keeperLevelFor(0).level, 1);
  assert.equal(keeperLevelFor(80).level, 2);
  assert.equal(keeperLevelFor(320).level, 3);
  assert.equal(keeperLevelFor(1280).level, 5);
  assert.ok(keeperLevelFor(2000).progress >= 0 && keeperLevelFor(2000).progress <= 1);
  const reward = boosterReward(1, 3);
  assert.ok((reward.hammer ?? 0) >= 1);
  assert.deepEqual(boosterReward(7, 2), boosterReward(7, 2));
  const oneStar = boosterReward(7, 1);
  const threeStar = boosterReward(7, 3);
  const totalOne = Object.values(oneStar).reduce((sum, n) => sum + n, 0);
  const totalThree = Object.values(threeStar).reduce((sum, n) => sum + n, 0);
  assert.ok(totalThree > totalOne);
});

test("campaign progress saves stars, unlocks, XP, boosters and collection", () => {
  const progress = defaultProgress();
  const update = applyProgress(progress, {
    mode: "campaign",
    won: true,
    level: 1,
    stars: 2,
    score: 12000,
    collected: { 0: 10, 2: 5 },
    specialsMade: { lightning: 1 },
  });
  assert.equal(update.progress.unlocked, 2);
  assert.equal(update.progress.levels["1"].stars, 2);
  assert.equal(update.progress.levels["1"].best, 12000);
  assert.equal(update.progress.stats.levelsCleared, 1);
  assert.equal(update.progress.collection.ruby, 10);
  assert.equal(update.progress.collection.emerald, 5);
  assert.equal(update.progress.collection.lightning, 1);
  assert.ok(update.xpGained > 0);
  assert.ok(update.progress.xp === update.xpGained);
  assert.equal(update.stars, 2);
  assert.ok(update.discovered.includes("ruby"));
  assert.ok(update.discovered.includes("lightning"));
  assert.ok((update.rewards.hammer ?? 0) >= 1);
  assert.ok(update.progress.boosters.hammer > defaultProgress().boosters.hammer);

  // A replay cannot lower a record.
  const replay = applyProgress(update.progress, {
    mode: "campaign",
    won: true,
    level: 1,
    stars: 1,
    score: 5000,
    collected: {},
  });
  assert.equal(replay.progress.levels["1"].stars, 2);
  assert.equal(replay.progress.levels["1"].best, 12000);
  assert.equal(replay.progress.stats.levelsCleared, 1);
  assert.equal(replay.newBest, false);
  assert.ok(replay.xpGained < update.xpGained);

  // A loss keeps collection counts but gives no level progress.
  const loss = applyProgress(progress, {
    mode: "campaign",
    won: false,
    level: 2,
    score: 3000,
    collected: { 1: 4 },
  });
  assert.equal(loss.progress.unlocked, 1);
  assert.equal(loss.progress.levels["2"], undefined);
  assert.equal(loss.progress.collection.sapphire, 4);
  assert.equal(loss.xpGained, 0);
});

test("collecting enough crystals evolves them and unlocks evolved cards", () => {
  const update = applyProgress(defaultProgress(), {
    mode: "campaign",
    won: true,
    level: 3,
    stars: 1,
    score: 5000,
    collected: { 0: 130 },
  });
  assert.deepEqual(update.progress.evolved, [0]);
  assert.deepEqual(update.evolvedNow, ["ruby"]);
  assert.equal(update.progress.collection["ruby-evolved"], 1);
  assert.ok(update.discovered.includes("ruby-evolved"));
});

test("daily streaks grow, reset on a gap, and unlock the Time Crystal", () => {
  let progress = defaultProgress();
  const day1 = applyProgress(progress, { mode: "daily", won: true, date: "2026-12-16", score: 9000, collected: {} });
  progress = day1.progress;
  assert.equal(progress.dailyStreak, 1);
  assert.equal(progress.dailyBest["2026-12-16"], 9000);
  const day2 = applyProgress(progress, { mode: "daily", won: true, date: "2026-12-17", score: 9500, collected: {} });
  progress = day2.progress;
  assert.equal(progress.dailyStreak, 2);
  const day3 = applyProgress(progress, { mode: "daily", won: true, date: "2026-12-18", score: 10000, collected: {} });
  progress = day3.progress;
  assert.equal(progress.dailyStreak, 3);
  assert.equal(progress.collection.time, 1);
  assert.ok(day3.discovered.includes("time"));
  assert.equal(progress.lastDaily, "2026-12-18");

  // Same day played twice keeps the streak and best score.
  const again = applyProgress(progress, { mode: "daily", won: false, date: "2026-12-18", score: 4000, collected: {} });
  assert.equal(again.progress.dailyStreak, 3);
  assert.equal(again.progress.dailyBest["2026-12-18"], 10000);

  // A gap resets the streak.
  const gap = applyProgress(again.progress, { mode: "daily", won: true, date: "2026-12-20", score: 5000, collected: {} });
  assert.equal(gap.progress.dailyStreak, 1);
});

test("endless and boss milestones unlock relics", () => {
  const endless = applyProgress(defaultProgress(), {
    mode: "endless",
    won: true,
    level: 5,
    score: 40000,
    collected: {},
  });
  assert.equal(endless.progress.bestEndless, 5);
  assert.equal(endless.progress.bestEndlessScore, 40000);
  assert.equal(endless.progress.collection.gravity, 1);
  assert.ok(endless.discovered.includes("gravity"));

  const dragon = applyProgress(defaultProgress(), {
    mode: "campaign",
    won: true,
    level: 75,
    stars: 3,
    score: 30000,
    collected: {},
    bossDefeated: "fire-dragon",
  });
  assert.deepEqual(dragon.progress.bossKills, ["fire-dragon"]);
  assert.equal(dragon.progress.stats.bosses, 1);
  assert.equal(dragon.progress.collection.dragon, 1);

  const voidKill = applyProgress(dragon.progress, {
    mode: "campaign",
    won: true,
    level: 250,
    stars: 3,
    score: 40000,
    collected: {},
    bossDefeated: "void",
  });
  assert.equal(voidKill.progress.collection["ancient-core"], 1);
  assert.equal(voidKill.progress.unlocked, 250);
});

test("a saved game restores the same board, score and random stream", () => {
  const g = createGame(buildCampaignLevel(6), { evolved: [0] });
  const move = hintMove(g);
  assert.ok(move);
  assert.equal(trySwap(g, move[0], move[1]).ok, true);
  g.fx = [];

  const saved = JSON.parse(JSON.stringify(serializeGame(g)));
  const restored = restoreGame(saved);
  assert.ok(restored);
  assert.equal(restored.status, "playing");
  assert.equal(restored.score, g.score);
  assert.equal(restored.movesLeft, g.movesLeft);
  assert.equal(restored.timeLeft, g.timeLeft);
  assert.deepEqual(restored.board, g.board);
  assert.deepEqual(restored.objective, g.objective);
  assert.deepEqual(restored.evolved, g.evolved);
  assert.deepEqual(restored.def, g.def);

  // Both games keep drawing the same random numbers after the restore.
  for (let i = 0; i < 5; i += 1) assert.equal(restored.rng(), g.rng());
});

test("restoring rejects broken or finished saves", () => {
  const g = createGame(buildCampaignLevel(2));
  const saved = serializeGame(g);
  assert.equal(restoreGame(null), null);
  assert.equal(restoreGame("text"), null);
  assert.equal(restoreGame({ ...saved, v: 2 }), null);
  assert.equal(restoreGame({ ...saved, status: "won" }), null);
  assert.equal(restoreGame({ ...saved, board: [] }), null);
  assert.equal(restoreGame({ ...saved, def: { ...saved.def, mode: "other" } }), null);
  assert.equal(restoreGame({ ...saved, score: Number.NaN }), null);
  assert.ok(restoreGame(saved));
});
