import test from "node:test";
import assert from "node:assert/strict";

import {
  AVATARS,
  CARD_THEMES,
  DAILY_RUN_FOR_BONUS,
  DEFAULT_SETTINGS,
  DICE_ACHIEVEMENTS,
  DICE_STYLES,
  FREE_CELL,
  MAX_REROLLS,
  WINS_PER_DICE_SET,
  canPlayDaily,
  createDailyGame,
  dailyKey,
  dailyPrevKey,
  dailyResult,
  dailyRollRng,
  dailyRunNow,
  dailySeed,
  isDailyKey,
  seededRandom,
  addPlayer,
  addWinToProgress,
  applyDiceAction,
  applyMark,
  applyWild,
  autoPlayExpired,
  availableNumbers,
  backToLobby,
  bonusFor,
  cardTheme,
  cleanDiceChoice,
  cleanDiceProgress,
  cleanSettings,
  cleanThemeChoice,
  closestTarget,
  computerAction,
  createComputerGame,
  createLobby,
  createLocalGame,
  diceStyle,
  diceTitle,
  diceUnlockWins,
  diceUnlocked,
  earnedAchievements,
  isDiceWinKind,
  isValidCard,
  leaveLobby,
  newCard,
  nextDiceUnlock,
  passForActive,
  playPattern,
  powerUpsOn,
  rankedPlayers,
  repairCards,
  rerollForActive,
  rollDice,
  rollForActive,
  roomView,
  startRound,
  themeUnlockWins,
  themeUnlocked,
  tournamentChampions,
  tournamentOver,
  unlockedDiceCount,
  unlockedThemeCount,
  winningCellsFor,
} from "../node_modules/.cache/dicebingo/dicebingo/engine.js";

/** A fixed random source that gives the wanted dice faces in order. */
function faces(...values) {
  let index = 0;
  return () => {
    const value = values[index % values.length];
    index += 1;
    return (value - 0.5) / 6;
  };
}

function lobby(names, settings = DEFAULT_SETTINGS) {
  const first = names[0];
  let state = createLobby({ id: `p0`, name: first, avatar: 0 }, settings, 1000);
  names.slice(1).forEach((name, index) => {
    const added = addPlayer(state, { id: `p${index + 1}`, name, avatar: index + 1 });
    assert.equal(added.ok, true, added.error);
    state = added.state;
  });
  return state;
}

function readyAndStart(names, settings = DEFAULT_SETTINGS, rng = () => 0.5) {
  let state = lobby(names, settings);
  for (let index = 1; index < names.length; index += 1) {
    const ready = applyDiceAction(state, `p${index}`, { type: "ready", ready: true }, rng, 1000);
    assert.equal(ready.ok, true, ready.error);
    state = ready.state;
  }
  const started = applyDiceAction(state, "p0", { type: "start" }, rng, 1000);
  assert.equal(started.ok, true, started.error);
  return started.state;
}

function flatCard(value = 11) {
  return Array.from({ length: 25 }, (_, index) => (index === FREE_CELL ? 0 : value));
}

function playingWith(overrides = {}) {
  const base = createLobby({ id: "p0", name: "Ana" }, DEFAULT_SETTINGS, 1000);
  const withGuest = addPlayer(base, { id: "p1", name: "Ben" }).state;
  return {
    ...withGuest,
    status: "playing",
    round: 1,
    players: withGuest.players.map((player, index) => ({
      ...player,
      card: flatCard(),
      marked: [],
      ...(index === 0 ? { card: flatCard(5) } : {}),
    })),
    turnIndex: 0,
    phase: "mark",
    dice: [5, 2],
    bonusRoll: false,
    turnStartedAt: 1000,
    ...overrides,
  };
}

test("a card holds 24 different numbers from 1 to 66", () => {
  for (let seed = 0; seed < 20; seed += 1) {
    const rng = faces(1 + (seed % 6), 2 + (seed % 5), 3 + (seed % 4));
    const card = newCard(rng);
    assert.equal(card.length, 25);
    assert.equal(card[FREE_CELL], 0);
    assert.equal(isValidCard(card), true);
    const numbers = card.filter((_, index) => index !== FREE_CELL);
    assert.equal(numbers.length, 24);
    assert.equal(new Set(numbers).size, 24, "no number appears twice on a card");
    for (const value of numbers) {
      assert.ok(value >= 1 && value <= 66, `${value} is in 1 to 66`);
    }
  }
  assert.equal(isValidCard([1, 2, 3]), false);
  assert.equal(isValidCard(flatCard(1)), false, "a card needs 24 different numbers");
  const sample = [
    1, 6, 16, 61, 5,
    2, 3, 4, 11, 22,
    33, 44, 0, 55, 66,
    12, 21, 13, 31, 14,
    41, 15, 51, 23, 32,
  ];
  assert.equal(isValidCard(sample), true);
  const repeated = [...sample];
  repeated[1] = repeated[0];
  assert.equal(isValidCard(repeated), false, "a repeated number is not valid");
  const notFromDice = [...sample];
  notFromDice[1] = 70;
  assert.equal(isValidCard(notFromDice), false, "numbers above 66 are not valid");
});

test("every player gets a different card when a round starts", () => {
  const state = readyAndStart(["Ana", "Ben", "Cara", "Dan", "Eve"], { ...DEFAULT_SETTINGS, maxPlayers: 5 });
  const cards = state.players.map((player) => player.card.join(","));
  assert.equal(new Set(cards).size, 5);
  state.players.forEach((player) => assert.equal(isValidCard(player.card), true));
});

test("local game starts with 2-8 players and the right turn order", () => {
  const game = createLocalGame(["Ana", "Ben", "Cara"], DEFAULT_SETTINGS, faces(2, 3, 4), 5000);
  assert.equal(game.status, "playing");
  assert.equal(game.players.length, 3);
  assert.equal(game.turnIndex, 0);
  assert.equal(game.phase, "roll");
  assert.equal(game.players[0].id, "local-0");
  assert.equal(game.players[0].avatar, 0);
  assert.equal(game.players[2].avatar, 2);

  const minimal = createLocalGame(["Only"], DEFAULT_SETTINGS, faces(2, 3), 5000);
  assert.equal(minimal.players.length, 2, "one name is filled up to two players");
});

test("lobby rules: capacity, ready, settings, kick and leave", () => {
  let state = lobby(["Ana", "Ben"], { ...DEFAULT_SETTINGS, maxPlayers: 2 });
  const full = addPlayer(state, { id: "p2", name: "Cara" });
  assert.equal(full.ok, false);
  assert.match(full.error, /full/i);

  const early = applyDiceAction(state, "p0", { type: "start" }, faces(2, 3), 2000);
  assert.equal(early.ok, false);
  assert.match(early.error, /ready/i);

  const guestStart = applyDiceAction(state, "p1", { type: "start" }, faces(2, 3), 2000);
  assert.equal(guestStart.ok, false);
  assert.match(guestStart.error, /host/i);

  const sameSize = applyDiceAction(state, "p0", { type: "settings", settings: { maxPlayers: 2 } }, faces(2, 3), 2000);
  assert.equal(sameSize.ok, true, "two players still fit in a room of two");
  state = sameSize.state;

  const grown = applyDiceAction(state, "p0", { type: "settings", settings: { maxPlayers: 4 } }, faces(2, 3), 2000);
  state = grown.state;
  const added = addPlayer(state, { id: "p2", name: "Cara" });
  assert.equal(added.ok, true);
  state = added.state;
  const smaller = applyDiceAction(state, "p0", { type: "settings", settings: { maxPlayers: 2 } }, faces(2, 3), 2000);
  assert.equal(smaller.ok, false);
  assert.match(smaller.error, /smaller/i);

  const kicked = applyDiceAction(state, "p0", { type: "kick", playerId: "p2" }, faces(2, 3), 2000);
  assert.equal(kicked.ok, true);
  state = kicked.state;
  assert.equal(state.players.length, 2);

  const hostLeave = applyDiceAction(state, "p0", { type: "ready", ready: false }, faces(2, 3), 2000);
  assert.equal(hostLeave.ok, false);

  state = applyDiceAction(state, "p1", { type: "ready", ready: true }, faces(2, 3), 2000).state;
  const start = applyDiceAction(state, "p0", { type: "start" }, faces(2, 3), 2000);
  assert.equal(start.ok, true);
  state = start.state;

  const left = leaveLobby(state, "p1");
  assert.equal(left.ok, false, "a running game does not lose a player");
});

test("leaving the lobby removes the guest but never the host", () => {
  const state = lobby(["Ana", "Ben"]);
  const host = leaveLobby(state, "p0");
  assert.equal(host.ok, false);
  const guest = leaveLobby(state, "p1");
  assert.equal(guest.ok, true);
  assert.equal(guest.state.players.length, 1);
  assert.equal(guest.state.players[0].id, "p0");
});

test("dice give their faces and the two-digit numbers they can make", () => {
  assert.deepEqual(availableNumbers([1, 6]), [1, 6, 16, 61]);
  assert.deepEqual(availableNumbers([6, 1]), [6, 1, 61, 16]);
  assert.deepEqual(availableNumbers([5, 2]), [5, 2, 52, 25]);
  assert.deepEqual(availableNumbers([6, 6]), [6, 66]);
  assert.deepEqual(availableNumbers([1, 1]), [1, 11]);
  assert.deepEqual(availableNumbers([4, 4]), [4, 44]);
});

