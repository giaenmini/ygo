import { describe, expect, it } from 'vitest';
import { STARTER_CARDS } from './cards/index';
import { formatCardEffectText } from './formatCard';
import { CLASSIC_CARDS as PACK_SRC_1 } from './cards/classic';
import { PACK_02_STAPLES as PACK_SRC_2 } from './cards/pack02_staples';
import { PACK_03_DRAGON as PACK_SRC_3 } from './cards/pack03_dragon';
import { PACK_04_SPELLCASTER as PACK_SRC_4 } from './cards/pack04_spellcaster';
import { PACK_05_WARRIOR as PACK_SRC_5 } from './cards/pack05_warrior';
import { PACK_06_FIEND_DARK as PACK_SRC_6 } from './cards/pack06_fiend_dark';
import { PACK_07_MACHINE_FIRE as PACK_SRC_7 } from './cards/pack07_machine_fire';
import { PACK_08_LIGHT_FAIRY as PACK_SRC_8 } from './cards/pack08_light_fairy';
import { PACK_09_EARTH_WATER_WIND as PACK_SRC_9 } from './cards/pack09_earth_water_wind';
import { PACK_10_EXTRA_DECK as PACK_SRC_10 } from './cards/pack10_extra_deck';

type LooseRec = Record<string, unknown>;

interface PackSource {
  file: string;
  exportName: string;
  cards: Record<string, LooseRec>;
}

const MERGED_POOL = STARTER_CARDS as unknown as Record<string, LooseRec>;

const PACK_SOURCES: PackSource[] = [
  { file: 'classic.ts', exportName: 'CLASSIC_CARDS', cards: PACK_SRC_1 as unknown as Record<string, LooseRec> },
  { file: 'pack02_staples.ts', exportName: 'PACK_02_STAPLES', cards: PACK_SRC_2 as unknown as Record<string, LooseRec> },
  { file: 'pack03_dragon.ts', exportName: 'PACK_03_DRAGON', cards: PACK_SRC_3 as unknown as Record<string, LooseRec> },
  { file: 'pack04_spellcaster.ts', exportName: 'PACK_04_SPELLCASTER', cards: PACK_SRC_4 as unknown as Record<string, LooseRec> },
  { file: 'pack05_warrior.ts', exportName: 'PACK_05_WARRIOR', cards: PACK_SRC_5 as unknown as Record<string, LooseRec> },
  { file: 'pack06_fiend_dark.ts', exportName: 'PACK_06_FIEND_DARK', cards: PACK_SRC_6 as unknown as Record<string, LooseRec> },
  { file: 'pack07_machine_fire.ts', exportName: 'PACK_07_MACHINE_FIRE', cards: PACK_SRC_7 as unknown as Record<string, LooseRec> },
  { file: 'pack08_light_fairy.ts', exportName: 'PACK_08_LIGHT_FAIRY', cards: PACK_SRC_8 as unknown as Record<string, LooseRec> },
  { file: 'pack09_earth_water_wind.ts', exportName: 'PACK_09_EARTH_WATER_WIND', cards: PACK_SRC_9 as unknown as Record<string, LooseRec> },
  { file: 'pack10_extra_deck.ts', exportName: 'PACK_10_EXTRA_DECK', cards: PACK_SRC_10 as unknown as Record<string, LooseRec> },
];

const EXTRA_FRAMES = new Set(['FUSION', 'SYNCHRO', 'XYZ']);
const VALID_LIMITS = new Set(['LIMITED', 'SEMI', 'FORBIDDEN', 'UNLIMITED']);

function asStr(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined;
}

function asNum(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

function asRec(v: unknown): LooseRec | undefined {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as LooseRec) : undefined;
}

function asArr(v: unknown): unknown[] | undefined {
  return Array.isArray(v) ? v : undefined;
}

function isExtraFrame(frame: string | undefined): boolean {
  return frame !== undefined && EXTRA_FRAMES.has(frame);
}

