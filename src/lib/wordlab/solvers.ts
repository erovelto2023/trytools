/**
 * Backtracking solution counters for the numeric grid puzzles.
 *
 * Every counter stops once it has found two solutions, so a return value of 1
 * proves the puzzle has exactly one solution and 0 means the clues are broken.
 * A return value of -1 means the search budget ran out before the count was
 * settled; callers should treat that as "not proven unique".
 */

export type LabCageSpec = {
  cells: [number, number][];
  op: "+" | "-" | "x" | "/" | "sum" | "";
  target: number;
};

export type LabKakuroRun = { cells: [number, number][]; sum: number };

export type LabInequalitySpec = { a: [number, number]; b: [number, number]; less: boolean };

export type LabAreaClue = { r: number; c: number; area: number };

const LIMIT = 2;
const DEFAULT_BUDGET = 400_000;

class Budget {
  private nodes = 0;

  constructor(private readonly max: number = DEFAULT_BUDGET) {}

  spend(): boolean {
    this.nodes += 1;
    return this.nodes <= this.max;
  }

  get exhausted(): boolean {
    return this.nodes > this.max;
  }
}

const popcount = (mask: number): number => {
  let value = mask;
  let total = 0;
  while (value) {
    value &= value - 1;
    total += 1;
  }
  return total;
};

const digitOfBit = (bit: number): number => 31 - Math.clz32(bit) + 1;

/** Counts solutions (up to two) for a standard 9 x 9 sudoku. */
export function countSudokuSolutions(grid: (number | null)[][]): number {
  const size = 9;
  const full = (1 << size) - 1;
  const board = new Int8Array(81);
  const rows = new Int32Array(size);
  const cols = new Int32Array(size);
  const boxes = new Int32Array(size);

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const value = grid[row]?.[col] ?? 0;
      if (!value) continue;
      if (value < 1 || value > size) return 0;
      const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);
      const bit = 1 << (value - 1);
      if (rows[row] & bit || cols[col] & bit || boxes[box] & bit) return 0;
      board[row * 9 + col] = value;
      rows[row] |= bit;
      cols[col] |= bit;
      boxes[box] |= bit;
    }
  }

  const budget = new Budget(250_000);
  let count = 0;

  const search = (): void => {
    if (count >= LIMIT || !budget.spend()) return;
    let best = -1;
    let bestMask = 0;
    let bestCount = size + 1;
    for (let index = 0; index < board.length; index += 1) {
      if (board[index]) continue;
      const row = Math.floor(index / 9);
      const col = index % 9;
      const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);
      const mask = full & ~(rows[row] | cols[col] | boxes[box]);
      const options = popcount(mask);
      if (options === 0) return;
      if (options < bestCount) {
        best = index;
        bestMask = mask;
        bestCount = options;
        if (options === 1) break;
      }
    }
    if (best === -1) {
      count += 1;
      return;
    }
    const row = Math.floor(best / 9);
    const col = best % 9;
    const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);
    let mask = bestMask;
    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      board[best] = digitOfBit(bit);
      rows[row] |= bit;
      cols[col] |= bit;
      boxes[box] |= bit;
      search();
      board[best] = 0;
      rows[row] ^= bit;
      cols[col] ^= bit;
      boxes[box] ^= bit;
      if (count >= LIMIT) return;
    }
  };

  search();
  return budget.exhausted ? -1 : count;
}

/**
 * Counts solutions for a grid where cells belong to arithmetic cages.
 * Killer sudoku uses `boxes` and `distinct`; KenKen and calcudoku use neither.
 */
