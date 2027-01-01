import type { GameCommand, GameEvent, PlayerSnapshot } from '@card-game/game-core';
import { z } from 'zod';

const MAX_BOARD_SLOT = 4;
const MAX_ST_SLOT = 4;

export const MonsterPositionSchema = z.enum(['ATK', 'DEF']);
export const DeckPresetSchema = z.enum(['DEFAULT', 'AGGRO', 'CONTROL']);
export type DeckPreset = z.infer<typeof DeckPresetSchema>;

export const BotDeckChoiceSchema = z.enum(['RANDOM', 'DEFAULT', 'AGGRO', 'CONTROL']);
export type BotDeckChoice = z.infer<typeof BotDeckChoiceSchema>;

export const CustomDeckPayloadSchema = z.object({
  name: z.string().trim().min(1).max(32),
  mainIds: z.array(z.string().min(1).max(64)).min(1).max(60),
  extraIds: z.array(z.string().min(1).max(64)).max(15),
});
export type CustomDeckPayload = z.infer<typeof CustomDeckPayloadSchema>;

export const ClientCommandSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('NORMAL_SUMMON'),
    instanceId: z.string().min(1).max(64),
    slotIndex: z.number().int().min(0).max(MAX_BOARD_SLOT),
    position: MonsterPositionSchema,
    faceDown: z.literal(false).optional(),
    tributeIds: z.array(z.string().min(1).max(64)).max(2).optional(),
    targetId: z.string().min(1).max(64).optional(),
    targetSlot: z.number().int().min(0).max(MAX_BOARD_SLOT).optional(),
  }),
  z.object({
    type: z.literal('FUSION_SUMMON'),
    instanceId: z.string().min(1).max(64),
    fusionId: z.string().min(1).max(64),
    materialIds: z.array(z.string().min(1).max(64)).min(2).max(3),
    emzIndex: z.number().int().min(0).max(1),
    position: MonsterPositionSchema,
  }),
  z.object({
    type: z.literal('XYZ_SUMMON'),
    instanceId: z.string().min(1).max(64),
    materialIds: z.array(z.string().min(1).max(64)).min(1).max(2),
    emzIndex: z.number().int().min(0).max(1),
    position: MonsterPositionSchema,
  }),
  z.object({
    type: z.literal('SYNCHRO_SUMMON'),
    instanceId: z.string().min(1).max(64),
    materialIds: z.array(z.string().min(1).max(64)).min(2).max(5),
    emzIndex: z.number().int().min(0).max(1),
    position: MonsterPositionSchema,
  }),
  z.object({
    type: z.literal('ACTIVATE_EFFECT'),
    instanceId: z.string().min(1).max(64),
    effectId: z.string().min(1).max(64).optional(),
    targetId: z.string().min(1).max(64).optional(),
    targetZone: z.enum(['BOARD', 'EMZ', 'SPELL_TRAP', 'GRAVEYARD']).optional(),
    targetSlot: z.number().int().min(0).max(MAX_ST_SLOT).optional(),
  }),
  z.object({
    type: z.literal('SELECT_CARDS'),
    promptId: z.string().min(1).max(64),
    selectedIds: z.array(z.string().min(1).max(64)).max(5),
  }),
  z.object({
    type: z.literal('CHANGE_POSITION'),
    instanceId: z.string().min(1).max(64),
  }),
  z.object({
    type: z.literal('SET_SPELL_TRAP'),
    instanceId: z.string().min(1).max(64),
    slotIndex: z.number().int().min(0).max(MAX_ST_SLOT).optional(),
  }),
  z.object({
    type: z.literal('PLAY_SPELL'),
    instanceId: z.string().min(1).max(64),
    slotIndex: z.number().int().min(0).max(MAX_ST_SLOT).optional(),
    targetId: z.string().min(1).max(64).optional(),
    targetSlot: z.number().int().min(0).max(MAX_BOARD_SLOT).optional(),
  }),
  z.object({
    type: z.literal('ATTACK'),
    attackerId: z.string().min(1).max(64),
    targetId: z.string().min(1).max(64).optional(),
    targetSlot: z.number().int().min(0).max(MAX_BOARD_SLOT).optional(),
  }),
  z.object({
    type: z.literal('NEXT_PHASE'),
  }),
  z.object({
    type: z.literal('END_TURN'),
  }),
]);

