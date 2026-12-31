import type { CardDefinition } from '../types';

export const PACK_09_EARTH_WATER_WIND: Record<string, CardDefinition> = {
  // ===== A. EARTH: DINOSAUR, ROCK, BEAST & PLANT (10) =====
  ultimate_conductor_tyranno: {
    id: 'ultimate_conductor_tyranno',
    name: 'Ultimate Conductor Tyranno',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DINOSAUR',
    level: 10,
    attack: 3500,
    defense: 3200,
    limit: 'LIMITED',
    effects: [
      {
        id: 'uct_flip_all',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'DINOSAUR' },
        },
        actions: [
          {
            op: 'CHANGE_POS',
            selector: { ref: 'ALL', side: 'OPP', zone: 'MONSTERS' },
            position: 'DEF',
            faceDown: true,
          },
          { op: 'DAMAGE', player: 'OPP', amount: 500 },
        ],
      },
    ],
  },
  souleating_oviraptor: {
    id: 'souleating_oviraptor',
    name: 'Souleating Oviraptor',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'DINOSAUR',
    level: 4,
    attack: 1800,
    defense: 500,
    limit: 'SEMI',
    effects: [
      {
        id: 'oviraptor_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'DINOSAUR' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  babycerasaurus: {
    id: 'babycerasaurus',
    name: 'Babycerasaurus',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'DINOSAUR',
    level: 2,
    attack: 500,
    defense: 500,
    effects: [
      {
        id: 'babycerasaurus_ss',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DINOSAUR', levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  miscellaneousaurus: {
    id: 'miscellaneousaurus',
    name: 'Miscellaneousaurus',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'DINOSAUR',
    level: 4,
    attack: 1800,
    defense: 1000,
    limit: 'SEMI',
    effects: [
      {
        id: 'misc_ss_dino',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'DINOSAUR' },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DINOSAUR', levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  giant_rex: {
    id: 'giant_rex',
    name: 'Giant Rex',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'DINOSAUR',
    level: 4,
    attack: 2000,
    defense: 1200,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['giant_rex'] },
        keyword: 'PIERCING',
      },
    ],
  },
  fossil_dyna_pachycephalo: {
    id: 'fossil_dyna_pachycephalo',
    name: 'Fossil Dyna Pachycephalo',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'ROCK',
    level: 4,
    attack: 1200,
    defense: 1300,
    limit: 'SEMI',
    effects: [
      {
        id: 'fossil_dyna_flip',
        trigger: 'ON_FLIP',
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'ALL',
              side: 'BOTH',
              zone: 'MONSTERS',
              filter: { monsterFrame: ['FUSION', 'SYNCHRO', 'XYZ'] },
            },
          },
        ],
      },
    ],
  },
  koaki_meiru_guardian: {
    id: 'koaki_meiru_guardian',
    name: "Koa'ki Meiru Guardian",
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'ROCK',
    level: 4,
    attack: 1900,
    defense: 1200,
    effects: [
      {
        id: 'km_guardian_pop',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'TRIBUTE_SELF' },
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
  giant_rat: {
    id: 'giant_rat',
    name: 'Giant Rat',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'BEAST',
    level: 4,
    attack: 1400,
    defense: 1450,
    effects: [
      {
        id: 'giant_rat_ss',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', attribute: 'EARTH', atkMax: 1500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  lonefire_blossom: {
    id: 'lonefire_blossom',
    name: 'Lonefire Blossom',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'PLANT',
    level: 3,
    attack: 500,
    defense: 1400,
    limit: 'SEMI',
    effects: [
      {
        id: 'lonefire_ss_plant',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'PLANT' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  glow_up_bulb: {
    id: 'glow_up_bulb',
    name: 'Glow-Up Bulb',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'PLANT',
    level: 1,
    isTuner: true,
    attack: 100,
    defense: 100,
    limit: 'LIMITED',
    effects: [
      {
        id: 'glow_up_bulb_mill_draw',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          { op: 'MILL', player: 'SELF', amount: 1 },
          { op: 'DRAW', player: 'SELF', amount: 1 },
        ],
      },
    ],
  },

  // ===== B. WATER: MERMAIL, ATLANTEAN, SEA SERPENT & AQUA (10) =====
  mermail_abyssmegalo: {
    id: 'mermail_abyssmegalo',
    name: 'Mermail Abyssmegalo',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'SEA_SERPENT',
    archetypes: ['Mermail'],
    level: 7,
    attack: 2400,
    defense: 1900,
    limit: 'SEMI',
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['mermail_abyssmegalo'] },
        keyword: 'DOUBLE_ATTACK',
      },
    ],
    effects: [
      {
        id: 'abyssmegalo_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'WATER' },
        },
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', attribute: 'WATER', levelMax: 4 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  atlantean_dragoons: {
    id: 'atlantean_dragoons',
    name: 'Atlantean Dragoons',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'SEA_SERPENT',
    archetypes: ['Atlantean'],
    level: 4,
    attack: 1800,
    defense: 0,
    effects: [
      {
        id: 'atlantean_dragoons_search',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'SEA_SERPENT' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  atlantean_heavy_infantry: {
    id: 'atlantean_heavy_infantry',
    name: 'Atlantean Heavy Infantry',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'SEA_SERPENT',
    archetypes: ['Atlantean'],
    level: 2,
    attack: 0,
    defense: 1600,
    effects: [
      {
        id: 'atlantean_infantry_pop',
        trigger: 'ON_TO_GRAVEYARD',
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
          },
        ],
      },
    ],
  },
  atlantean_marksman: {
    id: 'atlantean_marksman',
    name: 'Atlantean Marksman',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'SEA_SERPENT',
    archetypes: ['Atlantean'],
    level: 3,
    attack: 1400,
    defense: 0,
    effects: [
      {
        id: 'atlantean_marksman_pop_st',
        trigger: 'ON_TO_GRAVEYARD',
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
  deep_sea_diva: {
    id: 'deep_sea_diva',
    name: 'Deep Sea Diva',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'SEA_SERPENT',
    level: 2,
    isTuner: true,
    attack: 200,
    defense: 400,
    limit: 'SEMI',
    effects: [
      {
        id: 'deep_sea_diva_ss',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'SEA_SERPENT', levelMax: 3 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  mother_grizzly: {
    id: 'mother_grizzly',
    name: 'Mother Grizzly',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'BEAST_WARRIOR',
    level: 4,
    attack: 1400,
    defense: 1000,
    effects: [
      {
        id: 'mother_grizzly_ss',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', attribute: 'WATER', atkMax: 1500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  swap_frog: {
    id: 'swap_frog',
    name: 'Swap Frog',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'AQUA',
    level: 2,
    attack: 1000,
    defense: 500,
    effects: [
      {
        id: 'swap_frog_mill',
        trigger: 'ON_ANY_SUMMON',
        actions: [{ op: 'MILL', player: 'SELF', amount: 1 }],
      },
    ],
  },
  treeborn_frog: {
    id: 'treeborn_frog',
    name: 'Treeborn Frog',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'AQUA',
    level: 1,
    attack: 100,
    defense: 100,
    effects: [
      {
        id: 'treeborn_frog_draw',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [{ op: 'HEAL', player: 'SELF', amount: 300 }],
      },
    ],
  },
  leavia_dragon_daedalus: {
    id: 'leavia_dragon_daedalus',
    name: 'Levia-Dragon - Daedalus',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'SEA_SERPENT',
    level: 7,
    attack: 2600,
    defense: 1500,
    effects: [
      {
        id: 'daedalus_wipe',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'SPELL' },
        },
        actions: [
          { op: 'DESTROY', selector: { ref: 'ALL', side: 'OPP', zone: 'MONSTERS' } },
          { op: 'DESTROY', selector: { ref: 'ALL', side: 'OPP', zone: 'SPELL_TRAP' } },
        ],
      },
    ],
  },
  snowman_eater: {
    id: 'snowman_eater',
    name: 'Snowman Eater',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'AQUA',
    level: 3,
    attack: 0,
    defense: 1900,
    effects: [
      {
        id: 'snowman_eater_pop',
        trigger: 'ON_FLIP',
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
          },
        ],
      },
    ],
  },

  // ===== C. WIND: HARPIE, WINGED BEAST & DRAGUNITY (12) =====
  harpie_channeler: {
    id: 'harpie_channeler',
    name: 'Harpie Channeler',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Harpie'],
    level: 4,
    attack: 1400,
    defense: 1300,
    effects: [
      {
        id: 'harpie_channeler_ss',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { archetypesAny: ['Harpie'] },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', archetypesAny: ['Harpie'], levelMax: 4 },
            pick: 'CHOSEN',
            position: 'DEF',
          },
        ],
      },
    ],
  },
  harpie_harpist: {
    id: 'harpie_harpist',
    name: 'Harpie Harpist',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Harpie'],
    level: 4,
    attack: 1700,
    defense: 600,
    effects: [
      {
        id: 'harpie_harpist_bounce',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'BOUNCE_TO_HAND',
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
  harpie_queen: {
    id: 'harpie_queen',
    name: 'Harpie Queen',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Harpie'],
    level: 4,
    attack: 1900,
    defense: 1200,
    effects: [
      {
        id: 'harpie_queen_search',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'SPELL', nameIncludes: "Harpies' Hunting Ground" },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  harpie_lady_1: {
    id: 'harpie_lady_1',
    name: 'Harpie Lady 1',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Harpie'],
    level: 4,
    attack: 1300,
    defense: 1400,
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', attribute: 'WIND' },
        atk: 300,
        def: 0,
      },
    ],
  },
  harpie_dancer: {
    id: 'harpie_dancer',
    name: 'Harpie Dancer',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Harpie'],
    level: 4,
    attack: 1200,
    defense: 1000,
    effects: [
      {
        id: 'harpie_dancer_ss',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: { kind: 'MONSTER', attribute: 'WIND', levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  harpies_pet_dragon: {
    id: 'harpies_pet_dragon',
    name: "Harpie's Pet Dragon",
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'DRAGON',
    archetypes: ['Harpie'],
    level: 7,
    attack: 2000,
    defense: 2500,
    continuousMods: [
      {
        kind: 'STAT_PER_CARD',
        side: 'SELF',
        targetFilter: { definitionIds: ['harpies_pet_dragon'] },
        count: {
          side: 'SELF',
          zone: 'MONSTERS',
          filter: { kind: 'MONSTER', archetypesAny: ['Harpie'] },
          cap: 5,
        },
        atkPer: 300,
        defPer: 300,
      },
    ],
  },
  dragunity_dux: {
    id: 'dragunity_dux',
    name: 'Dragunity Dux',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Dragunity'],
    level: 4,
    attack: 1500,
    defense: 1000,
    effects: [
      {
        id: 'dragunity_dux_revive',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', isTuner: true, levelMax: 3 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  dragunity_phalanx: {
    id: 'dragunity_phalanx',
    name: 'Dragunity Phalanx',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'DRAGON',
    archetypes: ['Dragunity'],
    level: 2,
    isTuner: true,
    attack: 500,
    defense: 1100,
    effects: [
      {
        id: 'dragunity_phalanx_boost',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [{ op: 'DRAW', player: 'SELF', amount: 1 }],
      },
    ],
  },
  mist_valley_apex_avian: {
    id: 'mist_valley_apex_avian',
    name: 'Mist Valley Apex Avian',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'WINGED_BEAST',
    level: 7,
    attack: 2700,
    defense: 2000,
    effects: [
      {
        id: 'apex_avian_bounce',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1 },
        actions: [
          {
            op: 'BOUNCE_TO_HAND',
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
  flying_kamakiri_1: {
    id: 'flying_kamakiri_1',
    name: 'Flying Kamakiri #1',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'INSECT',
    level: 4,
    attack: 1400,
    defense: 900,
    effects: [
      {
        id: 'kamakiri_ss',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', attribute: 'WIND', atkMax: 1500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  blackwing_gale_the_whirlwind: {
    id: 'blackwing_gale_the_whirlwind',
    name: 'Blackwing - Gale the Whirlwind',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Blackwing'],
    level: 3,
    isTuner: true,
    attack: 1300,
    defense: 400,
    limit: 'SEMI',
    effects: [
      {
        id: 'bw_gale_shrink',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { face: 'FACE_UP' },
              pick: 'HIGHEST_ATK',
              count: 1,
            },
            atk: -800,
            def: -800,
            duration: 'PERMANENT',
          },
        ],
      },
    ],
  },
  blackwing_kalut_the_moon_shadow: {
    id: 'blackwing_kalut_the_moon_shadow',
    name: 'Blackwing - Kalut the Moon Shadow',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'WINGED_BEAST',
    archetypes: ['Blackwing'],
    level: 3,
    attack: 1400,
    defense: 1000,
    effects: [
      {
        id: 'bw_kalut_boost',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'ALL',
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'WINGED_BEAST' },
            },
            atk: 700,
            def: 0,
            duration: 'END_OF_TURN',
          },
        ],
      },
    ],
  },

  // ===== D. EARTH, WATER & WIND SPELLS (10) =====
  double_evolution_pill: {
    id: 'double_evolution_pill',
    name: 'Double Evolution Pill',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'SEMI',
    effects: [
      {
        id: 'double_evolution_pill_ss',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'DINOSAUR' },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DINOSAUR', levelMin: 7 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  lost_world: {
    id: 'lost_world',
    name: 'Lost World',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'OPP',
        filter: { kind: 'MONSTER' },
        atk: -500,
        def: -500,
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'DINOSAUR' },
        keyword: 'CANNOT_BE_TARGETED',
      },
    ],
  },
  gaia_power: {
    id: 'gaia_power',
    name: 'Gaia Power',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'BOTH',
        filter: { kind: 'MONSTER', attribute: 'EARTH' },
        atk: 500,
        def: -400,
      },
    ],
  },
  umi: {
    id: 'umi',
    name: 'Umi',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'BOTH',
        filter: { kind: 'MONSTER', monsterType: ['AQUA', 'SEA_SERPENT', 'THUNDER', 'FISH'] },
        atk: 200,
        def: 200,
      },
    ],
  },
  a_legendary_ocean: {
    id: 'a_legendary_ocean',
    name: 'A Legendary Ocean',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', attribute: 'WATER' },
        atk: 300,
        def: 300,
      },
    ],
  },
  salvage: {
    id: 'salvage',
    name: 'Salvage',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'salvage_revive',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', attribute: 'WATER', atkMax: 1500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  moray_of_greed: {
    id: 'moray_of_greed',
    name: 'Moray of Greed',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'moray_of_greed_draw',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'WATER' },
        },
        actions: [{ op: 'DRAW', player: 'SELF', amount: 2 }],
      },
    ],
  },
  harpies_hunting_ground: {
    id: 'harpies_hunting_ground',
    name: "Harpies' Hunting Ground",
    kind: 'SPELL',
    spellKind: 'FIELD',
    archetypes: ['Harpie'],
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'WINGED_BEAST' },
        atk: 200,
        def: 200,
      },
    ],
    effects: [
      {
        id: 'hhg_pop_st',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  elegant_egotist: {
    id: 'elegant_egotist',
    name: 'Elegant Egotist',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Harpie'],
    effects: [
      {
        id: 'elegant_egotist_ss',
        trigger: 'ON_ACTIVATE',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', archetypesAny: ['Harpie'] },
          },
        ],
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', archetypesAny: ['Harpie'], levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  rising_air_current: {
    id: 'rising_air_current',
    name: 'Rising Air Current',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'BOTH',
        filter: { kind: 'MONSTER', attribute: 'WIND' },
        atk: 500,
        def: -400,
      },
    ],
  },

  // ===== E. ELEMENTAL TRAPS (8) =====
  hysteric_party: {
    id: 'hysteric_party',
    name: 'Hysteric Party',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    archetypes: ['Harpie'],
    effects: [
      {
        id: 'hysteric_party_ss',
        trigger: 'ON_ATTACK_DECLARED',
        cost: { type: 'DISCARD', amount: 1 },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', archetypesAny: ['Harpie'] },
            pick: 'CHOSEN',
            position: 'ATK',
          },
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', archetypesAny: ['Harpie'] },
            pick: 'RANDOM',
            position: 'DEF',
          },
        ],
      },
    ],
  },
  icarus_attack: {
    id: 'icarus_attack',
    name: 'Icarus Attack',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    effects: [
      {
        id: 'icarus_attack_pop',
        trigger: 'ON_OPP_SUMMON',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'WINGED_BEAST' },
        },
        actions: [
          { op: 'DESTROY', selector: { ref: 'TRIGGER_CARD' } },
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  survival_instinct: {
    id: 'survival_instinct',
    name: 'Survival Instinct',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'survival_instinct_heal',
        trigger: 'ON_ATTACK_DECLARED',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'DINOSAUR' },
        },
        actions: [
          { op: 'HEAL', player: 'SELF', amount: 1000 },
          { op: 'NEGATE_ATTACK' },
        ],
      },
    ],
  },
  spiritual_earth_art_kurogane: {
    id: 'spiritual_earth_art_kurogane',
    name: 'Spiritual Earth Art - Kurogane',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'earth_art_kurogane_ss',
        trigger: 'ON_ATTACK_DECLARED',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'EARTH' },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', attribute: 'EARTH', levelMax: 4 },
            pick: 'STRONGEST',
            position: 'DEF',
          },
        ],
      },
    ],
  },
  spiritual_water_art_aoi: {
    id: 'spiritual_water_art_aoi',
    name: 'Spiritual Water Art - Aoi',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    effects: [
      {
        id: 'water_art_aoi_rip',
        trigger: 'ON_OPP_SUMMON',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'WATER' },
        },
        actions: [{ op: 'DISCARD', player: 'OPP', amount: 1, random: true }],
      },
    ],
  },
  spiritual_wind_art_miyabi: {
    id: 'spiritual_wind_art_miyabi',
    name: 'Spiritual Wind Art - Miyabi',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    effects: [
      {
        id: 'wind_art_miyabi_spin',
        trigger: 'ON_OPP_SUMMON',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'WIND' },
        },
        actions: [{ op: 'SHUFFLE_TO_DECK', selector: { ref: 'TRIGGER_CARD' } }],
      },
    ],
  },
  torrential_reborn: {
    id: 'torrential_reborn',
    name: 'Torrential Reborn',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'torrential_reborn_ss',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', attribute: 'WATER' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
          { op: 'DAMAGE', player: 'OPP', amount: 500 },
        ],
      },
    ],
  },
  wall_of_thorns: {
    id: 'wall_of_thorns',
    name: 'Wall of Thorns',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'wall_of_thorns_wipe',
        trigger: 'ON_ATTACK_DECLARED',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'PLANT' },
          },
        ],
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
};