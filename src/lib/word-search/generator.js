"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mulberry32 = mulberry32;
exports.normalizeWord = normalizeWord;
exports.parseWordInput = parseWordInput;
exports.prepareWords = prepareWords;
exports.mysteryWordsOf = mysteryWordsOf;
exports.listWordsFor = listWordsFor;
exports.generatePuzzle = generatePuzzle;
exports.placementGeometry = placementGeometry;
exports.capsulePoints = capsulePoints;
exports.tintColor = tintColor;
exports.hexToRgb = hexToRgb;
const shapes_1 = require("./shapes");
function mulberry32(seed) {
    let state = seed >>> 0;
    return function random() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function normalizeWord(raw) {
    return raw
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");
}
function parseWordInput(value) {
    return value
        .split(/[\n,;]+/)
        .map(normalizeWord)
        .filter((word) => word.length > 1);
}
function prepareWords(words) {
    const seen = new Set();
    const result = [];
    for (const raw of words) {
        const word = normalizeWord(raw);
        if (word.length < 2 || seen.has(word))
            continue;
        seen.add(word);
        result.push(word);
    }
    return result;
}
/** Words that are printed for the solver but deliberately never hidden. */
function mysteryWordsOf(spec) {
    return prepareWords(spec.mysteryWords ?? []);
}
/** The list printed under the puzzle: placed answers plus the mystery words. */
function listWordsFor(puzzle) {
    const placed = new Set(puzzle.placements.map((placement) => placement.word));
    const answers = prepareWords(puzzle.spec.words).filter((word) => placed.has(word));
    return [...answers, ...puzzle.mystery];
}
const ALL_DIRECTIONS = [
    { dRow: 0, dCol: 1 },
    { dRow: 0, dCol: -1 },
    { dRow: 1, dCol: 0 },
    { dRow: -1, dCol: 0 },
    { dRow: 1, dCol: 1 },
    { dRow: -1, dCol: -1 },
    { dRow: -1, dCol: 1 },
    { dRow: 1, dCol: -1 },
];
function directionsFor(spec) {
    // East and South are the "forward" axis; NE joins them when diagonals are on.
    const forward = [{ dRow: 0, dCol: 1 }, { dRow: 1, dCol: 0 }];
    if (spec.allowDiagonals) {
        forward.push({ dRow: 1, dCol: 1 }, { dRow: -1, dCol: 1 });
    }
    if (!spec.allowReverse)
        return forward;
    return [...forward, ...forward.map(({ dRow, dCol }) => ({ dRow: -dRow, dCol: -dCol }))];
}
function fits(word, row, col, dir, mask) {
    for (let index = 0; index < word.length; index += 1) {
        const cell = mask[row + dir.dRow * index]?.[col + dir.dCol * index];
        if (!cell)
            return false;
    }
    return true;
}
function canPlace(grid, word, row, col, dir, allowShared) {
    for (let index = 0; index < word.length; index += 1) {
        const cell = grid[row + dir.dRow * index]?.[col + dir.dCol * index];
        if (cell === undefined)
            return false;
        if (cell !== "" && (!allowShared || cell !== word[index]))
            return false;
    }
    return true;
}
function commit(grid, word, row, col, dir, colorIndex) {
    for (let index = 0; index < word.length; index += 1) {
        grid[row + dir.dRow * index][col + dir.dCol * index] = word[index];
    }
    return { word, row, col, dRow: dir.dRow, dCol: dir.dCol, colorIndex };
}
function attemptLayout(rows, cols, answers, spec, seed) {
    const random = mulberry32(seed);
    const mask = (0, shapes_1.shapeMask)(spec.shape, rows, cols);
    const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ""));
    const placements = [];
    const unplaced = [];
    const directions = directionsFor(spec);
    const words = [...answers].sort((a, b) => b.length - a.length);
    words.forEach((word, index) => {
        if (word.length > Math.max(rows, cols)) {
            unplaced.push(word);
            return;
        }
        const tryPlace = (allowShared) => {
            // Random attempts first so layouts differ, then a full scan as a guarantee.
            const attempts = Math.max(400, rows * cols * directions.length);
            for (let attempt = 0; attempt < attempts; attempt += 1) {
                const row = Math.floor(random() * rows);
                const col = Math.floor(random() * cols);
                const dir = directions[Math.floor(random() * directions.length)];
                if (!fits(word, row, col, dir, mask))
                    continue;
                if (canPlace(grid, word, row, col, dir, allowShared)) {
                    return commit(grid, word, row, col, dir, index);
                }
            }
            for (const dir of directions) {
                for (let row = 0; row < rows; row += 1) {
                    for (let col = 0; col < cols; col += 1) {
                        if (!fits(word, row, col, dir, mask))
                            continue;
                        if (canPlace(grid, word, row, col, dir, allowShared)) {
                            return commit(grid, word, row, col, dir, index);
                        }
                    }
                }
            }
            return null;
        };
        const placement = tryPlace(spec.allowSharedLetters) ?? (spec.allowSharedLetters ? null : tryPlace(true));
        if (placement)
            placements.push(placement);
        else
            unplaced.push(word);
    });
    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            if (mask[row][col] && grid[row][col] === "") {
                grid[row][col] = String.fromCharCode(65 + Math.floor(random() * 26));
            }
        }
    }
    return { grid, mask, placements, unplaced };
}
function occurrences(grid, word) {
    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;
    const found = [];
    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            for (const dir of ALL_DIRECTIONS) {
                const endRow = row + dir.dRow * (word.length - 1);
                const endCol = col + dir.dCol * (word.length - 1);
                if (endRow < 0 || endRow >= rows || endCol < 0 || endCol >= cols)
                    continue;
                let matches = true;
                for (let index = 0; index < word.length; index += 1) {
                    if (grid[row + dir.dRow * index][col + dir.dCol * index] !== word[index]) {
                        matches = false;
                        break;
                    }
                }
                if (!matches)
                    continue;
                const cells = [];
                for (let index = 0; index < word.length; index += 1) {
                    cells.push({ row: row + dir.dRow * index, col: col + dir.dCol * index });
                }
                found.push({ cells });
            }
        }
    }
    return found;
}
function cellKey(cell) {
    return `${cell.row},${cell.col}`;
}
/**
 * Filler letters can accidentally spell an answer word somewhere else, or a
 * mystery word. This swaps filler letters until the grid has exactly one copy
 * of each answer and none of the mystery words.
 */