test("bonus rolls: doubles and a total of 7 earn one more roll", () => {
  assert.equal(bonusFor([3, 4], true), true);
  assert.equal(bonusFor([5, 5], true), true);
  assert.equal(bonusFor([2, 5], true), true);
  assert.equal(bonusFor([2, 3], true), false);
  assert.equal(bonusFor([5, 5], false), false);
  assert.equal(bonusFor([1, 6], true), true);
  assert.equal(bonusFor([1, 2], true), false);
});

test("one matching space can be marked per roll, then the turn passes", () => {
  const state = playingWith({
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: [5, 5, 2, 25, 52, 4, 4, 3, 3, 6, 6, 1, 0, 1, 11, 22, 33, 44, 55, 66, 12, 21, 34, 43, 2] },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: flatCard() },
    ],
    hostId: "p0",
  });

  const notRolled = applyMark(state, "p0", 5);
  assert.equal(notRolled.ok, false);
  assert.match(notRolled.error, /do not show/i);

  const wrongTurn = applyMark(state, "p1", 0);
  assert.equal(wrongTurn.ok, false);
  assert.match(wrongTurn.error, /turn/i);

  const centre = applyMark(state, "p0", FREE_CELL);
  assert.equal(centre.ok, false);

  const withMarked = {
    ...state,
    players: state.players.map((player, index) =>
      index === 0 ? { ...player, marked: [1] } : player
    ),
  };
  const alreadyMarked = applyMark(withMarked, "p0", 1);
  assert.equal(alreadyMarked.ok, false);
  assert.match(alreadyMarked.error, /already marked/i);

  const marked = applyMark(state, "p0", 0);
  assert.equal(marked.ok, true, marked.error);
  assert.deepEqual(marked.state.players[0].marked, [0]);
  assert.equal(marked.state.players[0].marked.length, 1, "one space per roll");
  assert.equal(marked.state.turnIndex, 1, "the turn passes to the next player");
  assert.equal(marked.state.phase, "roll");

  const secondMark = applyMark(marked.state, "p0", 2);
  assert.equal(secondMark.ok, false, "a second space cannot be marked on the same roll");

  const outOfRange = applyMark(state, "p0", 25);
  assert.equal(outOfRange.ok, false);
});

test("a 1 and a 6 let a player mark 1, 6, 16 or 61, one space per roll", () => {
  const card = [
    1, 6, 16, 61, 5,
    2, 3, 4, 11, 22,
    33, 44, 0, 55, 66,
    12, 21, 13, 31, 14,
    41, 15, 51, 23, 32,
  ];
  assert.equal(isValidCard(card), true);
  const makeState = () =>
    playingWith({
      dice: [1, 6],
      turnIndex: 0,
      phase: "mark",
      players: [
        { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card },
        { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: flatCard() },
      ],
      hostId: "p0",
    });

  assert.deepEqual(availableNumbers([1, 6]), [1, 6, 16, 61]);
  for (const [cell, value] of [[0, 1], [1, 6], [2, 16], [3, 61]]) {
    const marked = applyMark(makeState(), "p0", cell);
    assert.equal(marked.ok, true, marked.error);
    const ana = marked.state.players[0];
    assert.equal(ana.card[cell], value);
    assert.deepEqual(ana.marked, [cell], `a roll marks one space: ${value}`);
    assert.equal(marked.state.turnIndex, 1, "the turn passes after one mark");
  }

  const five = applyMark(makeState(), "p0", 4);
  assert.equal(five.ok, false, "5 is not on the dice");
  assert.match(five.error, /do not show/i);
});

test("a roll with a match waits for one mark, then passes the turn", () => {
  const state = playingWith({
    phase: "roll",
    dice: [],
    bonusRoll: false,
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: flatCard(5) },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: flatCard() },
    ],
    hostId: "p0",
  });
  const rolled = rollForActive(state, faces(5, 3), 2000);
  assert.equal(rolled.ok, true, rolled.error);
  assert.deepEqual(rolled.state.dice, [5, 3]);
  assert.equal(rolled.state.phase, "mark");
  assert.equal(rolled.state.bonusRoll, false);

  const early = rollForActive(rolled.state, faces(3, 4), 2000);
  assert.equal(early.ok, false, "roll again only after a mark");

  const wrong = applyMark(rolled.state, "p1", 0, faces(5), 2000);
  assert.equal(wrong.ok, false);

  const done = applyMark(rolled.state, "p0", 0, faces(5), 2500);
  assert.equal(done.ok, true, done.error);
  assert.equal(done.state.turnIndex, 1);
  assert.equal(done.state.phase, "roll");
  assert.deepEqual(done.state.dice, [5, 3], "the last dice stay visible");
  assert.equal(done.state.turnStartedAt, 2500);
  assert.equal(done.state.players[0].marked.length, 1);
});

test("a roll with no match offers a re-roll, and a player gets 3 per game", () => {
  const state = playingWith({
    phase: "roll",
    dice: [],
    bonusRoll: false,
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: flatCard(11) },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: flatCard(11) },
    ],
    hostId: "p0",
  });
  assert.equal(MAX_REROLLS, 3);

  const missed = rollForActive(state, faces(2, 3), 2000);
  assert.equal(missed.ok, true, missed.error);
  assert.equal(missed.state.phase, "reroll");
  assert.equal(missed.state.turnIndex, 0, "the turn stays with the player who rolled");
  assert.equal(missed.state.bonusRoll, false);
  assert.match(missed.state.log.at(-1).text, /No match/i);

  const skipped = rollForActive(missed.state, faces(5, 2), 2000);
  assert.equal(skipped.ok, false, "7 with no match does not give a bonus roll");

  let next = missed.state;
  for (let left = 2; left >= 0; left -= 1) {
    const again = rerollForActive(next, faces(2, 3), 3000);
    assert.equal(again.ok, true, again.error);
    next = again.state;
    assert.equal(next.phase, "reroll");
    assert.equal(next.players[0].rerolls, left);
    assert.equal(next.turnIndex, 0);
  }

  const empty = rerollForActive(next, faces(1, 6), 4000);
  assert.equal(empty.ok, false);
  assert.match(empty.error, /no re-rolls/i);

  const wrongPass = passForActive(next, "p1", 4000);
  assert.equal(wrongPass.ok, false);
  const passed = passForActive(next, "p0", 4000);
  assert.equal(passed.ok, true, passed.error);
  assert.equal(passed.state.turnIndex, 1);
  assert.equal(passed.state.phase, "roll");
  assert.equal(passed.state.players[1].rerolls, 3, "the next player keeps their own re-rolls");
});

test("a re-roll that matches goes to the mark step, and a player can pass early", () => {
  const card = [
    16, 61, 25, 52, 1,
    11, 6, 44, 55, 66,
    14, 15, 0, 41, 51,
    46, 64, 45, 54, 56,
    65, 13, 31, 24, 42,
  ];
  assert.equal(isValidCard(card), true);
  const state = playingWith({
    phase: "reroll",
    dice: [2, 3],
    bonusRoll: false,
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: flatCard() },
    ],
    hostId: "p0",
  });

  const rerolled = applyDiceAction(state, "p0", { type: "reroll" }, faces(1, 5), 3000);
  assert.equal(rerolled.ok, true, rerolled.error);
  assert.deepEqual(rerolled.state.dice, [1, 5]);
  assert.equal(rerolled.state.players[0].rerolls, 2);
  assert.equal(rerolled.state.phase, "mark");
  assert.equal(rerolled.state.bonusRoll, false, "1 + 5 is not a double or a 7");

  const marked = applyDiceAction(rerolled.state, "p0", { type: "mark", cell: 4 }, faces(1), 3500);
  assert.equal(marked.ok, true, marked.error);
  assert.equal(marked.state.players[0].card[4], 1, "the re-rolled 1 and 5 let Ana mark 1");
  assert.equal(marked.state.turnIndex, 1);

  const earlyPass = passForActive(state, "p0", 3000);
  assert.equal(earlyPass.ok, true, "a player can pass instead of re-rolling");
  assert.equal(earlyPass.state.turnIndex, 1);
  const wrongPass = passForActive(state, "p1", 3000);
  assert.equal(wrongPass.ok, false);

  const passed = applyDiceAction(state, "p0", { type: "pass" }, faces(1), 3000);
  assert.equal(passed.ok, true, passed.error);
  assert.equal(passed.state.turnIndex, 1);
  assert.equal(passed.state.phase, "roll");
});

