# W4-18 tree height variation

Plan: audit and probe (audit.md), a per-region table and seeded scale (`src/trees/heights.ts`, wired in `biomes.ts` `tree()`), tests (`src/trees/heights.test.ts`), shots (`shots/`). The lead did it directly: two source files, under 80 lines, one shared table, so workers would have cost more than writing it.
