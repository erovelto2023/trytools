// WAV -> MP3 using a pure-JS LAME build, so clip downloads need no ffmpeg.
import { Mp3Encoder } from "@breezystack/lamejs";

const SUPPORTED_RATES = new Set([8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000]);

function readWav(buffer) {
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("That file is not a WAV file.");
  }
  let fmt = null;
  let data = null;
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = Math.min(start + size, buffer.length);
    if (id === "fmt " && !fmt) fmt = buffer.subarray(start, end);
    else if (id === "data" && !data) data = buffer.subarray(start, end);
    offset = start + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("That WAV file has no audio data.");
  return {
    audioFormat: fmt.readUInt16LE(0),
    channels: fmt.readUInt16LE(2),
    sampleRate: fmt.readUInt32LE(4),
    bits: fmt.readUInt16LE(14),
    data,
  };
}

// Samples are handed to LAME as signed 16-bit PCM, whatever the WAV bit depth.
function toInt16(data, channels, bits) {
  const bytes = bits / 8;
  const frames = Math.floor(data.length / (channels * bytes));
  const left = new Int16Array(frames);
  const right = channels > 1 ? new Int16Array(frames) : null;
  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const at = (frame * channels + channel) * bytes;
      let sample;
      if (bits === 16) sample = data.readInt16LE(at);
      else if (bits === 8) sample = (data[at] - 128) * 256;
      else if (bits === 24) sample = data.readIntLE(at, 3) >> 8;
      else sample = data.readInt32LE(at) >> 16;
      if (channel === 0) left[frame] = sample;
      else if (channel === 1) right[frame] = sample;
    }
  }
  return { left, right, frames };
}

export function wavToMp3(wav, kbps = 128) {
  const { audioFormat, channels, sampleRate, bits, data } = readWav(wav);
  if (audioFormat !== 1) throw new Error("Only uncompressed WAV audio can be converted to MP3.");
  if (channels < 1 || channels > 2) throw new Error("Only mono or stereo WAV audio can be converted to MP3.");
  if (![8, 16, 24, 32].includes(bits)) throw new Error(`Unsupported WAV bit depth (${bits}).`);
  if (!SUPPORTED_RATES.has(sampleRate)) throw new Error(`Unsupported WAV sample rate (${sampleRate} Hz).`);

  const { left, right, frames } = toInt16(data, channels, bits);
  const encoder = new Mp3Encoder(channels, sampleRate, kbps);
  const blockSize = 1152;
  const chunks = [];
  for (let start = 0; start < frames; start += blockSize) {
    const end = Math.min(start + blockSize, frames);
    const encoded = right
      ? encoder.encodeBuffer(left.subarray(start, end), right.subarray(start, end))
      : encoder.encodeBuffer(left.subarray(start, end));
    if (encoded.length) chunks.push(Buffer.from(encoded));
  }
  const tail = encoder.flush();
  if (tail.length) chunks.push(Buffer.from(tail));
  return Buffer.concat(chunks);
}