test("a bonus roll keeps the same player after one mark", () => {
  const make = (settings = DEFAULT_SETTINGS) =>
    playingWith({
      settings,
      phase: "roll",
      dice: [],
      bonusRoll: false,
      turnIndex: 0,
      players: [
        { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: [2, 66, 66, 66, 66, 66, 66, 66, 66, 66, 66, 66, 0, 66, 66, 66, 66, 66, 66, 66, 66, 66, 66, 66, 66] },
        { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 0 }, card: flatCard() },
      ],
      hostId: "p0",
    });

  const doubled = rollForActive(make(), faces(6, 6), 2000);
  assert.equal(doubled.ok, true, doubled.error);
  assert.equal(doubled.state.bonusRoll, true);
  assert.equal(doubled.state.phase, "mark");
  assert.deepEqual(availableNumbers(doubled.state.dice), [6, 66]);

  const bonus = applyMark(doubled.state, "p0", 1, faces(5), 2500);
  assert.equal(bonus.ok, true, bonus.error);
  assert.equal(bonus.state.turnIndex, 0, "the same player rolls again");
  assert.equal(bonus.state.phase, "roll");
  assert.equal(bonus.state.bonusRoll, true);
  assert.equal(bonus.state.turnStartedAt, 2500);
  assert.match(bonus.state.log.at(-1).text, /bonus roll/i);

  const nextRoll = rollForActive(bonus.state, faces(2, 3), 3000);
  assert.equal(nextRoll.ok, true, nextRoll.error);
  assert.equal(nextRoll.state.phase, "mark");
  assert.equal(nextRoll.state.bonusRoll, false);
  const done = applyMark(nextRoll.state, "p0", 0, faces(5), 3500);
  assert.equal(done.ok, true, done.error);
  assert.equal(done.state.turnIndex, 1, "without a new bonus the turn passes");

  const off = rollForActive(make({ ...DEFAULT_SETTINGS, bonusRolls: false }), faces(6, 6), 2000);
  assert.equal(off.state.bonusRoll, false);
  const passed = applyMark(off.state, "p0", 1, faces(5), 2500);
  assert.equal(passed.state.turnIndex, 1);
});

test("four players take turns in a loop", () => {
  let state = readyAndStart(["Ana", "Ben", "Cara", "Dan"], DEFAULT_SETTINGS);
  state = {
    ...state,
    phase: "roll",
    dice: [],
    bonusRoll: false,
    turnIndex: 0,
    players: state.players.map((player) => ({ ...player, card: flatCard(2), marked: [] })),
  };
  const seen = [];
  for (let turn = 0; turn < 5; turn += 1) {
    seen.push(state.turnIndex);
    const rolled = rollForActive(state, faces(2, 3), 2000 + turn);
    assert.equal(rolled.ok, true, rolled.error);
    assert.equal(rolled.state.phase, "mark");
    assert.equal(rolled.state.bonusRoll, false);
    const actor = state.players[state.turnIndex].id;
    const done = applyMark(rolled.state, actor, turn, faces(5), 2100 + turn);
    assert.equal(done.ok, true, done.error);
    state = done.state;
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 0]);
  assert.deepEqual(state.players.map((player) => player.marked.length), [2, 1, 1, 1]);
});

test("win patterns detect lines, the X, four corners and a full house", () => {
  assert.deepEqual(winningCellsFor([0, 1, 2, 3, 4], "line"), [0, 1, 2, 3, 4]);
  assert.deepEqual(winningCellsFor([2, 7, 17, 22], "line"), [2, 7, 12, 17, 22], "the FREE centre completes a column");
  assert.equal(winningCellsFor([0, 1, 2, 3], "line"), null);
  assert.deepEqual(
    winningCellsFor([0, 6, 18, 24, 4, 8, 16, 20], "x"),
    [0, 4, 6, 8, 12, 16, 18, 20, 24]
  );
  assert.equal(winningCellsFor([0, 4, 20], "corners"), null);
  assert.deepEqual(winningCellsFor([0, 4, 20, 24], "corners"), [0, 4, 20, 24]);
  const all = Array.from({ length: 25 }, (_, index) => index).filter((index) => index !== FREE_CELL);
  assert.equal(winningCellsFor(all, "full")?.length, 25);
  assert.equal(winningCellsFor(all.slice(0, 23), "full"), null);
});

test("marking the last space of a line wins the round at once", () => {
  const state = playingWith({
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [0, 1, 2, 3], powerUps: { wild: 0 }, card: [1, 2, 3, 4, 5, 9, 9, 9, 9, 9, 9, 9, 0, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9] },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], powerUps: { wild: 0 }, card: flatCard() },
    ],
    hostId: "p0",
  });
  const marked = applyMark(state, "p0", 4, faces(5), 4000);
  assert.equal(marked.ok, true, marked.error);
  assert.equal(marked.state.status, "finished");
  assert.equal(marked.state.winnerId, "p0");
  assert.deepEqual(marked.state.winningCells, [0, 1, 2, 3, 4]);
  assert.equal(marked.state.winningPattern, "Line");
  assert.match(marked.state.result, /Ana completed line/i);
  assert.equal(marked.state.roundHistory.length, 1);
  assert.equal(marked.state.roundHistory[0].winnerName, "Ana");
  const stillMarking = applyMark(marked.state, "p0", 0, faces(5), 4000);
  assert.equal(stillMarking.ok, false, "a finished round takes no more marks");
});

test("corners win, then the host can start a fresh round", () => {
  const state = playingWith({
    settings: { ...DEFAULT_SETTINGS, pattern: "corners" },
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [0, 4, 20], powerUps: { wild: 0 }, card: [1, 2, 3, 4, 5, 9, 9, 9, 9, 9, 9, 9, 0, 9, 9, 9, 9, 9, 9, 9, 2, 9, 9, 9, 5] },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], powerUps: { wild: 0 }, card: flatCard() },
    ],
    hostId: "p0",
  });
  const won = applyMark(state, "p0", 24);
  assert.equal(won.ok, true, won.error);
  assert.equal(won.state.status, "finished");
  assert.deepEqual(won.state.winningCells, [0, 4, 20, 24]);
  assert.equal(won.state.winningPattern, "Four corners");

  const guestRestart = applyDiceAction(won.state, "p1", { type: "start" }, faces(2, 3), 5000);
  assert.equal(guestRestart.ok, false);
  const restart = applyDiceAction(won.state, "p0", { type: "start" }, faces(2, 3, 4, 5, 6), 5000);
  assert.equal(restart.ok, true, restart.error);
  assert.equal(restart.state.status, "playing");
  assert.equal(restart.state.round, 2);
  assert.equal(restart.state.turnIndex, 1, "the first player rotates for round two");
  assert.equal(restart.state.players[0].marked.length, 0);
  assert.equal(restart.state.winnerId, "");
  assert.equal(restart.state.roundHistory.length, 1);
  assert.notDeepEqual(restart.state.players[0].card, won.state.players[0].card);

  const vote = applyDiceAction(won.state, "p1", { type: "rematchVote" }, faces(2, 3), 5000);
  assert.equal(vote.ok, true);
  assert.deepEqual(vote.state.rematchVotes, ["p1"]);
  const twice = applyDiceAction(vote.state, "p1", { type: "rematchVote" }, faces(2, 3), 5000);
  assert.equal(twice.ok, true);
  assert.deepEqual(twice.state.rematchVotes, ["p1"]);

  const lobbyAgain = applyDiceAction(won.state, "p0", { type: "backToLobby" }, faces(2, 3), 5000);
  assert.equal(lobbyAgain.ok, true);
  assert.equal(lobbyAgain.state.status, "lobby");
  assert.equal(lobbyAgain.state.players[0].ready, true);
  assert.equal(lobbyAgain.state.players[1].ready, false);
  const startAgain = applyDiceAction(lobbyAgain.state, "p0", { type: "start" }, faces(2, 3), 6000);
  assert.equal(startAgain.ok, false, "ready is needed again after returning to the lobby");
});

test("a running room replaces old cards with repeated numbers", () => {
  const oldCard = [
    5, 16, 2, 61, 4,
    33, 1, 6, 25, 11,
    3, 52, 0, 22, 43,
    6, 44, 34, 2, 55,
    1, 66, 5, 3, 4,
  ];
  const validCard = [
    1, 6, 16, 61, 5,
    2, 3, 4, 11, 22,
    33, 44, 0, 55, 66,
    12, 21, 13, 31, 14,
    41, 15, 51, 23, 32,
  ];
  assert.equal(isValidCard(validCard), true);
  const state = playingWith({
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [0, 4], rerolls: 2, powerUps: { wild: 0 }, card: oldCard },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [3], rerolls: 1, powerUps: { wild: 0 }, card: oldCard },
      { id: "p2", name: "Cara", avatar: 2, isHost: false, ready: true, marked: [1], rerolls: 3, powerUps: { wild: 0 }, card: validCard },
    ],
    hostId: "p0",
  });

  const fixed = repairCards(state, faces(1, 2, 3, 4, 5, 6), 3000);
  assert.ok(fixed.version > state.version, "the repair is saved as a new version");
  for (const player of fixed.players) {
    assert.equal(isValidCard(player.card), true);
    const numbers = player.card.filter((_, index) => index !== FREE_CELL);
    assert.equal(new Set(numbers).size, 24);
  }
  assert.equal(new Set(fixed.players.map((player) => player.card.join(","))).size, 3);
  assert.deepEqual(fixed.players[0].marked, [], "a new card clears old marks");
  assert.deepEqual(fixed.players[1].marked, []);
  assert.equal(fixed.players[0].rerolls, 2, "re-rolls stay the same");
  assert.deepEqual(fixed.players[2].card, validCard, "a valid card stays the same");
  assert.deepEqual(fixed.players[2].marked, [1]);
  assert.match(fixed.log.at(-1).text, /replaced/i);
  assert.equal(fixed.status, "playing");
  assert.equal(fixed.turnIndex, state.turnIndex);
  assert.deepEqual(fixed.dice, state.dice);

  const again = repairCards(fixed, faces(2, 3), 4000);
  assert.equal(again.version, fixed.version, "a repaired room stays the same");

  const lobbyRoom = { ...state, status: "lobby", players: state.players.map((player) => ({ ...player, card: [] })) };
  assert.equal(repairCards(lobbyRoom).version, lobbyRoom.version, "a lobby takes no action");
  const finishedRoom = { ...state, status: "finished", winnerId: "p2" };
  assert.equal(repairCards(finishedRoom).version, finishedRoom.version, "a finished round keeps its cards");
});

