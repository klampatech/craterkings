# Playtest report — the twelve characters

Bead 24. Each character driven through its whole hand — `s1`, `s2`, its super
shot and six loadout items — by `test/playtest-matrix.mjs` against a live server
(120/120 checks, 3/3 runs). The matrix proves each action **resolves**, carries
its own event signature and decrements its ammo; what follows is what each
character *feels* like, which is the question the lane actually cares about:
**would a player pick this one for a reason?**

Verdict key: **defines it** = the hand cannot be played like any other;
**generic** = it works, but any character could.

---

### Colonel Brickhaus — Armor · 1150 HP · "Heavy hands, heavy hitters"
**Hammerfall Salvo** (three giant shells in a spread, wide craters). The slowest
frame in the game with the biggest single-hit numbers: you win by choosing one
spot and committing, not by trading. His three shots are *not* generic — the
spread is the whole identity, and the 1150 HP means a missed turn is survivable.
**Verdict: defines it.** Finding: none — the matrix shows every shell resolving
with `boom` + `terr` and the ammo decrementing.

### Mirelle Vance — Mage · 760 HP · "Safe starter"
**Prism Beam** (precise laser, ×2 vs Shield class). The lowest HP in the game,
so she is the character you lose *to* — her value is the shield-cracking laser
and the nine-item normal pool. Plays like a glass cannon that rewards a clean
read. **Verdict: defines it** (the ×2-vs-Shield rule changes target choice).
Finding: none.

### Skitter Vex — Nak · 900 HP · "Strikes from below"
**Undermine** (the shell burrows along the surface and erupts at the power
point). Burrowing is the one mechanic here that changes *where* you aim rather
than how hard you hit, and `tunnelDrill`/`burrowFerrets` in the pool reinforce
it. **Verdict: defines it.** Finding: none — `tunnelDrill` and `burrowFerrets`
both resolved with their own signatures.

### Trixabelle "Trix" Hornsby — Trico · 1300 HP · "Thick hide"
**Triple Horn Volley** (three shells; brutal on a clean triple). The tankiest
frame, and the volley is a *risk* shot: three shells means three chances to
connect, which suits a player who can afford to miss. **Verdict: defines it.**
Finding: none.

### Timber Tallulah — Bigfoot · 1100 HP · "Wide spread, long-range firepower"
**Pod Salvo** (nine missiles in a fan). Nine projectiles is the loudest hand in
the game and the `aim [18,40]` band is the tightest — Timber is a *zone*
character: you saturate an area rather than snipe. **Verdict: defines it.**
Finding: none.

### Kestrel Dune — Boomer · 810 HP · "Fast, elusive"
**Razor Return** (the boomerang grows blades mid-flight for a far bigger hit).
The `aim [10,90]` band is the widest in the game, which is the point: Kestrel is
the character you can *improvise* with. Her weakness is 810 HP — she trades
map control for survivability. **Verdict: defines it.** Finding: none.

### Marlo Tick — Raon Launcher · 1000 HP · "Tinker's magnet"
**Swarm Pop** (the shell bursts into three homing mine-bots). Marlo is the
utility character: `pulseMagnet`, `seekerRocket`, `woolWalker` and `skyWool` all
resolve, and his damage comes from *things that move* rather than from the shot.
**Verdict: defines it** — but only for a player who likes gadgets; a player who
wants big numbers will pick Colonel. Finding: none.

### Voltaire Okoro — Lightning · 800 HP · "Capacitor"
**Stormcall** (radial lightning, more damage at the outer edge). Electric hits
fuel his shield, so his loop is *hit → shield → hit again*: the most
self-reinforcing character in the game, and the most fragile (800 HP). The
outer-edge bonus means distance is a resource. **Verdict: defines it.**
Finding: none — `shockProd`, `blink` and `bridgePlank` all resolved with distinct
signatures.

### Magna Juno — JD · 1000 HP · "Polarity"
**Repulsor Blast** (a large radial that shoves everything away). Polarity makes
*position* the stat: shots near a ledge gain knockback, so Juno plays the
terrain edge. This is the mechanic bead 13z had to fix (the ledge test read the
carved ground, so the bonus was permanently on) — it is now genuinely
positional. **Verdict: defines it.** Finding: none.

### Orbit-7 "Ori" — A.Sate · 900 HP · "Uplink"
**Kill-Sat Beam** (a sustained beam from orbit). Ori marks targets, which is
information rather than damage — the most "team" character here. In a 1v1 the
marking is weaker than a bigger shell, so Ori is the character whose value depends
on having something to mark. **Verdict: partially defines it** — flagged as the
weakest identity in the roster: in a solo/practice match his uplink has no one
to point at. Filed below.

### Mammoth Mo Rumbleton — Ice · 1250 HP · "Frostbite"
**Glacier Burst** (radial; everything in range gains 2 Frost stacks). Frost
stacks compound (+5 % per stack, cap 5), so Mo is a *slow win*: you stack, then
detonate. Second-tankiest frame, and the only character whose damage grows the
longer the match runs. **Verdict: defines it.** Finding: none.

### Dame Arachne Thorne — Aduka · 950 HP · "Thor Charge"
**Thor's Reckoning** (sky beam on the impact point; scales with Thor Charge).
Each hit empowers the beam, so Arachne is a *rhythm* character — you build, then
cash. Her `spiderlings`/`grappleLine` pool gives her the mobility the others
lack. **Verdict: defines it.** Finding: none.

---

## Findings

| # | Finding | Severity | Disposition |
|---|---|---|---|
| 1 | **Ori's Uplink has no one to mark in a 1v1/practice match** — his identity is information for a team, and the matrix drives him solo, so his hand plays like a generic 900 HP character with a beam. | Low (design) | **Filed** as CK-035 in `docs/BACKLOG.md` — not fixed here, because "fixing" it means giving Ori a solo-relevant identity, which is a design change the lane should decide, not a bug. |
| 2 | The matrix's printed event signatures vary between runs (the bot's own shots and the random match seed change the mix). The **pass/fail result is identical** (120/120, 3/3 runs); the assertions do not depend on the seed. | Informational | Recorded here; not a defect. |

No action failed to resolve, no `error` was returned, every item's ammo
decremented, and every character's super shot fired. **The matrix is green.**

## What the matrix does *not* prove

It proves the protocol and the ammo economy. It does not prove the game is
*fun* — that is the twelve paragraphs above, and the one ticket filed.