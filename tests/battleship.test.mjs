import test from "node:test";
import assert from "node:assert/strict";

import {
  VARIANTS,
  getVariant,
  newBattle,
  battleAction,
  battleOutcome,
  battleView,
  battleToSave,
  battleFromSave,
} from "../node_modules/.cache/battleship/engine.js";

const NAMES = { w: "White", b: "Black" };

/** Ships laid across whole rows, so a test can place a fleet in one line. */
function shipsAt(variant, rowStart) {
  return variant.fleet.map((ship, index) => ({
    id: ship.id,
    cells: Array.from({ length: ship.length }, (_, col) => (rowStart + index) * variant.size + col),
  }));
}

function readyGame(id, whiteRow = 0, blackRow = 0) {
  const variant = getVariant(id);
  let state = newBattle(id);

  const white = battleAction(state, "w", { type: "place", ships: shipsAt(variant, whiteRow) });
  assert.equal(white.ok, true, white.error);
  state = white.state;

  const black = battleAction(state, "b", { type: "place", ships: shipsAt(variant, blackRow) });
  assert.equal(black.ok, true, black.error);
  return black.state;
}

function fire(state, colour, square) {
  return battleAction(state, colour, { type: "fire", square });
}

test("every variant has the right sea and fleet", () => {
  assert.deepEqual(VARIANTS.map((variant) => variant.id), [
    "classic",
    "starship",
    "pirate",
    "blitz",
    "arcane",
    "coldwar",
    "viking",
    "ghost",
    "alien",
    "kraken",
  ]);

  const expected = {
    classic: { size: 10, lengths: [5, 4, 3, 3, 2] },
    starship: { size: 10, lengths: [5, 4, 3, 3, 2] },
    pirate: { size: 9, lengths: [5, 4, 3, 3, 2] },
    blitz: { size: 8, lengths: [4, 3, 3, 2] },
    arcane: { size: 10, lengths: [5, 4, 3, 3, 2] },
    coldwar: { size: 10, lengths: [5, 4, 3, 3, 2] },
    viking: { size: 9, lengths: [5, 4, 3, 3, 2] },
    ghost: { size: 9, lengths: [5, 4, 3, 3, 2] },
    alien: { size: 8, lengths: [4, 3, 2, 2] },
    kraken: { size: 8, lengths: [4, 3, 3, 2] },
  };

  for (const [id, shape] of Object.entries(expected)) {
    const variant = getVariant(id);
    assert.equal(variant.size, shape.size, id);
    assert.deepEqual(
      variant.fleet.map((ship) => ship.length),
      shape.lengths,
      id
    );
  }

  assert.equal(getVariant("classic").name, "Classic fleet");
  assert.equal(getVariant("starship").name, "Star Battle");
  assert.equal(getVariant("pirate").name, "Pirate fleet");
  assert.equal(getVariant("blitz").name, "Fast battle");
  assert.equal(getVariant("arcane").name, "Wizards and warlocks");
  assert.equal(getVariant("coldwar").name, "Cold War fleets");
  assert.equal(getVariant("viking").name, "Viking raid");
  assert.equal(getVariant("ghost").name, "Ghost fleet");
  assert.equal(getVariant("alien").name, "Alien swarm");
  assert.equal(getVariant("kraken").name, "Kraken hunt");
  assert.equal(getVariant("blitz").sinkBonus, true);
  assert.equal(getVariant("starship").special, "scan");
  assert.equal(getVariant("pirate").special, "broadside");
  assert.equal(getVariant("nope"), null);
  /* An old room keeps its old id and still opens as Star Battle. */
  assert.equal(getVariant("starfleet").id, "starship");
  for (const variant of VARIANTS) {
    assert.match(variant.accent, /^#[0-9a-f]{6}$/);
    assert.ok(variant.specialName.length > 0 || variant.special === null);
  }
});

test("a fleet has to fit the rules", () => {
  const variant = getVariant("classic");
  const good = shipsAt(variant, 0);

  const empty = newBattle("classic");
  assert.equal(battleAction(empty, "w", { type: "place", ships: good }).ok, true);

  const overlap = good.map((ship, index) =>
    index === 1 ? { ...ship, cells: [0, 1, 2, 3] } : ship
  );
  assert.equal(battleAction(newBattle("classic"), "w", { type: "place", ships: overlap }).ok, false);

  const short = good.map((ship, index) => (index === 2 ? { ...ship, cells: [20, 21] } : ship));
  const shortTry = battleAction(newBattle("classic"), "w", { type: "place", ships: short });
  assert.equal(shortTry.ok, false);
  assert.match(shortTry.error, /takes 3 squares/);

  const offBoard = good.map((ship, index) =>
    index === 3 ? { ...ship, cells: [98, 99, 100] } : ship
  );
  assert.equal(battleAction(newBattle("classic"), "w", { type: "place", ships: offBoard }).ok, false);

  const bent = good.map((ship, index) => (index === 4 ? { ...ship, cells: [50, 59] } : ship));
  assert.equal(battleAction(newBattle("classic"), "w", { type: "place", ships: bent }).ok, false);

  const missing = good.slice(0, 4);
  assert.equal(battleAction(newBattle("classic"), "w", { type: "place", ships: missing }).ok, false);

  const placed = battleAction(newBattle("classic"), "w", { type: "place", ships: good }).state;
  assert.equal(battleAction(placed, "w", { type: "place", ships: good }).ok, false);
});

test("a hit and a miss are marked, and the turn passes", () => {
  let state = readyGame("classic");
  assert.equal(state.turn, "w");

  const hit = fire(state, "w", 0);
  assert.equal(hit.ok, true, hit.error);
  state = hit.state;
  assert.equal(state.turn, "b");

  const missed = fire(state, "b", 90);
  assert.equal(missed.ok, true, missed.error);
  state = missed.state;
  assert.equal(state.turn, "w");

  const mine = battleView(state, "w", NAMES);
  assert.equal(mine.shots[0], "hit");
  assert.equal(mine.incoming[90], "miss");
});

test("the same square cannot be fired at twice", () => {
  let state = readyGame("classic");
  state = fire(state, "w", 90).state;
  state = fire(state, "b", 91).state;

  const again = fire(state, "w", 90);
  assert.equal(again.ok, false);
  assert.match(again.error, /already fired/);
});

test("a ship sinks only when every square is hit, and a sunk fleet ends the game", () => {
  let state = readyGame("classic");

  /* White ships sit on rows 0 to 4, so 80 and up are clean misses for Black. */
  const targets = [0, 1, 2, 3, 4, 10, 11, 12, 13, 20, 21, 22, 30, 31, 32, 40, 41];

  for (let index = 0; index < targets.length; index += 1) {
    const shot = fire(state, "w", targets[index]);
    assert.equal(shot.ok, true, shot.error);
    state = shot.state;

    const view = battleView(state, "w", NAMES);
    const destroyer = view.enemySunk.find((ship) => ship.id === "destroyer");

    if (targets[index] === 40) {
      assert.equal(destroyer, undefined, "one hit does not sink the destroyer");
    }
    if (targets[index] === 41) {
      assert.deepEqual(destroyer.cells, [40, 41], "the second hit sinks it");
    }

    if (index === targets.length - 1) {
      const outcome = battleOutcome(state);
      assert.equal(outcome.finished, true);
      assert.equal(outcome.winner, "w");
      assert.match(outcome.result, /All enemy ships are sunk/);
      break;
    }

    const turnOver = battleOutcome(state);
    assert.equal(turnOver.finished, false);
    assert.equal(state.turn, "b");

    const miss = fire(state, "b", 80 + index);
    assert.equal(miss.ok, true, miss.error);
    state = miss.state;
    assert.equal(state.turn, "w");
  }
});

test("blitz gives another shot after a sink, but classic does not", () => {
  let state = readyGame("blitz");
  state = fire(state, "w", 20).state;
  assert.equal(state.turn, "b");

  state = fire(state, "b", 0).state;
  state = fire(state, "w", 21).state;
  state = fire(state, "b", 1).state;
  state = fire(state, "w", 22).state;
  state = fire(state, "b", 2).state;
  state = fire(state, "w", 23).state;

  const sink = fire(state, "b", 3);
  assert.equal(sink.ok, true, sink.error);
  state = sink.state;
  assert.equal(state.turn, "b", "the sink keeps the turn in blitz");

  const next = fire(state, "b", 16);
  assert.equal(next.ok, true, next.error);
  state = next.state;
  assert.equal(state.turn, "w", "a plain hit passes the turn");

  let classic = readyGame("classic");
  classic = fire(classic, "w", 99).state;
  const whiteMisses = [98, 97, 96, 95];
  for (let index = 0; index < 4; index += 1) {
    classic = fire(classic, "b", index).state;
    assert.equal(classic.turn, "w");
    classic = fire(classic, "w", whiteMisses[index]).state;
  }
  classic = fire(classic, "b", 4).state;
  assert.equal(classic.turn, "w", "classic does not keep the turn after a sink");
});

test("a scan reports the count once and does not use the shot", () => {
  const variant = getVariant("starship");
  let state = readyGame("starship");

  const scan = battleAction(state, "w", { type: "scan", square: 11 });
  assert.equal(scan.ok, true, scan.error);
  state = scan.state;

  const expected = shipsAt(variant, 0)
    .flatMap((ship) => ship.cells)
    .filter((cell) => {
      const row = Math.floor(cell / variant.size);
      const col = cell % variant.size;
      return Math.abs(row - 1) <= 1 && Math.abs(col - 1) <= 1;
    }).length;

  const view = battleView(state, "w", NAMES);
  assert.equal(view.scans.length, 1);
  assert.equal(view.scans[0].centre, 11);
  assert.equal(view.scans[0].count, expected);
  assert.equal(expected, 9);
  assert.equal(view.special.used, true);
  assert.equal(state.turn, "w", "a scan does not pass the turn");

  const again = battleAction(state, "w", { type: "scan", square: 44 });
  assert.equal(again.ok, false);
  assert.match(again.error, /already used/);

  const shot = fire(state, "w", 90);
  assert.equal(shot.ok, true, shot.error);
  assert.equal(shot.state.turn, "b");

  const wrongFleet = battleAction(readyGame("classic"), "w", { type: "scan", square: 11 });
  assert.equal(wrongFleet.ok, false, "only the star fleet has a scan");
});

test("a broadside hits a whole line once", () => {
  let state = readyGame("pirate");

  const broadside = battleAction(state, "w", { type: "broadside", index: 0, axis: "row" });
  assert.equal(broadside.ok, true, broadside.error);
  state = broadside.state;

  const view = battleView(state, "w", NAMES);
  assert.equal(Object.keys(view.shots).length, 9);
  for (const square of [0, 1, 2, 3, 4]) assert.equal(view.shots[square], "hit");
  for (const square of [5, 6, 7, 8]) assert.equal(view.shots[square], "miss");
  assert.equal(state.turn, "b");

  state = fire(state, "b", 80).state;
  assert.equal(state.turn, "w");

  const again = battleAction(state, "w", { type: "broadside", index: 1, axis: "row" });
  assert.equal(again.ok, false);
  assert.match(again.error, /already used/);

  const notPirate = battleAction(readyGame("classic"), "w", { type: "broadside", index: 0, axis: "row" });
  assert.equal(notPirate.ok, false);
});

test("a view hides a fleet that is still afloat", () => {
  let state = readyGame("classic", 0, 5);
  let view = battleView(state, "w", NAMES);

  assert.equal(view.phase, "battle");
  assert.equal(view.line, "Your shot.");
  assert.equal(view.enemyRemaining, 5);
  assert.deepEqual(view.enemySunk, []);
  assert.equal(JSON.stringify(view).includes("60,61,62,63"), false, "the black battleship stays hidden");
  assert.equal(JSON.stringify(view).includes("90,91"), false, "the black destroyer stays hidden");

  const placing = newBattle("classic");
  assert.equal(battleView(placing, "w", NAMES).line, "Place your fleet.");
  const half = battleAction(placing, "w", { type: "place", ships: shipsAt(getVariant("classic"), 0) });
  assert.equal(battleView(half.state, "w", NAMES).line, "Waiting for the other player to place ships.");

  /* Sink the black carrier at 50 to 54, with misses from Black in between. */
  state = fire(state, "w", 50).state;
  assert.equal(battleView(state, "b", NAMES).line, "Your shot.");
  assert.equal(battleView(state, "w", NAMES).line, "Waiting for their shot.");
  const misses = [50, 51, 52, 53];
  for (const square of misses) {
    state = fire(state, "b", square).state;
    if (square !== 53) state = fire(state, "w", 51 + misses.indexOf(square)).state;
  }
  assert.equal(state.turn, "w");
  state = fire(state, "w", 54).state;

  view = battleView(state, "w", NAMES);
  assert.equal(view.enemySunk.length, 1);
  assert.equal(view.enemySunk[0].id, "carrier");
  assert.deepEqual(view.enemySunk[0].cells, [50, 51, 52, 53, 54]);
  assert.equal(view.enemyRemaining, 4);

  const blackView = battleView(state, "b", NAMES);
  assert.equal(blackView.enemySunk.length, 0, "black has sunk nothing");
  assert.equal(blackView.enemyRemaining, 5, "black still faces the whole white fleet");
});

test("a finished view names the winner", () => {
  /* White is the winner: sink the whole black fleet with clean misses. */
  let state = readyGame("classic", 0, 5);
  const targets = [50, 51, 52, 53, 54, 60, 61, 62, 63, 70, 71, 72, 80, 81, 82, 90, 91];
  let miss = 0;
  for (let index = 0; index < targets.length; index += 1) {
    state = fire(state, "w", targets[index]).state;
    if (index === targets.length - 1) break;
    state = fire(state, "b", 10 + miss).state;
    miss += 1;
  }

  const outcome = battleOutcome(state);
  assert.equal(outcome.finished, true);
  assert.equal(outcome.winner, "w");
  assert.equal(battleView(state, "w", NAMES).line, "All enemy ships are sunk.");
  assert.equal(battleView(state, "b", NAMES).line, "Your fleet is sunk.");
});

test("a saved game reads back the same, and bad data is refused", () => {
  const state = readyGame("pirate");
  const saved = battleToSave(state);
  const text = JSON.stringify(saved);

  const back = battleFromSave(JSON.parse(text));
  assert.ok(back);
  assert.equal(back.variant, "pirate");
  assert.equal(back.size, 9);
  assert.equal(back.w.ready, true);
  assert.equal(back.w.ships.length, 5);
  assert.deepEqual(
    back.w.ships.map((ship) => ship.cells),
    state.w.ships.map((ship) => ship.cells)
  );

  assert.equal(battleFromSave(null), null);
  assert.equal(battleFromSave({}), null);
  assert.equal(battleFromSave({ ...saved, variant: "chess" }), null);
  assert.equal(battleFromSave({ ...saved, size: 99 }), null);
  assert.equal(battleFromSave({ ...saved, turn: "x" }), null);
  assert.equal(
    battleFromSave({ ...saved, w: { ...saved.w, shots: { 0: "boom" } } }),
    null
  );
  assert.equal(
    battleFromSave({ ...saved, w: { ...saved.w, ships: saved.w.ships.slice(1) } }),
    null
  );
});

test("an old Star fleet room still opens as Star Battle", () => {
  const saved = battleToSave(readyGame("starship"));
  const oldIds = ["enterprise", "bird-of-prey", "warbird", "runabout", "shuttle"];
  const ships = saved.w.ships.map((ship, index) => ({ ...ship, id: oldIds[index] }));

  const back = battleFromSave({ ...saved, variant: "starfleet", w: { ...saved.w, ships } });
  assert.ok(back);
  assert.equal(back.variant, "starship");
  assert.deepEqual(
    back.w.ships.map((ship) => ship.id),
    ["dreadnought", "battlecruiser", "corvette", "frigate", "interceptor"]
  );
});

test("the Star Battle shield blocks the first hit and then is spent", () => {
  let state = readyGame("starship", 0, 5);
  assert.equal(battleView(state, "w", NAMES).opponentShield, true);

  state = fire(state, "w", 50).state;
  assert.equal(state.b.shots[50], undefined, "the blocked square stays open");
  assert.equal(state.b.shield, false);
  assert.equal(state.turn, "b");

  state = fire(state, "b", 99).state;
  const again = fire(state, "w", 50);
  assert.equal(again.ok, true, again.error);
  state = again.state;
  assert.equal(state.b.shots[50], "hit", "the next hit lands");
  assert.equal(battleView(state, "w", NAMES).opponentShield, false);
  assert.equal(battleView(state, "b", NAMES).shield, false);
});

test("a fireball hits a centre and its four neighbours, once", () => {
  let state = readyGame("arcane", 0, 5);

  const ball = battleAction(state, "w", { type: "fireball", square: 61 });
  assert.equal(ball.ok, true, ball.error);
  state = ball.state;
  for (const square of [61, 51, 71, 60, 62]) {
    assert.equal(state.b.shots[square], "hit", `square ${square}`);
  }
  assert.equal(state.turn, "b");
  assert.equal(state.w.ruleUsed, true);
  assert.equal(battleView(state, "w", NAMES).ruleUsed, true);

  state = fire(state, "b", 99).state;
  const again = battleAction(state, "w", { type: "fireball", square: 20 });
  assert.equal(again.ok, false);
  assert.match(again.error, /already used/);

  const wrongSea = battleAction(readyGame("classic"), "w", { type: "fireball", square: 20 });
  assert.equal(wrongSea.ok, false, "only the wizard sea has a fireball");
});

test("a repair clears one hit on your own fleet, once", () => {
  let state = readyGame("coldwar", 0, 5);
  state = fire(state, "w", 50).state;
  state = fire(state, "b", 0).state;
  assert.equal(state.w.shots[0], "hit");

  const repair = battleAction(state, "w", { type: "repair", square: 0 });
  assert.equal(repair.ok, true, repair.error);
  state = repair.state;
  assert.equal(state.w.shots[0], undefined, "the hit is gone");
  assert.equal(state.w.ruleUsed, true);
  assert.equal(state.turn, "b");

  state = fire(state, "b", 1).state;
  const again = battleAction(state, "w", { type: "repair", square: 1 });
  assert.equal(again.ok, false);
  assert.match(again.error, /already used/);

  const wrongSea = battleAction(readyGame("classic"), "w", { type: "repair", square: 0 });
  assert.equal(wrongSea.ok, false, "only the cold war sea has a repair");
});

test("the ghost fleet raises its first lost ship once", () => {
  /* A 9 by 9 sea puts the destroyer at 72 and 73. */
  let state = readyGame("ghost", 0, 4);
  state = fire(state, "w", 72).state;
  state = fire(state, "b", 0).state;
  state = fire(state, "w", 73).state;

  assert.equal(state.b.shots[72], undefined, "the lost ship comes back");
  assert.equal(state.b.revived, true);
  assert.equal(battleView(state, "w", NAMES).enemySunk.length, 0);

  state = fire(state, "b", 1).state;
  state = fire(state, "w", 72).state;
  state = fire(state, "b", 2).state;
  const sink = fire(state, "w", 73);
  assert.equal(sink.ok, true, sink.error);
  state = sink.state;
  assert.equal(state.b.shots[73], "hit", "the second loss sticks");
  assert.equal(battleView(state, "w", NAMES).enemySunk.length, 1);
});
