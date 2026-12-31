import type { CardDefinition } from '../types';

export const PACK_07_MACHINE_FIRE: Record<string, CardDefinition> = {
  // ===== A. CYBER DRAGON & LIGHT MACHINES (10) =====
  cyber_dragon: {
    id: 'cyber_dragon',
    name: 'Cyber Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 5,
    attack: 2100,
    defense: 1600,
    limit: 'SEMI',
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['cyber_dragon'] },
        keyword: 'PIERCING',
      },
    ],
    effects: [
      {
        id: 'cyber_dragon_atk_boost',
        trigger: 'ON_SPECIAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 400, def: 0, duration: 'END_OF_TURN' },
        ],
      },
    ],
  },
  cyber_dragon_core: {
    id: 'cyber_dragon_core',
    name: 'Cyber Dragon Core',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 2,
    attack: 400,
    defense: 1500,
    effects: [
      {
        id: 'cyber_dragon_core_search',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'SPELL', archetypesAny: ['Cyber Dragon'] },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  cyber_dragon_herz: {
    id: 'cyber_dragon_herz',
    name: 'Cyber Dragon Herz',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 1,
    attack: 100,
    defense: 100,
    effects: [
      {
        id: 'cyber_dragon_herz_search',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Cyber Dragon' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  cyber_dragon_nachster: {
    id: 'cyber_dragon_nachster',
    name: 'Cyber Dragon Nachster',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 1,
    attack: 200,
    defense: 200,
    effects: [
      {
        id: 'cyber_dragon_nachster_revive',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', atkMax: 2100 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  cyber_dragon_drei: {
    id: 'cyber_dragon_drei',
    name: 'Cyber Dragon Drei',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 4,
    attack: 1800,
    defense: 800,
    effects: [
      {
        id: 'cyber_dragon_drei_boost',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'ALL',
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', archetypesAny: ['Cyber Dragon'] },
            },
            atk: 300,
            def: 300,
            duration: 'END_OF_TURN',
          },
        ],
      },
    ],
  },
  cyber_dragon_vier: {
    id: 'cyber_dragon_vier',
    name: 'Cyber Dragon Vier',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 4,
    attack: 1100,
    defense: 1600,
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', archetypesAny: ['Cyber Dragon'] },
        atk: 500,
        def: 500,
      },
    ],
  },
  cyber_dragon_zwei: {
    id: 'cyber_dragon_zwei',
    name: 'Cyber Dragon Zwei',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 4,
    attack: 1500,
    defense: 1000,
    effects: [
      {
        id: 'cyber_dragon_zwei_boost',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'SPELL' } },
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 600, def: 0, duration: 'END_OF_TURN' },
        ],
      },
    ],
  },
  cyber_eltanin: {
    id: 'cyber_eltanin',
    name: 'Cyber Eltanin',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 10,
    attack: 0,
    defense: 0,
    continuousMods: [
      {
        kind: 'STAT_PER_CARD',
        side: 'SELF',
        targetFilter: { definitionIds: ['cyber_eltanin'] },
        count: {
          side: 'SELF',
          zone: 'GRAVEYARD',
          filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
          cap: 6,
        },
        atkPer: 500,
        defPer: 500,
      },
    ],
    effects: [
      {
        id: 'cyber_eltanin_wipe',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'ALL',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { face: 'FACE_UP' },
            },
          },
        ],
      },
    ],
  },
  proto_cyber_dragon: {
    id: 'proto_cyber_dragon',
    name: 'Proto-Cyber Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Cyber Dragon'],
    level: 3,
    attack: 1100,
    defense: 600,
    effects: [
      {
        id: 'proto_cyber_dragon_float',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', archetypesAny: ['Cyber Dragon'], levelMax: 5 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  cyber_phoenix: {
    id: 'cyber_phoenix',
    name: 'Cyber Phoenix',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'MACHINE',
    level: 4,
    attack: 1200,
    defense: 1600,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
        keyword: 'CANNOT_BE_TARGETED',
      },
    ],
    effects: [
      {
        id: 'cyber_phoenix_draw',
        trigger: 'ON_DESTROYED',
        actions: [{ op: 'DRAW', player: 'SELF', amount: 1 }],
      },
    ],
  },

  // ===== B. ANCIENT GEAR, GADGET & MACHINA (10) =====
  ancient_gear_golem: {
    id: 'ancient_gear_golem',
    name: 'Ancient Gear Golem',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Ancient Gear'],
    level: 8,
    attack: 3000,
    defense: 3000,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['ancient_gear_golem'] },
        keyword: 'PIERCING',
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['ancient_gear_golem'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
  },
  ancient_gear_reactor_dragon: {
    id: 'ancient_gear_reactor_dragon',
    name: 'Ancient Gear Reactor Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Ancient Gear'],
    level: 9,
    attack: 3000,
    defense: 3000,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['ancient_gear_reactor_dragon'] },
        keyword: 'PIERCING',
      },
    ],
    effects: [
      {
        id: 'ag_reactor_dragon_pop_st',
        trigger: 'ON_BATTLE_DESTROY',
        oncePerTurn: 'SOFT',
        actions: [
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  ancient_gear_wyvern: {
    id: 'ancient_gear_wyvern',
    name: 'Ancient Gear Wyvern',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Ancient Gear'],
    level: 4,
    attack: 1700,
    defense: 1200,
    effects: [
      {
        id: 'ag_wyvern_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { archetypesAny: ['Ancient Gear'] },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  ancient_gear_knight: {
    id: 'ancient_gear_knight',
    name: 'Ancient Gear Knight',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Ancient Gear'],
    level: 4,
    attack: 1800,
    defense: 500,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['ancient_gear_knight'] },
        keyword: 'PIERCING',
      },
    ],
  },
  green_gadget: {
    id: 'green_gadget',
    name: 'Green Gadget',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Gadget'],
    level: 4,
    attack: 1400,
    defense: 600,
    effects: [
      {
        id: 'green_gadget_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Red Gadget' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  red_gadget: {
    id: 'red_gadget',
    name: 'Red Gadget',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Gadget'],
    level: 4,
    attack: 1300,
    defense: 1500,
    effects: [
      {
        id: 'red_gadget_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Yellow Gadget' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  yellow_gadget: {
    id: 'yellow_gadget',
    name: 'Yellow Gadget',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Gadget'],
    level: 4,
    attack: 1200,
    defense: 1200,
    effects: [
      {
        id: 'yellow_gadget_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Green Gadget' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  gold_gadget: {
    id: 'gold_gadget',
    name: 'Gold Gadget',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'MACHINE',
    archetypes: ['Gadget'],
    level: 4,
    attack: 1700,
    defense: 800,
    effects: [
      {
        id: 'gold_gadget_ss',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  machina_fortress: {
    id: 'machina_fortress',
    name: 'Machina Fortress',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Machina'],
    level: 7,
    attack: 2500,
    defense: 1600,
    effects: [
      {
        id: 'machina_fortress_pop',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              pick: 'HIGHEST_ATK',
              count: 1,
            },
          },
        ],
      },
      {
        id: 'machina_fortress_rip',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
        },
        actions: [{ op: 'DISCARD', player: 'OPP', amount: 1, random: true }],
      },
    ],
  },
  machina_gearframe: {
    id: 'machina_gearframe',
    name: 'Machina Gearframe',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    archetypes: ['Machina'],
    level: 4,
    attack: 1800,
    defense: 0,
    effects: [
      {
        id: 'machina_gearframe_search',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', archetypesAny: ['Machina'] },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },

  // ===== C. CLASSIC MACHINES, TUNERS & FIRE/PYRO ENGINE (12) =====
  jinzo: {
    id: 'jinzo',
    name: 'Jinzo',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'MACHINE',
    level: 6,
    attack: 2400,
    defense: 1500,
    limit: 'LIMITED',
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['jinzo'] },
        keyword: 'CANNOT_BE_TARGETED',
      },
    ],
    effects: [
      {
        id: 'jinzo_pop_st',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'PAY_LP', amount: 500 },
        actions: [
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  mechanicalchaser: {
    id: 'mechanicalchaser',
    name: 'Mechanicalchaser',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'DARK',
    monsterType: 'MACHINE',
    level: 4,
    attack: 1850,
    defense: 800,
    desc: 'Cỗ máy săn đuổi không biết mệt mỏi, bám sát mục tiêu cho đến khi hoàn thành nhiệm vụ.',
  },
  barrel_dragon: {
    id: 'barrel_dragon',
    name: 'Barrel Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'MACHINE',
    level: 7,
    attack: 2600,
    defense: 2200,
    effects: [
      {
        id: 'barrel_dragon_pop',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        actions: [
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'MONSTERS', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  blowback_dragon: {
    id: 'blowback_dragon',
    name: 'Blowback Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'MACHINE',
    level: 6,
    attack: 2300,
    defense: 1200,
    effects: [
      {
        id: 'blowback_dragon_pop_st',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        actions: [
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  jet_synchron: {
    id: 'jet_synchron',
    name: 'Jet Synchron',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'MACHINE',
    level: 1,
    isTuner: true,
    attack: 500,
    defense: 0,
    limit: 'SEMI',
    effects: [
      {
        id: 'jet_synchron_search',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', isTuner: true, levelMax: 3 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  genex_controller: {
    id: 'genex_controller',
    name: 'Genex Controller',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'DARK',
    monsterType: 'MACHINE',
    level: 3,
    isTuner: true,
    attack: 1400,
    defense: 1200,
    desc: 'Bộ điều khiển trung tâm của hệ thống Genex, liên kết nguồn năng lượng từ nhiều cỗ máy khác nhau.',
  },
  volcanic_rocket: {
    id: 'volcanic_rocket',
    name: 'Volcanic Rocket',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'PYRO',
    archetypes: ['Volcanic'],
    level: 4,
    attack: 1900,
    defense: 1400,
    effects: [
      {
        id: 'volcanic_rocket_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'SPELL', nameIncludes: 'Blaze Accelerator' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  volcanic_shell: {
    id: 'volcanic_shell',
    name: 'Volcanic Shell',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'PYRO',
    archetypes: ['Volcanic'],
    level: 1,
    attack: 100,
    defense: 0,
    effects: [
      {
        id: 'volcanic_shell_search',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Volcanic Shell' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  volcanic_scattershot: {
    id: 'volcanic_scattershot',
    name: 'Volcanic Scattershot',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'PYRO',
    archetypes: ['Volcanic'],
    level: 2,
    attack: 500,
    defense: 0,
    effects: [
      {
        id: 'volcanic_scattershot_burn',
        trigger: 'ON_TO_GRAVEYARD',
        actions: [
          { op: 'DAMAGE', player: 'OPP', amount: 500 },
          { op: 'MILL', player: 'SELF', amount: 1 },
        ],
      },
    ],
  },
  fire_king_high_avatar_garunix: {
    id: 'fire_king_high_avatar_garunix',
    name: 'Fire King High Avatar Garunix',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Fire King'],
    level: 8,
    attack: 2700,
    defense: 1700,
    limit: 'SEMI',
    effects: [
      {
        id: 'fire_king_garunix_wipe',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          { op: 'DESTROY', selector: { ref: 'ALL', side: 'OPP', zone: 'MONSTERS' } },
          { op: 'DAMAGE', player: 'OPP', amount: 400 },
        ],
      },
    ],
  },
  ufo_turtle: {
    id: 'ufo_turtle',
    name: 'UFO Turtle',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'PYRO',
    level: 4,
    attack: 1400,
    defense: 1200,
    effects: [
      {
        id: 'ufo_turtle_ss',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', attribute: 'FIRE', atkMax: 1500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  raging_flame_sprite: {
    id: 'raging_flame_sprite',
    name: 'Raging Flame Sprite',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'PYRO',
    level: 3,
    attack: 100,
    defense: 200,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['raging_flame_sprite'] },
        keyword: 'PIERCING',
      },
    ],
    effects: [
      {
        id: 'raging_flame_sprite_grow',
        trigger: 'ON_BATTLE_DESTROY',
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 1000, def: 0, duration: 'PERMANENT' },
        ],
      },
    ],
  },

  // ===== D. MACHINE, CYBER & FIRE SPELLS (10) =====
  limiter_removal: {
    id: 'limiter_removal',
    name: 'Limiter Removal',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'LIMITED',
    effects: [
      {
        id: 'limiter_removal_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'ALL',
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
            },
            atk: 1000,
            def: 0,
            duration: 'END_OF_TURN',
          },
        ],
      },
    ],
  },
  machine_duplication: {
    id: 'machine_duplication',
    name: 'Machine Duplication',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'machine_duplication_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', atkMax: 500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', atkMax: 500 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  cyber_emergency: {
    id: 'cyber_emergency',
    name: 'Cyber Emergency',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Cyber Dragon'],
    effects: [
      {
        id: 'cyber_emergency_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', archetypesAny: ['Cyber Dragon'] },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  cyber_repair_plant: {
    id: 'cyber_repair_plant',
    name: 'Cyber Repair Plant',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Cyber Dragon'],
    effects: [
      {
        id: 'cyber_repair_plant_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        conditions: [
          {
            type: 'GY_COUNT_GTE',
            side: 'SELF',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', attribute: 'LIGHT' },
          },
        ],
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', attribute: 'LIGHT' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  geartown: {
    id: 'geartown',
    name: 'Geartown',
    kind: 'SPELL',
    spellKind: 'FIELD',
    archetypes: ['Ancient Gear'],
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', archetypesAny: ['Ancient Gear'] },
        atk: 300,
        def: 300,
      },
    ],
    effects: [
      {
        id: 'geartown_float',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', archetypesAny: ['Ancient Gear'] },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  blaze_accelerator: {
    id: 'blaze_accelerator',
    name: 'Blaze Accelerator',
    kind: 'SPELL',
    spellKind: 'CONTINUOUS',
    archetypes: ['Volcanic'],
    effects: [
      {
        id: 'blaze_accelerator_pop',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'PYRO' },
        },
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              pick: 'HIGHEST_ATK',
              count: 1,
            },
          },
          { op: 'DAMAGE', player: 'OPP', amount: 500 },
        ],
      },
    ],
  },
  onslaught_of_the_fire_kings: {
    id: 'onslaught_of_the_fire_kings',
    name: 'Onslaught of the Fire Kings',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Fire King'],
    effects: [
      {
        id: 'onslaught_fire_kings_ss',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        conditions: [{ type: 'MIN_OPP_MONSTERS', count: 1 }],
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', attribute: 'FIRE' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  rekindling: {
    id: 'rekindling',
    name: 'Rekindling',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'LIMITED',
    effects: [
      {
        id: 'rekindling_revive',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', attribute: 'FIRE', defMax: 200 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', attribute: 'FIRE', defMax: 200 },
            pick: 'RANDOM',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  iron_call: {
    id: 'iron_call',
    name: 'Iron Call',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'iron_call_revive',
        trigger: 'ON_ACTIVATE',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
          },
        ],
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  ancient_gear_fortress: {
    id: 'ancient_gear_fortress',
    name: 'Ancient Gear Fortress',
    kind: 'SPELL',
    spellKind: 'CONTINUOUS',
    archetypes: ['Ancient Gear'],
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', archetypesAny: ['Ancient Gear'] },
        keyword: 'CANNOT_BE_TARGETED',
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', archetypesAny: ['Ancient Gear'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
  },

  // ===== E. MACHINE, CYBER & FIRE TRAPS (8) =====
  cyber_network: {
    id: 'cyber_network',
    name: 'Cyber Network',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    archetypes: ['Cyber Dragon'],
    effects: [
      {
        id: 'cyber_network_ss',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'BANISHED',
            filter: { kind: 'MONSTER', monsterType: 'MACHINE', attribute: 'LIGHT' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  cybernetic_overflow: {
    id: 'cybernetic_overflow',
    name: 'Cybernetic Overflow',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    archetypes: ['Cyber Dragon'],
    effects: [
      {
        id: 'cybernetic_overflow_pop',
        trigger: 'ON_OPP_SUMMON',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'MACHINE', attribute: 'LIGHT' },
        },
        actions: [
          { op: 'DESTROY', selector: { ref: 'TRIGGER_CARD' } },
          { op: 'DAMAGE', player: 'OPP', amount: 500 },
        ],
      },
    ],
  },
  machina_overdrive: {
    id: 'machina_overdrive',
    name: 'Machina Overdrive',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    archetypes: ['Machina'],
    effects: [
      {
        id: 'machina_overdrive_ss',
        trigger: 'ON_ATTACK_DECLARED',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', archetypesAny: ['Machina'] },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  stronghold_the_moving_fortress: {
    id: 'stronghold_the_moving_fortress',
    name: 'Stronghold the Moving Fortress',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    archetypes: ['Gadget'],
    effects: [
      {
        id: 'stronghold_fortress_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'ALL',
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
            },
            atk: 500,
            def: 500,
            duration: 'END_OF_TURN',
          },
          { op: 'NEGATE_ATTACK' },
        ],
      },
    ],
  },
  blaze_accelerator_reload: {
    id: 'blaze_accelerator_reload',
    name: 'Blaze Accelerator Reload',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    archetypes: ['Volcanic'],
    effects: [
      {
        id: 'blaze_reload_pop',
        trigger: 'ON_ATTACK_DECLARED',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'PYRO' },
        },
        actions: [
          { op: 'DRAW', player: 'SELF', amount: 1 },
          { op: 'DESTROY', selector: { ref: 'TRIGGER_CARD' } },
        ],
      },
    ],
  },
  backfire: {
    id: 'backfire',
    name: 'Backfire',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'backfire_burn',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [{ op: 'DAMAGE', player: 'OPP', amount: 1000 }],
      },
    ],
  },
  spiritual_fire_art_kurenai: {
    id: 'spiritual_fire_art_kurenai',
    name: 'Spiritual Fire Art - Kurenai',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'spiritual_fire_art_kurenai_burn',
        trigger: 'ON_ATTACK_DECLARED',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'FIRE' },
        },
        actions: [{ op: 'DAMAGE', player: 'OPP', amount: 1500 }],
      },
    ],
  },
  rare_metal_morph: {
    id: 'rare_metal_morph',
    name: 'Rare Metalmorph',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'rare_metal_morph_eff',
        trigger: 'ON_ATTACK_DECLARED',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
          },
        ],
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'ALL',
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'MACHINE' },
            },
            atk: 500,
            def: 500,
            duration: 'PERMANENT',
          },
          { op: 'NEGATE_ATTACK' },
        ],
      },
    ],
  },
};