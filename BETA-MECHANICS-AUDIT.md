# Mechanical beta release gates
UI styling, artwork and presentation are separate workstreams.

## Evidence
- test.mjs covers 54 classes, 96 promotion combinations, 320 weapon stages, 14 techniques for both factions, equipment, economy, grave wounds, dragons, bonds, strategic choices and 28 synthetic campaign transitions.
- Fixed live campaign validation: https://github.com/haisiangchia-spec/krynn-tactics/actions/runs/48961872458 (pending at audit).
- Chapter 16 at 128% and Chapter 24 dual activation at 100% are accepted; no dedicated difficulty tuning.
- Chapter 17,18,26 targeted configurations within 10–90%; integrated validation pending.

## Release gates
- [ ] Complete fixed campaign validation; correct only material outside-band encounters except accepted 16/24. Verify no missing chapters, errors, or blocked paths.
- [ ] Test chapter retry against original prelaunch state, including wounds, inventory, promotions, rewards and narrative effects. In-session snapshot implemented in prep-ui.mjs and battle-ui.mjs; browser recovery pending.
- [ ] Add automatic recovery checkpoint separate from manual save; validate malformed/older saves, state reference rehydration and recovery after refresh. Do not silently discard existing progress.
- [ ] Verify final victory/ending resolution, choice/bond consequences and completed-campaign persistence. No duplicate rewards or chapter 29.
- [ ] Enforce campaign equipment availability in engine (dragons.mjs equipDragonlance currently checks global ID and spear access but not campaignLances); test mounts and lance compatibility and chapter transitions.
- [ ] Audit omitted narrative decisions at launch and late effects; determine explicit default or required selection consistent with intended story.
- [ ] Smoke-test all six campaign origins, and difficulty presets, plus adverse strategic branches; do not demand identical completion rates across presets.
- [ ] Stress combined effects: mounted footprint and terrain control, chained death effects and shared HP, bond/passive/aspect interactions, simultaneous objective and defeat, promotion at battle end, blocked waves and extraction, wound recovery.
- [ ] Review Chapter 8 quota and remaining material source-fidelity uncertainties (rules.json auditNotes); preserve deliberate adaptations and tested chapter balance.
- [ ] Verify browser gameplay flow and finish a manual campaign playtest sample before release.

## Documentation
README.md and index.html still describe prototype/sandbox-only scope and are stale. Update release documentation when gates pass. No UI styling work required for the above.

## Acceptance
No known progression blocker, reproducible reward exploit, invalid deployment, save loss, or unhandled action error. Standard Hero path completion estimates generally 10–90% with agreed exceptions. Statistical estimates are not guarantees. UI pass follows mechanical sign-off.
