// Kiln-Shield vehicle cover at runtime (E08, L15): a tablet app (Gnomlet, D37) listing the player's vehicles with Insure
// buttons and insured write-offs with Reclaim buttons. A reclaimed vehicle comes back to its garage at full health (call
// it in with the Sling-Lift). Subscribes to the Lock-Up's write-offs to file them with ownership.ts.
import { VEHICLES } from '../config';
import { ECON_ACH } from '../save/econAchievements';
import { mountGnomletApp } from '../gnomlet/registry';
import { closeGnomlet, isGnomletOpen, openGnomlet } from '../gnomlet/gnomlet';
import { formatAcorns, kitBtn, kitCard, kitChip, kitEl, kitEmpty, kitMsg, kitSection } from '../gnomlet/kit';
import type { Economy } from '../save/economy';
import type { Ownership } from '../save/ownership';
import type { Phone } from '../phone/phone';
import type { Sfx } from '../types';
import type { Lockup } from './runtime';
import type { StorageKind, StoredVehicle } from './types';

export interface InsuranceDeps {
  /** The shared #ui element (kept for the wiring; the app lives in the Gnomlet). */
  ui: HTMLElement;
  hud: { toast(text: string, ms?: number): void };
  phone: Phone;
  economy: Pick<Economy, 'state'>;
  ownership: Ownership;
  lockup: Pick<Lockup, 'list' | 'addSnapshot' | 'free' | 'onWrittenOff'>;
  play(sfx: Sfx): void;
  achievements: { unlock(id: string): unknown };
  /** Why the phone app cannot open now, or null. */
  blocked(): string | null;
  /** The value of a vehicle for its policy: ownership.boughtFor(uid) ?? dealerPrice(kind, variant) ?? UNLISTED_VALUE. */
  valueOf(rec: StoredVehicle): number;
}

export interface Insurance {
  update(dt: number): void;
  isOpen(): boolean;
  /** Reclaim the wreck uid into its garage. Error sentence, or null when it is back. */
  reclaim(uid: string): string | null;
  /** Opens the app in the Gnomlet. */
  open(): void;
  /** Closes the Gnomlet if it shows this app. */
  close(): void;
}

const PLACE: Record<StorageKind, string> = {
  ground: 'the Lock-Up',
  air: 'Hangar Two',
  water: 'the Mossbank Boathouse',
};

const APP_ID = 'kiln-shield';

function storageKindOf(rec: StoredVehicle): StorageKind {
  const spec = VEHICLES[rec.kind];
  return spec.flies ? 'air' : spec.boat ? 'water' : 'ground';
}

