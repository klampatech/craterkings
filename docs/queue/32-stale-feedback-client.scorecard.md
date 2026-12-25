# Scorecard — Bead 32 — show the `stale` feedback in the client (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-32-stale-toast` off
`origin/main` @ `acd2b1f`. Own server `:3811`; the live `:3702` and preview
`:3703` were never touched. **Not merged** — the change is not proven.

## What changed (one line, unproven)

`client/js/main.js` `handle()` now routes the bead-31 `stale` message into the
**existing** notice channel, next to `error`:

```js
case 'error': toast(m.msg); break;
// bead 31/32: the server now REPORTS a dropped action (no live match / match
// over) instead of silence — show it in the same notice channel.
case 'stale': toast(m.msg); break;
```

`toast()` is the same channel `error` uses (a `.ck-toast` div, 2.6 s), so there
is no new UI surface and no new state.

## What is NOT proven

The assertion I added to `test/playtest-matrix.mjs` — fire a post-`gameover`
action and assert the `stale` report arrives — **times out** (`Error: timeout
stale`), so the behaviour is not demonstrated. A probe driving
`createRoom {lives:1}` + `addBot` never reached `gameover` inside 25 s, so I
could not capture the message sequence that would confirm the client shows it.

**The assertion was reverted** so the branch stays coherent: `test/playtest-matrix.mjs`
is back to its bead-30 state and still passes 120/120. The client one-liner is
left in place but **unproven**, so the PR is not merged.

## Decisions taken

1. **Do not merge an unproven change.** The client line is safe and trivial, but
   "show it" is not demonstrated; the bead's own criterion is not met.
2. **Revert the failing assertion** rather than leave a red test on the branch.

## Merge

- PR: not opened. The change stays on `feat/ck-32-stale-toast` (pushed).
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 33 is written as the continuation.
- Next: drive a match to `gameover` deterministically (a room where the bot KO's
  the client, or fire until a team is out), capture the `stale` message, and
  assert the toast — then merge.