export function countCageSolutions(
  size: number,
  cages: LabCageSpec[],
  options: { boxes?: boolean; distinct?: boolean } = {}
): number {
  const boxes = options.boxes === true;
  const distinct = options.distinct === true;
  const cells = size * size;
  const full = (1 << size) - 1;
  const cageAt = new Int16Array(cells).fill(-1);
  const slotAt = new Int16Array(cells).fill(-1);
  const board = new Int8Array(cells);
  const rows = new Int32Array(size);
  const cols = new Int32Array(size);
  const boxMasks = new Int32Array(boxes ? 9 : 1);
  const lengths = cages.map((cage) => cage.cells.length);
  const totals = new Float64Array(cages.length);
  const products = new Float64Array(cages.length).fill(1);
  const assigned = new Int32Array(cages.length);
  const cageMasks = new Int32Array(cages.length);
  const cageValues = cages.map((cage) => new Array<number>(cage.cells.length).fill(0));

  const boxFor = (row: number, col: number) => (boxes ? Math.floor(row / 3) * 3 + Math.floor(col / 3) : 0);

  for (let index = 0; index < cages.length; index += 1) {
    for (let slot = 0; slot < cages[index].cells.length; slot += 1) {
      const [row, col] = cages[index].cells[slot];
      const cell = row * size + col;
      if (row < 0 || col < 0 || row >= size || col >= size) return 0;
      if (cageAt[cell] !== -1) return 0;
      cageAt[cell] = index;
      slotAt[cell] = slot;
    }
  }
  for (let cell = 0; cell < cells; cell += 1) {
    if (cageAt[cell] === -1) return 0;
  }

  // Single-cell cages are printed givens.
  for (let index = 0; index < cages.length; index += 1) {
    if (lengths[index] !== 1) continue;
    const [row, col] = cages[index].cells[0];
    const cell = row * size + col;
    const value = cages[index].target;
    if (value < 1 || value > size) return 0;
    const bit = 1 << (value - 1);
    const box = boxFor(row, col);
    if (rows[row] & bit || cols[col] & bit || (boxes && boxMasks[box] & bit)) return 0;
    board[cell] = value;
    rows[row] |= bit;
    cols[col] |= bit;
    if (boxes) boxMasks[box] |= bit;
    cageValues[index][0] = value;
    assigned[index] = 1;
    totals[index] = value;
    products[index] = value;
    cageMasks[index] = bit;
  }

  const finishCage = (index: number): boolean => {
    const cage = cages[index];
    const values = cageValues[index];
    switch (cage.op) {
      case "":
        return values[0] === cage.target;
      case "+":
      case "sum":
        return values.reduce((total, value) => total + value, 0) === cage.target;
      case "x":
        return values.reduce((total, value) => total * value, 1) === cage.target;
      case "-":
        return Math.abs(values[0] - values[1]) === cage.target;
      case "/": {
        const high = Math.max(values[0], values[1]);
        const low = Math.min(values[0], values[1]);
        return low > 0 && high === low * cage.target;
      }
      default:
        return false;
    }
  };

  const budget = new Budget(300_000);
  let count = 0;

  const search = (): void => {
    if (count >= LIMIT || !budget.spend()) return;
    let best = -1;
    let bestMask = 0;
    let bestCount = size + 1;
    for (let cell = 0; cell < cells; cell += 1) {
      if (board[cell]) continue;
      const row = Math.floor(cell / size);
      const col = cell % size;
      const box = boxFor(row, col);
      let mask = full & ~(rows[row] | cols[col]);
      if (boxes) mask &= ~boxMasks[box];
      const cage = cageAt[cell];
      if (distinct) mask &= ~cageMasks[cage];
      const options = popcount(mask);
      if (options === 0) return;
      if (options < bestCount) {
        best = cell;
        bestMask = mask;
        bestCount = options;
        if (options === 1) break;
      }
    }
    if (best === -1) {
      count += 1;
      return;
    }
    const row = Math.floor(best / size);
    const col = best % size;
    const box = boxFor(row, col);
    const cage = cageAt[best];
    const slot = slotAt[best];
    let mask = bestMask;
    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      const value = digitOfBit(bit);
      const beforeAssigned = assigned[cage];
      const beforeTotal = totals[cage];
      const beforeProduct = products[cage];
      const beforeMask = cageMasks[cage];

      board[best] = value;
      rows[row] |= bit;
      cols[col] |= bit;
      if (boxes) boxMasks[box] |= bit;
      cageValues[cage][slot] = value;
      assigned[cage] = beforeAssigned + 1;
      totals[cage] = beforeTotal + value;
      products[cage] = beforeProduct * value;
      cageMasks[cage] = beforeMask | bit;

      const left = lengths[cage] - assigned[cage];
      let viable = true;
      if (left === 0) {
        viable = finishCage(cage);
      } else if (cages[cage].op === "sum" || cages[cage].op === "+") {
        viable =
          totals[cage] + left <= cages[cage].target &&
          totals[cage] + left * size >= cages[cage].target;
      } else if (cages[cage].op === "x") {
        viable =
          products[cage] <= cages[cage].target && cages[cage].target % products[cage] === 0;
      }

      if (viable) search();

      board[best] = 0;
      rows[row] ^= bit;
      cols[col] ^= bit;
      if (boxes) boxMasks[box] ^= bit;
      cageValues[cage][slot] = 0;
      assigned[cage] = beforeAssigned;
      totals[cage] = beforeTotal;
      products[cage] = beforeProduct;
      cageMasks[cage] = beforeMask;
      if (count >= LIMIT) return;
    }
  };

  search();
  return budget.exhausted ? -1 : count;
}