export function createInsurance(deps: InsuranceDeps): Insurance {
  const { ownership, lockup, hud, achievements, play } = deps;

  let mounted = false;
  let mountRoot: HTMLElement | null = null;
  let message = '';
  let renderTimer = 0;
  let pruneTimer = 0;

  function reclaimReason(wreck: StoredVehicle): { reason: string | null; deductible: number } {
    const v = ownership.policy(wreck.uid)?.value ?? deps.valueOf(wreck);
    const d = ownership.deductibleFor(v);
    const wait = ownership.reclaimWait(wreck.uid);
    if (wait > 0) return { reason: `Ready in ${Math.ceil(wait)} s`, deductible: d };
    const kind = storageKindOf(wreck);
    if (lockup.free(kind) === 0) return { reason: `${PLACE[kind]} is full`, deductible: d };
    if (deps.economy.state().acorns < d) return { reason: 'Not enough Acorns', deductible: d };
    return { reason: null, deductible: d };
  }

  function claimCard(wreck: StoredVehicle): HTMLElement {
    const v = ownership.policy(wreck.uid)?.value ?? deps.valueOf(wreck);
    const { reason, deductible } = reclaimReason(wreck);
    const meta = [`Value ${formatAcorns(v)} · deductible ${formatAcorns(deductible)}`];
    if (reason) meta.push(reason);
    const reclaimBtn = kitBtn('Reclaim', () => {
      const err = reclaim(wreck.uid);
      if (err) message = err;
      render();
    });
    reclaimBtn.disabled = reason !== null;
    return kitCard({ title: wreck.name, meta, actions: [reclaimBtn] });
  }

  function vehicleCard(rec: StoredVehicle): HTMLElement {
    const meta = [PLACE[storageKindOf(rec)]];
    if (ownership.insured(rec.uid)) {
      return kitCard({ title: rec.name, meta, chip: kitChip('Covered', 'yours') });
    }
    const fee = ownership.feeFor(deps.valueOf(rec));
    const insure = kitBtn(`Insure · ${formatAcorns(fee)}`, () => {
      const r = ownership.insure(rec.uid, deps.valueOf(rec));
      if (!r.ok) {
        message = r.error;
      } else {
        message = '';
        play('door');
        hud.toast(`Kiln-Shield: your ${rec.name} is covered.`);
      }
      render();
    });
    return kitCard({ title: rec.name, meta, actions: [insure] });
  }

  function render(): void {
    if (!mounted || !mountRoot) return;
    const root = mountRoot;
    root.replaceChildren();

    root.append(kitEl('div', 'gnl-note', 'Vehicle cover. We pay out. Mostly.'));

    const wrecks = ownership.wrecks();
    if (wrecks.length > 0) {
      root.append(kitSection('Claims'));
      const list = kitEl('div', 'gnl-list');
      for (const w of wrecks) list.append(claimCard(w));
      root.append(list);
    }

    const vehicles = lockup.list();
    if (vehicles.length === 0 && wrecks.length === 0) {
      root.append(kitEmpty({
        icon: '🛡',
        text: 'Nothing in your garages to cover yet. Park a ride in a Lock-Up and Kiln-Shield will quote it.',
        action: { label: 'Open Ledger', run: () => openGnomlet('ledger') },
      }));
      return;
    }

    root.append(kitSection('Your Vehicles'));
    const list = kitEl('div', 'gnl-list');
    if (vehicles.length === 0) list.append(kitEl('div', 'gnl-note', 'No vehicles in your garages.'));
    for (const rec of vehicles) list.append(vehicleCard(rec));
    root.append(list);

    root.append(kitMsg(message));
  }

  function reclaim(uid: string): string | null {
    const wreck = ownership.wrecks().find((w) => w.uid === uid);
    if (!wreck) return 'No such claim.';
    const kind = storageKindOf(wreck);
    const place = PLACE[kind];
    if (lockup.free(kind) === 0) return `${place} is full. Make room first.`;
    const r = ownership.reclaim(uid);
    if (!r.ok) return r.error;
    const { uid: _u, storedAt: _s, ...snap } = r.rec;
    const rec2 = lockup.addSnapshot({ ...snap, hp: 1 });
    if (!rec2) return 'No room.';
    ownership.rekey(uid, rec2.uid);
    achievements.unlock(ECON_ACH.reclaim);
    play('door');
    hud.toast(`Kiln-Shield: claim APPROVED (for once). Your ${r.rec.name} is back in ${place}.`);
    return null;
  }

  mountGnomletApp(APP_ID, (root) => {
    mounted = true;
    mountRoot = root;
    message = '';
    render();
    return () => {
      mounted = false;
      mountRoot = null;
      root.replaceChildren();
    };
  });

  function open(): void {
    openGnomlet(APP_ID);
  }

  function close(): void {
    if (mounted && isGnomletOpen()) closeGnomlet();
  }

  deps.lockup.onWrittenOff((rec) => {
    if (deps.ownership.fileWreck(rec)) {
      const v = deps.ownership.policy(rec.uid)?.value ?? deps.valueOf(rec);
      deps.hud.toast(
        `Kiln-Shield: your ${rec.name} is covered. Reclaim it on the phone for ${deps.ownership.deductibleFor(v)} Acorns.`,
        5000,
      );
    }
  });

  deps.phone.addApp({
    id: APP_ID,
    label: 'Kiln-Shield',
    icon: '🛡',
    detail: () => {
      const insured = lockup.list().filter((r) => ownership.insured(r.uid)).length;
      return `${insured} covered · ${ownership.wrecks().length} claims`;
    },
    run() {
      const blocked = deps.blocked();
      if (blocked) {
        hud.toast(blocked);
        return;
      }
      open();
    },
  });

  return {
    update(dt: number) {
      renderTimer += dt;
      if (renderTimer >= 1) {
        renderTimer = 0;
        render();
      }

      pruneTimer += dt;
      if (pruneTimer >= 5) {
        pruneTimer = 0;
        const live = new Set<string>([
          ...lockup.list().map((r) => r.uid),
          ...ownership.wrecks().map((w) => w.uid),
        ]);
        for (const uid of ownership.policyUids()) {
          if (!live.has(uid)) ownership.forget(uid);
        }
      }
    },
    isOpen: () => mounted,
    reclaim,
    open,
    close,
  };
}
