# Scorecard — Bead 33 — prove the `stale` toast (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-32-stale-toast`. Own server
`:3811`; the live `:3702` and preview `:3703` were never touched. **Not merged**
— the behaviour is still not demonstrated.

## What I tried

Drive a match to `gameover` deterministically: `createRoom {size:1, lives:1,
botLevel:'veteran', world:'cinder'}` + one `addBot`, then **pass every turn** so
the bot KO's the client, then fire once after `gameover` and capture the `stale`.

**It did not reach `gameover`** in 45 s (`over=false`) — the bot's shots do not
reliably land on a passing client inside that window, so the match never ended
and the `stale` report was never exercised. The bead's criterion is not met.

## What is established

- The **server** side is proven and merged (bead 31, PR #70, sha
  `c8f5e62d1c433c3e7d79bd9d5b28fcdf6cfca021`): `handleAction()` sends
  `{t:'stale', msg}` when there is no live match or the match is over.
- The **client** line (`case 'stale': toast(m.msg)`) is in place on
  `feat/ck-32-stale-toast` but **unproven** — no capture, no assertion.

## Decisions taken

1. **Do not merge an unproven change.** The guard is the guard.
2. **Do not weaken the test** to manufacture a pass.

## Merge

- PR: not opened. The change stays on `feat/ck-32-stale-toast` (pushed).
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 34 is written as the continuation.
- Next: reach `gameover` deterministically — the cheapest reliable way is a room
  where the client's own shots end it is not available, so instead assert the
  report at the protocol level: send an action with **no match at all** (before
  `startMatch`), which takes the `!room?.match` branch and must produce `stale`.
  That proves the report without needing a KO.
