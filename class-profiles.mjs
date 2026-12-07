// Growth order: HP STR MAG DEF FOR DEX MAS SPD LCK. Cleric table has conflicting alternate values in source.
export const profiles={
  "fighter": {
    "type": "slashing",
    "armor": "plate",
    "magical": false,
    "mov": 5,
    "minRange": 1,
    "range": 1,
    "growth": [
      45,
      30,
      0,
      30,
      10,
      30,
      25,
      25,
      15
    ]
  },
  "ranger": {
    "type": "projectile",
    "armor": "mail",
    "magical": false,
    "mov": 6,
    "minRange": 2,
    "range": 2,
    "growth": [
      45,
      40,
      5,
      25,
      25,
      25,
      25,
      25,
      25
    ]
  },
  "rogue": {
    "type": "piercing",
    "armor": "leather",
    "magical": false,
    "mov": 5,
    "minRange": 1,
    "range": 1,
    "growth": [
      25,
      20,
      0,
      15,
      30,
      35,
      30,
      25,
      35
    ]
  },
  "wizard": {
    "type": "force",
    "armor": "robes",
    "magical": true,
    "mov": 5,
    "minRange": 1,
    "range": 2,
    "growth": [
      30,
      0,
      40,
      15,
      30,
      25,
      25,
      25,
      25
    ]
  },
  "cleric": {
    "type": "bludgeoning",
    "armor": "plate",
    "magical": false,
    "mov": 5,
    "minRange": 1,
    "range": 1,
    "growth": [
      35,
      30,
      30,
      25,
      15,
      25,
      20,
      10,
      30
    ]
  },
  "bard": {
    "type": "piercing",
    "armor": "mail",
    "magical": false,
    "mov": 5,
    "minRange": 1,
    "range": 1,
    "growth": [
      25,
      40,
      40,
      15,
      15,
      30,
      25,
      30,
      25
    ]
  }
};
