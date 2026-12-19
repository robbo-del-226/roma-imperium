/**
 * barbarian-sim.js
 * Zero-dependency simulation layer for ROMA CONDITA VII (128x128 world):
 *  - 25-second telegraphed Barbarian raids + Web Audio Carnyx horn
 *  - Dense-forest stealth (4-tile detection) & +35% ambush bonus
 *  - Dynamic Via Romana road upgrades (Dirt -> Gravel -> Flagstone)
 *  - Persistent burned/crumbled ruins with Roman stone salvage
 *  - Mobile rotation auto-save serialize() / deserialize() support
 */

export const BARB_UNIT_STATS = {
  skirmisher: { hp: 70,  atk: 11, arm: 1, range: 4, speed: 1.35, vsStruct: 0.70 },
  levy:       { hp: 105, atk: 11, arm: 3, range: 1, speed: 1.05, vsStruct: 1.00, missileMitigation: 0.25 },
  oathsworn:  { hp: 180, atk: 19, arm: 7, range: 1, speed: 1.00, vsStruct: 1.15 },
  fanatic:    { hp: 115, atk: 26, arm: 0, range: 1, speed: 1.30, vsStruct: 1.40 },
  chieftain:  { hp: 250, atk: 24, arm: 8, range: 1, speed: 1.05, vsStruct: 1.25, auraRadius: 6 }
};

/**
 * Synthesized bronze Carnyx war-horn (Web Audio API, zero external audio files).
 * @param {AudioContext|null} audioCtx
 * @param {number} pan Stereo pan from -1 (west) to +1 (east)
 */
export function playCarnyxHorn(audioCtx, pan = 0) {
  if (!audioCtx) return;
  try {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;

    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    const panner = typeof audioCtx.createStereoPanner === 'function'
      ? audioCtx.createStereoPanner()
      : null;

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(118, now);
    osc1.frequency.linearRampToValueAtTime(132, now + 0.35);
    osc1.frequency.linearRampToValueAtTime(112, now + 2.1);

    osc2.frequency.setValueAtTime(236, now);
    osc2.frequency.linearRampToValueAtTime(264, now + 0.35);
    osc2.frequency.linearRampToValueAtTime(222, now + 2.1);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.25);
    gain.gain.setValueAtTime(0.18, now + 1.5);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.3);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);

    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner);
      panner.connect(audioCtx.destination);
    } else {
      gain.connect(audioCtx.destination);
    }

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.35);
    osc2.stop(now + 2.35);
  } catch {
    // Ignore autoplay restrictions before first mobile user gesture
  }
}

/**
 * Dynamic Via Romana road traffic system (128x128 flat typed arrays, zero GC churn).
 * Tier 0: Dirt (1.00x) -> Tier 1: Gravel at heat >= 25 (1.15x, Mule eligible)
 * -> Tier 2: Paved Flagstone at heat >= 75 (1.30x, permanently locked).
 */
export class ViaRomanaRoadSystem {
  constructor(mapSize = 128, onTileUpgraded = null) {
    this.mapSize = mapSize;
    this.heat = new Float32Array(mapSize * mapSize);
    this.tier = new Uint8Array(mapSize * mapSize);
    this.onTileUpgraded = onTileUpgraded;
  }

  idx(tx, ty) {
    const x = Math.max(0, Math.min(this.mapSize - 1, tx | 0));
    const y = Math.max(0, Math.min(this.mapSize - 1, ty | 0));
    return y * this.mapSize + x;
  }

  recordTraversal(tx, ty) {
    const i = this.idx(tx, ty);
    this.heat[i] = Math.min(120, this.heat[i] + 1.0);
    const prevTier = this.tier[i];
    let nextTier = prevTier;

    if (prevTier === 0 && this.heat[i] >= 25) nextTier = 1;
    if (prevTier < 2 && this.heat[i] >= 75) nextTier = 2;

    if (nextTier !== prevTier) {
      this.tier[i] = nextTier;
      if (this.onTileUpgraded) this.onTileUpgraded(tx | 0, ty | 0, nextTier);
    }
  }

  updateDecay(dt) {
    const decay = 0.02 * dt;
    for (let i = 0; i < this.heat.length; i++) {
      if (this.tier[i] < 2 && this.heat[i] > 0) {
        this.heat[i] = Math.max(0, this.heat[i] - decay);
      }
    }
  }

  getTier(tx, ty) {
    return this.tier[this.idx(tx, ty)];
  }