/** Counts solutions for a kakuro grid described by its across and down runs. */
export function countKakuroSolutions(runs: LabKakuroRun[]): number {
  if (!runs.length) return 0;
  const indexOf = new Map<string, number>();
  const cellRuns: number[][] = [];
  const runCells: number[][] = runs.map((run) =>
    run.cells.map(([row, col]) => {
      const key = `${row},${col}`;
      let index = indexOf.get(key);
      if (index === undefined) {
        index = cellRuns.length;
        indexOf.set(key, index);
        cellRuns.push([]);
      }
      return index;
    })
  );
  runCells.forEach((list, runIndex) => {
    list.forEach((cell) => {
      if (!cellRuns[cell].includes(runIndex)) cellRuns[cell].push(runIndex);
    });
  });

  const cellCount = cellRuns.length;
  const runLength = runCells.map((list) => list.length);
  const values = new Int8Array(cellCount);
  const sums = new Float64Array(runs.length);
  const masks = new Int32Array(runs.length);
  const filled = new Int32Array(runs.length);
  const usedDigits = 0x3fe; // bits 1..9
  const budget = new Budget(300_000);
  let count = 0;

  const canFit = (runIndex: number): boolean => {
    const left = runLength[runIndex] - filled[runIndex];
    const need = runs[runIndex].sum - sums[runIndex];
    if (left === 0) return need === 0;
    if (need < 0) return false;
    const available: number[] = [];
    for (let digit = 1; digit <= 9; digit += 1) {
      if (!(masks[runIndex] & (1 << digit))) available.push(digit);
    }
    if (available.length < left) return false;
    if (left === 1) return available.includes(need);
    let min = 0;
    let max = 0;
    for (let step = 0; step < left; step += 1) {
      min += available[step];
      max += available[available.length - 1 - step];
    }
    return need >= min && need <= max;
  };

  const search = (): void => {
    if (count >= LIMIT || !budget.spend()) return;
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let cell = 0; cell < cellCount; cell += 1) {
      if (values[cell]) continue;
      let blocked = 0;
      cellRuns[cell].forEach((runIndex) => {
        blocked |= masks[runIndex];
      });
      const mask = usedDigits & ~blocked;
      const options = popcount(mask);
      if (options === 0) return;
      if (options < bestCount) {
        best = cell;
        bestMask = mask;
        bestCount = options;
        if (options === 1) break;
      }
    }
    if (best === -1) {
      count += 1;
      return;
    }
    let mask = bestMask;
    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      const value = 31 - Math.clz32(bit);
      values[best] = value;
      let viable = true;
      for (const runIndex of cellRuns[best]) {
        sums[runIndex] += value;
        masks[runIndex] |= bit;
        filled[runIndex] += 1;
        if (viable && !canFit(runIndex)) viable = false;
      }
      if (viable) search();
      values[best] = 0;
      for (const runIndex of cellRuns[best]) {
        sums[runIndex] -= value;
        masks[runIndex] &= ~bit;
        filled[runIndex] -= 1;
      }
      if (count >= LIMIT) return;
    }
  };

  search();
  return budget.exhausted ? -1 : count;
}

