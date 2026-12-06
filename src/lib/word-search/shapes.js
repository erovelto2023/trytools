"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_SHAPE = exports.SHAPE_OPTIONS = void 0;
exports.shapeLabel = shapeLabel;
exports.isPlainShape = isPlainShape;
exports.encodeMask = encodeMask;
exports.decodeMask = decodeMask;
exports.shapeMask = shapeMask;
exports.maskCoverage = maskCoverage;
exports.maskFromSvg = maskFromSvg;
exports.SHAPE_OPTIONS = [
    { id: "rectangle", label: "Rectangle" },
    { id: "circle", label: "Circle" },
    { id: "diamond", label: "Diamond" },
    { id: "heart", label: "Heart" },
    { id: "star", label: "Star" },
    { id: "tree", label: "Tree" },
    { id: "santa", label: "Santa" },
    { id: "present", label: "Present" },
    { id: "snowman", label: "Snowman" },
    { id: "stocking", label: "Stocking" },
    { id: "pumpkin", label: "Pumpkin" },
    { id: "egg", label: "Egg" },
];
exports.DEFAULT_SHAPE = { kind: "rectangle" };
function shapeLabel(shape) {
    if (!shape)
        return "Rectangle";
    if (shape.kind === "custom")
        return shape.name?.trim() || "Your SVG";
    return exports.SHAPE_OPTIONS.find((option) => option.id === shape.kind)?.label ?? "Rectangle";
}
function isPlainShape(shape) {
    return !shape || shape.kind === "rectangle";
}
function blankMask(rows, cols) {
    return Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
}
function pointInPolygon(x, y, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
        const [xi, yi] = polygon[i];
        const [xj, yj] = polygon[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
            inside = !inside;
    }
    return inside;
}
const HEART_POINTS = (() => {
    const points = [];
    const steps = 200;
    for (let step = 0; step < steps; step += 1) {
        const t = (step / steps) * Math.PI * 2;
        const x = 16 * Math.sin(t) ** 3;
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        // Screen y grows downwards, so flip the curve.
        points.push([x, -y]);
    }
    return points;
})();
const STAR_POINTS = (() => {
    const points = [];
    const spikes = 5;
    for (let step = 0; step < spikes * 2; step += 1) {
        const radius = step % 2 === 0 ? 1 : 0.44;
        const angle = (Math.PI / spikes) * step - Math.PI / 2;
        points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    return points;
})();
function circlePolygon(cx, cy, radius, segments = 28) {
    const points = [];
    for (let step = 0; step < segments; step += 1) {
        const angle = (step / segments) * Math.PI * 2;
        points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
    }
    return points;
}
function ellipsePolygon(cx, cy, rx, ry, segments = 32) {
    const points = [];
    for (let step = 0; step < segments; step += 1) {
        const angle = (step / segments) * Math.PI * 2;
        points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
    }
    return points;
}
/** Fit one or more polygons into the cell grid, preserving their shared aspect ratio. */
function unionPolygonMask(polygons, rows, cols) {
    const points = polygons.flat();
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const width = maxX - minX || 1;
    const height = maxY - minY || 1;
    const side = Math.min(rows, cols) * 0.96;
    const scale = side / Math.max(width, height);
    const offsetX = cols / 2 - (minX + width / 2) * scale;
    const offsetY = rows / 2 - (minY + height / 2) * scale;
    const placed = polygons.map((polygon) => polygon.map(([x, y]) => [x * scale + offsetX, y * scale + offsetY]));
    const mask = blankMask(rows, cols);
    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            const x = col + 0.5;
            const y = row + 0.5;
            mask[row][col] = placed.some((polygon) => pointInPolygon(x, y, polygon));
        }
    }
    return mask;
}
function polygonMask(points, rows, cols) {
    return unionPolygonMask([points], rows, cols);
}
/**
 * Holiday silhouettes, drawn from simple shapes in a shared coordinate space.
 * They are fitted into the grid the same way as the heart and star, so they
 * stay sharp at every grid size and need no uploaded file.
 */