test("turning fresh cards off reuses the same cards next round", () => {
  let state = readyAndStart(["Ana", "Ben"], { ...DEFAULT_SETTINGS, randomCards: false });
  const before = state.players.map((player) => player.card.join(","));
  state = {
    ...state,
    status: "finished",
    winnerId: "p0",
    turnIndex: 0,
  };
  const again = startRound(state, "p0", faces(2, 3, 4), 9000);
  assert.equal(again.ok, true, again.error);
  assert.deepEqual(again.state.players.map((player) => player.card.join(",")), before);
  assert.equal(again.state.round, 2);
});

test("the X and full house patterns can be tracked and won", () => {
  const markedX = [0, 4, 6, 8, 16, 18, 20, 24];
  const stateX = playingWith({
    settings: { ...DEFAULT_SETTINGS, pattern: "x" },
    phase: "mark",
    dice: [6, 6],
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [...markedX], powerUps: { wild: 0 }, card: flatCard(66) },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], powerUps: { wild: 0 }, card: flatCard() },
    ],
    hostId: "p0",
  });
  assert.equal(winningCellsFor(markedX, "x")?.length, 9);
  assert.equal(winningCellsFor([0, 4, 6, 8, 16, 18, 24], "x"), null, "the centre cell is needed too");
  const almost = {
    ...stateX,
    players: [
      { ...stateX.players[0], marked: [0, 4, 6, 8, 16, 18, 24] },
      stateX.players[1],
    ],
  };
  const win = applyMark(almost, "p0", 20);
  assert.equal(win.ok, true, win.error);
  assert.equal(win.state.status, "finished");
  assert.equal(win.state.winningCells.length, 9);

  const fullMarked = Array.from({ length: 25 }, (_, index) => index).filter((index) => index !== FREE_CELL);
  const almostFull = fullMarked.filter((index) => index !== 24);
  assert.equal(winningCellsFor(almostFull, "full"), null);
  assert.equal(winningCellsFor(fullMarked, "full")?.length, 25);
  const tracker = closestTarget([0, 1, 2], "line");
  assert.equal(tracker.total, 5);
  assert.equal(tracker.have, 3);
  assert.equal(tracker.name, "Row 1");
});

test("power-up room settings only switch on in Advanced games", () => {
  const classic = createLobby({ id: "p0", name: "Ana" }, { ...DEFAULT_SETTINGS, powerUps: true, gameType: "classic" });
  assert.equal(classic.settings.powerUps, false);
  assert.equal(powerUpsOn(classic.settings), false);
  const advanced = createLobby({ id: "p0", name: "Ana" }, { ...DEFAULT_SETTINGS, gameType: "advanced", powerUps: true });
  assert.equal(powerUpsOn(advanced.settings), true);
  assert.equal(advanced.players[0].powerUps.wild, 0, "power-ups are handed out at round start");
});

test("the game always rolls two dice and hands out 3 re-rolls per player", () => {
  const state = readyAndStart(["Ana", "Ben"], { ...DEFAULT_SETTINGS, gameType: "advanced", powerUps: true });
  state.players.forEach((player) => {
    assert.equal(player.rerolls, MAX_REROLLS);
    assert.equal(player.rerolls, 3);
    assert.equal(player.powerUps.wild, 1);
  });
  assert.deepEqual(rollDice(faces(6, 1)), [6, 1]);
  assert.equal(rollDice(faces(2, 3, 4, 5)).length, 2, "there are always two dice");

  const rolled = applyDiceAction(state, "p0", { type: "roll" }, faces(1, 6), 2000);
  assert.equal(rolled.ok, true, rolled.error);
  assert.equal(rolled.state.dice.length, 2);
  assert.deepEqual(rolled.state.dice, [1, 6]);

  for (const type of ["powerRoll", "secondChance", "finishTurn"]) {
    const legacy = applyDiceAction(state, "p0", { type }, faces(2, 3, 4), 3000);
    assert.equal(legacy.ok, false, `${type} is not a valid action`);
  }
});

test("Wild Card marks any numbered space and ends the roll", () => {
  const card = [
    16, 61, 25, 52, 1,
    11, 6, 44, 55, 66,
    14, 15, 0, 41, 51,
    46, 64, 45, 54, 56,
    65, 13, 31, 24, 42,
  ];
  assert.equal(isValidCard(card), true);
  const make = (settings = { ...DEFAULT_SETTINGS, gameType: "advanced", powerUps: true }) =>
    playingWith({
      settings,
      phase: "reroll",
      dice: [2, 3],
      bonusRoll: false,
      players: [
        { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 1 }, card },
        { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], rerolls: MAX_REROLLS, powerUps: { wild: 1 }, card: flatCard() },
      ],
      hostId: "p0",
    });

  const wild = applyDiceAction(make(), "p0", { type: "wild", cell: 4 }, faces(5), 2500);
  assert.equal(wild.ok, true, wild.error);
  assert.equal(wild.state.players[0].card[4], 1, "the Wild Card marks a space with no matching roll");
  assert.deepEqual(wild.state.players[0].marked, [4]);
  assert.equal(wild.state.players[0].powerUps.wild, 0);
  assert.equal(wild.state.phase, "roll");
  assert.equal(wild.state.turnIndex, 1, "one space per roll, so the turn passes");

  const off = make(DEFAULT_SETTINGS);
  assert.equal(applyWild(off, "p0", 4, 2500).ok, false, "power-ups are off in Classic games");

  const spent = {
    ...wild.state,
    turnIndex: 0,
    phase: "reroll",
    players: wild.state.players.map((player, index) =>
      index === 0 ? { ...player, powerUps: { wild: 0 } } : player
    ),
  };
  const noWild = applyWild(spent, "p0", 0, 2600);
  assert.equal(noWild.ok, false);
  assert.match(noWild.error, /no Wild Card/i);
});

test("a turn timer plays an expired turn and passes it on", () => {
  const base = playingWith({
    phase: "roll",
    dice: [],
    turnStartedAt: 10_000,
    settings: { ...DEFAULT_SETTINGS, turnTimer: 15 },
    players: [
      { id: "p0", name: "Ana", avatar: 0, isHost: true, ready: true, marked: [], powerUps: { wild: 0 }, card: flatCard(2) },
      { id: "p1", name: "Ben", avatar: 1, isHost: false, ready: true, marked: [], powerUps: { wild: 0 }, card: flatCard(2) },
    ],
    hostId: "p0",
  });

  const early = autoPlayExpired(base, 24_999, faces(2, 3));
  assert.equal(early.version, base.version);
  assert.equal(early.turnIndex, 0);

  const played = autoPlayExpired(base, 25_000, faces(2, 3));
  assert.equal(played.status, "playing");
  assert.equal(played.turnIndex, 1);
  assert.equal(played.phase, "roll");
  assert.equal(played.turnStartedAt, 25_000);
  assert.ok(played.version > base.version);
  assert.ok(played.log.some((entry) => /Time ran out for Ana/.test(entry.text)));
  assert.deepEqual(played.players[0].marked, [0], "the auto turn marks the matching number once");

  const noTimer = autoPlayExpired({ ...base, settings: { ...base.settings, turnTimer: 0 } }, 80_000, faces(2, 3));
  assert.equal(noTimer.version, base.version);
});

test("room view shows one card only, and reveals the winner's card at the end", () => {
  const state = readyAndStart(["Ana", "Ben"], DEFAULT_SETTINGS);
  const ana = roomView(state, "p0", "abc234", 5000);
  assert.equal(ana.you.id, "p0");
  assert.equal(ana.you.card.length, 25);
  assert.equal(ana.players.length, 2);
  assert.equal("card" in ana.players[1], false);
  assert.equal("marked" in ana.players[1], false);
  assert.equal(JSON.stringify(ana).includes(state.players[1].card.join(",")), false);
  assert.equal(ana.winningCard, null);
  assert.equal(ana.serverNow, 5000);

  const watcher = roomView(state, "someone-else", "abc234", 5000);
  assert.equal(watcher.you, null);
  assert.equal(JSON.stringify(watcher).includes(state.players[0].card.join(",")), false);

  const finished = {
    ...state,
    status: "finished",
    winnerId: "p1",
    winningCells: [0, 1, 2, 3, 4],
    winningPattern: "Line",
    result: "Ben completed line!",
    roundHistory: [{ round: 1, winnerName: "Ben", result: "Ben completed line!", at: 5000 }],
  };
  const end = roomView(finished, "p0", "abc234", 5000);
  assert.deepEqual(end.winningCard, state.players[1].card);
  assert.deepEqual(end.winningMarked, []);
  assert.equal(end.winnerName, "Ben");
  assert.equal(end.result, "Ben completed line!");
  assert.equal(rankedPlayers(finished)[0].id, "p1");
});

