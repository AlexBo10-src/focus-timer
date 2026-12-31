// Resolves when the sound ends. scripts/sound.ts makes the file.
export async function playSound(): Promise<void> {
  const audio = new Audio("/sounds/phase-end.wav");
  const ended = new Promise<void>((resolve, reject) => {
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error("The sound file could not be read"));
  });
  await Promise.all([audio.play(), ended]);
}