export const ClientMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('JOIN_QUEUE'),
    playerName: z.string().trim().min(1).max(24).optional(),
    deckId: DeckPresetSchema.optional(),
    customDeck: CustomDeckPayloadSchema.optional(),
  }),
  z.object({
    type: z.literal('LEAVE_QUEUE'),
  }),
  z.object({
    type: z.literal('START_BOT'),
    playerName: z.string().trim().min(1).max(24).optional(),
    deckId: DeckPresetSchema.optional(),
    customDeck: CustomDeckPayloadSchema.optional(),
    botDeckId: BotDeckChoiceSchema.optional(),
  }),
  z.object({
    type: z.literal('CREATE_ROOM'),
    playerName: z.string().trim().min(1).max(24).optional(),
    deckId: DeckPresetSchema.optional(),
    customDeck: CustomDeckPayloadSchema.optional(),
  }),
  z.object({
    type: z.literal('JOIN_ROOM'),
    roomCode: z.string().trim().min(4).max(12),
    playerName: z.string().trim().min(1).max(24).optional(),
    deckId: DeckPresetSchema.optional(),
    customDeck: CustomDeckPayloadSchema.optional(),
  }),
  z.object({
    type: z.literal('RECONNECT'),
    roomCode: z.string().trim().min(4).max(12),
    playerId: z.string().min(1).max(64),
    reconnectToken: z.string().min(16).max(128),
  }),
  z.object({
    type: z.literal('COMMAND'),
    command: ClientCommandSchema,
  }),
  z.object({
    type: z.literal('PING'),
  }),
]);

export type ClientCommand = z.infer<typeof ClientCommandSchema>;
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

export function toGameCommand(playerId: string, command: ClientCommand): GameCommand {
  switch (command.type) {
    case 'NORMAL_SUMMON':
      return {
        type: 'NORMAL_SUMMON',
        playerId,
        instanceId: command.instanceId,
        slotIndex: command.slotIndex,
        position: command.position,
        faceDown: command.faceDown,
        tributeIds: command.tributeIds,
        targetId: command.targetId,
        targetSlot: command.targetSlot,
      };
    case 'FUSION_SUMMON':
      return {
        type: 'FUSION_SUMMON',
        playerId,
        instanceId: command.instanceId,
        fusionId: command.fusionId,
        materialIds: command.materialIds,
        emzIndex: command.emzIndex,
        position: command.position,
      };
    case 'XYZ_SUMMON':
      return {
        type: 'XYZ_SUMMON',
        playerId,
        instanceId: command.instanceId,
        materialIds: command.materialIds,
        emzIndex: command.emzIndex,
        position: command.position,
      };
    case 'SYNCHRO_SUMMON':
      return {
        type: 'SYNCHRO_SUMMON',
        playerId,
        instanceId: command.instanceId,
        materialIds: command.materialIds,
        emzIndex: command.emzIndex,
        position: command.position,
      };
    case 'ACTIVATE_EFFECT':
      return {
        type: 'ACTIVATE_EFFECT',
        playerId,
        instanceId: command.instanceId,
        targetSlot: command.targetSlot, effectId: command.effectId, targetId: command.targetId, targetZone: command.targetZone,
      };
    case 'CHANGE_POSITION':
      return {
        type: 'CHANGE_POSITION',
        playerId,
        instanceId: command.instanceId,
      };
    case 'SET_SPELL_TRAP':
      return {
        type: 'SET_SPELL_TRAP',
        playerId,
        instanceId: command.instanceId,
        slotIndex: command.slotIndex,
      };
    case 'PLAY_SPELL':
      return {
        type: 'PLAY_SPELL',
        playerId,
        instanceId: command.instanceId,
        slotIndex: command.slotIndex,
        targetId: command.targetId,
        targetSlot: command.targetSlot,
      };
    case 'ATTACK':
      return {
        type: 'ATTACK',
        playerId,
        attackerId: command.attackerId,
        targetId: command.targetId,
        targetSlot: command.targetSlot,
      };
    case 'NEXT_PHASE':
      return {
        type: 'NEXT_PHASE',
        playerId,
      };
    case 'END_TURN':
      return {
        type: 'END_TURN',
        playerId,
      };
    case 'SELECT_CARDS':
      return { type: 'SELECT_CARDS', playerId: playerId, promptId: command.promptId, selectedIds: command.selectedIds };
  }
}

export function parseClientMessage(raw: unknown): ClientMessage | null {
  const result = ClientMessageSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export type ServerMessage =
  | { type: 'QUEUED' }
  | { type: 'QUEUE_LEFT' }
  | { type: 'ROOM_CREATED'; roomCode: string; playerId: string; reconnectToken: string }
  | {
      type: 'MATCH_STARTED';
      roomCode: string;
      playerId: string;
      reconnectToken: string;
      opponentName: string;
      turnDeadline: number;
      snapshot: PlayerSnapshot;
      events: GameEvent[];
    }
  | {
      type: 'STATE_UPDATE';
      turnDeadline: number | null;
      snapshot: PlayerSnapshot;
      events: GameEvent[];
    }
  | {
      type: 'RECONNECTED';
      roomCode: string;
      playerId: string;
      opponentName: string;
      turnDeadline: number | null;
      snapshot: PlayerSnapshot;
    }
  | { type: 'OPPONENT_CONNECTION'; connected: boolean; graceMs?: number }
  | { type: 'ERROR'; code: string; message: string }
  | { type: 'PONG'; serverTime: number };