test("settings clean unknown values back to safe choices", () => {
  const cleaned = createLobby({ id: "p0", name: "  Ana  " }, {
    maxPlayers: 99,
    pattern: "nope",
    turnTimer: 7,
    bonusRolls: false,
    powerUps: true,
    randomCards: false,
    gameType: "advanced",
  }).settings;
  assert.equal(cleaned.maxPlayers, 8);
  assert.equal(cleaned.pattern, "line");
  assert.equal(cleaned.turnTimer, 0);
  assert.equal(cleaned.bonusRolls, false);
  assert.equal(cleaned.powerUps, true);
  assert.equal(cleaned.randomCards, false);
  assert.equal(cleaned.gameType, "advanced");
  assert.equal(AVATARS.length, 8);
});

test("a computer game seats one person against a studio character", () => {
  const game = createComputerGame(
    {
      name: "Ana",
      avatar: 2,
      opponents: [{ name: "Nadia Vale", characterId: "nadia-vale" }],
    },
    { ...DEFAULT_SETTINGS, maxPlayers: 6, turnTimer: 30 },
    faces(2, 3, 4, 5, 6),
    5000
  );
  assert.equal(game.status, "playing");
  assert.equal(game.players.length, 2);
  assert.equal(game.players[0].name, "Ana");
  assert.equal(game.players[0].computer, undefined);
  assert.equal(game.players[0].avatar, 2);
  assert.equal(game.players[1].name, "Nadia Vale");
  assert.equal(game.players[1].computer, true);
  assert.equal(game.players[1].characterId, "nadia-vale");
  assert.equal(game.settings.maxPlayers, 2);
  assert.equal(game.settings.turnTimer, 0);
  assert.equal(game.turnIndex, 0, "the person rolls first");
  game.players.forEach((player) => assert.equal(isValidCard(player.card), true));
  assert.notDeepEqual(game.players[0].card, game.players[1].card);
  assert.equal(computerAction(game), null, "it is the person's turn");
});

test("a computer game can seat 5 to 8 players with several computers", () => {
  const opponents = [
    { name: "Nadia Vale", characterId: "nadia-vale" },
    { name: "Theo Marsh", characterId: "theo-marsh" },
    { name: "Gus Delgado", characterId: "gus-delgado" },
    { name: "Priya Raman", characterId: "priya-raman" },
    { name: "Elena Cruz", characterId: "elena-cruz" },
    { name: "Rosa Lindqvist", characterId: "rosa-lindqvist" },
    { name: "Danny Fleet", characterId: "danny-fleet" },
  ];
  const game = createComputerGame(
    { name: "Ana", avatar: 0, opponents: [...opponents, { name: "Extra", characterId: "extra" }] },
    DEFAULT_SETTINGS,
    faces(2, 3, 4, 5, 6),
    5000
  );
  assert.equal(game.players.length, 8, "the table stops at 8 players");
  assert.equal(game.settings.maxPlayers, 8);
  assert.equal(game.status, "playing");
  assert.equal(game.players[0].computer, undefined);
  for (let index = 1; index < 8; index += 1) {
    assert.equal(game.players[index].computer, true);
    assert.equal(game.players[index].characterId, opponents[index - 1].characterId);
    assert.equal(game.players[index].name, opponents[index - 1].name);
    assert.equal(isValidCard(game.players[index].card), true);
  }
  assert.equal(new Set(game.players.map((player) => player.card.join(","))).size, 8);

  const five = createComputerGame(
    { name: "Ana", opponents: opponents.slice(0, 4) },
    DEFAULT_SETTINGS,
    faces(2, 3),
    6000
  );
  assert.equal(five.players.length, 5);
  assert.equal(five.settings.maxPlayers, 5);

  /* A computer in any seat can roll, mark and pass the turn on. */
  const state = {
    ...five,
    phase: "roll",
    dice: [],
    bonusRoll: false,
    turnIndex: 3,
    players: five.players.map((player) => ({ ...player, card: flatCard(23), marked: [] })),
  };
  const roll = computerAction(state);
  assert.deepEqual(roll, { type: "roll" });
  const rolled = applyDiceAction(state, state.players[3].id, roll, faces(2, 3), 7000);
  assert.equal(rolled.ok, true, rolled.error);
  assert.equal(rolled.state.phase, "mark");
  assert.equal(rolled.state.bonusRoll, false, "2 + 3 is not a bonus roll");
  const mark = computerAction(rolled.state);
  assert.equal(mark.type, "mark");
  const marked = applyDiceAction(rolled.state, state.players[3].id, mark, faces(1), 7100);
  assert.equal(marked.ok, true, marked.error);
  assert.equal(marked.state.turnIndex, 4, "the turn moves to the next computer");
});

test("the computer rolls, re-rolls while it can and passes when it cannot", () => {
  const base = createComputerGame(
    { name: "Ana", opponents: [{ name: "Nadia Vale", characterId: "nadia-vale" }] },
    DEFAULT_SETTINGS,
    faces(2, 3, 4, 1, 6),
    5000
  );
  const computer = base.players[1];
  const state = {
    ...base,
    turnIndex: 1,
    phase: "roll",
    dice: [],
    bonusRoll: false,
    players: base.players.map((player, index) =>
      index === 1 ? { ...player, card: flatCard(11), marked: [], rerolls: MAX_REROLLS } : player
    ),
  };
  const first = computerAction(state);
  assert.deepEqual(first, { type: "roll" });
  const rolled = applyDiceAction(state, computer.id, first, faces(2, 3), 6000);
  assert.equal(rolled.ok, true, rolled.error);
  assert.equal(rolled.state.phase, "reroll");
  assert.deepEqual(computerAction(rolled.state), { type: "reroll" });

  let next = rolled.state;
  for (let left = 2; left >= 0; left -= 1) {
    const act = computerAction(next);
    assert.deepEqual(act, { type: "reroll" });
    const rerolled = applyDiceAction(next, computer.id, act, faces(2, 3), 6100);
    assert.equal(rerolled.ok, true, rerolled.error);
    next = rerolled.state;
    assert.equal(next.players[1].rerolls, left);
  }
  const passedAction = computerAction(next);
  assert.deepEqual(passedAction, { type: "pass" });
  const passed = applyDiceAction(next, computer.id, passedAction, faces(1), 6200);
  assert.equal(passed.ok, true, passed.error);
  assert.equal(passed.state.turnIndex, 0);
});

test("the computer marks the space that wins the round", () => {
  const base = createComputerGame(
    { name: "Ana", opponents: [{ name: "Theo Marsh", characterId: "theo-marsh" }] },
    DEFAULT_SETTINGS,
    faces(2, 3),
    5000
  );
  const card = [
    1, 6, 16, 61, 5,
    2, 3, 4, 11, 22,
    33, 44, 0, 55, 66,
    12, 21, 13, 31, 14,
    41, 15, 51, 23, 32,
  ];
  const state = {
    ...base,
    turnIndex: 1,
    phase: "mark",
    dice: [1, 6],
    players: base.players.map((player, index) =>
      index === 1
        ? { ...player, card, marked: [0, 1, 2, 4], rerolls: MAX_REROLLS }
        : player
    ),
  };
  assert.deepEqual(computerAction(state), { type: "mark", cell: 3 });
  const win = applyDiceAction(state, "computer-1", computerAction(state), faces(5), 7000);
  assert.equal(win.ok, true, win.error);
  assert.equal(win.state.status, "finished");
  assert.equal(win.state.winnerId, "computer-1");
  assert.deepEqual(win.state.winningCells, [0, 1, 2, 3, 4]);
});

test("the computer uses a Wild Card to finish a pattern", () => {
  const advanced = { ...DEFAULT_SETTINGS, gameType: "advanced", powerUps: true };
  const base = createComputerGame(
    { name: "Ana", opponents: [{ name: "Nex", characterId: "nex-studio" }] },
    advanced,
    faces(2, 3, 4, 5, 6),
    5000
  );
  const card = [
    1, 6, 16, 61, 5,
    2, 3, 4, 11, 22,
    33, 44, 0, 55, 66,
    12, 21, 13, 31, 14,
    41, 15, 51, 23, 32,
  ];
  const state = {
    ...base,
    turnIndex: 1,
    phase: "reroll",
    dice: [5, 2],
    players: base.players.map((player, index) =>
      index === 1
        ? { ...player, card, marked: [0, 1, 2, 3], rerolls: 0, powerUps: { wild: 1 } }
        : player
    ),
  };
  assert.deepEqual(computerAction(state), { type: "wild", cell: 4 });
  const wild = applyDiceAction(state, "computer-1", computerAction(state), faces(1), 7000);
  assert.equal(wild.ok, true, wild.error);
  assert.equal(wild.state.status, "finished");
  assert.equal(wild.state.winnerId, "computer-1");
  assert.equal(wild.state.players[1].powerUps.wild, 0);
});

