/**
 * Procedurally drawn placeholder art for the bundled demo game.
 * Everything is rendered at the project's 640x360 game resolution and
 * exported as PNG data URLs, so the demo needs no external assets.
 */

const W = 640;
const H = 360;

type Ctx = CanvasRenderingContext2D;

function create(draw: (c: Ctx) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) return '';
  c.imageSmoothingEnabled = false;
  draw(c);
  return canvas.toDataURL('image/png');
}

function stars(c: Ctx, count: number, maxY: number, seed = 1): void {
  for (let i = 0; i < count; i += 1) {
    const x = (i * 97 + seed * 31) % 620 + 8;
    const y = (i * 53 + seed * 17) % maxY + 6;
    const alpha = 0.2 + ((i * 37 + seed) % 70) / 100;
    c.globalAlpha = Math.min(0.9, alpha);
    c.fillStyle = i % 9 === 0 ? '#ffe9b8' : '#dfe9ff';
    c.fillRect(x, y, i % 7 === 0 ? 2 : 1.4, i % 7 === 0 ? 2 : 1.4);
  }
  c.globalAlpha = 1;
}

function gear(c: Ctx, x: number, y: number, radius: number, teeth: number, color: string, dark: string): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  for (let i = 0; i < teeth; i += 1) {
    const angle = (i / teeth) * Math.PI * 2;
    c.save();
    c.rotate(angle);
    c.fillRect(radius - 3, -radius * 0.13, radius * 0.26, radius * 0.26);
    c.restore();
  }
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = dark;
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = dark;
  c.beginPath();
  c.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#6b5330';
  c.beginPath();
  c.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function bricks(c: Ctx, x: number, y: number, w: number, h: number, base: string, line: string): void {
  c.fillStyle = base;
  c.fillRect(x, y, w, h);
  c.strokeStyle = line;
  c.lineWidth = 1;
  const brickH = 12;
  const brickW = 30;
  for (let row = 0; row * brickH < h; row += 1) {
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col * brickW < w + brickW; col += 1) {
      const bx = x + col * brickW + offset;
      const by = y + row * brickH;
      c.strokeRect(bx + 0.5, by + 0.5, brickW, brickH);
    }
  }
}

