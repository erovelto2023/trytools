/*!
 * Quest Forge runtime 2.0
 * A self-contained point-and-click adventure engine.
 * Mount with: QuestForgeRuntime.mount(canvas, project)
 */
(function (global) {
  'use strict';

  var CELL = 4;
  var MODES = ['walk', 'look', 'interact', 'talk'];
  var DIRS = ['down', 'left', 'right', 'up'];
  var MODE_VERB = { walk: 'Walk to', look: 'Look at', interact: 'Use', talk: 'Talk to', use: 'Use' };
  var INK = '#0b0f14';
  var GOLD = '#f0b429';
  var TEAL = '#4fd1c5';
  var PANEL = 'rgba(9, 14, 21, 0.94)';
  var FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
  var DOCK_HEIGHT = 210;
  var DOCK_ADVANCE_MS = 420;

  function now() {
    return performance.now();
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function coerceValue(value, type) {
    if (type === 'boolean') return value === true || value === 'true' || value === 1 || value === '1';
    if (type === 'number') {
      var number = Number(value);
      return Number.isFinite(number) ? number : 0;
    }
    return String(value == null ? '' : value);
  }

  function distance(a, b) {
    return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
  }

  function pointInPolygon(p, polygon) {
    if (!polygon || polygon.length < 3) return false;
    var inside = false;
    for (var i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      var a = polygon[i];
      var b = polygon[j];
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
        inside = !inside;
      }
    }
    return inside;
  }

  function centroid(polygon) {
    var x = 0;
    var y = 0;
    for (var i = 0; i < polygon.length; i += 1) {
      x += polygon[i].x;
      y += polygon[i].y;
    }
    return { x: x / Math.max(1, polygon.length), y: y / Math.max(1, polygon.length) };
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapText(ctx, text, maxWidth) {
    var words = String(text || '').split(/\s+/);
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i += 1) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  function contains(rect, p) {
    return !!rect && p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
  }

  function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function makeEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }

  function ensureDockStyles() {
    if (typeof document === 'undefined' || document.getElementById('questforge-dock-styles')) return;
    var style = document.createElement('style');
    style.id = 'questforge-dock-styles';
    style.textContent = [
      '.qf-shell{display:flex;flex-direction:column;align-items:stretch;max-width:100%;max-height:100%;}',
      '.qf-shell>canvas{display:block;}',
      '.qf-dock{flex:0 0 210px;height:210px;box-sizing:border-box;display:flex;gap:16px;padding:12px 16px;background:linear-gradient(180deg,#0a1119,#060a0f);border-top:1px solid rgba(240,180,41,.35);border-radius:0 0 4px 4px;box-shadow:0 20px 80px rgba(0,0,0,.75);color:#e6edf3;font:13px/1.45 "Segoe UI",system-ui,-apple-system,sans-serif;text-align:left;overflow:hidden;transition:opacity .15s ease;}',
      '.qf-dock[hidden]{display:none!important;}',
      '.qf-dock.is-inactive{opacity:.5;}',
      '.qf-dock-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:7px;overflow:hidden;}',
      '.qf-dock.is-live .qf-dock-main{cursor:pointer;}',
      '.qf-dock-kicker{font:700 10px/1.2 "Segoe UI",system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#f0b429;}',
      '.qf-dock-body{display:flex;gap:12px;min-height:0;flex:1 1 auto;overflow:hidden;}',
      '.qf-dock-portrait{flex:0 0 54px;width:54px;height:54px;border-radius:4px;object-fit:cover;border:1px solid rgba(255,255,255,.16);image-rendering:auto;}',
      '.qf-dock-copy{flex:1 1 auto;min-width:0;min-height:0;overflow:auto;padding-right:8px;scrollbar-color:rgba(240,180,41,.45) transparent;}',
      '.qf-dock-copy::-webkit-scrollbar,.qf-dock-inv::-webkit-scrollbar{width:6px;}',
      '.qf-dock-copy::-webkit-scrollbar-thumb,.qf-dock-inv::-webkit-scrollbar-thumb{background:rgba(240,180,41,.38);border-radius:6px;}',
      '.qf-dock-text{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14.5px;line-height:1.48;color:#eef3f8;}',
      '.qf-dock-hint{margin:7px 0 0;font-size:11.5px;color:rgba(255,255,255,.48);}',
      '.qf-dock-actions{display:flex;align-items:center;gap:8px;margin-top:auto;}',
      '.qf-dock-continue{appearance:none;border:1px solid rgba(240,180,41,.5);border-radius:6px;background:rgba(240,180,41,.14);color:#ffd166;font:600 11px "Segoe UI",system-ui,sans-serif;padding:5px 10px;cursor:pointer;}',
      '.qf-dock-continue:hover:not(:disabled){background:rgba(240,180,41,.25);}',
      '.qf-dock-continue:disabled{opacity:.5;cursor:default;}',
      '.qf-dock-side{flex:0 0 286px;min-width:0;min-height:0;display:flex;flex-direction:column;gap:6px;border-left:1px solid rgba(255,255,255,.12);padding-left:14px;overflow:hidden;}',
      '.qf-dock-side.is-wide{flex-basis:380px;}',
      '.qf-dock-side-title{font:700 10px/1.2 "Segoe UI",system-ui,sans-serif;letter-spacing:.13em;text-transform:uppercase;color:rgba(255,255,255,.55);}',
      '.qf-dock-side-list{display:flex;flex-direction:column;gap:5px;overflow:auto;min-height:0;padding-right:3px;}',
      '.qf-dock-btn{appearance:none;width:100%;border:1px solid rgba(255,255,255,.11);border-radius:6px;background:rgba(255,255,255,.035);color:#dbe4ee;font:12px/1.2 "Segoe UI",system-ui,sans-serif;text-align:left;padding:6px 9px;cursor:pointer;}',
      '.qf-dock-btn:hover:not(:disabled){border-color:rgba(240,180,41,.5);background:rgba(240,180,41,.13);color:#fff4d6;}',
      '.qf-dock-btn:disabled{opacity:.42;cursor:default;}',
      '.qf-dock-leave{margin-top:2px;color:rgba(255,255,255,.62);}',
      '.qf-dock-inv{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;flex:1 1 auto;min-height:0;align-content:start;overflow-y:auto;overscroll-behavior:contain;padding-right:4px;scrollbar-color:rgba(240,180,41,.45) transparent;}',
      '.qf-inv-slot{appearance:none;position:relative;height:44px;box-sizing:border-box;border:1px solid rgba(255,255,255,.13);border-radius:6px;background:rgba(255,255,255,.045);padding:4px;cursor:pointer;}',
      '.qf-inv-slot:hover{border-color:rgba(240,180,41,.6);background:rgba(240,180,41,.12);}',
      '.qf-inv-slot.is-spell{border-color:rgba(196,167,255,.5);background:rgba(124,92,255,.1);}',
      '.qf-inv-slot.is-selected{border-color:#f0b429;background:rgba(240,180,41,.2);}',
      '.qf-inv-slot img{display:block;width:100%;height:100%;object-fit:contain;image-rendering:auto;}',
      '.qf-inv-fallback{display:grid;place-items:center;width:100%;height:100%;border-radius:4px;font:700 16px "Segoe UI",system-ui,sans-serif;color:#0b0f14;}',
      '.qf-dock-empty{font-size:11.5px;line-height:1.5;color:rgba(255,255,255,.45);}',
      '.qf-dock-meta{font-size:10px;color:rgba(255,255,255,.32);}',
      '@media (max-width:640px){.qf-dock{gap:10px;padding:10px;}.qf-dock-side{flex-basis:210px;padding-left:10px;}.qf-dock-side.is-wide{flex-basis:260px;}.qf-dock-text{font-size:13px;}.qf-dock-portrait{flex-basis:44px;width:44px;height:44px;}}',
      '@media (max-width:480px){.qf-dock{gap:8px;padding:8px;}.qf-dock-side{flex-basis:180px;padding-left:8px;}.qf-dock-side.is-wide{flex-basis:220px;}.qf-dock-portrait{display:none;}.qf-dock-text{font-size:12px;}.qf-inv-slot{height:38px;}.qf-dock-side-title{font-size:9px;}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------------ */
  /* Navigation grid + A*                                               */
  /* ------------------------------------------------------------------ */

  function buildGrid(room, width, height) {
    var cols = Math.max(1, Math.ceil(width / CELL));
    var rows = Math.max(1, Math.ceil(height / CELL));
    var cells = new Uint8Array(cols * rows);
    var polygons = (room.walkable || []).filter(function (poly) {
      return poly && poly.length >= 3;
    });
    if (!polygons.length) {
      cells.fill(1);
      return { cols: cols, rows: rows, cells: cells };
    }
    for (var gy = 0; gy < rows; gy += 1) {
      for (var gx = 0; gx < cols; gx += 1) {
        var cx = (gx + 0.5) * CELL;
        var cy = (gy + 0.5) * CELL;
        for (var i = 0; i < polygons.length; i += 1) {
          if (pointInPolygon({ x: cx, y: cy }, polygons[i])) {
            cells[gy * cols + gx] = 1;
            break;
          }
        }
      }
    }
    return { cols: cols, rows: rows, cells: cells };
  }

  function MinHeap() {
    this.items = [];
  }
  MinHeap.prototype.push = function (node) {
    var items = this.items;
    items.push(node);
    var i = items.length - 1;
    while (i > 0) {
      var parent = (i - 1) >> 1;
      if (items[parent].f <= items[i].f) break;
      var tmp = items[parent];
      items[parent] = items[i];
      items[i] = tmp;
      i = parent;
    }
  };
  MinHeap.prototype.pop = function () {
    var items = this.items;
    var top = items[0];
    var last = items.pop();
    if (items.length && last) {
      items[0] = last;
      var i = 0;
      for (;;) {
        var left = i * 2 + 1;
        var right = left + 1;
        var smallest = i;
        if (left < items.length && items[left].f < items[smallest].f) smallest = left;
        if (right < items.length && items[right].f < items[smallest].f) smallest = right;
        if (smallest === i) break;
        var tmp = items[i];
        items[i] = items[smallest];
        items[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };
  MinHeap.prototype.size = function () {
    return this.items.length;
  };

  function cellWalkable(grid, c) {
    if (c.x < 0 || c.y < 0 || c.x >= grid.cols || c.y >= grid.rows) return false;
    return grid.cells[c.y * grid.cols + c.x] === 1;
  }

  function nearestWalkable(grid, cell) {
    if (cellWalkable(grid, cell)) return cell;
    var best = null;
    var bestDistance = Infinity;
    for (var y = 0; y < grid.rows; y += 1) {
      for (var x = 0; x < grid.cols; x += 1) {
        if (grid.cells[y * grid.cols + x] !== 1) continue;
        var dx = x - cell.x;
        var dy = y - cell.y;
        var dist = dx * dx + dy * dy;
        if (dist < bestDistance) {
          bestDistance = dist;
          best = { x: x, y: y };
        }
      }
    }
    return best;
  }

  function lineWalkable(grid, a, b) {
    var d = distance(a, b);
    var steps = Math.max(1, Math.ceil(d / (CELL / 2)));
    for (var i = 0; i <= steps; i += 1) {
      var t = i / steps;
      var c = {
        x: clamp(Math.floor((a.x + (b.x - a.x) * t) / CELL), 0, grid.cols - 1),
        y: clamp(Math.floor((a.y + (b.y - a.y) * t) / CELL), 0, grid.rows - 1),
      };
      if (!cellWalkable(grid, c)) return false;
    }
    return true;
  }

  function findPath(grid, from, to) {
    var cols = grid.cols;
    var rows = grid.rows;
    var start = {
      x: clamp(Math.floor(from.x / CELL), 0, cols - 1),
      y: clamp(Math.floor(from.y / CELL), 0, rows - 1),
    };
    var goal = {
      x: clamp(Math.floor(to.x / CELL), 0, cols - 1),
      y: clamp(Math.floor(to.y / CELL), 0, rows - 1),
    };
    if (!cellWalkable(grid, goal)) goal = nearestWalkable(grid, goal);
    if (!goal) return [];
    if (!cellWalkable(grid, start)) {
      var snapped = nearestWalkable(grid, start);
      if (!snapped) return [];
      start = snapped;
    }

    var total = cols * rows;
    var g = new Float32Array(total);
    var f = new Float32Array(total);
    var came = new Int32Array(total);
    var closed = new Uint8Array(total);
    for (var i = 0; i < total; i += 1) {
      g[i] = Infinity;
      f[i] = Infinity;
      came[i] = -1;
    }
    var startIdx = start.y * cols + start.x;
    var goalIdx = goal.y * cols + goal.x;
    g[startIdx] = 0;
    f[startIdx] = Math.abs(start.x - goal.x) + Math.abs(start.y - goal.y);
    var open = new MinHeap();
    open.push({ i: startIdx, f: f[startIdx] });

    var found = false;
    while (open.size()) {
      var current = open.pop();
      if (closed[current.i]) continue;
      if (current.f > f[current.i] + 0.0001) continue;
      closed[current.i] = 1;
      if (current.i === goalIdx) {
        found = true;
        break;
      }
      var cx = current.i % cols;
      var cy = (current.i - cx) / cols;
      for (var dy = -1; dy <= 1; dy += 1) {
        for (var dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          var nx = cx + dx;
          var ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          var ni = ny * cols + nx;
          if (closed[ni] || grid.cells[ni] !== 1) continue;
          if (dx && dy && (!grid.cells[cy * cols + nx] || !grid.cells[ny * cols + cx])) continue;
          var cost = dx && dy ? 1.4142 : 1;
          var tentative = g[current.i] + cost;
          if (tentative >= g[ni]) continue;
          came[ni] = current.i;
          g[ni] = tentative;
          f[ni] = tentative + Math.abs(nx - goal.x) + Math.abs(ny - goal.y);
          open.push({ i: ni, f: f[ni] });
        }
      }
    }

    if (!found) return [];
    var indices = [];
    var walker = goalIdx;
    var guard = 0;
    while (walker !== -1 && walker !== startIdx && guard < 20000) {
      indices.push(walker);
      walker = came[walker];
      guard += 1;
    }
    indices.reverse();
    var points = indices.map(function (idx) {
      var x = idx % cols;
      var y = (idx - x) / cols;
      return { x: (x + 0.5) * CELL, y: (y + 0.5) * CELL };
    });
    if (!points.length) {
      return [{ x: (goal.x + 0.5) * CELL, y: (goal.y + 0.5) * CELL }];
    }

    // Smooth the grid path with line-of-sight tests.
    var smoothed = [];
    var anchor = { x: (start.x + 0.5) * CELL, y: (start.y + 0.5) * CELL };
    var cursor = 0;
    while (cursor < points.length) {
      var furthest = cursor;
      for (var j = points.length - 1; j >= cursor; j -= 1) {
        if (lineWalkable(grid, anchor, points[j])) {
          furthest = j;
          break;
        }
      }
      smoothed.push(points[furthest]);
      anchor = points[furthest];
      cursor = furthest + 1;
    }
    return smoothed;
  }

  /* ------------------------------------------------------------------ */
  /* Drawing helpers                                                    */
  /* ------------------------------------------------------------------ */

  function drawLimb(ctx, x1, y1, x2, y2, width) {
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawFigure(ctx, ch, x, y, dir, moving, phase) {
    var h = ch.height || 72;
    var w = Math.max(18, Math.round(h * 0.4));
    var outline = 'rgba(12, 10, 12, 0.85)';
    var skin = ch.skinColor || '#e2b48d';
    var shirt = ch.shirtColor || '#3f8ea8';
    var hair = ch.hairColor || '#2c1e17';

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, w * 0.55, Math.max(3, h * 0.055), 0, 0, Math.PI * 2);
    ctx.fill();

    var bob = moving ? Math.sin(phase * 2) * 1.2 : 0;
    var top = y - h + bob;
    var headR = h * 0.135;
    var headCY = top + headR + 1;
    var torsoTop = headCY + headR - 2;
    var torsoBottom = y - h * 0.3;
    var shoulderY = torsoTop + h * 0.05;
    var swing = moving ? Math.sin(phase) * h * 0.07 : 0;
    var armSwing = moving ? Math.sin(phase) * h * 0.05 : 0;

    ctx.fillStyle = '#2a2733';
    drawLimb(ctx, x - w * 0.2, torsoBottom, x - w * 0.2 + swing, y - 2, w * 0.22);
    drawLimb(ctx, x + w * 0.2, torsoBottom, x + w * 0.2 - swing, y - 2, w * 0.22);

    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.42, torsoTop + 3);
    ctx.quadraticCurveTo(x, torsoTop - 2, x + w * 0.42, torsoTop + 3);
    ctx.lineTo(x + w * 0.36, torsoBottom);
    ctx.lineTo(x - w * 0.36, torsoBottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(20, 16, 20, 0.5)';
    ctx.fillRect(x - w * 0.36, torsoBottom - 3, w * 0.72, 3);

    ctx.fillStyle = shirt;
    drawLimb(ctx, x - w * 0.4, shoulderY, x - w * 0.52, shoulderY + h * 0.22 + armSwing, w * 0.16);
    drawLimb(ctx, x + w * 0.4, shoulderY, x + w * 0.52, shoulderY + h * 0.22 - armSwing, w * 0.16);

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(x - w * 0.52, shoulderY + h * 0.23 + armSwing, w * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + w * 0.52, shoulderY + h * 0.23 - armSwing, w * 0.09, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillRect(x - w * 0.08, torsoTop - 3, w * 0.16, 5);

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(x, headCY, headR * 0.92, headR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.stroke();

    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(x, headCY - headR * 0.18, headR * 0.97, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    if (dir === 'left') ctx.fillRect(x - headR * 0.98, headCY - headR * 0.2, headR * 0.3, headR * 0.8);
    if (dir === 'right') ctx.fillRect(x + headR * 0.68, headCY - headR * 0.2, headR * 0.3, headR * 0.8);

    ctx.fillStyle = 'rgba(20, 14, 12, 0.9)';
    var eyeY = headCY + 1;
    if (dir === 'down') {
      ctx.fillRect(x - headR * 0.45, eyeY, 2, 2);
      ctx.fillRect(x + headR * 0.2, eyeY, 2, 2);
    } else if (dir === 'left') {
      ctx.fillRect(x - headR * 0.58, eyeY, 2, 2);
    } else if (dir === 'right') {
      ctx.fillRect(x + headR * 0.34, eyeY, 2, 2);
    }
    ctx.restore();
  }

  /*
   * Quest Forge icon set.
   * Every icon is authored on a 24x24 grid so the HUD, cursor, and menus stay
   * visually consistent at any display scale. Pass a paper colour to produce
   * the filled cursor treatment; leave it out for the HUD line treatment.
   */

  function iconPaint(ctx, color, opts) {
    var paper = (opts && opts.paper) || null;
    return { paper: paper, ink: paper ? opts.outline || color : color };
  }

  function drawFootprints(ctx, color, opts) {
    var paint = iconPaint(ctx, color, opts);
    function toe(x, y, rx, ry) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, -0.25, 0, Math.PI * 2);
      ctx.fillStyle = paint.paper || paint.ink;
      ctx.fill();
      if (paint.paper) {
        ctx.strokeStyle = paint.ink;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
    function footprint(x, y, rotation) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.beginPath();
      ctx.moveTo(-2.2, -4.6);
      ctx.bezierCurveTo(-3.6, -2.8, -3.4, 1.6, -2.6, 3.8);
      ctx.bezierCurveTo(-2.1, 5.2, -0.7, 5.9, 0.5, 5.7);
      ctx.bezierCurveTo(1.8, 5.5, 2.7, 4.4, 2.8, 2.7);
      ctx.bezierCurveTo(2.9, 0.1, 2.7, -3.1, 1.9, -4.7);
      ctx.bezierCurveTo(1.3, -5.8, -1.5, -5.9, -2.2, -4.6);
      ctx.closePath();
      ctx.fillStyle = paint.paper || paint.ink;
      ctx.fill();
      if (paint.paper) {
        ctx.strokeStyle = paint.ink;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      toe(-1.25, -6.15, 1.3, 1.1);
      toe(0.45, -6.75, 0.95, 0.95);
      toe(1.9, -6.05, 0.8, 0.8);
      toe(2.75, -5, 0.65, 0.65);
      ctx.restore();
    }
    footprint(7.4, 8.7, -0.22);
    footprint(15.7, 14.6, -0.22);
  }

  function drawEye(ctx, color, opts) {
    var paint = iconPaint(ctx, color, opts);
    ctx.beginPath();
    ctx.moveTo(2.1, 12);
    ctx.bezierCurveTo(5.1, 7.3, 8.3, 5.7, 12, 5.7);
    ctx.bezierCurveTo(15.7, 5.7, 18.9, 7.3, 21.9, 12);
    ctx.bezierCurveTo(18.9, 16.7, 15.7, 18.3, 12, 18.3);
    ctx.bezierCurveTo(8.3, 18.3, 5.1, 16.7, 2.1, 12);
    ctx.closePath();
    if (paint.paper) {
      ctx.fillStyle = paint.paper;
      ctx.fill();
    }
    ctx.strokeStyle = paint.ink;
    ctx.lineWidth = paint.paper ? 1.45 : 1.75;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(12, 12, 4.15, 0, Math.PI * 2);
    if (paint.paper) {
      ctx.fillStyle = paint.paper;
      ctx.fill();
    }
    ctx.strokeStyle = paint.ink;
    ctx.lineWidth = 1.35;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(12, 12, 1.85, 0, Math.PI * 2);
    ctx.fillStyle = paint.ink;
    ctx.fill();

    if (paint.paper) {
      ctx.beginPath();
      ctx.arc(10.7, 10.7, 0.8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  function drawHand(ctx, color, opts) {
    var paint = iconPaint(ctx, color, opts);
    var fingers = [
      [8.25, 14.6, 8.25, 6.5],
      [10.9, 14.1, 10.9, 4.4],
      [13.55, 14.1, 13.55, 5.3],
      [16.15, 15, 16.15, 8.3],
    ];
    function drawFingers() {
      ctx.beginPath();
      for (var f = 0; f < fingers.length; f += 1) {
        ctx.moveTo(fingers[f][0], fingers[f][1]);
        ctx.lineTo(fingers[f][2], fingers[f][3]);
      }
      ctx.moveTo(6.9, 16.9);
      ctx.lineTo(4.2, 12.8);
      ctx.stroke();
    }
    function palm() {
      roundRect(ctx, 6.4, 12.2, 11.2, 9.2, 4.4);
    }

    if (paint.paper) {
      ctx.strokeStyle = paint.ink;
      ctx.lineWidth = 6.6;
      drawFingers();

      palm();
      ctx.fillStyle = paint.paper;
      ctx.fill();
      ctx.strokeStyle = paint.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.strokeStyle = paint.paper;
      ctx.lineWidth = 3.7;
      drawFingers();

      palm();
      ctx.strokeStyle = paint.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(8.2, 20.9);
      ctx.lineTo(15.8, 20.9);
      ctx.strokeStyle = paint.ink;
      ctx.lineWidth = 1.35;
      ctx.stroke();

    } else {
      ctx.strokeStyle = paint.ink;
      ctx.lineWidth = 1.65;
      drawFingers();
      palm();
      ctx.stroke();
    }
  }

  function drawSpeechBubble(ctx, color, opts) {
    var paint = iconPaint(ctx, color, opts);
    ctx.beginPath();
    ctx.moveTo(5, 4.6);
    ctx.lineTo(19, 4.6);
    ctx.bezierCurveTo(20.7, 4.6, 21.9, 5.8, 21.9, 7.4);
    ctx.lineTo(21.9, 12.2);
    ctx.bezierCurveTo(21.9, 13.8, 20.7, 15, 19, 15);
    ctx.lineTo(13.3, 15);
    ctx.lineTo(8.2, 19.5);
    ctx.lineTo(8.6, 15);
    ctx.lineTo(5, 15);
    ctx.bezierCurveTo(3.3, 15, 2.1, 13.8, 2.1, 12.2);
    ctx.lineTo(2.1, 7.4);
    ctx.bezierCurveTo(2.1, 5.8, 3.3, 4.6, 5, 4.6);
    ctx.closePath();
    if (paint.paper) {
      ctx.fillStyle = paint.paper;
      ctx.fill();
    }
    ctx.strokeStyle = paint.ink;
    ctx.lineWidth = paint.paper ? 1.4 : 1.75;
    ctx.stroke();

    ctx.fillStyle = paint.ink;
    for (var d = 0; d < 3; d += 1) {
      ctx.beginPath();
      ctx.arc(8.2 + d * 3.8, 9.8, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBag(ctx, cx, cy, color, size, opts) {
    ctx.save();
    ctx.translate(cx, cy);
    var scale = (size || 18) / 24;
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    var paint = iconPaint(ctx, color, opts);
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.arc(12, 9.7, 4.2, Math.PI * 1.02, Math.PI * 1.98);
    ctx.strokeStyle = paint.ink;
    ctx.lineWidth = 1.55;
    ctx.stroke();

    roundRect(ctx, 3.9, 9.7, 16.2, 11.1, 3.3);
    if (paint.paper) {
      ctx.fillStyle = paint.paper;
      ctx.fill();
    }
    ctx.strokeStyle = paint.ink;
    ctx.lineWidth = paint.paper ? 1.45 : 1.7;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4.2, 12.7);
    ctx.quadraticCurveTo(12, 14.2, 19.8, 12.7);
    ctx.lineWidth = 1.15;
    ctx.stroke();

    roundRect(ctx, 9.9, 13.5, 4.2, 3.4, 1.1);
    ctx.strokeStyle = paint.ink;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(6.7, 17.3);
    ctx.lineTo(6.7, 19.1);
    ctx.moveTo(17.3, 17.3);
    ctx.lineTo(17.3, 19.1);
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  function drawMenuGlyph(ctx, cx, cy, color, size) {
    ctx.save();
    ctx.translate(cx, cy);
    var scale = (size || 18) / 24;
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(5, 7);
    ctx.lineTo(19, 7);
    ctx.moveTo(5, 12);
    ctx.lineTo(15, 12);
    ctx.moveTo(5, 17);
    ctx.lineTo(19, 17);
    ctx.stroke();
    ctx.restore();
  }

  function drawJournalGlyph(ctx, cx, cy, color, size) {
    ctx.save();
    ctx.translate(cx, cy);
    var scale = (size || 18) / 24;
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.55;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(12, 6.1);
    ctx.bezierCurveTo(9.7, 4.8, 6.6, 4.6, 4.2, 5.6);
    ctx.lineTo(4.2, 18.2);
    ctx.bezierCurveTo(6.5, 17.3, 9.7, 17.6, 12, 19);
    ctx.bezierCurveTo(14.3, 17.6, 17.5, 17.3, 19.8, 18.2);
    ctx.lineTo(19.8, 5.6);
    ctx.bezierCurveTo(17.4, 4.6, 14.3, 4.8, 12, 6.1);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, 6.1);
    ctx.lineTo(12, 19);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6.7, 8.4);
    ctx.lineTo(9.8, 9.1);
    ctx.moveTo(6.7, 11.7);
    ctx.lineTo(9.8, 12.4);
    ctx.moveTo(14.2, 9.1);
    ctx.lineTo(17.3, 8.4);
    ctx.moveTo(14.2, 12.4);
    ctx.lineTo(17.3, 11.7);
    ctx.stroke();
    ctx.restore();
  }

  function drawHelpGlyph(ctx, cx, cy, color, size) {
    ctx.save();
    ctx.translate(cx, cy);
    var scale = (size || 18) / 24;
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(12, 12, 9.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(9.2, 9.1);
    ctx.bezierCurveTo(9.2, 6.9, 10.4, 5.8, 12.1, 5.8);
    ctx.bezierCurveTo(14, 5.8, 15.2, 7, 15.2, 8.6);
    ctx.bezierCurveTo(15.2, 10.2, 14.3, 10.8, 13.1, 11.6);
    ctx.bezierCurveTo(12.2, 12.2, 12, 12.7, 12, 13.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(12, 17.1, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawModeIcon(ctx, mode, cx, cy, color, size, opts) {
    ctx.save();
    ctx.translate(cx, cy);
    var scale = (size || 19) / 24;
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (mode === 'walk') drawFootprints(ctx, color, opts);
    else if (mode === 'look') drawEye(ctx, color, opts);
    else if (mode === 'interact' || mode === 'use') drawHand(ctx, color, opts);
    else drawSpeechBubble(ctx, color, opts);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Game                                                               */
  /* ------------------------------------------------------------------ */

  function ensureActivityStyles() {
    if (typeof document === 'undefined' || document.getElementById('questforge-activity-styles')) return;
    var style = document.createElement('style');
    style.id = 'questforge-activity-styles';
    style.textContent = [
      '.qf-activity-backdrop{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:rgba(3,5,9,.82);backdrop-filter:blur(3px);font-family:"Segoe UI",system-ui,-apple-system,sans-serif;color:#e6edf3;}',
      '.qf-activity-panel{width:min(560px,100%);max-height:calc(100vh - 48px);overflow:auto;box-sizing:border-box;padding:20px;border:1px solid rgba(240,180,41,.4);border-radius:12px;background:linear-gradient(180deg,#0d1622,#070c13);box-shadow:0 24px 90px rgba(0,0,0,.8);}',
      '.qf-activity-panel.is-fullscreen{width:min(960px,100%);min-height:min(640px,calc(100vh - 48px));}',
      '.qf-activity-head{display:flex;align-items:flex-start;gap:12px;margin-bottom:6px;}',
      '.qf-activity-title{margin:0;color:#f0b429;font-size:22px;line-height:1.2;flex:1;}',
      '.qf-activity-kicker{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.45);margin-bottom:3px;}',
      '.qf-activity-copy{margin:0 0 14px;color:rgba(238,243,248,.8);font-size:13px;line-height:1.5;white-space:pre-wrap;}',
      '.qf-activity-close{appearance:none;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);color:#cbd5e1;border-radius:6px;width:28px;height:28px;cursor:pointer;font-size:15px;line-height:1;}',
      '.qf-activity-close:hover{border-color:rgba(255,255,255,.4);color:#fff;}',
      '.qf-activity-widget{display:flex;flex-direction:column;gap:7px;margin:12px 0;padding:12px;border:1px solid rgba(255,255,255,.1);border-radius:9px;background:rgba(255,255,255,.025);}',
      '.qf-activity-label{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.58);}',
      '.qf-activity-input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid rgba(255,255,255,.18);border-radius:7px;background:#060b12;color:#f1f5f9;font:15px "Segoe UI",system-ui,sans-serif;outline:none;}',
      '.qf-activity-input:focus{border-color:#f0b429;box-shadow:0 0 0 2px rgba(240,180,41,.16);}',
      '.qf-activity-buttons{display:flex;flex-wrap:wrap;gap:7px;}',
      '.qf-activity-choice{appearance:none;border:1px solid rgba(255,255,255,.15);border-radius:7px;background:rgba(255,255,255,.05);color:#e6edf3;padding:9px 12px;font:13px "Segoe UI",system-ui,sans-serif;cursor:pointer;}',
      '.qf-activity-choice:hover{border-color:rgba(240,180,41,.55);}',
      '.qf-activity-choice.is-selected{border-color:#f0b429;background:rgba(240,180,41,.2);color:#fff4d6;}',
      '.qf-activity-grid{display:grid;grid-template-columns:repeat(var(--qf-cols,3),minmax(0,1fr));gap:7px;}',
      '.qf-activity-cell{appearance:none;min-height:46px;border:1px solid rgba(255,255,255,.15);border-radius:7px;background:rgba(255,255,255,.04);color:#dbe4ee;font:13px "Segoe UI",system-ui,sans-serif;cursor:pointer;padding:8px;}',
      '.qf-activity-cell:hover{border-color:rgba(240,180,41,.5);}',
      '.qf-activity-cell.is-selected{border-color:#4fd1c5;background:rgba(79,209,197,.18);color:#eafffc;}',
      '.qf-activity-feedback{margin:10px 0;padding:9px 11px;border-radius:7px;font-size:12px;line-height:1.4;}',
      '.qf-activity-feedback.is-success{border:1px solid rgba(79,209,197,.4);background:rgba(79,209,197,.1);color:#9df5e9;}',
      '.qf-activity-feedback.is-failure{border:1px solid rgba(248,113,113,.35);background:rgba(248,113,113,.08);color:#fecaca;}',
      '.qf-activity-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.1);}',
      '.qf-activity-meta{font-size:11px;color:rgba(255,255,255,.45);}',
      '.qf-activity-actions{display:flex;gap:8px;}',
      '.qf-activity-primary,.qf-activity-secondary{appearance:none;border-radius:7px;padding:9px 15px;font:600 12px "Segoe UI",system-ui,sans-serif;cursor:pointer;}',
      '.qf-activity-primary{border:1px solid rgba(240,180,41,.7);background:#f0b429;color:#1a1206;}',
      '.qf-activity-primary:hover{background:#ffd166;}',
      '.qf-activity-secondary{border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);color:#dbe4ee;}',
      '.qf-activity-secondary:hover{border-color:rgba(255,255,255,.4);color:#fff;}',
      '.qf-card-stats{display:flex;gap:12px;align-items:center;margin:6px 0 12px;font-size:12px;color:rgba(255,255,255,.7);}',
      '.qf-card-stats strong{color:#f0b429;font-size:15px;}',
      '.qf-card-hand{display:grid;grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:8px;margin:12px 0;}',
      '.qf-card{appearance:none;position:relative;min-height:108px;box-sizing:border-box;padding:9px;border:2px solid rgba(255,255,255,.16);border-radius:8px;background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(255,255,255,.025));color:#eef3f8;cursor:pointer;text-align:left;transition:transform .12s ease,border-color .12s ease,background .12s ease;}',
      '.qf-card.has-art{padding:0;overflow:hidden;display:flex;flex-direction:column;min-height:0;}',
      '.qf-card.has-art .qf-card-art{width:100%;aspect-ratio:2/3;background-size:cover;background-position:center;border-bottom:1px solid rgba(255,255,255,.12);}',
      '.qf-card.has-art .qf-card-suit{padding:7px 8px 0;font-size:8px;}',
      '.qf-card.has-art .qf-card-label{padding:0 8px;font-size:14px;}',
      '.qf-card.has-art .qf-card-value{position:static;padding:2px 8px 13px;font-size:9px;line-height:1.25;}',
      '.qf-card.has-art .qf-adv-reversed{top:6px;bottom:auto;left:6px;background:rgba(10,8,20,.72);}',
      '.qf-card:hover{border-color:var(--qf-card-color,#f0b429);transform:translateY(-2px);}',
      '.qf-card.is-selected{border-color:var(--qf-card-color,#f0b429);background:linear-gradient(160deg,var(--qf-card-color,#f0b429),rgba(255,255,255,.08));box-shadow:0 0 0 2px rgba(240,180,41,.25);transform:translateY(-3px);}',
      '.qf-card.is-selected .qf-card-label,.qf-card.is-selected .qf-card-suit,.qf-card.is-selected .qf-card-value{color:#111820;}',
      '.qf-card-suit{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.5);}',
      '.qf-card-label{font-size:17px;font-weight:700;line-height:1.15;margin-top:4px;color:var(--qf-card-color,#f0b429);}',
      '.qf-card-value{position:absolute;right:8px;bottom:7px;font-size:10px;color:rgba(255,255,255,.4);}',
      '.qf-card-rules{display:flex;flex-direction:column;gap:5px;margin:10px 0 2px;}',
      '.qf-card-rule{display:flex;justify-content:space-between;gap:10px;padding:7px 9px;border:1px solid rgba(255,255,255,.08);border-radius:6px;background:rgba(255,255,255,.025);font-size:11px;line-height:1.35;}',
      '.qf-card-rule small{color:rgba(255,255,255,.48);}',
      '.qf-card-rule-points{flex:0 0 auto;color:#f0b429;font-weight:700;}',
      '.qf-adv-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0 6px;}',
      '.qf-adv-stat{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border:1px solid rgba(255,255,255,.1);border-radius:7px;background:rgba(255,255,255,.035);font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.5);}',
      '.qf-adv-stat strong{font-size:17px;letter-spacing:0;text-transform:none;color:#f1f5f9;}',
      '.qf-adv-stat.is-health strong{color:#9df5e9;}',
      '.qf-adv-stat.is-energy strong{color:#f0b429;}',
      '.qf-adv-stat.is-shadow strong{color:#c4a7ff;}',
      '.qf-adv-stat.is-ward strong{color:#9db4ff;}',
      '.qf-adv-stat.is-danger strong{color:#fca5a5;}',
      '.qf-adv-meter{height:6px;overflow:hidden;border-radius:999px;background:rgba(255,255,255,.08);margin:0 0 9px;}',
      '.qf-adv-meter span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#7c5cff,#c4a7ff);transition:width .2s ease;}',
      '.qf-adv-meter.is-resolve span{background:linear-gradient(90deg,#f0b429,#ffd166);}',
      '.qf-adv-encounter{margin:12px 0;padding:14px;border:1px solid rgba(240,180,41,.28);border-radius:10px;background:linear-gradient(140deg,rgba(240,180,41,.08),rgba(124,92,255,.08));}',
      '.qf-adv-encounter h3{margin:2px 0 6px;color:#f0b429;font-size:20px;}',
      '.qf-adv-encounter p{margin:0 0 9px;color:rgba(238,243,248,.78);font-size:13px;line-height:1.45;}',
      '.qf-adv-encounter-meta{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:7px;font-size:11px;color:rgba(255,255,255,.6);}',
      '.qf-adv-log{display:flex;flex-direction:column;gap:3px;margin:8px 0;padding:9px 11px;border-left:2px solid rgba(196,167,255,.45);background:rgba(255,255,255,.025);font-size:11px;line-height:1.4;color:rgba(238,243,248,.66);}',
      '.qf-card.is-reversed{border-color:rgba(196,167,255,.7);background:linear-gradient(160deg,rgba(124,92,255,.2),rgba(255,255,255,.025));}',
      '.qf-card.is-unaffordable{opacity:.55;}',
      '.qf-adv-reversed{position:absolute;left:7px;bottom:7px;padding:1px 4px;border:1px solid rgba(196,167,255,.5);border-radius:3px;font-size:8px;letter-spacing:.14em;text-transform:uppercase;color:#d8c8ff;}',
      '.qf-mystery-board{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0;}',
      '.qf-mystery-category{padding:10px;border:1px solid rgba(255,255,255,.12);border-radius:10px;background:rgba(255,255,255,.025);}',
      '.qf-mystery-category.is-active{border-color:rgba(240,180,41,.55);background:rgba(240,180,41,.05);}',
      '.qf-mystery-category-head{appearance:none;display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:0 0 8px;border:0;background:transparent;color:#f0b429;font:700 13px "Segoe UI",system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;text-align:left;}',
      '.qf-mystery-category-head small{font-size:9px;font-weight:400;letter-spacing:.08em;color:rgba(255,255,255,.4);}',
      '.qf-mystery-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}',
      '.qf-mystery-card{appearance:none;position:relative;min-height:46px;padding:8px 9px;border:1px solid rgba(255,255,255,.15);border-radius:7px;background:rgba(255,255,255,.04);color:#e6edf3;font:12px "Segoe UI",system-ui,sans-serif;text-align:left;cursor:pointer;}',
      '.qf-mystery-card:hover{border-color:rgba(240,180,41,.55);}',
      '.qf-mystery-card span{display:block;line-height:1.25;}',
      '.qf-mystery-card small{display:block;margin-top:3px;font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.45);}',
      '.qf-mystery-card.is-selected{border-color:#f0b429;background:rgba(240,180,41,.18);box-shadow:0 0 0 1px rgba(240,180,41,.25);}',
      '.qf-mystery-card.is-selected small{color:#ffe6a8;}',
      '.qf-mystery-card.is-truth{border-color:rgba(79,209,197,.7);}',
      '.qf-mystery-card.is-truth small{color:#9df5e9;}',
      '.qf-mystery-card.is-eliminated{opacity:.38;text-decoration:line-through;cursor:not-allowed;}',
      '.qf-mystery-abilities{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:7px;margin:7px 0 10px;}',
      '.qf-mystery-ability{appearance:none;padding:9px 10px;border:1px solid rgba(196,167,255,.3);border-radius:7px;background:rgba(124,92,255,.08);color:#e6edf3;text-align:left;cursor:pointer;}',
      '.qf-mystery-ability:hover{border-color:rgba(196,167,255,.7);}',
      '.qf-mystery-ability strong{display:block;font-size:12px;color:#d8c8ff;}',
      '.qf-mystery-ability span{display:block;margin-top:3px;font-size:10px;line-height:1.35;color:rgba(255,255,255,.55);}',
      '.qf-mystery-ability.is-used{opacity:.42;cursor:default;}',
      '@media(max-width:560px){.qf-activity-backdrop{padding:10px}.qf-activity-panel{padding:15px;max-height:calc(100vh - 20px)}.qf-activity-title{font-size:18px}.qf-activity-footer{align-items:stretch;flex-direction:column}.qf-activity-actions{justify-content:flex-end}.qf-card-hand{grid-template-columns:repeat(auto-fill,minmax(68px,1fr))}.qf-mystery-board{grid-template-columns:1fr}.qf-mystery-options{grid-template-columns:1fr}}'
    ].join('');
    document.head.appendChild(style);
  }

  function drawQuestGlyph(ctx, cx, cy, color, size) {
    ctx.save();
    ctx.translate(cx, cy);
    var scale = (size || 18) / 24;
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.lineTo(6, 20);
    ctx.moveTo(6, 5);
    ctx.bezierCurveTo(9, 3.5, 12, 3.5, 15, 5);
    ctx.bezierCurveTo(17, 6, 18.5, 6, 20, 5.4);
    ctx.lineTo(20, 13.5);
    ctx.bezierCurveTo(18, 14.2, 16, 14.1, 14, 13);
    ctx.bezierCurveTo(11, 11.5, 8.5, 11.5, 6, 13);
    ctx.stroke();
    ctx.restore();
  }

  function resolveProjectAssets(project) {
    if (!project || !Array.isArray(project.assets) || !project.assets.length) return project;
    var assets = {};
    for (var i = 0; i < project.assets.length; i += 1) {
      var asset = project.assets[i];
      if (asset && asset.id && typeof asset.data === 'string') assets[asset.id] = asset.data;
    }
    var copy = typeof structuredClone === 'function' ? structuredClone(project) : JSON.parse(JSON.stringify(project));
    var resolve = function (value) {
      if (typeof value !== 'string' || value.indexOf('asset:') !== 0) return value;
      var id = value.slice(6);
      return Object.prototype.hasOwnProperty.call(assets, id) ? assets[id] : null;
    };
    if (copy.titleScreen) copy.titleScreen.background = resolve(copy.titleScreen.background);
    if (copy.cursors) {
      Object.keys(copy.cursors).forEach(function (key) {
        copy.cursors[key] = resolve(copy.cursors[key]);
      });
    }
    for (var r = 0; r < copy.rooms.length; r += 1) {
      copy.rooms[r].background = resolve(copy.rooms[r].background);
    }
    for (var c = 0; c < copy.characters.length; c += 1) {
      var character = copy.characters[c];
      character.portrait = resolve(character.portrait);
      character.spriteSheet = resolve(character.spriteSheet);
      if (character.sprites) {
        Object.keys(character.sprites).forEach(function (direction) {
          var set = character.sprites[direction];
          if (!set) return;
          set.idle = resolve(set.idle);
          set.walk = (set.walk || []).map(resolve);
        });
      }
      for (var a = 0; a < (character.animations || []).length; a += 1) {
        character.animations[a].frames = (character.animations[a].frames || []).map(resolve);
      }
    }
    for (var item = 0; item < copy.items.length; item += 1) {
      copy.items[item].icon = resolve(copy.items[item].icon);
    }
    return copy;
  }

  function Game(canvas, project, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.project = resolveProjectAssets(project);
    this.options = options || {};
    this.W = project.resolution.width;
    this.H = project.resolution.height;
    this.playerChar = this.project.characters.filter(function (c) { return c.isPlayer; })[0] || this.project.characters[0];
    this.scale = 1;
    this.dpr = 1;
    this.images = {};
    this.flags = {};
    this.inv = {};
    this.score = 0;
    this.used = {};
    this.variables = {};
    this.journal = {};
    this.quests = {};
    this.solvedActivities = {};
    this.dialogueHistory = [];
    this.journalOpen = false;
    this.historyOpen = false;
    this.questsOpen = false;
    this.activity = null;
    this.activityResolve = null;
    this.activityEl = null;
    this.invVisible = true;
    this.mode = 'walk';
    this.selectedItem = null;
    this.path = [];
    this.walkResolve = null;
    this.acting = false;
    this.token = 0;
    this.speech = null;
    this.dialogue = null;
    this.currentTopics = [];
    this.ending = null;
    this.helpOpen = false;
    this.toasts = [];
    this.mouse = { x: 0, y: 0, inside: false };
    this.hover = null;
    this.actorHeads = {};
    this.room = null;
    this.grid = null;
    this.npcs = [];
    this.player = { x: 0, y: 0, dir: 'down', moving: false, phase: 0 };
    this.clickFx = null;
    this.fadeAnim = null;
    this.overlayAlpha = 0;
    this.fadeResolve = null;
    this.lastTs = now();
    this.destroyed = false;
    this.ui = {
      modeRects: [],
      invRects: [],
      dialogRects: [],
      helpRect: null,
      endRects: [],
      titleRects: [],
      menuRects: [],
      saveRects: [],
      choiceRects: [],
      scoreRect: null,
      menuRect: null,
      invButtonRect: null,
      journalRect: null,
      journalCloseRect: null,
      journalPanelRect: null,
      historyCloseRect: null,
      historyPanelRect: null,
      questRect: null,
      questCloseRect: null,
      questPanelRect: null,
    };
    this.dock = null;
    this.shell = null;
    this.stage = null;
    this.dockVisible = false;
    this.dockKey = '';
    this.dockTextEl = null;
    this.dockContinueEl = null;
    this.loopBound = this.loop.bind(this);
    this.screen = options && options.skipTitle ? 'game' : 'title';
    this.pauseOpen = false;
    this.savePanel = null;
    this.saveSlotMode = 'save';
    this.savesKey = 'questforge.player.' + String(project.name || 'adventure').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    this.saves = this.readSaves();
    this.choice = null;
    this.choiceResolve = null;
    this.camera = { x: 0, y: 0 };
    this.roomW = this.W;
    this.roomH = this.H;
    this.shakeAnim = null;
    this.wipeAnim = null;
    this.debug = !!(options && options.debug);
    this.audioUnlocked = false;
    this.reducedMotion = !!project.reducedMotion;
    this.musicEl = null;
    this.ambienceEl = null;
    this.musicId = null;
    this.ambienceId = null;
    this.musicVolume = 0.55;
    this.sfxVolume = 0.8;
    this.audioEnabled = true;
    this.footstepClock = 0;
    this.player.anim = null;
    this.npcWanderClock = 0;
    try {
      var prefs = JSON.parse(localStorage.getItem('questforge.prefs') || '{}');
      if (typeof prefs.musicVolume === 'number') this.musicVolume = clamp(prefs.musicVolume, 0, 1);
      if (typeof prefs.sfxVolume === 'number') this.sfxVolume = clamp(prefs.sfxVolume, 0, 1);
      if (typeof prefs.audioEnabled === 'boolean') this.audioEnabled = prefs.audioEnabled;
    } catch (err) { /* preferences are optional */ }

    for (var i = 0; i < project.items.length; i += 1) {
      if (project.items[i].startInInventory) this.inv[project.items[i].id] = true;
    }
    this.variables = this.initialVariables();
    this.journal = this.initialJournal();
    this.quests = this.initialQuests();

    this.createDock();
    this.bindEvents();
    this.resize();
    this.loadRoom((options && options.startRoomId) || project.startRoomId, null, true);
    if (this.screen === 'title') this.stopAudio();

    var self = this;
    this.raf = requestAnimationFrame(this.loopBound);
    if (typeof ResizeObserver !== 'undefined' && this.stage) {
      this.resizeObserver = new ResizeObserver(function () {
        self.resize();
      });
      this.resizeObserver.observe(this.stage);
    }
    this.resizeTimer = setTimeout(function () {
      self.resize();
    }, 40);
  }

  Game.prototype.bindEvents = function () {
    var self = this;
    this.onPointerMove = function (e) {
      var p = self.toGame(e);
      self.mouse.x = p.x;
      self.mouse.y = p.y;
      self.mouse.inside = p.x >= 0 && p.y >= 0 && p.x <= self.W && p.y <= self.H;
    };
    this.onPointerDown = function (e) {
      if (e.button !== 0 && e.button !== 2) return;
      e.preventDefault();
      self.unlockAudio();
      var p = self.toGame(e);
      self.mouse.x = p.x;
      self.mouse.y = p.y;
      self.mouse.inside = true;
      if (e.button === 2) {
        if (self.screen === 'game' && !self.pauseOpen && !self.choice) self.cycleMode();
      } else {
        self.handleClick(p);
      }
    };
    this.onContext = function (e) {
      e.preventDefault();
    };
    this.onPointerLeave = function () {
      self.mouse.inside = false;
    };
    this.onKeyDown = function (e) {
      if (self.activity) {
        if (e.key === 'Escape') self.cancelActivity();
        return;
      }
      if (e.key === '1') {
        self.setMode('walk');
      } else if (e.key === '2') {
        self.setMode('look');
      } else if (e.key === '3') {
        self.setMode('interact');
      } else if (e.key === '4') {
        self.setMode('talk');
      } else if (e.key === 'Tab' || e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        self.toggleInventory();
      } else if (e.key === 'h' || e.key === 'H' || e.key === '?') {
        self.helpOpen = !self.helpOpen;
      } else if ((e.key === 'j' || e.key === 'J') && self.screen === 'game' && !self.ending && !self.dialogue && !self.choice && !self.speech) {
        self.journalOpen = !self.journalOpen;
        self.historyOpen = false;
        self.questsOpen = false;
        self.pauseOpen = false;
        self.helpOpen = false;
        self.savePanel = null;
      } else if ((e.key === 'l' || e.key === 'L') && self.screen === 'game' && !self.ending && !self.dialogue && !self.choice && !self.speech) {
        self.historyOpen = !self.historyOpen;
        self.journalOpen = false;
        self.questsOpen = false;
        self.pauseOpen = false;
        self.helpOpen = false;
        self.savePanel = null;
      } else if ((e.key === 'q' || e.key === 'Q') && self.screen === 'game' && !self.ending && !self.dialogue && !self.choice && !self.speech) {
        self.questsOpen = !self.questsOpen;
        self.journalOpen = false;
        self.historyOpen = false;
        self.pauseOpen = false;
        self.helpOpen = false;
        self.savePanel = null;
      } else if (e.key === 'Escape') {
        if (self.questsOpen) self.questsOpen = false;
        else if (self.journalOpen) self.journalOpen = false;
        else if (self.historyOpen) self.historyOpen = false;
        else if (self.savePanel) self.savePanel = null;
        else if (self.pauseOpen) self.pauseOpen = false;
        else if (self.helpOpen) self.helpOpen = false;
        else if (self.choice) { /* choices require a selection */ }
        else if (self.dialogue) self.closeDialogue();
        else if (self.screen === 'game' && !self.ending) self.pauseOpen = true;
      } else if ((e.key === 'r' || e.key === 'R') && self.ending) {
        self.restart();
      } else if ((e.key === 'Enter' || e.key === ' ') && self.ending) {
        e.preventDefault();
        self.restart();
      } else if (e.key === ' ' && self.speech) {
        e.preventDefault();
        self.skipSpeech();
      } else if ((e.key === 'm' || e.key === 'M') && self.screen === 'game' && !self.ending) {
        self.pauseOpen = !self.pauseOpen;
        self.savePanel = null;
      } else if (e.key === 'F5' && self.screen === 'game') {
        e.preventDefault();
        self.saveToSlot(0);
      } else if (e.key === 'F9' && self.screen === 'game') {
        e.preventDefault();
        self.loadFromSlot(0);
      }
    };
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('contextmenu', this.onContext);
    global.addEventListener('keydown', this.onKeyDown);
    this.canvas.style.cursor = 'none';
    this.canvas.style.imageRendering = 'pixelated';
    this.canvas.style.touchAction = 'none';
    this.canvas.setAttribute('tabindex', '0');
  };

  Game.prototype.createDock = function () {
    if (this.dock || typeof document === 'undefined') return;
    ensureDockStyles();
    var self = this;
    var parent = this.canvas.parentElement || document.body;
    this.stage = parent;
    var shell = document.createElement('div');
    shell.className = 'qf-shell';
    parent.insertBefore(shell, this.canvas);
    shell.appendChild(this.canvas);
    var dock = document.createElement('div');
    dock.className = 'qf-dock';
    dock.setAttribute('role', 'region');
    dock.setAttribute('aria-label', 'Game text and inventory');
    shell.appendChild(dock);
    this.shell = shell;
    this.dock = dock;
    this.dockVisible = this.screen === 'game' && !this.ending;
    dock.hidden = !this.dockVisible;
    this.onDockClick = function (event) {
      self.handleDockClick(event);
    };
    dock.addEventListener('click', this.onDockClick);
  };

  Game.prototype.toggleInventory = function () {
    this.invVisible = !this.invVisible;
  };

  Game.prototype.destroy = function () {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.resizeTimer);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('contextmenu', this.onContext);
    global.removeEventListener('keydown', this.onKeyDown);
    if (this.dock && this.onDockClick) this.dock.removeEventListener('click', this.onDockClick);
    if (this.shell && this.shell.parentElement) {
      this.shell.parentElement.insertBefore(this.canvas, this.shell);
      this.shell.remove();
    }
    this.dock = null;
    this.shell = null;
    this.canvas.style.cursor = '';
    this.stopAudio();
    if (this.walkResolve) this.walkResolve();
  };

  Game.prototype.resize = function () {
    if (this.destroyed) return;
    var parent = (document.fullscreenElement === this.shell ? this.shell : this.stage) || document.body;
    var rect = parent.getBoundingClientRect();
    var reserve = this.dockVisible ? DOCK_HEIGHT + 4 : 0;
    var availW = Math.max(240, (rect.width || this.W) - 24);
    var availH = Math.max(160, (rect.height || this.H) - 24 - reserve);
    var scale = Math.min(availW / this.W, availH / this.H);
    if (scale >= 2) scale = Math.floor(scale * 2) / 2;
    scale = Math.max(0.4, scale);
    var dpr = Math.min(2, global.devicePixelRatio || 1);
    this.scale = scale;
    this.dpr = dpr;
    this.canvas.width = Math.round(this.W * scale * dpr);
    this.canvas.height = Math.round(this.H * scale * dpr);
    this.canvas.style.width = Math.round(this.W * scale) + 'px';
    this.canvas.style.height = Math.round(this.H * scale) + 'px';
    if (this.dock) this.dock.style.width = this.canvas.style.width;
  };

  Game.prototype.toGame = function (e) {
    var rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.W,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.H,
    };
  };

  Game.prototype.image = function (src) {
    if (!src) return null;
    var entry = this.images[src];
    if (!entry) {
      entry = { img: new Image(), ready: false };
      var self = this;
      entry.img.onload = function () {
        entry.ready = true;
      };
      entry.img.onerror = function () {
        entry.ready = false;
      };
      entry.img.src = src;
      this.images[src] = entry;
    }
    return entry;
  };

  Game.prototype.loop = function (ts) {
    if (this.destroyed) return;
    var dt = Math.min(0.06, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    try {
      this.update(dt);
      this.render();
    } catch (err) {
      if (!this.errorLogged) {
        this.errorLogged = true;
        if (typeof console !== 'undefined') console.error('[Quest Forge]', err);
      }
    }
    this.raf = requestAnimationFrame(this.loopBound);
  };

  Game.prototype.update = function (dt) {
    var t = now();
    if (this.shakeAnim && t - this.shakeAnim.start >= this.shakeAnim.ms) this.shakeAnim = null;
    if (this.fadeAnim) {
      var anim = this.fadeAnim;
      var p = clamp((t - anim.start) / anim.ms, 0, 1);
      this.overlayAlpha = anim.from + (anim.to - anim.from) * easeOut(p);
      if (p >= 1) {
        this.overlayAlpha = anim.to;
        this.fadeAnim = null;
        if (this.fadeResolve) {
          var resolve = this.fadeResolve;
          this.fadeResolve = null;
          resolve();
        }
      }
    }
    if (this.speech) {
      if (this.speech.full && this.project.autoAdvance && t - this.speech.start >= this.speech.duration) {
        this.skipSpeech();
      } else if (!this.speech.full && this.speech.text) {
        var speed = Number(this.project.textSpeed);
        if (speed > 0 && t - this.speech.start >= (this.speech.text.length / speed) * 1000) {
          this.speech.full = true;
          this.speech.fullAt = t;
        }
      }
    }
    if (this.player.anim && this.animationExpired(this.playerChar, this.player.anim, t)) this.player.anim = null;
    if (this.screen === 'game' && !this.ending && !this.pauseOpen) {
      // Scripted walks must keep running during conversations, otherwise an
      // NPC move action waits on a path that can never advance.
      if (!this.choice && !this.helpOpen && (!this.dialogue || this.acting)) this.updateMovement(dt);
      this.updateNpcs(dt);
    }
    if (this.screen === 'game') this.updateCamera();
    this.toasts = this.toasts.filter(function (toast) {
      return t - toast.start < toast.duration;
    });
    if (this.clickFx && t - this.clickFx.start > 520) this.clickFx = null;
    if (this.screen === 'game' && !this.ending && !this.helpOpen && !this.pauseOpen && !this.dialogue) {
      this.hover = this.pickTarget(this.mouse);
      if (this.hover && this.isOverHud(this.mouse)) this.hover = null;
    } else {
      this.hover = null;
    }
  };

  Game.prototype.updateNpcs = function (dt) {
    for (var i = 0; i < this.npcs.length; i += 1) {
      var npc = this.npcs[i];
      if (npc.anim && this.animationExpired(npc.ch, npc.anim, now())) npc.anim = null;
      if (npc.path && npc.path.length) {
        var target = npc.path[0];
        var dx = target.x - npc.x;
        var dy = target.y - npc.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var step = (this.project.walkSpeed || 110) * 0.75 * dt;
        if (dist <= step || dist < 0.6) {
          npc.x = target.x;
          npc.y = target.y;
          npc.path.shift();
          if (!npc.path.length) {
            npc.moving = false;
            if (npc.walkResolve) {
              var resolve = npc.walkResolve;
              npc.walkResolve = null;
              resolve();
            }
          }
        } else {
          npc.x += (dx / dist) * step;
          npc.y += (dy / dist) * step;
          npc.moving = true;
          npc.phase += dt * 9;
          if (Math.abs(dx) > Math.abs(dy)) npc.dir = dx > 0 ? 'right' : 'left';
          else npc.dir = dy > 0 ? 'down' : 'up';
        }
      } else {
        npc.moving = false;
        if (npc.ch.wander && !this.dialogue && !this.ending && !this.acting && !this.pauseOpen && !this.helpOpen && !this.choice) {
          npc.wanderTimer = (npc.wanderTimer || 0) - dt;
          if (npc.wanderTimer <= 0) {
            npc.wanderTimer = 2 + Math.random() * 4;
            var radius = Math.max(8, Number(npc.ch.wanderRadius) || 60);
            var wx = clamp(npc.home.x + (Math.random() * 2 - 1) * radius, 8, this.roomW - 8);
            var wy = clamp(npc.home.y + (Math.random() * 2 - 1) * radius, 8, this.roomH - 8);
            var path = findPath(this.grid, { x: npc.x, y: npc.y }, { x: wx, y: wy });
            if (path.length) npc.path = path;
          }
        }
      }
    }
  };

  Game.prototype.animationExpired = function (ch, anim, t) {
    if (!anim) return true;
    var found = (ch.animations || []).filter(function (item) { return item.id === anim.id; })[0];
    if (!found || !found.frames.length) return true;
    var duration = (found.frames.length / Math.max(1, found.fps)) * 1000;
    return !found.loop && t - anim.start >= duration;
  };

  Game.prototype.animationFrame = function (ch, anim) {
    if (!anim) return null;
    var found = (ch.animations || []).filter(function (item) { return item.id === anim.id; })[0];
    if (!found || !found.frames.length) return null;
    var index = Math.floor(((now() - anim.start) / 1000) * found.fps);
    if (found.loop) index %= found.frames.length;
    else index = Math.min(found.frames.length - 1, index);
    return this.image(found.frames[index]);
  };

  Game.prototype.setActorAnimation = function (characterId, animationId, wait) {
    var actor = characterId === this.playerChar.id ? this.player : this.npcs.filter(function (npc) { return npc.ch.id === characterId; })[0];
    var ch = characterId === this.playerChar.id ? this.playerChar : actor && actor.ch;
    if (!actor || !ch) return Promise.resolve();
    var animation = (ch.animations || []).filter(function (item) { return item.id === animationId; })[0];
    actor.anim = animationId ? { id: animationId, start: now() } : null;
    if (!wait || !animation || !animation.frames.length || animation.loop) return Promise.resolve();
    return this.delay((animation.frames.length / Math.max(1, animation.fps)) * 1000);
  };

  Game.prototype.walkActorTo = function (characterId, point) {
    var self = this;
    if (!point) return Promise.resolve();
    if (this.playerChar && characterId === this.playerChar.id) return this.walkTo(point);
    var npc = this.npcs.filter(function (item) { return item.ch.id === characterId; })[0];
    if (!npc) return Promise.resolve();
    var path = findPath(this.grid, { x: npc.x, y: npc.y }, point);
    if (!path.length) return Promise.resolve();
    if (npc.walkResolve) {
      var previous = npc.walkResolve;
      npc.walkResolve = null;
      previous();
    }
    npc.home = { x: npc.x, y: npc.y };
    npc.path = path;
    return new Promise(function (resolve) { npc.walkResolve = resolve; });
  };

  Game.prototype.isOverHud = function (p) {
    if (this.ui.scoreRect && contains(this.ui.scoreRect, p)) return true;
    if (this.ui.questRect && contains(this.ui.questRect, p)) return true;
    if (this.ui.journalRect && contains(this.ui.journalRect, p)) return true;
    if (this.ui.menuRect && contains(this.ui.menuRect, p)) return true;
    if (this.ui.helpRect && contains(this.ui.helpRect, p)) return true;
    if (this.ui.invButtonRect && contains(this.ui.invButtonRect, p)) return true;
    for (var i = 0; i < this.ui.modeRects.length; i += 1) {
      if (contains(this.ui.modeRects[i], p)) return true;
    }
    return false;
  };

  Game.prototype.haveInventory = function () {
    for (var key in this.inv) {
      if (Object.prototype.hasOwnProperty.call(this.inv, key)) return true;
    }
    return false;
  };

  Game.prototype.inventoryIds = function () {
    var self = this;
    return this.project.items
      .filter(function (item) {
        return self.inv[item.id];
      })
      .map(function (item) {
        return item.id;
      });
  };

  Game.prototype.getItem = function (id) {
    return this.project.items.filter(function (item) {
      return item.id === id;
    })[0] || null;
  };

  Game.prototype.getCharacter = function (id) {
    return this.project.characters.filter(function (c) {
      return c.id === id;
    })[0] || null;
  };

  Game.prototype.readSaves = function () {
    try {
      var raw = localStorage.getItem(this.savesKey);
      var parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [null, null, null];
      return [parsed[0] || null, parsed[1] || null, parsed[2] || null];
    } catch (err) {
      return [null, null, null];
    }
  };

  Game.prototype.writeSaves = function () {
    try {
      localStorage.setItem(this.savesKey, JSON.stringify(this.saves));
    } catch (err) {
      this.toast('This browser could not store the save', '#fca5a5');
    }
  };

  Game.prototype.hasSaves = function () {
    return this.saves.some(function (save) { return !!save; });
  };

  Game.prototype.latestSave = function () {
    var best = null;
    for (var i = 0; i < this.saves.length; i += 1) {
      if (this.saves[i] && (!best || this.saves[i].savedAt > best.savedAt)) best = this.saves[i];
    }
    return best;
  };

  Game.prototype.resetState = function () {
    this.token += 1;
    this.flags = {};
    this.inv = {};
    this.score = 0;
    this.used = {};
    this.variables = this.initialVariables();
    this.journal = this.initialJournal();
    this.quests = this.initialQuests();
    this.solvedActivities = {};
    this.dialogueHistory = [];
    this.journalOpen = false;
    this.historyOpen = false;
    this.questsOpen = false;
    var resetActivity = this.activity;
    if (resetActivity) {
      this.removeActivityOverlay();
      this.activity = null;
      if (resetActivity.resolve) resetActivity.resolve({ solved: false, cancelled: true });
    }
    this.activityResolve = null;
    this.selectedItem = null;
    this.mode = 'walk';
    this.speech = null;
    this.speechResolve = null;
    this.choice = null;
    this.choiceResolve = null;
    this.ending = null;
    this.helpOpen = false;
    this.dialogue = null;
    this.acting = false;
    this.overlayAlpha = 0;
    this.shakeAnim = null;
    this.wipeAnim = null;
    this.toasts = [];
    this.player.anim = null;
    this.project.items.forEach(function (item) {
      if (item.startInInventory) this.inv[item.id] = true;
    }, this);
  };

  Game.prototype.showTitle = function () {
    this.resetState();
    this.screen = 'title';
    this.pauseOpen = false;
    this.savePanel = null;
    this.stopAudio();
    this.loadRoom(this.project.startRoomId, null, true);
    if (this.audioUnlocked) {
      var titleMusic = this.project.titleScreen && this.project.titleScreen.musicId;
      if (titleMusic) this.playMusic(titleMusic);
    }
  };

  Game.prototype.newGame = function () {
    this.resetState();
    this.screen = 'game';
    this.pauseOpen = false;
    this.savePanel = null;
    this.loadRoom(this.project.startRoomId, null, true);
    this.playRoomAudio();
    this.toast('New game', GOLD, 1800);
    this.runRoomEntry(this.room);
  };

  Game.prototype.continueGame = function () {
    var save = this.latestSave();
    if (save) this.loadFromSlot(this.saves.indexOf(save));
    else this.newGame();
  };

  Game.prototype.saveToSlot = function (slot) {
    if (this.screen !== 'game' || this.ending) return;
    var journalCopy = {};
    for (var journalId in this.journal) {
      if (Object.prototype.hasOwnProperty.call(this.journal, journalId)) {
        var journalState = this.journal[journalId] || {};
        journalCopy[journalId] = { active: !!journalState.active, completed: !!journalState.completed };
      }
    }
    var historyCopy = this.dialogueHistory.slice(-60).map(function (record) {
      return { speaker: record.speaker, text: record.text };
    });
    var questCopy = {};
    for (var questId in this.quests) {
      if (Object.prototype.hasOwnProperty.call(this.quests, questId)) {
        var questState = this.quests[questId] || {};
        questCopy[questId] = {
          questId: questId,
          state: questState.state || 'hidden',
          stageId: questState.stageId || null,
          objectives: Object.assign({}, questState.objectives),
          completedAt: questState.completedAt || null,
        };
      }
    }
    var state = {
      savedAt: Date.now(),
      roomId: this.room ? this.room.id : this.project.startRoomId,
      roomName: this.room ? this.room.name : '',
      score: this.score,
      player: { x: this.player.x, y: this.player.y, dir: this.player.dir },
      flags: Object.assign({}, this.flags),
      inv: Object.assign({}, this.inv),
      used: Object.assign({}, this.used),
      variables: Object.assign({}, this.variables),
      journal: journalCopy,
      quests: questCopy,
      solvedActivities: Object.assign({}, this.solvedActivities),
      dialogueHistory: historyCopy,
      npcs: this.npcs.map(function (npc) {
        return { id: npc.ch.id, x: npc.x, y: npc.y, dir: npc.dir };
      }),
    };
    this.saves[slot] = state;
    this.writeSaves();
    this.savePanel = null;
    this.toast('Game saved in slot ' + (slot + 1), '#86efac');
  };

  Game.prototype.loadFromSlot = function (slot) {
    var save = this.saves[slot];
    if (!save) {
      this.toast('That save slot is empty', '#fca5a5');
      return;
    }
    this.resetState();
    this.screen = 'game';
    this.pauseOpen = false;
    this.savePanel = null;
    this.flags = save.flags || {};
    this.inv = save.inv || {};
    this.score = Number(save.score) || 0;
    this.used = save.used || {};
    this.variables = this.initialVariables();
    if (save.variables) {
      for (var variableName in save.variables) {
        if (Object.prototype.hasOwnProperty.call(save.variables, variableName)) {
          this.variables[variableName] = coerceValue(save.variables[variableName], this.variableType(variableName));
        }
      }
    }
    this.quests = this.initialQuests();
    this.journal = this.initialJournal();
    if (save.journal) {
      for (var journalId in save.journal) {
        if (Object.prototype.hasOwnProperty.call(save.journal, journalId)) {
          var journalState = save.journal[journalId] || {};
          this.journal[journalId] = {
            active: !!journalState.active,
            completed: !!journalState.completed,
          };
        }
      }
    }
    if (save.quests) {
      for (var savedQuestId in save.quests) {
        if (Object.prototype.hasOwnProperty.call(save.quests, savedQuestId)) {
          var savedQuest = save.quests[savedQuestId] || {};
          this.quests[savedQuestId] = {
            questId: savedQuestId,
            state: savedQuest.state || 'hidden',
            stageId: savedQuest.stageId || null,
            objectives: Object.assign({}, savedQuest.objectives),
            completedAt: savedQuest.completedAt || null,
          };
        }
      }
    }
    this.solvedActivities = Object.assign({}, save.solvedActivities || {});
    this.dialogueHistory = Array.isArray(save.dialogueHistory)
      ? save.dialogueHistory.slice(-60).map(function (record) {
          return { speaker: record.speaker, text: record.text };
        })
      : [];
    this.loadRoom(save.roomId, save.player || null, true);
    if (save.player) {
      this.player.dir = save.player.dir || 'down';
    }
    if (Array.isArray(save.npcs)) {
      for (var i = 0; i < save.npcs.length; i += 1) {
        for (var j = 0; j < this.npcs.length; j += 1) {
          if (this.npcs[j].ch.id === save.npcs[i].id) {
            this.npcs[j].x = save.npcs[i].x;
            this.npcs[j].y = save.npcs[i].y;
            this.npcs[j].dir = save.npcs[i].dir || 'down';
          }
        }
      }
    }
    this.playRoomAudio();
    this.toast('Game loaded', '#86efac');
  };

  Game.prototype.unlockAudio = function () {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    if (this.screen === 'title') {
      var titleMusic = this.project.titleScreen && this.project.titleScreen.musicId;
      if (titleMusic) this.playMusic(titleMusic);
      else this.playRoomAudio();
    } else if (this.room) this.playRoomAudio();
  };

  Game.prototype.findClip = function (id) {
    if (!id) return null;
    var clips = this.project.audio || [];
    for (var i = 0; i < clips.length; i += 1) {
      if (clips[i].id === id) return clips[i];
    }
    return null;
  };

  Game.prototype.makeAudio = function (clip, loop, volume) {
    if (!clip || !clip.data || typeof global.Audio === 'undefined') return null;
    var audio = new global.Audio(clip.data);
    audio.loop = !!loop;
    audio.volume = clamp(volume, 0, 1);
    audio.play().catch(function () {});
    return audio;
  };

  Game.prototype.fadeOutAudio = function (audio, ms) {
    if (!audio) return;
    var started = now();
    var startVolume = audio.volume;
    var timer = setInterval(function () {
      var p = clamp((now() - started) / Math.max(1, ms), 0, 1);
      audio.volume = startVolume * (1 - p);
      if (p >= 1) {
        clearInterval(timer);
        audio.pause();
      }
    }, 40);
  };

  Game.prototype.playMusic = function (clipId, fadeMs) {
    if (this.musicId === clipId && this.musicEl) return;
    if (this.musicEl) this.fadeOutAudio(this.musicEl, fadeMs || 400);
    this.musicEl = null;
    this.musicId = clipId || null;
    if (!clipId || !this.audioEnabled || !this.audioUnlocked) return;
    var clip = this.findClip(clipId);
    if (!clip) return;
    var audio = this.makeAudio(clip, true, 0);
    if (!audio) return;
    this.musicEl = audio;
    var started = now();
    var target = this.musicVolume;
    var timer = setInterval(function () {
      var p = clamp((now() - started) / Math.max(1, fadeMs || 400), 0, 1);
      audio.volume = target * p;
      if (p >= 1) clearInterval(timer);
    }, 40);
  };

  Game.prototype.playAmbience = function (clipId, fadeMs) {
    if (this.ambienceId === clipId && this.ambienceEl) return;
    if (this.ambienceEl) this.fadeOutAudio(this.ambienceEl, fadeMs || 400);
    this.ambienceEl = null;
    this.ambienceId = clipId || null;
    if (!clipId || !this.audioEnabled || !this.audioUnlocked) return;
    this.ambienceEl = this.makeAudio(this.findClip(clipId), true, this.musicVolume * 0.7);
  };

  Game.prototype.playRoomAudio = function () {
    if (this.screen === 'title') {
      var title = this.project.titleScreen || {};
      this.playMusic(title.musicId || null, 700);
      this.playAmbience(null);
      return;
    }
    if (!this.room) return;
    this.playMusic(this.room.musicId || null, 700);
    this.playAmbience(this.room.ambienceId || null, 700);
  };

  Game.prototype.playSound = function (clipId, volume) {
    if (!this.audioEnabled || !this.audioUnlocked) return;
    var clip = this.findClip(clipId);
    if (!clip) return;
    this.makeAudio(clip, false, (this.sfxVolume * (Number(volume) || 1)));
  };

  Game.prototype.stopAudio = function () {
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl = null;
    }
    if (this.ambienceEl) {
      this.ambienceEl.pause();
      this.ambienceEl = null;
    }
  };

  Game.prototype.toggleAudio = function () {
    this.audioEnabled = !this.audioEnabled;
    this.writePrefs();
    if (!this.audioEnabled) this.stopAudio();
    else if (this.audioUnlocked) this.playRoomAudio();
  };

  Game.prototype.writePrefs = function () {
    try {
      localStorage.setItem(
        'questforge.prefs',
        JSON.stringify({ musicVolume: this.musicVolume, sfxVolume: this.sfxVolume, audioEnabled: this.audioEnabled })
      );
    } catch (err) { /* best effort */ }
  };

  Game.prototype.roomWidth = function () {
    return (this.room && this.room.width) || this.W;
  };

  Game.prototype.roomHeight = function () {
    return (this.room && this.room.height) || this.H;
  };

  Game.prototype.updateCamera = function () {
    var roomW = this.roomWidth();
    var roomH = this.roomHeight();
    var targetX = roomW <= this.W ? 0 : clamp(this.player.x - this.W / 2, 0, roomW - this.W);
    var targetY = roomH <= this.H ? 0 : clamp(this.player.y - this.H / 2, 0, roomH - this.H);
    this.camera.x += (targetX - this.camera.x) * 0.16;
    this.camera.y += (targetY - this.camera.y) * 0.16;
    if (roomW <= this.W) this.camera.x = 0;
    if (roomH <= this.H) this.camera.y = 0;
  };

  Game.prototype.actorScale = function (feetY) {
    var depth = this.project.depthScale;
    if (!depth || !depth.enabled) return 1;
    var t = clamp(feetY / Math.max(1, this.roomHeight()), 0, 1);
    return depth.min + (depth.max - depth.min) * t;
  };

  Game.prototype.actorHeight = function (ch, feetY) {
    return (ch.height || 72) * this.actorScale(feetY);
  };

  Game.prototype.activityDefinition = function (id) {
    var definitions = this.project.activities || [];
    for (var i = 0; i < definitions.length; i += 1) {
      if (definitions[i].id === id) return definitions[i];
    }
    return null;
  };

  Game.prototype.activityValue = function (widget) {
    var value = this.activity && this.activity.values[widget.id];
    if (value != null) return value;
    return widget.type === 'sequence' || widget.type === 'grid' ? [] : '';
  };

  Game.prototype.activityCheckPass = function (check) {
    var definition = this.activity && this.activity.definition;
    if (!definition) return false;
    var widget = (definition.widgets || []).filter(function (item) { return item.id === check.widgetId; })[0];
    if (!widget) return false;
    var actual = this.activityValue(widget);
    if (check.type === 'sequence') {
      var expectedSequence = Array.isArray(check.value) ? check.value : [];
      return Array.isArray(actual) && actual.length === expectedSequence.length && actual.every(function (item, index) {
        return item === expectedSequence[index];
      });
    }
    if (check.type === 'grid') {
      var expectedGrid = (Array.isArray(check.value) ? check.value : []).map(Number).sort(function (a, b) { return a - b; });
      var actualGrid = (Array.isArray(actual) ? actual : []).map(Number).sort(function (a, b) { return a - b; });
      return actualGrid.length === expectedGrid.length && actualGrid.every(function (item, index) {
        return item === expectedGrid[index];
      });
    }
    if (widget.type === 'number') return Number(actual) === Number(check.value);
    return String(actual == null ? '' : actual).trim() === String(check.value == null ? '' : check.value).trim();
  };

  Game.prototype.activityPassed = function () {
    var definition = this.activity && this.activity.definition;
    if (!definition) return false;
    var checks = definition.checks || [];
    if (!checks.length) return true;
    var results = checks.map(function (check) { return this.activityCheckPass(check); }, this);
    return definition.matchMode === 'any' ? results.some(Boolean) : results.every(Boolean);
  };

  Game.prototype.presentActivity = function (activityId) {
    var definition = this.activityDefinition(activityId);
    if (!definition) {
      this.toast('Activity not found', '#fca5a5');
      return Promise.resolve({ solved: false, cancelled: true, missing: true });
    }
    if (definition.kind === 'cards' && definition.cardGame && definition.cardGame.mode === 'adventure' && !(definition.cardGame.encounters || []).length) {
      this.toast('Add at least one encounter to this card adventure.', '#fca5a5');
      return Promise.resolve({ solved: false, cancelled: true, missing: true });
    }
    if (definition.kind === 'cards' && definition.cardGame && definition.cardGame.mode === 'mystery') {
      var mysteryConfig = definition.cardGame.mystery || {};
      var mysteryCategories = mysteryConfig.categories || [];
      var mysteryReady = mysteryCategories.length >= 2 && mysteryCategories.every(function (category) {
        return category && (category.cards || []).length >= 2;
      });
      if (!mysteryReady) {
        this.toast('Add at least two mystery categories, each with two or more cards.', '#fca5a5');
        return Promise.resolve({ solved: false, cancelled: true, missing: true });
      }
    }
    if (this.activity) return Promise.resolve({ solved: false, cancelled: true });
    var self = this;
    return new Promise(function (resolve) {
      self.activity = {
        definition: definition,
        values: {},
        attemptsUsed: 0,
        feedback: '',
        feedbackKind: '',
        cardState: definition.kind === 'cards' && definition.cardGame ? self.createCardGameState(definition.cardGame) : null,
        resolve: resolve,
      };
      self.renderActivity();
    });
  };

  Game.prototype.removeActivityOverlay = function () {
    if (this.activityEl && this.activityEl.parentElement) this.activityEl.parentElement.removeChild(this.activityEl);
    this.activityEl = null;
  };

  Game.prototype.finishActivity = function (solved, details) {
    var activity = this.activity;
    if (!activity) return;
    var resolve = activity.resolve;
    var result = { solved: !!solved, cancelled: false };
    if (details) {
      for (var key in details) {
        if (Object.prototype.hasOwnProperty.call(details, key)) result[key] = details[key];
      }
    }
    this.activity = null;
    this.removeActivityOverlay();
    if (resolve) resolve(result);
  };

  Game.prototype.cancelActivity = function () {
    var activity = this.activity;
    if (!activity) return;
    var resolve = activity.resolve;
    this.activity = null;
    this.removeActivityOverlay();
    if (resolve) resolve({ solved: false, cancelled: true });
  };

  Game.prototype.submitActivity = function () {
    var activity = this.activity;
    if (!activity) return;
    var definition = activity.definition;
    if (this.activityPassed()) {
      this.solvedActivities[definition.id] = true;
      activity.feedback = definition.successText || 'Solved.';
      activity.feedbackKind = 'success';
      this.renderActivity();
      var self = this;
      setTimeout(function () {
        if (self.activity === activity) self.finishActivity(true);
      }, 650);
      return;
    }
    activity.attemptsUsed += 1;
    activity.feedback = definition.failureText || 'That did not work.';
    activity.feedbackKind = 'failure';
    var retry = definition.allowRetry !== false && (Number(definition.attempts) === 0 || activity.attemptsUsed < Number(definition.attempts));
    if (retry) {
      (definition.widgets || []).forEach(function (widget) {
        if (widget.type === 'sequence' || widget.type === 'grid') activity.values[widget.id] = [];
      });
    }
    this.renderActivity();
    if (!retry) {
      var selfFail = this;
      setTimeout(function () {
        if (selfFail.activity === activity) selfFail.finishActivity(false);
      }, 750);
    }
  };

  Game.prototype.createCardGameState = function (config) {
    var self = this;
    var deck = (config.deck || []).slice();
    if (config.shuffle) {
      for (var i = deck.length - 1; i > 0; i -= 1) {
        var j = Math.floor(Math.random() * (i + 1));
        var swap = deck[i];
        deck[i] = deck[j];
        deck[j] = swap;
      }
    }
    var hand = [];
    var starting = (config.startingHand || []).slice();
    for (var h = 0; h < starting.length; h += 1) {
      hand.push(self.makeCardInstance(starting[h], config.mode === 'adventure' ? config.reverseChance : 0));
      var startIndex = deck.indexOf(starting[h]);
      if (startIndex >= 0) deck.splice(startIndex, 1);
    }
    var handSize = Math.max(1, Number(config.handSize) || 5);
    while (hand.length < handSize && deck.length) {
      hand.push(self.makeCardInstance(deck.shift(), config.mode === 'adventure' ? config.reverseChance : 0));
    }
    var mode = config.mode === 'adventure' ? 'adventure' : config.mode === 'mystery' ? 'mystery' : 'sets';
    var state = {
      hand: hand,
      deck: deck,
      discard: [],
      selected: [],
      score: 0,
      turnsUsed: 0,
      feedback: '',
      feedbackKind: '',
      mode: mode,
      adventure: null,
      mystery: null,
    };
    if (mode === 'adventure') {
      var encounters = config.encounters || [];
      var maxHealth = Math.max(1, Number(config.startingHealth) || 20);
      var maxEnergy = Math.max(1, Number(config.startingEnergy) || 3);
      var first = encounters[0];
      state.adventure = {
        health: maxHealth,
        maxHealth: maxHealth,
        energy: maxEnergy,
        maxEnergy: maxEnergy,
        ward: 0,
        shadow: 0,
        shadowLimit: Math.max(1, Number(config.shadowLimit) || 10),
        encounterIndex: 0,
        remaining: first ? Math.max(1, Number(first.difficulty) || 10) : 0,
        encounterTotal: first ? Math.max(1, Number(first.difficulty) || 10) : 0,
        phase: first ? 'play' : 'lost',
        log: first ? ['The Veil opens. ' + (first.name || 'An encounter waits.')] : ['No encounters are authored.'],
      };
    }
    if (mode === 'mystery') state.mystery = this.createMysteryState(config.mystery || {});
    return state;
  };

  Game.prototype.createMysteryState = function (config) {
    var categories = (config.categories || []).filter(function (category) {
      return category && category.label && (category.cards || []).length;
    });
    var solution = {};
    var selected = {};
    var revealed = {};
    var eliminated = {};
    categories.forEach(function (category) {
      var cards = category.cards || [];
      solution[category.id] = cards[Math.floor(Math.random() * cards.length)];
      eliminated[category.id] = [];
    });
    var abilities = (config.abilities || []).map(function (ability, index) {
      return {
        id: ability.id || 'ability-' + index,
        label: ability.label || 'Ability ' + (index + 1),
        description: ability.description || '',
        effect: ability.effect === 'eliminate' || ability.effect === 'extra-turn' ? ability.effect : 'reveal',
        used: false,
      };
    });
    return {
      categories: categories,
      solution: solution,
      selected: selected,
      revealed: revealed,
      eliminated: eliminated,
      abilities: abilities,
      activeCategory: categories.length ? categories[0].id : '',
      maxTurns: Math.max(1, Number(config.maxTurns) || 8),
      turnsUsed: 0,
      phase: 'play',
      feedback: 'Choose one card from each category, then accuse. The manor will tell you how many are right, never which.',
      feedbackKind: '',
    };
  };

  Game.prototype.makeCardInstance = function (label, reverseChance) {
    this.cardUid = (this.cardUid || 0) + 1;
    var chance = Math.max(0, Math.min(100, Number(reverseChance) || 0));
    return {
      uid: 'card-' + this.cardUid,
      label: label,
      reversed: chance > 0 && Math.random() * 100 < chance,
    };
  };

  Game.prototype.cardDefinition = function (label) {
    var definition = this.activity && this.activity.definition;
    var cards = (definition && definition.cardGame && definition.cardGame.cards) || [];
    for (var i = 0; i < cards.length; i += 1) {
      if (cards[i].label === label) return cards[i];
    }
    return null;
  };

  Game.prototype.appendCardArt = function (button, meta) {
    if (!meta || !meta.art) return;
    button.classList.add('has-art');
    var art = makeEl('div', 'qf-card-art');
    art.style.backgroundImage = 'url("' + meta.art + '")';
    button.appendChild(art);
  };

  Game.prototype.adventureCardDefinition = function (card) {
    return this.cardDefinition(card.label) || {};
  };

  Game.prototype.adventureCardAbility = function (card) {
    var definition = this.adventureCardDefinition(card);
    var ability = definition.ability;
    return ability === 'mend' || ability === 'ward' || ability === 'insight' || ability === 'wild' ? ability : 'strike';
  };

  Game.prototype.adventureCardPower = function (card) {
    var definition = this.adventureCardDefinition(card);
    var base = Math.max(1, Number(definition.power) || Number(definition.value) || 1);
    var reversed = Math.max(1, Number(definition.reversedPower) || Math.max(1, base - 2));
    return card.reversed ? reversed : base;
  };

  Game.prototype.adventureCardCost = function (card) {
    var definition = this.adventureCardDefinition(card);
    return Math.max(0, Math.min(9, Number(definition.cost == null ? 1 : definition.cost) || 0));
  };

  Game.prototype.adventureDrawCard = function (state, config) {
    if (!state.deck.length) {
      if (!state.discard.length) return null;
      state.deck = state.discard.slice();
      state.discard = [];
      for (var i = state.deck.length - 1; i > 0; i -= 1) {
        var j = Math.floor(Math.random() * (i + 1));
        var swap = state.deck[i];
        state.deck[i] = state.deck[j];
        state.deck[j] = swap;
      }
    }
    return this.makeCardInstance(state.deck.shift(), config.reverseChance);
  };

  Game.prototype.refillAdventureHand = function (state, config) {
    var handSize = Math.max(1, Number(config.handSize) || 5);
    while (state.hand.length < handSize) {
      var card = this.adventureDrawCard(state, config);
      if (!card) break;
      state.hand.push(card);
    }
  };

  Game.prototype.finishAdventure = function (solved) {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.adventure) return;
    var definition = activity.definition;
    var adventure = activity.cardState.adventure;
    if (solved) this.solvedActivities[definition.id] = true;
    this.finishActivity(!!solved, {
      cardHealth: adventure.health,
      cardShadow: adventure.shadow,
      encountersCleared: adventure.encounterIndex,
    });
  };

  Game.prototype.mysteryCategory = function (categoryId) {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.mystery) return null;
    var categories = activity.cardState.mystery.categories || [];
    for (var i = 0; i < categories.length; i += 1) {
      if (categories[i].id === categoryId) return categories[i];
    }
    return null;
  };

  Game.prototype.mysteryFocus = function (categoryId) {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.mystery) return;
    if (!this.mysteryCategory(categoryId)) return;
    activity.cardState.mystery.activeCategory = categoryId;
    this.renderActivity();
  };

  Game.prototype.mysterySelect = function (categoryId, card) {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.mystery) return;
    var mystery = activity.cardState.mystery;
    if (mystery.phase !== 'play') return;
    var category = this.mysteryCategory(categoryId);
    if (!category || (category.cards || []).indexOf(card) === -1) return;
    if ((mystery.eliminated[categoryId] || []).indexOf(card) !== -1) return;
    mystery.activeCategory = categoryId;
    if (mystery.selected[categoryId] === card) delete mystery.selected[categoryId];
    else mystery.selected[categoryId] = card;
    this.renderActivity();
  };

  Game.prototype.mysteryAbility = function (abilityId) {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.mystery) return;
    var mystery = activity.cardState.mystery;
    if (mystery.phase !== 'play') return;
    var ability = null;
    for (var i = 0; i < mystery.abilities.length; i += 1) {
      if (mystery.abilities[i].id === abilityId) {
        ability = mystery.abilities[i];
        break;
      }
    }
    if (!ability || ability.used) return;
    if (ability.effect === 'extra-turn') {
      mystery.maxTurns += 1;
      ability.used = true;
      mystery.feedback = ability.label + ' turns the wheel. You gain one more accusation.';
      mystery.feedbackKind = 'success';
      this.renderActivity();
      return;
    }
    var category = this.mysteryCategory(mystery.activeCategory);
    if (!category) {
      mystery.feedback = 'Focus a category first, then use this ability.';
      mystery.feedbackKind = 'failure';
      this.renderActivity();
      return;
    }
    if (ability.effect === 'reveal') {
      mystery.revealed[category.id] = true;
      ability.used = true;
      mystery.feedback = ability.label + ' reveals the true card in ' + category.label + '.';
      mystery.feedbackKind = 'success';
      this.renderActivity();
      return;
    }
    var alreadyOut = mystery.eliminated[category.id] || [];
    var candidates = (category.cards || []).filter(function (card) {
      return card !== mystery.solution[category.id] && alreadyOut.indexOf(card) === -1;
    });
    if (!candidates.length) {
      mystery.feedback = 'Every false card in ' + category.label + ' is already ruled out.';
      mystery.feedbackKind = 'failure';
      this.renderActivity();
      return;
    }
    var ruledOut = candidates[Math.floor(Math.random() * candidates.length)];
    alreadyOut.push(ruledOut);
    mystery.eliminated[category.id] = alreadyOut;
    if (mystery.selected[category.id] === ruledOut) delete mystery.selected[category.id];
    ability.used = true;
    mystery.feedback = ability.label + ' rules out ' + ruledOut + ' in ' + category.label + '.';
    mystery.feedbackKind = 'success';
    this.renderActivity();
  };

  Game.prototype.finishMystery = function (solved) {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.mystery) return;
    var definition = activity.definition;
    var mystery = activity.cardState.mystery;
    var correct = 0;
    (mystery.categories || []).forEach(function (category) {
      if (mystery.selected[category.id] === mystery.solution[category.id]) correct += 1;
    });
    if (solved) this.solvedActivities[definition.id] = true;
    this.finishActivity(!!solved, {
      mysteryCorrect: correct,
      mysteryTurns: mystery.turnsUsed,
      mysteryCategories: mystery.categories.length,
    });
  };

  Game.prototype.mysteryAccuse = function () {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.mystery) return;
    var mystery = activity.cardState.mystery;
    if (mystery.phase !== 'play') return;
    var chosen = 0;
    mystery.categories.forEach(function (category) {
      if (mystery.selected[category.id]) chosen += 1;
    });
    if (chosen < mystery.categories.length) {
      mystery.feedback = 'Choose one card from every category before you accuse.';
      mystery.feedbackKind = 'failure';
      this.renderActivity();
      return;
    }
    var correct = 0;
    mystery.categories.forEach(function (category) {
      if (mystery.selected[category.id] === mystery.solution[category.id]) correct += 1;
    });
    mystery.turnsUsed += 1;
    if (correct === mystery.categories.length) {
      mystery.phase = 'won';
      mystery.feedback = activity.definition.successText || 'The accusation holds. The truth is yours.';
      mystery.feedbackKind = 'success';
      this.renderActivity();
      var selfWin = this;
      setTimeout(function () {
        if (selfWin.activity === activity) selfWin.finishMystery(true);
      }, 1100);
      return;
    }
    mystery.feedback =
      correct + ' of ' + mystery.categories.length + ' are correct. The manor gives you nothing more than that.';
    mystery.feedbackKind = 'failure';
    if (mystery.turnsUsed >= mystery.maxTurns) {
      mystery.phase = 'lost';
      mystery.feedback = activity.definition.failureText || 'Too many false accusations. The manor keeps its secret.';
      this.renderActivity();
      var selfLose = this;
      setTimeout(function () {
        if (selfLose.activity === activity) selfLose.finishMystery(false);
      }, 1100);
      return;
    }
    this.renderActivity();
  };

  Game.prototype.playAdventureCard = function (uid) {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.adventure) return;
    var state = activity.cardState;
    var adventure = state.adventure;
    if (adventure.phase !== 'play') return;
    var config = activity.definition.cardGame || {};
    var encounters = config.encounters || [];
    var encounter = encounters[adventure.encounterIndex];
    if (!encounter) return;
    var card = null;
    for (var i = 0; i < state.hand.length; i += 1) {
      if (state.hand[i].uid === uid) {
        card = state.hand[i];
        break;
      }
    }
    if (!card) return;
    var cost = this.adventureCardCost(card);
    if (adventure.energy < cost) {
      state.feedback = 'Not enough energy. End the turn to restore it.';
      state.feedbackKind = 'failure';
      this.renderActivity();
      return;
    }
    var definition = this.adventureCardDefinition(card);
    var ability = this.adventureCardAbility(card);
    var power = this.adventureCardPower(card);
    var encounterSuit = String(encounter.suit || 'Any').trim().toLowerCase();
    var cardSuit = String(definition.suit || '').trim().toLowerCase();
    var matching =
      ability === 'wild' ||
      cardSuit === 'major arcana' ||
      !encounter.suit ||
      encounterSuit === 'any' ||
      cardSuit === encounterSuit;
    if (matching) power *= 2;
    var effect = '';
    if (ability === 'mend') {
      var healed = Math.min(adventure.maxHealth - adventure.health, power);
      adventure.health += healed;
      adventure.remaining -= Math.max(1, Math.floor(power / 2));
      effect = 'restores ' + healed + ' health and wears the encounter down.';
    } else if (ability === 'ward') {
      adventure.ward += power;
      adventure.remaining -= Math.max(1, Math.floor(power / 2));
      effect = 'raises ' + power + ' Ward and holds the line.';
    } else if (ability === 'insight') {
      adventure.remaining -= Math.max(1, Math.floor(power / 2));
      effect = 'draws another card and finds the seam in the encounter.';
    } else {
      adventure.remaining -= power;
      effect = 'strikes for ' + power + ' resolve.';
    }
    if (card.reversed) {
      adventure.shadow += 1;
      effect += ' The reversal adds 1 Shadow.';
    }
    adventure.energy -= cost;
    state.hand = state.hand.filter(function (entry) { return entry.uid !== uid; });
    state.discard.push(card.label);
    if (ability === 'insight') {
      var extra = this.adventureDrawCard(state, config);
      if (extra) state.hand.push(extra);
    }
    this.refillAdventureHand(state, config);
    state.feedback = card.label + (card.reversed ? ' (reversed)' : '') + (matching ? ' resonates and ' : ' ') + effect;
    state.feedbackKind = 'success';
    adventure.log.push(state.feedback);

    if (adventure.remaining <= 0) {
      adventure.encounterIndex += 1;
      adventure.log.push((encounter.name || 'The encounter') + ' is overcome.');
      if (encounter.reward) adventure.log.push(encounter.reward);
      if (adventure.encounterIndex >= encounters.length) {
        adventure.phase = 'won';
        state.feedback = activity.definition.successText || 'The Veil is restored.';
        state.feedbackKind = 'success';
        this.renderActivity();
        var selfWin = this;
        setTimeout(function () {
          if (selfWin.activity === activity) selfWin.finishAdventure(true);
        }, 1100);
        return;
      }
      var next = encounters[adventure.encounterIndex];
      adventure.remaining = Math.max(1, Number(next.difficulty) || 10);
      adventure.encounterTotal = adventure.remaining;
      adventure.log.push('Energy carries into the next encounter.');
      adventure.log.push('The next encounter: ' + (next.name || 'the unknown') + '.');
      this.refillAdventureHand(state, config);
    }

    if (adventure.shadow >= adventure.shadowLimit) {
      adventure.phase = 'lost';
      state.feedback = activity.definition.failureText || 'The Shadow claims the Veil.';
      state.feedbackKind = 'failure';
      this.renderActivity();
      var selfShadow = this;
      setTimeout(function () {
        if (selfShadow.activity === activity) selfShadow.finishAdventure(false);
      }, 1100);
      return;
    }
    this.renderActivity();
  };

  Game.prototype.adventureEndTurn = function () {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.adventure) return;
    var state = activity.cardState;
    var adventure = state.adventure;
    if (adventure.phase !== 'play') return;
    var config = activity.definition.cardGame || {};
    var encounters = config.encounters || [];
    var encounter = encounters[adventure.encounterIndex];
    if (!encounter) return;
    var damage = Math.max(0, Number(encounter.damage) || 0);
    var absorbed = Math.min(adventure.ward, damage);
    adventure.ward -= absorbed;
    var hurt = damage - absorbed;
    adventure.health = Math.max(0, adventure.health - hurt);
    adventure.shadow += Math.max(0, Number(encounter.shadow) || 0);
    adventure.energy = adventure.maxEnergy;
    state.turnsUsed += 1;
    adventure.log.push(
      (encounter.name || 'The encounter') + ' answers: ' + hurt + ' damage' + (absorbed ? ' (' + absorbed + ' Ward absorbed)' : '') + ', +' + (Number(encounter.shadow) || 0) + ' Shadow.'
    );
    this.refillAdventureHand(state, config);
    state.feedback = 'The turn passes. Energy restored.';
    state.feedbackKind = 'failure';

    if (adventure.health <= 0 || adventure.shadow >= adventure.shadowLimit || !state.hand.length) {
      adventure.phase = 'lost';
      state.feedback = adventure.health <= 0
        ? 'Your light goes out in the dark.'
        : adventure.shadow >= adventure.shadowLimit
          ? 'The Shadow reaches ten. The Veil closes.'
          : 'No cards remain in the deck.';
      state.feedbackKind = 'failure';
      this.renderActivity();
      var self = this;
      setTimeout(function () {
        if (self.activity === activity) self.finishAdventure(false);
      }, 1100);
      return;
    }
    this.renderActivity();
  };

  Game.prototype.renderMysteryActivity = function () {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.mystery) return;
    var definition = activity.definition;
    var mystery = activity.cardState.mystery;
    ensureActivityStyles();
    this.removeActivityOverlay();
    var self = this;
    var backdrop = makeEl('div', 'qf-activity-backdrop');
    var panel = makeEl('div', 'qf-activity-panel is-fullscreen qf-mystery');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', definition.title || definition.name || 'Tarot mystery');

    var head = makeEl('div', 'qf-activity-head');
    var heading = makeEl('div', 'qf-activity-heading');
    heading.appendChild(makeEl('div', 'qf-activity-kicker', 'tarot mystery'));
    heading.appendChild(makeEl('h2', 'qf-activity-title', definition.title || definition.name || 'Tarot mystery'));
    head.appendChild(heading);
    var close = makeEl('button', 'qf-activity-close', '\u00d7');
    close.type = 'button';
    close.title = 'Leave mystery';
    close.addEventListener('click', function () { self.cancelActivity(); });
    head.appendChild(close);
    panel.appendChild(head);
    if (definition.instructions) panel.appendChild(makeEl('p', 'qf-activity-copy', definition.instructions));

    var clues = 0;
    mystery.categories.forEach(function (category) {
      clues += (mystery.revealed[category.id] ? 1 : 0) + (mystery.eliminated[category.id] || []).length;
    });
    var focused = this.mysteryCategory(mystery.activeCategory);
    var stats = makeEl('div', 'qf-adv-stats');
    var addStat = function (label, value, tone) {
      var box = makeEl('div', 'qf-adv-stat ' + (tone || ''));
      box.appendChild(makeEl('span', '', label));
      box.appendChild(makeEl('strong', '', String(value)));
      stats.appendChild(box);
    };
    addStat('Accusation', mystery.turnsUsed + ' / ' + mystery.maxTurns, mystery.turnsUsed >= mystery.maxTurns - 1 ? 'is-danger' : 'is-energy');
    addStat('Categories', mystery.categories.length, '');
    addStat('Clues', clues, 'is-ward');
    addStat('Focused', focused ? focused.label : 'None', '');
    panel.appendChild(stats);

    var board = makeEl('div', 'qf-mystery-board');
    mystery.categories.forEach(function (category) {
      var categoryBox = makeEl('div', 'qf-mystery-category' + (category.id === mystery.activeCategory ? ' is-active' : ''));
      var categoryHead = makeEl('button', 'qf-mystery-category-head');
      categoryHead.type = 'button';
      categoryHead.title = 'Focus ' + category.label + ' for tarot abilities';
      categoryHead.appendChild(makeEl('span', '', category.label));
      categoryHead.appendChild(makeEl('small', '', 'focus'));
      categoryHead.addEventListener('click', function () { self.mysteryFocus(category.id); });
      categoryBox.appendChild(categoryHead);
      var options = makeEl('div', 'qf-mystery-options');
      (category.cards || []).forEach(function (card) {
        var eliminated = (mystery.eliminated[category.id] || []).indexOf(card) !== -1;
        var selected = mystery.selected[category.id] === card;
        var truth = !!mystery.revealed[category.id] && mystery.solution[category.id] === card;
        var classes = 'qf-mystery-card' + (eliminated ? ' is-eliminated' : '') + (selected ? ' is-selected' : '') + (truth ? ' is-truth' : '');
        var button = makeEl('button', classes);
        button.type = 'button';
        button.disabled = eliminated || mystery.phase !== 'play';
        button.title = eliminated ? card + ' — ruled out' : card;
        button.appendChild(makeEl('span', '', card));
        var status = eliminated ? 'ruled out' : selected ? 'chosen' : truth ? 'true' : '';
        if (selected && truth) status = 'chosen · true';
        if (status) button.appendChild(makeEl('small', '', status));
        button.addEventListener('click', function () { self.mysterySelect(category.id, card); });
        options.appendChild(button);
      });
      categoryBox.appendChild(options);
      board.appendChild(categoryBox);
    });
    panel.appendChild(board);

    if (mystery.abilities.length) {
      panel.appendChild(makeEl('div', 'qf-activity-label', 'Tarot abilities \u00b7 one use each'));
      var abilities = makeEl('div', 'qf-mystery-abilities');
      mystery.abilities.forEach(function (ability) {
        var button = makeEl('button', 'qf-mystery-ability' + (ability.used ? ' is-used' : ''));
        button.type = 'button';
        button.disabled = ability.used || mystery.phase !== 'play';
        button.title = ability.description;
        button.appendChild(makeEl('strong', '', ability.label));
        button.appendChild(makeEl('span', '', ability.used ? 'used' : ability.description));
        button.addEventListener('click', function () { self.mysteryAbility(ability.id); });
        abilities.appendChild(button);
      });
      panel.appendChild(abilities);
    }

    if (mystery.feedback) {
      panel.appendChild(
        makeEl(
          'div',
          'qf-activity-feedback ' + (mystery.feedbackKind === 'success' ? 'is-success' : mystery.feedbackKind === 'failure' ? 'is-failure' : ''),
          mystery.feedback
        )
      );
    }

    var chosen = 0;
    mystery.categories.forEach(function (category) {
      if (mystery.selected[category.id]) chosen += 1;
    });
    var footer = makeEl('div', 'qf-activity-footer');
    footer.appendChild(
      makeEl(
        'div',
        'qf-activity-meta',
        chosen + ' / ' + mystery.categories.length + ' chosen \u00b7 Accusation ' + (mystery.turnsUsed + 1) + ' of ' + mystery.maxTurns
      )
    );
    var actions = makeEl('div', 'qf-activity-actions');
    var leave = makeEl('button', 'qf-activity-secondary', 'Leave');
    leave.type = 'button';
    leave.addEventListener('click', function () { self.cancelActivity(); });
    actions.appendChild(leave);
    var accuse = makeEl('button', 'qf-activity-primary', 'Accuse');
    accuse.type = 'button';
    accuse.disabled = chosen < mystery.categories.length || mystery.phase !== 'play';
    accuse.addEventListener('click', function () { self.mysteryAccuse(); });
    actions.appendChild(accuse);
    footer.appendChild(actions);
    panel.appendChild(footer);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);
    this.activityEl = backdrop;
    setTimeout(function () {
      var focusTarget = panel.querySelector('.qf-mystery-card') || panel.querySelector('button');
      if (focusTarget) focusTarget.focus();
    }, 0);
  };

  Game.prototype.renderAdventureActivity = function () {
    var activity = this.activity;
    if (!activity || !activity.cardState || !activity.cardState.adventure) return;
    var definition = activity.definition;
    var state = activity.cardState;
    var adventure = state.adventure;
    var config = definition.cardGame || {};
    var encounters = config.encounters || [];
    var encounter = encounters[adventure.encounterIndex] || encounters[encounters.length - 1] || {};
    ensureActivityStyles();
    this.removeActivityOverlay();
    var self = this;
    var backdrop = makeEl('div', 'qf-activity-backdrop');
    var panel = makeEl('div', 'qf-activity-panel is-fullscreen qf-adventure');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', definition.title || definition.name || 'Card adventure');

    var head = makeEl('div', 'qf-activity-head');
    var heading = makeEl('div', 'qf-activity-heading');
    heading.appendChild(makeEl('div', 'qf-activity-kicker', 'tarot adventure'));
    heading.appendChild(makeEl('h2', 'qf-activity-title', definition.title || definition.name || 'Card adventure'));
    head.appendChild(heading);
    var close = makeEl('button', 'qf-activity-close', '\u00d7');
    close.type = 'button';
    close.title = 'Leave card adventure';
    close.addEventListener('click', function () { self.cancelActivity(); });
    head.appendChild(close);
    panel.appendChild(head);
    if (definition.instructions) panel.appendChild(makeEl('p', 'qf-activity-copy', definition.instructions));

    var stats = makeEl('div', 'qf-adv-stats');
    var addStat = function (label, value, tone) {
      var box = makeEl('div', 'qf-adv-stat ' + (tone || ''));
      box.appendChild(makeEl('span', '', label));
      box.appendChild(makeEl('strong', '', String(value)));
      stats.appendChild(box);
    };
    addStat('Health', adventure.health + ' / ' + adventure.maxHealth, adventure.health <= 5 ? 'is-danger' : 'is-health');
    addStat('Energy', adventure.energy + ' / ' + adventure.maxEnergy, 'is-energy');
    addStat('Shadow', adventure.shadow + ' / ' + adventure.shadowLimit, adventure.shadow >= adventure.shadowLimit - 2 ? 'is-danger' : 'is-shadow');
    addStat('Ward', adventure.ward, 'is-ward');
    panel.appendChild(stats);

    var shadowBar = makeEl('div', 'qf-adv-meter is-shadow');
    var shadowFill = makeEl('span', '');
    shadowFill.style.width = Math.max(0, Math.min(100, (adventure.shadow / adventure.shadowLimit) * 100)) + '%';
    shadowBar.appendChild(shadowFill);
    panel.appendChild(shadowBar);

    var encounterBox = makeEl('div', 'qf-adv-encounter');
    encounterBox.appendChild(makeEl('div', 'qf-activity-kicker', encounter.realm || 'The Veil'));
    encounterBox.appendChild(makeEl('h3', '', encounter.name || 'The unknown'));
    if (encounter.description) encounterBox.appendChild(makeEl('p', '', encounter.description));
    var meta = makeEl('div', 'qf-adv-encounter-meta');
    meta.appendChild(makeEl('span', '', 'Resolve ' + Math.max(0, adventure.remaining) + ' / ' + adventure.encounterTotal));
    meta.appendChild(makeEl('span', '', 'Suit ' + (encounter.suit || 'Any')));
    meta.appendChild(makeEl('span', '', 'Strike ' + (Number(encounter.damage) || 0)));
    encounterBox.appendChild(meta);
    var resolveBar = makeEl('div', 'qf-adv-meter is-resolve');
    var resolveFill = makeEl('span', '');
    resolveFill.style.width = Math.max(0, Math.min(100, adventure.encounterTotal ? (adventure.remaining / adventure.encounterTotal) * 100 : 0)) + '%';
    resolveBar.appendChild(resolveFill);
    encounterBox.appendChild(resolveBar);
    panel.appendChild(encounterBox);

    if (adventure.log.length) {
      var log = makeEl('div', 'qf-adv-log');
      adventure.log.slice(-4).forEach(function (line) {
        log.appendChild(makeEl('div', '', line));
      });
      panel.appendChild(log);
    }

    var abilityLabels = { strike: 'Strike', mend: 'Mend', ward: 'Ward', insight: 'Insight', wild: 'Wild' };
    panel.appendChild(makeEl('div', 'qf-activity-label', 'Your hand \u00b7 click a card to play it'));
    var hand = makeEl('div', 'qf-card-hand');
    state.hand.forEach(function (card) {
      var cardDef = self.adventureCardDefinition(card);
      var ability = self.adventureCardAbility(card);
      var power = self.adventureCardPower(card);
      var cost = self.adventureCardCost(card);
      var button = makeEl('button', 'qf-card' + (card.reversed ? ' is-reversed' : '') + (cost > adventure.energy ? ' is-unaffordable' : ''));
      button.type = 'button';
      button.style.setProperty('--qf-card-color', cardDef.color || '#f0b429');
      button.title = (cardDef.text || card.label) + ' \u2014 ' + (abilityLabels[ability] || ability) + ' ' + power + ', ' + cost + ' energy.';
      self.appendCardArt(button, cardDef);
      button.appendChild(makeEl('div', 'qf-card-suit', (cardDef.suit || 'Card') + ' \u00b7 ' + (abilityLabels[ability] || ability)));
      button.appendChild(makeEl('div', 'qf-card-label', card.label));
      if (card.reversed) button.appendChild(makeEl('div', 'qf-adv-reversed', 'reversed'));
      button.appendChild(makeEl('div', 'qf-card-value', power + ' power \u00b7 ' + cost + ' energy'));
      button.addEventListener('click', function () { self.playAdventureCard(card.uid); });
      hand.appendChild(button);
    });
    if (!state.hand.length) hand.appendChild(makeEl('div', 'qf-activity-meta', 'No cards in hand. End the turn to draw.'));
    panel.appendChild(hand);

    if (state.feedback) {
      panel.appendChild(
        makeEl(
          'div',
          'qf-activity-feedback ' + (state.feedbackKind === 'success' ? 'is-success' : 'is-failure'),
          state.feedback
        )
      );
    }

    var footer = makeEl('div', 'qf-activity-footer');
    footer.appendChild(makeEl('div', 'qf-activity-meta', 'Encounter ' + Math.min(adventure.encounterIndex + 1, encounters.length) + ' / ' + encounters.length + ' \u00b7 Turn ' + (state.turnsUsed + 1)));
    var actions = makeEl('div', 'qf-activity-actions');
    var endTurn = makeEl('button', 'qf-activity-secondary', 'End Turn');
    endTurn.type = 'button';
    endTurn.disabled = adventure.phase !== 'play';
    endTurn.addEventListener('click', function () { self.adventureEndTurn(); });
    actions.appendChild(endTurn);
    var leave = makeEl('button', 'qf-activity-secondary', 'Leave');
    leave.type = 'button';
    leave.addEventListener('click', function () { self.cancelActivity(); });
    actions.appendChild(leave);
    footer.appendChild(actions);
    panel.appendChild(footer);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);
    this.activityEl = backdrop;
    setTimeout(function () {
      var focusTarget = panel.querySelector('.qf-card') || panel.querySelector('button');
      if (focusTarget) focusTarget.focus();
    }, 0);
  };

  Game.prototype.sameCardSet = function (selectedLabels, ruleCards) {
    if (selectedLabels.length !== ruleCards.length) return false;
    var remaining = ruleCards.slice();
    for (var i = 0; i < selectedLabels.length; i += 1) {
      var index = remaining.indexOf(selectedLabels[i]);
      if (index < 0) return false;
      remaining.splice(index, 1);
    }
    return true;
  };

  Game.prototype.playSelectedCards = function () {
    var activity = this.activity;
    if (!activity || !activity.cardState) return;
    var definition = activity.definition;
    var state = activity.cardState;
    if (!state.selected.length) {
      state.feedback = 'Select at least one card to play.';
      state.feedbackKind = 'failure';
      this.renderActivity();
      return;
    }
    var selected = state.hand.filter(function (card) {
      return state.selected.indexOf(card.uid) !== -1;
    });
    var selectedLabels = selected.map(function (card) { return card.label; });
    var rules = (definition.cardGame && definition.cardGame.rules) || [];
    var rule = null;
    for (var i = 0; i < rules.length; i += 1) {
      if (this.sameCardSet(selectedLabels, rules[i].cards)) {
        rule = rules[i];
        break;
      }
    }
    if (!rule) {
      state.feedback = definition.failureText || 'That set is not valid.';
      state.feedbackKind = 'failure';
      this.renderActivity();
      return;
    }
    var selectedIds = selected.map(function (card) { return card.uid; });
    state.hand = state.hand.filter(function (card) { return selectedIds.indexOf(card.uid) === -1; });
    state.selected = [];
    state.score += Number(rule.points) || 0;
    state.turnsUsed += 1;
    var handSize = Math.max(1, Number(definition.cardGame.handSize) || 5);
    while (state.hand.length < handSize && state.deck.length) {
      var next = state.deck.shift();
      this.cardUid = (this.cardUid || 0) + 1;
      state.hand.push({ uid: 'card-' + this.cardUid, label: next });
    }
    state.feedback = (rule.name || 'Set') + ' scored ' + (Number(rule.points) || 0) + '.';
    state.feedbackKind = 'success';
    var target = Math.max(1, Number(definition.cardGame.targetScore) || 1);
    if (state.score >= target) {
      state.feedback = definition.successText || 'You won the card game.';
      this.renderActivity();
      var self = this;
      setTimeout(function () {
        if (self.activity === activity) {
          self.solvedActivities[definition.id] = true;
          self.finishActivity(true, { cardScore: state.score, cardTurns: state.turnsUsed });
        }
      }, 650);
      return;
    }
    var maxTurns = Math.max(0, Number(definition.cardGame.maxTurns) || 0);
    if (maxTurns > 0 && state.turnsUsed >= maxTurns) {
      state.feedback = 'Out of turns. You scored ' + state.score + ' of ' + target + '.';
      state.feedbackKind = 'failure';
      this.renderActivity();
      var selfLose = this;
      setTimeout(function () {
        if (selfLose.activity === activity) {
          selfLose.finishActivity(false, { cardScore: state.score, cardTurns: state.turnsUsed });
        }
      }, 750);
      return;
    }
    this.renderActivity();
  };

  Game.prototype.renderCardActivity = function () {
    var activity = this.activity;
    if (!activity || !activity.cardState) return;
    var definition = activity.definition;
    var game = definition.cardGame;
    var state = activity.cardState;
    ensureActivityStyles();
    this.removeActivityOverlay();
    var self = this;
    var backdrop = makeEl('div', 'qf-activity-backdrop');
    var panel = makeEl('div', 'qf-activity-panel' + (definition.mode === 'fullscreen' ? ' is-fullscreen' : ''));
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', definition.title || definition.name || 'Card game');

    var head = makeEl('div', 'qf-activity-head');
    var heading = makeEl('div', 'qf-activity-heading');
    heading.appendChild(makeEl('div', 'qf-activity-kicker', 'card game'));
    heading.appendChild(makeEl('h2', 'qf-activity-title', definition.title || definition.name || 'Card game'));
    head.appendChild(heading);
    var close = makeEl('button', 'qf-activity-close', '\u00d7');
    close.type = 'button';
    close.title = 'Leave card game';
    close.addEventListener('click', function () { self.cancelActivity(); });
    head.appendChild(close);
    panel.appendChild(head);
    if (definition.instructions) panel.appendChild(makeEl('p', 'qf-activity-copy', definition.instructions));

    var stats = makeEl('div', 'qf-card-stats');
    stats.appendChild(makeEl('span', '', 'Score '));
    stats.appendChild(makeEl('strong', '', String(state.score)));
    stats.appendChild(makeEl('span', '', ' / ' + Math.max(1, Number(game.targetScore) || 1)));
    stats.appendChild(makeEl('span', '', '\u00b7 Turns ' + state.turnsUsed));
    if (game.maxTurns > 0) stats.appendChild(makeEl('span', '', ' / ' + game.maxTurns));
    stats.appendChild(makeEl('span', '', '\u00b7 Deck ' + state.deck.length));
    panel.appendChild(stats);

    var hand = makeEl('div', 'qf-card-hand');
    state.hand.forEach(function (card) {
      var meta = self.cardDefinition(card.label);
      var button = makeEl('button', 'qf-card' + (state.selected.indexOf(card.uid) !== -1 ? ' is-selected' : ''));
      button.type = 'button';
      button.style.setProperty('--qf-card-color', (meta && meta.color) || '#f0b429');
      self.appendCardArt(button, meta);
      button.appendChild(makeEl('div', 'qf-card-suit', (meta && meta.suit) || 'card'));
      button.appendChild(makeEl('div', 'qf-card-label', card.label));
      if (meta && meta.value) button.appendChild(makeEl('div', 'qf-card-value', String(meta.value)));
      button.addEventListener('click', function () {
        if (!self.activity || !self.activity.cardState) return;
        var current = self.activity.cardState.selected;
        var index = current.indexOf(card.uid);
        if (index >= 0) current.splice(index, 1);
        else current.push(card.uid);
        self.renderActivity();
      });
      hand.appendChild(button);
    });
    if (!state.hand.length) hand.appendChild(makeEl('div', 'qf-activity-meta', 'No cards in hand.'));
    panel.appendChild(hand);

    var cardRules = game.rules || [];
    if (cardRules.length) {
      panel.appendChild(makeEl('div', 'qf-activity-label', 'Scoring sets'));
      var ruleList = makeEl('div', 'qf-card-rules');
      cardRules.forEach(function (rule) {
        var row = makeEl('div', 'qf-card-rule');
        var copy = makeEl('div', '');
        copy.appendChild(makeEl('div', '', rule.name || 'Set'));
        copy.appendChild(makeEl('small', '', rule.cards.join(' + ')));
        if (rule.description) copy.appendChild(makeEl('small', '', ' \u2014 ' + rule.description));
        row.appendChild(copy);
        row.appendChild(makeEl('div', 'qf-card-rule-points', '+' + (Number(rule.points) || 0)));
        ruleList.appendChild(row);
      });
      panel.appendChild(ruleList);
    }

    if (state.feedback) {
      panel.appendChild(
        makeEl(
          'div',
          'qf-activity-feedback ' + (state.feedbackKind === 'success' ? 'is-success' : 'is-failure'),
          state.feedback
        )
      );
    }

    var footer = makeEl('div', 'qf-activity-footer');
    var meta = makeEl('div', 'qf-activity-meta');
    meta.textContent = state.selected.length + ' selected \u00b7 ' + state.deck.length + ' cards left in deck';
    footer.appendChild(meta);
    var actions = makeEl('div', 'qf-activity-actions');
    var clear = makeEl('button', 'qf-activity-secondary', 'Clear');
    clear.type = 'button';
    clear.disabled = !state.selected.length;
    clear.addEventListener('click', function () {
      if (!self.activity || !self.activity.cardState) return;
      self.activity.cardState.selected = [];
      self.renderActivity();
    });
    actions.appendChild(clear);
    var leave = makeEl('button', 'qf-activity-secondary', 'Leave');
    leave.type = 'button';
    leave.addEventListener('click', function () { self.cancelActivity(); });
    actions.appendChild(leave);
    var play = makeEl('button', 'qf-activity-primary', 'Play selected');
    play.type = 'button';
    play.disabled = !state.selected.length;
    play.addEventListener('click', function () { self.playSelectedCards(); });
    actions.appendChild(play);
    footer.appendChild(actions);
    panel.appendChild(footer);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);
    this.activityEl = backdrop;
    setTimeout(function () {
      var focusTarget = panel.querySelector('button');
      if (focusTarget) focusTarget.focus();
    }, 0);
  };

  Game.prototype.renderActivity = function () {
    var activity = this.activity;
    if (!activity) return;
    var definition = activity.definition;
    if (activity.cardState && definition.kind === 'cards') {
      if (definition.cardGame && definition.cardGame.mode === 'mystery') this.renderMysteryActivity();
      else if (definition.cardGame && definition.cardGame.mode === 'adventure') this.renderAdventureActivity();
      else this.renderCardActivity();
      return;
    }
    ensureActivityStyles();
    this.removeActivityOverlay();
    var self = this;
    var backdrop = makeEl('div', 'qf-activity-backdrop');
    var panel = makeEl('div', 'qf-activity-panel' + (definition.mode === 'fullscreen' ? ' is-fullscreen' : ''));
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', definition.title || definition.name || 'Activity');

    var head = makeEl('div', 'qf-activity-head');
    var heading = makeEl('div', 'qf-activity-heading');
    heading.appendChild(makeEl('div', 'qf-activity-kicker', definition.kind + ' \u00b7 ' + definition.mode));
    heading.appendChild(makeEl('h2', 'qf-activity-title', definition.title || definition.name || 'Activity'));
    head.appendChild(heading);
    var close = makeEl('button', 'qf-activity-close', '\u00d7');
    close.type = 'button';
    close.title = 'Leave activity';
    close.addEventListener('click', function () { self.cancelActivity(); });
    head.appendChild(close);
    panel.appendChild(head);

    if (definition.instructions) panel.appendChild(makeEl('p', 'qf-activity-copy', definition.instructions));

    (definition.widgets || []).forEach(function (widget) {
      var wrap = makeEl('div', 'qf-activity-widget');
      wrap.appendChild(makeEl('div', 'qf-activity-label', widget.label || 'Input'));
      if (widget.type === 'text' || widget.type === 'number') {
        var input = makeEl('input', 'qf-activity-input');
        input.type = widget.type === 'number' ? 'number' : 'text';
        input.placeholder = widget.placeholder || '';
        input.value = self.activityValue(widget);
        if (widget.min != null && widget.min !== 0) input.min = String(widget.min);
        if (widget.max != null && widget.max !== 0) input.max = String(widget.max);
        if (widget.step != null && widget.step > 0) input.step = String(widget.step);
        input.addEventListener('input', function () {
          if (!self.activity) return;
          self.activity.values[widget.id] = input.value;
        });
        input.addEventListener('keydown', function (event) {
          if (event.key === 'Enter') {
            event.preventDefault();
            self.submitActivity();
          }
        });
        wrap.appendChild(input);
      } else if (widget.type === 'choice') {
        var options = widget.options || [];
        if (!options.length) wrap.appendChild(makeEl('div', 'qf-activity-meta', 'No options configured.'));
        var choiceRow = makeEl('div', 'qf-activity-buttons');
        options.forEach(function (option) {
          var button = makeEl('button', 'qf-activity-choice' + (self.activityValue(widget) === option ? ' is-selected' : ''), option);
          button.type = 'button';
          button.addEventListener('click', function () {
            if (!self.activity) return;
            self.activity.values[widget.id] = option;
            self.renderActivity();
          });
          choiceRow.appendChild(button);
        });
        wrap.appendChild(choiceRow);
      } else if (widget.type === 'sequence') {
        var sequence = self.activityValue(widget);
        wrap.appendChild(makeEl('div', 'qf-activity-meta', sequence.length ? 'Sequence: ' + sequence.join(' \u2192 ') : 'Choose a sequence.'));
        var sequenceRow = makeEl('div', 'qf-activity-buttons');
        (widget.options || []).forEach(function (option) {
          var button = makeEl('button', 'qf-activity-choice', option);
          button.type = 'button';
          button.addEventListener('click', function () {
            if (!self.activity) return;
            var current = self.activityValue(widget);
            self.activity.values[widget.id] = current.concat([option]);
            self.renderActivity();
          });
          sequenceRow.appendChild(button);
        });
        var clear = makeEl('button', 'qf-activity-secondary', 'Clear');
        clear.type = 'button';
        clear.addEventListener('click', function () {
          if (!self.activity) return;
          self.activity.values[widget.id] = [];
          self.renderActivity();
        });
        sequenceRow.appendChild(clear);
        wrap.appendChild(sequenceRow);
      } else if (widget.type === 'grid') {
        var selected = self.activityValue(widget);
        var grid = makeEl('div', 'qf-activity-grid');
        grid.style.setProperty('--qf-cols', String(Math.max(1, Number(widget.cols) || 1)));
        var count = Math.max(1, (Number(widget.rows) || 1) * (Number(widget.cols) || 1));
        for (var cellIndex = 0; cellIndex < count; cellIndex += 1) {
          var cell = makeEl(
            'button',
            'qf-activity-cell' + (selected.indexOf(cellIndex) !== -1 ? ' is-selected' : ''),
            (widget.cells && widget.cells[cellIndex]) || String(cellIndex + 1)
          );
          cell.type = 'button';
          (function (index, button) {
            button.addEventListener('click', function () {
              if (!self.activity) return;
              var values = self.activityValue(widget).slice();
              var position = values.indexOf(index);
              if (position >= 0) values.splice(position, 1);
              else values.push(index);
              self.activity.values[widget.id] = values;
              self.renderActivity();
            });
          })(cellIndex, cell);
          grid.appendChild(cell);
        }
        wrap.appendChild(grid);
      }
      panel.appendChild(wrap);
    });

    if (activity.feedback) {
      panel.appendChild(
        makeEl(
          'div',
          'qf-activity-feedback ' + (activity.feedbackKind === 'success' ? 'is-success' : 'is-failure'),
          activity.feedback
        )
      );
    }

    var footer = makeEl('div', 'qf-activity-footer');
    var meta = makeEl('div', 'qf-activity-meta');
    var attempts = Number(definition.attempts) || 0;
    meta.textContent = attempts > 0
      ? 'Attempt ' + Math.min(activity.attemptsUsed + 1, attempts) + ' of ' + attempts
      : activity.attemptsUsed > 0
        ? 'Attempts: ' + activity.attemptsUsed
        : 'No attempt limit';
    footer.appendChild(meta);
    var actions = makeEl('div', 'qf-activity-actions');
    var leave = makeEl('button', 'qf-activity-secondary', 'Leave');
    leave.type = 'button';
    leave.addEventListener('click', function () { self.cancelActivity(); });
    actions.appendChild(leave);
    var submit = makeEl('button', 'qf-activity-primary', 'Submit');
    submit.type = 'button';
    submit.addEventListener('click', function () { self.submitActivity(); });
    actions.appendChild(submit);
    footer.appendChild(actions);
    panel.appendChild(footer);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);
    this.activityEl = backdrop;
    setTimeout(function () {
      var focusTarget = panel.querySelector('input, button');
      if (focusTarget) focusTarget.focus();
    }, 0);
  };

  Game.prototype.presentChoice = function (prompt, options) {
    var self = this;
    return new Promise(function (resolve) {
      self.choice = { prompt: prompt, options: options || [] };
      self.choiceResolve = resolve;
    });
  };

  Game.prototype.chooseOption = function (option) {
    if (!this.choice) return;
    var resolve = this.choiceResolve;
    this.choice = null;
    this.choiceResolve = null;
    if (resolve) resolve(option);
  };

  Game.prototype.playTransition = async function (style, ms) {
    var duration = Math.max(0, Number(ms) || 0);
    if (this.project.reducedMotion) return;
    if (style === 'wipe') {
      this.wipeAnim = { start: now(), ms: duration || 500 };
      await this.delay(duration || 500);
      this.wipeAnim = null;
      return;
    }
    await this.fade(1, duration / 2 || 250);
    await this.fade(0, duration / 2 || 250);
  };

  Game.prototype.triggerShake = function (intensity, ms) {
    if (this.project.reducedMotion) return;
    this.shakeAnim = { start: now(), intensity: Number(intensity) || 6, ms: Math.max(1, Number(ms) || 500) };
  };

  Game.prototype.preloadCharacter = function (ch) {
    if (!ch) return;
    if (ch.spriteSheet) this.image(ch.spriteSheet);
    var sprites = ch.sprites;
    if (!sprites) return;
    for (var i = 0; i < DIRS.length; i += 1) {
      var set = sprites[DIRS[i]];
      if (!set) continue;
      if (set.idle) this.image(set.idle);
      var walk = set.walk || [];
      for (var j = 0; j < walk.length; j += 1) this.image(walk[j]);
    }
  };

  Game.prototype.characterSpriteFrame = function (ch, dir, moving, phase) {
    var sprites = ch.sprites;
    if (!sprites) return null;
    var order = [dir, 'down', 'left', 'right', 'up'];
    for (var i = 0; i < order.length; i += 1) {
      var set = sprites[order[i]];
      if (!set) continue;
      var walk = set.walk || [];
      if (moving && walk.length) {
        var fps = ch.animationFps || 8;
        var frame = Math.floor((phase * fps) / 9);
        return this.image(walk[frame % walk.length]);
      }
      if (set.idle) return this.image(set.idle);
      if (walk.length) return this.image(walk[0]);
    }
    return null;
  };

  Game.prototype.loadRoom = function (roomId, pos, silent) {
    var room = this.project.rooms.filter(function (r) {
      return r.id === roomId;
    })[0];
    if (!room) return;
    this.room = room;
    this.roomW = Math.max(160, Number(room.width) || this.W);
    this.roomH = Math.max(120, Number(room.height) || this.H);
    this.grid = buildGrid(room, this.roomW, this.roomH);
    this.path = [];
    this.player.moving = false;
    this.player.anim = null;
    var target = pos || room.playerStart;
    this.player.x = clamp(target.x, 0, this.roomW);
    this.player.y = clamp(target.y, 0, this.roomH);
    this.player.dir = 'down';
    this.player.phase = 0;
    this.camera.x = this.roomW <= this.W ? 0 : clamp(this.player.x - this.W / 2, 0, this.roomW - this.W);
    this.camera.y = this.roomH <= this.H ? 0 : clamp(this.player.y - this.H / 2, 0, this.roomH - this.H);
    this.npcs = this.project.characters
      .filter(function (c) {
        return !c.isPlayer && c.startRoomId === room.id;
      })
      .map(function (c) {
        return {
          ch: c,
          x: c.startPos.x,
          y: c.startPos.y,
          dir: c.facing || 'down',
          moving: false,
          phase: 0,
          path: [],
          walkResolve: null,
          anim: null,
          wanderTimer: 1.5 + Math.random() * 2,
          home: { x: c.startPos.x, y: c.startPos.y },
        };
      });
    if (room.background) this.image(room.background);
    this.preloadCharacter(this.playerChar);
    for (var i = 0; i < this.npcs.length; i += 1) {
      this.preloadCharacter(this.npcs[i].ch);
    }
    this.closeDialogue();
    if (!silent) this.toast(room.name, '#e6edf3', 2200);
    this.hover = null;
    if (this.screen === 'game') this.playRoomAudio();
  };

  Game.prototype.actorFor = function (characterId) {
    if (this.playerChar && characterId === this.playerChar.id) {
      return { id: this.playerChar.id, x: this.player.x, y: this.player.y, height: this.playerChar.height || 72 };
    }
    for (var i = 0; i < this.npcs.length; i += 1) {
      if (this.npcs[i].ch.id === characterId) {
        var npc = this.npcs[i];
        return { id: npc.ch.id, x: npc.x, y: npc.y, height: npc.ch.height || 72 };
      }
    }
    return null;
  };

  Game.prototype.toast = function (text, color, duration) {
    this.toasts.push({ text: text, color: color || '#e6edf3', start: now(), duration: duration || 2400 });
    if (this.toasts.length > 3) this.toasts.shift();
  };

  Game.prototype.setMode = function (mode) {
    if (mode === 'use' && !this.selectedItem) return;
    this.mode = mode;
    if (mode !== 'use') this.selectedItem = null;
  };

  Game.prototype.cycleMode = function () {
    if (this.ending || this.helpOpen || this.dialogue) return;
    if (this.selectedItem) {
      this.selectedItem = null;
      this.mode = 'walk';
      return;
    }
    var idx = MODES.indexOf(this.mode);
    this.mode = MODES[(idx + 1) % MODES.length];
  };

  Game.prototype.selectItem = function (itemId) {
    if (this.selectedItem === itemId) {
      this.selectedItem = null;
      this.mode = 'walk';
      return;
    }
    this.selectedItem = itemId;
    this.mode = 'use';
  };

  Game.prototype.updateMovement = function (dt) {
    if (!this.path.length) {
      this.player.moving = false;
      return;
    }
    var p = this.player;
    var target = this.path[0];
    var dx = target.x - p.x;
    var dy = target.y - p.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var step = (this.project.walkSpeed || 110) * dt;
    if (dist <= step || dist < 0.6) {
      p.x = target.x;
      p.y = target.y;
      this.path.shift();
      if (!this.path.length) {
        p.moving = false;
        if (this.walkResolve) {
          var resolve = this.walkResolve;
          this.walkResolve = null;
          resolve();
        }
      }
      return;
    }
    var nx = dx / dist;
    var ny = dy / dist;
    p.x += nx * step;
    p.y += ny * step;
    p.moving = true;
    p.phase += dt * 9;
    this.footstepClock = (this.footstepClock || 0) + dt;
    if (this.footstepClock >= 0.34) {
      this.footstepClock = 0;
      this.playSound(this.project.footstepSoundId, 0.45);
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      p.dir = dx > 0 ? 'right' : 'left';
    } else {
      p.dir = dy > 0 ? 'down' : 'up';
    }
  };

  Game.prototype.walkTo = function (point) {
    var self = this;
    if (!point) return Promise.resolve();
    var path = findPath(this.grid, { x: this.player.x, y: this.player.y }, point);
    if (!path.length) return Promise.resolve();
    if (this.walkResolve) {
      var previous = this.walkResolve;
      this.walkResolve = null;
      previous();
    }
    this.path = path;
    return new Promise(function (resolve) {
      self.walkResolve = resolve;
    });
  };

  Game.prototype.approachPoint = function (target) {
    if (target.kind === 'hotspot') {
      var hs = target.hotspot;
      return hs.walkTo || centroid(hs.polygon);
    }
    if (target.kind === 'character') {
      var actor = this.actorFor(target.character.id);
      if (actor) {
        var side = this.player.x < actor.x ? -1 : 1;
        return { x: actor.x + side * 34, y: actor.y + 6 };
      }
    }
    return null;
  };

  Game.prototype.facePoint = function (point) {
    if (!point) return;
    var dx = point.x - this.player.x;
    var dy = point.y - this.player.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.player.dir = dx > 0 ? 'right' : 'left';
    } else {
      this.player.dir = dy > 0 ? 'down' : 'up';
    }
  };

  Game.prototype.faceCharacter = function (characterId) {
    var actor = this.actorFor(characterId);
    if (actor) this.facePoint(actor);
  };

  Game.prototype.pickTarget = function (p) {
    if (!this.room || !this.mouse.inside) return null;
    if (p.x < 0 || p.y < 0 || p.x > this.W || p.y > this.H) return null;
    var world = { x: p.x + this.camera.x, y: p.y + this.camera.y };
    for (var i = 0; i < this.npcs.length; i += 1) {
      var npc = this.npcs[i];
      var npcH = this.actorHeight(npc.ch, npc.y);
      var half = Math.max(13, npcH * 0.23);
      if (
        world.x >= npc.x - half &&
        world.x <= npc.x + half &&
        world.y >= npc.y - npcH - 6 &&
        world.y <= npc.y + 8
      ) {
        return { kind: 'character', character: npc.ch };
      }
    }
    var hotspots = this.room.hotspots || [];
    for (var j = hotspots.length - 1; j >= 0; j -= 1) {
      if (pointInPolygon(world, hotspots[j].polygon)) {
        return { kind: 'hotspot', hotspot: hotspots[j] };
      }
    }
    return null;
  };

  Game.prototype.handleClick = function (p) {
    if (this.screen === 'title') {
      this.handleTitleClick(p);
      return;
    }
    if (this.ending) {
      this.restart();
      return;
    }
    if (this.activity) return;
    if (this.questsOpen) {
      if (!this.ui.questPanelRect || !contains(this.ui.questPanelRect, p) || contains(this.ui.questCloseRect, p)) {
        this.questsOpen = false;
      }
      return;
    }
    if (this.journalOpen) {
      if (!this.ui.journalPanelRect || !contains(this.ui.journalPanelRect, p) || contains(this.ui.journalCloseRect, p)) {
        this.journalOpen = false;
      }
      return;
    }
    if (this.historyOpen) {
      if (!this.ui.historyPanelRect || !contains(this.ui.historyPanelRect, p) || contains(this.ui.historyCloseRect, p)) {
        this.historyOpen = false;
      }
      return;
    }
    if (this.pauseOpen) {
      this.handlePauseClick(p);
      return;
    }
    if (this.choice) {
      for (var c = 0; c < this.ui.choiceRects.length; c += 1) {
        if (contains(this.ui.choiceRects[c], p)) {
          this.chooseOption(this.ui.choiceRects[c].option);
          return;
        }
      }
      return;
    }
    if (this.helpOpen) {
      this.helpOpen = false;
      return;
    }
    if (this.speech) {
      this.skipSpeech();
      return;
    }
    if (this.dialogue) {
      this.clickDialogue(p);
      return;
    }
    if (this.acting) return;

    if (this.ui.menuRect && contains(this.ui.menuRect, p)) {
      this.pauseOpen = true;
      this.savePanel = null;
      return;
    }
    if (this.ui.helpRect && contains(this.ui.helpRect, p)) {
      this.helpOpen = true;
      return;
    }
    if (this.ui.questRect && contains(this.ui.questRect, p)) {
      this.questsOpen = true;
      this.journalOpen = false;
      this.historyOpen = false;
      this.pauseOpen = false;
      this.helpOpen = false;
      this.savePanel = null;
      return;
    }
    if (this.ui.journalRect && contains(this.ui.journalRect, p)) {
      this.journalOpen = true;
      this.historyOpen = false;
      return;
    }
    if (this.ui.invButtonRect && contains(this.ui.invButtonRect, p)) {
      this.toggleInventory();
      return;
    }
    for (var i = 0; i < this.ui.modeRects.length; i += 1) {
      if (contains(this.ui.modeRects[i], p)) {
        this.setMode(this.ui.modeRects[i].mode);
        return;
      }
    }

    // The score badge is display-only; it must not walk the player or click
    // through to whatever hotspot happens to be behind it.
    if (this.isOverHud(p)) return;

    var target = this.pickTarget(p);
    var world = { x: p.x + this.camera.x, y: p.y + this.camera.y };
    if (!target) {
      this.clickFx = { x: world.x, y: world.y, start: now() };
      this.walkTo(world);
      return;
    }
    if (this.mode === 'walk') {
      var point = this.approachPoint(target);
      this.clickFx = point ? { x: point.x, y: point.y, start: now() } : { x: world.x, y: world.y, start: now() };
      this.walkTo(point);
      return;
    }
    this.perform(target, this.mode);
  };

  Game.prototype.tryCombine = function (itemId) {
    if (!this.selectedItem || this.selectedItem === itemId) return false;
    var combinations = this.project.combinations || [];
    var combo = combinations.filter(function (item) {
      return (
        (item.itemA === this.selectedItem && item.itemB === itemId) ||
        (item.itemA === itemId && item.itemB === this.selectedItem)
      );
    }, this)[0];
    if (!combo) return false;
    var self = this;
    var token = ++this.token;
    this.acting = true;
    if (combo.removeA && this.inv[combo.itemA]) delete this.inv[combo.itemA];
    if (combo.removeB && this.inv[combo.itemB]) delete this.inv[combo.itemB];
    if (combo.resultItemId) this.inv[combo.resultItemId] = true;
    this.selectedItem = null;
    this.mode = 'walk';
    this.playSound(this.project.footstepSoundId, 0.3);
    this.runSequence(combo.actions).then(function () {
      if (token === self.token) self.acting = false;
      var result = combo.resultItemId ? self.getItem(combo.resultItemId) : null;
      if (result) self.toast('Created: ' + result.name, GOLD);
    });
    return true;
  };

  Game.prototype.perform = async function (target, mode) {
    if (this.acting) return;
    var token = ++this.token;
    this.acting = true;
    try {
      var point = this.approachPoint(target);
      await this.walkTo(point);
      if (token !== this.token) return;
      this.facePoint(point);
      if (target.kind === 'character' && mode === 'talk' && this.dialogueTopics(target.character).length) {
        this.openDialogue(target.character);
        return;
      }
      await this.interact(target, mode, token);
    } finally {
      if (token === this.token) this.acting = false;
    }
  };

  Game.prototype.interact = async function (target, mode, token) {
    var actions = [];
    var name = '';
    var isCharacter = target.kind === 'character';
    if (isCharacter) {
      name = target.character.name;
      var charUse = (target.character.interactions && target.character.interactions.use) || {};
      actions =
        mode === 'use' && this.selectedItem
          ? charUse[this.selectedItem] || []
          : (target.character.interactions && target.character.interactions[mode]) || [];
    } else {
      name = target.hotspot.name;
      var hsUse = (target.hotspot.interactions && target.hotspot.interactions.use) || {};
      actions =
        mode === 'use' && this.selectedItem
          ? hsUse[this.selectedItem] || []
          : (target.hotspot.interactions && target.hotspot.interactions[mode]) || [];
    }
    if (actions && actions.length) {
      await this.execList(actions, token);
      return;
    }
    var item = this.selectedItem ? this.getItem(this.selectedItem) : null;
    var line;
    if (mode === 'look') {
      line = isCharacter ? 'You look at ' + name + '. Nothing unusual.' : 'You see nothing special about the ' + name + '.';
    } else if (mode === 'talk') {
      line = isCharacter ? name + ' has nothing to say.' : 'It has nothing to say.';
    } else if (mode === 'use' && item) {
      line = isCharacter
        ? 'You try the ' + item.name + ' on ' + name + '. They are not impressed.'
        : 'You try the ' + item.name + ' on the ' + name + '. Nothing happens.';
    } else {
      line = 'That does not do anything.';
    }
    await this.say('narrator', line);
  };

  Game.prototype.runSequence = async function (actions) {
    if (!actions || !actions.length) return;
    var token = ++this.token;
    this.acting = true;
    try {
      await this.execList(actions, token);
    } finally {
      if (token === this.token) this.acting = false;
    }
  };

  Game.prototype.execList = async function (actions, token) {
    if (!actions) return;
    for (var i = 0; i < actions.length; i += 1) {
      if (token !== this.token) return;
      await this.execAction(actions[i], token);
    }
  };

  Game.prototype.execAction = async function (action, token) {
    if (!action) return;
    switch (action.type) {
      case 'say':
        await this.say(action.speaker, action.text);
        break;
      case 'giveItem':
        if (action.itemId && !this.inv[action.itemId]) {
          this.inv[action.itemId] = true;
          var item = this.getItem(action.itemId);
          if (item) this.toast('Added to inventory: ' + item.name, GOLD);
        }
        break;
      case 'removeItem':
        if (this.inv[action.itemId]) {
          delete this.inv[action.itemId];
          if (this.selectedItem === action.itemId) {
            this.selectedItem = null;
            this.mode = 'walk';
          }
          var removed = this.getItem(action.itemId);
          if (removed) this.toast('Used up: ' + removed.name, '#9aa4b2');
        }
        break;
      case 'setFlag':
        this.flags[action.flag] = action.value !== false;
        break;
      case 'setVariable':
        if (action.variable) {
          this.variables[action.variable] = coerceValue(action.value, this.variableType(action.variable));
        }
        break;
      case 'addVariable':
        if (action.variable) {
          var variableType = this.variableType(action.variable);
          if (variableType === 'number') {
            this.variables[action.variable] =
              (Number(this.variables[action.variable]) || 0) + (Number(action.amount) || 0);
          } else if (variableType === 'text') {
            this.variables[action.variable] = String(this.variables[action.variable] || '') + String(action.amount || '');
          }
        }
        break;
      case 'ifFlag':
        await this.execList(
          !!this.flags[action.flag] === (action.value !== false) ? action.then : action.otherwise,
          token
        );
        break;
      case 'ifVariable':
        await this.execList(
          this.variableMatches(action.variable, action.operator || 'eq', action.value) ? action.then : action.otherwise,
          token
        );
        break;
      case 'ifItem':
        await this.execList(this.inv[action.itemId] ? action.then : action.otherwise, token);
        break;
      case 'goToRoom':
        await this.goToRoom(action.roomId, action.x, action.y, token);
        break;
      case 'addScore':
        this.score += Number(action.amount) || 0;
        break;
      case 'wait':
        await this.delay(Math.max(0, Number(action.ms) || 0));
        break;
      case 'playSound':
        this.playSound(action.soundId || action.audioId, action.volume);
        break;
      case 'playMusic':
        this.playMusic(action.musicId || action.audioId, action.volume);
        break;
      case 'stopMusic':
        this.stopAudio();
        break;
      case 'moveCharacter':
        await this.walkActorTo(action.characterId, action.x != null ? { x: action.x, y: action.y } : null);
        break;
      case 'faceDirection':
        var facingActor = this.actorFor(action.characterId);
        if (facingActor) {
          if (action.characterId === this.playerChar.id) this.player.dir = action.direction || 'down';
          else {
            var facingNpc = this.npcs.filter(function (npc) { return npc.ch.id === action.characterId; })[0];
            if (facingNpc) facingNpc.dir = action.direction || 'down';
          }
        }
        break;
      case 'animate':
        await this.setActorAnimation(action.characterId, action.animationId, action.wait);
        break;
      case 'transition':
        await this.playTransition(action.style, action.ms);
        break;
      case 'shake':
        this.triggerShake(action.intensity, action.ms);
        break;
      case 'choice':
        var picked = await this.presentChoice(action.prompt, action.options || []);
        if (picked && picked.actions) await this.execList(picked.actions, token);
        break;
      case 'journal':
        this.updateJournal(action.entryId, action.mode || 'add');
        break;
      case 'runScript':
        var script = (this.project.scripts || []).filter(function (item) {
          return item.id === action.scriptId;
        })[0];
        if (script) {
          this.scriptDepth = (this.scriptDepth || 0) + 1;
          if (this.scriptDepth > 24) {
            this.scriptDepth -= 1;
            this.toast('Action group recursion stopped', '#fca5a5');
            break;
          }
          try {
            await this.execList(script.actions, token);
          } finally {
            this.scriptDepth -= 1;
          }
        }
        break;
      case 'openActivity':
        var activityResult = await this.presentActivity(action.activityId);
        if (activityResult.solved) await this.execList(action.onSuccess || [], token);
        else if (activityResult.cancelled) await this.execList(action.onCancel || [], token);
        else await this.execList(action.onFailure || [], token);
        break;
      case 'setQuest':
        await this.setQuestState(action.questId, action.state || 'active', token);
        break;
      case 'advanceQuest':
        await this.advanceQuest(action.questId, action.stageId || '', token);
        break;
      case 'completeObjective':
        await this.completeQuestObjective(action.questId, action.objectiveId, token);
        break;
      case 'win':
        this.closeDialogue();
        this.questsOpen = false;
        this.cancelActivity();
        this.path = [];
        this.player.moving = false;
        this.pauseOpen = false;
        this.helpOpen = false;
        this.savePanel = null;
        this.ending = {
          title: action.title || 'The End',
          text: action.text || 'Thanks for playing.',
          score: this.score,
        };
        this.acting = false;
        break;
      default:
        break;
    }
  };

  Game.prototype.delay = function (ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  };

  Game.prototype.say = function (speaker, text) {
    var self = this;
    var clean = String(text || '');
    if (!clean) return Promise.resolve();
    this.recordDialogue(speaker, clean);
    var speakerId = speaker === 'player' && this.playerChar ? this.playerChar.id : speaker;
    var speakerCh = this.getCharacter(speakerId);
    var talkActor = null;
    if (speakerCh && speakerCh.talkAnimationId) {
      talkActor = speakerId === this.playerChar.id
        ? this.player
        : this.npcs.filter(function (npc) { return npc.ch.id === speakerId; })[0];
      if (talkActor) talkActor.anim = { id: speakerCh.talkAnimationId, start: now() };
    }
    return new Promise(function (resolve) {
      var speed = Number(self.project.textSpeed);
      var full = !(speed > 0);
      var duration = clamp(700 + clean.length * 34, 900, 6200);
      self.speech = {
        speaker: speaker,
        text: clean,
        start: now(),
        duration: duration,
        full: full,
        fullAt: full ? now() : 0,
      };
      self.speechResolve = function () {
        if (talkActor) talkActor.anim = null;
        self.speech = null;
        self.speechResolve = null;
        resolve();
      };
    });
  };

  Game.prototype.recordDialogue = function (speaker, text) {
    var name = speaker;
    if (speaker === 'narrator') name = 'Narrator';
    else if (speaker === 'player' && this.playerChar) name = this.playerChar.name;
    else {
      var character = this.getCharacter(speaker);
      if (character) name = character.name;
    }
    this.dialogueHistory.push({ speaker: name, text: String(text || '') });
    if (this.dialogueHistory.length > 60) this.dialogueHistory.shift();
  };

  Game.prototype.skipSpeech = function () {
    if (!this.speech) return;
    var t = now();
    if (!this.speech.full) {
      this.speech.full = true;
      this.speech.fullAt = t;
      return;
    }
    if (t - (this.speech.fullAt || 0) < DOCK_ADVANCE_MS) return;
    var resolve = this.speechResolve;
    this.speech = null;
    this.speechResolve = null;
    if (resolve) resolve();
  };

  Game.prototype.syncDockVisibility = function () {
    if (!this.dock) return;
    var show = this.screen === 'game' && !this.ending;
    if (show === this.dockVisible) return;
    this.dockVisible = show;
    this.dock.hidden = !show;
    this.dockKey = '';
    this.resize();
  };

  Game.prototype.dockSignature = function () {
    var topics = this.currentTopics.map(function (topic) { return topic.id; }).join(',');
    var choiceOptions = this.choice
      ? this.choice.options.map(function (option) { return option.id; }).join(',')
      : '';
    return [
      this.screen,
      this.ending ? 1 : 0,
      this.pauseOpen ? 1 : 0,
      this.helpOpen ? 1 : 0,
      this.acting ? 1 : 0,
      this.dialogue ? this.dialogue.characterId : '',
      topics,
      this.speech ? this.speech.speaker : '',
      this.choice ? this.choice.prompt + '|' + choiceOptions : '',
      this.invVisible ? 1 : 0,
      this.inventoryIds().join(','),
      this.selectedItem || '',
      this.room ? this.room.id : '',
    ].join('~');
  };

  Game.prototype.buildDock = function () {
    var dock = this.dock;
    if (!dock) return;
    var previousInventoryScroll = this.dockInvEl ? this.dockInvEl.scrollTop : 0;
    dock.textContent = '';
    this.dockTextEl = null;
    this.dockContinueEl = null;
    this.dockInvEl = null;
    dock.classList.remove('is-live');

    var ch = this.dialogue ? this.getCharacter(this.dialogue.characterId) : null;
    var speakerId = this.speech
      ? (this.speech.speaker === 'player' && this.playerChar ? this.playerChar.id : this.speech.speaker)
      : null;
    var speaker = speakerId ? this.getCharacter(speakerId) : null;
    var portraitCh = speaker || ch;
    var main = makeEl('div', 'qf-dock-main');
    var kicker = this.choice
      ? 'Decision'
      : this.speech
        ? (speaker ? speaker.name : 'Narration')
        : ch
          ? ch.name + ' \u00b7 conversation'
          : this.room
            ? this.room.name
            : 'Adventure';
    main.appendChild(makeEl('div', 'qf-dock-kicker', kicker));

    var body = makeEl('div', 'qf-dock-body');
    if (portraitCh && portraitCh.portrait) {
      var portrait = document.createElement('img');
      portrait.className = 'qf-dock-portrait';
      portrait.src = portraitCh.portrait;
      portrait.alt = '';
      body.appendChild(portrait);
    }
    var copy = makeEl('div', 'qf-dock-copy');
    var text = makeEl('div', 'qf-dock-text');
    if (this.speech) {
      text.textContent = this.speech.text;
      this.dockTextEl = text;
    } else if (this.choice) {
      text.textContent = this.choice.prompt;
    } else if (ch) {
      text.textContent = 'What would you like to ask about?';
    } else {
      text.textContent = 'Click the ground to walk, or choose a verb above and click something in the scene.';
    }
    copy.appendChild(text);
    if (!this.speech) {
      copy.appendChild(
        makeEl(
          'div',
          'qf-dock-hint',
          this.choice
            ? 'Pick one option to continue.'
            : ch
              ? 'Choose a reply, or leave the conversation.'
              : 'Dialogue, choices and inventory stay below the scene.'
        )
      );
    }
    body.appendChild(copy);
    main.appendChild(body);

    if (this.speech) {
      dock.classList.add('is-live');
      var actions = makeEl('div', 'qf-dock-actions');
      var cont = makeEl('button', 'qf-dock-continue', 'Reveal full text');
      cont.type = 'button';
      cont.setAttribute('data-qf-action', 'advance');
      actions.appendChild(cont);
      main.appendChild(actions);
      this.dockContinueEl = cont;
    } else if (!this.choice && !this.dialogue && !this.acting) {
      var hintActions = makeEl('div', 'qf-dock-actions');
      var hintButton = makeEl('button', 'qf-dock-continue', 'Need a hint?');
      hintButton.type = 'button';
      hintButton.title = 'Show the next required action for the current quest';
      hintButton.setAttribute('data-qf-action', 'hint');
      hintActions.appendChild(hintButton);
      main.appendChild(hintActions);
    }

    dock.appendChild(main);

    var side = null;
    if (this.choice) {
      side = makeEl('div', 'qf-dock-side is-wide');
      side.appendChild(makeEl('div', 'qf-dock-side-title', 'Choose'));
      var choiceList = makeEl('div', 'qf-dock-side-list');
      for (var c = 0; c < this.choice.options.length; c += 1) {
        var option = this.choice.options[c];
        var optionBtn = makeEl('button', 'qf-dock-btn', option.text);
        optionBtn.type = 'button';
        optionBtn.setAttribute('data-qf-action', 'choice');
        optionBtn.setAttribute('data-qf-index', String(c));
        choiceList.appendChild(optionBtn);
      }
      side.appendChild(choiceList);
    } else if (ch) {
      side = makeEl('div', 'qf-dock-side');
      side.appendChild(
        makeEl('div', 'qf-dock-side-title', this.speech ? 'Replies after this line' : 'Replies')
      );
      var replyList = makeEl('div', 'qf-dock-side-list');
      var repliesLocked = !!this.speech || !!this.acting;
      for (var t = 0; t < this.currentTopics.length; t += 1) {
        var topic = this.currentTopics[t];
        var topicBtn = makeEl('button', 'qf-dock-btn', topic.option);
        topicBtn.type = 'button';
        topicBtn.disabled = repliesLocked;
        topicBtn.setAttribute('data-qf-action', 'topic');
        topicBtn.setAttribute('data-qf-topic', topic.id);
        replyList.appendChild(topicBtn);
      }
      side.appendChild(replyList);
      var leave = makeEl('button', 'qf-dock-btn qf-dock-leave', 'Leave conversation');
      leave.type = 'button';
      leave.disabled = repliesLocked;
      leave.setAttribute('data-qf-action', 'leave');
      side.appendChild(leave);
    } else {
      side = makeEl('div', 'qf-dock-side');
      side.appendChild(makeEl('div', 'qf-dock-side-title', 'Inventory'));
      if (!this.invVisible) {
        side.appendChild(makeEl('div', 'qf-dock-empty', 'The inventory panel is hidden.'));
        var showInv = makeEl('button', 'qf-dock-btn', 'Show inventory');
        showInv.type = 'button';
        showInv.setAttribute('data-qf-action', 'inventory-toggle');
        side.appendChild(showInv);
      } else {
        var ids = this.inventoryIds();
        if (!ids.length) {
          side.appendChild(makeEl('div', 'qf-dock-empty', 'No items yet. Items you pick up appear here.'));
        } else {
          var grid = makeEl('div', 'qf-dock-inv');
          for (var i = 0; i < ids.length; i += 1) {
            var item = this.getItem(ids[i]);
            if (!item) continue;
            var slot = document.createElement('button');
            slot.type = 'button';
            slot.className = 'qf-inv-slot' + (item.spell ? ' is-spell' : '') + (this.selectedItem === item.id ? ' is-selected' : '');
            slot.title = item.name;
            slot.setAttribute('aria-label', item.name);
            slot.setAttribute('data-qf-action', 'item');
            slot.setAttribute('data-qf-item', item.id);
            if (item.icon) {
              var icon = document.createElement('img');
              icon.src = item.icon;
              icon.alt = '';
              slot.appendChild(icon);
            } else {
              var fallback = makeEl('span', 'qf-inv-fallback', (item.name || '?').charAt(0).toUpperCase());
              fallback.style.background = item.color || '#c9a45c';
              slot.appendChild(fallback);
            }
            grid.appendChild(slot);
          }
          side.appendChild(grid);
          this.dockInvEl = grid;
        }
        side.appendChild(makeEl('div', 'qf-dock-meta', 'Tab or the bag button hides the inventory.'));
      }
    }
    dock.appendChild(side);
    if (this.dockInvEl) this.dockInvEl.scrollTop = previousInventoryScroll;
  };

  Game.prototype.updateDock = function () {
    if (!this.dock) return;
    this.syncDockVisibility();
    if (!this.dockVisible) return;
    var ch = this.dialogue ? this.getCharacter(this.dialogue.characterId) : null;
    if (ch) this.currentTopics = this.dialogueTopics(ch);
    var sig = this.dockSignature();
    if (sig !== this.dockKey) {
      this.dockKey = sig;
      this.buildDock();
    }
    var inactive = !!this.pauseOpen || !!this.journalOpen || !!this.historyOpen || !!this.questsOpen || !!this.activity;
    this.dock.classList.toggle('is-inactive', inactive || !!this.helpOpen);
    this.dock.style.pointerEvents = inactive ? 'none' : 'auto';

    var t = now();
    if (this.speech && this.dockTextEl) {
      var speed = Number(this.project.textSpeed);
      var visible = this.speech.text;
      if (!this.speech.full && speed > 0) {
        visible = this.speech.text.slice(0, Math.max(1, Math.floor(((t - this.speech.start) / 1000) * speed)));
      }
      if (this.dockTextEl.textContent !== visible) this.dockTextEl.textContent = visible;
    }
    if (this.speech && this.dockContinueEl) {
      var ready = this.speech.full && t - (this.speech.fullAt || 0) >= DOCK_ADVANCE_MS;
      var label = !this.speech.full ? 'Reveal full text' : ready ? 'Continue \u25b8' : 'Reading\u2026';
      if (this.dockContinueEl.textContent !== label) this.dockContinueEl.textContent = label;
      this.dockContinueEl.disabled = this.speech.full && !ready;
    }
  };

  Game.prototype.handleDockClick = function (event) {
    if (!this.dockVisible || this.pauseOpen) return;
    if (this.helpOpen) {
      this.helpOpen = false;
      return;
    }
    var target = event.target && event.target.closest ? event.target.closest('[data-qf-action]') : null;
    if (!target) {
      if (this.speech) this.skipSpeech();
      return;
    }
    event.preventDefault();
    var action = target.getAttribute('data-qf-action');
    if (action === 'advance') {
      this.skipSpeech();
    } else if (action === 'topic') {
      var id = target.getAttribute('data-qf-topic');
      var topic = this.currentTopics.filter(function (entry) { return entry.id === id; })[0];
      if (topic) this.chooseTopic(topic);
    } else if (action === 'leave') {
      this.closeDialogue();
    } else if (action === 'choice') {
      var index = Number(target.getAttribute('data-qf-index'));
      if (this.choice && this.choice.options[index]) this.chooseOption(this.choice.options[index]);
    } else if (action === 'item') {
      this.activateInventoryItem(target.getAttribute('data-qf-item'));
    } else if (action === 'inventory-toggle') {
      this.toggleInventory();
    } else if (action === 'hint') {
      this.showHint();
    }
  };

  Game.prototype.activateInventoryItem = function (itemId) {
    if (!itemId || !this.inv[itemId]) return;
    if (this.selectedItem && this.selectedItem !== itemId && this.tryCombine(itemId)) return;
    this.selectItem(itemId);
  };

  Game.prototype.fade = function (target, ms) {
    var self = this;
    this.fadeAnim = { from: this.overlayAlpha, to: target, start: now(), ms: ms };
    return new Promise(function (resolve) {
      self.fadeResolve = resolve;
    });
  };

  Game.prototype.goToRoom = async function (roomId, x, y, token) {
    var exists = this.project.rooms.some(function (r) {
      return r.id === roomId;
    });
    if (!exists) return;
    this.closeDialogue();
    this.path = [];
    this.player.moving = false;
    this.hover = null;
    await this.fade(1, 200);
    this.loadRoom(roomId, x != null && y != null ? { x: x, y: y } : null, true);
    await this.fade(0, 240);
    this.toast(this.room.name, '#e6edf3', 2000);
    await this.runRoomEntry(this.room, token);
  };

  Game.prototype.runRoomEntry = async function (room, token) {
    if (!room || !room.onEnter || !room.onEnter.length) return;
    if (token != null) await this.execList(room.onEnter, token);
    else this.runSequence(room.onEnter);
  };

  Game.prototype.conditionMet = function (condition) {
    if (!condition) return true;
    switch (condition.type) {
      case 'flag':
        return !!this.flags[condition.key];
      case 'noFlag':
        return !this.flags[condition.key];
      case 'hasItem':
        return !!this.inv[condition.key];
      case 'noItem':
        return !this.inv[condition.key];
      case 'variable':
        return this.variableMatches(condition.key, condition.operator || 'eq', condition.value);
      case 'questActive':
        return !!this.quests[condition.key] && this.quests[condition.key].state === 'active';
      case 'questComplete':
        return !!this.quests[condition.key] && this.quests[condition.key].state === 'complete';
      case 'questStage':
        return !!this.quests[condition.key] && this.quests[condition.key].stageId === condition.value;
      case 'questObjective':
        return !!this.quests[condition.key] && !!this.quests[condition.key].objectives[condition.value];
      case 'activitySolved':
        return !!this.solvedActivities[condition.key];
      default:
        return true;
    }
  };

  Game.prototype.initialVariables = function () {
    var values = {};
    var definitions = this.project.variables || [];
    for (var i = 0; i < definitions.length; i += 1) {
      var definition = definitions[i];
      if (!definition || !definition.name) continue;
      values[definition.name] = coerceValue(definition.initial, definition.type);
    }
    return values;
  };

  Game.prototype.initialJournal = function () {
    var state = {};
    var entries = this.project.journal || [];
    for (var i = 0; i < entries.length; i += 1) {
      if (entries[i] && entries[i].id && entries[i].initial) {
        state[entries[i].id] = { active: true, completed: false };
      }
    }
    return state;
  };

  Game.prototype.initialQuests = function () {
    var result = {};
    var definitions = this.project.quests || [];
    for (var i = 0; i < definitions.length; i += 1) {
      var definition = definitions[i];
      if (!definition || !definition.id) continue;
      var stages = definition.stages || [];
      var state = {
        questId: definition.id,
        state: definition.initial === 'active' || definition.initial === 'complete' ? definition.initial : 'hidden',
        stageId: null,
        objectives: {},
        completedAt: definition.initial === 'complete' ? Date.now() : null,
      };
      if (state.state === 'active' && stages[0]) {
        state.stageId = stages[0].id;
        for (var o = 0; o < (stages[0].objectives || []).length; o += 1) {
          state.objectives[stages[0].objectives[o].id] = false;
        }
        if (stages[0].journalEntryId) {
          this.journal[stages[0].journalEntryId] = { active: true, completed: false };
        }
      } else if (state.state === 'complete' && stages.length) {
        state.stageId = stages[stages.length - 1].id;
        for (var s = 0; s < stages.length; s += 1) {
          for (var j = 0; j < (stages[s].objectives || []).length; j += 1) {
            state.objectives[stages[s].objectives[j].id] = true;
          }
          if (stages[s].journalEntryId) {
            this.journal[stages[s].journalEntryId] = { active: true, completed: true };
          }
        }
      }
      result[definition.id] = state;
    }
    return result;
  };

  Game.prototype.questDefinition = function (id) {
    var definitions = this.project.quests || [];
    for (var i = 0; i < definitions.length; i += 1) {
      if (definitions[i].id === id) return definitions[i];
    }
    return null;
  };

  Game.prototype.questStage = function (definition, stageId) {
    var stages = (definition && definition.stages) || [];
    for (var i = 0; i < stages.length; i += 1) {
      if (stages[i].id === stageId) return stages[i];
    }
    return null;
  };

  Game.prototype.runQuestActions = async function (actions, token) {
    if (!actions || !actions.length) return;
    if (token != null) await this.execList(actions, token);
    else await this.runSequence(actions);
  };

  Game.prototype.enterQuestStage = async function (state, stage, token) {
    var definition = this.questDefinition(state.questId);
    if (!definition || !stage) return;
    state.stageId = stage.id;
    state.objectives = {};
    for (var i = 0; i < (stage.objectives || []).length; i += 1) {
      state.objectives[stage.objectives[i].id] = false;
    }
    if (stage.journalEntryId) this.updateJournal(stage.journalEntryId, 'add');
    await this.runQuestActions(stage.onEnter, token);
  };

  Game.prototype.startQuest = async function (questId, token) {
    var definition = this.questDefinition(questId);
    if (!definition) return;
    var state = this.quests[questId];
    if (state && state.state === 'active') return;
    if (state && state.state === 'complete' && !definition.repeatable) return;
    state = { state: 'active', stageId: null, objectives: {}, completedAt: null };
    state.questId = questId;
    this.quests[questId] = state;
    var stage = (definition.stages || [])[0];
    if (!stage) {
      state.state = 'complete';
      return;
    }
    await this.enterQuestStage(state, stage, token);
    this.toast('Quest started: ' + definition.title, TEAL);
  };

  Game.prototype.completeQuest = async function (questId, token) {
    var definition = this.questDefinition(questId);
    var state = this.quests[questId];
    if (!definition || !state) return;
    if (state.state === 'complete' && !definition.repeatable) return;
    state.state = 'complete';
    state.completedAt = Date.now();
    var stage = this.questStage(definition, state.stageId);
    if (stage && stage.journalEntryId) this.updateJournal(stage.journalEntryId, 'complete');
    await this.runQuestActions(definition.rewards, token);
    this.toast('Quest complete: ' + definition.title, TEAL);
  };

  Game.prototype.advanceQuest = async function (questId, stageId, token) {
    var definition = this.questDefinition(questId);
    if (!definition) return;
    var state = this.quests[questId];
    if (!state || state.state !== 'active') {
      await this.startQuest(questId, token);
      state = this.quests[questId];
      if (!stageId || !state || state.state !== 'active') return;
    }
    var stages = definition.stages || [];
    var currentIndex = -1;
    for (var i = 0; i < stages.length; i += 1) {
      if (stages[i].id === state.stageId) {
        currentIndex = i;
        break;
      }
    }
    var current = currentIndex >= 0 ? stages[currentIndex] : null;
    if (current) {
      if (current.journalEntryId) this.updateJournal(current.journalEntryId, 'complete');
      await this.runQuestActions(current.onComplete, token);
    }
    var targetIndex = currentIndex < 0 ? 0 : currentIndex + 1;
    if (stageId) {
      for (var s = 0; s < stages.length; s += 1) {
        if (stages[s].id === stageId) {
          targetIndex = s;
          break;
        }
      }
    }
    if (targetIndex >= 0 && targetIndex < stages.length) {
      await this.enterQuestStage(state, stages[targetIndex], token);
    } else {
      await this.completeQuest(questId, token);
    }
  };

  Game.prototype.setQuestState = async function (questId, stateName, token) {
    var definition = this.questDefinition(questId);
    if (!definition) return;
    if (stateName === 'active') {
      await this.startQuest(questId, token);
      return;
    }
    if (stateName === 'complete') {
      await this.completeQuest(questId, token);
      return;
    }
    var state = this.quests[questId] || { stageId: null, objectives: {}, completedAt: null };
    state.state = stateName === 'failed' ? 'failed' : 'hidden';
    if (state.state === 'hidden') {
      state.stageId = null;
      state.objectives = {};
      state.completedAt = null;
    }
    this.quests[questId] = state;
  };

  Game.prototype.completeQuestObjective = async function (questId, objectiveId, token) {
    var definition = this.questDefinition(questId);
    var state = this.quests[questId];
    if (!definition || !state || state.state !== 'active') return;
    var stage = this.questStage(definition, state.stageId);
    if (!stage) return;
    state.objectives[objectiveId] = true;
    var required = (stage.objectives || []).filter(function (objective) { return !objective.optional; });
    var complete = required.length > 0 && required.every(function (objective) { return !!state.objectives[objective.id]; });
    if (complete) await this.advanceQuest(questId, '', token);
  };

  Game.prototype.activeObjectiveHint = function () {
    var definitions = this.project.quests || [];
    for (var i = 0; i < definitions.length; i += 1) {
      var definition = definitions[i];
      var state = definition && this.quests[definition.id];
      if (!state || state.state !== 'active') continue;
      var stage = this.questStage(definition, state.stageId);
      if (!stage) continue;
      var objectives = (stage.objectives || []).slice().sort(function (a, b) {
        return Number(!!a.optional) - Number(!!b.optional);
      });
      for (var o = 0; o < objectives.length; o += 1) {
        var objective = objectives[o];
        if (state.objectives[objective.id]) continue;
        var hint = String(objective.hint || '').trim() || String(objective.text || '').trim();
        if (hint) return hint;
      }
      var stageHint = String(stage.text || '').trim();
      if (stageHint) return stageHint;
    }
    return '';
  };

  Game.prototype.showHint = function () {
    if (this.activity || this.choice || this.ending || this.acting || this.speech || this.dialogue) return;
    var hint = this.activeObjectiveHint();
    if (!hint) {
      this.toast('No hint is available yet. Explore the room and try an interaction.', GOLD);
      return;
    }
    this.say('narrator', 'Hint \u2014 ' + hint);
  };

  Game.prototype.variableDefinition = function (name) {
    var definitions = this.project.variables || [];
    for (var i = 0; i < definitions.length; i += 1) {
      if (definitions[i].name === name) return definitions[i];
    }
    return null;
  };

  Game.prototype.variableType = function (name) {
    var definition = this.variableDefinition(name);
    return definition ? definition.type : 'text';
  };

  Game.prototype.variableMatches = function (name, operator, expected) {
    var definition = this.variableDefinition(name);
    var type = definition ? definition.type : 'text';
    var actual = Object.prototype.hasOwnProperty.call(this.variables, name)
      ? this.variables[name]
      : definition
        ? definition.initial
        : '';
    var left = coerceValue(actual, type);
    var right = coerceValue(expected, type);
    switch (operator) {
      case 'ne':
        return left !== right;
      case 'gt':
        return type === 'number' ? Number(left) > Number(right) : String(left) > String(right);
      case 'gte':
        return type === 'number' ? Number(left) >= Number(right) : String(left) >= String(right);
      case 'lt':
        return type === 'number' ? Number(left) < Number(right) : String(left) < String(right);
      case 'lte':
        return type === 'number' ? Number(left) <= Number(right) : String(left) <= String(right);
      case 'contains':
        return String(left).toLowerCase().indexOf(String(right).toLowerCase()) !== -1;
      default:
        return left === right;
    }
  };

  Game.prototype.updateJournal = function (entryId, mode) {
    var entries = this.project.journal || [];
    var entry = entries.filter(function (item) { return item.id === entryId; })[0];
    if (!entry) return;
    var state = this.journal[entry.id] || { active: false, completed: false };
    state.active = true;
    if (mode === 'complete') state.completed = true;
    this.journal[entry.id] = state;
    this.toast((mode === 'complete' ? 'Objective complete: ' : 'Journal updated: ') + entry.title, GOLD);
  };

  Game.prototype.dialogueTopics = function (character) {
    var self = this;
    return (character.dialog || []).filter(function (topic) {
      if (topic.once && self.used[topic.id]) return false;
      return self.conditionMet(topic.condition);
    });
  };

  Game.prototype.openDialogue = function (character) {
    this.path = [];
    this.player.moving = false;
    this.faceCharacter(character.id);
    this.dialogue = { characterId: character.id };
    this.currentTopics = this.dialogueTopics(character);
  };

  Game.prototype.closeDialogue = function () {
    this.dialogue = null;
    this.currentTopics = [];
  };

  Game.prototype.availableTopics = function () {
    return this.currentTopics;
  };

  Game.prototype.chooseTopic = function (topic) {
    if (!this.dialogue || this.acting) return;
    if (this.speech) {
      this.skipSpeech();
      return;
    }
    if (topic.once) this.used[topic.id] = true;
    var self = this;
    var token = ++this.token;
    this.acting = true;
    this.execList(topic.actions, token).then(function () {
      if (token === self.token) self.acting = false;
    });
  };

  Game.prototype.restart = function () {
    this.newGame();
    this.toast('The adventure begins again', GOLD, 2200);
  };

  /* ---------------------------- rendering --------------------------- */

  Game.prototype.render = function () {
    var ctx = this.ctx;
    var W = this.W;
    var H = this.H;
    var s = this.scale * this.dpr;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070a0e';
    ctx.fillRect(0, 0, W, H);

    this.syncDockVisibility();
    if (this.screen === 'title') {
      this.drawTitle(ctx);
      this.drawToasts(ctx);
      this.drawFade(ctx);
      this.drawCursor(ctx);
      this.updateDock();
      return;
    }

    var shakeX = 0;
    var shakeY = 0;
    if (this.shakeAnim && !this.reducedMotion) {
      var sp = 1 - clamp((now() - this.shakeAnim.start) / this.shakeAnim.ms, 0, 1);
      shakeX = (Math.random() * 2 - 1) * this.shakeAnim.intensity * sp;
      shakeY = (Math.random() * 2 - 1) * this.shakeAnim.intensity * sp;
    }
    ctx.save();
    ctx.translate(-this.camera.x + shakeX, -this.camera.y + shakeY);
    if (this.room) this.drawBackground(ctx);
    this.drawHover(ctx);
    this.drawActors(ctx);
    this.drawClickFx(ctx);
    ctx.restore();
    this.drawHud(ctx);
    this.drawToasts(ctx);
    this.drawFade(ctx);
    this.drawEnding(ctx);
    this.drawHelp(ctx);
    if (this.questsOpen) this.drawQuests(ctx);
    if (this.journalOpen) this.drawJournal(ctx);
    if (this.historyOpen) this.drawHistory(ctx);
    if (this.pauseOpen) this.drawPause(ctx);
    if (this.debug) this.drawDebug(ctx);
    this.drawCursor(ctx);
    this.updateDock();
  };

  Game.prototype.drawBackground = function (ctx) {
    var room = this.room;
    var roomW = this.roomWidth();
    var roomH = this.roomHeight();
    if (room.background) {
      var entry = this.image(room.background);
      if (entry && entry.ready) {
        ctx.drawImage(entry.img, 0, 0, roomW, roomH);
        return;
      }
    }
    ctx.fillStyle = room.placeholder || '#243447';
    ctx.fillRect(0, 0, roomW, roomH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.font = '600 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(room.name, roomW / 2, roomH / 2);
    ctx.textAlign = 'left';
  };

  Game.prototype.paintRoomBase = function (ctx) {
    var room = this.room;
    if (!room) return;
    var roomW = this.roomWidth();
    var roomH = this.roomHeight();
    if (room.background) {
      var entry = this.image(room.background);
      if (entry && entry.ready) {
        ctx.drawImage(entry.img, 0, 0, roomW, roomH);
        return;
      }
    }
    ctx.fillStyle = room.placeholder || '#243447';
    ctx.fillRect(0, 0, roomW, roomH);
  };

  Game.prototype.drawWalkBehindLayers = function (ctx, feetY) {
    var masks = (this.room && this.room.walkBehind) || [];
    for (var i = 0; i < masks.length; i += 1) {
      var mask = masks[i];
      if (!mask || !mask.polygon || mask.polygon.length < 3) continue;
      var maskBottom = -Infinity;
      for (var b = 0; b < mask.polygon.length; b += 1) maskBottom = Math.max(maskBottom, mask.polygon[b].y);
      var baseline = Math.min(typeof mask.baseline === 'number' ? mask.baseline : Infinity, maskBottom);
      if (feetY > baseline) continue;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(mask.polygon[0].x, mask.polygon[0].y);
      for (var j = 1; j < mask.polygon.length; j += 1) {
        ctx.lineTo(mask.polygon[j].x, mask.polygon[j].y);
      }
      ctx.closePath();
      ctx.clip();
      this.paintRoomBase(ctx);
      ctx.restore();
    }
  };

  Game.prototype.drawHover = function (ctx) {
    if (!this.hover) return;
    if (this.hover.kind === 'hotspot') {
      var poly = this.hover.hotspot.polygon;
      if (!poly || poly.length < 3) return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (var i = 1; i < poly.length; i += 1) ctx.lineTo(poly[i].x, poly[i].y);
      ctx.closePath();
      // Running games use a soft hover wash only; mask outlines belong to the editor.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.restore();
    } else if (this.hover.kind === 'character') {
      var actor = this.actorFor(this.hover.character.id);
      if (!actor) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(actor.x, actor.y + 2, 18, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  Game.prototype.drawActors = function (ctx) {
    var self = this;
    var actors = [];
    for (var i = 0; i < this.npcs.length; i += 1) {
      actors.push({
        ch: this.npcs[i].ch,
        x: this.npcs[i].x,
        y: this.npcs[i].y,
        dir: this.npcs[i].dir,
        moving: this.npcs[i].moving,
        phase: this.npcs[i].phase,
        anim: this.npcs[i].anim,
      });
    }
    if (this.playerChar) {
      actors.push({
        ch: this.playerChar,
        x: this.player.x,
        y: this.player.y,
        dir: this.player.dir,
        moving: this.player.moving,
        phase: this.player.phase,
        anim: this.player.anim,
      });
    }
    actors.sort(function (a, b) {
      return a.y - b.y;
    });
    this.actorHeads = {};
    for (var j = 0; j < actors.length; j += 1) {
      var actor = actors[j];
      var h = this.actorHeight(actor.ch, actor.y);
      var ox = Number(actor.ch.spriteOffsetX) || 0;
      var oy = Number(actor.ch.spriteOffsetY) || 0;
      var sx = actor.x + ox;
      var sy = actor.y + oy;
      this.actorHeads[actor.ch.id] = {
        x: actor.x - this.camera.x,
        y: sy - h - 6 - this.camera.y,
        name: actor.ch.name,
        color: actor.ch.speechColor || GOLD,
      };
      var sprite = actor.anim
        ? this.animationFrame(actor.ch, actor.anim)
        : actor.ch.sprites
          ? this.characterSpriteFrame(actor.ch, actor.dir, actor.moving, actor.phase)
          : null;
      if (sprite) {
        if (!sprite.ready) {
          drawFigure(ctx, Object.assign({}, actor.ch, { height: h }), sx, sy, actor.dir, actor.moving, actor.phase);
        } else {
          var spriteWidth = (sprite.img.width || 1) * (h / (sprite.img.height || 1));
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 1, spriteWidth * 0.36, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(sprite.img, sx - spriteWidth / 2, sy - h, spriteWidth, h);
          ctx.restore();
        }
      } else if (actor.ch.spriteSheet) {
        var entry = this.image(actor.ch.spriteSheet);
        var fw = actor.ch.frameWidth || 32;
        var fh = actor.ch.frameHeight || 64;
        if (entry && entry.ready) {
          var cols = Math.max(1, Math.floor(entry.img.width / fw));
          var row = Math.max(0, DIRS.indexOf(actor.dir));
          var frame = actor.moving ? Math.floor(actor.phase) % cols : 0;
          var dw = fw * (h / fh);
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 1, dw * 0.36, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(entry.img, frame * fw, row * fh, fw, fh, sx - dw / 2, sy - h, dw, h);
          ctx.restore();
        } else {
          drawFigure(ctx, Object.assign({}, actor.ch, { height: h }), sx, sy, actor.dir, actor.moving, actor.phase);
        }
      } else {
        drawFigure(ctx, Object.assign({}, actor.ch, { height: h }), sx, sy, actor.dir, actor.moving, actor.phase);
      }
      this.drawWalkBehindLayers(ctx, actor.y);
    }
  };

  Game.prototype.drawClickFx = function (ctx) {
    if (!this.clickFx) return;
    var t = clamp((now() - this.clickFx.start) / 520, 0, 1);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.clickFx.x, this.clickFx.y, 4 + t * 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(this.clickFx.x, this.clickFx.y, 2, 0, Math.PI * 2);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.restore();
  };

  function drawHudKeyChip(ctx, cx, y, key) {
    if (!key) return;
    ctx.font = 'bold 8px ' + FONT;
    var width = Math.ceil(ctx.measureText(key).width) + 8;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.82)';
    roundRect(ctx, cx - width / 2, y, width, 11, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(230,237,243,0.72)';
    ctx.textAlign = 'center';
    ctx.fillText(key, cx, y + 8);
    ctx.textAlign = 'left';
  }

  function drawHudTooltip(ctx, target, W) {
    var key = target.tooltipKey || target.key;
    var text = target.label + (key ? '  \u00b7  ' + key : '');
    ctx.font = '600 10px ' + FONT;
    var width = Math.ceil(ctx.measureText(text).width) + 18;
    var x = clamp(target.rect.x + target.rect.w / 2 - width / 2, 6, W - width - 6);
    var y = target.rect.y + target.rect.h + 16;
    ctx.fillStyle = 'rgba(6, 10, 15, 0.95)';
    roundRect(ctx, x, y, width, 19, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f2f6fb';
    ctx.textAlign = 'center';
    ctx.fillText(text, x + width / 2, y + 13);
    ctx.textAlign = 'left';
  }

  Game.prototype.drawHud = function (ctx) {
    var W = this.W;
    var H = this.H;
    var self = this;
    var hudTargets = [];
    this.ui.modeRects = [];
    var modes = ['walk', 'look', 'interact', 'talk'];
    var modeLabels = ['Walk', 'Look', 'Interact', 'Talk'];
    for (var i = 0; i < modes.length; i += 1) {
      var rect = { x: 10 + i * 36, y: 10, w: 30, h: 30, mode: modes[i] };
      this.ui.modeRects.push(rect);
      hudTargets.push({ rect: rect, label: modeLabels[i], key: String(i + 1) });
      var active = this.mode === modes[i] || (modes[i] === 'interact' && this.mode === 'use');
      ctx.fillStyle = active ? GOLD : 'rgba(8, 12, 18, 0.72)';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 7);
      ctx.fill();
      ctx.strokeStyle = active ? 'rgba(240,180,41,0.9)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawModeIcon(ctx, modes[i], rect.x + rect.w / 2, rect.y + rect.h / 2, active ? '#1a1206' : '#c7d3e0', 20);
    }

    // Quests
    var questBtn = { x: W - 178, y: 10, w: 28, h: 28 };
    this.ui.questRect = questBtn;
    hudTargets.push({ rect: questBtn, label: 'Quest log', key: 'Q' });
    ctx.fillStyle = this.questsOpen ? 'rgba(79, 209, 197, 0.2)' : 'rgba(8, 12, 18, 0.72)';
    roundRect(ctx, questBtn.x, questBtn.y, questBtn.w, questBtn.h, 7);
    ctx.fill();
    ctx.strokeStyle = this.questsOpen ? 'rgba(79, 209, 197, 0.95)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawQuestGlyph(ctx, questBtn.x + questBtn.w / 2, questBtn.y + questBtn.h / 2, this.questsOpen ? TEAL : '#c7d3e0', 17);

    // Journal
    var journalBtn = { x: W - 142, y: 10, w: 28, h: 28 };
    this.ui.journalRect = journalBtn;
    hudTargets.push({ rect: journalBtn, label: 'Journal', key: 'J' });
    ctx.fillStyle = this.journalOpen ? 'rgba(240, 180, 41, 0.2)' : 'rgba(8, 12, 18, 0.72)';
    roundRect(ctx, journalBtn.x, journalBtn.y, journalBtn.w, journalBtn.h, 7);
    ctx.fill();
    ctx.strokeStyle = this.journalOpen ? 'rgba(240, 180, 41, 0.9)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawJournalGlyph(ctx, journalBtn.x + journalBtn.w / 2, journalBtn.y + journalBtn.h / 2, this.journalOpen ? GOLD : '#c7d3e0', 17);

    // Inventory toggle
    var invBtn = { x: W - 106, y: 10, w: 28, h: 28 };
    this.ui.invButtonRect = invBtn;
    hudTargets.push({ rect: invBtn, label: 'Inventory', key: 'Tab' });
    ctx.fillStyle = this.invVisible ? 'rgba(240, 180, 41, 0.2)' : 'rgba(8, 12, 18, 0.72)';
    roundRect(ctx, invBtn.x, invBtn.y, invBtn.w, invBtn.h, 7);
    ctx.fill();
    ctx.strokeStyle = this.invVisible ? 'rgba(240, 180, 41, 0.9)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawBag(ctx, invBtn.x + invBtn.w / 2, invBtn.y + invBtn.h / 2, this.invVisible ? GOLD : '#c7d3e0', 18);

    // Menu button
    var menu = { x: W - 70, y: 10, w: 28, h: 28 };
    this.ui.menuRect = menu;
    hudTargets.push({ rect: menu, label: 'Pause menu', key: 'M' });
    ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
    roundRect(ctx, menu.x, menu.y, menu.w, menu.h, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.stroke();
    drawMenuGlyph(ctx, menu.x + menu.w / 2, menu.y + menu.h / 2, '#c7d3e0', 16);

    // Help button
    var help = { x: W - 38, y: 10, w: 28, h: 28 };
    this.ui.helpRect = help;
    hudTargets.push({ rect: help, label: 'Help', key: '?', tooltipKey: 'H / ?' });
    ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
    roundRect(ctx, help.x, help.y, help.w, help.h, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.stroke();
    drawHelpGlyph(ctx, help.x + help.w / 2, help.y + help.h / 2, '#c7d3e0', 17);

    if (this.project.showScore) {
      var scoreText = 'SCORE  ' + this.score;
      ctx.font = 'bold 11px ' + FONT;
      var scoreWidth = Math.ceil(ctx.measureText(scoreText).width) + 18;
      var scoreRect = { x: questBtn.x - scoreWidth - 10, y: 10, w: scoreWidth, h: 28 };
      this.ui.scoreRect = scoreRect;
      hudTargets.push({ rect: scoreRect, label: 'Score' });
      ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
      roundRect(ctx, scoreRect.x, scoreRect.y, scoreRect.w, scoreRect.h, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.textAlign = 'center';
      ctx.fillText(scoreText, scoreRect.x + scoreRect.w / 2, scoreRect.y + 18);
      ctx.textAlign = 'left';
    } else {
      this.ui.scoreRect = null;
    }

    var hoveredHud = null;
    for (var h = 0; h < hudTargets.length; h += 1) {
      var hudTarget = hudTargets[h];
      if (hudTarget.key) {
        drawHudKeyChip(ctx, hudTarget.rect.x + hudTarget.rect.w / 2, hudTarget.rect.y + hudTarget.rect.h + 3, hudTarget.key);
      }
      if (this.mouse.inside && contains(hudTarget.rect, this.mouse)) hoveredHud = hudTarget;
    }
    if (hoveredHud) drawHudTooltip(ctx, hoveredHud, W);

    // Hover label
    if (this.hover && !this.dialogue) {
      var name = this.hover.kind === 'character' ? this.hover.character.name : this.hover.hotspot.name;
      var verb = MODE_VERB[this.mode] || '';
      if (this.mode === 'use' && this.selectedItem) {
        var item = this.getItem(this.selectedItem);
        verb = (item && item.spell ? 'Cast ' : 'Use ') + (item ? item.name : 'item');
      }
      var label = verb + ' ' + name;
      ctx.font = '600 12px ' + FONT;
      var tw = ctx.measureText(label).width;
      var lw = tw + 24;
      var lx = (W - lw) / 2;
      var ly = 10;
      ctx.fillStyle = 'rgba(8, 12, 18, 0.82)';
      roundRect(ctx, lx, ly, lw, 26, 13);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f2f6fb';
      ctx.textAlign = 'center';
      ctx.fillText(label, W / 2, ly + 17);
      ctx.textAlign = 'left';
    }
  };

  Game.prototype.drawSpeech = function (ctx) {
    if (!this.speech) return;
    var W = this.W;
    var H = this.H;
    var speech = this.speech;
    var speed = Number(this.project.textSpeed);
    var visibleText = speech.text;
    if (!speech.full && speed > 0) {
      visibleText = speech.text.slice(0, Math.max(1, Math.floor(((now() - speech.start) / 1000) * speed)));
    }
    var speakerId = speech.speaker === 'player' && this.playerChar ? this.playerChar.id : speech.speaker;
    var ch = this.getCharacter(speakerId);
    var actor = ch ? this.actorHeads[ch.id] : null;

    if (!actor) {
      var lines = wrapText(ctx, visibleText, Math.min(500, W - 120));
      var boxW = Math.min(W - 80, 560);
      var lh = 16;
      var boxH = 20 + lines.length * lh;
      var bx = (W - boxW) / 2;
      var bottomOffset = 10;
      if (this.haveInventory() && this.invVisible) bottomOffset = 58;
      if (this.dialogue) bottomOffset = Math.min(190, H * 0.5) + 20;
      var by = H - bottomOffset - boxH;
      ctx.fillStyle = 'rgba(6, 10, 15, 0.9)';
      roundRect(ctx, bx, by, boxW, boxH, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 180, 41, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = 'italic 12px ' + FONT;
      ctx.fillStyle = '#e8eef7';
      for (var i = 0; i < lines.length; i += 1) {
        ctx.fillText(lines[i], bx + 14, by + 20 + i * lh);
      }
      ctx.font = '9px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.textAlign = 'right';
      ctx.fillText('click to continue', bx + boxW - 12, by + boxH - 6);
      ctx.textAlign = 'left';
      return;
    }

    ctx.font = '12px ' + FONT;
    var wrapW = 240;
    var textLines = wrapText(ctx, visibleText, wrapW);
    var name = ch.name;
    ctx.font = 'bold 10px ' + FONT;
    var nameW = ctx.measureText(name.toUpperCase()).width;
    ctx.font = '12px ' + FONT;
    var widest = nameW;
    for (var k = 0; k < textLines.length; k += 1) {
      widest = Math.max(widest, ctx.measureText(textLines[k]).width);
    }
    var portrait = ch.portrait ? this.image(ch.portrait) : null;
    var portraitReady = portrait && portrait.ready;
    var bw = Math.min(310, Math.max(96, widest + 22 + (portraitReady ? 46 : 0)));
    var lh2 = 15;
    var bh = 26 + textLines.length * lh2;
    if (portraitReady) bh = Math.max(bh, 54);
    var tipX = clamp(actor.x, 16, W - 16);
    var bubbleX = clamp(actor.x - bw / 2, 8, W - bw - 8);
    var bubbleY = Math.max(8, actor.y - bh - 12);
    ctx.fillStyle = 'rgba(7, 11, 16, 0.94)';
    roundRect(ctx, bubbleX, bubbleY, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tipX - 5, bubbleY + bh - 1);
    ctx.lineTo(tipX, bubbleY + bh + 7);
    ctx.lineTo(tipX + 5, bubbleY + bh - 1);
    ctx.closePath();
    ctx.fillStyle = 'rgba(7, 11, 16, 0.94)';
    ctx.fill();
    var textX = bubbleX + 11;
    if (portraitReady) {
      ctx.save();
      roundRect(ctx, bubbleX + 7, bubbleY + 7, 38, 38, 4);
      ctx.clip();
      ctx.drawImage(portrait.img, bubbleX + 7, bubbleY + 7, 38, 38);
      ctx.restore();
      textX = bubbleX + 53;
    }
    ctx.font = 'bold 10px ' + FONT;
    ctx.fillStyle = ch.speechColor || GOLD;
    ctx.fillText(name.toUpperCase(), textX, bubbleY + 15);
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = '#eef3f8';
    for (var m = 0; m < textLines.length; m += 1) {
      ctx.fillText(textLines[m], textX, bubbleY + 30 + m * lh2);
    }
  };

  Game.prototype.drawDialogue = function (ctx) {
    this.ui.dialogRects = [];
    if (!this.dialogue) return;
    var ch = this.getCharacter(this.dialogue.characterId);
    if (!ch) {
      this.closeDialogue();
      return;
    }
    var W = this.W;
    var H = this.H;
    var topics = this.dialogueTopics(ch);
    this.currentTopics = topics;
    var rows = topics.slice(0, 7);
    var hasMore = topics.length > rows.length;
    var rowH = 24;
    var panelW = Math.min(W - 40, 470);
    var panelH = 48 + rows.length * rowH + 30 + (hasMore ? 14 : 0);
    var px = (W - panelW) / 2;
    var py = H - panelH - 16;
    ctx.fillStyle = 'rgba(7, 11, 16, 0.95)';
    roundRect(ctx, px, py, panelW, panelH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 13px ' + FONT;
    ctx.fillStyle = ch.speechColor || GOLD;
    ctx.fillText(ch.name, px + 16, py + 24);
    ctx.font = '10px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.textAlign = 'right';
    ctx.fillText('choose a reply', px + panelW - 16, py + 24);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(px + 16, py + 32, panelW - 32, 1);

    for (var i = 0; i < rows.length; i += 1) {
      var topic = rows[i];
      var rect = { x: px + 10, y: py + 42 + i * rowH, w: panelW - 20, h: rowH - 3 };
      rect.topicId = topic.id;
      this.ui.dialogRects.push(rect);
      var hovered = contains(rect, this.mouse);
      if (hovered) {
        ctx.fillStyle = 'rgba(240, 180, 41, 0.16)';
        roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 5);
        ctx.fill();
      }
      ctx.font = '12px ' + FONT;
      ctx.fillStyle = hovered ? '#fff4d6' : '#dbe4ee';
      var prefix = hovered ? '\u203a ' : '  ';
      ctx.fillText(prefix + topic.option, rect.x + 6, rect.y + 15);
    }

    var leaveRect = {
      x: px + 10,
      y: py + 42 + rows.length * rowH + (hasMore ? 14 : 0),
      w: panelW - 20,
      h: rowH - 3,
      leave: true,
    };
    this.ui.dialogRects.push(leaveRect);
    var leaveHover = contains(leaveRect, this.mouse);
    if (leaveHover) {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      roundRect(ctx, leaveRect.x, leaveRect.y, leaveRect.w, leaveRect.h, 5);
      ctx.fill();
    }
    ctx.font = '11px ' + FONT;
    ctx.fillStyle = leaveHover ? '#ffffff' : 'rgba(255,255,255,0.5)';
    ctx.fillText('Leave conversation', leaveRect.x + 6, leaveRect.y + 14);

    if (hasMore) {
      ctx.font = '9px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillText('... ' + (topics.length - rows.length) + ' more replies hidden', px + 16, py + panelH - 10);
    }
  };

  Game.prototype.clickDialogue = function (p) {
    if (this.speech) {
      this.skipSpeech();
      return;
    }
    if (this.acting) return;
    for (var i = 0; i < this.ui.dialogRects.length; i += 1) {
      var rect = this.ui.dialogRects[i];
      if (!contains(rect, p)) continue;
      if (rect.leave) {
        this.closeDialogue();
        return;
      }
      var topic = this.currentTopics.filter(function (t) {
        return t.id === rect.topicId;
      })[0];
      if (topic) this.chooseTopic(topic);
      return;
    }
  };

  Game.prototype.drawInventory = function (ctx) {
    this.ui.invRects = [];
    var W = this.W;
    var H = this.H;
    if (!this.invVisible || !this.haveInventory() || this.dialogue || this.ending) return;
    var barH = 48;
    var y = H - barH;
    ctx.fillStyle = 'rgba(6, 10, 15, 0.88)';
    ctx.fillRect(0, y, W, barH);
    ctx.fillStyle = 'rgba(240, 180, 41, 0.22)';
    ctx.fillRect(0, y, W, 1);
    var ids = this.inventoryIds();
    for (var i = 0; i < ids.length; i += 1) {
      var item = this.getItem(ids[i]);
      if (!item) continue;
      var rect = { x: 8 + i * 44, y: y + 5, w: 38, h: 38, itemId: item.id };
      if (rect.x + rect.w > W - 4) break;
      this.ui.invRects.push(rect);
      var selected = this.selectedItem === item.id;
      var hovered = contains(rect, this.mouse);
      ctx.fillStyle = selected ? 'rgba(240, 180, 41, 0.24)' : hovered ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
      ctx.fill();
      ctx.strokeStyle = selected ? GOLD : item.spell ? 'rgba(196,167,255,0.55)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = selected ? 1.5 : 1;
      ctx.stroke();
      this.drawItemIcon(ctx, item, rect.x + 3, rect.y + 3, rect.w - 6);
      if (hovered) {
        ctx.font = '600 10px ' + FONT;
        var tw = ctx.measureText(item.name).width;
        var lx = clamp(rect.x + rect.w / 2 - tw / 2 - 8, 4, W - tw - 20);
        ctx.fillStyle = 'rgba(6, 10, 15, 0.94)';
        roundRect(ctx, lx, y - 26, tw + 16, 20, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.stroke();
        ctx.fillStyle = '#eef3f8';
        ctx.fillText(item.name, lx + 8, y - 12);
      }
    }
    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'right';
    ctx.fillText('TAB to hide inventory', W - 10, y + barH - 5);
    ctx.textAlign = 'left';
  };

  Game.prototype.drawItemIcon = function (ctx, item, x, y, size) {
    if (item.icon) {
      var entry = this.image(item.icon);
      if (entry && entry.ready) {
        var iconWidth = entry.img.width || 1;
        var iconHeight = entry.img.height || 1;
        var iconScale = Math.min(size / iconWidth, size / iconHeight);
        var iconW = iconWidth * iconScale;
        var iconH = iconHeight * iconScale;
        ctx.drawImage(entry.img, x + (size - iconW) / 2, y + (size - iconH) / 2, iconW, iconH);
        return;
      }
    }
    ctx.fillStyle = item.color || '#c9a45c';
    roundRect(ctx, x + 2, y + 2, size - 4, size - 4, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold ' + Math.round(size * 0.5) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((item.name || '?').charAt(0).toUpperCase(), x + size / 2, y + size / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  };

  Game.prototype.drawMenuButton = function (ctx, rect, label) {
    var hovered = contains(rect, this.mouse);
    ctx.fillStyle = hovered ? '#ffd166' : 'rgba(15, 23, 34, 0.96)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 7);
    ctx.fill();
    ctx.strokeStyle = hovered ? '#ffd166' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = hovered ? '#1a1206' : '#e6edf3';
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    return hovered;
  };

  Game.prototype.drawTitle = function (ctx) {
    var W = this.W;
    var H = this.H;
    var screen = this.project.titleScreen || {};
    var bg = screen.background ? this.image(screen.background) : null;
    if (bg && bg.ready) {
      ctx.drawImage(bg.img, 0, 0, W, H);
    } else if (this.room && this.room.background) {
      var roomBg = this.image(this.room.background);
      if (roomBg && roomBg.ready) ctx.drawImage(roomBg.img, 0, 0, W, H);
      else {
        ctx.fillStyle = this.room.placeholder || '#16202c';
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      var grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#101b28');
      grad.addColorStop(1, '#05080c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = 'rgba(4, 7, 11, 0.62)';
    ctx.fillRect(0, 0, W, H);
    if (this.savePanel) {
      this.drawSavePanel(ctx);
      return;
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillStyle = GOLD;
    ctx.fillText(screen.title || this.project.name || 'Untitled Adventure', W / 2, H / 2 - 44);
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = '#d7e2ee';
    ctx.fillText(screen.subtitle || 'A point-and-click adventure', W / 2, H / 2 - 20);
    if (screen.showAuthor !== false && this.project.author) {
      ctx.font = '10px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillText('by ' + this.project.author, W / 2, H / 2 - 2);
    }
    ctx.font = '11px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    if (screen.startText) ctx.fillText(screen.startText, W / 2, H / 2 + 18);
    this.ui.titleRects = [];
    var buttons = [{ label: 'New Game', action: 'new' }];
    if (this.hasSaves()) {
      buttons.push({ label: 'Continue', action: 'continue' });
      buttons.push({ label: 'Load Game', action: 'load' });
    }
    var bw = 158;
    var bh = 30;
    var startY = H / 2 + 34;
    for (var i = 0; i < buttons.length; i += 1) {
      var rect = { x: W / 2 - bw / 2, y: startY + i * 37, w: bw, h: bh, action: buttons[i].action };
      this.ui.titleRects.push(rect);
      this.drawMenuButton(ctx, rect, buttons[i].label);
    }
    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.fillText('Arrows / WASD move  \u00b7  Click to interact  \u00b7  Esc menu', W / 2, H - 14);
    ctx.textAlign = 'left';
  };

  Game.prototype.handleTitleClick = function (p) {
    if (this.savePanel) {
      for (var s = 0; s < this.ui.saveRects.length; s += 1) {
        if (!contains(this.ui.saveRects[s], p)) continue;
        var slotRect = this.ui.saveRects[s];
        if (slotRect.back) {
          this.savePanel = null;
        } else if (this.saves[slotRect.slot]) {
          this.loadFromSlot(slotRect.slot);
        } else {
          this.toast('That save slot is empty', '#fca5a5');
        }
        return;
      }
      return;
    }
    for (var i = 0; i < this.ui.titleRects.length; i += 1) {
      if (!contains(this.ui.titleRects[i], p)) continue;
      var action = this.ui.titleRects[i].action;
      if (action === 'new') this.newGame();
      else if (action === 'continue') this.continueGame();
      else if (action === 'load') {
        if (this.hasSaves()) this.savePanel = 'load';
        else this.toast('No saved games yet', '#fca5a5');
      }
      return;
    }
  };

  Game.prototype.drawPause = function (ctx) {
    var W = this.W;
    var H = this.H;
    ctx.fillStyle = 'rgba(3, 5, 9, 0.82)';
    ctx.fillRect(0, 0, W, H);
    if (this.savePanel) {
      this.drawSavePanel(ctx);
      return;
    }
    var panelW = Math.min(W - 40, 320);
    var panelH = 244;
    var px = (W - panelW) / 2;
    var py = (H - panelH) / 2;
    ctx.fillStyle = 'rgba(8, 13, 20, 0.98)';
    roundRect(ctx, px, py, panelW, panelH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.4)';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = GOLD;
    ctx.fillText('Paused', W / 2, py + 28);
    ctx.textAlign = 'left';
    var actions = [
      ['Resume', 'resume'],
      ['Save Game', 'save'],
      ['Load Game', 'load'],
      ['Restart', 'restart'],
      ['Title Screen', 'title'],
      ['Fullscreen', 'fullscreen'],
      ['Sound: ' + (this.audioMuted ? 'Off' : 'On'), 'sound'],
      ['Motion: ' + (this.reducedMotion ? 'Reduced' : 'Full'), 'motion'],
      ['Debug Overlay', 'debug'],
    ];
    this.ui.menuRects = [];
    var bw = (panelW - 36) / 2;
    for (var i = 0; i < actions.length; i += 1) {
      var col = i % 2;
      var row = Math.floor(i / 2);
      var rect = {
        x: px + 12 + col * (bw + 12),
        y: py + 46 + row * 36,
        w: bw,
        h: 28,
        action: actions[i][1],
      };
      this.ui.menuRects.push(rect);
      this.drawMenuButton(ctx, rect, actions[i][0]);
    }
    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center';
    ctx.fillText('Esc resumes  \u00b7  F5 saves  \u00b7  F9 loads', W / 2, py + panelH - 10);
    ctx.textAlign = 'left';
  };

  Game.prototype.drawSavePanel = function (ctx) {
    var W = this.W;
    var H = this.H;
    var saveMode = this.savePanel === 'save';
    ctx.fillStyle = 'rgba(3, 5, 9, 0.85)';
    ctx.fillRect(0, 0, W, H);
    var panelW = Math.min(W - 40, 340);
    var panelH = 246;
    var px = (W - panelW) / 2;
    var py = (H - panelH) / 2;
    ctx.fillStyle = 'rgba(8, 13, 20, 0.98)';
    roundRect(ctx, px, py, panelW, panelH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.4)';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = GOLD;
    ctx.fillText(saveMode ? 'Save Game' : 'Load Game', W / 2, py + 28);
    ctx.textAlign = 'left';
    this.ui.saveRects = [];
    for (var i = 0; i < 3; i += 1) {
      var slot = this.saves[i];
      var rect = { x: px + 14, y: py + 44 + i * 54, w: panelW - 28, h: 46, slot: i };
      this.ui.saveRects.push(rect);
      var hovered = contains(rect, this.mouse);
      ctx.fillStyle = hovered ? 'rgba(240, 180, 41, 0.16)' : 'rgba(255,255,255,0.035)';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
      ctx.fill();
      ctx.strokeStyle = hovered ? 'rgba(240, 180, 41, 0.55)' : 'rgba(255,255,255,0.1)';
      ctx.stroke();
      ctx.font = 'bold 11px ' + FONT;
      ctx.fillStyle = '#e6edf3';
      ctx.fillText('Slot ' + (i + 1), rect.x + 12, rect.y + 18);
      ctx.font = '9px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      if (slot) {
        var when = new Date(slot.savedAt || Date.now()).toLocaleString();
        ctx.fillText((slot.roomName || 'Saved game') + '  \u00b7  ' + when, rect.x + 12, rect.y + 34);
      } else {
        ctx.fillText(saveMode ? 'Empty - click to save here' : 'Empty slot', rect.x + 12, rect.y + 34);
      }
    }
    var back = { x: W / 2 - 60, y: py + panelH - 42, w: 120, h: 28, back: true };
    this.ui.saveRects.push(back);
    this.drawMenuButton(ctx, back, 'Back');
  };

  Game.prototype.handlePauseClick = function (p) {
    if (this.savePanel) {
      for (var s = 0; s < this.ui.saveRects.length; s += 1) {
        if (!contains(this.ui.saveRects[s], p)) continue;
        var rect = this.ui.saveRects[s];
        if (rect.back) this.savePanel = null;
        else if (this.savePanel === 'save') this.saveToSlot(rect.slot);
        else this.loadFromSlot(rect.slot);
        return;
      }
      return;
    }
    for (var i = 0; i < this.ui.menuRects.length; i += 1) {
      if (!contains(this.ui.menuRects[i], p)) continue;
      var action = this.ui.menuRects[i].action;
      if (action === 'resume') this.pauseOpen = false;
      else if (action === 'save') this.savePanel = 'save';
      else if (action === 'load') this.savePanel = 'load';
      else if (action === 'restart') {
        this.pauseOpen = false;
        this.newGame();
      } else if (action === 'title') {
        this.pauseOpen = false;
        this.screen = 'title';
        this.stopAudio();
        if (this.audioUnlocked) this.playRoomAudio();
      } else if (action === 'fullscreen') {
        this.toggleFullscreen();
      } else if (action === 'sound') {
        this.toggleAudio();
      } else if (action === 'motion') {
        this.reducedMotion = !this.reducedMotion;
        this.project.reducedMotion = this.reducedMotion;
      } else if (action === 'debug') {
        this.debug = !this.debug;
      }
      return;
    }
  };

  Game.prototype.toggleFullscreen = function () {
    try {
      var el = this.canvas.parentElement || this.canvas;
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen();
    } catch (err) {
      this.toast('Fullscreen is not available', '#fca5a5');
    }
  };

  Game.prototype.drawChoice = function (ctx) {
    this.ui.choiceRects = [];
    if (!this.choice) return;
    var W = this.W;
    var H = this.H;
    ctx.fillStyle = 'rgba(3, 5, 9, 0.42)';
    ctx.fillRect(0, 0, W, H);
    var bw = Math.min(W - 80, 300);
    var rowH = 27;
    var lines = wrapText(ctx, this.choice.prompt, bw - 24);
    var bh = 16 + lines.length * 16 + this.choice.options.length * (rowH + 6) + 8;
    var bx = (W - bw) / 2;
    var by = Math.max(22, H - bh - 72 - (this.haveInventory() && this.invVisible ? 50 : 0));
    ctx.fillStyle = 'rgba(8, 13, 20, 0.97)';
    roundRect(ctx, bx, by, bw, bh, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.5)';
    ctx.stroke();
    ctx.font = 'bold 11px ' + FONT;
    ctx.fillStyle = GOLD;
    for (var l = 0; l < lines.length; l += 1) ctx.fillText(lines[l], bx + 12, by + 19 + l * 16);
    var y = by + 22 + lines.length * 16;
    for (var i = 0; i < this.choice.options.length; i += 1) {
      var option = this.choice.options[i];
      var rect = { x: bx + 10, y: y, w: bw - 20, h: rowH, option: option };
      this.ui.choiceRects.push(rect);
      var hovered = contains(rect, this.mouse);
      ctx.fillStyle = hovered ? 'rgba(240, 180, 41, 0.22)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 5);
      ctx.fill();
      ctx.fillStyle = hovered ? '#ffd166' : '#e6edf3';
      ctx.font = '11px ' + FONT;
      ctx.fillText(option.text, rect.x + 10, rect.y + 18);
      y += rowH + 6;
    }
  };

  Game.prototype.drawDebug = function (ctx) {
    var rows = [
      'Room: ' + (this.room ? this.room.name : '-') + '  ' + this.roomW + 'x' + this.roomH,
      'Player: ' + Math.round(this.player.x) + ',' + Math.round(this.player.y) + '  camera ' + Math.round(this.camera.x) + ',' + Math.round(this.camera.y),
      'NPCs: ' + this.npcs.length + '  hotspots: ' + (this.room ? (this.room.hotspots || []).length : 0),
      'Mode: ' + this.mode + '  score: ' + this.score + '  flags: ' + Object.keys(this.flags).length,
      'Screen: ' + this.screen + '  saves: ' + this.saves.filter(Boolean).length,
    ];
    ctx.save();
    ctx.fillStyle = 'rgba(3, 6, 10, 0.82)';
    roundRect(ctx, 8, this.H - 28 - rows.length * 13, 320, rows.length * 13 + 10, 5);
    ctx.fill();
    ctx.font = '9px ' + FONT;
    ctx.fillStyle = '#7dd3fc';
    for (var i = 0; i < rows.length; i += 1) ctx.fillText(rows[i], 16, this.H - 20 - (rows.length - 1 - i) * 13);
    ctx.restore();
  };

  Game.prototype.drawToasts = function (ctx) {
    var t = now();
    var baseY = this.H - 14;
    for (var i = 0; i < this.toasts.length; i += 1) {
      var toast = this.toasts[i];
      var age = t - toast.start;
      var fade = age > toast.duration - 500 ? clamp((toast.duration - age) / 500, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.font = '11px ' + FONT;
      var tw = ctx.measureText(toast.text).width;
      var x = 10;
      var y = baseY - i * 26 - 22;
      ctx.fillStyle = 'rgba(6, 10, 15, 0.86)';
      roundRect(ctx, x, y, tw + 20, 21, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = toast.color;
      ctx.fillText(toast.text, x + 10, y + 14);
      ctx.restore();
    }
  };

  Game.prototype.drawFade = function (ctx) {
    if (this.overlayAlpha > 0.001) {
      ctx.save();
      ctx.globalAlpha = clamp(this.overlayAlpha, 0, 1);
      ctx.fillStyle = '#04060a';
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.restore();
    }
    if (this.wipeAnim && !this.reducedMotion) {
      var progress = clamp((now() - this.wipeAnim.start) / this.wipeAnim.ms, 0, 1);
      var edge = Math.sin(progress * Math.PI) * 100;
      ctx.save();
      ctx.fillStyle = '#04060a';
      ctx.fillRect(0, 0, this.W * progress + edge, this.H);
      ctx.restore();
    }
  };

  Game.prototype.drawEnding = function (ctx) {
    this.ui.endRects = [];
    if (!this.ending) return;
    var W = this.W;
    var H = this.H;
    ctx.fillStyle = 'rgba(3, 5, 9, 0.82)';
    ctx.fillRect(0, 0, W, H);
    var panelW = Math.min(W - 60, 420);
    var cx = W / 2;
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = GOLD;
    ctx.fillText(this.ending.title, cx, H / 2 - 58);
    ctx.font = '12px ' + FONT;
    ctx.fillStyle = '#dbe4ee';
    var lines = wrapText(ctx, this.ending.text, panelW - 40);
    for (var i = 0; i < lines.length; i += 1) {
      ctx.fillText(lines[i], cx, H / 2 - 26 + i * 18);
    }
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillStyle = TEAL;
    ctx.fillText('Final score: ' + this.ending.score, cx, H / 2 + 22 + (lines.length - 1) * 18);
    var btn = { x: cx - 90, y: H / 2 + 48 + (lines.length - 1) * 18, w: 180, h: 40, restart: true };
    this.ui.endRects.push(btn);
    var hovered = contains(btn, this.mouse);
    ctx.fillStyle = hovered ? '#ffd166' : GOLD;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 7);
    ctx.fill();
    ctx.fillStyle = '#1a1206';
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('Play Again', cx, btn.y + 25);
    ctx.textAlign = 'left';
  };

  Game.prototype.drawHelp = function (ctx) {
    if (!this.helpOpen) return;
    var W = this.W;
    var H = this.H;
    ctx.fillStyle = 'rgba(3, 5, 9, 0.8)';
    ctx.fillRect(0, 0, W, H);
    var panelW = Math.min(W - 50, 400);
    var panelH = 266;
    var px = (W - panelW) / 2;
    var py = (H - panelH) / 2;
    ctx.fillStyle = 'rgba(8, 13, 20, 0.97)';
    roundRect(ctx, px, py, panelW, panelH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillStyle = GOLD;
    ctx.fillText('How to play', px + 18, py + 28);
    var rows = [
      ['Click the ground', 'walk there'],
      ['Pick a cursor (1-4)', 'walk / look / use / talk'],
      ['Click a hotspot', 'perform the action'],
      ['Click an inventory item', 'select it, then click a target'],
      ['Right-click', 'cycle cursor modes'],
      ['Tab', 'show or hide inventory'],
      ['J', 'open your journal'],
      ['Q', 'open your quest log'],
      ['L', 'open dialogue history'],
      ['Esc', 'close dialogue or help'],
    ];
    ctx.font = '11px ' + FONT;
    for (var i = 0; i < rows.length; i += 1) {
      var y = py + 54 + i * 20;
      ctx.fillStyle = '#f2f6fb';
      ctx.fillText(rows[i][0], px + 18, y);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.textAlign = 'right';
      ctx.fillText(rows[i][1], px + panelW - 18, y);
      ctx.textAlign = 'left';
    }
    ctx.font = '10px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.textAlign = 'center';
    ctx.fillText('Click anywhere to return', W / 2, py + panelH - 12);
    ctx.textAlign = 'left';
  };

  Game.prototype.drawQuests = function (ctx) {
    if (!this.questsOpen) return;
    var W = this.W;
    var H = this.H;
    ctx.fillStyle = 'rgba(3, 5, 9, 0.82)';
    ctx.fillRect(0, 0, W, H);
    var panelW = Math.min(W - 36, 500);
    var panelH = Math.min(H - 36, 380);
    var px = (W - panelW) / 2;
    var py = (H - panelH) / 2;
    this.ui.questPanelRect = { x: px, y: py, w: panelW, h: panelH };
    ctx.fillStyle = 'rgba(8, 13, 20, 0.98)';
    roundRect(ctx, px, py, panelW, panelH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(79, 209, 197, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = TEAL;
    ctx.fillText('Quest log', px + 18, py + 28);
    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.textAlign = 'right';
    ctx.fillText('Q to close', px + panelW - 42, py + 28);
    ctx.textAlign = 'left';

    var close = { x: px + panelW - 30, y: py + 12, w: 18, h: 18 };
    this.ui.questCloseRect = close;
    var closeHover = contains(close, this.mouse);
    ctx.strokeStyle = closeHover ? '#ffffff' : 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(close.x + 5, close.y + 5);
    ctx.lineTo(close.x + 13, close.y + 13);
    ctx.moveTo(close.x + 13, close.y + 5);
    ctx.lineTo(close.x + 5, close.y + 13);
    ctx.stroke();

    var quests = (this.project.quests || []).filter(function (quest) {
      var state = this.quests[quest.id];
      return state && state.state === 'active';
    }, this);

    if (!quests.length) {
      ctx.font = '11px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.textAlign = 'center';
      ctx.fillText('No active quests. New objectives will appear here.', W / 2, py + panelH / 2);
      ctx.textAlign = 'left';
    } else {
      var y = py + 52;
      for (var i = 0; i < quests.length; i += 1) {
        var quest = quests[i];
        var state = this.quests[quest.id] || {};
        var stage = (quest.stages || []).filter(function (item) { return item.id === state.stageId; })[0];
        if (!stage) continue;
        ctx.font = 'bold 12px ' + FONT;
        ctx.fillStyle = '#eef3f8';
        ctx.fillText(quest.title, px + 18, y + 10);
        ctx.font = '9px ' + FONT;
        ctx.fillStyle = TEAL;
        ctx.textAlign = 'right';
        ctx.fillText('ACTIVE', px + panelW - 18, y + 10);
        ctx.textAlign = 'left';
        ctx.font = 'bold 10px ' + FONT;
        ctx.fillStyle = GOLD;
        ctx.fillText(stage.title, px + 18, y + 27);
        var stageLines = wrapText(ctx, stage.text || quest.description || '', panelW - 36);
        var visibleStageLines = Math.min(stageLines.length, 2);
        ctx.font = '10px ' + FONT;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (var l = 0; l < visibleStageLines; l += 1) {
          ctx.fillText(stageLines[l], px + 18, y + 42 + l * 13);
        }
        y += 48 + visibleStageLines * 13;
        var objectives = stage.objectives || [];
        for (var j = 0; j < objectives.length; j += 1) {
          var objective = objectives[j];
          var done = !!state.objectives[objective.id];
          ctx.font = '10px ' + FONT;
          ctx.fillStyle = done ? 'rgba(79, 209, 197, 0.7)' : 'rgba(238,243,248,0.78)';
          ctx.fillText((done ? '\u2713 ' : '\u25cb ') + objective.text + (objective.optional ? ' (optional)' : ''), px + 26, y);
          y += 15;
        }
        y += 9;
        if (y > py + panelH - 34) break;
      }
    }

    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center';
    ctx.fillText('Complete objectives from actions. Click outside or press Q to close.', W / 2, py + panelH - 12);
    ctx.textAlign = 'left';
  };

  Game.prototype.drawJournal = function (ctx) {
    if (!this.journalOpen) return;
    var W = this.W;
    var H = this.H;
    ctx.fillStyle = 'rgba(3, 5, 9, 0.82)';
    ctx.fillRect(0, 0, W, H);
    var panelW = Math.min(W - 36, 470);
    var panelH = Math.min(H - 36, 360);
    var px = (W - panelW) / 2;
    var py = (H - panelH) / 2;
    this.ui.journalPanelRect = { x: px, y: py, w: panelW, h: panelH };
    ctx.fillStyle = 'rgba(8, 13, 20, 0.98)';
    roundRect(ctx, px, py, panelW, panelH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 180, 41, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = GOLD;
    ctx.fillText('Journal', px + 18, py + 28);
    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.textAlign = 'right';
    ctx.fillText('J to close', px + panelW - 42, py + 28);
    ctx.textAlign = 'left';

    var close = { x: px + panelW - 30, y: py + 12, w: 18, h: 18 };
    this.ui.journalCloseRect = close;
    var closeHover = contains(close, this.mouse);
    ctx.strokeStyle = closeHover ? '#ffffff' : 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(close.x + 5, close.y + 5);
    ctx.lineTo(close.x + 13, close.y + 13);
    ctx.moveTo(close.x + 13, close.y + 5);
    ctx.lineTo(close.x + 5, close.y + 13);
    ctx.stroke();

    var entries = (this.project.journal || []).filter(function (entry) {
      return this.journal[entry.id] && this.journal[entry.id].active;
    }, this);

    if (!entries.length) {
      ctx.font = '11px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.textAlign = 'center';
      ctx.fillText('No entries yet. Clues and objectives will appear here.', W / 2, py + panelH / 2);
      ctx.textAlign = 'left';
    } else {
      var y = py + 54;
      var shown = 0;
      for (var i = 0; i < entries.length; i += 1) {
        var entry = entries[i];
        var journalState = this.journal[entry.id] || {};
        var text = entry.text || 'No details yet.';
        ctx.font = '10.5px ' + FONT;
        var lines = wrapText(ctx, text, panelW - 36);
        var lineCount = Math.min(lines.length, 3);
        var needed = 34 + lineCount * 14;
        if (y + needed > py + panelH - 34) break;

        ctx.font = 'bold 12px ' + FONT;
        ctx.fillStyle = journalState.completed ? 'rgba(255,255,255,0.45)' : '#eef3f8';
        ctx.fillText(entry.title, px + 18, y + 12);
        ctx.font = '9px ' + FONT;
        ctx.fillStyle = journalState.completed ? TEAL : entry.objective ? GOLD : 'rgba(255,255,255,0.4)';
        ctx.textAlign = 'right';
        ctx.fillText(journalState.completed ? 'COMPLETE' : entry.objective ? 'OBJECTIVE' : 'NOTE', px + panelW - 18, y + 12);
        ctx.textAlign = 'left';
        ctx.font = '10.5px ' + FONT;
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        for (var l = 0; l < lineCount; l += 1) {
          ctx.fillText(lines[l], px + 18, y + 29 + l * 14);
        }
        if (lines.length > lineCount) {
          ctx.fillText('...', px + 18, y + 29 + lineCount * 14);
        }
        y += needed + 8;
        shown += 1;
      }
      if (shown < entries.length) {
        ctx.font = '9px ' + FONT;
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillText('... ' + (entries.length - shown) + ' more entries', px + 18, py + panelH - 38);
      }
    }

    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center';
    ctx.fillText('Click outside or press J to close', W / 2, py + panelH - 12);
    ctx.textAlign = 'left';
  };

  Game.prototype.drawHistory = function (ctx) {
    if (!this.historyOpen) return;
    var W = this.W;
    var H = this.H;
    ctx.fillStyle = 'rgba(3, 5, 9, 0.82)';
    ctx.fillRect(0, 0, W, H);
    var panelW = Math.min(W - 36, 500);
    var panelH = Math.min(H - 36, 370);
    var px = (W - panelW) / 2;
    var py = (H - panelH) / 2;
    this.ui.historyPanelRect = { x: px, y: py, w: panelW, h: panelH };
    ctx.fillStyle = 'rgba(8, 13, 20, 0.98)';
    roundRect(ctx, px, py, panelW, panelH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(79, 209, 197, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 16px ' + FONT;
    ctx.fillStyle = TEAL;
    ctx.fillText('Dialogue history', px + 18, py + 28);
    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.textAlign = 'right';
    ctx.fillText('L to close', px + panelW - 42, py + 28);
    ctx.textAlign = 'left';

    var close = { x: px + panelW - 30, y: py + 12, w: 18, h: 18 };
    this.ui.historyCloseRect = close;
    var closeHover = contains(close, this.mouse);
    ctx.strokeStyle = closeHover ? '#ffffff' : 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(close.x + 5, close.y + 5);
    ctx.lineTo(close.x + 13, close.y + 13);
    ctx.moveTo(close.x + 13, close.y + 5);
    ctx.lineTo(close.x + 5, close.y + 13);
    ctx.stroke();

    var lines = this.dialogueHistory.slice(-8);
    if (!lines.length) {
      ctx.font = '11px ' + FONT;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.textAlign = 'center';
      ctx.fillText('No dialogue yet.', W / 2, py + panelH / 2);
      ctx.textAlign = 'left';
    } else {
      var y = py + 50;
      for (var i = 0; i < lines.length; i += 1) {
        var record = lines[i];
        ctx.font = 'bold 9px ' + FONT;
        ctx.fillStyle = record.speaker === 'Narrator' ? 'rgba(255,255,255,0.48)' : TEAL;
        ctx.fillText(String(record.speaker || 'Narrator').toUpperCase(), px + 18, y + 9);
        ctx.font = '10.5px ' + FONT;
        var wrapped = wrapText(ctx, record.text, panelW - 36);
        var visible = Math.min(wrapped.length, 3);
        ctx.fillStyle = 'rgba(238,243,248,0.86)';
        for (var l = 0; l < visible; l += 1) {
          ctx.fillText(wrapped[l], px + 18, y + 24 + l * 14);
        }
        if (wrapped.length > visible) ctx.fillText('...', px + 18, y + 24 + visible * 14);
        y += 30 + visible * 14;
        if (y > py + panelH - 42) break;
      }
    }

    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center';
    ctx.fillText('Click outside or press L to close', W / 2, py + panelH - 12);
    ctx.textAlign = 'left';
  };

  Game.prototype.drawCursor = function (ctx) {
    if (!this.mouse.inside) return;
    if (this.ending || this.activity) return;
    var overlayOpen = this.journalOpen || this.historyOpen || this.questsOpen || this.helpOpen;
    var x = this.mouse.x;
    var y = this.mouse.y;
    var mode = overlayOpen ? 'walk' : this.mode;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1;
    var customCursors = this.project.cursors || {};
    var customCursor = customCursors[mode] || customCursors.walk;
    if (customCursor && !(mode === 'use' && this.selectedItem)) {
      var cursorEntry = this.image(customCursor);
      if (cursorEntry && cursorEntry.ready) {
        ctx.drawImage(cursorEntry.img, -2, -2, 24, 24);
        ctx.restore();
        return;
      }
    }
    if (mode === 'use' && this.selectedItem) {
      var item = this.getItem(this.selectedItem);
      if (item) {
        this.drawItemIcon(ctx, item, 2, 2, 22);
      } else {
        drawModeIcon(ctx, 'interact', 13, 13, '#f8fafc', 28, { paper: '#f8fafc', outline: INK });
      }
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
      drawModeIcon(ctx, mode, 13, 13, '#f8fafc', 28, { paper: '#f8fafc', outline: INK });
    }
    ctx.restore();
  };

  /* ------------------------------------------------------------------ */

  global.QuestForgeRuntime = {
    mount: function (canvas, project, options) {
      return new Game(canvas, project, options);
    },
    version: '2.0.0',
  };
})(typeof window !== 'undefined' ? window : this);
