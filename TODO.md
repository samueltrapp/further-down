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
