/** Small transparent pixel icons for the demo inventory items. */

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

export function demoIcons(): Record<'crowbar' | 'key' | 'note' | 'cog', string> {
  return {
    crowbar: icon((c) => {
      c.strokeStyle = '#6b2f22';
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(8, 26);
      c.lineTo(24, 10);
      c.stroke();
      c.strokeStyle = '#a8482f';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(8, 26);
      c.lineTo(24, 10);
      c.stroke();
      c.strokeStyle = '#6b2f22';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(8, 26);
      c.lineTo(5, 21);
      c.stroke();
      c.fillStyle = '#c96a45';
      c.fillRect(22, 7, 4, 4);
    }),
    key: icon((c) => {
      c.strokeStyle = '#8a6a24';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(11, 11, 6, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#d8b25c';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(11, 11, 5, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#d8b25c';
      c.fillRect(15, 14, 4, 15);
      c.fillRect(19, 23, 5, 3);
      c.fillRect(19, 28, 4, 3);
      c.fillStyle = '#f5df9a';
      c.fillRect(16, 15, 2, 12);
    }),
    note: icon((c) => {
      c.fillStyle = '#cdc2a4';
      c.beginPath();
      c.moveTo(6, 4);
      c.lineTo(22, 4);
      c.lineTo(27, 10);
      c.lineTo(27, 28);
      c.lineTo(6, 28);
      c.closePath();
      c.fill();
      c.fillStyle = '#f0e7cd';
      c.fillRect(7, 5, 14, 20);
      c.fillStyle = '#a89a78';
      c.fillRect(10, 10, 11, 2);
      c.fillRect(10, 14, 11, 2);
      c.fillRect(10, 18, 7, 2);
      c.fillStyle = '#cdc2a4';
      c.beginPath();
      c.moveTo(21, 5);
      c.lineTo(27, 11);
      c.lineTo(21, 11);
      c.closePath();
      c.fill();
    }),
    cog: icon((c) => {
      c.fillStyle = '#8c8c96';
      const cx = 16;
      const cy = 16;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        c.save();
        c.translate(cx, cy);
        c.rotate(a);
        c.fillRect(9, -3, 6, 6);
        c.restore();
      }
      c.beginPath();
      c.arc(cx, cy, 9, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#c9c9d4';
      c.beginPath();
      c.arc(cx - 1, cy - 1, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#3a3a42';
      c.beginPath();
      c.arc(cx, cy, 3, 0, Math.PI * 2);
      c.fill();
    }),
  };
}