const FIGURES = {
    santa: [
        [
            [-0.06, -0.95],
            [-0.46, -0.48],
            [0.46, -0.48],
        ],
        circlePolygon(-0.06, -0.93, 0.11),
        [
            [-0.5, -0.54],
            [0.5, -0.54],
            [0.5, -0.38],
            [-0.5, -0.38],
        ],
        circlePolygon(0, -0.18, 0.3),
        [
            [-0.34, -0.12],
            [0.34, -0.12],
            [0.26, 0.2],
            [0, 0.4],
            [-0.26, 0.2],
        ],
        [
            [-0.44, 0.18],
            [0.44, 0.18],
            [0.56, 0.55],
            [0.44, 0.75],
            [-0.44, 0.75],
            [-0.56, 0.55],
        ],
    ],
    present: [
        [
            [-0.7, 0.02],
            [0.7, 0.02],
            [0.7, 0.9],
            [-0.7, 0.9],
        ],
        [
            [-0.8, -0.14],
            [0.8, -0.14],
            [0.8, 0.04],
            [-0.8, 0.04],
        ],
        circlePolygon(-0.27, -0.3, 0.17),
        circlePolygon(0.27, -0.3, 0.17),
        [
            [-0.1, -0.38],
            [0.1, -0.38],
            [0.1, -0.22],
            [-0.1, -0.22],
        ],
    ],
    snowman: [
        circlePolygon(0, -0.44, 0.22),
        circlePolygon(0, -0.06, 0.3),
        circlePolygon(0, 0.38, 0.38),
        [
            [-0.17, -0.9],
            [0.17, -0.9],
            [0.17, -0.62],
            [-0.17, -0.62],
        ],
        [
            [-0.3, -0.7],
            [0.3, -0.7],
            [0.3, -0.56],
            [-0.3, -0.56],
        ],
    ],
    stocking: [
        [
            [-0.34, -0.72],
            [0.34, -0.72],
            [0.34, -0.52],
            [-0.34, -0.52],
        ],
        [
            [-0.34, -0.56],
            [0.06, -0.56],
            [0.06, 0.26],
            [0.46, 0.26],
            [0.46, 0.6],
            [-0.34, 0.6],
        ],
        circlePolygon(0.46, 0.44, 0.16),
    ],
    pumpkin: [
        ellipsePolygon(0, 0.08, 0.7, 0.52),
        [
            [-0.06, -0.52],
            [0.06, -0.52],
            [0.08, -0.32],
            [-0.08, -0.32],
        ],
        [
            [0.02, -0.5],
            [0.3, -0.62],
            [0.36, -0.5],
            [0.14, -0.4],
        ],
    ],
    egg: [
        (() => {
            const points = [];
            for (let step = 0; step < 64; step += 1) {
                const angle = (step / 64) * Math.PI * 2;
                points.push([
                    Math.sin(angle) * 0.62 * (1 - 0.16 * Math.cos(angle)),
                    -Math.cos(angle) * 0.9,
                ]);
            }
            return points;
        })(),
    ],
};
function treeMask(rows, cols) {
    const cx = cols / 2;
    const polygons = [
        [
            [cx, rows * 0.05],
            [cx - cols * 0.3, rows * 0.42],
            [cx + cols * 0.3, rows * 0.42],
        ],
        [
            [cx, rows * 0.24],
            [cx - cols * 0.38, rows * 0.62],
            [cx + cols * 0.38, rows * 0.62],
        ],
        [
            [cx, rows * 0.44],
            [cx - cols * 0.46, rows * 0.8],
            [cx + cols * 0.46, rows * 0.8],
        ],
        [
            [cx - cols * 0.08, rows * 0.79],
            [cx + cols * 0.08, rows * 0.79],
            [cx + cols * 0.08, rows * 0.95],
            [cx - cols * 0.08, rows * 0.95],
        ],
    ];
    const mask = blankMask(rows, cols);
    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            const x = col + 0.5;
            const y = row + 0.5;
            mask[row][col] = polygons.some((polygon) => pointInPolygon(x, y, polygon));
        }
    }
    return mask;
}
function circleMask(rows, cols) {
    const cx = cols / 2;
    const cy = rows / 2;
    const radius = Math.min(rows, cols) / 2 - 0.15;
    const mask = blankMask(rows, cols);
    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            mask[row][col] = Math.hypot(col + 0.5 - cx, row + 0.5 - cy) <= radius;
        }
    }
    return mask;
}
function diamondMask(rows, cols) {
    const cx = cols / 2;
    const cy = rows / 2;
    const mask = blankMask(rows, cols);
    for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
            const dx = Math.abs(col + 0.5 - cx) / (cols / 2);
            const dy = Math.abs(row + 0.5 - cy) / (rows / 2);
            mask[row][col] = dx + dy <= 1;
        }
    }
    return mask;
}
/** Sample a stored silhouette into the grid, by area coverage. */
function resampleMask(source, rows, cols) {
    const height = source.length;
    const width = source[0]?.length ?? 0;
    if (height === 0 || width === 0)
        return blankMask(rows, cols);
    const mask = blankMask(rows, cols);
    const cellH = height / rows;
    const cellW = width / cols;
    for (let row = 0; row < rows; row += 1) {
        const y0 = Math.floor(row * cellH);
        const y1 = Math.min(height, Math.max(y0 + 1, Math.ceil((row + 1) * cellH)));
        for (let col = 0; col < cols; col += 1) {
            const x0 = Math.floor(col * cellW);
            const x1 = Math.min(width, Math.max(x0 + 1, Math.ceil((col + 1) * cellW)));
            let ink = 0;
            let total = 0;
            for (let y = y0; y < y1; y += 1) {
                for (let x = x0; x < x1; x += 1) {
                    total += 1;
                    if (source[y][x])
                        ink += 1;
                }
            }
            mask[row][col] = total > 0 && ink / total >= 0.28;
        }
    }
    return mask;
}
function encodeMask(mask) {
    return mask.map((row) => row.map((cell) => (cell ? "1" : "0")).join(""));
}
function decodeMask(rows) {
    return rows.map((row) => row.split("").map((cell) => cell === "1"));
}
/** The cells that may hold letters, for a given grid size. */
function shapeMask(shape, rows, cols) {
    const kind = shape?.kind ?? "rectangle";
    if (kind === "custom") {
        if (!shape?.mask?.length)
            return blankMask(rows, cols).map((row) => row.map(() => true));
        return resampleMask(decodeMask(shape.mask), rows, cols);
    }
    if (kind === "circle")
        return circleMask(rows, cols);
    if (kind === "diamond")
        return diamondMask(rows, cols);
    if (kind === "heart")
        return polygonMask(HEART_POINTS, rows, cols);
    if (kind === "star")
        return polygonMask(STAR_POINTS, rows, cols);
    if (kind === "tree")
        return treeMask(rows, cols);
    if (FIGURES[kind])
        return unionPolygonMask(FIGURES[kind], rows, cols);
    return blankMask(rows, cols).map((row) => row.map(() => true));
}
function maskCoverage(mask) {
    let used = 0;
    let total = 0;
    for (const row of mask) {
        for (const cell of row) {
            total += 1;
            if (cell)
                used += 1;
        }
    }
    return total === 0 ? 0 : used / total;
}
function prepareSvg(svgText) {
    const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
    if (parsed.getElementsByTagName("parsererror").length > 0) {
        throw new Error("That file is not a valid SVG.");
    }
    const svg = parsed.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== "svg") {
        throw new Error("That file is not a valid SVG.");
    }
    const width = Number.parseFloat(svg.getAttribute("width") ?? "");
    const height = Number.parseFloat(svg.getAttribute("height") ?? "");
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        const viewBox = (svg.getAttribute("viewBox") ?? "")
            .trim()
            .split(/[\s,]+/)
            .map(Number);
        let boxWidth = 512;
        let boxHeight = 512;
        if (viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0) {
            const ratio = viewBox[2] / viewBox[3];
            if (ratio >= 1) {
                boxWidth = 512;
                boxHeight = Math.max(8, Math.round(512 / ratio));
            }
            else {
                boxHeight = 512;
                boxWidth = Math.max(8, Math.round(512 * ratio));
            }
        }
        svg.setAttribute("width", String(boxWidth));
        svg.setAttribute("height", String(boxHeight));
    }
    if (!svg.getAttribute("xmlns")) {
        svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }
    return new XMLSerializer().serializeToString(svg);
}
function loadImage(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("That SVG could not be drawn — try exporting it as a plain shape."));
        image.src = url;
    });
}
/**
 * Turn an SVG silhouette into a cell mask. Opaque or semi-opaque pixels count as
 * ink, so filled icons and outlines both work; the empty margin is cropped away.
 */
