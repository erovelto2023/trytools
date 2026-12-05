import type { AudioClip } from './types';

/**
 * Tiny procedural WAV loops used by the bundled demo.
 * Keeping the audio in the project means the demo and its export stay self-contained.
 */

const RATE = 8000;

function wavDataUrl(samples: number[]): string {
  const buffer = new ArrayBuffer(44 + samples.length);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  write(36, 'data');
  view.setUint32(40, samples.length, true);
  for (let i = 0; i < samples.length; i += 1) {
    view.setUint8(44 + i, Math.max(0, Math.min(255, Math.round(samples[i] * 127 + 128))));
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function note(freq: number, seconds: number, volume: number, wave: 'sine' | 'square' | 'noise' = 'sine', offset = 0): number[] {
  const count = Math.max(1, Math.floor(RATE * seconds));
  const out: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.012);
    const release = Math.min(1, (seconds - t) / Math.min(0.35, seconds * 0.6));
    const envelope = Math.max(0, attack * release);
    const phase = Math.sin((t + offset) * freq * Math.PI * 2);
    const square = phase >= 0 ? 0.65 : -0.65;
    const noise = Math.sin((i + 1) * 12.9898) * 0.35;
    out.push((wave === 'sine' ? phase : wave === 'square' ? square : noise) * volume * envelope);
  }
  return out;
}

function mix(length: number, layers: { at: number; samples: number[] }[]): number[] {
  const out = new Array(length).fill(0);
  for (const layer of layers) {
    for (let i = 0; i < layer.samples.length && layer.at + i < length; i += 1) {
      out[layer.at + i] += layer.samples[i];
    }
  }
  return out.map((value) => Math.max(-1, Math.min(1, value)));
}

function theme(): string {
  const notes = [392, 523.25, 659.25, 523.25, 440, 523.25, 587.33, 392];
  const layers: { at: number; samples: number[] }[] = [];
  notes.forEach((freq, index) => {
    layers.push({ at: index * 3400, samples: note(freq, 0.42, 0.12) });
    layers.push({ at: index * 3400, samples: note(freq / 2, 0.5, 0.055) });
  });
  return wavDataUrl(mix(notes.length * 3400, layers));
}

function workshop(): string {
  const layers: { at: number; samples: number[] }[] = [];
  for (let i = 0; i < 8; i += 1) {
    layers.push({ at: i * 2500, samples: note(i % 3 === 0 ? 180 : 240, 0.045, 0.16, 'square') });
  }
  layers.push({ at: 0, samples: note(82, 2, 0.035) });
  return wavDataUrl(mix(20000, layers));
}

function roomHum(freq: number): string {
  return wavDataUrl(mix(16000, [{ at: 0, samples: note(freq, 2, 0.04) }, { at: 0, samples: note(freq * 1.5, 2, 0.02) }]));
}

function chime(): string {
  const layers = [
    { at: 0, samples: note(523.25, 1.5, 0.18) },
    { at: 900, samples: note(659.25, 1.4, 0.14) },
    { at: 1800, samples: note(783.99, 1.2, 0.12) },
    { at: 2600, samples: note(1046.5, 1.1, 0.09) },
  ];
  return wavDataUrl(mix(16000, layers));
}

function click(): string {
  return wavDataUrl(note(140, 0.07, 0.16, 'square'));
}

function footstep(): string {
  return wavDataUrl(note(62, 0.09, 0.2, 'noise'));
}

export const AUDIO = {
  title: 'audio-title',
  square: 'audio-square',
  hall: 'audio-hall',
  workshop: 'audio-workshop',
  library: 'audio-library',
  belfry: 'audio-belfry',
  roof: 'audio-roof',
  chime: 'audio-chime',
  click: 'audio-click',
  footstep: 'audio-footstep',
};

export function demoAudio(): AudioClip[] {
  return [
    { id: AUDIO.title, name: 'Clockwork theme', kind: 'music', data: theme() },
    { id: AUDIO.square, name: 'Square wind', kind: 'sound', data: roomHum(110) },
    { id: AUDIO.hall, name: 'Hall stillness', kind: 'sound', data: roomHum(123) },
    { id: AUDIO.workshop, name: 'Workshop rhythm', kind: 'music', data: workshop() },
    { id: AUDIO.library, name: 'Library hush', kind: 'sound', data: roomHum(146) },
    { id: AUDIO.belfry, name: 'Belfry drone', kind: 'sound', data: roomHum(98) },
    { id: AUDIO.roof, name: 'Rooftop wind', kind: 'sound', data: roomHum(130) },
    { id: AUDIO.chime, name: 'Great bell', kind: 'sound', data: chime() },
    { id: AUDIO.click, name: 'Clockwork click', kind: 'sound', data: click() },
    { id: AUDIO.footstep, name: 'Footstep', kind: 'sound', data: footstep() },
  ];
}
