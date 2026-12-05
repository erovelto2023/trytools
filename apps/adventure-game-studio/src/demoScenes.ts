/** Procedural backgrounds for the workshop, library and rooftop scenes. */

type Ctx = CanvasRenderingContext2D;

function create(width: number, height: number, draw: (c: Ctx) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  if (!c) return '';
  c.imageSmoothingEnabled = false;
  draw(c);
  return canvas.toDataURL('image/png');
}

function bricks(c: Ctx, x: number, y: number, w: number, h: number, base: string, line: string): void {
  c.fillStyle = base;
  c.fillRect(x, y, w, h);
  c.strokeStyle = line;
  c.lineWidth = 1;
  for (let row = 0; row * 14 < h; row += 1) {
    for (let col = -1; col * 34 < w + 34; col += 1) {
      c.strokeRect(x + col * 34 + (row % 2 ? 17 : 0) + 0.5, y + row * 14 + 0.5, 34, 14);
    }
  }
}

function stars(c: Ctx, count: number, maxY: number, width: number): void {
  for (let i = 0; i < count; i += 1) {
    c.globalAlpha = 0.25 + ((i * 31) % 65) / 100;
    c.fillStyle = i % 7 === 0 ? '#ffe8b5' : '#e5efff';
    c.fillRect((i * 131 + 17) % width, (i * 67 + 11) % maxY, i % 5 === 0 ? 2 : 1.4, i % 5 === 0 ? 2 : 1.4);
  }
  c.globalAlpha = 1;
}