test("Best of 3: corners, rows, columns or diagonals win, and cards stay until 3 bingos", () => {
  const card = [
    1, 6, 16, 61, 5,
    2, 3, 4, 11, 22,
    33, 44, 0, 55, 66,
    12, 21, 13, 31, 14,
    41, 15, 51, 23, 32,
  ];
  assert.deepEqual(winningCellsFor([0, 4, 20, 24], "match"), [0, 4, 20, 24], "four corners");
  assert.deepEqual(winningCellsFor([2, 7, 17, 22], "match"), [2, 7, 12, 17, 22], "a column");
  assert.deepEqual(winningCellsFor([0, 6, 18, 24], "match"), [0, 6, 12, 18, 24], "a diagonal");
  assert.equal(winningCellsFor([0, 1, 2, 3], "match"), null);
  assert.equal(closestTarget([0, 4, 20, 24], "match").name, "Four corners");
  assert.equal(closestTarget([0, 4, 20, 24], "match").complete, true);

  const settings = { ...DEFAULT_SETTINGS, bestOf: true, pattern: "full" };
  assert.equal(playPattern(settings), "match", "Best of 3 ignores the pattern setting");
  assert.equal(playPattern(DEFAULT_SETTINGS), "line");

  let state = readyAndStart(["Ana", "Ben"], settings);
  assert.equal(state.settings.bestOf, true);
  assert.equal(state.players[0].wins, 0);
  const play = (from, marked, dice) => ({
    ...from,
    status: "playing",
    turnIndex: 0,
    phase: "mark",
    dice,
    bonusRoll: false,
    players: from.players.map((player, index) =>
      index === 0 ? { ...player, card: [...card], marked } : { ...player, marked: [] }
    ),
  });

  /* Round 1: four corners. */
  const first = applyMark(play(state, [0, 4, 20], [3, 2]), "p0", 24, faces(1), 4000);
  assert.equal(first.ok, true, first.error);
  assert.equal(first.state.status, "finished");
  assert.deepEqual(first.state.winningCells, [0, 4, 20, 24]);
  assert.equal(first.state.winningPattern, "Bingo");
  assert.equal(first.state.players[0].wins, 1);
  assert.match(first.state.result, /Ana got bingo 1 of 3/i);
  const keptCards = first.state.players.map((player) => player.card.join(","));

  /* Round 2 of the match keeps the cards and the bingo count. */
  const second = startRound(first.state, "p0", faces(2, 3, 4), 5000);
  assert.equal(second.ok, true, second.error);
  assert.equal(second.state.round, 2);
  assert.deepEqual(second.state.players.map((player) => player.card.join(",")), keptCards);
  assert.deepEqual(second.state.players.map((player) => player.wins), [1, 0]);
  assert.deepEqual(second.state.players.map((player) => player.marked), [[], []]);
  assert.equal(second.state.turnIndex, 1, "the first player rotates each round");

  /* Round 2: a row. */
  const row = applyMark(play(second.state, [0, 1, 2, 4], [6, 1]), "p0", 3, faces(1), 6000);
  assert.equal(row.ok, true, row.error);
  assert.equal(row.state.players[0].wins, 2);
  assert.match(row.state.result, /Ana got bingo 2 of 3/i);
  const third = startRound(row.state, "p0", faces(2, 3, 4), 7000);
  assert.equal(third.ok, true, third.error);
  assert.deepEqual(third.state.players.map((player) => player.card.join(",")), keptCards);

  /* Round 3: a diagonal wins the match. */
  const match = applyMark(play(third.state, [0, 6, 18], [3, 2]), "p0", 24, faces(1), 8000);
  assert.equal(match.ok, true, match.error);
  assert.deepEqual(match.state.winningCells, [0, 6, 12, 18, 24]);
  assert.equal(match.state.players[0].wins, 3);
  assert.match(match.state.result, /Ana won the match with 3 bingos/i);

  /* After 3 bingos a new match starts with fresh cards and no bingos. */
  const fresh = startRound(match.state, "p0", faces(4, 5, 6), 9000);
  assert.equal(fresh.ok, true, fresh.error);
  assert.deepEqual(fresh.state.players.map((player) => player.wins), [0, 0]);
  assert.notDeepEqual(fresh.state.players.map((player) => player.card.join(",")), keptCards);

  /* Even a bingo is corners in a Best of 3 computer game. */
  const base = createComputerGame(
    { name: "Ana", opponents: [{ name: "Nex", characterId: "nex-studio" }] },
    settings,
    faces(2, 3),
    5000
  );
  const aiState = {
    ...base,
    turnIndex: 1,
    phase: "mark",
    dice: [3, 2],
    bonusRoll: false,
    players: base.players.map((player, index) =>
      index === 1 ? { ...player, card: [...card], marked: [0, 4, 20] } : player
    ),
  };
  assert.deepEqual(computerAction(aiState), { type: "mark", cell: 24 });
  assert.equal(roomView(first.state, "p0").players[0].wins, 1, "the room view shows bingo counts");
});

test("dice styles unlock two at a time every 5 games won", () => {
  assert.equal(DICE_STYLES.length, 20);
  assert.equal(new Set(DICE_STYLES.map((style) => style.id)).size, 20);
  for (let set = 0; set < 10; set += 1) {
    assert.equal(DICE_STYLES.filter((style) => style.set === set).length, 2, `set ${set} holds 2 styles`);
  }
  for (const style of DICE_STYLES) {
    assert.ok(style.name && style.a.includes("gradient") && style.b.includes("gradient") && style.pip.startsWith("#"));
  }
  assert.equal(unlockedDiceCount(0), 2, "new players start with 2 styles");
  assert.equal(unlockedDiceCount(4), 2);
  assert.equal(unlockedDiceCount(5), 4, "5 wins opens the next set of 2");
  assert.equal(unlockedDiceCount(9), 4);
  assert.equal(unlockedDiceCount(10), 6);
  assert.equal(unlockedDiceCount(45), 20);
  assert.equal(unlockedDiceCount(200), 20, "the collection stops at 20");
  assert.equal(unlockedDiceCount(-4), 2);

  const first = nextDiceUnlock(0);
  assert.equal(first.at, WINS_PER_DICE_SET);
  assert.equal(first.remaining, 5);
  assert.deepEqual(first.styles.map((style) => style.id), ["emerald", "sunset"]);
  assert.equal(nextDiceUnlock(7).remaining, 3);
  assert.equal(nextDiceUnlock(7).at, 10);
  assert.equal(nextDiceUnlock(45), null, "all dice are unlocked");
  assert.equal(diceUnlockWins(DICE_STYLES[2]), 5);
  assert.equal(diceStyle("ocean").name, "Ocean");
  assert.equal(diceStyle("not-a-style").id, DICE_STYLES[0].id);
});

test("a full table of eight players can be seated and started", () => {
  const names = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const state = readyAndStart(names, { ...DEFAULT_SETTINGS, maxPlayers: 8 });
  assert.equal(state.players.length, 8);
  assert.equal(new Set(state.players.map((player) => player.card.join(","))).size, 8);
  const full = lobby(names, { ...DEFAULT_SETTINGS, maxPlayers: 8 });
  const extra = addPlayer(full, { id: "p8", name: "I" });
  assert.equal(extra.ok, false);
  assert.deepEqual(rollDice(faces(6, 1)), [6, 1]);
});

test("a dice choice must be unlocked by the wins on the account", () => {
  assert.equal(diceUnlocked("classic", 0), true);
  assert.equal(diceUnlocked("midnight", 0), true);
  assert.equal(diceUnlocked("emerald", 4), false);
  assert.equal(diceUnlocked("emerald", 5), true);
  assert.equal(diceUnlocked("firestorm", 44), false);
  assert.equal(diceUnlocked("firestorm", 45), true);
  assert.equal(diceUnlocked("not-a-style", 200), false);

  assert.equal(cleanDiceChoice("ocean", 10), "ocean");
  assert.equal(cleanDiceChoice("ocean", 9), "classic", "a locked style falls back to Classic");
  assert.equal(cleanDiceChoice("not-a-style", 50), "classic");
  assert.equal(cleanDiceChoice(undefined, 50), "classic");
});

test("card themes unlock two at a time every 5 games won", () => {
  assert.equal(CARD_THEMES.length, 12);
  assert.equal(new Set(CARD_THEMES.map((theme) => theme.id)).size, 12);
  for (let set = 0; set < 6; set += 1) {
    assert.equal(CARD_THEMES.filter((theme) => theme.set === set).length, 2, `set ${set} holds 2 themes`);
  }
  for (const theme of CARD_THEMES) {
    assert.ok(
      theme.name &&
        theme.board.includes("gradient") &&
        theme.glow.includes("rgba") &&
        theme.cell.includes("gradient") &&
        theme.cellText.startsWith("#")
    );
  }
  assert.deepEqual(CARD_THEMES.filter((theme) => theme.set === 0).map((theme) => theme.id), ["classic", "neon"], "Neon is free");
  assert.deepEqual(CARD_THEMES.filter((theme) => theme.set === 1).map((theme) => theme.id), ["beach", "space"], "Beach and Space unlock at 5 wins");
  assert.equal(unlockedThemeCount(0), 2, "new players start with 2 themes");
  assert.equal(unlockedThemeCount(4), 2);
  assert.equal(unlockedThemeCount(5), 4, "5 wins opens the next set of 2");
  assert.equal(unlockedThemeCount(10), 6);
  assert.equal(unlockedThemeCount(24), 10);
  assert.equal(unlockedThemeCount(25), 12);
  assert.equal(unlockedThemeCount(200), 12, "the collection stops at 12");
  assert.equal(unlockedThemeCount(-4), 2);
  assert.equal(themeUnlockWins(cardTheme("beach")), 5);
  assert.equal(themeUnlocked("neon", 0), true);
  assert.equal(themeUnlocked("beach", 4), false);
  assert.equal(themeUnlocked("beach", 5), true);
  assert.equal(themeUnlocked("gold", 24), false);
  assert.equal(themeUnlocked("gold", 25), true);
  assert.equal(themeUnlocked("not-a-theme", 200), false);
  assert.equal(cardTheme("space").name, "Space");
  assert.equal(cardTheme("not-a-theme").id, CARD_THEMES[0].id);
  assert.equal(cleanThemeChoice("space", 5), "space");
  assert.equal(cleanThemeChoice("space", 4), "classic", "a locked theme falls back to Classic");
  assert.equal(cleanThemeChoice(undefined, 50), "classic");
});

