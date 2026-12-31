import type { CardDefinition } from '../types';

export const PACK_04_SPELLCASTER: Record<string, CardDefinition> = {
  // ===== A. DARK MAGICIAN & MAGICIAN GIRLS (10) =====
  magicians_rod: {
    id: 'magicians_rod',
    name: "Magician's Rod",
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician'],
    level: 3,
    attack: 1600,
    defense: 100,
    effects: [
      {
        id: 'magicians_rod_search',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'SPELL', archetypesAny: ['Dark Magician'] },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  magicians_souls: {
    id: 'magicians_souls',
    name: "Magicians' Souls",
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician'],
    level: 1,
    attack: 0,
    defense: 0,
    limit: 'SEMI',
    effects: [
      {
        id: 'magicians_souls_draw',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'SPELL' } },
        actions: [{ op: 'DRAW', player: 'SELF', amount: 2 }],
      },
    ],
  },
  apprentice_illusion_magician: {
    id: 'apprentice_illusion_magician',
    name: 'Apprentice Illusion Magician',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician'],
    level: 6,
    attack: 2000,
    defense: 1700,
    effects: [
      {
        id: 'apprentice_illusion_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: {
              kind: 'MONSTER',
              monsterType: 'SPELLCASTER',
              attribute: 'DARK',
              levelMin: 7,
            },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  magician_of_dark_illusion: {
    id: 'magician_of_dark_illusion',
    name: 'Magician of Dark Illusion',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician'],
    level: 7,
    attack: 2100,
    defense: 2500,
    effects: [
      {
        id: 'dark_illusion_revive',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', nameIncludes: 'Dark Magician' },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  palladium_oracle_mahad: {
    id: 'palladium_oracle_mahad',
    name: 'Palladium Oracle Mahad',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician'],
    level: 7,
    attack: 2500,
    defense: 2100,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['palladium_oracle_mahad'] },
        keyword: 'PIERCING',
      },
    ],
    effects: [
      {
        id: 'mahad_float',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', nameIncludes: 'Dark Magician' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  dark_magician_of_chaos: {
    id: 'dark_magician_of_chaos',
    name: 'Dark Magician of Chaos',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician', 'Chaos'],
    level: 8,
    attack: 2800,
    defense: 2600,
    limit: 'LIMITED',
    effects: [
      {
        id: 'dmoc_search_spell',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'SPELL' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  lemon_magician_girl: {
    id: 'lemon_magician_girl',
    name: 'Lemon Magician Girl',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    archetypes: ['Magician Girl'],
    level: 2,
    attack: 800,
    defense: 600,
    effects: [
      {
        id: 'lemon_mg_search',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', nameIncludes: 'Magician Girl' },
        },
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  apple_magician_girl: {
    id: 'apple_magician_girl',
    name: 'Apple Magician Girl',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'SPELLCASTER',
    archetypes: ['Magician Girl'],
    level: 3,
    attack: 1200,
    defense: 800,
    effects: [
      {
        id: 'apple_mg_float',
        trigger: 'ON_DESTROYED',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', levelMax: 5 },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  chocolate_magician_girl: {
    id: 'chocolate_magician_girl',
    name: 'Chocolate Magician Girl',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'SPELLCASTER',
    archetypes: ['Magician Girl'],
    level: 4,
    attack: 1600,
    defense: 1000,
    effects: [
      {
        id: 'chocolate_mg_draw',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
        },
        actions: [{ op: 'DRAW', player: 'SELF', amount: 1 }],
      },
    ],
  },
  berry_magician_girl: {
    id: 'berry_magician_girl',
    name: 'Berry Magician Girl',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'SPELLCASTER',
    archetypes: ['Magician Girl'],
    level: 1,
    attack: 400,
    defense: 400,
    effects: [
      {
        id: 'berry_mg_search',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Magician Girl' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },

  // ===== B. CHAOS, SILENT & ENDYMION SPELLCASTERS (10) =====
  silent_magician_lv4: {
    id: 'silent_magician_lv4',
    name: 'Silent Magician LV4',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    archetypes: ['Silent Magician'],
    level: 4,
    attack: 1000,
    defense: 1000,
    effects: [
      {
        id: 'silent_lv4_grow',
        trigger: 'ON_BATTLE_DESTROY',
        oncePerTurn: 'SOFT',
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 500, def: 0, duration: 'PERMANENT' },
        ],
      },
    ],
  },
  silent_magician_lv8: {
    id: 'silent_magician_lv8',
    name: 'Silent Magician LV8',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    archetypes: ['Silent Magician'],
    level: 8,
    attack: 3500,
    defense: 1000,
    limit: 'LIMITED',
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['silent_magician_lv8'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['silent_magician_lv8'] },
        keyword: 'CANNOT_BE_TARGETED',
      },
    ],
  },
  mighty_master_of_magic: {
    id: 'mighty_master_of_magic',
    name: 'Endymion, the Mighty Master of Magic',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Endymion'],
    level: 7,
    attack: 2800,
    defense: 1700,
    limit: 'SEMI',
    effects: [
      {
        id: 'mighty_master_blast',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'SPELL' } },
        actions: [
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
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
  royal_magical_library: {
    id: 'royal_magical_library',
    name: 'Royal Magical Library',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 0,
    defense: 2000,
    limit: 'SEMI',
    effects: [
      {
        id: 'rml_draw',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        conditions: [
          { type: 'GY_COUNT_GTE', side: 'SELF', count: 3, filter: { kind: 'SPELL' } },
        ],
        actions: [{ op: 'DRAW', player: 'SELF', amount: 1 }],
      },
    ],
  },
  dark_sage: {
    id: 'dark_sage',
    name: 'Dark Sage',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician'],
    level: 9,
    attack: 2800,
    defense: 3200,
    effects: [
      {
        id: 'dark_sage_search',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'SPELL' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  sorcerer_of_dark_magic: {
    id: 'sorcerer_of_dark_magic',
    name: 'Sorcerer of Dark Magic',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician'],
    level: 9,
    attack: 3200,
    defense: 2800,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['sorcerer_of_dark_magic'] },
        keyword: 'CANNOT_BE_TARGETED',
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['sorcerer_of_dark_magic'] },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
    effects: [
      {
        id: 'sorcerer_dm_wipe_backrow',
        trigger: 'ON_ANY_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          { op: 'DESTROY', selector: { ref: 'ALL', side: 'OPP', zone: 'SPELL_TRAP' } },
        ],
      },
    ],
  },
  skilled_dark_magician: {
    id: 'skilled_dark_magician',
    name: 'Skilled Dark Magician',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    archetypes: ['Dark Magician'],
    level: 4,
    attack: 1900,
    defense: 1700,
    effects: [
      {
        id: 'skilled_dm_summon',
        trigger: 'IGNITION',
        oncePerTurn: 'HARD',
        conditions: [
          { type: 'GY_COUNT_GTE', side: 'SELF', count: 3, filter: { kind: 'SPELL' } },
        ],
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', nameIncludes: 'Dark Magician' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  defender_the_magical_knight: {
    id: 'defender_the_magical_knight',
    name: 'Defender, the Magical Knight',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 1600,
    defense: 2000,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['defender_the_magical_knight'] },
        keyword: 'CANNOT_BE_DESTROYED_BATTLE',
      },
    ],
  },
  arcane_apprentice: {
    id: 'arcane_apprentice',
    name: 'Arcane Apprentice',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'FIRE',
    monsterType: 'SPELLCASTER',
    level: 2,
    isTuner: true,
    attack: 1000,
    defense: 400,
    effects: [
      {
        id: 'arcane_apprentice_draw',
        trigger: 'ON_TO_GRAVEYARD',
        oncePerTurn: 'HARD',
        actions: [{ op: 'DRAW', player: 'SELF', amount: 1 }],
      },
    ],
  },
  chaos_command_magician: {
    id: 'chaos_command_magician',
    name: 'Chaos Command Magician',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    archetypes: ['Chaos'],
    level: 6,
    attack: 2400,
    defense: 1900,
    continuousMods: [
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { definitionIds: ['chaos_command_magician'] },
        keyword: 'CANNOT_BE_TARGETED',
      },
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
        atk: 200,
        def: 200,
      },
    ],
  },

  // ===== C. CONTROL, TUNER, FLIP & NORMAL SPELLCASTERS (12) =====
  breaker_the_magical_warrior: {
    id: 'breaker_the_magical_warrior',
    name: 'Breaker the Magical Warrior',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 1600,
    defense: 1000,
    effects: [
      {
        id: 'breaker_gain_atk',
        trigger: 'ON_NORMAL_SUMMON',
        actions: [
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 300, def: 0, duration: 'PERMANENT' },
        ],
      },
      {
        id: 'breaker_pop_st',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'TRIBUTE_SELF' },
        actions: [
          {
            op: 'DESTROY',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  effect_veiler: {
    id: 'effect_veiler',
    name: 'Effect Veiler',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    level: 1,
    isTuner: true,
    attack: 0,
    defense: 0,
    effects: [
      {
        id: 'effect_veiler_def',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER' } },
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
  nights_end_sorcerer: {
    id: 'nights_end_sorcerer',
    name: "Night's End Sorcerer",
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    level: 2,
    isTuner: true,
    attack: 1300,
    defense: 400,
    effects: [
      {
        id: 'nights_end_banish',
        trigger: 'ON_SPECIAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'BANISH',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'GRAVEYARD', pick: 'RANDOM', count: 2 },
          },
        ],
      },
    ],
  },
  spellbook_magician_of_prophecy: {
    id: 'spellbook_magician_of_prophecy',
    name: 'Spellbook Magician of Prophecy',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WATER',
    monsterType: 'SPELLCASTER',
    archetypes: ['Spellbook'],
    level: 2,
    attack: 500,
    defense: 400,
    effects: [
      {
        id: 'spellbook_blue_boy_search',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'SPELL', nameIncludes: 'Spellbook' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  high_priestess_of_prophecy: {
    id: 'high_priestess_of_prophecy',
    name: 'High Priestess of Prophecy',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    archetypes: ['Spellbook'],
    level: 7,
    attack: 2500,
    defense: 2100,
    effects: [
      {
        id: 'high_priestess_pop',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'BANISH_FROM_GY', amount: 1, filter: { kind: 'SPELL' } },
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
  magical_exemplar: {
    id: 'magical_exemplar',
    name: 'Magical Exemplar',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 1700,
    defense: 1400,
    effects: [
      {
        id: 'magical_exemplar_revive',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        conditions: [
          { type: 'GY_COUNT_GTE', side: 'SELF', count: 2, filter: { kind: 'SPELL' } },
        ],
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  apprentice_magician: {
    id: 'apprentice_magician',
    name: 'Apprentice Magician',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    level: 2,
    attack: 400,
    defense: 800,
    effects: [
      {
        id: 'apprentice_magician_float',
        trigger: 'ON_DESTROYED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', levelMax: 2 },
            pick: 'CHOSEN',
            position: 'DEF',
          },
        ],
      },
    ],
  },
  old_vindictive_magician: {
    id: 'old_vindictive_magician',
    name: 'Old Vindictive Magician',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    level: 2,
    attack: 450,
    defense: 600,
    effects: [
      {
        id: 'old_vindictive_pop',
        trigger: 'ON_FLIP',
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
  kycoo_the_ghost_destroyer: {
    id: 'kycoo_the_ghost_destroyer',
    name: 'Kycoo the Ghost Destroyer',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 1800,
    defense: 700,
    effects: [
      {
        id: 'kycoo_banish_gy',
        trigger: 'ON_BATTLE_DESTROY',
        actions: [
          {
            op: 'BANISH',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'GRAVEYARD', pick: 'RANDOM', count: 2 },
          },
        ],
      },
    ],
  },
  jowgen_the_spiritualist: {
    id: 'jowgen_the_spiritualist',
    name: 'Jowgen the Spiritualist',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    level: 3,
    attack: 200,
    defense: 1300,
    effects: [
      {
        id: 'jowgen_clear_extra',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1 },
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
  neo_the_magic_swordsman: {
    id: 'neo_the_magic_swordsman',
    name: 'Neo the Magic Swordsman',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 1700,
    defense: 1000,
    desc: 'Pháp sư du hành giữa các chiều không gian, kết hợp kiếm thuật sắc bén cùng phép thuật cổ xưa.',
  },
  rogue_doll: {
    id: 'rogue_doll',
    name: 'Rogue Doll',
    kind: 'MONSTER',
    monsterFrame: 'NORMAL',
    attribute: 'LIGHT',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 1600,
    defense: 1000,
    desc: 'Búp bê ma thuật mang sức mạnh hắc ám tiềm ẩn, sẵn sàng tấn công bằng luồng năng lượng hủy diệt.',
  },

  // ===== D. DARK MAGIC & SPELLBOOK SPELLS (10) =====
  dark_magical_circle: {
    id: 'dark_magical_circle',
    name: 'Dark Magical Circle',
    kind: 'SPELL',
    spellKind: 'CONTINUOUS',
    archetypes: ['Dark Magician'],
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', nameIncludes: 'Dark Magician' },
        atk: 200,
        def: 200,
      },
    ],
    effects: [
      {
        id: 'dark_magical_circle_search',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Dark Magician' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  dark_magic_attack: {
    id: 'dark_magic_attack',
    name: 'Dark Magic Attack',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Dark Magician'],
    effects: [
      {
        id: 'dark_magic_attack_eff',
        trigger: 'ON_ACTIVATE',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', levelMin: 7 },
          },
        ],
        actions: [
          { op: 'DESTROY', selector: { ref: 'ALL', side: 'OPP', zone: 'SPELL_TRAP' } },
        ],
      },
    ],
  },
  thousand_knives: {
    id: 'thousand_knives',
    name: 'Thousand Knives',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Dark Magician'],
    effects: [
      {
        id: 'thousand_knives_eff',
        trigger: 'ON_ACTIVATE',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', levelMin: 7 },
          },
        ],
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
  illusion_magic: {
    id: 'illusion_magic',
    name: 'Illusion Magic',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Dark Magician'],
    effects: [
      {
        id: 'illusion_magic_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
        },
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', nameIncludes: 'Dark Magician' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  spellbook_of_secrets: {
    id: 'spellbook_of_secrets',
    name: 'Spellbook of Secrets',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Spellbook'],
    effects: [
      {
        id: 'spellbook_secrets_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'SPELL', nameIncludes: 'Spellbook' },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  spellbook_of_knowledge: {
    id: 'spellbook_of_knowledge',
    name: 'Spellbook of Knowledge',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Spellbook'],
    limit: 'SEMI',
    effects: [
      {
        id: 'spellbook_knowledge_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
        },
        actions: [{ op: 'DRAW', player: 'SELF', amount: 2 }],
      },
    ],
  },
  spellbook_of_power: {
    id: 'spellbook_of_power',
    name: 'Spellbook of Power',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Spellbook'],
    effects: [
      {
        id: 'spellbook_power_eff',
        trigger: 'ON_ACTIVATE',
        target: {
          id: 'tgt',
          side: 'SELF',
          zone: 'MONSTERS',
          filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', face: 'FACE_UP' },
          min: 1,
          max: 1,
          prompt: 'Chọn 1 quái Pháp Sư của bạn để tăng 1000 ATK',
        },
        actions: [
          {
            op: 'MOD_STATS',
            selector: { ref: 'CHOSEN', targetKey: 'tgt' },
            atk: 1000,
            def: 0,
            duration: 'END_OF_TURN',
          },
        ],
      },
    ],
  },
  spellbook_of_fate: {
    id: 'spellbook_of_fate',
    name: 'Spellbook of Fate',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Spellbook'],
    limit: 'LIMITED',
    effects: [
      {
        id: 'spellbook_fate_eff',
        trigger: 'ON_ACTIVATE',
        oncePerTurn: 'HARD',
        cost: { type: 'BANISH_FROM_GY', amount: 1, filter: { kind: 'SPELL' } },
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
  secret_village_of_the_spellcasters: {
    id: 'secret_village_of_the_spellcasters',
    name: 'Secret Village of the Spellcasters',
    kind: 'SPELL',
    spellKind: 'FIELD',
    limit: 'SEMI',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
        atk: 300,
        def: 300,
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
        keyword: 'CANNOT_BE_TARGETED',
      },
    ],
  },
  magical_dimension: {
    id: 'magical_dimension',
    name: 'Magical Dimension',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    archetypes: ['Dark Magician'],
    effects: [
      {
        id: 'magical_dimension_eff',
        trigger: 'ON_ACTIVATE',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
        },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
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

  // ===== E. SPELLCASTER TRAPS (8) =====
  magician_navigation: {
    id: 'magician_navigation',
    name: 'Magician Navigation',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    archetypes: ['Dark Magician'],
    effects: [
      {
        id: 'magician_nav_eff',
        trigger: 'ON_OPP_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'HAND',
            filter: {
              kind: 'MONSTER',
              monsterType: 'SPELLCASTER',
              attribute: 'DARK',
              levelMin: 7,
            },
            pick: 'STRONGEST',
            position: 'ATK',
          },
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: {
              kind: 'MONSTER',
              monsterType: 'SPELLCASTER',
              attribute: 'DARK',
              levelMax: 7,
            },
            pick: 'RANDOM',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  eternal_soul: {
    id: 'eternal_soul',
    name: 'Eternal Soul',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    archetypes: ['Dark Magician'],
    effects: [
      {
        id: 'eternal_soul_eff',
        trigger: 'ON_ATTACK_DECLARED',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'GRAVEYARD',
            filter: { kind: 'MONSTER', nameIncludes: 'Dark Magician' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  magicians_circle: {
    id: 'magicians_circle',
    name: "Magician's Circle",
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'magicians_circle_eff',
        trigger: 'ON_ATTACK_DECLARED',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
          },
        ],
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', atkMax: 2000 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  dark_horizon: {
    id: 'dark_horizon',
    name: 'Dark Horizon',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'dark_horizon_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', attribute: 'DARK', atkMax: 2000 },
            pick: 'CHOSEN',
            position: 'DEF',
          },
        ],
      },
    ],
  },
  gagagashield: {
    id: 'gagagashield',
    name: 'Gagagashield',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'gagagashield_eff',
        trigger: 'ON_ATTACK_DECLARED',
        conditions: [
          {
            type: 'MIN_SELF_MONSTERS',
            count: 1,
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
          },
        ],
        actions: [
          {
            op: 'MOD_STATS',
            selector: {
              ref: 'ALL',
              side: 'SELF',
              zone: 'MONSTERS',
              filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
            },
            atk: 300,
            def: 500,
            duration: 'END_OF_TURN',
          },
          { op: 'NEGATE_ATTACK' },
        ],
      },
    ],
  },
  dark_renewal: {
    id: 'dark_renewal',
    name: 'Dark Renewal',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    effects: [
      {
        id: 'dark_renewal_eff',
        trigger: 'ON_OPP_SUMMON',
        cost: {
          type: 'TRIBUTE',
          amount: 1,
          filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER' },
        },
        actions: [
          { op: 'DESTROY', selector: { ref: 'TRIGGER_CARD' } },
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', monsterType: 'SPELLCASTER', attribute: 'DARK' },
            pick: 'STRONGEST',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  spellbinding_circle: {
    id: 'spellbinding_circle',
    name: 'Spellbinding Circle',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    effects: [
      {
        id: 'spellbinding_circle_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'MOD_STATS',
            selector: { ref: 'TRIGGER_CARD' },
            atk: -700,
            def: 0,
            duration: 'PERMANENT',
          },
          {
            op: 'CHANGE_POS',
            selector: { ref: 'TRIGGER_CARD' },
            position: 'DEF',
          },
          { op: 'NEGATE_ATTACK' },
        ],
      },
    ],
  },
  magic_cylinder: {
    id: 'magic_cylinder',
    name: 'Magic Cylinder',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    limit: 'SEMI',
    effects: [
      {
        id: 'magic_cylinder_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          { op: 'NEGATE_ATTACK' },
          { op: 'DAMAGE', player: 'OPP', amount: 1200 },
        ],
      },
    ],
  },
};