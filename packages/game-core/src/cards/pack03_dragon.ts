import type { CardDefinition } from '../types';

export const PACK_03_DRAGON: Record<string, CardDefinition> = {
  // ===== A. BLUE-EYES & LIGHT DRAGONS (10) =====
  blue_eyes_alternative_dragon: {
    id: 'blue_eyes_alternative_dragon',
    name: 'Blue-Eyes Alternative White Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    archetypes: ['Blue-Eyes'],
    level: 8,
    attack: 3000,
    defense: 2500,
    limit: 'SEMI',
    effects: [
      {
        id: 'be_alt_destroy',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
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
  dragon_spirit_of_white: {
    id: 'dragon_spirit_of_white',
    name: 'Dragon Spirit of White',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    archetypes: ['Blue-Eyes'],
    level: 8,
    attack: 2500,
    defense: 2000,
    effects: [
      {
        id: 'dragon_spirit_banish_st',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'BANISH',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  the_white_stone_of_ancients: {
    id: 'the_white_stone_of_ancients',
    name: 'The White Stone of Ancients',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    archetypes: ['Blue-Eyes'],
    level: 1,
    isTuner: true,
    attack: 600,
    defense: 500,
    effects: [
      {
        id: 'white_stone_ancients_ss',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'LIGHT', levelMin: 8 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  sage_with_eyes_of_blue: {
    id: 'sage_with_eyes_of_blue',
    name: 'Sage with Eyes of Blue',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    archetypes: ['Blue-Eyes'],
    level: 1,
    isTuner: true,
    attack: 0,
    defense: 1500,
    effects: [
      {
        id: 'sage_eyes_blue_search',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', attribute: 'LIGHT', isTuner: true, levelMax: 1 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  maiden_with_eyes_of_blue: {
    id: 'maiden_with_eyes_of_blue',
    name: 'Maiden with Eyes of Blue',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    archetypes: ['Blue-Eyes'],
    level: 1,
    isTuner: true,
    attack: 0,
    defense: 0,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['maiden_with_eyes_of_blue'] },
        keyword: 'CANNOT_BE_DESTROYED_BATTLE',
      },
    ],
    effects: [
      {
        id: 'maiden_eyes_blue_ss',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'LIGHT', atkMin: 2500 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  kaibaman: {
    id: 'kaibaman',
    name: 'Kaibaman',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'WARRIOR',
    archetypes: ['Blue-Eyes'],
    level: 3,
    attack: 200,
    defense: 700,
    effects: [
      {
        id: 'kaibaman_ss',
        trigger: 'IGNITION',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'LIGHT', levelMin: 8 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  paladin_of_white_dragon: {
    id: 'paladin_of_white_dragon',
    name: 'Paladin of White Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    archetypes: ['Blue-Eyes'],
    level: 4,
    attack: 1900,
    defense: 1200,
    effects: [
      {
        id: 'paladin_white_dragon_ss',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'LIGHT', levelMin: 8 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  blue_eyes_solid_dragon: {
    id: 'blue_eyes_solid_dragon',
    name: 'Blue-Eyes Solid Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    archetypes: ['Blue-Eyes'],
    level: 8,
    attack: 2500,
    defense: 2000,
    effects: [
      {
        id: 'be_solid_bounce',
        trigger: 'ON_SPECIAL_SUMMON',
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
  deep_eyes_white_dragon: {
    id: 'deep_eyes_white_dragon',
    name: 'Deep-Eyes White Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    archetypes: ['Blue-Eyes'],
    level: 10,
    attack: 0,
    defense: 0,
    continuousMods: [
      {
        kind: 'STAT_PER_CARD',
        side: 'SELF',
        targetFilter: { definitionIds: ['deep_eyes_white_dragon'] },
        count: {
          side: 'SELF',
          zone: 'GRAVEYARD',
          filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
          cap: 6,
        },
        atkPer: 600,
        defPer: 600,
      },
    ],
    effects: [
      {
        id: 'deep_eyes_burn',
        trigger: 'ON_SPECIAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'DAMAGE',
            player: 'OPP',
            amount: 600,
            per: {
              side: 'SELF',
              zone: 'GRAVEYARD',
              filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
              cap: 6,
            },
          },
        ],
      },
    ],
  },
  galaxy_eyes_photon_dragon: {
    id: 'galaxy_eyes_photon_dragon',
    name: 'Galaxy-Eyes Photon Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    archetypes: ['Galaxy'],
    level: 8,
    attack: 3000,
    defense: 2500,
    effects: [
      {
        id: 'galaxy_eyes_banish',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'TRIBUTE', amount: 1 },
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

  // ===== B. RED-EYES & DARK DRAGONS (10) =====
  red_eyes_black_flare_dragon: {
    id: 'red_eyes_black_flare_dragon',
    name: 'Red-Eyes Black Flare Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    archetypes: ['Red-Eyes'],
    level: 7,
    attack: 2400,
    defense: 2000,
    effects: [
      {
        id: 're_black_flare_burn',
        trigger: 'ON_BATTLE_DESTROY',
        oncePerTurn: 'HARD',
        actions: [{ op: 'DAMAGE', player: 'OPP', amount: 1200 }],
      },
    ],
  },
  the_black_stone_of_legend: {
    id: 'the_black_stone_of_legend',
    name: 'The Black Stone of Legend',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    archetypes: ['Red-Eyes'],
    level: 1,
    attack: 0,
    defense: 0,
    effects: [
      {
        id: 'black_stone_legend_ss',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'DARK', levelMax: 7 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  red_eyes_darkness_metal_dragon: {
    id: 'red_eyes_darkness_metal_dragon',
    name: 'Red-Eyes Darkness Metal Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    archetypes: ['Red-Eyes'],
    level: 10,
    attack: 2800,
    defense: 2400,
    limit: 'LIMITED',
    effects: [
      {
        id: 'redmd_revive',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  red_eyes_wyvern: {
    id: 'red_eyes_wyvern',
    name: 'Red-Eyes Wyvern',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'DRAGON',
    archetypes: ['Red-Eyes'],
    level: 4,
    attack: 1800,
    defense: 1600,
    effects: [
      {
        id: 're_wyvern_revive',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'DARK', levelMin: 7 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  red_eyes_baby_dragon: {
    id: 'red_eyes_baby_dragon',
    name: 'Red-Eyes Baby Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    archetypes: ['Red-Eyes'],
    level: 3,
    attack: 1200,
    defense: 700,
    effects: [
      {
        id: 're_baby_ss',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'DARK', levelMax: 7 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  red_eyes_retro_dragon: {
    id: 'red_eyes_retro_dragon',
    name: 'Red-Eyes Retro Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    archetypes: ['Red-Eyes'],
    level: 4,
    attack: 1700,
    defense: 1600,
    effects: [
      {
        id: 're_retro_search',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: {
              kind: 'MONSTER',
              monsterType: 'DRAGON',
              attribute: 'DARK',
              levelMin: 7,
              levelMax: 7,
            },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  red_eyes_alternative_dragon: {
    id: 'red_eyes_alternative_dragon',
    name: 'Red-Eyes Alternative Black Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    archetypes: ['Red-Eyes'],
    level: 7,
    attack: 2400,
    defense: 2000,
    effects: [
      {
        id: 're_alt_revive',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'DARK' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  dark_armed_dragon: {
    id: 'dark_armed_dragon',
    name: 'Dark Armed Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    level: 7,
    attack: 2800,
    defense: 1000,
    limit: 'LIMITED',
    effects: [
      {
        id: 'dad_pop',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: {
          type: 'BANISH_FROM_GY',
          amount: 1,
          filter: { kind: 'MONSTER', attribute: 'DARK' },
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
  armed_dragon_lv5: {
    id: 'armed_dragon_lv5',
    name: 'Armed Dragon LV5',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'DRAGON',
    level: 5,
    attack: 2400,
    defense: 1700,
    effects: [
      {
        id: 'armed_lv5_pop',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER' } },
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { face: 'FACE_UP' },
              pick: 'LOWEST_ATK',
              count: 1,
            },
          },
        ],
      },
    ],
  },
  armed_dragon_lv7: {
    id: 'armed_dragon_lv7',
    name: 'Armed Dragon LV7',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'DRAGON',
    level: 7,
    attack: 2800,
    defense: 1000,
    effects: [
      {
        id: 'armed_lv7_wipe',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER' } },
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

  // ===== C. NORMAL / TUNER / UTILITY DRAGONS (12) =====
  hyozanryu: {
    id: 'hyozanryu',
    name: 'Hyozanryu',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    level: 7,
    attack: 2100,
    defense: 2800,
    desc: 'Con rồng cấu tạo từ kim cương tinh khiết, ánh sáng xuyên qua thân thể nó làm lóa mắt mọi kẻ địch.',
  },
  tri_horned_dragon: {
    id: 'tri_horned_dragon',
    name: 'Tri-Horned Dragon',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'DARK',
    monsterType: 'DRAGON',
    level: 8,
    attack: 2850,
    defense: 2350,
    desc: 'Loài rồng hắc ám hung bạo với ba chiếc sừng nhô ra từ đầu, từng gieo rắc nỗi kinh hoàng khắp cổ địa.',
  },
  seiyaryu: {
    id: 'seiyaryu',
    name: 'Seiyaryu',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    level: 7,
    attack: 2500,
    defense: 2300,
    desc: 'Một con rồng huyền bí thiêu đốt kẻ ác bằng luồng lửa ánh sáng rực cháy giữa đêm tối.',
  },
  tyrant_dragon: {
    id: 'tyrant_dragon',
    name: 'Tyrant Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'DRAGON',
    level: 8,
    attack: 2900,
    defense: 2500,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['tyrant_dragon'] },
        keyword: 'DOUBLE_ATTACK',
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['tyrant_dragon'] },
        keyword: 'CANNOT_BE_TARGETED',
      },
    ],
  },
  horus_black_flame_lv6: {
    id: 'horus_black_flame_lv6',
    name: 'Horus the Black Flame Dragon LV6',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'DRAGON',
    level: 6,
    attack: 2300,
    defense: 1600,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['horus_black_flame_lv6'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
    effects: [
      {
        id: 'horus_lv6_draw',
        trigger: 'ON_BATTLE_DESTROY',
        oncePerTurn: 'SOFT',
        actions: [{ op: 'DRAW', player: 'SELF', amount: 1 }],
      },
    ],
  },
  horus_black_flame_lv8: {
    id: 'horus_black_flame_lv8',
    name: 'Horus the Black Flame Dragon LV8',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'DRAGON',
    level: 8,
    attack: 3000,
    defense: 1800,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['horus_black_flame_lv8'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['horus_black_flame_lv8'] },
        keyword: 'PIERCING',
      },
    ],
  },
  mirage_dragon: {
    id: 'mirage_dragon',
    name: 'Mirage Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'DRAGON',
    level: 4,
    attack: 1600,
    defense: 600,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['mirage_dragon'] },
        keyword: 'PIERCING',
      },
    ],
  },
  spear_dragon: {
    id: 'spear_dragon',
    name: 'Spear Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'DRAGON',
    level: 4,
    attack: 1900,
    defense: 0,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['spear_dragon'] },
        keyword: 'PIERCING',
      },
    ],
  },
  delta_flyer: {
    id: 'delta_flyer',
    name: 'Delta Flyer',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'DRAGON',
    level: 3,
    isTuner: true,
    attack: 1500,
    defense: 900,
    effects: [
      {
        id: 'delta_flyer_boost',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 500, def: 0, duration: 'END_OF_TURN' },
        ],
      },
    ],
  },
  debris_dragon: {
    id: 'debris_dragon',
    name: 'Debris Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'DRAGON',
    level: 4,
    isTuner: true,
    attack: 1000,
    defense: 2000,
    effects: [
      {
        id: 'debris_dragon_revive',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', atkMax: 500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  dread_dragon: {
    id: 'dread_dragon',
    name: 'Dread Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'DRAGON',
    level: 2,
    isTuner: true,
    attack: 1100,
    defense: 400,
    effects: [
      {
        id: 'dread_dragon_search',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', levelMax: 3 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  masked_dragon: {
    id: 'masked_dragon',
    name: 'Masked Dragon',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'DRAGON',
    level: 3,
    attack: 1400,
    defense: 1100,
    effects: [
      {
        id: 'masked_dragon_ss',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', atkMax: 1500 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },

  // ===== D. DRAGON SPELLS (10) =====
  silvers_cry: {
    id: 'silvers_cry',
    name: "Silver's Cry",
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'silvers_cry_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', monsterFrame: 'NORMAL' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  return_of_the_dragon_lords: {
    id: 'return_of_the_dragon_lords',
    name: 'Return of the Dragon Lords',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'SEMI',
    effects: [
      {
        id: 'rotdl_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', levelMin: 7, levelMax: 8 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  cards_of_the_red_stone: {
    id: 'cards_of_the_red_stone',
    name: 'Cards of the Red Stone',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'cotrs_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'DRAGON', levelMin: 7, levelMax: 7 },
        },
        actions: [
          { op: 'DRAW', player: 'SELF', amount: 2 },
          { op: 'MILL', player: 'SELF', amount: 1 },
        ],
      },
    ],
  },
  stamping_destruction: {
    id: 'stamping_destruction',
    name: 'Stamping Destruction',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'stamping_dest_eff',
        trigger: 'ON_ACTIVATE',
        conditions: [
          { type: 'MIN_SELF_MONSTERS', count: 1, filter: { kind: 'MONSTER', monsterType: 'DRAGON' } },
        ],
        actions: [
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
          { op: 'DAMAGE', player: 'OPP', amount: 500 },
        ],
      },
    ],
  },
  burst_stream_of_destruction: {
    id: 'burst_stream_of_destruction',
    name: 'Burst Stream of Destruction',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'burst_stream_eff',
        trigger: 'ON_ACTIVATE',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', atkMin: 3000 },
          },
        ],
        actions: [
          { op: 'DESTROY', selector: { ref: 'ALL', side: 'OPP', zone: 'MONSTERS' } },
        ],
      },
    ],
  },
  inferno_fire_blast: {
    id: 'inferno_fire_blast',
    name: 'Inferno Fire Blast',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 'inferno_blast_eff',
        trigger: 'ON_ACTIVATE',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', attribute: 'DARK', levelMin: 7 },
          },
        ],
        actions: [{ op: 'DAMAGE', player: 'OPP', amount: 2400 }],
      },
    ],
  },
  ruins_of_the_divine_dragon_lords: {
    id: 'ruins_of_the_divine_dragon_lords',
    name: 'Ruins of the Divine Dragon Lords',
    kind: 'SPELL',
    spellKind: 'CONTINUOUS',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'DRAGON', levelMin: 7 },
        atk: 300,
        def: 300,
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'DRAGON', levelMin: 7 },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
  },
  mountain: {
    id: 'mountain',
    name: 'Mountain',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'BOTH',
        filter: { kind: 'MONSTER', monsterType: ['DRAGON', 'WINGED_BEAST', 'THUNDER'] },
        atk: 200,
        def: 200,
      },
    ],
  },
  dragon_ravine: {
    id: 'dragon_ravine',
    name: 'Dragon Ravine',
    kind: 'SPELL',
    spellKind: 'FIELD',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
        atk: 200,
        def: 200,
      },
      {
        kind: 'STAT_PER_CARD',
        side: 'SELF',
        targetFilter: { kind: 'MONSTER', monsterType: 'DRAGON' },
        count: {
          side: 'SELF',
          zone: 'GRAVEYARD',
          filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
          cap: 6,
        },
        atkPer: 100,
        defPer: 0,
      },
    ],
  },
  red_eyes_insight: {
    id: 'red_eyes_insight',
    name: 'Red-Eyes Insight',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    effects: [
      {
        id: 're_insight_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER', monsterType: 'DRAGON' } },
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Red-Eyes' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },

  // ===== E. DRAGON TRAPS (8) =====
  champions_vigilance: {
    id: 'champions_vigilance',
    name: "Champion's Vigilance",
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    limit: 'LIMITED',
    effects: [
      {
        id: 'champions_vig_eff',
        trigger: 'ON_OPP_SUMMON',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', levelMin: 7 },
          },
        ],
        actions: [{ op: 'DESTROY', selector: { ref: 'TRIGGER_CARD' } }],
      },
    ],
  },
  return_of_the_red_eyes: {
    id: 'return_of_the_red_eyes',
    name: 'Return of the Red-Eyes',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'return_re_eff',
        trigger: 'ON_ATTACK_DECLARED',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', nameIncludes: 'Red-Eyes' },
          },
        ],
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', monsterFrame: 'NORMAL' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  red_eyes_spirit: {
    id: 'red_eyes_spirit',
    name: 'Red-Eyes Spirit',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 're_spirit_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', nameIncludes: 'Red-Eyes' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  the_ultimate_creature_of_destruction: {
    id: 'the_ultimate_creature_of_destruction',
    name: 'The Ultimate Creature of Destruction',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'ultimate_creature_eff',
        trigger: 'ON_ATTACK_DECLARED',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', levelMin: 8 },
          },
        ],
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'ALL',
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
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
  dragons_rebirth: {
    id: 'dragons_rebirth',
    name: "Dragon's Rebirth",
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'dragons_rebirth_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  dragon_capture_jar: {
    id: 'dragon_capture_jar',
    name: 'Dragon Capture Jar',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    effects: [
      {
        id: 'dragon_jar_eff',
        trigger: 'ON_OPP_SUMMON',
        conditions: [
          { type: 'MIN_OPP_MONSTERS', count: 1, filter: { kind: 'MONSTER', monsterType: 'DRAGON' } },
        ],
        actions: [
          {
            op: 'CHANGE_POS',
            selector: {
              ref: 'ALL',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
            },
            position: 'DEF',
          },
        ],
      },
    ],
  },
  burst_breath: {
    id: 'burst_breath',
    name: 'Burst Breath',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'burst_breath_eff',
        trigger: 'ON_ATTACK_DECLARED',
        cost: { type: 'TRIBUTE', amount: 1, filter: { kind: 'MONSTER', monsterType: 'DRAGON' } },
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
  dragons_rage: {
    id: 'dragons_rage',
    name: "Dragon's Rage",
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'dragons_rage_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'ALL',
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
            },
            atk: 400,
            def: 0,
            duration: 'END_OF_TURN',
          },
          {
            op: 'DAMAGE',
            player: 'OPP',
            amount: 300,
            per: {
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'DRAGON' },
              cap: 5,
            },
          },
        ],
      },
    ],
  },
};