test("wins add stats, unlock achievements and set the player title", () => {
  const start = cleanDiceProgress(null);
  assert.deepEqual(start, {
    wins: 0,
    dice: "classic",
    theme: "classic",
    onlineWins: 0,
    matchWins: 0,
    tournamentWins: 0,
    dailyPlayed: "",
    dailyWon: "",
    dailyRun: 0,
    achievements: [],
  });
  assert.equal(DICE_ACHIEVEMENTS.length, 11);
  assert.equal(new Set(DICE_ACHIEVEMENTS.map((item) => item.id)).size, 11);
  for (const item of DICE_ACHIEVEMENTS) {
    assert.ok(item.name && item.note && item.goal >= 1 && typeof item.value === "function");
  }

  let progress = start;
  progress = addWinToProgress(progress, "local");
  assert.equal(progress.wins, 1);
  assert.equal(progress.onlineWins, 0);
  assert.equal(progress.matchWins, 0);
  assert.ok(progress.achievements.includes("first-win"));
  assert.equal(diceTitle(progress), "");

  progress = addWinToProgress(progress, "online");
  assert.equal(progress.wins, 2);
  assert.equal(progress.onlineWins, 1);
  assert.ok(progress.achievements.includes("room-winner"));
  assert.equal(progress.achievements.includes("room-regular"), false);

  progress = addWinToProgress(progress, "online-match");
  assert.equal(progress.matchWins, 1);
  assert.equal(progress.onlineWins, 2);
  assert.ok(progress.achievements.includes("match-winner"));
  assert.equal(progress.achievements.includes("match-expert"), false);

  progress = addWinToProgress(progress, "local-match");
  progress = addWinToProgress(progress, "local-match");
  assert.equal(progress.matchWins, 3);
  assert.equal(progress.onlineWins, 2, "a local match is not an online win");
  assert.ok(progress.achievements.includes("match-expert"));

  progress = addWinToProgress(progress, "online-tournament");
  assert.equal(progress.tournamentWins, 1);
  assert.equal(progress.onlineWins, 3);
  assert.ok(progress.achievements.includes("champion"));
  assert.equal(diceTitle(progress), "Champion");

  let run = cleanDiceProgress({ wins: 0 });
  for (let i = 0; i < 45; i += 1) run = addWinToProgress(run, i < 3 ? "online-tournament" : "online");
  assert.equal(run.tournamentWins, 3);
  assert.equal(run.onlineWins, 45);
  assert.equal(unlockedDiceCount(run.wins), 20);
  assert.deepEqual(
    run.achievements,
    DICE_ACHIEVEMENTS.map((item) => item.id).filter((id) => id !== "match-winner" && id !== "match-expert"),
    "achievements follow from the win totals"
  );
  assert.equal(diceTitle(run), "Dice legend");
  assert.equal(diceTitle({ wins: 45, onlineWins: 0, tournamentWins: 0 }), "Dice master");
  assert.equal(diceTitle({ wins: 0, onlineWins: 5, tournamentWins: 0 }), "Room regular");

  const styled = addWinToProgress(cleanDiceProgress({ wins: 5, theme: "beach" }), "local");
  assert.equal(styled.theme, "beach", "the chosen theme stays through a win");

  const dirty = cleanDiceProgress({ wins: -5, dice: "emerald", theme: "space", onlineWins: "x", achievements: ["nope", "champion"] });
  assert.equal(dirty.wins, 0);
  assert.equal(dirty.dice, "classic", "a locked dice choice falls back to Classic");
  assert.equal(dirty.theme, "classic", "a locked card theme falls back to Classic");
  assert.equal(dirty.onlineWins, 0);
  assert.deepEqual(dirty.achievements, [], "achievements cannot be faked");
  assert.equal(earnedAchievements(cleanDiceProgress({ wins: 5 })).includes("warming-up"), true);
  assert.equal(isDiceWinKind("online-tournament"), true);
  assert.equal(isDiceWinKind("nope"), false);
  assert.equal(isDiceWinKind("toString"), false);
});

test("Tournament: round wins earn points, most points takes the trophy, and a new one resets", () => {
  const both = cleanSettings({ ...DEFAULT_SETTINGS, bestOf: true, tournament: true, tournamentRounds: 5 });
  assert.equal(both.tournament, true);
  assert.equal(both.bestOf, false, "Tournament replaces Best of 3");
  assert.equal(both.tournamentRounds, 5);
  assert.equal(cleanSettings({ ...DEFAULT_SETTINGS, tournament: true, tournamentRounds: 9 }).tournamentRounds, 3);
  assert.equal(cleanSettings({ ...DEFAULT_SETTINGS, tournament: true, tournamentRounds: 7 }).tournamentRounds, 7);
  assert.equal(cleanSettings({ ...DEFAULT_SETTINGS, bestOf: true }).tournament, false);
  assert.equal(playPattern(both), "line", "a tournament plays the chosen pattern");

  const card = [
    1, 6, 16, 61, 5,
    2, 3, 4, 11, 22,
    33, 44, 0, 55, 66,
    12, 21, 13, 31, 14,
    41, 15, 51, 23, 32,
  ];
  const config = { ...DEFAULT_SETTINGS, tournament: true, tournamentRounds: 3, maxPlayers: 2 };
  const state = readyAndStart(["Ana", "Ben"], config);
  assert.equal(state.tournamentRound, 1);
  assert.equal(state.round, 1);
  const play = (from, winnerIndex, marked, dice) => ({
    ...from,
    status: "playing",
    turnIndex: winnerIndex,
    phase: "mark",
    dice,
    bonusRoll: false,
    players: from.players.map((player, index) =>
      index === winnerIndex ? { ...player, card: [...card], marked } : { ...player, marked: [] }
    ),
  });

  /* Round 1: Ana completes row 1. */
  const first = applyMark(play(state, 0, [0, 1, 2, 3], [5, 2]), "p0", 4, faces(5, 2), 4000);
  assert.equal(first.ok, true, first.error);
  assert.equal(first.state.status, "finished");
  assert.deepEqual(first.state.players.map((p) => p.points), [1, 0]);
  assert.deepEqual(first.state.players.map((p) => p.wins), [0, 0], "tournament rounds do not use bingo counts");
  assert.equal(first.state.winningPattern, "Line");
  assert.match(first.state.result, /Ana won round 1 of 3/i);
  assert.equal(tournamentOver(first.state), false);
  assert.deepEqual(tournamentChampions(first.state), []);
  const midView = roomView(first.state, "p0");
  assert.equal(midView.tournamentRound, 1);
  assert.deepEqual(midView.players.map((p) => p.points), [1, 0]);

  /* Round 2 keeps the points and deals new cards. Ben wins. */
  const second = startRound(first.state, "p0", faces(2, 3, 4, 5), 5000);
  assert.equal(second.ok, true, second.error);
  assert.equal(second.state.tournamentRound, 2);
  assert.deepEqual(second.state.players.map((p) => p.points), [1, 0]);
  const win2 = applyMark(play(second.state, 1, [0, 1, 2, 3], [5, 2]), "p1", 4, faces(5, 2), 6000);
  assert.equal(win2.ok, true, win2.error);
  assert.deepEqual(win2.state.players.map((p) => p.points), [1, 1]);
  assert.match(win2.state.result, /Ben won round 2 of 3/i);

  /* Round 3: Ana takes the lead and the tournament. */
  const third = startRound(win2.state, "p0", faces(2, 3, 4, 5), 7000);
  assert.equal(third.ok, true, third.error);
  assert.equal(third.state.tournamentRound, 3);
  const win3 = applyMark(play(third.state, 0, [0, 1, 2, 3], [5, 2]), "p0", 4, faces(5, 2), 8000);
  assert.equal(win3.ok, true, win3.error);
  assert.equal(win3.state.status, "finished");
  assert.equal(tournamentOver(win3.state), true);
  assert.deepEqual(tournamentChampions(win3.state).map((p) => p.id), ["p0"]);
  assert.equal(win3.state.winningPattern, "Tournament");
  assert.match(win3.state.result, /Ana won the tournament with 2 points/i);
  const view = roomView(win3.state, "p1");
  assert.equal(view.tournamentRound, 3);
  assert.equal(view.players.find((p) => p.id === "p0").isWinner, true);

  /* A level score at the end is a shared tournament. */
  const tied = { ...win3.state, players: win3.state.players.map((p) => ({ ...p, points: 2 })) };
  assert.deepEqual(tournamentChampions(tied).map((p) => p.id), ["p0", "p1"]);

  /* A new tournament starts at 0 points and round 1. */
  const next = startRound(win3.state, "p0", faces(2, 3, 4, 5), 9000);
  assert.equal(next.ok, true, next.error);
  assert.equal(next.state.tournamentRound, 1);
  assert.deepEqual(next.state.players.map((p) => p.points), [0, 0]);
  assert.equal(tournamentOver(next.state), false);
});