/** Counts solutions for a Latin-square puzzle with optional inequality clues. */
export function countLatinSolutions(
  size: number,
  givens: (number | null)[][],
  inequalities: LabInequalitySpec[] = []
): number {
  const cells = size * size;
  const full = (1 << size) - 1;
  const board = new Int8Array(cells);
  const rows = new Int32Array(size);
  const cols = new Int32Array(size);
  const links: { other: number; less: boolean }[][] = Array.from({ length: cells }, () => []);

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const value = givens[row]?.[col] ?? 0;
      if (!value) continue;
      if (value < 1 || value > size) return 0;
      const bit = 1 << (value - 1);
      if (rows[row] & bit || cols[col] & bit) return 0;
      board[row * size + col] = value;
      rows[row] |= bit;
      cols[col] |= bit;
    }
  }

  inequalities.forEach((clue) => {
    const a = clue.a[0] * size + clue.a[1];
    const b = clue.b[0] * size + clue.b[1];
    links[a].push({ other: b, less: clue.less });
    links[b].push({ other: a, less: !clue.less });
  });

  const budget = new Budget(200_000);
  let count = 0;

  const search = (): void => {
    if (count >= LIMIT || !budget.spend()) return;
    let best = -1;
    let bestMask = 0;
    let bestCount = size + 1;
    for (let cell = 0; cell < cells; cell += 1) {
      if (board[cell]) continue;
      const row = Math.floor(cell / size);
      const col = cell % size;
      const mask = full & ~(rows[row] | cols[col]);
      const options = popcount(mask);
      if (options === 0) return;
      if (options < bestCount) {
        best = cell;
        bestMask = mask;
        bestCount = options;
        if (options === 1) break;
      }
    }
    if (best === -1) {
      count += 1;
      return;
    }
    const row = Math.floor(best / size);
    const col = best % size;
    let mask = bestMask;
    while (mask) {
      const bit = mask & -mask;
      mask ^= bit;
      const value = digitOfBit(bit);
      let viable = true;
      for (const link of links[best]) {
        const other = board[link.other];
        if (!other) continue;
        if (link.less ? !(value < other) : !(value > other)) {
          viable = false;
          break;
        }
      }
      if (!viable) continue;
      board[best] = value;
      rows[row] |= bit;
      cols[col] |= bit;
      search();
      board[best] = 0;
      rows[row] ^= bit;
      cols[col] ^= bit;
      if (count >= LIMIT) return;
    }
  };

  search();
  return budget.exhausted ? -1 : count;
}

/**
 * Finds Hitori solutions: shaded cells, no touching shaded cells, and one
 * connected block of unshaded cells with no repeated number in any line.
 * Each board uses 1 for an unshaded cell and 2 for a shaded cell.
 */
export function hitoriSolutions(
  values: number[][],
  limit = 2,
  excluded?: Uint8Array
): { boards: Uint8Array[]; complete: boolean } {
  const size = values.length;
  const cells = size * size;
  const state = new Uint8Array(cells); // 0 unknown, 1 white, 2 shaded
  const groups: number[][] = [];
  const peers = new Int16Array(cells);

  for (let line = 0; line < size * 2; line += 1) {
    const byValue = new Map<number, number[]>();
    for (let step = 0; step < size; step += 1) {
      const row = line < size ? line : step;
      const col = line < size ? step : line - size;
      const value = values[row][col];
      const list = byValue.get(value);
      if (list) list.push(row * size + col);
      else byValue.set(value, [row * size + col]);
    }
    byValue.forEach((group) => {
      if (group.length < 2) return;
      groups.push(group);
      group.forEach((cell) => {
        peers[cell] += group.length - 1;
      });
    });
  }

  const neighbours = (cell: number): number[] => {
    const row = Math.floor(cell / size);
    const col = cell % size;
    const result: number[] = [];
    if (row > 0) result.push(cell - size);
    if (row < size - 1) result.push(cell + size);
    if (col > 0) result.push(cell - 1);
    if (col < size - 1) result.push(cell + 1);
    return result;
  };

  const propagate = (board: Uint8Array): boolean => {
    let changed = true;
    while (changed) {
      changed = false;
      for (let cell = 0; cell < cells; cell += 1) {
        if (board[cell] !== 2) continue;
        for (const other of neighbours(cell)) {
          if (board[other] === 2) return false;
          if (board[other] === 0) {
            board[other] = 1;
            changed = true;
          }
        }
      }
      for (const group of groups) {
        let whites = 0;
        for (const cell of group) if (board[cell] === 1) whites += 1;
        if (whites > 1) return false;
        if (whites === 1) {
          for (const cell of group) {
            if (board[cell] === 0) {
              board[cell] = 2;
              changed = true;
            }
          }
        }
      }
    }
    return true;
  };

  const connected = (board: Uint8Array): boolean => {
    let start = -1;
    let whites = 0;
    for (let cell = 0; cell < cells; cell += 1) {
      if (board[cell] !== 1) continue;
      whites += 1;
      if (start === -1) start = cell;
    }
    if (!whites) return false;
    const seen = new Uint8Array(cells);
    const queue: number[] = [start];
    seen[start] = 1;
    let reached = 1;
    while (queue.length) {
      const cell = queue.pop() as number;
      for (const other of neighbours(cell)) {
        if (board[other] === 1 && !seen[other]) {
          seen[other] = 1;
          reached += 1;
          queue.push(other);
        }
      }
    }
    return reached === whites;
  };

  const budget = new Budget(250_000);
  const boards: Uint8Array[] = [];

  const search = (board: Uint8Array): void => {
    if (boards.length >= limit || !budget.spend()) return;
    if (!propagate(board)) return;
    let target = -1;
    let score = -1;
    for (let cell = 0; cell < cells; cell += 1) {
      if (board[cell] !== 0) continue;
      if (peers[cell] > score) {
        target = cell;
        score = peers[cell];
      }
    }
    if (target === -1) {
      if (!connected(board)) return;
      if (excluded && board.every((value, cell) => value === excluded[cell])) return;
      boards.push(board.slice());
      return;
    }
    const white = board.slice();
    white[target] = 1;
    search(white);
    if (boards.length >= limit) return;
    const shaded = board.slice();
    shaded[target] = 2;
    search(shaded);
  };

  search(state);
  return { boards, complete: !budget.exhausted };
}

