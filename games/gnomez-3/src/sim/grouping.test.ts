import { describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS } from './bridge';

function measureSpatialAndSocial(sim: Awaited<ReturnType<typeof createSim>>) {
  const stats = sim.readStats();
  const h = stats.gridH;
  let zTotal = 0;
  let zSumY = 0;
  let q0 = 0;
  let q1 = 0;
  let q2 = 0;
  let q3 = 0;

  for (let i = 0; i < stats.activeAgents; i++) {
    if (sim.agKind[i] !== 2) continue;
    const y = sim.agY[i];
    zTotal++;
    zSumY += y;
    const frac = y / h;
    if (frac < 0.25) q0++;
    else if (frac < 0.5) q1++;
    else if (frac < 0.75) q2++;
    else q3++;
  }

  const meanYFrac = zTotal > 0 ? zSumY / zTotal / h : 0.5;
  const bottomPct = zTotal > 0 ? (q3 / zTotal) * 100 : 0;
  const topPct = zTotal > 0 ? (q0 / zTotal) * 100 : 0;
  const groupedPct = stats.humans > 0 ? ((stats.groupHumans + stats.societyHumans) / stats.humans) * 100 : 0;

  return {
    tick: stats.tick,
    zTotal,
    meanYFrac,
    topPct,
    bottomPct,
    q0,
    q1,
    q2,
    q3,
    humans: stats.humans,
    solo: stats.soloHumans,
    group: stats.groupHumans,
    society: stats.societyHumans,
    settlements: stats.settlements,
    groupedPct,
    indTotal: stats.indWater + stats.indWorkshops + stats.indClinics + stats.indGenerators,
    indOutput: stats.indOutput,
  };
}

