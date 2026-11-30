// Where each vehicle's model comes from and how it is made ready (see build_cars.mjs).
// `uid` is the model's id on Sketchfab (its page: https://sketchfab.com/3d-models/<uid>), all CC BY 4.0.
// `key` is the paint's own colour where paint and trim share one picture.
const TYRE = [0.015, 0.015, 0.016];
export const CARS = {
  ghost: {
    uid: '1f614e803fc24946b83bdc2dd9926d62', by: 'kurojishi', plainWheels: true, far: 4000, length: 5.4, tris: 30000,
    mats: [
      { m: /primary_paint|secondary_paint/, paint: true, colour: [1, 1, 1] }, { m: /windshield|glass/, glass: true },
      { m: /^rim|chrome/, colour: [0.75, 0.76, 0.78], metal: 1, rough: 0.15 }, { m: /wheel_rubber/, colour: TYRE, metal: 0, rough: 0.9 },
      { m: /int_blocking|ext_matte/, colour: [0.02, 0.02, 0.02], metal: 0, rough: 0.8 }, { m: /ext_gloss/, colour: TYRE, metal: 0, rough: 0.3 },
    ],
  },
  luxury_sedan: {
    uid: '8095e37cc664438d9e0995481280da97', by: 'sipanbareyan', plainWheels: true, far: 3000, length: 5.25, tris: 30000,
    mats: [{ m: /^Carpaint/, paint: true }, { m: /Material\.011|Headlight_glass/, glass: true }, { m: /Tires/, colour: TYRE, rough: 0.9 }],
  },
  gwagon: {
    uid: '1a2a52b16cad4e618af347461817895c', by: 'Lexyc16', length: 4.7,
    mats: [{ m: /Material\.001$/, paint: true }, { m: /Material\.004|Material\.005/, glass: true }, { m: /Material\.007/, colour: TYRE, rough: 0.9 }],
  },
  range_rover: { uid: 'e0bb09118ab84fe0a0530bd0df2fd74a', by: 'minghau', length: 4.37, far: 3600, tris: 26000, tex: 1024, drop: /13_-_Default/, mats: [{ m: /^Glass/, glass: true }] },
  aventador: { uid: 'a2c10ae26f2248dc8e87c3249d1a6885', by: 'Hackpur', length: 4.84, tex: 1024, key: [0.9, 0.5, 0.05], mats: [{ m: /glass/, glass: true }, { m: /base/, metal: 0.1, rough: 0.35 }] },
  chiron: {
    uid: '0ee4c65face949efa4500deb17c79150', by: 'andikapratamaw', plainWheels: true, far: 3000, length: 4.47, tris: 28000,
    mats: [{ m: /M_Metalic_Orange/, paint: true }, { m: /Glass_Hitam|Cermin/, glass: true }, { m: /M_Grey_Chrome/, colour: [0.6, 0.6, 0.62], metal: 1, rough: 0.2 }],
  },
  porsche_911: {
    uid: 'de1ffd344c41481892511f7fd332c136', by: 'Lexyc16', plainWheels: true, far: 3000, length: 4.29,
    mats: [{ m: /Material.001$/, paint: true }, { m: /Material\.013|Material\.016|Material\.010|Material\.014/, glass: true }, { m: /Material\.008/, colour: TYRE, rough: 0.9 }],
  },
  cullinan: { uid: '61f16a1d5be2403abcdd8fa552f730f7', by: 'newvistudios', length: 5.34, tex: 1024, key: [0.6, 0.01, 0.01], mats: [{ m: /^material_3/, glass: true }, { m: /colored/, metal: 0.3, rough: 0.35 }] },
  accord: { uid: '54c227442c4b42dfbaa25e474ad9d736', by: 'roflowhale', length: 4.88, turn: 180, hubs: {}, whitePaint: true, edge: 0.03, far: 3000, tris: 24000, tex: 1024, error: 0.01 },
  sedan: { uid: 'aab1b90a73f7416890c31a8927cc5038', by: 'danieljorge435', length: 4.4, plainWheels: true, far: 2300, tex: 1024, whitePaint: true, mats: [{ m: /^material$/, glass: true }] },
  hilux: { uid: '87dc5e8d45724fe6b4b68b1f432976fc', by: 'sebodeweb', length: 5.2, turn: 180, plainWheels: true, tex: 1024, mats: [{ m: /^01_-_Default/, glass: true }] },
  danfo: {
    uid: '77c72e749da24942b34cc2d2959d66bf', by: 'dzhusione', length: 4.75, plainWheels: true, far: 1100,
    mats: [{ m: /body/, paint: true, rough: 0.35 }, { m: /_glass/, glass: true }, { m: /redglass/, colour: [0.5, 0.02, 0.02] }, { m: /rubber/, colour: TYRE, rough: 0.9 }, { m: /metal/, colour: [0.35, 0.35, 0.36], metal: 0.6, rough: 0.4 }],
  },
  van: {
    uid: '09d718c9cf72401b8534d265a06a803f', by: 'DanielZhabotinsky', length: 5.3, plainWheels: true, far: 1800, tex: 512, drop: /SHVAN95_HEADLIGHTS/,
    mats: [{ m: /^Body/, paint: true }, { m: /GLASS/, glass: true }],
  },
  bus: {
    uid: '14fe03d792914d51b6c6250b393c44fd', by: 'own.guest', length: 11, turn: 180, plainWheels: true, far: 2200, tex: 1024,
    mats: [{ m: /^glass/, glass: true }, { m: /rezina/, colour: TYRE, rough: 0.9 }],
  },
  keke: {
    uid: 'bb66fedb7b4a4abfa81033342febf6a8', by: 'sagarkalbande', length: 2.75, trike: true, far: 1500, drop: /^Material.001$/,
    mats: [{ m: /^Yellow/, paint: true }, { m: /^Glass/, glass: true }, { m: /^(material|Material|material_10|Material\.004)$/, colour: [0.03, 0.03, 0.032], rough: 0.75 }, { m: /^Black|aisj|BlackVelvet/, colour: [0.02, 0.02, 0.02], rough: 0.8 }, { m: /^Steel/, colour: [0.5, 0.5, 0.52], metal: 0.9, rough: 0.3 }, { m: /^Seat|dabang/, colour: [0.05, 0.05, 0.055], rough: 0.7 }, { m: /^Point/, colour: [0.045, 0.045, 0.05], rough: 0.8 }],
  },
  superbike: {
    uid: '57b48aa4e3e441868123f47a7145fe87', by: '3DHorse', length: 2.05, bike: true, noFar: true, drop: /^Standard_1/, tris: 24000,
    mats: [{ m: /^Main/, paint: true }, { m: /3___Default/, glass: true }, { m: /Crome/, colour: [0.5, 0.5, 0.52], metal: 1, rough: 0.2 }],
  },
  okada: { uid: 'c02dec85ac0541b8ab6dd56098706b50', by: 'milinam2002', length: 2.1, turn: 180, bike: true, noFar: true, tris: 14000, tex: 512 },
};
