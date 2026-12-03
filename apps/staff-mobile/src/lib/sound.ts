import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

/** Short synthesized two-note chime (assets/sounds/new-order.wav), loaded once. */
let player: ReturnType<typeof createAudioPlayer> | null = null;

export async function playNewOrderChime(): Promise<void> {
  try {
    if (!player) {
      await setAudioModeAsync({ playsInSilentMode: true });
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      player = createAudioPlayer(require('../../assets/sounds/new-order.wav') as number);
    }
    await player.seekTo(0);
    player.play();
  } catch {
    // Sound is a convenience; the visual alert and haptics still fire.
  }
}
