import type { CardDefinition } from '../types';

export const PACK_06_FIEND_DARK: Record<string, CardDefinition> = {
  // ===== A. ARCHFIENDS & CLASSIC FIENDS (10) =====
  archfiend_emperor: {
    id: 'archfiend_emperor',
    name: 'Archfiend Emperor, the First Lord of Horror',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Archfiend'],
    level: 8,
    attack: 3000,
    defense: 2000,
    limit: 'SEMI',
    effects: [
      {
        id: 'archfiend_emperor_pop',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', archetypesAny: ['Archfiend'] },
        },
        target: {
          id: 'tgt',
          side: 'OPP',
          zone: 'MONSTERS',
          min: 1,
          max: 1,
          prompt: 'Chọn 1 quái đối thủ để phá hủy',
        },
        actions: [{ op: 'DESTROY', selector: { ref: 'CHOSEN', targetKey: 'tgt' } }],
      },
    ],
  },
  archfiend_heiress: {
    id: 'archfiend_heiress',
    name: 'Archfiend Heiress',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Archfiend'],
    level: 3,
    attack: 1000,
    defense: 0,
    effects: [
      {
        id: 'archfiend_heiress_search',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { archetypesAny: ['Archfiend'] },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  archfiend_cavalry: {
    id: 'archfiend_cavalry',
    name: 'Archfiend Cavalry',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Archfiend'],
    level: 4,
    attack: 1900,
    defense: 0,
    effects: [
      {
        id: 'archfiend_cavalry_revive',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', archetypesAny: ['Archfiend'] },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  archfiend_commander: {
    id: 'archfiend_commander',
    name: 'Archfiend Commander',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Archfiend'],
    level: 6,
    attack: 2500,
    defense: 1200,
    effects: [
      {
        id: 'archfiend_commander_revive',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', archetypesAny: ['Archfiend'], levelMin: 6 },
            pick: 'CHOSEN',
            position: 'DEF',
          },
        ],
      },
    ],
  },
  terrorking_archfiend: {
    id: 'terrorking_archfiend',
    name: 'Terrorking Archfiend',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Archfiend'],
    level: 4,
    attack: 2000,
    defense: 1500,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['terrorking_archfiend'] },
        keyword: 'CANNOT_BE_TARGETED',
      },
    ],
  },
  skull_archfiend_of_lightning: {
    id: 'skull_archfiend_of_lightning',
    name: 'Skull Archfiend of Lightning',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Archfiend'],
    level: 6,
    attack: 2500,
    defense: 1200,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['skull_archfiend_of_lightning'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
    effects: [
      {
        id: 'skull_archfiend_zap',
        trigger: 'ON_NORMAL_SUMMON',
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { face: 'FACE_UP' },
              pick: 'LOWEST_DEF',
              count: 1,
            },
          },
        ],
      },
    ],
  },
  dark_ruler_ha_des: {
    id: 'dark_ruler_ha_des',
    name: 'Dark Ruler Ha Des',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    level: 6,
    attack: 2450,
    defense: 1600,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'FIEND' },
        keyword: 'PIERCING',
      },
    ],
    effects: [
      {
        id: 'dark_ruler_ha_des_banish',
        trigger: 'ON_BATTLE_DESTROY',
        actions: [
          {
            op: 'BANISH',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'GRAVEYARD', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  dark_necrofear: {
    id: 'dark_necrofear',
    name: 'Dark Necrofear',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    level: 8,
    attack: 2200,
    defense: 2800,
    effects: [
      {
        id: 'dark_necrofear_revive',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        conditions: [
          {
            type: 'GY_COUNT_GTE',
            side: 'SELF',
            count: 3,
            filter: { kind: 'MONSTER', monsterType: 'FIEND' },
          },
        ],
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { face: 'FACE_UP' },
              pick: 'HIGHEST_ATK',
              count: 1,
            },
            damagePer: 500,
          },
        ],
      },
    ],
  },
  trance_archfiend: {
    id: 'trance_archfiend',
    name: 'Trance Archfiend',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Archfiend'],
    level: 4,
    attack: 1500,
    defense: 500,
    effects: [
      {
        id: 'trance_archfiend_boost',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'FIEND' },
        },
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 500, def: 0, duration: 'END_OF_TURN' },
        ],
      },
    ],
  },
  la_jinn_the_mystical_genie: {
    id: 'la_jinn_the_mystical_genie',
    name: 'La Jinn the Mystical Genie of the Lamp',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'DARK',
    monsterType: 'FIEND',
    level: 4,
    attack: 1800,
    defense: 1000,
    desc: 'Vị thần đèn trung thành và đầy uy lực, luôn tuân theo mọi mệnh lệnh của chủ nhân.',
  },

  // ===== B. KURIBOH, RESONATORS & DARK WORLD (10) =====
  kuriboh: {
    id: 'kuriboh',
    name: 'Kuriboh',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Kuriboh'],
    level: 1,
    attack: 300,
    defense: 200,
    effects: [
      {
        id: 'kuriboh_gy_heal',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [{ op: 'HEAL', player: 'SELF', amount: 500 }],
      },
    ],
  },
  winged_kuriboh: {
    id: 'winged_kuriboh',
    name: 'Winged Kuriboh',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'FAIRY',
    archetypes: ['Kuriboh'],
    level: 1,
    attack: 300,
    defense: 200,
    effects: [
      {
        id: 'winged_kuriboh_heal',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [{ op: 'HEAL', player: 'SELF', amount: 1000 }],
      },
    ],
  },
  kuribohrn: {
    id: 'kuribohrn',
    name: 'Kuribohrn',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Kuriboh'],
    level: 1,
    attack: 300,
    defense: 200,
    effects: [
      {
        id: 'kuribohrn_revive',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', archetypesAny: ['Kuriboh'] },
            pick: 'CHOSEN',
            position: 'DEF',
          },
        ],
      },
    ],
  },
  sphere_kuriboh: {
    id: 'sphere_kuriboh',
    name: 'Sphere Kuriboh',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Kuriboh'],
    level: 1,
    attack: 300,
    defense: 200,
    effects: [
      {
        id: 'sphere_kuriboh_def',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'CHANGE_POS',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { face: 'FACE_UP' },
              pick: 'HIGHEST_ATK',
              count: 1,
            },
            position: 'DEF',
          },
        ],
      },
    ],
  },
  dark_resonator: {
    id: 'dark_resonator',
    name: 'Dark Resonator',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Resonator'],
    level: 3,
    isTuner: true,
    attack: 1300,
    defense: 300,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['dark_resonator'] },
        keyword: 'CANNOT_BE_DESTROYED_BATTLE',
      },
    ],
  },
  red_resonator: {
    id: 'red_resonator',
    name: 'Red Resonator',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'FIEND',
    archetypes: ['Resonator'],
    level: 2,
    isTuner: true,
    attack: 600,
    defense: 200,
    effects: [
      {
        id: 'red_resonator_ss',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: { kind: 'MONSTER', levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  crimson_resonator: {
    id: 'crimson_resonator',
    name: 'Crimson Resonator',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Resonator'],
    level: 2,
    isTuner: true,
    attack: 800,
    defense: 300,
    effects: [
      {
        id: 'crimson_resonator_ss',
        trigger: 'ON_SPECIAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', archetypesAny: ['Resonator'], levelMax: 3 },
            pick: 'CHOSEN',
            position: 'DEF',
          },
        ],
      },
    ],
  },
  grapha_dragon_lord: {
    id: 'grapha_dragon_lord',
    name: 'Grapha, Dragon Lord of Dark World',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Dark World'],
    level: 8,
    attack: 2700,
    defense: 1800,
    limit: 'SEMI',
    effects: [
      {
        id: 'grapha_pop',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'FIEND' },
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
        ],
      },
    ],
  },
  snoww_unlight_of_dark_world: {
    id: 'snoww_unlight_of_dark_world',
    name: 'Snoww, Unlight of Dark World',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Dark World'],
    level: 4,
    attack: 1700,
    defense: 0,
    effects: [
      {
        id: 'snoww_dw_search',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { archetypesAny: ['Dark World'] },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  broww_huntsman_of_dark_world: {
    id: 'broww_huntsman_of_dark_world',
    name: 'Broww, Huntsman of Dark World',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    archetypes: ['Dark World'],
    level: 3,
    attack: 1400,
    defense: 800,
    effects: [
      {
        id: 'broww_dw_draw',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [{ op: 'DRAW', player: 'SELF', amount: 1 }],
      },
    ],
  },

  // ===== C. ZOMBIE, GRAVEYARD & BANISH ENGINE (12) =====
  tour_guide_underworld: {
    id: 'tour_guide_underworld',
    name: 'Tour Guide From the Underworld',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    level: 3,
    attack: 1000,
    defense: 600,
    limit: 'LIMITED',
    effects: [
      {
        id: 'tour_guide_ss',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: {
              kind: 'MONSTER',
              monsterType: 'FIEND',
              levelMin: 3,
              levelMax: 3,
            },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  sangan: {
    id: 'sangan',
    name: 'Sangan',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    level: 3,
    attack: 1000,
    defense: 600,
    limit: 'LIMITED',
    effects: [
      {
        id: 'sangan_search',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', atkMax: 1500 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  witch_of_the_black_forest: {
    id: 'witch_of_the_black_forest',
    name: 'Witch of the Black Forest',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 1100,
    defense: 1200,
    limit: 'LIMITED',
    effects: [
      {
        id: 'witch_black_forest_search',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', defMax: 1500 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  plaguespreader_zombie: {
    id: 'plaguespreader_zombie',
    name: 'Plaguespreader Zombie',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'ZOMBIE',
    level: 2,
    isTuner: true,
    attack: 400,
    defense: 200,
    limit: 'SEMI',
    effects: [
      {
        id: 'plaguespreader_revive',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: { type: 'DISCARD', amount: 1 },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'ZOMBIE' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  mezuki: {
    id: 'mezuki',
    name: 'Mezuki',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'ZOMBIE',
    level: 4,
    attack: 1700,
    defense: 800,
    effects: [
      {
        id: 'mezuki_revive',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'ZOMBIE' },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'ZOMBIE' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  gozuki: {
    id: 'gozuki',
    name: 'Gozuki',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'ZOMBIE',
    level: 4,
    attack: 1700,
    defense: 800,
    effects: [
      {
        id: 'gozuki_mill',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        actions: [{ op: 'MILL', player: 'SELF', amount: 2 }],
      },
    ],
  },
  uni_zombie: {
    id: 'uni_zombie',
    name: 'Uni-Zombie',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'ZOMBIE',
    level: 3,
    isTuner: true,
    attack: 1300,
    defense: 0,
    effects: [
      {
        id: 'uni_zombie_boost',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1 },
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 400, def: 0, duration: 'PERMANENT' },
          { op: 'MILL', player: 'SELF', amount: 1 },
        ],
      },
    ],
  },
  vampire_lord: {
    id: 'vampire_lord',
    name: 'Vampire Lord',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'ZOMBIE',
    level: 5,
    attack: 2000,
    defense: 1500,
    effects: [
      {
        id: 'vampire_lord_mill',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          { op: 'MILL', player: 'OPP', amount: 2 },
          { op: 'HEAL', player: 'SELF', amount: 500 },
        ],
      },
    ],
  },
  doomking_balerdroch: {
    id: 'doomking_balerdroch',
    name: 'Doomking Balerdroch',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'ZOMBIE',
    level: 8,
    attack: 2800,
    defense: 2000,
    limit: 'SEMI',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'ZOMBIE' },
        atk: 200,
        def: 200,
      },
    ],
    effects: [
      {
        id: 'balerdroch_banish',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'BANISH',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { face: 'FACE_UP' },
              pick: 'HIGHEST_ATK',
              count: 1,
            },
          },
        ],
      },
    ],
  },
  stygian_street_patrol: {
    id: 'stygian_street_patrol',
    name: 'Stygian Street Patrol',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    level: 4,
    attack: 1600,
    defense: 1200,
    effects: [
      {
        id: 'stygian_patrol_ss',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'FIEND' },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: { kind: 'MONSTER', monsterType: 'FIEND', atkMax: 2000 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  dark_grepher: {
    id: 'dark_grepher',
    name: 'Dark Grepher',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'WARRIOR',
    level: 4,
    attack: 1700,
    defense: 1600,
    effects: [
      {
        id: 'dark_grepher_mill',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER', attribute: 'DARK' } },
        actions: [{ op: 'MILL', player: 'SELF', amount: 2 }],
      },
    ],
  },
  gorz_the_emissary_of_darkness: {
    id: 'gorz_the_emissary_of_darkness',
    name: 'Gorz the Emissary of Darkness',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    level: 7,
    attack: 2700,
    defense: 2500,
    limit: 'LIMITED',
    continuousMods: [
      {
        kind: 'STAT_PER_CARD',
        side: 'SELF',
        targetFilter: { definitionIds: ['gorz_the_emissary_of_darkness'] },
        count: {
          side: 'OPP',
          zone: 'MONSTERS',
          filter: { kind: 'MONSTER' },
          cap: 5,
        },
        atkPer: 200,
        defPer: 200,
      },
    ],
    effects: [
      {
        id: 'gorz_burn',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        conditions: [{ type: 'MIN_OPP_MONSTERS', count: 1 }],
        actions: [{ op: 'DAMAGE', player: 'OPP', amount: 800 }],
      },
    ],
  },

  // ===== D. FIEND, ZOMBIE & BANISH SPELLS (10) =====
  the_gates_of_dark_world: {
    id: 'the_gates_of_dark_world',
    name: 'The Gates of Dark World',
    kind: 'SPELL',
    spellKind: 'FIELD',
    archetypes: ['Dark World'],
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'FIEND' },
        atk: 300,
        def: 300,
      },
    ],
  },
  pandemonium: {
    id: 'pandemonium',
    name: 'Pandemonium',
    kind: 'SPELL',
    spellKind: 'FIELD',
    archetypes: ['Archfiend'],
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', archetypesAny: ['Archfiend'] },
        atk: 300,
        def: 200,
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', archetypesAny: ['Archfiend'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
  },
  zombie_world: {
    id: 'zombie_world',
    name: 'Zombie World',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'ZOMBIE' },
        atk: 300,
        def: 300,
      },
      {
        kind: 'STAT_AURA',
        side: 'OPP',
        filter: { kind: 'MONSTER' },
        atk: -200,
        def: -200,
      },
    ],
  },
  resonator_call: {
    id: 'resonator_call',
    name: 'Resonator Call',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Resonator'],
    effects: [
      {
        id: 'resonator_call_search',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', archetypesAny: ['Resonator'] },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  book_of_life: {
    id: 'book_of_life',
    name: 'Book of Life',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'book_of_life_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'BANISH',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'GRAVEYARD', pick: 'RANDOM', count: 1 },
          },
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'ZOMBIE' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  ddr_different_dimension: {
    id: 'ddr_different_dimension',
    name: 'D.D.R. - Different Dimension Reincarnation',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'ddr_reincarnation_ss',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1 },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'BANISHED',
            filter: { kind: 'MONSTER' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  creeping_darkness: {
    id: 'creeping_darkness',
    name: 'Creeping Darkness',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'creeping_darkness_search',
        trigger: 'ON_ACTIVATE',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'DARK' },
        },
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', attribute: 'DARK', levelMin: 4, levelMax: 4 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  dark_eruption: {
    id: 'dark_eruption',
    name: 'Dark Eruption',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'dark_eruption_revive',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', attribute: 'DARK', atkMax: 1500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  dragged_down_into_the_grave: {
    id: 'dragged_down_into_the_grave',
    name: 'Dragged Down into the Grave',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'dragged_down_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          { op: 'DISCARD', player: 'SELF', amount: 1, random: true },
          { op: 'DISCARD', player: 'OPP', amount: 1, random: true },
          { op: 'DRAW', player: 'SELF', amount: 1 },
          { op: 'DRAW', player: 'OPP', amount: 1 },
        ],
      },
    ],
  },
  dark_world_lightning: {
    id: 'dark_world_lightning',
    name: 'Dark World Lightning',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Dark World'],
    effects: [
      {
        id: 'dw_lightning_pop',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1 },
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'SPELL_TRAP',
              filter: { face: 'FACE_DOWN' },
              pick: 'RANDOM',
              count: 1,
            },
          },
        ],
      },
    ],
  },

  // ===== E. FIEND, VIRUS & BANISH TRAPS (8) =====
  archfiends_roar: {
    id: 'archfiends_roar',
    name: "Archfiend's Roar",
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    archetypes: ['Archfiend'],
    effects: [
      {
        id: 'archfiends_roar_revive',
        trigger: 'ON_ATTACK_DECLARED',
        cost: { type: 'PAY_LP', amount: 500 },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', archetypesAny: ['Archfiend'] },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  escape_from_the_dark_dimension: {
    id: 'escape_from_the_dark_dimension',
    name: 'Escape from the Dark Dimension',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'escape_dark_dim_revive',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'BANISHED',
            filter: { kind: 'MONSTER', attribute: 'DARK' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  fiendish_chain: {
    id: 'fiendish_chain',
    name: 'Fiendish Chain',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'fiendish_chain_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'MOD_STATS',
            selector: { ref: 'TRIGGER_CARD' },
            atk: -500,
            def: -500,
            duration: 'END_OF_TURN',
          },
          { op: 'NEGATE_ATTACK' },
        ],
      },
    ],
  },
  deck_devastation_virus: {
    id: 'deck_devastation_virus',
    name: 'Deck Devastation Virus',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    effects: [
      {
        id: 'ddv_wipe_weak',
        trigger: 'ON_OPP_SUMMON',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'DARK', atkMin: 2000 },
        },
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'ALL',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { atkMax: 1500 },
            },
          },
        ],
      },
    ],
  },
  eradicator_epidemic_virus: {
    id: 'eradicator_epidemic_virus',
    name: 'Eradicator Epidemic Virus',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    effects: [
      {
        id: 'eev_wipe_st',
        trigger: 'ON_OPP_SUMMON',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'DARK', atkMin: 2500 },
        },
        actions: [
          { op: 'DESTROY', selector: { ref: 'ALL', side: 'OPP', zone: 'SPELL_TRAP' } },
        ],
      },
    ],
  },
  crush_card_virus: {
    id: 'crush_card_virus',
    name: 'Crush Card Virus',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    limit: 'LIMITED',
    effects: [
      {
        id: 'ccv_wipe_strong',
        trigger: 'ON_OPP_SUMMON',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'DARK', atkMax: 1000 },
        },
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'ALL',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { atkMin: 1500 },
            },
          },
        ],
      },
    ],
  },
  karma_cut: {
    id: 'karma_cut',
    name: 'Karma Cut',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    effects: [
      {
        id: 'karma_cut_banish',
        trigger: 'ON_OPP_SUMMON',
        cost: { type: 'DISCARD', amount: 1 },
        actions: [{ op: 'BANISH', selector: { ref: 'TRIGGER_CARD' } }],
      },
    ],
  },
  phantom_knights_fog_blade: {
    id: 'phantom_knights_fog_blade',
    name: "Phantom Knights' Fog Blade",
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'fog_blade_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          { op: 'CHANGE_POS', selector: { ref: 'TRIGGER_CARD' }, position: 'DEF' },
          { op: 'NEGATE_ATTACK' },
        ],
      },
    ],
  },
};