async function maskFromSvg(svgText, target = 72) {
    const prepared = prepareSvg(svgText);
    const url = URL.createObjectURL(new Blob([prepared], { type: "image/svg+xml" }));
    try {
        const image = await loadImage(url);
        const naturalWidth = image.naturalWidth || image.width || 512;
        const naturalHeight = image.naturalHeight || image.height || 512;
        const ratio = naturalWidth / naturalHeight;
        const width = ratio >= 1 ? target : Math.max(8, Math.round(target * ratio));
        const height = ratio >= 1 ? Math.max(8, Math.round(target / ratio)) : target;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context)
            throw new Error("This browser cannot read images for the shape mask.");
        context.clearRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        const ink = blankMask(height, width);
        let minRow = height;
        let maxRow = -1;
        let minCol = width;
        let maxCol = -1;
        for (let y = 0; y < height; y += 1) {
            for (let x = 0; x < width; x += 1) {
                const index = (y * width + x) * 4;
                const alpha = pixels[index + 3];
                const luminance = (pixels[index] * 0.299 + pixels[index + 1] * 0.587 + pixels[index + 2] * 0.114) / 255;
                // Fully opaque near-white is treated as empty page, everything else as ink.
                const on = alpha > 32 && !(alpha > 250 && luminance > 0.96);
                if (!on)
                    continue;
                ink[y][x] = true;
                minRow = Math.min(minRow, y);
                maxRow = Math.max(maxRow, y);
                minCol = Math.min(minCol, x);
                maxCol = Math.max(maxCol, x);
            }
        }
        if (maxRow < 0)
            throw new Error("That SVG has no visible shape to trace.");
        const cropped = [];
        for (let y = minRow; y <= maxRow; y += 1) {
            const row = [];
            for (let x = minCol; x <= maxCol; x += 1)
                row.push(ink[y][x]);
            cropped.push(row);
        }
        const total = cropped.length * (cropped[0]?.length ?? 0);
        let used = 0;
        for (const row of cropped)
            for (const cell of row)
                if (cell)
                    used += 1;
        return {
            mask: encodeMask(cropped),
            width: cropped[0]?.length ?? 0,
            height: cropped.length,
            coverage: total === 0 ? 0 : used / total,
        };
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