/** Checks a proposed Hitori shading against every rule. */
export function isValidHitori(values: number[][], shading: ArrayLike<number>): boolean {
  const size = values.length;
  const isShaded = (row: number, column: number) => shading[row * size + column] === 2;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (!isShaded(row, column)) continue;
      if (row + 1 < size && isShaded(row + 1, column)) return false;
      if (column + 1 < size && isShaded(row, column + 1)) return false;
    }
  }
  for (let line = 0; line < size * 2; line += 1) {
    const seen = new Set<number>();
    for (let step = 0; step < size; step += 1) {
      const row = line < size ? line : step;
      const column = line < size ? step : line - size;
      if (isShaded(row, column)) continue;
      const value = values[row][column];
      if (seen.has(value)) return false;
      seen.add(value);
    }
  }
  let start = -1;
  let open = 0;
  for (let cell = 0; cell < size * size; cell += 1) {
    if (shading[cell] === 2) continue;
    open += 1;
    if (start === -1) start = cell;
  }
  if (start === -1) return false;
  const seen = new Uint8Array(size * size);
  const queue = [start];
  seen[start] = 1;
  let reached = 0;
  while (queue.length) {
    const cell = queue.pop() as number;
    reached += 1;
    const row = Math.floor(cell / size);
    const column = cell % size;
    const neighbours: number[] = [];
    if (row > 0) neighbours.push(cell - size);
    if (row < size - 1) neighbours.push(cell + size);
    if (column > 0) neighbours.push(cell - 1);
    if (column < size - 1) neighbours.push(cell + 1);
    for (const other of neighbours) {
      if (shading[other] === 2 || seen[other]) continue;
      seen[other] = 1;
      queue.push(other);
    }
  }
  return reached === open;
}

/** Counts Hitori solutions, or returns -1 when the search budget ran out. */
export function countHitoriSolutions(values: number[][]): number {
  const { boards, complete } = hitoriSolutions(values, LIMIT);
  return complete ? boards.length : -1;
}

