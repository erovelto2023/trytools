/** Inventory icons for the six-scene demo's new puzzle items. */

type Ctx = CanvasRenderingContext2D;

function icon(draw: (c: Ctx) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const c = canvas.getContext('2d');
  if (!c) return '';
  c.imageSmoothingEnabled = false;
  draw(c);
  return canvas.toDataURL('image/png');
}

export function extraDemoIcons(): Record<'bentCog' | 'oilCan' | 'towerSeal', string> {
  return {
    bentCog: icon((c) => {
      c.save();
      c.translate(16, 17);
      c.rotate(0.35);
      c.fillStyle = '#777b82';
      for (let i = 0; i < 9; i += 1) {
        c.save();
        c.rotate((i / 9) * Math.PI * 2);
        c.fillRect(8, -3, 7, 6);
        c.restore();
      }
      c.beginPath();
      c.arc(0, 0, 10, 0.1, Math.PI * 1.8);
      c.lineTo(3, -2);
      c.closePath();
      c.fill();
      c.fillStyle = '#9ba0a8';
      c.beginPath();
      c.arc(-1, -1, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#343840';
      c.beginPath();
      c.arc(0, 0, 3.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.strokeStyle = '#484d55';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(24, 6);
      c.lineTo(29, 12);
      c.stroke();
    }),
    oilCan: icon((c) => {
      c.fillStyle = '#3f6f66';
      c.fillRect(9, 12, 15, 15);
      c.fillStyle = '#5f9d91';
      c.fillRect(11, 8, 11, 7);
      c.fillStyle = '#243d38';
      c.fillRect(12, 5, 9, 4);
      c.strokeStyle = '#c9c6b3';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(20, 18);
      c.lineTo(29, 10);
      c.lineTo(30, 7);
      c.stroke();
      c.fillStyle = '#d6b95e';
      c.fillRect(7, 17, 4, 8);
      c.fillStyle = '#e6dcc2';
      c.fillRect(13, 18, 7, 5);
    }),
    towerSeal: icon((c) => {
      c.fillStyle = '#7a2f2a';
      c.beginPath();
      c.moveTo(16, 4);
      c.lineTo(27, 12);
      c.lineTo(24, 27);
      c.lineTo(8, 27);
      c.lineTo(5, 12);
      c.closePath();
      c.fill();
      c.strokeStyle = '#4a1c1a';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#d7b45c';
      c.beginPath();
      c.arc(16, 16, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#7a5b22';
      c.fillRect(15, 10, 2, 12);
      c.fillRect(12, 15, 8, 2);
    }),
  };
}