function gear(c: Ctx, x: number, y: number, radius: number, teeth: number): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#b08a3e';
  for (let i = 0; i < teeth; i += 1) {
    c.save();
    c.rotate((i / teeth) * Math.PI * 2);
    c.fillRect(radius - 3, -3, 8, 6);
    c.restore();
  }
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#5a4520';
  c.beginPath();
  c.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export function workshopBackground(): string {
  return create(640, 360, (c) => {
    const wall = c.createLinearGradient(0, 0, 0, 280);
    wall.addColorStop(0, '#192027');
    wall.addColorStop(1, '#2c2925');
    c.fillStyle = wall;
    c.fillRect(0, 0, 640, 360);
    bricks(c, 0, 0, 640, 250, '#2b3034', 'rgba(9,13,16,0.48)');

    // Tool wall
    c.fillStyle = '#3b2a1c';
    c.fillRect(34, 42, 190, 150);
    c.strokeStyle = '#5c432c';
    for (let x = 48; x < 220; x += 24) {
      c.beginPath();
      c.moveTo(x, 46);
      c.lineTo(x, 188);
      c.stroke();
    }
    c.strokeStyle = '#a9b1b5';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(65, 70);
    c.lineTo(83, 126);
    c.moveTo(115, 62);
    c.lineTo(115, 140);
    c.moveTo(160, 80);
    c.arc(160, 104, 17, 0, Math.PI * 1.4);
    c.moveTo(196, 68);
    c.lineTo(182, 132);
    c.stroke();
    c.fillStyle = '#b08a3e';
    c.beginPath();
    c.arc(115, 152, 8, 0, Math.PI * 2);
    c.fill();

    // High window
    c.fillStyle = '#0a1220';
    c.fillRect(304, 38, 112, 88);
    c.fillStyle = 'rgba(140,179,226,0.28)';
    c.fillRect(310, 44, 100, 76);
    c.strokeStyle = '#3a2a1c';
    c.lineWidth = 5;
    c.strokeRect(304, 38, 112, 88);
    c.beginPath();
    c.moveTo(360, 38);
    c.lineTo(360, 126);
    c.moveTo(304, 82);
    c.lineTo(416, 82);
    c.stroke();

    // Gears on the back wall
    c.fillStyle = '#22272c';
    c.fillRect(450, 52, 150, 138);
    gear(c, 495, 100, 28, 10);
    gear(c, 548, 134, 36, 12);
    gear(c, 575, 82, 20, 8);

    // Workbench
    c.fillStyle = 'rgba(8,6,5,0.45)';
    c.beginPath();
    c.ellipse(320, 318, 250, 18, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5a3a22';
    c.fillRect(110, 248, 420, 20);
    c.fillStyle = '#3a2516';
    c.fillRect(132, 268, 18, 76);
    c.fillRect(490, 268, 18, 76);
    c.fillStyle = '#6d4a2d';
    for (let x = 126; x < 520; x += 38) c.fillRect(x, 248, 20, 5);

    // Vise and tools
    c.fillStyle = '#30363b';
    c.fillRect(172, 224, 34, 26);
    c.fillStyle = '#8e979d';
    c.fillRect(174, 222, 30, 8);
    c.fillStyle = '#a8482f';
    c.fillRect(385, 238, 62, 9);
    c.fillStyle = '#30363b';
    c.fillRect(410, 230, 12, 22);

    // Scrap bin
    c.fillStyle = '#34312b';
    c.fillRect(64, 264, 82, 60);
    c.fillStyle = '#4c463c';
    c.fillRect(60, 258, 90, 10);
    c.fillStyle = '#7d7464';
    for (let i = 0; i < 8; i += 1) c.fillRect(72 + i * 8, 246 + (i % 3) * 4, 5, 16);
    c.fillStyle = '#1a1714';
    c.fillRect(78, 282, 54, 4);

    // Stairwell
    c.fillStyle = '#120e0c';
    c.fillRect(548, 118, 92, 190);
    c.fillStyle = '#3f2c1d';
    for (let i = 0; i < 7; i += 1) {
      c.fillRect(556 + i * 7, 292 - i * 24, 84 - i * 7, 12);
    }
    c.fillStyle = '#6d4a2d';
    c.fillRect(548, 112, 92, 10);

    // Door to hall
    c.fillStyle = '#1a120c';
    c.fillRect(278, 180, 88, 132);
    c.fillStyle = '#4b3320';
    c.fillRect(285, 186, 74, 126);
    c.strokeStyle = '#2b1b10';
    c.lineWidth = 3;
    for (let x = 294; x < 360; x += 14) {
      c.beginPath();
      c.moveTo(x, 184);
      c.lineTo(x, 312);
      c.stroke();
    }
    c.fillStyle = '#c9a24a';
    c.beginPath();
    c.arc(350, 246, 3.5, 0, Math.PI * 2);
    c.fill();

    // Wooden floor
    const floor = c.createLinearGradient(0, 300, 0, 360);
    floor.addColorStop(0, '#3d2a1b');
    floor.addColorStop(1, '#1d140e');
    c.fillStyle = floor;
    c.fillRect(0, 300, 640, 60);
    c.strokeStyle = 'rgba(12,8,5,0.55)';
    for (let y = 310; y < 360; y += 14) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(640, y);
      c.stroke();
    }

    const vignette = c.createRadialGradient(320, 180, 140, 320, 180, 420);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.62)');
    c.fillStyle = vignette;
    c.fillRect(0, 0, 640, 360);
  });
}