function collectFieldStrings(
  obj: unknown,
  field: string,
  path: string,
  out: Array<{ path: string; value: string }>,
): void {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => collectFieldStrings(item, field, `${path}[${idx}]`, out));
    return;
  }
  const rec = obj as LooseRec;
  for (const [k, v] of Object.entries(rec)) {
    if (k === field) {
      if (typeof v === 'string') {
        out.push({ path: `${path}.${k}`, value: v });
      } else if (Array.isArray(v)) {
        for (const item of v) {
          if (typeof item === 'string') out.push({ path: `${path}.${k}`, value: item });
        }
      }
    } else if (v && typeof v === 'object') {
      collectFieldStrings(v, field, `${path}.${k}`, out);
    }
  }
}

describe('Card Pool Audit', () => {
  it('prints pool breakdown and checks sum matches merged pool', () => {
    const entries = Object.entries(MERGED_POOL);
    const total = entries.length;
    const byKind = new Map<string, number>();
    const byFrame = new Map<string, number>();
    const byLimit = new Map<string, number>();
    const archetypes = new Set<string>();
    let tuners = 0;

    for (const [, card] of entries) {
      const kind = asStr(card.kind) ?? 'UNKNOWN';
      byKind.set(kind, (byKind.get(kind) ?? 0) + 1);
      if (kind === 'MONSTER') {
        const frame = asStr(card.monsterFrame) ?? 'UNKNOWN';
        byFrame.set(frame, (byFrame.get(frame) ?? 0) + 1);
        if (card.isTuner === true) tuners++;
      }
      const limit = asStr(card.limit);
      if (limit) byLimit.set(limit, (byLimit.get(limit) ?? 0) + 1);
      const archList = asArr(card.archetypes);
      if (archList) {
        for (const a of archList) {
          if (typeof a === 'string') archetypes.add(a);
        }
      }
    }

    const packCounts = PACK_SOURCES.map((s) => `${s.file}(${Object.keys(s.cards).length})`);
    const rawSum = PACK_SOURCES.reduce((acc, s) => acc + Object.keys(s.cards).length, 0);

    console.log(`[AUDIT] Total merged cards: ${total} (raw sum across packs: ${rawSum})`);
    console.log(`[AUDIT] Packs: ${packCounts.join(', ')}`);
    console.log(`[AUDIT] By kind: ${JSON.stringify(Object.fromEntries(byKind))}`);
    console.log(`[AUDIT] By frame: ${JSON.stringify(Object.fromEntries(byFrame))}`);
    console.log(`[AUDIT] By limit: ${JSON.stringify(Object.fromEntries(byLimit))}`);
    console.log(`[AUDIT] Main/Extra Tuners: ${tuners}, Archetypes: ${archetypes.size}`);
    if (total !== 504) {
      console.warn(`[AUDIT WARN] Pool currently has ${total} cards (target milestone: 504).`);
    }

    expect(total).toBe(504);
  });

  it('has no duplicate card IDs across pack files and no pack missing from index', () => {
    const seen = new Map<string, string[]>();
    const issues: string[] = [];

    for (const src of PACK_SOURCES) {
      for (const [key, card] of Object.entries(src.cards)) {
        const list = seen.get(key) ?? [];
        list.push(`${src.file}:${src.exportName}`);
        seen.set(key, list);

        if (!(key in MERGED_POOL)) {
          issues.push(`${src.file} -> '${key}' missing from merged pool export`);
        }
        const innerId = asStr(card.id);
        if (innerId !== key) {
          issues.push(`${src.file} -> key '${key}' !== card.id '${String(innerId)}'`);
        }
        const name = asStr(card.name);
        if (!name || !name.trim()) {
          issues.push(`${src.file} -> '${key}' has empty name`);
        }
      }
    }

    for (const [id, origins] of seen.entries()) {
      if (origins.length > 1) {
        issues.push(`DUPLICATE CARD ID '${id}' in: ${origins.join(', ')}`);
      }
    }

    const totalRaw = PACK_SOURCES.reduce((acc, s) => acc + Object.keys(s.cards).length, 0);
    if (totalRaw !== Object.keys(MERGED_POOL).length) {
      issues.push(
        `COUNT MISMATCH: raw pack sum (${totalRaw}) !== merged pool (${Object.keys(MERGED_POOL).length})`,
      );
    }

    expect(issues, `ID/Index issues (${issues.length}):\n${issues.join('\n')}`).toEqual([]);
  });

  it('has unique non-empty effect.id within each card (matching OPT scoping)', () => {
    const globalOwners = new Map<string, string[]>();
    const issues: string[] = [];

    for (const [cardId, card] of Object.entries(MERGED_POOL)) {
      const effects = asArr(card.effects);
      if (!effects) continue;
      const seenOnCard = new Set<string>();
      effects.forEach((rawEff, idx) => {
        const eff = asRec(rawEff);
        if (!eff) {
          issues.push(`${cardId}.effects[${idx}] is not an object`);
          return;
        }
        const effId = asStr(eff.id);
        if (!effId || !effId.trim()) {
          issues.push(`${cardId}.effects[${idx}] missing effect.id`);
          return;
        }
        if (seenOnCard.has(effId)) {
          issues.push(`${cardId}: DUPLICATE effect.id '${effId}' on same card`);
        }
        seenOnCard.add(effId);

        const owners = globalOwners.get(effId) ?? [];
        owners.push(cardId);
        globalOwners.set(effId, owners);
      });
    }

    const sharedAcrossCards = Array.from(globalOwners.entries()).filter(([, o]) => o.length > 1);
    if (sharedAcrossCards.length > 0) {
      console.log(
        `[AUDIT INFO] Cross-card shared effect.id (${sharedAcrossCards.length}, safe per definitionId scoping): ${sharedAcrossCards
          .map(([id, o]) => `${id}(${o.length})`)
          .join(', ')}`,
      );
    }

    expect(issues, `Per-card effect.id issues (${issues.length}):\n${issues.join('\n')}`).toEqual([]);
  });

  it('has valid kind-specific metadata, stats, limit, and desc', () => {
    const issues: string[] = [];

    for (const [id, card] of Object.entries(MERGED_POOL)) {
      const kind = asStr(card.kind);
      const limit = card.limit;
      if (limit !== undefined && (typeof limit !== 'string' || !VALID_LIMITS.has(limit))) {
        issues.push(`${id}: invalid limit '${String(limit)}'`);
      }

      const effects = asArr(card.effects) ?? [];
      const continuousMods = asArr(card.continuousMods) ?? [];
      const desc = asStr(card.desc);

      if (kind === 'MONSTER') {
        const frame = asStr(card.monsterFrame);
        if (!frame) issues.push(`${id}: missing monsterFrame`);
        const atk = asNum(card.attack);
        const def = asNum(card.defense);
        if (atk === undefined || atk < 0) issues.push(`${id}: invalid attack (${String(card.attack)})`);
        if (def === undefined || def < 0) issues.push(`${id}: invalid defense (${String(card.defense)})`);
        if (!asStr(card.attribute)) issues.push(`${id}: missing attribute`);
        if (!asStr(card.monsterType)) issues.push(`${id}: missing monsterType`);

        if (frame === 'XYZ') {
          const rank = asNum(card.rank);
          if (rank === undefined || !Number.isInteger(rank) || rank < 1 || rank > 12) {
            issues.push(`${id}: invalid XYZ rank (${String(card.rank)})`);
          }
        } else {
          const lv = asNum(card.level);
          if (lv === undefined || !Number.isInteger(lv) || lv < 1 || lv > 12) {
            issues.push(`${id}: invalid monster level (${String(card.level)})`);
          }
        }

        if (frame === 'NORMAL' && (!desc || !desc.trim())) {
          issues.push(`${id}: NORMAL monster missing desc`);
        }
        if (
          frame === 'EFFECT' &&
          effects.length === 0 &&
          continuousMods.length === 0 &&
          (!desc || !desc.trim())
        ) {
          issues.push(`${id}: EFFECT monster has no effects, continuousMods, or desc`);
        }
      } else if (kind === 'SPELL') {
        if (!asStr(card.spellKind)) issues.push(`${id}: SPELL missing spellKind`);
        if (effects.length === 0 && continuousMods.length === 0 && (!desc || !desc.trim())) {
          issues.push(`${id}: SPELL has no effects, continuousMods, or desc`);
        }
      } else if (kind === 'TRAP') {
        if (!asStr(card.trapTrigger) && !asStr(card.trapKind)) {
          issues.push(`${id}: TRAP missing trapTrigger/trapKind`);
        }
        if (effects.length === 0 && continuousMods.length === 0 && (!desc || !desc.trim())) {
          issues.push(`${id}: TRAP has no effects, continuousMods, or desc`);
        }
      } else {
        issues.push(`${id}: invalid kind '${String(kind)}'`);
      }
    }

    expect(issues, `Metadata issues (${issues.length}):\n${issues.join('\n')}`).toEqual([]);
  });

  it('has valid Fusion materials (all referenced card IDs exist & >= 2 materials)', () => {
    const issues: string[] = [];
    for (const [id, card] of Object.entries(MERGED_POOL)) {
      if (asStr(card.kind) !== 'MONSTER' || asStr(card.monsterFrame) !== 'FUSION') continue;
      const mats = asArr(card.fusionMaterials);
      if (!mats || mats.length < 2) {
        issues.push(`${id}: FUSION missing/short fusionMaterials (${String(mats?.length ?? 0)})`);
        continue;
      }
      for (const m of mats) {
        if (typeof m !== 'string' || !(m in MERGED_POOL)) {
          issues.push(`${id}: missing fusionMaterial ID '${String(m)}'`);
        }
      }
    }
    expect(issues, `Fusion material issues (${issues.length}):\n${issues.join('\n')}`).toEqual([]);
  });

  it('has valid Synchro & Xyz levels/ranks (matching CardDefinition) and logs reachability warnings', () => {
    const issues: string[] = [];
    const warnings: string[] = [];
    const mainLevelCounts = new Map<number, number>();
    const tunerLevels = new Set<number>();
    const nonTunerLevels = new Set<number>();

    for (const [, card] of Object.entries(MERGED_POOL)) {
      if (asStr(card.kind) !== 'MONSTER') continue;
      if (isExtraFrame(asStr(card.monsterFrame))) continue;
      const lv = asNum(card.level);
      if (lv === undefined) continue;
      mainLevelCounts.set(lv, (mainLevelCounts.get(lv) ?? 0) + 1);
      if (card.isTuner === true) tunerLevels.add(lv);
      else nonTunerLevels.add(lv);
    }

    const uTuner = Array.from(tunerLevels);
    const uNon = Array.from(nonTunerLevels);
    const maxNonCap = 6;
    const nonDp: Array<Set<number>> = Array.from(
      { length: maxNonCap + 1 },
      () => new Set<number>(),
    );
    nonDp[0]?.add(0);
    for (let c = 1; c <= maxNonCap; c++) {
      const prevSet = nonDp[c - 1];
      const curSet = nonDp[c];
      if (!prevSet || !curSet) continue;
      for (const prev of prevSet) {
        for (const lv of uNon) {
          if (prev + lv <= 12) curSet.add(prev + lv);
        }
      }
    }

    const canSynchro = (targetLv: number): boolean => {
      for (const tLv of uTuner) {
        const rem = targetLv - tLv;
        for (let nc = 1; nc <= maxNonCap; nc++) {
          if (nonDp[nc]?.has(rem)) return true;
        }
      }
      return false;
    };

    for (const [id, card] of Object.entries(MERGED_POOL)) {
      if (asStr(card.kind) !== 'MONSTER') continue;
      const frame = asStr(card.monsterFrame);
      if (frame === 'SYNCHRO') {
        const lv = asNum(card.level);
        if (lv === undefined || !Number.isInteger(lv) || lv < 1 || lv > 12) {
          issues.push(`${id}: invalid SYNCHRO level (${String(card.level)})`);
        } else if (!canSynchro(lv)) {
          warnings.push(`${id} (SYNCHRO Lv${lv}): no 1 Tuner + non-Tuner combo found in Main Deck`);
        }
      } else if (frame === 'XYZ') {
        const rank = asNum(card.rank);
        if (rank === undefined || !Number.isInteger(rank) || rank < 1 || rank > 12) {
          issues.push(`${id}: invalid XYZ rank (${String(card.rank)})`);
        } else {
          const matchingMain = mainLevelCounts.get(rank) ?? 0;
          if (matchingMain === 0) {
            const hasAltRoute =
              asStr(card.altXyzOverlay) === 'ANY_XYZ_AFTER_BATTLE' &&
              Object.entries(MERGED_POOL).some(
                ([otherId, other]) =>
                  otherId !== id &&
                  asStr(other.monsterFrame) === 'XYZ' &&
                  (mainLevelCounts.get(asNum(other.rank) ?? -1) ?? 0) > 0
              );
            if (!hasAltRoute) {
              warnings.push(`${id} (Rank ${rank}, needs 2x Lv${rank}): 0 Main Deck monsters at Lv${rank}`);
            }
          }
        }
      }
    }

    if (warnings.length > 0) {
      console.warn(`[AUDIT WARN] Extra Deck reachability warnings (${warnings.length}):\n  - ${warnings.join('\n  - ')}`);
    }
    expect(issues, `Synchro/Xyz metadata issues (${issues.length}):\n${issues.join('\n')}`).toEqual([]);
  });

  it('has valid definitionIds, effect actions, CHOSEN targetKey refs, and checks dead searchers', () => {
    const issues: string[] = [];
    const warnings: string[] = [];
    const allArchetypes = new Set<string>();
    const allNamesLower: string[] = [];

    for (const [, card] of Object.entries(MERGED_POOL)) {
      const nm = asStr(card.name);
      if (nm) allNamesLower.push(nm.toLowerCase());
      const arch = asArr(card.archetypes);
      if (arch) {
        for (const a of arch) {
          if (typeof a === 'string') allArchetypes.add(a);
        }
      }
    }

    for (const [id, card] of Object.entries(MERGED_POOL)) {
      const defRefs: Array<{ path: string; value: string }> = [];
      collectFieldStrings(card.continuousMods, 'definitionIds', `${id}.continuousMods`, defRefs);
      collectFieldStrings(card.effects, 'definitionIds', `${id}.effects`, defRefs);
      for (const ref of defRefs) {
        if (!(ref.value in MERGED_POOL)) {
          issues.push(`${ref.path} references missing card ID '${ref.value}'`);
        }
      }

      const archRefs: Array<{ path: string; value: string }> = [];
      collectFieldStrings(card.continuousMods, 'archetypesAny', `${id}.continuousMods`, archRefs);
      collectFieldStrings(card.effects, 'archetypesAny', `${id}.effects`, archRefs);
      for (const ref of archRefs) {
        if (!allArchetypes.has(ref.value)) {
          warnings.push(`${ref.path} archetype '${ref.value}' matches 0 cards`);
        }
      }

      const nameRefs: Array<{ path: string; value: string }> = [];
      collectFieldStrings(card.continuousMods, 'nameIncludes', `${id}.continuousMods`, nameRefs);
      collectFieldStrings(card.effects, 'nameIncludes', `${id}.effects`, nameRefs);
      for (const ref of nameRefs) {
        const needle = ref.value.toLowerCase();
        if (!allNamesLower.some((n) => n.includes(needle))) {
          warnings.push(`${ref.path} nameIncludes '${ref.value}' matches 0 cards`);
        }
      }

      const effects = asArr(card.effects) ?? [];
      effects.forEach((rawEff, eIdx) => {
        const eff = asRec(rawEff);
        if (!eff) return;
        const effId = asStr(eff.id) ?? `idx_${eIdx}`;
        if (!asStr(eff.trigger)) {
          issues.push(`${id}.${effId}: missing trigger`);
        }
        const actions = asArr(eff.actions);
        if (!actions || actions.length === 0) {
          issues.push(`${id}.${effId}: empty/missing actions`);
          return;
        }
        const validTargetIds = new Set<string>();
        const singleTarget = asRec(eff.target);
        const stId = asStr(singleTarget?.id);
        if (stId) validTargetIds.add(stId);
        const multiTargets = asArr(eff.targets);
        if (multiTargets) {
          for (const rt of multiTargets) {
            const mtId = asStr(asRec(rt)?.id);
            if (mtId) validTargetIds.add(mtId);
          }
        }
        actions.forEach((rawAct, aIdx) => {
          const act = asRec(rawAct);
          const sel = asRec(act?.selector);
          if (asStr(sel?.ref) === 'CHOSEN') {
            const tk = asStr(sel?.targetKey);
            if (!tk || !validTargetIds.has(tk)) {
              issues.push(
                `${id}.${effId}.actions[${aIdx}]: selector.ref='CHOSEN' targetKey='${String(tk)}' not found in effect.target(s)`,
              );
            }
          }
        });
      });
    }

    if (warnings.length > 0) {
      console.warn(`[AUDIT WARN] Potential dead filters/searchers (${warnings.length}):\n  - ${warnings.join('\n  - ')}`);
    }
    expect(issues, `Effect/Filter integrity issues (${issues.length}):\n${issues.join('\n')}`).toEqual([]);
  });

  it('formats all 504 cards cleanly via formatCardEffectText(def, catalog)', () => {
    const issues: string[] = [];
    for (const [id, card] of Object.entries(MERGED_POOL)) {
      try {
        const text = formatCardEffectText(
          card as unknown as Parameters<typeof formatCardEffectText>[0],
          MERGED_POOL as unknown as Parameters<typeof formatCardEffectText>[1],
        );
        if (typeof text !== 'string') {
          issues.push(`${id}: formatCardEffectText returned non-string (${typeof text})`);
          continue;
        }
        if (/\b(undefined|null|NaN)\b/.test(text) || text.includes('[object Object]')) {
          issues.push(`${id}: bad rendered text -> "${text}"`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        issues.push(`${id}: formatCardEffectText threw -> ${msg}`);
      }
    }
    expect(issues, `Render errors (${issues.length}):\n${issues.join('\n')}`).toEqual([]);
  });

  it('has consistent archetype casing across all cards', () => {
    const seen = new Map<string, Set<string>>();
    for (const [, card] of Object.entries(MERGED_POOL)) {
      const archList = asArr(card.archetypes);
      if (!archList) continue;
      for (const raw of archList) {
        if (typeof raw !== 'string') continue;
        const key = raw.toLowerCase();
        const set = seen.get(key) ?? new Set<string>();
        set.add(raw);
        seen.set(key, set);
      }
    }
    const conflicts = Array.from(seen.entries())
      .filter(([, variants]) => variants.size > 1)
      .map(([key, variants]) => `'${key}': ${Array.from(variants).sort().join(' vs ')}`);
    expect(conflicts, `Archetype casing conflicts:\n${conflicts.join('\n')}`).toEqual([]);
  });
});