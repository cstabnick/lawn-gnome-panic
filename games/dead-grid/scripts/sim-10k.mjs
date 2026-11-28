// Run 10,000-tick scenario observations using the built WASM sim.
// Usage: npx vitest run scripts/sim-10k.mjs (or node after tsx/vite) -> actually uses node + simBytes via esbuild/vitest
import { createSim, PRESETS } from '../src/sim/bridge';

const SCENARIO_IDS = ['classic', 'rise-of-republics', 'walking-dead', 'raider-wasteland', 'wilderness'];
const CHECKPOINTS = [0, 1000, 2500, 5000, 7500, 10000];

function measureExtras(sim) {
  const s = sim.readStats();
  let zTotal = 0;
  let zSumY = 0;
  let zBot = 0;
  let inWater = 0;
  for (let i = 0; i < s.activeAgents; i++) {
    const k = sim.agKind[i];
    if (k === 0) continue;
    const tx = Math.floor(sim.agX[i]);
    const ty = Math.floor(sim.agY[i]);
    if (sim.tileType[ty * s.gridW + tx] === 0) inWater++;
    if (k === 2) {
      zTotal++;
      zSumY += sim.agY[i];
      if (sim.agY[i] >= s.gridH * 0.75) zBot++;
    }
  }
  const zMeanY = zTotal > 0 ? (zSumY / zTotal / s.gridH).toFixed(3) : '0.000';
  const zBotPct = zTotal > 0 ? ((zBot / zTotal) * 100).toFixed(1) : '0.0';
  const grpPct = s.humans > 0 ? (((s.groupHumans + s.societyHumans) / s.humans) * 100).toFixed(1) : '0.0';
  const pdTot = s.pdCoops + s.pdDefects;
  const pdPct = pdTot > 0 ? ((s.pdCoops / pdTot) * 100).toFixed(1) : '0.0';
  const ind = s.indWater + s.indWorkshops + s.indClinics + s.indGenerators;
  return { zMeanY, zBotPct, inWater, grpPct, pdPct, ind };
}

async function main() {
  for (const id of SCENARIO_IDS) {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) continue;
    const params = { ...preset.params, gridSize: 512 };
    const sim = await createSim(1337, params);
    console.log(`\n=== SCENARIO: ${preset.label} (${id}) ===`);

    let curTick = 0;
    for (const target of CHECKPOINTS) {
      if (target > curTick) {
        sim.step(target - curTick);
        curTick = target;
      }
      const s = sim.readStats();
      const ex = measureExtras(sim);
      const adv = s.indTowers + s.indRadios + s.indGreenhouses;
      console.log(
        `t=${String(s.tick).padStart(5)} | hum=${String(s.humans).padStart(4)} zom=${String(s.zombies).padStart(5)} ani=${String(s.animals).padStart(4)} | ` +
          `soc=${String(s.settlements).padStart(2)} rep=${s.republics} grp=${ex.grpPct}% | ` +
          `trade=${s.tradeVolume} car=${s.caravansCompleted}(amb=${s.caravansAmbushed}) ind=${ex.ind}+${adv} | ` +
          `wars=${s.warsActive}(bat=${s.battlesWon},ally=${s.alliedDispatches}) pd=${ex.pdPct}% zMeanY=${ex.zMeanY} inWater=${ex.inWater}`,
      );
    }
  }
}

main();