export function libraryBackground(): string {
  return create(640, 360, (c) => {
    c.fillStyle = '#241c1a';
    c.fillRect(0, 0, 640, 360);
    bricks(c, 0, 0, 640, 252, '#332825', 'rgba(12,8,7,0.35)');

    // Shelves
    for (const x of [0, 430]) {
      c.fillStyle = '#38261a';
      c.fillRect(x, 24, 210, 226);
      c.fillStyle = '#1a120e';
      c.fillRect(x + 8, 32, 194, 210);
      for (let row = 0; row < 5; row += 1) {
        const y = 38 + row * 41;
        c.fillStyle = '#4e3522';
        c.fillRect(x + 6, y + 32, 198, 6);
        for (let i = 0; i < 15; i += 1) {
          const bw = 7 + ((i * 7) % 7);
          const bh = 24 + ((i * 11) % 12);
          const colors = ['#7a3f36', '#596b4a', '#6f5a38', '#3f5063', '#7d6b49'];
          c.fillStyle = colors[(i + row) % colors.length];
          c.fillRect(x + 12 + i * 13, y + 34 - bh, bw, bh);
          c.fillStyle = 'rgba(240,220,170,0.3)';
          c.fillRect(x + 14 + i * 13, y + 38 - bh, bw - 3, 2);
        }
      }
    }

    // Central arch window
    c.fillStyle = '#0a1220';
    c.beginPath();
    c.moveTo(250, 218);
    c.lineTo(250, 94);
    c.quadraticCurveTo(320, 28, 390, 94);
    c.lineTo(390, 218);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(140,178,226,0.24)';
    c.beginPath();
    c.moveTo(258, 212);
    c.lineTo(258, 98);
    c.quadraticCurveTo(320, 40, 382, 98);
    c.lineTo(382, 212);
    c.closePath();
    c.fill();
    c.strokeStyle = '#4a3524';
    c.lineWidth = 5;
    c.stroke();
    c.beginPath();
    c.moveTo(320, 40);
    c.lineTo(320, 212);
    c.moveTo(258, 140);
    c.lineTo(382, 140);
    c.stroke();

    // Reading desk
    c.fillStyle = 'rgba(8,5,4,0.46)';
    c.beginPath();
    c.ellipse(320, 327, 150, 18, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#513522';
    c.fillRect(210, 258, 220, 16);
    c.fillStyle = '#3a2518';
    c.fillRect(224, 274, 16, 58);
    c.fillRect(400, 274, 16, 58);
    c.fillStyle = '#5e3c26';
    c.fillRect(250, 226, 64, 32);
    c.fillStyle = '#d6c39a';
    c.fillRect(256, 220, 52, 8);
    c.fillStyle = '#7a3f36';
    c.fillRect(362, 236, 42, 22);

    // Desk lamp
    c.strokeStyle = '#7b5b2b';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(435, 258);
    c.lineTo(435, 216);
    c.lineTo(410, 202);
    c.stroke();
    c.fillStyle = '#b08a3e';
    c.beginPath();
    c.moveTo(394, 194);
    c.lineTo(426, 194);
    c.lineTo(418, 214);
    c.lineTo(402, 214);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,208,122,0.34)';
    c.beginPath();
    c.moveTo(400, 212);
    c.lineTo(420, 212);
    c.lineTo(455, 280);
    c.lineTo(370, 280);
    c.closePath();
    c.fill();

    // Rug and door
    c.fillStyle = '#4a2426';
    c.beginPath();
    c.ellipse(320, 334, 140, 25, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#b08a3e';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#1a120e';
    c.fillRect(424, 166, 64, 138);
    c.fillStyle = '#4a3020';
    c.fillRect(429, 172, 54, 132);
    c.fillStyle = '#c9a24a';
    c.beginPath();
    c.arc(475, 238, 3, 0, Math.PI * 2);
    c.fill();

    // Floor
    const floor = c.createLinearGradient(0, 296, 0, 360);
    floor.addColorStop(0, '#3d2b1e');
    floor.addColorStop(1, '#1b120d');
    c.fillStyle = floor;
    c.fillRect(0, 296, 640, 64);
    const vignette = c.createRadialGradient(320, 180, 130, 320, 180, 400);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(4,2,2,0.62)');
    c.fillStyle = vignette;
    c.fillRect(0, 0, 640, 360);
  });
}

export function rooftopBackground(): string {
  return create(960, 540, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 460);
    sky.addColorStop(0, '#050918');
    sky.addColorStop(0.55, '#10233f');
    sky.addColorStop(1, '#314454');
    c.fillStyle = sky;
    c.fillRect(0, 0, 960, 540);
    stars(c, 170, 330, 960);

    const glow = c.createRadialGradient(760, 84, 6, 760, 84, 102);
    glow.addColorStop(0, 'rgba(230,240,255,0.55)');
    glow.addColorStop(1, 'rgba(230,240,255,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(760, 84, 102, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#edf3fb';
    c.beginPath();
    c.arc(760, 84, 36, 0, Math.PI * 2);
    c.fill();

    // Distant skyline
    c.fillStyle = '#0a1524';
    for (let i = 0; i < 18; i += 1) {
      const x = i * 58 - 20;
      const h = 60 + ((i * 47) % 150);
      c.fillRect(x, 430 - h, 48, h);
      c.fillStyle = 'rgba(240,180,90,0.45)';
      for (let wy = 440 - h + 18; wy < 422; wy += 24) {
        if ((i + wy) % 3 === 0) c.fillRect(x + 12, wy, 4, 6);
      }
      c.fillStyle = '#0a1524';
    }
    c.fillStyle = 'rgba(80,110,140,0.35)';
    c.fillRect(0, 392, 960, 38);

    // Tower body and clock
    c.fillStyle = '#2a3442';
    c.fillRect(330, 172, 300, 316);
    bricks(c, 330, 172, 300, 316, '#303c4a', 'rgba(10,14,20,0.42)');
    c.fillStyle = '#3a4657';
    c.fillRect(320, 158, 320, 18);
    c.fillStyle = '#111a25';
    c.fillRect(390, 214, 180, 160);
    c.fillStyle = '#d9c79c';
    c.beginPath();
    c.arc(480, 286, 70, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#8d7648';
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = '#3c3324';
    c.lineWidth = 3;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      c.beginPath();
      c.moveTo(480 + Math.sin(a) * 54, 286 - Math.cos(a) * 54);
      c.lineTo(480 + Math.sin(a) * 62, 286 - Math.cos(a) * 62);
      c.stroke();
    }
    c.strokeStyle = '#241d13';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(480, 286);
    c.lineTo(480 + Math.sin(0.3) * 34, 286 - Math.cos(0.3) * 34);
    c.moveTo(480, 286);
    c.lineTo(480 + Math.sin(3.7) * 48, 286 - Math.cos(3.7) * 48);
    c.stroke();
    c.fillStyle = '#241d13';
    c.beginPath();
    c.arc(480, 286, 7, 0, Math.PI * 2);
    c.fill();

    // Bell housing
    c.fillStyle = '#171c24';
    c.fillRect(620, 250, 120, 180);
    c.fillStyle = '#b08a3e';
    c.beginPath();
    c.moveTo(650, 398);
    c.quadraticCurveTo(650, 286, 680, 278);
    c.quadraticCurveTo(710, 286, 710, 398);
    c.closePath();
    c.fill();
    c.fillStyle = '#5a4520';
    c.fillRect(676, 246, 8, 42);

    // Roof deck
    c.fillStyle = '#211a17';
    c.fillRect(0, 424, 960, 116);
    c.fillStyle = '#33251f';
    c.fillRect(0, 424, 960, 16);
    for (let x = 0; x < 960; x += 48) {
      c.strokeStyle = 'rgba(9,6,5,0.55)';
      c.beginPath();
      c.moveTo(x, 440);
      c.lineTo(x - 22, 540);
      c.stroke();
    }
    c.fillStyle = '#5a4026';
    c.fillRect(0, 360, 960, 9);
    for (let x = 14; x < 960; x += 42) {
      c.fillStyle = '#4a3420';
      c.fillRect(x, 360, 5, 72);
      c.fillStyle = '#5f472c';
      c.fillRect(x - 2, 358, 9, 6);
    }
    c.fillStyle = '#4a3420';
    c.fillRect(0, 352, 960, 8);

    // Weather vane
    c.strokeStyle = '#6b5a44';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(860, 360);
    c.lineTo(860, 260);
    c.stroke();
    c.fillStyle = '#b08a3e';
    c.beginPath();
    c.moveTo(860, 260);
    c.lineTo(892, 272);
    c.lineTo(860, 284);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(860, 246);
    c.lineTo(846, 252);
    c.lineTo(860, 258);
    c.closePath();
    c.fill();

    const vignette = c.createRadialGradient(480, 270, 220, 480, 270, 620);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,8,0.58)');
    c.fillStyle = vignette;
    c.fillRect(0, 0, 960, 540);
  });
}
