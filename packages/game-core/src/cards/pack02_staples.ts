import type { CardDefinition } from '../types';

export const PACK_02_STAPLES: Record<string, CardDefinition> = {
  // ===== A. DRAW / SEARCH / DECK THINNING (12) =====
  tuning: {
    id: 'tuning',
    name: 'Tuning',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'SEMI',
    desc: 'Tìm 1 quái Điều Chỉnh (Tuner) từ Bộ bài lên tay, sau đó đẩy 1 lá đầu Bộ bài vào Mộ.',
    effects: [
      {
        id: 'tuning_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', isTuner: true },
            amount: 1,
            shuffle: true,
          },
          { op: 'MILL', player: 'SELF', amount: 1 },
        ],
      },
    ],
  },
  reinforcement_of_the_army: {
    id: 'reinforcement_of_the_army',
    name: 'Reinforcement of the Army',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'LIMITED',
    desc: 'Tìm 1 quái Chiến Binh (WARRIOR) cấp 4 trở xuống từ Bộ bài lên tay.',
    effects: [
      {
        id: 'rota_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'WARRIOR', levelMax: 4 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  charge_of_the_light_brigade: {
    id: 'charge_of_the_light_brigade',
    name: 'Charge of the Light Brigade',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'SEMI',
    desc: 'Đẩy 3 lá đầu Bộ bài vào Mộ, sau đó tìm 1 quái LIGHT cấp 4 trở xuống lên tay.',
    effects: [
      {
        id: 'cotlb_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          { op: 'MILL', player: 'SELF', amount: 3 },
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', attribute: 'LIGHT', levelMax: 4 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  trade_in: {
    id: 'trade_in',
    name: 'Trade-In',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Bỏ 1 quái cấp 8 trở lên trên tay: Rút 2 lá.',
    effects: [
      {
        id: 'trade_in_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER', levelMin: 8 } },
        actions: [{ op: 'DRAW', player: 'SELF', amount: 2 }],
      },
    ],
  },
  cards_of_consonance: {
    id: 'cards_of_consonance',
    name: 'Cards of Consonance',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Bỏ 1 quái Rồng Tuner có ATK từ 1000 trở xuống trên tay: Rút 2 lá.',
    effects: [
      {
        id: 'coc_eff',
        trigger: 'ON_ACTIVATE',
        cost: {
          type: 'DISCARD',
          amount: 1,
          filter: { kind: 'MONSTER', isTuner: true, monsterType: 'DRAGON', atkMax: 1000 },
        },
        actions: [{ op: 'DRAW', player: 'SELF', amount: 2 }],
      },
    ],
  },
  solar_recharge: {
    id: 'solar_recharge',
    name: 'Solar Recharge',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Bỏ 1 quái LIGHT trên tay: Rút 2 lá, sau đó đẩy 2 lá đầu Bộ bài vào Mộ.',
    effects: [
      {
        id: 'solar_recharge_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER', attribute: 'LIGHT' } },
        actions: [
          { op: 'DRAW', player: 'SELF', amount: 2 },
          { op: 'MILL', player: 'SELF', amount: 2 },
        ],
      },
    ],
  },
  dark_world_dealings: {
    id: 'dark_world_dealings',
    name: 'Dark World Dealings',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Mỗi người chơi rút 1 lá, sau đó bỏ ngẫu nhiên 1 lá trên tay.',
    effects: [
      {
        id: 'dwd_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          { op: 'DRAW', player: 'SELF', amount: 1 },
          { op: 'DRAW', player: 'OPP', amount: 1 },
          { op: 'DISCARD', player: 'SELF', amount: 1, random: true },
          { op: 'DISCARD', player: 'OPP', amount: 1, random: true },
        ],
      },
    ],
  },
  allure_of_darkness: {
    id: 'allure_of_darkness',
    name: 'Allure of Darkness',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'SEMI',
    desc: 'Bỏ 1 quái DARK trên tay: Rút 2 lá.',
    effects: [
      {
        id: 'allure_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER', attribute: 'DARK' } },
        actions: [{ op: 'DRAW', player: 'SELF', amount: 2 }],
      },
    ],
  },
  fossil_dig: {
    id: 'fossil_dig',
    name: 'Fossil Dig',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Tìm 1 quái Khủng Long (DINOSAUR) cấp 6 trở xuống từ Bộ bài lên tay.',
    effects: [
      {
        id: 'fossil_dig_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'DINOSAUR', levelMax: 6 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  fire_formation_tenki: {
    id: 'fire_formation_tenki',
    name: 'Fire Formation - Tenki',
    kind: 'SPELL',
    spellKind: 'CONTINUOUS',
    desc: 'Khi kích hoạt: Tìm 1 quái Thú-Chiến Binh (BEAST_WARRIOR) cấp 4 trở xuống. Quái BEAST_WARRIOR của bạn +100 ATK.',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'BEAST_WARRIOR' },
        atk: 100,
        def: 0,
      },
    ],
    effects: [
      {
        id: 'tenki_search',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'BEAST_WARRIOR', levelMax: 4 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  melody_of_awakening_dragon: {
    id: 'melody_of_awakening_dragon',
    name: 'The Melody of Awakening Dragon',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Bỏ 1 lá trên tay: Tìm 1 quái Rồng (DRAGON) có ATK từ 2500 trở lên từ Bộ bài lên tay.',
    effects: [
      {
        id: 'melody_dragon_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1 },
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'DRAGON', atkMin: 2500 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  one_for_one: {
    id: 'one_for_one',
    name: 'One for One',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'LIMITED',
    desc: 'Bỏ 1 quái trên tay: Triệu hồi Đặc biệt 1 quái cấp 1 từ Bộ bài ở thế ATK.',
    effects: [
      {
        id: 'one_for_one_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'MONSTER' } },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', levelMax: 1 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },

  // ===== B. REMOVAL / BOUNCE / BANISH / POSITION (12) =====
  cosmic_cyclone: {
    id: 'cosmic_cyclone',
    name: 'Cosmic Cyclone',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Trả 1000 LP: Trục xuất ngẫu nhiên 1 lá Phép/Bẫy của đối thủ.',
    effects: [
      {
        id: 'cosmic_cyclone_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'PAY_LP', amount: 1000 },
        actions: [
          {
            op: 'BANISH',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'SPELL_TRAP', pick: 'RANDOM', count: 1 },
          },
        ],
      },
    ],
  },
  night_beam: {
    id: 'night_beam',
    name: 'Night Beam',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Phá hủy ngẫu nhiên 1 lá Phép/Bẫy đang úp của đối thủ.',
    effects: [
      {
        id: 'night_beam_eff',
        trigger: 'ON_ACTIVATE',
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
  dark_core: {
    id: 'dark_core',
    name: 'Dark Core',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Bỏ 1 lá trên tay: Chọn và trục xuất 1 quái ngửa của đối thủ.',
    effects: [
      {
        id: 'dark_core_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1 },
        target: {
          id: 'tgt',
          side: 'OPP',
          zone: 'MONSTERS',
          filter: { face: 'FACE_UP' },
          min: 1,
          max: 1,
          prompt: 'Chọn 1 quái ngửa đối thủ để trục xuất',
        },
        actions: [{ op: 'BANISH', selector: { ref: 'CHOSEN', targetKey: 'tgt' } }],
      },
    ],
  },
  tribute_to_the_doomed: {
    id: 'tribute_to_the_doomed',
    name: 'Tribute to the Doomed',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Bỏ 1 lá trên tay: Chọn và phá hủy 1 quái trên sân đối thủ.',
    effects: [
      {
        id: 'tttd_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'DISCARD', amount: 1 },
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
  hammer_shot: {
    id: 'hammer_shot',
    name: 'Hammer Shot',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Phá hủy 1 quái ngửa có ATK cao nhất trên sân đối thủ.',
    effects: [
      {
        id: 'hammer_shot_eff',
        trigger: 'ON_ACTIVATE',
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
  soul_taker: {
    id: 'soul_taker',
    name: 'Soul Taker',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Chọn và phá hủy 1 quái ngửa của đối thủ, sau đó đối thủ hồi 1000 LP.',
    effects: [
      {
        id: 'soul_taker_eff',
        trigger: 'ON_ACTIVATE',
        target: {
          id: 'tgt',
          side: 'OPP',
          zone: 'MONSTERS',
          filter: { face: 'FACE_UP' },
          min: 1,
          max: 1,
          prompt: 'Chọn 1 quái ngửa đối thủ để phá hủy',
        },
        actions: [
          { op: 'DESTROY', selector: { ref: 'CHOSEN', targetKey: 'tgt' } },
          { op: 'HEAL', player: 'OPP', amount: 1000 },
        ],
      },
    ],
  },
  shield_crush: {
    id: 'shield_crush',
    name: 'Shield Crush',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Phá hủy 1 quái thế Phòng thủ (DEF) có DEF thấp nhất của đối thủ.',
    effects: [
      {
        id: 'shield_crush_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { position: 'DEF' },
              pick: 'LOWEST_DEF',
              count: 1,
            },
          },
        ],
      },
    ],
  },
  book_of_eclipse: {
    id: 'book_of_eclipse',
    name: 'Book of Eclipse',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Chuyển toàn bộ quái trên sân về thế DEF úp. Đối thủ rút 1 lá.',
    effects: [
      {
        id: 'boe_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'CHANGE_POS',
            selector: { ref: 'ALL', side: 'BOTH', zone: 'MONSTERS' },
            position: 'DEF',
            faceDown: true,
          },
          { op: 'DRAW', player: 'OPP', amount: 1 },
        ],
      },
    ],
  },
  hey_trunade: {
    id: 'hey_trunade',
    name: 'Hey, Trunade!',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    limit: 'LIMITED',
    desc: 'Đưa toàn bộ lá Phép/Bẫy đang úp của đối thủ về lại tay.',
    effects: [
      {
        id: 'hey_trunade_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'BOUNCE_TO_HAND',
            selector: {
              ref: 'ALL',
              side: 'OPP',
              zone: 'SPELL_TRAP',
              filter: { face: 'FACE_DOWN' },
            },
          },
        ],
      },
    ],
  },
  twister: {
    id: 'twister',
    name: 'Twister',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Trả 500 LP: Phá hủy ngẫu nhiên 1 lá Phép/Bẫy đang ngửa của đối thủ.',
    effects: [
      {
        id: 'twister_eff',
        trigger: 'ON_ACTIVATE',
        cost: { type: 'PAY_LP', amount: 500 },
        actions: [
          {
            op: 'DESTROY',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'SPELL_TRAP',
              filter: { face: 'FACE_UP' },
              pick: 'RANDOM',
              count: 1,
            },
          },
        ],
      },
    ],
  },
  stop_defense: {
    id: 'stop_defense',
    name: 'Stop Defense',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Chuyển 1 quái DEF của đối thủ (ưu tiên DEF thấp nhất) sang thế ATK.',
    effects: [
      {
        id: 'stop_defense_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'CHANGE_POS',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { position: 'DEF' },
              pick: 'LOWEST_DEF',
              count: 1,
            },
            position: 'ATK',
          },
        ],
      },
    ],
  },
  block_attack: {
    id: 'block_attack',
    name: 'Block Attack',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Chuyển 1 quái ATK mạnh nhất của đối thủ sang thế DEF.',
    effects: [
      {
        id: 'block_attack_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'CHANGE_POS',
            selector: {
              ref: 'AUTO',
              side: 'OPP',
              zone: 'MONSTERS',
              filter: { position: 'ATK' },
              pick: 'HIGHEST_ATK',
              count: 1,
            },
            position: 'DEF',
          },
        ],
      },
    ],
  },

  // ===== C. BURN / HEAL / CONTINUOUS & FIELD SPELLS (10) =====
  goblin_thief: {
    id: 'goblin_thief',
    name: 'Goblin Thief',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Gây 500 sát thương lên LP đối thủ và hồi 500 LP cho bạn.',
    effects: [
      {
        id: 'goblin_thief_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          { op: 'DAMAGE', player: 'OPP', amount: 500 },
          { op: 'HEAL', player: 'SELF', amount: 500 },
        ],
      },
    ],
  },
  tremendous_fire: {
    id: 'tremendous_fire',
    name: 'Tremendous Fire',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Gây 1000 sát thương lên LP đối thủ và 500 sát thương lên LP của bạn.',
    effects: [
      {
        id: 'tremendous_fire_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          { op: 'DAMAGE', player: 'OPP', amount: 1000 },
          { op: 'DAMAGE', player: 'SELF', amount: 500 },
        ],
      },
    ],
  },
  dian_keto_the_cure_master: {
    id: 'dian_keto_the_cure_master',
    name: 'Dian Keto the Cure Master',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Hồi 1000 LP cho bản thân.',
    effects: [
      {
        id: 'dian_keto_eff',
        trigger: 'ON_ACTIVATE',
        actions: [{ op: 'HEAL', player: 'SELF', amount: 1000 }],
      },
    ],
  },
  soul_release: {
    id: 'soul_release',
    name: 'Soul Release',
    kind: 'SPELL',
    spellKind: 'NORMAL',
    desc: 'Trục xuất ngẫu nhiên tối đa 2 lá từ Mộ bài đối thủ.',
    effects: [
      {
        id: 'soul_release_eff',
        trigger: 'ON_ACTIVATE',
        actions: [
          {
            op: 'BANISH',
            selector: { ref: 'AUTO', side: 'OPP', zone: 'GRAVEYARD', pick: 'RANDOM', count: 2 },
          },
        ],
      },
    ],
  },
  banner_of_courage: {
    id: 'banner_of_courage',
    name: 'Banner of Courage',
    kind: 'SPELL',
    spellKind: 'CONTINUOUS',
    desc: 'Tất cả quái trên sân của bạn được +200 ATK.',
    continuousMods: [
      { kind: 'STAT_AURA', side: 'SELF', filter: { kind: 'MONSTER' }, atk: 200, def: 0 },
    ],
  },
  solidarity: {
    id: 'solidarity',
    name: 'Solidarity',
    kind: 'SPELL',
    spellKind: 'CONTINUOUS',
    desc: 'Tất cả quái Chiến Binh (WARRIOR) trên sân của bạn được +500 ATK.',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'WARRIOR' },
        atk: 500,
        def: 0,
      },
    ],
  },
  burden_of_the_mighty: {
    id: 'burden_of_the_mighty',
    name: 'Burden of the Mighty',
    kind: 'SPELL',
    spellKind: 'CONTINUOUS',
    desc: 'Tất cả quái trên sân đối thủ bị giảm 300 ATK và 300 DEF.',
    continuousMods: [
      { kind: 'STAT_AURA', side: 'OPP', filter: { kind: 'MONSTER' }, atk: -300, def: -300 },
    ],
  },
  mound_of_the_bound_creator: {
    id: 'mound_of_the_bound_creator',
    name: 'Mound of the Bound Creator',
    kind: 'SPELL',
    spellKind: 'FIELD',
    desc: 'Quái cấp 8 trở lên của bạn được +300 ATK/+300 DEF và không thể bị phá hủy bởi hiệu ứng.',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', levelMin: 8 },
        atk: 300,
        def: 300,
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', levelMin: 8 },
        keyword: 'CANNOT_BE_DESTROYED_EFFECT',
      },
    ],
  },
  magical_citadel_of_endymion: {
    id: 'magical_citadel_of_endymion',
    name: 'Magical Citadel of Endymion',
    kind: 'SPELL',
    spellKind: 'FIELD',
    desc: 'Quái Pháp Sư (SPELLCASTER) của bạn được +300 ATK/+300 DEF và sát thương xuyên thủ (Piercing).',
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
        keyword: 'PIERCING',
      },
    ],
  },
  gauntlet_arena: {
    id: 'gauntlet_arena',
    name: 'Gauntlet Arena',
    kind: 'SPELL',
    spellKind: 'FIELD',
    desc: 'Quái Chiến Binh (WARRIOR) của bạn được +300 ATK/+200 DEF và sát thương xuyên thủ (Piercing).',
    continuousMods: [
      {
        kind: 'STAT_AURA',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'WARRIOR' },
        atk: 300,
        def: 200,
      },
      {
        kind: 'KEYWORD',
        side: 'SELF',
        filter: { kind: 'MONSTER', monsterType: 'WARRIOR' },
        keyword: 'PIERCING',
      },
    ],
  },

  // ===== D. TRAPS (8) =====
  floodgate_trap_hole: {
    id: 'floodgate_trap_hole',
    name: 'Floodgate Trap Hole',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    desc: 'Khi đối thủ triệu hồi quái: Chuyển quái đó sang thế Phòng thủ úp (DEF).',
    effects: [
      {
        id: 'floodgate_th_eff',
        trigger: 'ON_OPP_SUMMON',
        actions: [
          {
            op: 'CHANGE_POS',
            selector: { ref: 'TRIGGER_CARD' },
            position: 'DEF',
            faceDown: true,
          },
        ],
      },
    ],
  },
  void_trap_hole: {
    id: 'void_trap_hole',
    name: 'Void Trap Hole',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    desc: 'Khi đối thủ triệu hồi quái có ATK từ 2000 trở lên: Phá hủy quái đó.',
    effects: [
      {
        id: 'void_th_eff',
        trigger: 'ON_OPP_SUMMON',
        conditions: [{ type: 'SUMMONED_ATK_GTE', value: 2000 }],
        actions: [{ op: 'DESTROY', selector: { ref: 'TRIGGER_CARD' } }],
      },
    ],
  },
  traphole_of_spikes: {
    id: 'traphole_of_spikes',
    name: 'Trap Hole of Spikes',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    desc: 'Khi đối thủ triệu hồi quái có ATK từ 1500 trở lên: Phá hủy quái đó và gây 800 sát thương.',
    effects: [
      {
        id: 'spikes_th_eff',
        trigger: 'ON_OPP_SUMMON',
        conditions: [{ type: 'SUMMONED_ATK_GTE', value: 1500 }],
        actions: [{ op: 'DESTROY', selector: { ref: 'TRIGGER_CARD' }, damagePer: 800 }],
      },
    ],
  },
  network_trap_hole: {
    id: 'network_trap_hole',
    name: 'Network Trap Hole',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    desc: 'Khi đối thủ triệu hồi quái có ATK từ 1800 trở lên: Trục xuất quái đó.',
    effects: [
      {
        id: 'network_th_eff',
        trigger: 'ON_OPP_SUMMON',
        conditions: [{ type: 'SUMMONED_ATK_GTE', value: 1800 }],
        actions: [{ op: 'BANISH', selector: { ref: 'TRIGGER_CARD' } }],
      },
    ],
  },
  time_space_trap_hole: {
    id: 'time_space_trap_hole',
    name: 'Time-Space Trap Hole',
    kind: 'TRAP',
    trapTrigger: 'ON_SUMMON',
    desc: 'Khi đối thủ triệu hồi quái: Trả 1000 LP để xào quái đó về lại Bộ bài.',
    effects: [
      {
        id: 'time_space_th_eff',
        trigger: 'ON_OPP_SUMMON',
        cost: { type: 'PAY_LP', amount: 1000 },
        actions: [{ op: 'SHUFFLE_TO_DECK', selector: { ref: 'TRIGGER_CARD' } }],
      },
    ],
  },
  blazing_mirror_force: {
    id: 'blazing_mirror_force',
    name: 'Blazing Mirror Force',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    desc: 'Khi đối thủ tấn công: Phá hủy các quái đang tấn công, gây 500 sát thương mỗi lá bị phá và 500 lên bạn.',
    effects: [
      {
        id: 'blazing_mf_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          { op: 'DESTROY', selector: { ref: 'ALL_ATTACKERS' }, damagePer: 500 },
          { op: 'DAMAGE', player: 'SELF', amount: 500 },
        ],
      },
    ],
  },
  storming_mirror_force: {
    id: 'storming_mirror_force',
    name: 'Storming Mirror Force',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    desc: 'Khi đối thủ tấn công: Đưa toàn bộ quái đang tấn công về tay đối thủ.',
    effects: [
      {
        id: 'storming_mf_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [{ op: 'BOUNCE_TO_HAND', selector: { ref: 'ALL_ATTACKERS' } }],
      },
    ],
  },
  quaking_mirror_force: {
    id: 'quaking_mirror_force',
    name: 'Quaking Mirror Force',
    kind: 'TRAP',
    trapTrigger: 'ON_ATTACK',
    desc: 'Khi đối thủ tấn công: Chuyển toàn bộ quái đang tấn công sang thế DEF úp.',
    effects: [
      {
        id: 'quaking_mf_eff',
        trigger: 'ON_ATTACK_DECLARED',
        actions: [
          {
            op: 'CHANGE_POS',
            selector: { ref: 'ALL_ATTACKERS' },
            position: 'DEF',
            faceDown: true,
          },
        ],
      },
    ],
  },

  // ===== E. STAPLE / TECH EFFECT MONSTERS (8) =====
  card_trooper: {
    id: 'card_trooper',
    name: 'Card Trooper',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'MACHINE',
    level: 3,
    attack: 400,
    defense: 400,
    desc: 'Mỗi lượt 1 lần: Đẩy 3 lá đầu Bộ bài vào Mộ để tăng 1500 ATK đến hết lượt.',
    effects: [
      {
        id: 'card_trooper_eff',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        actions: [
          { op: 'MILL', player: 'SELF', amount: 3 },
          { op: 'MOD_STATS', selector: { ref: 'SELF' }, atk: 1500, def: 0, duration: 'END_OF_TURN' },
        ],
      },
    ],
  },
  armageddon_knight: {
    id: 'armageddon_knight',
    name: 'Armageddon Knight',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'WARRIOR',
    level: 4,
    attack: 1400,
    defense: 1200,
    limit: 'LIMITED',
    desc: 'Khi triệu hồi thường: Đẩy 2 lá đầu Bộ bài vào Mộ.',
    effects: [
      {
        id: 'armageddon_knight_eff',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [{ op: 'MILL', player: 'SELF', amount: 2 }],
      },
    ],
  },
  goblindbergh: {
    id: 'goblindbergh',
    name: 'Goblindbergh',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'WARRIOR',
    level: 4,
    attack: 1400,
    defense: 0,
    desc: 'Khi triệu hồi thường: Triệu hồi Đặc biệt 1 quái cấp 4 trở xuống từ tay ở thế ATK.',
    effects: [
      {
        id: 'goblindbergh_eff',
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
  elemental_hero_stratos: {
    id: 'elemental_hero_stratos',
    name: 'Elemental HERO Stratos',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'WIND',
    monsterType: 'WARRIOR',
    level: 4,
    attack: 1800,
    defense: 300,
    limit: 'LIMITED',
    desc: 'Khi triệu hồi thường: Tìm 1 quái Chiến Binh (WARRIOR) cấp 4 trở xuống từ Bộ bài lên tay.',
    effects: [
      {
        id: 'stratos_eff',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          {
            op: 'SEARCH_TO_HAND',
            filter: { kind: 'MONSTER', monsterType: 'WARRIOR', levelMax: 4 },
            amount: 1,
            shuffle: true,
          },
        ],
      },
    ],
  },
  snipe_hunter: {
    id: 'snipe_hunter',
    name: 'Snipe Hunter',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'FIEND',
    level: 4,
    attack: 1500,
    defense: 600,
    desc: 'Mỗi lượt 1 lần, bỏ 1 lá trên tay: Phá hủy 1 quái ATK cao nhất trên sân đối thủ.',
    effects: [
      {
        id: 'snipe_hunter_eff',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1 },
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
  summoner_monk: {
    id: 'summoner_monk',
    name: 'Summoner Monk',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    level: 4,
    attack: 800,
    defense: 1600,
    limit: 'SEMI',
    desc: 'Mỗi lượt 1 lần, bỏ 1 lá Phép trên tay: Triệu hồi Đặc biệt 1 quái cấp 4 từ Bộ bài.',
    effects: [
      {
        id: 'summoner_monk_eff',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'DISCARD', amount: 1, filter: { kind: 'SPELL' } },
        actions: [
          {
            op: 'SPECIAL_SUMMON',
            from: 'DECK',
            filter: { kind: 'MONSTER', levelMin: 4, levelMax: 4 },
            pick: 'CHOSEN',
            position: 'ATK',
          },
        ],
      },
    ],
  },
  mathematician: {
    id: 'mathematician',
    name: 'Mathematician',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'EARTH',
    monsterType: 'SPELLCASTER',
    level: 3,
    attack: 1500,
    defense: 500,
    desc: 'Khi triệu hồi thường: Đẩy 2 lá đầu Bộ bài vào Mộ, sau đó rút 1 lá.',
    effects: [
      {
        id: 'mathematician_eff',
        trigger: 'ON_NORMAL_SUMMON',
        oncePerTurn: 'HARD',
        actions: [
          { op: 'MILL', player: 'SELF', amount: 2 },
          { op: 'DRAW', player: 'SELF', amount: 1 },
        ],
      },
    ],
  },
  chaos_sorcerer: {
    id: 'chaos_sorcerer',
    name: 'Chaos Sorcerer',
    kind: 'MONSTER',
    monsterFrame: 'EFFECT',
    attribute: 'DARK',
    monsterType: 'SPELLCASTER',
    level: 6,
    attack: 2300,
    defense: 2000,
    limit: 'LIMITED',
    desc: 'Mỗi lượt 1 lần, trục xuất 1 lá từ Mộ của bạn: Trục xuất 1 quái ngửa ATK cao nhất của đối thủ.',
    effects: [
      {
        id: 'chaos_sorcerer_eff',
        trigger: 'IGNITION',
        oncePerTurn: 'SOFT',
        cost: { type: 'BANISH_FROM_GY', amount: 1 },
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
};