function repairAccidentals(grid, placements, mystery, random) {
    const words = [...new Set([...placements.map((placement) => placement.word), ...mystery])];
    if (words.length === 0)
        return 0;
    const intended = new Map();
    const covered = new Set();
    for (const placement of placements) {
        const keys = [];
        for (let index = 0; index < placement.word.length; index += 1) {
            const cell = {
                row: placement.row + placement.dRow * index,
                col: placement.col + placement.dCol * index,
            };
            keys.push(cellKey(cell));
            covered.add(cellKey(cell));
        }
        if (!intended.has(placement.word))
            intended.set(placement.word, new Set());
        intended.get(placement.word).add(keys.sort().join("|"));
    }
    const violations = () => {
        const list = [];
        for (const word of words) {
            const seen = new Set();
            for (const occurrence of occurrences(grid, word)) {
                const key = occurrence.cells.map(cellKey).sort().join("|");
                if (seen.has(key))
                    continue;
                seen.add(key);
                if (intended.get(word)?.has(key))
                    continue;
                list.push({ word, cells: occurrence.cells });
            }
        }
        return list;
    };
    const maxPasses = grid.length * (grid[0]?.length ?? 0) > 900 ? 18 : 60;
    for (let pass = 0; pass < maxPasses; pass += 1) {
        const issues = violations();
        if (issues.length === 0)
            return 0;
        const issue = issues[0];
        const free = issue.cells.filter((cell) => !covered.has(cellKey(cell)));
        if (free.length === 0)
            return issues.length;
        const cell = free[Math.floor(random() * free.length)];
        const index = issue.cells.findIndex((item) => item.row === cell.row && item.col === cell.col);
        const wrong = issue.word[index] ?? "";
        let letter = String.fromCharCode(65 + Math.floor(random() * 26));
        if (letter === wrong)
            letter = String.fromCharCode(65 + ((letter.charCodeAt(0) - 65 + 7) % 26));
        grid[cell.row][cell.col] = letter;
    }
    return violations().length;
}
/** Deterministic: the same spec and seed always produce the same puzzle. */
function generatePuzzle(spec) {
    const rows = Math.max(2, Math.round(spec.rows));
    const cols = Math.max(2, Math.round(spec.cols));
    const mystery = mysteryWordsOf(spec);
    const answers = prepareWords(spec.words).filter((word) => !mystery.includes(word));
    const normalized = {
        ...spec,
        rows,
        cols,
        mysteryWords: mystery,
        shape: spec.shape ?? { kind: "rectangle" },
    };
    let best = attemptLayout(rows, cols, answers, normalized, spec.seed);
    for (let attempt = 1; attempt < 18 && best.unplaced.length > 0; attempt += 1) {
        const candidate = attemptLayout(rows, cols, answers, normalized, spec.seed + attempt * 7919);
        if (candidate.unplaced.length < best.unplaced.length)
            best = candidate;
    }
    const random = mulberry32((spec.seed ^ 0x9e3779b9) >>> 0);
    const accidental = repairAccidentals(best.grid, best.placements, mystery, random);
    return {
        spec: normalized,
        grid: best.grid,
        mask: best.mask,
        placements: best.placements,
        unplaced: best.unplaced,
        mystery,
        accidental,
    };
}
function placementGeometry(placement, cellW, cellH) {
    const startX = (placement.col + 0.5) * cellW;
    const startY = (placement.row + 0.5) * cellH;
    const endX = (placement.col + placement.dCol * (placement.word.length - 1) + 0.5) * cellW;
    const endY = (placement.row + placement.dRow * (placement.word.length - 1) + 0.5) * cellH;
    return {
        startX,
        startY,
        endX,
        endY,
        angle: Math.atan2(endY - startY, endX - startX),
        length: Math.hypot(endX - startX, endY - startY),
    };
}
/** Outline of a capsule around a segment — used for the circled solution style. */
function capsulePoints(x1, y1, x2, y2, radius, segments = 14) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const nx = Math.cos(angle + Math.PI / 2) * radius;
    const ny = Math.sin(angle + Math.PI / 2) * radius;
    const points = [
        { x: x1 + nx, y: y1 + ny },
        { x: x2 + nx, y: y2 + ny },
    ];
    // Cap around the far end, sweeping through the direction of travel.
    for (let step = 1; step <= segments; step += 1) {
        const theta = angle + Math.PI / 2 - (Math.PI * step) / segments;
        points.push({ x: x2 + Math.cos(theta) * radius, y: y2 + Math.sin(theta) * radius });
    }
    points.push({ x: x1 - nx, y: y1 - ny });
    // Cap around the start, sweeping through the opposite direction.
    for (let step = 1; step <= segments; step += 1) {
        const theta = angle - Math.PI / 2 - (Math.PI * step) / segments;
        points.push({ x: x1 + Math.cos(theta) * radius, y: y1 + Math.sin(theta) * radius });
    }
    return points;
}
/** Smooth highlight tint for a palette colour, used behind solution words. */
function tintColor(hex, amount = 0.62) {
    const value = hex.replace("#", "");
    const full = value.length === 3 ? value.split("").map((char) => char + char).join("") : value;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    const mix = (channel) => Math.round(channel + (255 - channel) * amount);
    return `#${[mix(r), mix(g), mix(b)]
        .map((channel) => channel.toString(16).padStart(2, "0"))
        .join("")}`;
}
function hexToRgb(hex) {
    const value = hex.replace("#", "");
    const full = value.length === 3 ? value.split("").map((char) => char + char).join("") : value;
    return [
        parseInt(full.slice(0, 2), 16) || 0,
        parseInt(full.slice(2, 4), 16) || 0,
        parseInt(full.slice(4, 6), 16) || 0,
    ];
}