/** Counts tilings where every rectangle holds exactly one area clue. */
export function countShikakuSolutions(size: number, clues: LabAreaClue[]): number {
  if (!clues.length) return 0;
  const cells = size * size;
  const owner = new Int16Array(cells).fill(-1);
  const clueAt = new Int16Array(cells).fill(-1);
  clues.forEach((clue, index) => {
    clueAt[clue.r * size + clue.c] = index;
  });
  const used = new Uint8Array(clues.length);
  const budget = new Budget(200_000);
  let count = 0;

  const search = (): void => {
    if (count >= LIMIT || !budget.spend()) return;
    let target = -1;
    for (let cell = 0; cell < cells; cell += 1) {
      if (owner[cell] === -1) {
        target = cell;
        break;
      }
    }
    if (target === -1) {
      count += 1;
      return;
    }
    const targetRow = Math.floor(target / size);
    const targetCol = target % size;
    const forced = clueAt[target];
    for (let index = 0; index < clues.length; index += 1) {
      if (used[index]) continue;
      if (forced !== -1 && index !== forced) continue;
      const clue = clues[index];
      const area = clue.area;
      if (area < 1) continue;
      for (let width = 1; width <= area; width += 1) {
        if (area % width !== 0) continue;
        const height = area / width;
        if (width > size || height > size) continue;
        const rowFrom = Math.max(0, targetRow - height + 1, clue.r - height + 1);
        const rowTo = Math.min(targetRow, clue.r, size - height);
        const colFrom = Math.max(0, targetCol - width + 1, clue.c - width + 1);
        const colTo = Math.min(targetCol, clue.c, size - width);
        for (let row = rowFrom; row <= rowTo; row += 1) {
          for (let col = colFrom; col <= colTo; col += 1) {
            let fits = true;
            for (let r = row; r < row + height && fits; r += 1) {
              for (let c = col; c < col + width; c += 1) {
                const cell = r * size + c;
                if (owner[cell] !== -1) {
                  fits = false;
                  break;
                }
                const other = clueAt[cell];
                if (other !== -1 && other !== index) {
                  fits = false;
                  break;
                }
              }
            }
            if (!fits) continue;
            for (let r = row; r < row + height; r += 1) {
              for (let c = col; c < col + width; c += 1) owner[r * size + c] = index;
            }
            used[index] = 1;
            search();
            used[index] = 0;
            for (let r = row; r < row + height; r += 1) {
              for (let c = col; c < col + width; c += 1) owner[r * size + c] = -1;
            }
            if (count >= LIMIT) return;
          }
        }
      }
    }
  };

  search();
  return budget.exhausted ? -1 : count;
}

const linePlacements = (clues: number[], length: number): number[] => {
  if (clues.length === 1 && clues[0] === 0) return [0];
  const total = clues.reduce((sum, run) => sum + run, 0);
  if (total + clues.length - 1 > length) return [];
  const result: number[] = [];
  const build = (index: number, start: number, mask: number): void => {
    if (index === clues.length) {
      result.push(mask);
      return;
    }
    const run = clues[index];
    let tail = 0;
    for (let next = index + 1; next < clues.length; next += 1) tail += clues[next] + 1;
    const last = length - tail - run;
    for (let at = start; at <= last; at += 1) {
      let filled = mask;
      for (let step = 0; step < run; step += 1) filled |= 1 << (at + step);
      build(index + 1, at + run + 1, filled);
    }
  };
  build(0, 0, 0);
  return result;
};

/** Counts nonogram solutions from row and column run clues. */
export function countNonogramSolutions(rowClues: number[][], colClues: number[][]): number {
  const height = rowClues.length;
  const width = colClues.length;
  const rowOptions = rowClues.map((clues) => linePlacements(clues, width));
  const colOptions = colClues.map((clues) => linePlacements(clues, height));
  if (rowOptions.some((list) => !list.length) || colOptions.some((list) => !list.length)) return 0;

  const order = Array.from({ length: height }, (_, index) => index).sort(
    (a, b) => rowOptions[a].length - rowOptions[b].length
  );
  const budget = new Budget(250_000);
  let count = 0;

  const search = (depth: number, viable: number[][]): void => {
    if (count >= LIMIT || !budget.spend()) return;
    if (depth === height) {
      count += 1;
      return;
    }
    const row = order[depth];
    for (const rowMask of rowOptions[row]) {
      const next: number[][] = [];
      let possible = true;
      for (let col = 0; col < width; col += 1) {
        const bit = (rowMask >> col) & 1;
        const filtered = viable[col].filter((mask) => ((mask >> row) & 1) === bit);
        if (!filtered.length) {
          possible = false;
          break;
        }
        next.push(filtered);
      }
      if (!possible) continue;
      search(depth + 1, next);
      if (count >= LIMIT) return;
    }
  };

  search(0, colOptions);
  return budget.exhausted ? -1 : count;
}