  getSpeedMultiplier(tx, ty) {
    const t = this.tier[this.idx(tx, ty)];
    return t === 2 ? 1.30 : t === 1 ? 1.15 : 1.00;
  }

  isDonkeyEligible(tx, ty) {
    return this.tier[this.idx(tx, ty)] >= 1;
  }

  // Compact sparse save format for mobile localStorage auto-save
  serialize() {
    const nonZero = [];
    for (let i = 0; i < this.heat.length; i++) {
      if (this.tier[i] > 0 || this.heat[i] >= 1) {
        nonZero.push([i, Math.round(this.heat[i]), this.tier[i]]);
      }
    }
    return { mapSize: this.mapSize, nonZero };
  }

  deserialize(data) {
    if (!data || !Array.isArray(data.nonZero)) return;
    this.heat.fill(0);
    this.tier.fill(0);
    for (const [i, h, t] of data.nonZero) {
      if (i >= 0 && i < this.heat.length) {
        this.heat[i] = h;
        this.tier[i] = t;
      }
    }
  }
}

/**
 * Persistent burned timber & crumbled Roman masonry ruin manager.
 */
export class RuinManager {
  constructor(onSalvageStone = null) {
    this.ruins = [];
    this.onSalvageStone = onSalvageStone;
    this._nextId = 1;
  }

  spawnRuin(tx, ty, faction, originalStoneCost = 4) {
    this.ruins.push({
      id: this._nextId++,
      tx,
      ty,
      type: faction === 'barbarian' ? 'ruin_barb' : 'ruin_roman',
      faction,
      age: 0,
      salvageStone: faction === 'roman' ? Math.max(1, Math.round(originalStoneCost * 0.3)) : 0
    });
  }

  clearByBuilder(ruin) {
    if (ruin.salvageStone > 0 && this.onSalvageStone) {
      this.onSalvageStone(ruin.tx, ruin.ty, ruin.salvageStone);
    }
    this.ruins = this.ruins.filter(r => r !== ruin);
  }

  update(dt) {
    for (let i = this.ruins.length - 1; i >= 0; i--) {
      const r = this.ruins[i];
      r.age += dt;
      // Barbarian timber ruins decay naturally back to buildable meadow after 180s
      if (r.faction === 'barbarian' && r.age >= 180) {
        this.ruins.splice(i, 1);
      }
    }
  }

  serialize() {
    return { nextId: this._nextId, ruins: this.ruins };
  }

  deserialize(data) {
    if (!data) return;
    this._nextId = data.nextId || 1;
    this.ruins = Array.isArray(data.ruins) ? data.ruins : [];
  }
}

/**
 * Barbarian AI raid state machine, dense-forest ambush logic, and loot plunder loop.
 */
export class BarbarianRaidController {
  /**
   * @param {Object} world
   *   Expected shape:
   *   - mapSize: number (default 128)
   *   - getTreeDensity(x, y): number in [0, 1] (>= 0.65 = dense forest)
   *   - romanBuildings: Array<{ id, tx, ty, hp, isMilitary, stoneCost? }>
   *   - romanFlags: Array<{ tx, ty, goods: string[] }>
   *   - onAlert?: (event) => void
   *   - onBuildingDestroyed?: (building) => void
   */
  constructor(world, options = {}) {
    this.world = world;
    this.audioCtx = options.audioCtx || null;
    this.camps = [];
    this.warbands = [];
    this.droppedCrates = [];
    this.nextUnitId = 1;
  }

  registerCamp(camp) {
    camp.raidMeter = camp.raidMeter || 0;
    camp.state = camp.state || 'IDLE'; // IDLE -> MUSTER (25s) -> ACTIVE
    camp.musterTimer = camp.musterTimer || 0;
    camp.hornPlayed = Boolean(camp.hornPlayed);
    camp.bonfireFlaring = Boolean(camp.bonfireFlaring);
    this.camps.push(camp);
  }

  _treeDensity(x, y) {
    return typeof this.world.getTreeDensity === 'function'
      ? this.world.getTreeDensity(x, y)
      : 0;
  }

