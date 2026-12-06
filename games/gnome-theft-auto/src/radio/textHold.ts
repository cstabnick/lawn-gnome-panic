// How long a radio line's text stays on screen (L47): it must cover the typing and the spoken line, with a little more
// after. A new segment replaces the text anyway, so the cap only bounds a line that runs into a song.
import { holdSeconds, typeSeconds, type TextSpeed } from '../cutscene/textSpeed';

/** Seconds the text stays after the voice (or typing) ends. */
export const RADIO_TEXT_TAIL = 1.0;
/** The text never outlasts its segment by more than this. */
export const RADIO_TEXT_OVERRUN = 4;

/** Voice length used when no measured one exists: words at a gnome voice's pace (about 3 words a second). */
export function estimateSpokenSeconds(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length / 3;
}

/**
 * The on-screen hold for a line: the longest of the segment's own length, the typing time and the spoken time (the
 * measured `spokenSec`, else an estimate from the words when the voice is on), plus a tail, at least the reading hold.
 */
export function radioTextHold(text: string, remainingSec: number, spokenSec: number, speed: TextSpeed, voiced: boolean): number {
  const voice = voiced ? (spokenSec > 0 ? spokenSec : estimateSpokenSeconds(text)) : 0;
  const need = Math.max(typeSeconds(text, speed), voice) + RADIO_TEXT_TAIL;
  const hold = Math.max(remainingSec + 1.5, need, holdSeconds(text));
  return Math.min(hold, Math.max(remainingSec + RADIO_TEXT_OVERRUN, need));
}
