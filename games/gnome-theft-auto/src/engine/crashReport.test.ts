import { describe, expect, it } from 'vitest';
import { describeError } from './crashReport';

describe('crash report lines (HB1)', () => {
  it('names the error and the first game frame', () => {
    const e = new TypeError("Failed to execute 'setTargetAtTime' on 'AudioParam': The provided float value is non-finite.");
    e.stack = `${e.name}: ${e.message}\n    at glide (http://localhost:5601/src/sound/engineVoice.ts:181:9)\n    at frame (http://localhost:5601/src/app.ts:2789:3)`;
    const line = describeError(e);
    expect(line).toContain('TypeError: Failed to execute');
    expect(line).toContain('engineVoice.ts:181');
  });

  it('copes with strings and plain values', () => {
    expect(describeError('boom')).toBe('boom');
    expect(describeError({ code: 7 })).toBe('{"code":7}');
  });
});

describe("crash card placement (G9 N7)", () => {
  it("is anchored to the top, clear of the pedals", async () => {
    const NODE_FS = "node:fs"; // untyped: no node types in this tsconfig
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as { readFileSync(p: URL, e: "utf8"): string };
    const src = fs.readFileSync(new URL("./crashReport.ts", import.meta.url), "utf8");
    expect(src).toContain("top:calc(env(safe-area-inset-top,0px) + 8px)");
    expect(src).not.toContain("bottom:calc(env(safe-area-inset-bottom");
  });
});