  // Dense forest stealth check (4 tiles in dense canopy vs 11 tiles in open ground)
  isDetectedByRome(unit) {
    const inForest = this._treeDensity(unit.x, unit.y) >= 0.65;
    const detectRange = inForest ? 4 : 11;
    const r2 = detectRange * detectRange;

    const buildings = this.world.romanBuildings || [];
    for (const b of buildings) {
      if (!b.isMilitary || b.hp <= 0) continue;
      const dx = b.tx - unit.x;
      const dy = b.ty - unit.y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  }

  // First-strike forest ambush (+35% DMG), canopy speed (+20%), and Chieftain Carnyx aura
  getCombatModifiers(unit, chieftainRef = null) {
    const inForest = this._treeDensity(unit.x, unit.y) >= 0.65;
    let dmgMult = 1.0;
    let spdMult = inForest ? 1.20 : 1.00;

    if (unit.ambushReady && inForest) {
      dmgMult *= 1.35;
    }
    if (chieftainRef && chieftainRef.hp > 0 && chieftainRef !== unit) {
      const dist = Math.hypot(chieftainRef.x - unit.x, chieftainRef.y - unit.y);
      if (dist <= BARB_UNIT_STATS.chieftain.auraRadius) {
        dmgMult *= 1.20;
        spdMult *= 1.15;
      }
    }
    return { dmgMult, spdMult };
  }

  spawnWarband(camp, archetype = 'plunder') {
    const roster = archetype === 'plunder'
      ? ['skirmisher', 'skirmisher', 'skirmisher', 'levy', 'levy']
      : ['levy', 'levy', 'oathsworn', 'oathsworn', 'fanatic', 'fanatic', 'chieftain'];

    const units = roster.map((type, idx) => {
      const st = BARB_UNIT_STATS[type];
      return {
        id: this.nextUnitId++,
        archetype: type,
        x: camp.tx + (idx % 3) - 1,
        y: camp.ty + Math.floor(idx / 3) - 1,
        hp: st.hp,
        maxHp: st.hp,
        atk: st.atk,
        arm: st.arm,
        speed: st.speed,
        moving: false,
        ambushReady: true,
        attackCooldown: 0,
        lootCount: 0,
        lootItems: []
      };
    });

    const target = this.pickRaidTarget(camp, archetype);
    this.warbands.push({ camp, archetype, state: 'APPROACH', target, units });
  }

  pickRaidTarget(camp, archetype) {
    const flags = this.world.romanFlags || [];
    if (archetype === 'plunder' && flags.length > 0) {
      const richFlags = flags.filter(f => f.goods && f.goods.length > 0);
      if (richFlags.length > 0) {
        richFlags.sort(
          (a, b) => Math.hypot(a.tx - camp.tx, a.ty - camp.ty) - Math.hypot(b.tx - camp.tx, b.ty - camp.ty)
        );
        return { kind: 'flag', ref: richFlags[0], tx: richFlags[0].tx, ty: richFlags[0].ty };
      }
    }

    const buildings = (this.world.romanBuildings || []).filter(b => b.hp > 0);
    if (buildings.length > 0) {
      buildings.sort(
        (a, b) => Math.hypot(a.tx - camp.tx, a.ty - camp.ty) - Math.hypot(b.tx - camp.tx, b.ty - camp.ty)
      );
      return { kind: 'building', ref: buildings[0], tx: buildings[0].tx, ty: buildings[0].ty };
    }

    const mid = (this.world.mapSize || 128) * 0.5;
    return { kind: 'point', ref: null, tx: mid, ty: mid };
  }

  // Forest-hugging steering: weights dense forest tiles at 0.55x movement cost
  stepUnitToward(unit, gx, gy, dt, spdMult) {
    const dx = gx - unit.x;
    const dy = gy - unit.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.35) {
      unit.moving = false;
      return true;
    }

    const step = unit.speed * spdMult * 1.45 * dt;
    const baseAngle = Math.atan2(dy, dx);
    let bestX = unit.x + Math.cos(baseAngle) * step;
    let bestY = unit.y + Math.sin(baseAngle) * step;
    let bestScore = Infinity;

    for (const offset of [-0.45, 0, 0.45]) {
      const nx = unit.x + Math.cos(baseAngle + offset) * step;
      const ny = unit.y + Math.sin(baseAngle + offset) * step;
      const forestCost = this._treeDensity(nx, ny) >= 0.65 ? 0.55 : 1.0;
      const score = Math.hypot(gx - nx, gy - ny) * forestCost;
      if (score < bestScore) {
        bestScore = score;
        bestX = nx;
        bestY = ny;
      }
    }

    unit.x = bestX;
    unit.y = bestY;
    unit.moving = true;
    return false;
  }

