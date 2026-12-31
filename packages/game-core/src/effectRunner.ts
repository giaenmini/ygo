import { CUSTOM_CHECKS, CUSTOM_HANDLERS } from './customHandlers';
import type {
  CardEffectDef,
  EffectAction,
  EffectCondition,
  EffectCost,
  EffectHost,
  EffectMonsterRef,
  EffectRunContext,
  EffectRunResult,
  PromptCandidateView,
  TargetSelector,
  TargetSpec,
  TargetZone,
} from './effectTypes';
import {
  collectZoneEntries,
  countCards,
  getOpponentId,
  matchesFilter,
  type ZoneEntry,
} from './stats';
import type { CardDefinition, CardInstance, GameEvent, GameState, PlayerId } from './types';

export const MAX_TRIGGER_DEPTH = 4;

const EXTRA_FRAMES = new Set(['FUSION', 'SYNCHRO', 'XYZ', 'LINK']);

function nextRandom(state: GameState): number {
  state.rngState = (Math.imul(state.rngState, 1664525) + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

function shuffleInPlace<T>(state: GameState, items: T[]): void {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    const tmp = items[i]!;
    items[i] = items[j]!;
    items[j] = tmp;
  }
}

function getMonsterAtRef(state: GameState, ref: EffectMonsterRef): CardInstance | null {
  if (ref.zone === 'EMZ') return state.emz[ref.index] ?? null;
  return state.players[ref.ownerId]?.board[ref.index] ?? null;
}

function findCardEntryById(state: GameState, instanceId: string): ZoneEntry | null {
  for (const pid of state.order) {
    const p = state.players[pid];
    for (let i = 0; i < p.board.length; i += 1) {
      const c = p.board[i];
      if (c?.instanceId === instanceId) {
        return { card: c, ownerId: c.ownerId, side: 'SELF', zone: 'BOARD', ref: { zone: 'BOARD', ownerId: pid, index: i } };
      }
    }
    for (let i = 0; i < p.spellTraps.length; i += 1) {
      const c = p.spellTraps[i];
      if (c?.instanceId === instanceId) {
        return { card: c, ownerId: c.ownerId, side: 'SELF', zone: 'SPELL_TRAP', stIndex: i };
      }
    }
    if (p.fieldSpell?.instanceId === instanceId) {
      return { card: p.fieldSpell, ownerId: p.fieldSpell.ownerId, side: 'SELF', zone: 'FIELD' };
    }
    for (const c of p.hand) {
      if (c.instanceId === instanceId) return { card: c, ownerId: c.ownerId, side: 'SELF', zone: 'HAND' };
    }
    for (const c of p.graveyard) {
      if (c.instanceId === instanceId) return { card: c, ownerId: c.ownerId, side: 'SELF', zone: 'GRAVEYARD' };
    }
    for (const c of p.deck) {
      if (c.instanceId === instanceId) return { card: c, ownerId: c.ownerId, side: 'SELF', zone: 'DECK' };
    }
    for (const c of p.banished ?? []) {
      if (c.instanceId === instanceId) return { card: c, ownerId: c.ownerId, side: 'SELF', zone: 'BANISHED' };
    }
  }
  for (let i = 0; i < state.emz.length; i += 1) {
    const c = state.emz[i];
    if (c?.instanceId === instanceId) {
      return { card: c, ownerId: c.ownerId, side: 'SELF', zone: 'MONSTERS', ref: { zone: 'EMZ', ownerId: c.controllerId, index: i } };
    }
  }
  return null;
}

function resolveIdOrSlot(state: GameState, playerId: PlayerId, token: string): ZoneEntry | null {
  const oppId = getOpponentId(state, playerId);
  if (token.startsWith('slot:SPELL_TRAP:')) {
    const idx = Number(token.slice('slot:SPELL_TRAP:'.length));
    const card = state.players[oppId]?.spellTraps[idx] ?? null;
    if (!card) return null;
    return { card, ownerId: card.ownerId, side: 'OPP', zone: 'SPELL_TRAP', stIndex: idx };
  }
  if (token.startsWith('slot:BOARD:')) {
    const idx = Number(token.slice('slot:BOARD:'.length));
    const card = state.players[oppId]?.board[idx] ?? null;
    if (!card) return null;
    return {
      card,
      ownerId: card.ownerId,
      side: 'OPP',
      zone: 'BOARD',
      ref: { zone: 'BOARD', ownerId: oppId, index: idx },
    };
  }
  return findCardEntryById(state, token);
}

function removeCardFromLocation(state: GameState, instanceId: string): CardInstance | null {
  for (const pid of state.order) {
    const p = state.players[pid];
    for (let i = 0; i < p.board.length; i += 1) {
      if (p.board[i]?.instanceId === instanceId) {
        const card = p.board[i]!;
        p.board[i] = null;
        return card;
      }
    }
    for (let i = 0; i < p.spellTraps.length; i += 1) {
      if (p.spellTraps[i]?.instanceId === instanceId) {
        const card = p.spellTraps[i]!;
        p.spellTraps[i] = null;
        return card;
      }
    }
    if (p.fieldSpell?.instanceId === instanceId) {
      const card = p.fieldSpell;
      p.fieldSpell = null;
      return card;
    }
    const lists: CardInstance[][] = [p.hand, p.deck, p.extraDeck, p.graveyard];
    if (p.banished) lists.push(p.banished);
    for (const list of lists) {
      const idx = list.findIndex((c) => c.instanceId === instanceId);
      if (idx !== -1) {
        return list.splice(idx, 1)[0]!;
      }
    }
  }
  for (let i = 0; i < state.emz.length; i += 1) {
    if (state.emz[i]?.instanceId === instanceId) {
      const card = state.emz[i]!;
      state.emz[i] = null;
      return card;
    }
  }
  return null;
}

function resetCardLeavingField(
  state: GameState,
  host: EffectHost,
  card: CardInstance,
  catalog: Record<string, CardDefinition>,
  events: GameEvent[]
): void {
  while (card.overlays.length > 0) {
    host.sendToGraveyard(state, card.overlays.pop()!, catalog, events, false);
  }
  card.controllerId = card.ownerId;
  card.isFaceDown = false;
  card.hasAttacked = false;
  card.hasChangedPosition = false;
  card.atkModifier = 0;
  card.defModifier = 0;
  delete card.tempAtkModifier;
  delete card.tempDefModifier;
  delete card.slotIndex;
  delete card.position;
  delete card.setTurn;
  delete card.summonedTurn;
  delete card.equippedToId;
  delete card.keywords;
  delete card.usedEffects;
}

function checkOpt(
  state: GameState,
  playerId: PlayerId,
  sourceCard: CardInstance,
  effect: CardEffectDef
): boolean {
  if (!effect.oncePerTurn || effect.oncePerTurn === 'NONE') return true;
  if (effect.oncePerTurn === 'SOFT') {
    if (effect.trigger === 'IGNITION' && sourceCard.effectUsedTurn === state.turnNumber) {
      return false;
    }
    return (sourceCard.usedEffects?.[effect.id] ?? -1) !== state.turnNumber;
  }
  const key = `${sourceCard.definitionId}:${effect.id}`;
  return (state.players[playerId].optUsed?.[key] ?? -1) !== state.turnNumber;
}

function markOpt(
  state: GameState,
  playerId: PlayerId,
  sourceCard: CardInstance,
  effect: CardEffectDef
): void {
  if (!effect.oncePerTurn || effect.oncePerTurn === 'NONE') return;
  if (effect.oncePerTurn === 'SOFT') {
    sourceCard.usedEffects ??= {};
    sourceCard.usedEffects[effect.id] = state.turnNumber;
    if (effect.trigger === 'IGNITION') {
      sourceCard.effectUsedTurn = state.turnNumber;
    }
    return;
  }
  const player = state.players[playerId];
  player.optUsed ??= {};
  player.optUsed[`${sourceCard.definitionId}:${effect.id}`] = state.turnNumber;
  if (effect.trigger === 'IGNITION') {
    sourceCard.effectUsedTurn = state.turnNumber;
  }
}

function canPayCost(
  state: GameState,
  playerId: PlayerId,
  sourceCard: CardInstance,
  cost: EffectCost | undefined,
  catalog: Record<string, CardDefinition>
): boolean {
  if (!cost) return true;
  const player = state.players[playerId];
  switch (cost.type) {
    case 'DETACH_XYZ':
      return sourceCard.overlays.length >= cost.amount;
    case 'PAY_LP':
      return player.hp > cost.amount;
    case 'DISCARD': {
      const valid = player.hand.filter(
        (c) =>
          c.instanceId !== sourceCard.instanceId &&
          matchesFilter(c, catalog[c.definitionId], cost.filter, sourceCard.instanceId)
      );
      return valid.length >= cost.amount;
    }
    case 'TRIBUTE_SELF':
      return sourceCard.zone === 'BOARD' || sourceCard.zone === 'EMZ';
    case 'TRIBUTE': {
      const mons = collectZoneEntries(state, playerId, 'SELF', 'MONSTERS').filter((e) =>
        matchesFilter(e.card, catalog[e.card.definitionId], cost.filter, sourceCard.instanceId)
      );
      return mons.length >= cost.amount;
    }
    case 'BANISH_FROM_GY': {
      const gy = player.graveyard.filter((c) =>
        matchesFilter(c, catalog[c.definitionId], cost.filter, sourceCard.instanceId)
      );
      return gy.length >= cost.amount;
    }
    case 'DESTROY_SELF':
      return (
        sourceCard.zone === 'BOARD' ||
        sourceCard.zone === 'EMZ' ||
        sourceCard.zone === 'SPELL_TRAP' ||
        sourceCard.zone === 'FIELD'
      );
  }
}

function payCost(
  state: GameState,
  host: EffectHost,
  playerId: PlayerId,
  sourceCard: CardInstance,
  cost: EffectCost | undefined,
  catalog: Record<string, CardDefinition>,
  events: GameEvent[]
): void {
  if (!cost) return;
  const player = state.players[playerId];
  switch (cost.type) {
    case 'DETACH_XYZ':
      for (let i = 0; i < cost.amount; i += 1) {
        const mat = sourceCard.overlays.pop();
        if (mat) host.sendToGraveyard(state, mat, catalog, events, false);
      }
      break;
    case 'PAY_LP':
      player.hp -= cost.amount;
      events.push({
        type: 'DAMAGE_DEALT',
        targetPlayerId: playerId,
        amount: cost.amount,
        source: 'EFFECT',
      });
      break;
    case 'DISCARD': {
      let left = cost.amount;
      for (let i = 0; i < player.hand.length && left > 0; ) {
        const c = player.hand[i]!;
        if (
          c.instanceId !== sourceCard.instanceId &&
          matchesFilter(c, catalog[c.definitionId], cost.filter, sourceCard.instanceId)
        ) {
          player.hand.splice(i, 1);
          host.sendToGraveyard(state, c, catalog, events, false);
          left -= 1;
        } else {
          i += 1;
        }
      }
      break;
    }
    case 'TRIBUTE_SELF': {
      const removed = removeCardFromLocation(state, sourceCard.instanceId);
      if (removed) host.sendToGraveyard(state, removed, catalog, events, false);
      break;
    }
    case 'DESTROY_SELF': {
      const removed = removeCardFromLocation(state, sourceCard.instanceId);
      if (removed) host.sendToGraveyard(state, removed, catalog, events, true);
      break;
    }
    case 'TRIBUTE': {
      const mons = collectZoneEntries(state, playerId, 'SELF', 'MONSTERS').filter((e) =>
        matchesFilter(e.card, catalog[e.card.definitionId], cost.filter, sourceCard.instanceId)
      );
      for (const e of mons.slice(0, cost.amount)) {
        const removed = removeCardFromLocation(state, e.card.instanceId);
        if (removed) host.sendToGraveyard(state, removed, catalog, events, false);
      }
      break;
    }
    case 'BANISH_FROM_GY': {
      player.banished ??= [];
      let left = cost.amount;
      for (let i = 0; i < player.graveyard.length && left > 0; ) {
        const c = player.graveyard[i]!;
        if (matchesFilter(c, catalog[c.definitionId], cost.filter, sourceCard.instanceId)) {
          player.graveyard.splice(i, 1);
          c.zone = 'BANISHED';
          c.isFaceDown = false;
          player.banished.push(c);
          left -= 1;
        } else {
          i += 1;
        }
      }
      break;
    }
  }
}

function checkConditions(
  state: GameState,
  playerId: PlayerId,
  sourceCard: CardInstance,
  conditions: EffectCondition[] | undefined,
  catalog: Record<string, CardDefinition>,
  triggerCard?: CardInstance,
  isDirectAttack?: boolean
): boolean {
  if (!conditions || conditions.length === 0) return true;
  const oppId = getOpponentId(state, playerId);
  for (const cond of conditions) {
    switch (cond.type) {
      case 'MIN_OPP_MONSTERS': {
        const cnt = collectZoneEntries(state, playerId, 'OPP', 'MONSTERS').filter((e) =>
          matchesFilter(e.card, catalog[e.card.definitionId], cond.filter, sourceCard.instanceId)
        ).length;
        if (cnt < cond.count) return false;
        break;
      }
      case 'MIN_SELF_MONSTERS': {
        const cnt = collectZoneEntries(state, playerId, 'SELF', 'MONSTERS').filter((e) =>
          matchesFilter(e.card, catalog[e.card.definitionId], cond.filter, sourceCard.instanceId)
        ).length;
        if (cnt < cond.count) return false;
        break;
      }
      case 'SUMMONED_ATK_GTE':
        if (!triggerCard || triggerCard.currentAttack < cond.value) return false;
        break;
      case 'SUMMONED_ATK_LTE':
        if (!triggerCard || triggerCard.currentAttack > cond.value) return false;
        break;
      case 'SELF_HAS_OVERLAY':
        if (sourceCard.overlays.length < cond.min) return false;
        break;
      case 'SELF_LP_LTE':
        if (state.players[playerId].hp > cond.value) return false;
        break;
      case 'SELF_LP_GTE':
        if (state.players[playerId].hp < cond.value) return false;
        break;
      case 'GY_COUNT_GTE': {
        const cnt = collectZoneEntries(state, playerId, cond.side, 'GRAVEYARD').filter((e) =>
          matchesFilter(e.card, catalog[e.card.definitionId], cond.filter, sourceCard.instanceId)
        ).length;
        if (cnt < cond.count) return false;
        break;
      }
      case 'DIRECT_ATTACK_ONLY':
        if (!isDirectAttack) return false;
        break;
      case 'HAND_COUNT_LTE': {
        const pid = cond.side === 'SELF' ? playerId : oppId;
        if (state.players[pid].hand.length > cond.count) return false;
        break;
      }
      case 'CUSTOM': {
        const check = CUSTOM_CHECKS[cond.checkId];
        if (!check || !check(state, { playerId, sourceCard, catalog, triggerCard, isDirectAttack })) {
          return false;
        }
        break;
      }
    }
  }
  return true;
}

export function canActivateEffect(
  state: GameState,
  playerId: PlayerId,
  sourceCard: CardInstance,
  effect: CardEffectDef,
  catalog: Record<string, CardDefinition>,
  triggerCard?: CardInstance,
  isDirectAttack?: boolean
): boolean {
  if (!checkOpt(state, playerId, sourceCard, effect)) return false;
  if (!checkConditions(state, playerId, sourceCard, effect.conditions, catalog, triggerCard, isDirectAttack)) {
    return false;
  }
  if (!canPayCost(state, playerId, sourceCard, effect.cost, catalog)) return false;
  return true;
}

export function validateEffectTarget(
  state: GameState,
  playerId: PlayerId,
  sourceCard: CardInstance,
  spec: TargetSpec,
  targetId: string | undefined,
  targetZone: 'BOARD' | 'EMZ' | 'SPELL_TRAP' | 'GRAVEYARD' | undefined,
  targetSlot: number | undefined,
  catalog: Record<string, CardDefinition>
): ZoneEntry | null {
  const candidates = collectZoneEntries(state, playerId, spec.side, spec.zone).filter((e) => {
    if (e.side === 'OPP' && !e.card.isFaceDown && e.card.keywords?.includes('CANNOT_BE_TARGETED')) {
      return false;
    }
    return matchesFilter(e.card, catalog[e.card.definitionId], spec.filter, sourceCard.instanceId);
  });

  if (targetId) {
    return candidates.find((e) => e.card.instanceId === targetId) ?? null;
  }

  if (targetSlot !== undefined) {
    if (targetZone === 'EMZ' || spec.zone === 'MONSTERS' || spec.zone === 'BOARD') {
      const m = candidates.find(
        (e) =>
          (targetZone === 'EMZ' ? e.ref?.zone === 'EMZ' : e.ref?.zone === 'BOARD') &&
          e.ref?.index === targetSlot
      );
      if (m) return m;
    }
    if (targetZone === 'SPELL_TRAP' || spec.zone === 'SPELL_TRAP' || spec.zone === 'BACKROW') {
      return candidates.find((e) => e.stIndex === targetSlot) ?? null;
    }
  }

  return null;
}

function resolveTargets(
  state: GameState,
  selector: TargetSelector,
  ctx: EffectRunContext
): ZoneEntry[] {
  switch (selector.ref) {
    case 'SELF': {
      const entry = findCardEntryById(state, ctx.sourceCard.instanceId);
      return entry ? [entry] : [];
    }
    case 'TRIGGER_CARD': {
      if (!ctx.triggerCardId) return [];
      const entry = findCardEntryById(state, ctx.triggerCardId);
      return entry ? [entry] : [];
    }
    case 'CHOSEN': {
      const key = selector.targetKey ?? ctx.effect.target?.id ?? 'default';
      const ids = ctx.chosenIds?.[key] ?? [];
      const out: ZoneEntry[] = [];
      for (const token of ids) {
        const entry = resolveIdOrSlot(state, ctx.playerId, token);
        if (entry) out.push(entry);
      }
      return out;
    }
    case 'ALL_ATTACKERS': {
      const out: ZoneEntry[] = [];
      for (const id of ctx.attackingIds ?? []) {
        const entry = findCardEntryById(state, id);
        if (entry) out.push(entry);
      }
      return out;
    }
    case 'ALL': {
      return collectZoneEntries(state, ctx.playerId, selector.side, selector.zone).filter((e) =>
        matchesFilter(e.card, ctx.catalog[e.card.definitionId], selector.filter, ctx.sourceCard.instanceId)
      );
    }
    case 'AUTO': {
      const entries = collectZoneEntries(state, ctx.playerId, selector.side, selector.zone).filter(
        (e) =>
          matchesFilter(
            e.card,
            ctx.catalog[e.card.definitionId],
            selector.filter,
            ctx.sourceCard.instanceId
          )
      );
      if (selector.pick === 'HIGHEST_ATK') {
        entries.sort((a, b) => b.card.currentAttack - a.card.currentAttack);
      } else if (selector.pick === 'LOWEST_ATK') {
        entries.sort((a, b) => a.card.currentAttack - b.card.currentAttack);
      } else if (selector.pick === 'LOWEST_DEF') {
        entries.sort((a, b) => a.card.currentDefense - b.card.currentDefense);
      } else {
        shuffleInPlace(state, entries);
      }
      return entries.slice(0, selector.count ?? 1);
    }
  }
}

function buildPromptCandidates(
  entries: ZoneEntry[],
  zone: TargetZone,
  hideOppFaceDown: boolean
): PromptCandidateView[] {
  return entries.map((e) => {
    const mask = hideOppFaceDown && e.side === 'OPP';
    const token =
      e.card.isFaceDown && e.side === 'OPP' && e.stIndex !== undefined
        ? `slot:SPELL_TRAP:${e.stIndex}`
        : e.card.isFaceDown && e.side === 'OPP' && e.ref?.zone === 'BOARD'
          ? `slot:BOARD:${e.ref.index}`
          : e.card.instanceId;
    const view: PromptCandidateView = {
      id: token,
      zone,
      side: e.side,
    };
    if (e.stIndex !== undefined) view.slotIndex = e.stIndex;
    else if (e.ref) view.slotIndex = e.ref.index;
    if (e.card.isFaceDown) view.isFaceDown = true;
    if (!mask && !e.card.isFaceDown) {
      view.definitionId = e.card.definitionId;
    } else if (!mask && e.side === 'SELF') {
      view.definitionId = e.card.definitionId;
    }
    return view;
  });
}

function openPendingPrompt(
  state: GameState,
  ctx: EffectRunContext,
  action: EffectAction,
  remainingActions: EffectAction[],
  candidates: PromptCandidateView[],
  min: number,
  max: number,
  label: string
): void {
  state.promptSeq = (state.promptSeq ?? 0) + 1;
  const promptId = `${ctx.promptIdPrefix ?? 'p'}_${state.promptSeq}`;
  state.pendingPrompt = {
    promptId,
    chooserId: ctx.playerId,
    sourceInstanceId: ctx.sourceCard.instanceId,
    effectId: ctx.effect.id,
    min,
    max,
    label,
    candidates,
    resumeAction: action,
    remainingActions,
    chosenIds: { ...(ctx.chosenIds ?? {}) },
    triggerCardId: ctx.triggerCardId,
    attackingIds: ctx.attackingIds,
    depth: ctx.depth ?? 0,
  };
}

function executeAction(
  state: GameState,
  host: EffectHost,
  action: EffectAction,
  ctx: EffectRunContext,
  remainingActions: EffectAction[],
  preselectedIds?: string[]
): EffectRunResult {
  const oppId = getOpponentId(state, ctx.playerId);
  const targetPid = (side: 'SELF' | 'OPP'): PlayerId => (side === 'SELF' ? ctx.playerId : oppId);

  switch (action.op) {
    case 'DRAW':
      host.drawCards(state, targetPid(action.player), action.amount, ctx.catalog, ctx.events, false);
      return { paused: false, negated: false };

    case 'DISCARD': {
      const p = state.players[targetPid(action.player)];
      const pool = p.hand.filter((c) =>
        matchesFilter(c, ctx.catalog[c.definitionId], action.filter, ctx.sourceCard.instanceId)
      );
      if (action.random) shuffleInPlace(state, pool);
      for (const c of pool.slice(0, action.amount)) {
        const idx = p.hand.findIndex((h) => h.instanceId === c.instanceId);
        if (idx !== -1) {
          p.hand.splice(idx, 1);
          host.sendToGraveyard(state, c, ctx.catalog, ctx.events, false);
        }
      }
      return { paused: false, negated: false };
    }

    case 'MILL': {
      const p = state.players[targetPid(action.player)];
      for (let i = 0; i < action.amount; i += 1) {
        const top = p.deck.shift();
        if (!top) break;
        host.sendToGraveyard(state, top, ctx.catalog, ctx.events, false);
      }
      return { paused: false, negated: false };
    }

    case 'DAMAGE': {
      const mult = action.per
        ? countCards(state, ctx.playerId, action.per, ctx.catalog, ctx.sourceCard.instanceId)
        : 1;
      const amt = action.amount * mult;
      if (amt > 0) {
        const pid = targetPid(action.player);
        state.players[pid].hp -= amt;
        ctx.events.push({ type: 'DAMAGE_DEALT', targetPlayerId: pid, amount: amt, source: 'EFFECT' });
      }
      return { paused: false, negated: false };
    }

    case 'HEAL': {
      const mult = action.per
        ? countCards(state, ctx.playerId, action.per, ctx.catalog, ctx.sourceCard.instanceId)
        : 1;
      const amt = action.amount * mult;
      if (amt > 0) {
        const pid = targetPid(action.player);
        state.players[pid].hp += amt;
        ctx.events.push({ type: 'HEALED', targetPlayerId: pid, amount: amt });
      }
      return { paused: false, negated: false };
    }

    case 'DESTROY': {
      const targets = resolveTargets(state, action.selector, ctx);
      let destroyedCount = 0;
      for (const entry of targets) {
        if (entry.ref) {
          const live = getMonsterAtRef(state, entry.ref);
          if (!live || live.instanceId !== entry.card.instanceId) continue;
          if (!live.isFaceDown && live.keywords?.includes('CANNOT_BE_DESTROYED_EFFECT')) continue;
          host.destroyMonsterAtRef(state, entry.ref, ctx.catalog, ctx.events);
          destroyedCount += 1;
        } else {
          const removed = removeCardFromLocation(state, entry.card.instanceId);
          if (removed) {
            host.sendToGraveyard(state, removed, ctx.catalog, ctx.events, true);
            destroyedCount += 1;
          }
        }
      }
      if (destroyedCount > 0 && action.damagePer) {
        const dmg = destroyedCount * action.damagePer;
        state.players[oppId].hp -= dmg;
        ctx.events.push({
          type: 'DAMAGE_DEALT',
          targetPlayerId: oppId,
          amount: dmg,
          source: 'EFFECT',
        });
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'SEND_TO_GY': {
      for (const entry of resolveTargets(state, action.selector, ctx)) {
        const removed = removeCardFromLocation(state, entry.card.instanceId);
        if (removed) host.sendToGraveyard(state, removed, ctx.catalog, ctx.events, false);
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'BANISH': {
      for (const entry of resolveTargets(state, action.selector, ctx)) {
        const removed = removeCardFromLocation(state, entry.card.instanceId);
        if (!removed) continue;
        resetCardLeavingField(state, host, removed, ctx.catalog, ctx.events);
        removed.zone = 'BANISHED';
        const owner = state.players[removed.ownerId];
        owner.banished ??= [];
        owner.banished.push(removed);
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'BOUNCE_TO_HAND': {
      for (const entry of resolveTargets(state, action.selector, ctx)) {
        const removed = removeCardFromLocation(state, entry.card.instanceId);
        if (!removed) continue;
        resetCardLeavingField(state, host, removed, ctx.catalog, ctx.events);
        const owner = state.players[removed.ownerId];
        const frame = ctx.catalog[removed.definitionId]?.monsterFrame;
        if (frame && EXTRA_FRAMES.has(frame)) {
          removed.zone = 'EXTRA_DECK';
          owner.extraDeck.push(removed);
        } else {
          removed.zone = 'HAND';
          owner.hand.push(removed);
        }
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'SHUFFLE_TO_DECK': {
      const decksToShuffle = new Set<PlayerId>();
      for (const entry of resolveTargets(state, action.selector, ctx)) {
        const removed = removeCardFromLocation(state, entry.card.instanceId);
        if (!removed) continue;
        resetCardLeavingField(state, host, removed, ctx.catalog, ctx.events);
        const owner = state.players[removed.ownerId];
        const frame = ctx.catalog[removed.definitionId]?.monsterFrame;
        if (frame && EXTRA_FRAMES.has(frame)) {
          removed.zone = 'EXTRA_DECK';
          owner.extraDeck.push(removed);
        } else {
          removed.zone = 'DECK';
          owner.deck.push(removed);
          decksToShuffle.add(removed.ownerId);
        }
      }
      for (const pid of decksToShuffle) {
        shuffleInPlace(state, state.players[pid].deck);
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'MOD_STATS': {
      const mult = action.per
        ? countCards(state, ctx.playerId, action.per, ctx.catalog, ctx.sourceCard.instanceId)
        : 1;
      for (const entry of resolveTargets(state, action.selector, ctx)) {
        if (action.duration === 'PERMANENT') {
          entry.card.atkModifier += action.atk * mult;
          entry.card.defModifier += action.def * mult;
        } else {
          entry.card.tempAtkModifier = (entry.card.tempAtkModifier ?? 0) + action.atk * mult;
          entry.card.tempDefModifier = (entry.card.tempDefModifier ?? 0) + action.def * mult;
        }
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'CHANGE_POS': {
      for (const entry of resolveTargets(state, action.selector, ctx)) {
        if (action.position) entry.card.position = action.position;
        if (action.faceDown !== undefined) {
          const wasFaceDown = entry.card.isFaceDown;
          entry.card.isFaceDown = action.faceDown;
          if (wasFaceDown && !action.faceDown) {
            ctx.events.push({
              type: 'MONSTER_FLIPPED',
              playerId: entry.card.controllerId,
              instanceId: entry.card.instanceId,
            });
          }
        }
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'SEARCH_TO_HAND': {
      const entries = collectZoneEntries(state, ctx.playerId, 'SELF', 'DECK').filter((e) =>
        matchesFilter(e.card, ctx.catalog[e.card.definitionId], action.filter, ctx.sourceCard.instanceId)
      );
      if (entries.length === 0) return { paused: false, negated: false };
      if (!preselectedIds && ctx.allowPrompt !== false && entries.length > action.amount) {
        const candidates = buildPromptCandidates(entries, 'DECK', false);
        openPendingPrompt(
          state,
          ctx,
          action,
          remainingActions,
          candidates,
          Math.min(action.amount, candidates.length),
          Math.min(action.amount, candidates.length),
          `Chọn ${action.amount} lá từ bộ bài`
        );
        return { paused: true, negated: false };
      }
      const chosen = preselectedIds
        ? entries.filter((e) => preselectedIds.includes(e.card.instanceId))
        : entries.slice(0, action.amount);
      const player = state.players[ctx.playerId];
      for (const entry of chosen) {
        const removed = removeCardFromLocation(state, entry.card.instanceId);
        if (removed) {
          removed.zone = 'HAND';
          removed.isFaceDown = false;
          player.hand.push(removed);
        }
      }
      if (action.shuffle !== false) shuffleInPlace(state, player.deck);
      return { paused: false, negated: false };
    }

    case 'SPECIAL_SUMMON': {
      const ownerSide = action.owner ?? 'SELF';
      const player = state.players[ctx.playerId];
      let pool: ZoneEntry[] = [];
      if (action.from === 'EXTRA_DECK') {
        pool = player.extraDeck
          .filter((c) => matchesFilter(c, ctx.catalog[c.definitionId], action.filter, ctx.sourceCard.instanceId))
          .map((card) => ({ card, ownerId: card.ownerId, side: 'SELF', zone: 'GRAVEYARD' }));
      } else {
        pool = collectZoneEntries(state, ctx.playerId, ownerSide, action.from).filter((e) =>
          matchesFilter(e.card, ctx.catalog[e.card.definitionId], action.filter, ctx.sourceCard.instanceId)
        );
      }
      if (pool.length === 0) return { paused: false, negated: false };
      const count = action.count ?? 1;
      if (
        !preselectedIds &&
        action.pick === 'CHOSEN' &&
        ctx.allowPrompt !== false &&
        pool.length > count
      ) {
        const z: TargetZone = action.from === 'EXTRA_DECK' ? 'GRAVEYARD' : action.from;
        const candidates = buildPromptCandidates(pool, z, action.from === 'HAND');
        openPendingPrompt(
          state,
          ctx,
          action,
          remainingActions,
          candidates,
          Math.min(count, candidates.length),
          Math.min(count, candidates.length),
          'Chọn quái để Triệu hồi Đặc biệt'
        );
        return { paused: true, negated: false };
      }

      let picked: ZoneEntry[];
      if (preselectedIds) {
        picked = pool.filter((e) => preselectedIds.includes(e.card.instanceId));
      } else if (action.pick === 'STRONGEST') {
        picked = [...pool]
          .sort((a, b) => (ctx.catalog[b.card.definitionId]?.attack ?? 0) - (ctx.catalog[a.card.definitionId]?.attack ?? 0))
          .slice(0, count);
      } else if (action.pick === 'RANDOM') {
        picked = [...pool];
        shuffleInPlace(state, picked);
        picked = picked.slice(0, count);
      } else {
        picked = pool.slice(0, count);
      }

      for (const entry of picked) {
        const isExtra = action.from === 'EXTRA_DECK';
        const slotIdx = isExtra
          ? state.emz.findIndex((s) => s === null)
          : player.board.findIndex((s) => s === null);
        if (slotIdx === -1) break;
        const card = removeCardFromLocation(state, entry.card.instanceId);
        if (!card) continue;
        const def = ctx.catalog[card.definitionId];
        card.controllerId = ctx.playerId;
        card.zone = isExtra ? 'EMZ' : 'BOARD';
        card.slotIndex = slotIdx;
        card.isFaceDown = false;
        card.position = action.position ?? 'ATK';
        card.summonedTurn = state.turnNumber;
        card.hasAttacked = false;
        card.hasChangedPosition = false;
        card.atkModifier = 0;
        card.defModifier = 0;
        delete card.tempAtkModifier;
        delete card.tempDefModifier;
        card.currentAttack = def?.attack ?? 0;
        card.currentDefense = def?.defense ?? 0;
        if (isExtra) {
          state.emz[slotIdx] = card;
        } else {
          player.board[slotIdx] = card;
        }
        ctx.events.push({
          type: 'MONSTER_SUMMONED',
          playerId: ctx.playerId,
          instanceId: card.instanceId,
          slotIndex: slotIdx,
          position: card.position,
          faceDown: false,
          ...(isExtra ? { zone: 'EMZ' as const } : {}),
        });
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'NEGATE_ATTACK':
    case 'NEGATE_AND_DESTROY':
      return { paused: false, negated: true };

    case 'FUSION_SUMMON':
      return { paused: false, negated: false, delegate: 'FUSION_SUMMON' };

    case 'EQUIP_SELF': {
      const target = resolveTargets(state, action.selector, ctx)[0];
      if (target) {
        ctx.sourceCard.equippedToId = target.card.instanceId;
      }
      host.recalculateStats(state, ctx.catalog);
      return { paused: false, negated: false };
    }

    case 'CUSTOM': {
      const fn = CUSTOM_HANDLERS[action.handlerId];
      if (!fn) throw new Error(`Missing custom handler: ${action.handlerId}`);
      fn(state, host, ctx, action.params);
      return { paused: false, negated: false };
    }
  }
}

export function runCardEffect(
  state: GameState,
  host: EffectHost,
  ctx: EffectRunContext
): EffectRunResult {
  const depth = ctx.depth ?? 0;
  if (depth >= MAX_TRIGGER_DEPTH) {
    return { paused: false, negated: false, skipped: true };
  }

  const triggerCard = ctx.triggerCardId
    ? findCardEntryById(state, ctx.triggerCardId)?.card
    : undefined;

  if (!checkOpt(state, ctx.playerId, ctx.sourceCard, ctx.effect)) {
    if (ctx.throwOnFail) throw new Error('Effect already used this turn');
    return { paused: false, negated: false, skipped: true };
  }
  if (
    !checkConditions(
      state,
      ctx.playerId,
      ctx.sourceCard,
      ctx.effect.conditions,
      ctx.catalog,
      triggerCard,
      ctx.isDirectAttack
    )
  ) {
    if (ctx.throwOnFail) throw new Error('Effect condition not met');
    return { paused: false, negated: false, skipped: true };
  }
  if (!canPayCost(state, ctx.playerId, ctx.sourceCard, ctx.effect.cost, ctx.catalog)) {
    if (ctx.throwOnFail) throw new Error('Cannot pay effect cost');
    return { paused: false, negated: false, skipped: true };
  }

  markOpt(state, ctx.playerId, ctx.sourceCard, ctx.effect);
  payCost(state, host, ctx.playerId, ctx.sourceCard, ctx.effect.cost, ctx.catalog, ctx.events);
  ctx.events.push({
    type: 'EFFECT_ACTIVATED',
    playerId: ctx.playerId,
    instanceId: ctx.sourceCard.instanceId,
    definitionId: ctx.sourceCard.definitionId,
  });

  let negated = false;
  for (let i = 0; i < ctx.effect.actions.length; i += 1) {
    const action = ctx.effect.actions[i]!;
    const remaining = ctx.effect.actions.slice(i + 1);
    const res = executeAction(state, host, action, ctx, remaining);
    if (res.negated) negated = true;
    if (res.delegate) return { paused: false, negated, delegate: res.delegate };
    if (res.paused) return { paused: true, negated };
  }

  return { paused: false, negated };
}

export function resumePendingPrompt(
  state: GameState,
  host: EffectHost,
  playerId: PlayerId,
  promptId: string,
  selectedIds: string[],
  catalog: Record<string, CardDefinition>,
  events: GameEvent[]
): EffectRunResult {
  const prompt = state.pendingPrompt;
  if (!prompt) throw new Error('No pending card selection');
  if (prompt.promptId !== promptId) throw new Error('Prompt ID mismatch');
  if (prompt.chooserId !== playerId) throw new Error('Not allowed to answer this prompt');
  if (selectedIds.length < prompt.min || selectedIds.length > prompt.max) {
    throw new Error('Invalid number of selected cards');
  }
  const unique = new Set(selectedIds);
  if (unique.size !== selectedIds.length) throw new Error('Duplicate selected cards');
  const allowed = new Set(prompt.candidates.map((c) => c.id));
  for (const id of selectedIds) {
    if (!allowed.has(id)) throw new Error('Selected card is not a valid candidate');
  }

  const sourceCard = findCardEntryById(state, prompt.sourceInstanceId)?.card;
  const sourceDef = sourceCard ? catalog[sourceCard.definitionId] : undefined;
  const effect: CardEffectDef = sourceDef?.effects?.find((e) => e.id === prompt.effectId) ?? {
    id: prompt.effectId,
    trigger: 'IGNITION',
    actions: [],
  };
  const fallbackSource: CardInstance = sourceCard ?? {
    instanceId: prompt.sourceInstanceId,
    definitionId: '',
    ownerId: playerId,
    controllerId: playerId,
    zone: 'GRAVEYARD',
    isFaceDown: false,
    hasAttacked: false,
    hasChangedPosition: false,
    atkModifier: 0,
    defModifier: 0,
    currentAttack: 0,
    currentDefense: 0,
    overlays: [],
  };

  state.pendingPrompt = null;

  const ctx: EffectRunContext = {
    playerId,
    sourceCard: fallbackSource,
    effect,
    catalog,
    events,
    chosenIds: prompt.chosenIds,
    triggerCardId: prompt.triggerCardId,
    attackingIds: prompt.attackingIds,
    depth: prompt.depth,
    allowPrompt: true,
  };

  let negated = false;
  const firstRes = executeAction(state, host, prompt.resumeAction, ctx, prompt.remainingActions, selectedIds);
  if (firstRes.negated) negated = true;
  if (firstRes.paused) return { paused: true, negated };

  for (let i = 0; i < prompt.remainingActions.length; i += 1) {
    const action = prompt.remainingActions[i]!;
    const rest = prompt.remainingActions.slice(i + 1);
    const res = executeAction(state, host, action, ctx, rest);
    if (res.negated) negated = true;
    if (res.delegate) return { paused: false, negated, delegate: res.delegate };
    if (res.paused) return { paused: true, negated };
  }

  return { paused: false, negated };
}