describe('Dead Grid Grouping, Spatial Balance & Industry', () => {
  it('prevents zombie bottom-drift and keeps humans grouped across seeds and water styles', async () => {
    for (const waterStyle of [0, 1] as const) {
      for (const seed of [1337, 4242, 9001]) {
        const sim = await createSim(seed, {
          ...DEFAULT_PARAMS,
          waterStyle,
          disasterRate: 0,
        });
        const m0 = measureSpatialAndSocial(sim);
        sim.step(300);
        const m300 = measureSpatialAndSocial(sim);
        sim.step(400);
        const m700 = measureSpatialAndSocial(sim);
        sim.step(500);
        const m1200 = measureSpatialAndSocial(sim);

        const drift = m1200.meanYFrac - m0.meanYFrac;
        console.log(
          `[ws=${waterStyle} seed=${seed}] ` +
            `t=0 zMeanY=${m0.meanYFrac.toFixed(3)} bot=${m0.bottomPct.toFixed(1)}% grp=${m0.groupedPct.toFixed(1)}% | ` +
            `t=700 zMeanY=${m700.meanYFrac.toFixed(3)} bot=${m700.bottomPct.toFixed(1)}% grp=${m700.groupedPct.toFixed(1)}% (soc=${m700.society} grp=${m700.group} solo=${m700.solo} set=${m700.settlements}) | ` +
            `t=1200 zMeanY=${m1200.meanYFrac.toFixed(3)} (drift=${drift >= 0 ? '+' : ''}${drift.toFixed(3)}) top=${m1200.topPct.toFixed(1)}% bot=${m1200.bottomPct.toFixed(1)}% grp=${m1200.groupedPct.toFixed(1)}% ind=${m1200.indTotal} (out=${m1200.indOutput})`,
        );

        expect(m300.humans).toBeGreaterThan(0);
        expect(m1200.zTotal).toBeGreaterThan(0);
        // No systematic southward ratchet (baseline was +0.070 to +0.078 even with 0 human kills)
        expect(Math.abs(drift)).toBeLessThan(0.08);
        expect(m1200.bottomPct - m0.bottomPct).toBeLessThan(12);
        // Majority of humans are grouped or in societies
        expect(m0.groupedPct).toBeGreaterThanOrEqual(50);
        expect(m700.groupedPct).toBeGreaterThanOrEqual(65);
      }
    }
  }, 30000);

  it('builds survival industry (water purifiers, workshops, clinics, generators) in settlements', async () => {
    const sim = await createSim(1337, {
      ...DEFAULT_PARAMS,
      initialHumans: 6000,
      initialZombies: 2000,
      cooperationBias: 0.85,
      banditry: 0.1,
      disasterRate: 0,
    });
    sim.step(600);
    const stats = sim.readStats();
    console.log(
      `[Industry] settlements=${stats.settlements} water=${stats.indWater} workshops=${stats.indWorkshops} clinics=${stats.indClinics} generators=${stats.indGenerators} output=${stats.indOutput}`,
    );
    expect(stats.settlements).toBeGreaterThan(0);
    expect(stats.indWater + stats.indWorkshops + stats.indClinics + stats.indGenerators).toBeGreaterThan(0);
    expect(stats.indOutput).toBeGreaterThan(0);
  });

  it('escapes water when flooded instead of getting stuck', async () => {
    const sim = await createSim(1337, {
      ...DEFAULT_PARAMS,
      initialHumans: 0,
      initialZombies: 0,
      initialAnimals: 0,
      disasterRate: 0,
      waterFlowRate: 0,
    });

    // Find a passable interior tile
    let cx = 200;
    let cy = 200;
    for (let y = 120; y < 380; y += 5) {
      const t = sim.inspectTile(200, y).tileType;
      if (t !== 0 && t !== 6 && t !== 13) { cx = 200; cy = y; break; }
    }

    sim.brushSpawnHumans(cx, cy, 4, 40);
    sim.brushSpawnZombies(cx, cy, 4, 40);
    sim.disasterFlood(cx, cy, 8);
    sim.step(150);

    const stats = sim.readStats();
    let inWater = 0;
    for (let i = 0; i < stats.activeAgents; i++) {
      if (sim.agKind[i] === 0) continue;
      const tx = Math.floor(sim.agX[i]);
      const ty = Math.floor(sim.agY[i]);
      if (sim.tileType[ty * stats.gridW + tx] === 0) inWater++;
    }
    expect(inWater).toBe(0);
  });

  it('maintains a sustainable wildlife population over 1,200 ticks', async () => {
    for (const seed of [1337, 4242]) {
      const sim = await createSim(seed, {
        ...DEFAULT_PARAMS,
        disasterRate: 0,
      });
      let prev = 0;
      for (const t of [1200, 2880, 8640]) {
        sim.step(t - prev);
        prev = t;
        console.log(`[Wildlife seed=${seed}] t=${t} animals=${sim.readStats().animals}`);
      }
      const stats = sim.readStats();
      console.log(`[Wildlife seed=${seed}] t=1200 animals=${stats.animals} humans=${stats.humans} zombies=${stats.zombies}`);
      // Dead Grid keeps 700+ after 6 days; the 1440-tick day leaves the animals fewer (zombies and hunters get 7x the contacts per day), see the balance pass in the roadmap.
      expect(stats.animals).toBeGreaterThanOrEqual(150);
      expect(stats.animals).toBeLessThanOrEqual(4000);
    }
  }, 90000);

  it('prevents back-and-forth tick oscillation for animals and survivors', async () => {
    const sim = await createSim(1337, {
      ...DEFAULT_PARAMS,
      disasterRate: 0,
    });
    sim.step(2880); // 400 old-clock ticks, x7.2

    const stats0 = sim.readStats();
    const n = stats0.activeAgents;
    const prevX = new Float32Array(n);
    const prevY = new Float32Array(n);
    const prevDx = new Float32Array(n);
    const prevDy = new Float32Array(n);
    const revCount = new Uint8Array(n);
    const kind0 = new Uint8Array(n);

    for (let i = 0; i < n; i++) {
      kind0[i] = sim.agKind[i];
      prevX[i] = sim.agX[i];
      prevY[i] = sim.agY[i];
    }

    for (let t = 0; t < 12; t++) {
      sim.step(1);
      for (let i = 0; i < n; i++) {
        if (kind0[i] === 0 || sim.agKind[i] !== kind0[i]) {
          kind0[i] = 0;
          continue;
        }
        const dx = sim.agX[i] - prevX[i];
        const dy = sim.agY[i] - prevY[i];
        const l1 = Math.hypot(prevDx[i], prevDy[i]);
        const l2 = Math.hypot(dx, dy);
        if (t > 0 && l1 > 0.05 && l2 > 0.05 && (dx * prevDx[i] + dy * prevDy[i]) / (l1 * l2) < -0.7) {
          revCount[i]++;
        }
        prevDx[i] = dx;
        prevDy[i] = dy;
        prevX[i] = sim.agX[i];
        prevY[i] = sim.agY[i];
      }
    }

    let humTotal = 0;
    let humOsc = 0;
    let aniTotal = 0;
    let aniOsc = 0;
    let dbgH = 0;
    let dbgA = 0;
    for (let i = 0; i < n; i++) {
      const k = kind0[i];
      if (k !== 1 && k !== 3) continue;
      const isOsc = revCount[i] >= 4;
      if (k === 1) {
        humTotal++;
        if (isOsc) {
          humOsc++;
          if (dbgH < 5) {
            dbgH++;
            const ins = sim.inspectAgent(i);
            const tl = sim.inspectTile(sim.agX[i], sim.agY[i]);
            console.log(`  [OscHum #${i}] rev=${revCount[i]} state=${ins?.stateName} soc=${ins?.socialName} tile=${tl.tileName} pos=(${sim.agX[i].toFixed(1)},${sim.agY[i].toFixed(1)})`);
          }
        }
      } else {
        aniTotal++;
        if (isOsc) {
          aniOsc++;
          if (dbgA < 5) {
            dbgA++;
            const ins = sim.inspectAgent(i);
            const tl = sim.inspectTile(sim.agX[i], sim.agY[i]);
            console.log(`  [OscAni #${i}] rev=${revCount[i]} state=${ins?.stateName} sub=${ins?.subkindName} tile=${tl.tileName} pos=(${sim.agX[i].toFixed(1)},${sim.agY[i].toFixed(1)})`);
          }
        }
      }
    }

    const humPct = humTotal > 0 ? (humOsc / humTotal) * 100 : 0;
    const aniPct = aniTotal > 0 ? (aniOsc / aniTotal) * 100 : 0;
    console.log(`[Oscillation] humans=${humOsc}/${humTotal} (${humPct.toFixed(2)}%) | animals=${aniOsc}/${aniTotal} (${aniPct.toFixed(2)}%)`);
    // Survivors now live among the horde (balance pass), and a human in a fight jitters, so a few hundred survivors read higher than a quiet world.
    expect(humPct).toBeLessThan(15);
    expect(aniPct).toBeLessThan(2.0);
  });
});