  update(dt) {
    const mapSize = this.world.mapSize || 128;

    // 1. Update Muster Camps & 25-second Telegraphed Raid Pipeline
    for (const camp of this.camps) {
      if (camp.hp <= 0) continue;

      if (camp.state === 'IDLE') {
        camp.raidMeter += dt * 1.4; // ~70s cadence between raids
        if (camp.raidMeter >= 100) {
          camp.state = 'MUSTER';
          camp.musterTimer = 25.0;
          camp.bonfireFlaring = true; // T - 25s visual telegraph
          camp.hornPlayed = false;
        }
      } else if (camp.state === 'MUSTER') {
        camp.musterTimer -= dt;
        // T - 20s: Carnyx audio cue + border alert beacon
        if (!camp.hornPlayed && camp.musterTimer <= 20.0) {
          camp.hornPlayed = true;
          const pan = (camp.tx / mapSize) * 2 - 1;
          playCarnyxHorn(this.audioCtx, pan);
          const previewTarget = this.pickRaidTarget(camp, 'warband');
          if (typeof this.world.onAlert === 'function') {
            this.world.onAlert({
              type: 'RAID_TELEGRAPH',
              tx: previewTarget.tx,
              ty: previewTarget.ty,
              secondsRemaining: 20
            });
          }
        }
        if (camp.musterTimer <= 0) {
          camp.bonfireFlaring = false;
          camp.raidMeter = 0;
          camp.state = 'IDLE';
          const raidKind = Math.random() < 0.45 ? 'plunder' : 'warband';
          this.spawnWarband(camp, raidKind);
        }
      }
    }

    // 2. Update Active Warbands, Structure Attacks & Plunder Retreat Loop
    for (let w = this.warbands.length - 1; w >= 0; w--) {
      const band = this.warbands[w];
      const chieftain = band.units.find(u => u.archetype === 'chieftain') || null;

      // Drop recoverable loot crates from slain raiders
      for (let i = band.units.length - 1; i >= 0; i--) {
        const u = band.units[i];
        if (u.hp <= 0) {
          if (u.lootItems.length > 0) {
            this.droppedCrates.push({ tx: u.x, ty: u.y, items: u.lootItems });
          }
          band.units.splice(i, 1);
        }
      }

      if (band.units.length === 0) {
        this.warbands.splice(w, 1);
        continue;
      }

      const avgHpRatio = band.units.reduce((s, u) => s + u.hp / u.maxHp, 0) / band.units.length;
      if (band.state !== 'RETREAT' && avgHpRatio < 0.30) {
        band.state = 'RETREAT';
      }

      for (const u of band.units) {
        const { dmgMult, spdMult } = this.getCombatModifiers(u, chieftain);
        u.attackCooldown = Math.max(0, (u.attackCooldown || 0) - dt);

        if (band.state === 'APPROACH') {
          const arrived = this.stepUnitToward(u, band.target.tx, band.target.ty, dt, spdMult);
          if (arrived) {
            if (band.target.kind === 'flag' && band.target.ref && band.target.ref.goods?.length > 0) {
              while (u.lootCount < 4 && band.target.ref.goods.length > 0) {
                u.lootItems.push(band.target.ref.goods.pop());
                u.lootCount++;
              }
              band.state = 'RETREAT';
            } else {
              band.state = 'RAID';
            }
          }
        } else if (band.state === 'RAID') {
          const targetRef = band.target.ref;
          if (!targetRef || targetRef.hp <= 0) {
            band.state = 'RETREAT';
            continue;
          }
          const st = BARB_UNIT_STATS[u.archetype];
          const dist = Math.hypot(band.target.tx - u.x, band.target.ty - u.y);
          if (dist > st.range + 0.5) {
            this.stepUnitToward(u, band.target.tx, band.target.ty, dt, spdMult);
          } else if (u.attackCooldown <= 0) {
            const dmg = u.atk * dmgMult * st.vsStruct;
            targetRef.hp = Math.max(0, targetRef.hp - dmg);
            u.ambushReady = false; // First-strike ambush consumed
            u.attackCooldown = 1.25;
            if (targetRef.hp <= 0) {
              if (typeof this.world.onBuildingDestroyed === 'function') {
                this.world.onBuildingDestroyed(targetRef);
              }
              band.state = 'RETREAT';
            }
          }
        } else if (band.state === 'RETREAT') {
          const home = this.stepUnitToward(u, band.camp.tx, band.camp.ty, dt, spdMult);
          if (home) {
            band.camp.raidMeter = Math.min(100, band.camp.raidMeter + u.lootCount * 10);
            u.hp = 0; // Safely returned to camp
          }
        }
      }
    }
  }

  // Flat iterable of all living barbarian units for your depth-sorted render pass
  getAllUnits() {
    const out = [];
    for (const band of this.warbands) {
      for (const u of band.units) {
        if (u.hp > 0) out.push(u);
      }
    }
    return out;
  }
}