test("daily keys follow Eastern days and reject bad dates", () => {
  assert.equal(dailyKey(Date.UTC(2026, 11, 23, 4, 59, 0)), "2026-12-22");
  assert.equal(dailyKey(Date.UTC(2026, 11, 23, 5, 0, 0)), "2026-12-23");
  /* In July (EDT, UTC-4) the new day starts at 04:00 UTC. */
  assert.equal(dailyKey(Date.UTC(2027, 6, 1, 3, 59, 0)), "2027-06-30");
  assert.equal(dailyKey(Date.UTC(2027, 6, 1, 4, 0, 0)), "2027-07-01");
  assert.equal(dailyPrevKey("2027-01-01"), "2026-12-31");
  assert.equal(dailyPrevKey("2026-03-01"), "2026-02-28");
  assert.equal(isDailyKey("2026-12-22"), true);
  assert.equal(isDailyKey("2026-02-30"), false);
  assert.equal(isDailyKey("22-12-2026"), false);
  assert.equal(isDailyKey(""), false);
  assert.equal(isDailyKey(null), false);
});

test("the daily game gives every player the same cards and the same rolls", () => {
  const date = "2026-12-22";
  const a = createDailyGame(date, 1000);
  const b = createDailyGame(date, 5000);
  assert.equal(a.status, "playing");
  assert.equal(a.players.length, 2);
  assert.equal(a.players[0].name, "You");
  assert.equal(a.players[1].name, "Nadia Vale");
  assert.equal(a.players[1].computer, true);
  assert.equal(a.settings.maxPlayers, 2);
  assert.equal(a.settings.pattern, "line");
  assert.equal(a.settings.powerUps, false);
  assert.equal(a.settings.tournament, false);
  assert.equal(a.settings.bestOf, false);
  assert.deepEqual(a.players.map((p) => p.card), b.players.map((p) => p.card));
  assert.equal(a.players[0].card.length, 25);

  /* The same daily dice source gives the same first roll for both runs. */
  const rollA = applyDiceAction(a, a.hostId, { type: "roll" }, dailyRollRng(date), 6000);
  const rollB = applyDiceAction(b, b.hostId, { type: "roll" }, dailyRollRng(date), 9000);
  assert.equal(rollA.ok, true, rollA.error);
  assert.equal(rollB.ok, true, rollB.error);
  assert.deepEqual(rollA.state.dice, rollB.state.dice);

  /* Another day gives other cards, another seed and (almost always) other dice. */
  const other = createDailyGame("2026-12-23", 1000);
  assert.notDeepEqual(other.players.map((p) => p.card), a.players.map((p) => p.card));
  assert.notEqual(dailySeed(date), dailySeed("2026-12-23"));
  const otherRng = dailyRollRng("2026-12-23");
  assert.notDeepEqual([otherRng(), otherRng()], [dailyRollRng(date)(), dailyRollRng(date)()]);
});

test("daily dice depend only on the date and roll number, not on re-rolls or passes", () => {
  const date = "2026-12-22";

  /* Plays a daily game. A re-roll player re-rolls every chance; a passing player passes. */
  function playDaily(mode) {
    const rng = dailyRollRng(date);
    let state = createDailyGame(date, 1000);
    let now = 2000;
    const rolls = [];
    for (let step = 0; step < 3000 && state.status === "playing"; step += 1) {
      const active = state.players[state.turnIndex];
      let action = null;
      if (active.computer) {
        action = computerAction(state);
      } else if (state.phase === "roll") {
        action = { type: "roll" };
      } else if (state.phase === "reroll") {
        const left = active.rerolls ?? 0;
        action = mode === "reroll" && left > 0 ? { type: "reroll" } : { type: "pass" };
      } else {
        const numbers = availableNumbers(state.dice);
        const cell = active.card.findIndex(
          (value, index) =>
            index !== FREE_CELL && value !== 0 && !active.marked.includes(index) && numbers.includes(value)
        );
        action = cell >= 0 ? { type: "mark", cell } : { type: "pass" };
      }
      assert.ok(action, "the game gives an action");
      const result = applyDiceAction(state, active.id, action, rng, now);
      now += 10;
      assert.equal(result.ok, true, result.error);
      if (action.type === "roll" || action.type === "reroll") rolls.push([...result.state.dice]);
      state = result.state;
    }
    assert.equal(state.status, "finished");
    return rolls;
  }

  const reroll = playDaily("reroll");
  const pass = playDaily("pass");

  /* The two games played differently: one spent extra rolls on re-rolls. */
  assert.ok(reroll.length > pass.length, `reroll rolls ${reroll.length}, pass rolls ${pass.length}`);
  assert.ok(pass.length >= 4, `pass made ${pass.length} rolls`);

  /* Roll 1, roll 2, roll 3 and so on are the same in both games. */
  const common = Math.min(reroll.length, pass.length);
  for (let n = 0; n < common; n += 1) {
    assert.deepEqual(reroll[n], pass[n], `roll ${n + 1} must match`);
  }

  /* A fresh daily dice source repeats the same rolls for the same date. */
  const fresh = dailyRollRng(date);
  const firstFew = Array.from({ length: 8 }, () => fresh());
  const second = dailyRollRng(date);
  assert.deepEqual(Array.from({ length: 8 }, () => second()), firstFew);
});

test("daily challenge: one try a day, a 3-day win run pays +1 bonus win, a loss resets the run", () => {
  const day = (d) => `2026-12-${String(d).padStart(2, "0")}`;
  let p = cleanDiceProgress(null);
  assert.equal(canPlayDaily(p, day(1)), true);
  const start = (date) => cleanDiceProgress({ ...p, dailyPlayed: date });
  assert.equal(canPlayDaily(start(day(1)), day(1)), false);

  /* A result needs a started try. */
  const unstarted = dailyResult(p, day(1), true);
  assert.equal(unstarted.progress.wins, 0);
  assert.equal(unstarted.bonus, 0);

  /* Plays one day from the current progress and moves the progress forward. */
  const play = (date, won) => {
    p = cleanDiceProgress({ ...p, dailyPlayed: date });
    const result = dailyResult(p, date, won);
    p = result.progress;
    return result;
  };

  /* Day 1 win: first win, run 1, no bonus. */
  let out = play(day(1), true);
  assert.equal(out.run, 1);
  assert.equal(out.bonus, 0);
  assert.equal(out.progress.wins, 1);
  assert.equal(out.progress.dailyWon, day(1));
  assert.equal(out.progress.dailyRun, 1);
  assert.equal(out.progress.dailyPlayed, day(1));
  assert.deepEqual(out.progress.achievements.includes("first-win"), true);
  /* The same day cannot be saved twice. */
  const again = dailyResult(out.progress, day(1), true);
  assert.equal(again.progress.wins, 1);
  assert.equal(again.run, 1);
  assert.equal(again.bonus, 0);

  /* Day 2 win: run 2, still no bonus. */
  out = play(day(2), true);
  assert.equal(out.run, 2);
  assert.equal(out.bonus, 0);
  assert.equal(out.progress.wins, 2);

  /* Day 3 win: run 3 pays one bonus win on top of the normal win. */
  out = play(day(3), true);
  assert.equal(out.run, 3);
  assert.equal(out.bonus, 1);
  assert.equal(out.progress.wins, 4);
  assert.equal(out.progress.dailyRun, 3);
  assert.equal(out.progress.dailyWon, day(3));

  /* Day 4 loss: the run goes back to 0 and wins stay the same. */
  out = play(day(4), false);
  assert.equal(out.run, 0);
  assert.equal(out.bonus, 0);
  assert.equal(out.progress.wins, 4);
  assert.equal(out.progress.dailyRun, 0);
  assert.equal(out.progress.dailyWon, day(3));

  /* Day 5 win after a loss starts a new run at 1. */
  out = play(day(5), true);
  assert.equal(out.run, 1);
  assert.equal(out.bonus, 0);
  assert.equal(out.progress.wins, 5);

  /* Days 6 and 7 continue the new run, and day 7 pays a bonus again. */
  out = play(day(6), true);
  assert.equal(out.run, 2);
  assert.equal(out.progress.wins, 6);
  out = play(day(7), true);
  assert.equal(out.run, 3);
  assert.equal(out.bonus, 1);
  assert.equal(out.progress.wins, 8);
  assert.equal(DAILY_RUN_FOR_BONUS, 3);

  /* A skipped day breaks the run: a run counts today and yesterday only. */
  assert.equal(dailyRunNow({ dailyWon: day(7), dailyRun: 3 }, day(8)), 3);
  assert.equal(dailyRunNow({ dailyWon: day(7), dailyRun: 3 }, day(9)), 0);
  assert.equal(dailyRunNow({ dailyWon: day(7), dailyRun: 3 }, day(7)), 3);
  out = play(day(9), true);
  assert.equal(out.run, 1);
  assert.equal(out.bonus, 0);

  /* Bad daily fields clean back to safe values. */
  const cleaned = cleanDiceProgress({ dailyPlayed: "bad", dailyWon: day(2), dailyRun: 2 });
  assert.equal(cleaned.dailyPlayed, "");
  assert.equal(cleaned.dailyWon, day(2));
  assert.equal(cleaned.dailyRun, 2);
});
