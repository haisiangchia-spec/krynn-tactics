# Dark Deity fidelity register

## Accepted discrepancies

### Grave Wounds (approved)
Original design retained: defeated allies return next chapter with permanent stat loss. Exact original damage-type mapping is unavailable. Krynn Tactics deliberately uses this substitute:

| Damage type | Stat |
|---|---|
| Slashing | STR |
| Cleaving | DEF |
| Piercing | Max HP |
| Bludgeoning | DEX |
| Projectile | SPD |
| Force / Arcane | MAS |
| Fire | FOR |
| Lightning | MAG |
| Radiant | LCK |

Each wound removes 10% of the current stat, rounded to nearest integer, minimum one point when above the stat floor. Max HP floor is 1; other stats floor is 0. Repeated wounds compound; future growth and boosters remain normal. Recovery restores HP, not lost stats. Existing historical wounds without stat penalties remain unchanged (no migration). Unknown damage types are recorded without a penalty. The mapping, stacking and rounding are accepted discrepancies, not verified original-game rules.

### Numerical approximations (approved to retain)
- Mastery: retain current community-derived damage equation and integer rounding; exact final-version coefficients are not independently verified.
- XP: retain equal-level combat/kill/utility awards 15/35/10, relative-level exponential multipliers 2 below zero and 1.35 above zero, delta cap ±12 and award cap 1–100. These are implementation choices, not verified original coefficients.
- Unverified food prices: retain 60–100 HP prices 480/560/640/720/800 and percentage-heal prices 480/960/1200 for 40/80/100%. Retain 50% resale.

### Class passive coefficients (approved approximations)
- Measured Strike: rounded bonus damage = max(0, Speed) × effective defence / 200.
- Sharpened Will: +0.5 × Mastery to Accuracy.
- Warded Armor: adjacent allies receive +25% healing after magical damage; on enemy phase, ward persists through the next player phase so it can be used. Duration convention is an implementation decision.
- Savior's Grace: +25% healing received for three turns.
- Eye of the Storm: 35% activation, guaranteed hit and +25 critical points.

## Still provisional (not yet approved as discrepancies)
- Remaining class range and passive coefficient discrepancies.
- Sandbox rewards and shop availability.
- Scenario layouts and enemy progression.

## Passive audit reference notes
Original Dark Deity (not sequel): https://darkdeity.wiki.gg/wiki/Healing and https://darkdeity.wiki.gg/wiki/Abilities; community class guide https://adventurerulez.wordpress.com/2022/06/01/dark-deity-class-guide-aptitudes-and-skills/.
These describe Sharpened Will, Warded Armor and Savior's Grace qualitatively without specifying all numerical coefficients. Preserve distinction between implemented and independently verified effects.
