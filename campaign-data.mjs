// Mechanical campaign plan; values provisional until full campaign simulation. Narrative lives separately.
export const chapters=[
  {
    "chapter": 1,
    "title": "The Broken Road",
    "map": "training",
    "encounter": null,
    "objective": "rout",
    "enemy": "bandits",
    "level": 1,
    "gold": 550,
    "tokens": [
      2,
      1,
      0,
      0
    ],
    "enemyCount": 4,
    "deployLimit": 4,
    "recruits": [],
    "loot": [
      "heal-20"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 0
  },
  {
    "chapter": 2,
    "title": "Stand at the Ford",
    "map": "river",
    "encounter": null,
    "objective": "defend",
    "enemy": "mercenaries",
    "level": 2,
    "gold": 600,
    "tokens": [
      2,
      1,
      0,
      0
    ],
    "enemyCount": 6,
    "deployLimit": 6,
    "recruits": [
      "b",
      "q"
    ],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 0
  },
  {
    "chapter": 3,
    "title": "Nine Turns to Dawn",
    "map": "forest",
    "encounter": null,
    "objective": "timed-rout",
    "enemy": "baaz",
    "level": 3,
    "gold": 650,
    "tokens": [
      2,
      1,
      0,
      0
    ],
    "enemyCount": 7,
    "deployLimit": 6,
    "recruits": [],
    "loot": [
      "orion"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 1
  },
  {
    "chapter": 4,
    "title": "The Captive Witnesses",
    "map": "forest",
    "encounter": "liberation",
    "objective": null,
    "enemy": "kapak",
    "level": 4,
    "gold": 700,
    "tokens": [
      2,
      1,
      0,
      0
    ],
    "enemyCount": 8,
    "deployLimit": 7,
    "recruits": [
      "mountain-sentinel"
    ],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 1
  },
  {
    "chapter": 5,
    "title": "Gates of Lost Istar",
    "map": "pass",
    "encounter": null,
    "objective": "boss",
    "enemy": "cultists",
    "level": 5,
    "gold": 750,
    "tokens": [
      2,
      1,
      0,
      0
    ],
    "enemyCount": 8,
    "deployLimit": 7,
    "recruits": [
      "gnome-artificer"
    ],
    "loot": [
      "huss"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 1
  },
  {
    "chapter": 6,
    "title": "The Hidden Garrison",
    "map": "fortress",
    "encounter": null,
    "objective": "rout",
    "enemy": "bozak",
    "level": 7,
    "gold": 800,
    "tokens": [
      2,
      1,
      0,
      0
    ],
    "enemyCount": 9,
    "deployLimit": 8,
    "recruits": [],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 1
  },
  {
    "chapter": 7,
    "title": "Water for the Living",
    "map": "river",
    "encounter": "aqueduct",
    "objective": null,
    "enemy": "kapak",
    "level": 8,
    "gold": 850,
    "tokens": [
      2,
      1,
      0,
      0
    ],
    "enemyCount": 9,
    "deployLimit": 8,
    "recruits": [],
    "loot": [
      "ellis"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 1
  },
  {
    "chapter": 8,
    "title": "The Ashen Host",
    "map": "forest",
    "encounter": null,
    "objective": "quota",
    "enemy": "baaz",
    "level": 9,
    "gold": 900,
    "tokens": [
      2,
      2,
      1,
      0
    ],
    "enemyCount": 12,
    "deployLimit": 8,
    "recruits": [
      "elven-scout"
    ],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 1
  },
  {
    "chapter": 9,
    "title": "Four Roads to Vingaard",
    "map": "forest",
    "encounter": null,
    "objective": "boss",
    "enemy": "mercenaries",
    "level": 10,
    "gold": 950,
    "tokens": [
      2,
      2,
      1,
      0
    ],
    "enemyCount": 12,
    "deployLimit": 9,
    "recruits": [],
    "loot": [
      "boost-2"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 1
  },
  {
    "chapter": 10,
    "title": "The Long Watch",
    "map": "river",
    "encounter": null,
    "objective": "defend",
    "enemy": "bozak",
    "level": 11,
    "gold": 1000,
    "tokens": [
      2,
      2,
      1,
      0
    ],
    "enemyCount": 12,
    "deployLimit": 9,
    "recruits": [
      "hill-dwarf-warden"
    ],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": false,
    "draconianBudget": 2
  },
  {
    "chapter": 11,
    "title": "The Black Banner",
    "map": "fortress",
    "encounter": null,
    "objective": "rout",
    "enemy": "kapak",
    "level": 13,
    "gold": 1050,
    "tokens": [
      2,
      2,
      1,
      0
    ],
    "enemyCount": 14,
    "deployLimit": 10,
    "recruits": [],
    "loot": [
      "jahno"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 12,
    "title": "Across the Blood Sea",
    "map": "river",
    "encounter": "ship",
    "objective": null,
    "enemy": "spirits",
    "level": 14,
    "gold": 1100,
    "tokens": [
      2,
      2,
      1,
      0
    ],
    "enemyCount": 12,
    "deployLimit": 10,
    "recruits": [
      "minotaur-captain"
    ],
    "loot": [
      "ylmar"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 13,
    "title": "Out of the Mists",
    "map": "pass",
    "encounter": null,
    "objective": "escape-one",
    "enemy": "undead",
    "level": 15,
    "gold": 1150,
    "tokens": [
      2,
      2,
      1,
      0
    ],
    "enemyCount": 14,
    "deployLimit": 10,
    "recruits": [
      "kender-guide"
    ],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 14,
    "title": "The Relic Below",
    "map": "forest",
    "encounter": "relic",
    "objective": null,
    "enemy": "undead",
    "level": 16,
    "gold": 1200,
    "tokens": [
      2,
      2,
      1,
      0
    ],
    "enemyCount": 14,
    "deployLimit": 10,
    "recruits": [],
    "loot": [
      "aethe"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 15,
    "title": "Trial of Reflections",
    "map": "forest",
    "encounter": "mirror",
    "objective": null,
    "enemy": "reflections",
    "level": 17,
    "gold": 1250,
    "tokens": [
      2,
      2,
      1,
      0
    ],
    "enemyCount": 0,
    "deployLimit": 10,
    "recruits": [],
    "loot": [
      "ylandra"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 16,
    "title": "The Fivefold Shadow",
    "map": "forest",
    "encounter": "aspect",
    "objective": null,
    "enemy": "manifestation",
    "level": 19,
    "gold": 1300,
    "tokens": [
      2,
      2,
      2,
      1
    ],
    "enemyCount": 5,
    "deployLimit": 10,
    "recruits": [],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 17,
    "title": "Chains Beneath the Keep",
    "map": "forest",
    "encounter": "liberation",
    "objective": null,
    "enemy": "sivak",
    "level": 20,
    "gold": 1350,
    "tokens": [
      2,
      2,
      2,
      1
    ],
    "enemyCount": 14,
    "deployLimit": 11,
    "recruits": [
      "silvanesti-mage"
    ],
    "loot": [
      "samaran"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 18,
    "title": "The Silver Envoy",
    "map": "forest",
    "encounter": "reach",
    "objective": null,
    "enemy": "sivak",
    "level": 21,
    "gold": 1400,
    "tokens": [
      2,
      2,
      2,
      1
    ],
    "enemyCount": 14,
    "deployLimit": 11,
    "recruits": [
      "silver-envoy"
    ],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 19,
    "title": "The Flight from the Keep",
    "map": "river",
    "encounter": null,
    "objective": "escape-all",
    "enemy": "dragon",
    "level": 22,
    "gold": 1450,
    "tokens": [
      2,
      2,
      2,
      1
    ],
    "enemyCount": 12,
    "deployLimit": 11,
    "recruits": [],
    "loot": [
      "prisbel"
    ],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 2
  },
  {
    "chapter": 20,
    "title": "The Covenant Sanctuary",
    "map": "forest",
    "encounter": "ritual",
    "objective": null,
    "enemy": "cultists",
    "level": 23,
    "gold": 1500,
    "tokens": [
      2,
      2,
      2,
      1
    ],
    "enemyCount": 12,
    "deployLimit": 12,
    "recruits": [],
    "loot": [],
    "dragonlances": [],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 3
  },
  {
    "chapter": 21,
    "title": "The Red Wyrm",
    "map": "forest",
    "encounter": "dragon",
    "objective": null,
    "enemy": "dragon",
    "level": 25,
    "gold": 1550,
    "tokens": [
      2,
      2,
      2,
      1
    ],
    "enemyCount": 10,
    "deployLimit": 12,
    "recruits": [],
    "loot": [
      "soleric"
    ],
    "dragonlances": [
      "lesserFoot"
    ],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 3
  },
  {
    "chapter": 22,
    "title": "The Two Crossings",
    "map": "river",
    "encounter": "pincer",
    "objective": null,
    "enemy": "sivak",
    "level": 26,
    "gold": 1600,
    "tokens": [
      2,
      2,
      2,
      1
    ],
    "enemyCount": 12,
    "deployLimit": 12,
    "recruits": [
      "solamnic-veteran"
    ],
    "loot": [],
    "dragonlances": [
      "lesserFoot"
    ],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 3
  },
  {
    "chapter": 23,
    "title": "The Broken Reflections",
    "map": "forest",
    "encounter": "linkedhealers",
    "objective": null,
    "enemy": "aurak",
    "level": 27,
    "gold": 1650,
    "tokens": [
      2,
      2,
      2,
      1
    ],
    "enemyCount": 10,
    "deployLimit": 12,
    "recruits": [],
    "loot": [
      "faine"
    ],
    "dragonlances": [
      "lesserFoot"
    ],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 3
  },
  {
    "chapter": 24,
    "title": "The Gates of the Citadel",
    "map": "forest",
    "encounter": "gateworks",
    "objective": null,
    "enemy": "bozak",
    "level": 28,
    "gold": 1700,
    "tokens": [
      2,
      2,
      2,
      2
    ],
    "enemyCount": 14,
    "deployLimit": 12,
    "recruits": [
      "covenant-healer"
    ],
    "loot": [],
    "dragonlances": [
      "lesserFoot"
    ],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 3
  },
  {
    "chapter": 25,
    "title": "Terms of Submission",
    "map": "fortress",
    "encounter": null,
    "objective": "boss",
    "enemy": "dragonarmy",
    "level": 29,
    "gold": 1750,
    "tokens": [
      2,
      2,
      2,
      2
    ],
    "enemyCount": 14,
    "deployLimit": 12,
    "recruits": [],
    "loot": [
      "boost-0"
    ],
    "dragonlances": [
      "lesserFoot"
    ],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 3
  },
  {
    "chapter": 26,
    "title": "Siege of the Last Seal",
    "map": "forest",
    "encounter": "waves",
    "objective": null,
    "enemy": "aurak",
    "level": 31,
    "gold": 1800,
    "tokens": [
      2,
      2,
      2,
      2
    ],
    "enemyCount": 14,
    "deployLimit": 14,
    "recruits": [
      "dragonarmy-defector"
    ],
    "loot": [],
    "dragonlances": [
      "lesserFoot"
    ],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 3
  },
  {
    "chapter": 27,
    "title": "The Skyward Road",
    "map": "river",
    "encounter": "dragonrider",
    "objective": "boss",
    "enemy": "dragon",
    "level": 32,
    "gold": 1850,
    "tokens": [
      2,
      2,
      2,
      2
    ],
    "enemyCount": 12,
    "deployLimit": 14,
    "recruits": [],
    "loot": [
      "percent-100"
    ],
    "dragonlances": [
      "lesserFoot",
      "lesserMounted"
    ],
    "dragonMount": true,
    "tactics": true,
    "draconianBudget": 3
  },
  {
    "chapter": 28,
    "title": "The Last Command",
    "map": "forest",
    "encounter": "crystals",
    "objective": null,
    "enemy": "cultists",
    "level": 33,
    "gold": 1900,
    "tokens": [
      2,
      2,
      2,
      2
    ],
    "enemyCount": 12,
    "deployLimit": 14,
    "recruits": [],
    "loot": [],
    "dragonlances": [
      "lesserFoot",
      "lesserMounted"
    ],
    "dragonMount": false,
    "tactics": true,
    "draconianBudget": 3
  }
];
