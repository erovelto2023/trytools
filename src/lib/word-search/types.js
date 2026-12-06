"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_WORDS = exports.MIN_GRID = exports.MAX_GRID = void 0;
exports.clampGrid = clampGrid;
exports.MAX_GRID = 40;
exports.MIN_GRID = 5;
exports.MAX_WORDS = 120;
function clampGrid(value) {
    if (!Number.isFinite(value))
        return 10;
    return Math.min(exports.MAX_GRID, Math.max(exports.MIN_GRID, Math.round(value)));
}
