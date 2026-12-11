# Server Gameplay Audit — TODO

Audit of `src/server/battle`, `src/server/events`, `src/server/meta`, `src/server/menus`,
`src/server/utils`, and `src/shared/utils.ts`. Items are grouped by priority and are
intended to be implemented/validated discretely.

## 🔴 Bugs & security gaps (highest priority)

1. [x] **`randEntry` is broken** (`shared/utils.ts`): `altered: [...arr].splice(index, 1)`
       returns the _removed_ element, not the remaining pool. In `enemyBehavior.ts
pickTargets`, multi-target enemy attacks repeatedly re-pick a 1-item array instead of
       shrinking the candidate pool — enemies can't properly multi-target.
2. [x] **Unvalidated reward redemption** (`rewards.ts takeReward`): only the `blessings`
       branch checks `pending > 0` and queue membership before granting. `armors` /
       `enchantments` / `maneuvers` / `weapons` branches skip both checks — a client can spam
       `char:reward` to grant unlimited/invalid items.
3. [x] **Unvalidated stat allocation** (`rewards.ts takeStats`): accepts `newStats`
       wholesale from the client with no bounds-check against `pending[category]` budget — a
       client can set arbitrary stat values.
4. [ ] **Generic error messages** in `turnValidator.ts` collapse 8 distinct checks into one
       `"Invalid turn"` string — hard to debug/support; add internal reason logging while
       keeping the public message generic. _(deferred)_
5. [x] **Unbounded `meta.games` Map** — no cleanup for abandoned lobbies/games;
       long-running server will leak memory. Fixed via `session` timestamps
       (`createdAt`/`startedAt`/`lastTurnAt`, server-only, stripped before
       `sendGame` emits) and a periodic `cleanupStaleSessions` sweep
       (`server/session/sessionCleanup.ts`): unstarted lobbies idle >10 min
       and started games >2 hours old are evicted. Also added a turn-timeout
       safety net (`core.ts` `scheduleTurnTimeout`) that auto-submits the
       (loadout-exempt) Pass maneuver after 15s (enemy) / 60s (player) of
       inactivity on the current turn.
   - [ ] _(deferred)_ Handle disconnected players (no reconnection/grace
         handling yet - a dropped socket doesn't free up anything beyond
         the existing timeouts).
   - [ ] _(deferred)_ Flag/handle players who repeatedly auto-Pass or
         manually Pass round after round (e.g. kick/replace with AI).
6. [x] **Uncanceled `setTimeout` chains** (`checkNextTurn`, `decideEnemyTurn`) — if a game
       is ever removed, stray timers still fire against stale state.

## 🟡 Readability / decomposition

7. [x] Split `handleTurn` (turnHandler.ts, ~160 lines) into named phase functions
       (pre-action, action-steps, post-action, round-end, battle-end) — currently one long
       function mixing orchestration and branching.
8. [x] Deduplicate `processBleedDamage` / `processBurnDamage` (bleed.ts/burn.ts) into one
       parametrized DoT processor (mitigation calc + scaling differ, structure is identical).
9. [x] Deduplicate `calcBladedMitigation` / `calcElementalMitigation` — both reimplement
       `getModifiedMitigation` (mitigation.ts) for a single fixed damage type instead of
       reusing it.
10. [x] Refactor `applyEffect`'s stack-type `if/else-if` chain (effect.ts) into a strategy
        map, mirroring the cleaner pattern already used in `sideEffects.ts`.
11. [x] Break up `submitPrepare` (preparation.ts, ~150 lines) into validate/apply/transition
        sub-functions.
12. [x] Generalize `takeReward`'s 5-branch copy-pasted logic (filter queue → push →
        randomize) into one generic handler keyed by `rewardType`.
13. [x] Make `TurnLog.steps` non-optional (`string[]` not `string[] | undefined`) — every
        construction site initializes it, so the `messages.steps?.push(...)` optional
        chaining throughout damage/heal/DoT code is unnecessary noise.

