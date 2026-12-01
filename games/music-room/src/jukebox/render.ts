// Offline rendering of a song to a WAV file. Same render as packages/music/tools/analyze.mjs.
import { encodeWav, type SongBuilder, type Tone, type Keep } from '@lawn/music';

/** Renders `seconds` of the song offline (Tone.Offline, stereo, 48 kHz) and returns a 16-bit WAV. */
export async function renderWav(build: SongBuilder, seconds: number): Promise<Blob> {
  const T = await import('tone');
  const Tn = T as unknown as Tone;
  const disposables: Array<{ dispose(): unknown }> = [];
  const keep: Keep = (x) => {
    disposables.push(x);
    return x;
  };
  try {
    const buffer = await T.Offline(({ transport }) => {
      const out = keep(new T.Volume(-12).toDestination());
      build(Tn, keep, out);
      transport.start(0);
    }, seconds, 2, 48000);
    const left = buffer.getChannelData(0);
    const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
    const wav = encodeWav(left, right, buffer.sampleRate);
    // encodeWav allocates exactly the WAV bytes in its own ArrayBuffer, so the cast is safe.
    return new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' });
  } finally {
    for (const d of disposables) {
      try {
        d.dispose();
      } catch {
        // already disposed
      }
    }
  }
}

/** Saves a blob as a file through a temporary <a download> link. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A safe file name: 'Club Gnome - Fountain Folk.wav'. */
export function wavFileName(gameName: string, title: string): string {
  const clean = (s: string) => s.replace(/[\/\\?%*:|"<>]/g, '').replace(/\s+/g, ' ').trim();
  return `${clean(gameName)} - ${clean(title)}.wav`;
}
