// Creates the sound that plays when a phase ends: two soft notes, the second one higher.
// All of it is calculated here, so it contains no third-party material.
import { mkdirSync, writeFileSync } from "node:fs";

export const SOUND_FILE = "public/sounds/phase-end.wav";
const SAMPLE_RATE = 22_050;
const SECONDS = 1.1;
const VOLUME = 0.3;
const NOTES = [
  { start: 0, frequency: 523.25 }, // C5
  { start: 0.22, frequency: 783.99 }, // G5
];

export function createSound(): Buffer {
  const samples = Math.round(SECONDS * SAMPLE_RATE);
  const file = Buffer.alloc(44 + samples * 2);
  // The header of a WAV file with one channel of 16-bit samples.
  file.write("RIFF", 0);
  file.writeUInt32LE(file.length - 8, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(SAMPLE_RATE, 24);
  file.writeUInt32LE(SAMPLE_RATE * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(samples * 2, 40);
  for (let index = 0; index < samples; index++) {
    const seconds = index / SAMPLE_RATE;
    const value = NOTES.reduce((sum, note) => sum + noteAt(seconds - note.start, note.frequency), 0);
    // Reaches zero at the end, so there is no click.
    const fadeOut = Math.min(1, (SECONDS - seconds) / 0.1);
    file.writeInt16LE(Math.round(value * fadeOut * VOLUME * 32_767), 44 + index * 2);
  }
  return file;
}

function noteAt(seconds: number, frequency: number): number {
  if (seconds < 0) return 0;
  const fadeIn = Math.min(1, seconds / 0.01);
  const phase = 2 * Math.PI * frequency * seconds;
  return fadeIn * Math.exp(-5 * seconds) * (Math.sin(phase) + 0.25 * Math.sin(2 * phase));
}

if (import.meta.main) {
  mkdirSync("public/sounds", { recursive: true });
  writeFileSync(SOUND_FILE, createSound());
}