export function streetBackground(): string {
  return create((c) => {
    const sky = c.createLinearGradient(0, 0, 0, 310);
    sky.addColorStop(0, '#080e1f');
    sky.addColorStop(0.55, '#16253d');
    sky.addColorStop(1, '#2c3a4a');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    stars(c, 80, 190, 3);

    const glow = c.createRadialGradient(548, 62, 4, 548, 62, 64);
    glow.addColorStop(0, 'rgba(225,238,255,0.45)');
    glow.addColorStop(1, 'rgba(225,238,255,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(548, 62, 64, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e9eff8';
    c.beginPath();
    c.arc(548, 62, 21, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c6d2e2';
    c.beginPath();
    c.arc(541, 56, 4.5, 0, Math.PI * 2);
    c.arc(555, 68, 5.5, 0, Math.PI * 2);
    c.arc(552, 54, 2.4, 0, Math.PI * 2);
    c.fill();

    // Distant rooftops
    c.fillStyle = '#0c1728';
    const skyline = [
      [0, 190, 60, 110], [55, 205, 45, 95], [95, 175, 55, 125], [145, 200, 40, 100],
      [405, 196, 50, 104], [450, 170, 60, 130], [505, 200, 45, 100], [545, 185, 95, 115],
    ];
    for (const [x, y, w, h] of skyline) {
      c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(240,180,80,0.35)';
      for (let wy = y + 14; wy < y + h - 8; wy += 22) {
        for (let wx = x + 8; wx < x + w - 8; wx += 18) {
          if ((wx + wy) % 3 === 0) c.fillRect(wx, wy, 4, 6);
        }
      }
      c.fillStyle = '#0c1728';
    }

    // Left building
    bricks(c, 0, 120, 192, 178, '#1b2432', 'rgba(8,12,20,0.55)');
    c.fillStyle = '#101824';
    c.fillRect(0, 108, 192, 14);
    for (let i = 0; i < 3; i += 1) {
      const wx = 26 + i * 52;
      const wy = 150;
      c.fillStyle = '#0a1018';
      c.fillRect(wx - 4, wy - 4, 40, 52);
      const warm = c.createLinearGradient(wx, wy, wx, wy + 44);
      warm.addColorStop(0, 'rgba(246,196,102,0.85)');
      warm.addColorStop(1, 'rgba(200,130,50,0.35)');
      c.fillStyle = warm;
      c.fillRect(wx, wy, 32, 44);
      c.strokeStyle = '#0a1018';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(wx + 16, wy);
      c.lineTo(wx + 16, wy + 44);
      c.moveTo(wx, wy + 22);
      c.lineTo(wx + 32, wy + 22);
      c.stroke();
    }

    // Right building
    bricks(c, 424, 140, 216, 158, '#221f2b', 'rgba(10,8,16,0.55)');
    c.fillStyle = '#15131d';
    c.fillRect(424, 130, 216, 12);
    for (let i = 0; i < 2; i += 1) {
      const wx = 468 + i * 70;
      const wy = 176;
      c.fillStyle = '#0a0c14';
      c.fillRect(wx - 3, wy - 3, 40, 50);
      c.fillStyle = 'rgba(243,190,96,0.7)';
      c.fillRect(wx, wy, 34, 44);
    }

    // Clock tower
    c.fillStyle = '#26303d';
    c.fillRect(205, 62, 200, 228);
    bricks(c, 205, 62, 200, 228, '#2a3442', 'rgba(12,16,24,0.5)');
    c.fillStyle = '#323d4c';
    c.fillRect(198, 54, 214, 14);
    c.fillStyle = '#3a4657';
    c.fillRect(212, 40, 186, 16);
    c.fillStyle = '#1b2330';
    c.beginPath();
    c.moveTo(220, 40);
    c.lineTo(305, 8);
    c.lineTo(390, 40);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(180,200,225,0.16)';
    c.lineWidth = 1;
    for (let x = 215; x < 400; x += 24) {
      c.beginPath();
      c.moveTo(x, 62);
      c.lineTo(x, 290);
      c.stroke();
    }

    // Clock face
    c.fillStyle = '#121a24';
    c.beginPath();
    c.arc(305, 118, 48, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d9c79c';
    c.beginPath();
    c.arc(305, 118, 42, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#8d7648';
    c.lineWidth = 3;
    c.stroke();
    c.strokeStyle = '#3c3324';
    c.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      c.beginPath();
      c.moveTo(305 + Math.sin(a) * 33, 118 - Math.cos(a) * 33);
      c.lineTo(305 + Math.sin(a) * 38, 118 - Math.cos(a) * 38);
      c.stroke();
    }
    c.strokeStyle = '#241d13';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(305, 118);
    c.lineTo(305 + Math.sin(-0.5) * 20, 118 - Math.cos(-0.5) * 20);
    c.moveTo(305, 118);
    c.lineTo(305 + Math.sin(3.3) * 30, 118 - Math.cos(3.3) * 30);
    c.stroke();
    c.fillStyle = '#241d13';
    c.beginPath();
    c.arc(305, 118, 4, 0, Math.PI * 2);
    c.fill();

    // Tower door
    c.fillStyle = '#101720';
    c.beginPath();
    c.moveTo(266, 292);
    c.lineTo(266, 216);
    c.quadraticCurveTo(305, 182, 344, 216);
    c.lineTo(344, 292);
    c.closePath();
    c.fill();
    c.fillStyle = '#3b2a1d';
    c.beginPath();
    c.moveTo(272, 290);
    c.lineTo(272, 217);
    c.quadraticCurveTo(305, 188, 338, 217);
    c.lineTo(338, 290);
    c.closePath();
    c.fill();
    c.strokeStyle = '#241a12';
    c.lineWidth = 2;
    for (let x = 280; x <= 332; x += 12) {
      c.beginPath();
      c.moveTo(x, 208);
      c.lineTo(x, 290);
      c.stroke();
    }
    c.fillStyle = '#c9a24a';
    c.beginPath();
    c.arc(330, 250, 3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#4a4238';
    c.fillRect(258, 290, 94, 8);
    c.fillRect(250, 298, 110, 6);

    // Sign above door
    c.fillStyle = '#2f2a22';
    c.fillRect(270, 176, 70, 16);
    c.fillStyle = '#d6c49a';
    c.font = 'bold 9px monospace';
    c.textAlign = 'center';
    c.fillText('CLOCKTOWER', 305, 187);

    // Notice board
    c.fillStyle = '#3a2a1c';
    c.fillRect(72, 212, 8, 82);
    c.fillRect(136, 212, 8, 82);
    c.fillStyle = '#4a3726';
    c.fillRect(58, 206, 100, 62);
    c.strokeStyle = '#2a1d12';
    c.lineWidth = 3;
    c.strokeRect(58, 206, 100, 62);
    c.fillStyle = '#e6dcc2';
    c.fillRect(68, 216, 26, 32);
    c.fillRect(100, 214, 22, 26);
    c.fillRect(126, 222, 22, 34);
    c.strokeStyle = '#9f9380';
    c.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.moveTo(70, 222 + i * 6);
      c.lineTo(90, 222 + i * 6);
      c.stroke();
    }

    // Bench
    c.fillStyle = '#2c2118';
    c.fillRect(462, 246, 8, 48);
    c.fillRect(552, 246, 8, 48);
    c.fillStyle = '#5a3f28';
    for (let i = 0; i < 3; i += 1) {
      c.fillRect(452, 250 + i * 11, 118, 8);
    }
    c.fillStyle = '#4a3421';
    for (let i = 0; i < 2; i += 1) {
      c.fillRect(452, 216 + i * 12, 118, 8);
    }
    c.fillStyle = '#2c2118';
    c.fillRect(452, 214, 6, 46);
    c.fillRect(564, 214, 6, 46);

    // Street lamps
    for (const lx of [186, 420]) {
      c.fillStyle = '#20262e';
      c.fillRect(lx - 2, 176, 5, 124);
      c.fillRect(lx - 12, 168, 26, 5);
      const lampGlow = c.createRadialGradient(lx + 1, 190, 2, lx + 1, 190, 62);
      lampGlow.addColorStop(0, 'rgba(255,206,120,0.55)');
      lampGlow.addColorStop(1, 'rgba(255,206,120,0)');
      c.fillStyle = lampGlow;
      c.beginPath();
      c.arc(lx + 1, 190, 62, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffdf9e';
      c.fillRect(lx - 5, 182, 12, 14);
      c.strokeStyle = '#20262e';
      c.strokeRect(lx - 5, 182, 12, 14);
    }

    // Cobblestones
    c.fillStyle = '#2a3038';
    c.fillRect(0, 290, W, 70);
    c.fillStyle = '#333a43';
    for (let row = 0; row < 5; row += 1) {
      const y = 296 + row * 14;
      const offset = row % 2 === 0 ? 0 : 16;
      for (let x = -20; x < W + 20; x += 32) {
        c.beginPath();
        c.ellipse(x + offset, y, 14, 5.5, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(15,20,26,0.6)';
        c.beginPath();
        c.ellipse(x + offset, y + 2, 14, 4, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#333a43';
      }
    }
    c.fillStyle = 'rgba(10,14,20,0.35)';
    c.fillRect(0, 286, W, 6);

    // Vignette
    const vig = c.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 430);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,6,0.55)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);
  });
}

export function hallBackground(): string {
  return create((c) => {
    const wall = c.createLinearGradient(0, 0, 0, 300);
    wall.addColorStop(0, '#231b1c');
    wall.addColorStop(0.6, '#322625');
    wall.addColorStop(1, '#2a1f1d');
    c.fillStyle = wall;
    c.fillRect(0, 0, W, H);

    bricks(c, 0, 0, W, 214, '#2e2424', 'rgba(15,10,10,0.35)');

    // Wainscot
    c.fillStyle = '#3c2b22';
    c.fillRect(0, 208, W, 58);
    c.strokeStyle = '#4a3628';
    c.lineWidth = 1;
    for (let x = 0; x < W; x += 26) {
      c.beginPath();
      c.moveTo(x, 208);
      c.lineTo(x, 266);
      c.stroke();
    }
    c.fillStyle = '#241a14';
    c.fillRect(0, 202, W, 8);
    c.fillRect(0, 264, W, 6);

    // Wooden floor
    const floor = c.createLinearGradient(0, 264, 0, H);
    floor.addColorStop(0, '#4a3524');
    floor.addColorStop(1, '#2c1f16');
    c.fillStyle = floor;
    c.fillRect(0, 264, W, H - 264);
    c.strokeStyle = 'rgba(20,12,8,0.5)';
    c.lineWidth = 1;
    for (let y = 274; y < H; y += 16) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }
    for (let x = 0; x < W; x += 64) {
      for (let y = 274; y < H; y += 32) {
        c.beginPath();
        c.moveTo(x + (y % 64 === 0 ? 12 : 38), y);
        c.lineTo(x + (y % 64 === 0 ? 12 : 38), y + 16);
        c.stroke();
      }
    }

    // Arched door
    c.fillStyle = '#1a120e';
    c.beginPath();
    c.moveTo(286, 292);
    c.lineTo(286, 188);
    c.quadraticCurveTo(326, 158, 366, 188);
    c.lineTo(366, 292);
    c.closePath();
    c.fill();
    c.fillStyle = '#43301f';
    c.beginPath();
    c.moveTo(292, 290);
    c.lineTo(292, 190);
    c.quadraticCurveTo(326, 165, 360, 190);
    c.lineTo(360, 290);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(24,16,10,0.8)';
    c.lineWidth = 2;
    for (let x = 300; x <= 355; x += 13) {
      c.beginPath();
      c.moveTo(x, 182);
      c.lineTo(x, 290);
      c.stroke();
    }
    c.strokeStyle = '#171310';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(286, 292);
    c.lineTo(286, 188);
    c.quadraticCurveTo(326, 158, 366, 188);
    c.lineTo(366, 292);
    c.stroke();
    c.fillStyle = '#c9a24a';
    c.beginPath();
    c.arc(352, 246, 3.2, 0, Math.PI * 2);
    c.fill();

    // Cabinet
    c.fillStyle = 'rgba(10,6,4,0.45)';
    c.fillRect(48, 286, 138, 12);
    c.fillStyle = '#2c1c12';
    c.fillRect(52, 146, 130, 148);
    c.fillStyle = '#4a3020';
    c.fillRect(58, 152, 118, 136);
    c.fillStyle = '#5a3c28';
    c.fillRect(54, 140, 126, 10);
    c.fillStyle = '#3a2418';
    c.fillRect(62, 160, 52, 120);
    c.fillRect(120, 160, 52, 120);
    c.strokeStyle = '#6b4a30';
    c.lineWidth = 2;
    c.strokeRect(64, 162, 48, 116);
    c.strokeRect(122, 162, 48, 116);
    c.strokeStyle = 'rgba(140,190,200,0.12)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(72, 168);
    c.lineTo(80, 272);
    c.moveTo(130, 168);
    c.lineTo(138, 272);
    c.stroke();
    c.fillStyle = '#c9a24a';
    c.beginPath();
    c.arc(112, 220, 2.6, 0, Math.PI * 2);
    c.arc(128, 220, 2.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1a120c';
    c.fillRect(116, 216, 8, 9);
    c.fillStyle = '#d8b25c';
    c.fillRect(118, 219, 4, 3);

    // Staircase
    c.fillStyle = '#1a1412';
    c.fillRect(424, 96, 200, 180);
    for (let i = 0; i < 9; i += 1) {
      const sx = 430 + i * 20;
      const sy = 276 - i * 18;
      c.fillStyle = i % 2 === 0 ? '#57422e' : '#4e3a28';
      c.fillRect(sx, sy, 196 - i * 20, 18);
      c.fillStyle = '#6a5238';
      c.fillRect(sx, sy, 196 - i * 20, 4);
      c.fillStyle = '#241a12';
      c.fillRect(sx, sy + 14, 196 - i * 20, 4);
    }
    // Railing
    c.strokeStyle = '#2a1e14';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(430, 270);
    c.lineTo(608, 108);
    c.stroke();
    c.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const bx = 438 + i * 21;
      const by = 266 - i * 18;
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(bx, by - 22);
      c.stroke();
    }
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(600, 96, 40, 170);

    // Portrait
    c.fillStyle = '#2a1a12';
    c.fillRect(196, 118, 52, 66);
    c.fillStyle = '#6b5230';
    c.fillRect(200, 122, 44, 58);
    c.fillStyle = '#3b4436';
    c.fillRect(204, 126, 36, 50);
    c.fillStyle = '#c9a98a';
    c.beginPath();
    c.arc(222, 142, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2c211c';
    c.fillRect(212, 152, 20, 20);

    // Hanging lamp
    c.strokeStyle = '#17120e';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(326, 0);
    c.lineTo(326, 62);
    c.stroke();
    const lampGlow = c.createRadialGradient(326, 92, 6, 326, 92, 150);
    lampGlow.addColorStop(0, 'rgba(255,200,110,0.5)');
    lampGlow.addColorStop(1, 'rgba(255,200,110,0)');
    c.fillStyle = lampGlow;
    c.beginPath();
    c.arc(326, 92, 150, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3a2a1a';
    c.beginPath();
    c.moveTo(304, 74);
    c.lineTo(348, 74);
    c.lineTo(338, 96);
    c.lineTo(314, 96);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffe0a0';
    c.beginPath();
    c.ellipse(326, 96, 12, 4, 0, 0, Math.PI * 2);
    c.fill();

    // Rug
    c.fillStyle = '#5a2a2a';
    c.beginPath();
    c.ellipse(320, 322, 132, 26, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#c9a24a';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(320, 322, 118, 20, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#7a3a34';
    c.beginPath();
    c.ellipse(320, 322, 100, 14, 0, 0, Math.PI * 2);
    c.stroke();

    // Dust motes
    c.fillStyle = 'rgba(240,220,180,0.35)';
    for (let i = 0; i < 26; i += 1) {
      c.fillRect((i * 83) % W, 100 + ((i * 47) % 160), 1.5, 1.5);
    }

    const vig = c.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 420);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,2,0,0.6)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);
  });
}

export function belfryBackground(): string {
  return create((c) => {
    c.fillStyle = '#1e1719';
    c.fillRect(0, 0, W, H);
    bricks(c, 0, 0, W, 300, '#2b2022', 'rgba(12,6,6,0.45)');

    // Beams
    c.fillStyle = '#3a2a1c';
    c.fillRect(0, 24, W, 18);
    c.fillRect(0, 190, W, 14);
    c.save();
    c.translate(96, 30);
    c.rotate(0.34);
    c.fillRect(0, 0, 260, 16);
    c.restore();
    c.save();
    c.translate(544, 30);
    c.rotate(-0.34);
    c.fillRect(-260, 0, 260, 16);
    c.restore();
    c.fillStyle = '#31241a';
    c.fillRect(118, 30, 16, 230);
    c.fillRect(506, 30, 16, 230);

    // Window
    c.fillStyle = '#14161f';
    c.beginPath();
    c.moveTo(248, 210);
    c.lineTo(248, 100);
    c.quadraticCurveTo(320, 26, 392, 100);
    c.lineTo(392, 210);
    c.closePath();
    c.fill();
    c.fillStyle = '#0a1224';
    c.beginPath();
    c.moveTo(256, 204);
    c.lineTo(256, 102);
    c.quadraticCurveTo(320, 38, 384, 102);
    c.lineTo(384, 204);
    c.closePath();
    c.fill();
    c.save();
    c.beginPath();
    c.moveTo(256, 204);
    c.lineTo(256, 102);
    c.quadraticCurveTo(320, 38, 384, 102);
    c.lineTo(384, 204);
    c.closePath();
    c.clip();
    stars(c, 36, 170, 7);
    c.fillStyle = '#e8eef7';
    c.beginPath();
    c.arc(350, 80, 14, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c6d2e2';
    c.beginPath();
    c.arc(345, 76, 3, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.fillStyle = '#4a3524';
    c.fillRect(316, 40, 8, 174);
    c.fillRect(252, 128, 136, 7);
    c.strokeStyle = '#3a2a1c';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(248, 210);
    c.lineTo(248, 100);
    c.quadraticCurveTo(320, 26, 392, 100);
    c.lineTo(392, 210);
    c.stroke();

    // Moonlight shaft
    c.fillStyle = 'rgba(170,200,255,0.07)';
    c.beginPath();
    c.moveTo(260, 150);
    c.lineTo(380, 150);
    c.lineTo(480, 330);
    c.lineTo(180, 330);
    c.closePath();
    c.fill();

    // Floor
    const floor = c.createLinearGradient(0, 258, 0, H);
    floor.addColorStop(0, '#4a3320');
    floor.addColorStop(1, '#241810');
    c.fillStyle = floor;
    c.fillRect(0, 258, W, H - 258);
    c.strokeStyle = 'rgba(18,10,6,0.6)';
    c.lineWidth = 1;
    for (let y = 268; y < H; y += 16) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(10,6,4,0.4)';
    c.fillRect(0, 254, W, 6);

    // Mechanism
    c.fillStyle = '#2a2a2e';
    c.fillRect(66, 208, 184, 86);
    c.fillStyle = '#3a3a40';
    c.fillRect(60, 200, 196, 12);
    c.fillStyle = '#1a1a1e';
    c.fillRect(74, 212, 168, 8);
    gear(c, 118, 158, 40, 12, '#b08a3e', '#5a4520');
    gear(c, 186, 132, 28, 10, '#c9a24a', '#5a4520');
    gear(c, 210, 188, 20, 8, '#a07c36', '#4a3818');
    c.strokeStyle = '#7a5f2a';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(118, 158);
    c.lineTo(118, 208);
    c.moveTo(186, 132);
    c.lineTo(186, 208);
    c.stroke();
    // Empty socket
    c.fillStyle = '#12100e';
    c.beginPath();
    c.arc(158, 196, 13, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#6b5330';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#8a6c38';
    c.fillRect(156, 190, 4, 12);
    // Pendulum
    c.strokeStyle = '#8a6c38';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(238, 208);
    c.lineTo(238, 262);
    c.stroke();
    c.fillStyle = '#b08a3e';
    c.beginPath();
    c.arc(238, 266, 9, 0, Math.PI * 2);
    c.fill();

    // Chest
    c.fillStyle = 'rgba(8,4,2,0.5)';
    c.beginPath();
    c.ellipse(518, 296, 62, 9, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#4a2f1a';
    c.fillRect(462, 224, 112, 70);
    c.fillStyle = '#5c3a22';
    c.fillRect(462, 206, 112, 24);
    c.strokeStyle = '#2a1a0e';
    c.lineWidth = 3;
    c.strokeRect(462, 206, 112, 88);
    c.fillStyle = '#2f2118';
    c.fillRect(468, 214, 8, 76);
    c.fillRect(518, 210, 8, 84);
    c.fillRect(560, 214, 8, 76);
    c.fillStyle = '#b08a3e';
    c.fillRect(502, 220, 32, 16);
    c.fillStyle = '#2a1a0e';
    c.fillRect(514, 224, 8, 9);
    c.fillStyle = '#d8b25c';
    c.beginPath();
    c.arc(518, 238, 3, 0, Math.PI * 2);
    c.fill();

    // Hatch / stairs down
    c.fillStyle = '#0c0806';
    c.fillRect(286, 300, 88, 60);
    c.fillStyle = '#1a120c';
    c.fillRect(282, 296, 96, 8);
    c.strokeStyle = '#5a4026';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(292, 300);
    c.lineTo(292, 356);
    c.moveTo(366, 300);
    c.lineTo(366, 356);
    c.stroke();
    for (let i = 0; i < 4; i += 1) {
      c.beginPath();
      c.moveTo(300, 312 + i * 12);
      c.lineTo(358, 312 + i * 12);
      c.stroke();
    }

    // Open roof hatch in the ceiling
    c.fillStyle = '#0b0705';
    c.fillRect(394, 44, 92, 66);
    c.fillStyle = '#6d4a2d';
    c.fillRect(390, 38, 100, 8);
    c.strokeStyle = '#5a4026';
    c.lineWidth = 3;
    c.strokeRect(394, 44, 92, 66);
    c.fillStyle = '#8a6c38';
    for (let i = 0; i < 4; i += 1) c.fillRect(402, 54 + i * 14, 76, 4);
    c.fillStyle = 'rgba(160,194,236,0.18)';
    c.fillRect(400, 46, 80, 8);

    // Rope
    c.strokeStyle = '#8a7448';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(430, 40);
    c.quadraticCurveTo(446, 120, 436, 190);
    c.stroke();
    c.fillStyle = '#6b5a34';
    c.beginPath();
    c.ellipse(434, 198, 10, 6, 0.2, 0, Math.PI * 2);
    c.fill();

    const vig = c.createRadialGradient(W / 2, H / 2, 140, W / 2, H / 2, 420);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,2,2,0.66)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);
  });
}
