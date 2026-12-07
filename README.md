# Krynn Tactics

Mechanics-first HTML5 tactical RPG, based on original Dark Deity. Bard replaces Adept. Current build is a playable training battle with six archetype abilities and placeholder sprites.

Run with a local HTTP server or GitHub Pages (main/root). Run tests with `node test.mjs`.

The 54-class naming registry is provisional; promoted class stats and skills remain unaudited. Damage, weight, growth, hit RNG, weapons, healing, AI and battle actions require audit and implementation. Ordinary spells remain unlimited; relationship and terrain extensions are disabled until baseline validation. Added utility magic will use cooldowns. No tabletop spell slots or additional damage categories. Narrative and assets deferred.

Reference URLs are in rules.json. Hit-rate formulas target documented v1.5.

Weapon tables are partially transcribed from https://w.atwiki.jp/dark_deity/pages/19.html . Missing rows use a clearly marked sandbox fallback. Two-roll hit checks currently use the arithmetic mean of two uniform rolls; exact distribution and damage/Mastery still need verification. Upgrades have an engine primitive but no player-facing menu yet.