## 📁 Directory structure

14. [x] `server/battle` mixes pure calc (damage/mitigation/heal/weaponScaling),
        status-effect subsystems (effect/bleed/burn/sideEffects), orchestration
        (core/turnHandler/turnValidator), AI (enemyBehavior), and setup (generator) — split
        into subfolders (`resolution/`, `status/`, `orchestration/`, `ai/`, `setup/`).
15. [x] `server/meta` (gameManagement.ts) and `server/menus` (lobby.ts) both hold
        lobby-join logic split across two oddly-named folders — consolidate.
16. [x] `initialData.ts` (~300 lines, mostly static data + a 250-line hardcoded
        `prefabSinglePlayer`) belongs in a `data`/`fixtures` folder, not `utils`.

## 🧪 Testing

17. [ ] Only damage/mitigation/turnHandler have tests. Prioritize new tests for
        `effect.ts` (stacking strategies), `rewards.ts` (exploit coverage for #2/#3 above),
        and `enemyBehavior.ts` (would have caught #1).

## ⚖️ Game-design notes (lower priority)

18. [ ] AI targeting/maneuver choice is fully random (`assessTactic` ignores HP/threat,
        already TODO'd).
19. [ ] Turn-order tie-break falls back to string comparison of IDs (deterministic bias)
        rather than random.
20. [ ] No soft caps on evasion/accuracy or floor on speed debt — a character could be
        locked out of turns for several rounds with no safeguard.

## 🧩 Equipables definitions (`shared/definitions` + `types/equipables`)

21. [x] **Deduplicate `sets.ts` boilerplate** — armors/weapons/maneuvers/enchantments/
        blessings/effects each hand-build an identical `[name, obj][]` tuple array → `Map` →
        (optionally) a player-filtered key list. Extract a shared `defineCollection(entries)`
        helper so adding a new entry can't accidentally skip the map/filter step.
        Added `shared/definitions/registry.ts` (`createCollectionMap`/`createTupleMap`/
        `filterByTeam`) and switched every `sets.ts` to it — armor/weapon/maneuver/
        enchantment/blessing entries now register by passing the object array itself
        (the map key is derived from `entry.name`), and `sets.ts` no longer re-types each
        name as a tuple key. Effects still use `createTupleMap` since `EffectType` has no
        `name` field of its own.
22. [x] **Remove triple-duplicated name strings** — each entity's name is typed once in the
        `Player<X>Name`/`Enemy<X>Name` literal arrays (`types/equipables/*.ts`), again in the
        definition object's `name:` field, and again as the tuple key in `sets.ts`. Nothing
        enforces these three stay in sync. Prefer deriving the `*Name` union from the
        `sets.ts` registration (or the collection file's exported `name`s) instead of hand
        duplicating literals, and/or add a test asserting `Array.from(xMap.keys())` matches
        the declared `*Name` union for every category.
        Gave `EffectType` its own `name: EffectName` field (previously the only category
        without one), so `effects/sets.ts` now builds `effectMap` with `createCollectionMap`
        like every other category instead of hand-paired `[name, entry]` tuples — removed
        `createTupleMap` from `registry.ts` as it's now unused. Exported the previously
        file-private `Player<X>Name`/`Enemy<X>Name`/`BlessingName`/`BurdenName`/`FavorName`
        literal arrays (armors/weapons/maneuvers/enchantments/blessings/effects) so they can
        be referenced outside their type file. Added
        `shared/definitions/_tests/nameSync.test.ts`, asserting
        `Array.from(xMap.keys())` matches the declared `*Name` union for every category — this
        immediately caught a real drift: `EnchantmentName` declared `"a thousand cuts"`,
        `"discipline"`, and `"killer instinct"`, none of which were ever implemented anywhere
        in the codebase. Per user direction, removed those 3 stale/unimplemented names from
        the union rather than stubbing them out.
23. [x] **Standardize collection export style** — armors/weapons/maneuvers/curses use named
        exports matching the filename; blessings/effects use `export default`; enchantments
        use named exports with an ad hoc `Ench` suffix (`redFangEnch`, `sharpenTheBladeEnch`)
        to dodge collisions with same-named maneuvers/effects. Pick one convention and resolve
        name collisions consistently (e.g. always suffix by category) rather than per-file.
        All equipables now use named exports matching their entity name (no more
        `export default`, no more `Ench` suffix on enchantments). Since every effect is
        applied by exactly one owning equipable, effect definitions were moved out of
        `effects/collection` and into that owning maneuver/enchantment/blessing file,
        exported with an `Fx` suffix to avoid colliding with the owner's own export (e.g.
        `maneuvers/collection/combustion.ts` now exports both `combustion` and
        `combustionFx`). The two effects with no single owner, `anguish` and `verve`, were
        kept in a new `effects/shared/` folder (plain names, no `Fx` suffix needed) as the
        unified home for effects meant to be triggered by multiple equipables.
        `effects/sets.ts` still assembles the `effectMap` from all these sources, so
        consumers importing `effectMap`/other `*Map`/`*Collection` exports from `sets.ts`
        are unaffected.
24. [ ] **Finish or remove `curses`** — `curses/collection.ts` is entirely commented out, has
        no `sets.ts`/`Map`, and `CurseName`/`CurseType` aren't wired into
        `aggregates.ts SingleRewardType` like every other equipable category.
25. [x] **Extract the repeated `Player<X>Name`/`Enemy<X>Name` union pattern** (armors.ts,
        weapons.ts, maneuvers.ts all redeclare the same "player list + enemy list + union"
        shape) into one shared generic type/array utility.
        Added `types/equipables/teamNames.ts` exporting `defineTeamNames(player, enemy)`,
        a generic helper (using TS 5's `const` type params to keep literal inference) that
        returns `{ player, enemy, all }`. `armors.ts`/`weapons.ts`/`maneuvers.ts` now each
        make one call (e.g. `export const ArmorNames = defineTeamNames([...], [...])`) and
        derive their `*Name` union as `(typeof ArmorNames.all)[number]`, replacing the
        previous per-file pair of const arrays + private type aliases + manual union.
        `nameSync.test.ts` updated to read `ArmorNames.all`/`WeaponNames.all`/
        `ManeuverNames.all` directly instead of spreading two separately-imported arrays.
26. [x] **Centralize recurring DoT/formula shapes** — `combustion`, `lacerate`, and
        `eternalFlame` (effects) share near-identical `flatDamage`/`scalingDamage` +
        passthrough `onApply`/`onRemove` bodies; several enchantments/maneuvers repeat the
        same "flat + scaling-by-mastery" calc pattern inline. Consider a shared
        formula/effect-factory helper to reduce copy-paste risk when tuning numbers.
        Added `effects/effectFactories.ts` with two factories: `createDotEffect(config)`
        builds the full `EffectType` for `combustion`/`lacerate`/`eternalFlame` — each now
        just supplies `special`/`stackType`/`flatDamage`/`scalingDamage`/`tooltip`, since the
        actual DoT math already lives in `burn.ts`/`bleed.ts`/`dot.ts` and `onApply`/
        `onRemove` were identical passthroughs. `createStatDeltaEffect(config)` builds the
        `onApply`/`onRemove` pair for effects that add/subtract a computed magnitude to one
        character stat and reverse it on removal (`headbutt`, `gossamer`, `tall shadow`,
        `sharpenTheBlade`) — callers only supply a `get`/`set` accessor for the stat, which
        character is mutated, the sign, and their own `computeMagnitude` formula. No gameplay
        behavior changes; verified via `tsc`, the existing `vitest` suite (49/49), and eslint.
27. [ ] **Expand test coverage** — only `eternalFlame` (blessing) has tests; the other ~20+
        armor/weapon/maneuver/enchantment/effect/blessing definitions have none, including the
        name/registration-sync checks proposed in #22.
