import { describe, expect, it } from 'vitest';
import { moodFromSave, readBigDogMood } from './bigDogMood';

const KEY = 'giant-pup.save.v1';

function fakeStorage(value: string | null): Pick<Storage, 'getItem'> {
  return { getItem: (k: string) => (k === KEY ? value : null) };
}

const save = (needs: number, affection: number) => ({
  name: 'Biscuit',
  hunger: needs,
  thirst: needs,
  fun: needs,
  clean: needs,
  energy: needs,
  affection,
});

describe('moodFromSave', () => {
  it('ecstatic when needs are full and affection is high', () => {
    expect(moodFromSave(save(100, 100))).toEqual({ mood: 'ecstatic', known: true });
  });

  it('happy in the middle band', () => {
    // happiness 0.7, affection 60 => score 0.65
    expect(moodFromSave(save(70, 60))).toEqual({ mood: 'happy', known: true });
  });

  it('neutral in the lower-middle band', () => {
    // happiness 0.5, affection 20 => score 0.35
    expect(moodFromSave(save(50, 20))).toEqual({ mood: 'neutral', known: true });
  });

  it('sad when both needs and affection are low', () => {
    expect(moodFromSave(save(10, 0))).toEqual({ mood: 'sad', known: true });
  });

  it('clamps out-of-range numbers', () => {
    expect(moodFromSave(save(500, 999))).toEqual({ mood: 'ecstatic', known: true });
    expect(moodFromSave(save(-50, -10))).toEqual({ mood: 'sad', known: true });
  });

  it('uses defaults for missing needs (70) and affection (0)', () => {
    // needs default 70 each => happiness 0.7 => score 0.35 => neutral
    expect(moodFromSave({ hunger: 'x', affection: undefined })).toEqual({ mood: 'neutral', known: false });
    expect(moodFromSave({ hunger: 70 })).toEqual({ mood: 'neutral', known: true });
  });

  it('unknown when no numeric field is finite', () => {
    expect(moodFromSave({ name: 'Biscuit', hunger: 'a', fun: NaN, affection: Infinity })).toEqual({
      mood: 'neutral',
      known: false,
    });
  });

  it('unknown for non-object input', () => {
    expect(moodFromSave(null)).toEqual({ mood: 'neutral', known: false });
    expect(moodFromSave(42)).toEqual({ mood: 'neutral', known: false });
    expect(moodFromSave('pup')).toEqual({ mood: 'neutral', known: false });
    expect(moodFromSave([1, 2, 3])).toEqual({ mood: 'neutral', known: false });
  });
});

describe('readBigDogMood', () => {
  it('reads a happy save from storage', () => {
    expect(readBigDogMood(fakeStorage(JSON.stringify(save(100, 100))))).toEqual({ mood: 'ecstatic', known: true });
  });

  it('is neutral and unknown when the key is missing', () => {
    expect(readBigDogMood(fakeStorage(null))).toEqual({ mood: 'neutral', known: false });
  });

  it('is neutral and unknown for unparsable JSON', () => {
    expect(readBigDogMood(fakeStorage('{not json'))).toEqual({ mood: 'neutral', known: false });
  });

  it('is neutral and unknown for non-object JSON', () => {
    expect(readBigDogMood(fakeStorage('"pup"'))).toEqual({ mood: 'neutral', known: false });
    expect(readBigDogMood(fakeStorage('null'))).toEqual({ mood: 'neutral', known: false });
  });

  it('is neutral and unknown when storage throws', () => {
    const throwing = {
      getItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(readBigDogMood(throwing)).toEqual({ mood: 'neutral', known: false });
  });

  it('never writes: a getItem-only storage is enough', () => {
    // The fake has no setItem or removeItem. Any write attempt would throw and fall into the catch,
    // so this also checks the happy path itself.
    const readOnly = { getItem: () => JSON.stringify(save(10, 0)) };
    expect(readBigDogMood(readOnly)).toEqual({ mood: 'sad', known: true });
  });
});
