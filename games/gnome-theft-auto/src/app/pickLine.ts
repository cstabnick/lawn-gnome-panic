// One random line of a list of barks (moved out of app.ts, epic 4 wave B).
export const pickLine = (lines: readonly string[]): string => lines[Math.floor(Math.random() * lines.length)];
