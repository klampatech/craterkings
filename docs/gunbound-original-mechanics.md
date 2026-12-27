# GunBound (original / "Thor's Hammer") — aiming, power, turn order, delay and ballistics

Canonical reference for how the **original GunBound** actually worked, recovered from
the shipped client binary rather than from community wikis. Written for Crater Kings,
which borrows GunBound's mechanics.

**Provenance tiers used throughout:**

| Tag | Meaning |
|---|---|
| **[BINARY]** | Read out of the shipped client's decompilation or its data files |
| **[REWRITE]** | From an independent fidelity reimplementation pinned to that client |
| **[PERIOD]** | From documentation contemporary with the original release |
| **[MODERN]** | From a current wiki, fan site or blog — context, not authority |
| **[INFER]** | My reasoning across sources |

---

## 0. Scope and chronology — read this first

**The question "how did the original 2001 GunBound work?" has no single artefact, because
GunBound in 2001 was not the game with a delay system.**

| Date | Event |
|---|---|
| April 2001 | Softnyx founded **[MODERN]** |
| Nov 2001 | Softnyx ships the **Fortress** mobile series **[MODERN]** |
| 2001–2002 | GunBound **closed beta** — a tank/fortress-style prototype, closer to *Fortress 2* than to the mobile-artillery game **[MODERN]** |
| **28 May 2002** | GunBound **Korean open beta**, branded **"Thor's Hammer"** **[MODERN]** |
| 2003 | International release **[MODERN]** |
| 2003–2006 | The classic client lineage the decompilation covers **[BINARY]** |

The mechanics people call "original GunBound" — the delay economy, per-mobile shot
costs, aim limits, the wind gauge, the true/false angle bands — belong to the
**2002-onward Thor's Hammer ruleset**, and the decompiled client *is* that build. The
**2001 closed beta was a different game** and no artefact of it survives.

So this document describes the ruleset that started in 2002 and shipped internationally
in 2003, and that is what any "GunBound clone" (including Crater Kings) is actually
cloning. No 2001 build was analysed; there is nothing to analyse.

---

## 1. Sources

### [BINARY] — the shipped client

| Artefact | What it gave |
|---|---|
| `github.com/colemancda/GunBound-Decomp` — Ghidra decompile of `GunBound.gme` | Governing functions, struct offsets, and the `characterdata.dat` / `itemdata.dat` field map (`FILEFORMATS.md`) |
| `src/battle/ComputeTurnDelay.c` (0x45d150) | The delay formula and the loadout term |
| `src/battle/CommitTurnDelay.c` (0x45d360) | Same arithmetic, cached on the mobile at `+0xae6c`, validity flag at `+0xae68` |
| `src/battle/SortTurnOrderByDelay.c` | How turn order is derived from the delay array |
| `src/rendering/DrawWindGauge.c` | Wind force range and the per-turn oscillation cycle |
| `FILEFORMATS.md` → `characterdata.dat` | Per-mobile base delay, per-second delay, shot costs, aim limits, force max, gravity |

### [REWRITE] — an independent fidelity implementation pinned to that client

`github.com/guichafy/gunbound-recomp` (a Godot rewrite whose stated goal is to match
the shipped build): `docs/sdd/AIMING_0_12.md`, `CLASSIC_BALLISTICS_0_20.md`,
`BATTLE_FIDELITY_0_20.md`, `BATTLE_RULES_AUDIT.md`, `DECISIONS.md`, plus the data
tables in `scripts/mobiles.gd` and `scripts/classic_mobiles.gd`. This is a **second
derivation from the same binary** — where it agrees with the decompilation, that is
the strongest evidence available short of running the original client.

### [PERIOD] — contemporary documentation

The GunBound GameFAQs / Neoseeker FAQ for the 2002–2004 era. Its value is that it
states the **designer's mental model** in plain language ("delay grows 10 per second,
Turtle 12"), which can then be tested against the binary. It also documents the HUD
layout (power bar with 25/50/75 % notches and a yellow slit for your last power,
angle number, delay list, wind meter, item slots F1–F6, shooting-mode menu with
Slice / Sniper / Dragshot).

### [MODERN] — context only

StrategyWiki (`Gunbound/Gameplay`, `GunBound Classic/Mobile Delay Stats`,
`GunBound Classic/Weather Effects`), `gunboundggh.com` guides, `gunboundclassic.net`,
`dlh.net` cheat pages, `creedo.gbgl-hq.com`, and the modern
`andorx/gunbound-aim-assistant` tool. Used for corroboration; **two of these are
demonstrably wrong** (see §8).

---

## 2. Aiming

### 2.1 Controls and granularity

- **Up/Down arrows** adjust the angle; the mouse is a separate *shooting mode*, not a
  separate aiming model. **[BINARY]**
- Angle is an **integer number of degrees**. The HUD shows the angle number next to
  the power bar, and the period FAQ advises memorising angle together with wind. **[BINARY] [PERIOD]**

### 2.2 Per-mobile, per-shot angle limits **[BINARY] [REWRITE]**

Each mobile has a **minimum and maximum firing angle, and the limits differ per shot
type** (S1 / S2 / SS). The data lives in `characterdata.dat` at `[4]/[3]` (and the
same pairs at `[10]/[9]` and `[16]/[15]`); the aim is clamped to that range before
the shot is fired.

| # | Mobile | S1 | S2 | SS |
|---|---|---|---|---|
| 1 | Mage | 15–50 | 15–50 | 15–50 |
| 2 | Bigfoot | 18–40 | 18–40 | 23–35 |
| 3 | Nak | 10–50 | 10–50 | 10–50 |
| 4 | Armor | 10–55 | 10–50 | 10–50 |
| 5 | Trico | 10–50 | 10–50 | 20–40 |
| 6 | Boomer | 10–90 | 10–90 | 10–90 |
| 7 | Raon | 10–50 | 10–50 | 10–50 |
| 8 | Lightning | 18–40 | 18–40 | 23–35 |
| 9 | JD | 15–55 | 15–55 | 15–55 |
| 10 | ASate | 20–60 | 20–60 | 25–55 |
| 11 | Ice | 20–70 | 20–70 | 30–60 |
| 12 | Turtle | 25–50 | 25–50 | 25–50 |
| 13 | Grub | 30–60 | 30–60 | 30–60 |
| 14 | Dragon | 30–60 | 30–60 | 30–60 |
| 15 | Knight | 10–80 | 10–80 | 10–80 |
| 16 | Aduka | 10–50 | 10–50 | 10–50 |

Boomer's 10–90° arc and Knight's 10–80° arc are the signature "wide-arc" mobiles.
Aduka fires **over its own shoulder** (it is the rear-facing mobile; its art faces
the other way, and its native angle band sits at 130–170° in screen terms).

*Note for implementers:* the angle limits come from the **catalogue only** — there is
no additional ceiling above them. The faithful rewrite explicitly calls out that it
removed an "extra 85° cap" that earlier drafts had introduced, so that the CPU
search considers the true legal extremes. **[REWRITE]**

**True angle vs false angle [PERIOD] [MODERN].** Inside a mobile's permitted range
there is a **true-angle band** — the inner slice, drawn darker on the angle gauge.
Firing inside it deals full damage; firing in the outer part of the range still
fires, at reduced damage. Not every mobile has one. The band is per shot type, so a
mobile's S1 true band is not its S2 true band. **This is a mechanic, not flavour: a
second tiered constraint layered on top of the aim clamp.** **[PERIOD]**

*Caveat:* this one is **not** traced in the decompilation — the aim-limit pairs are,
the true/false split is not. It rests on the period FAQ (a dedicated "4f. True
Angle" section explaining the darker inner arc) and on StrategyWiki's per-mobile
damage tables, which state the true/false split explicitly. Treat it as
**well-corroborated but not binary-proven**, and do not treat the *width* of any
individual mobile's band as known (see §9).

> Bead 00g pointer: the damage rules that ship now are ours, not the
> original's — per-character `WEAPONS` (`shared/data.js`) and the power-coupled
> `dmgMult` (`shared/sim.js`); see the oomph entry in `docs/BACKLOG.md`.

### 2.3 Terrain

Terrain incline is folded into the native launch angle: `θ = aim + slope`, or
`180 − (aim + slope)` when the mobile faces the other way. **[BINARY]**

---

## 3. Power

### 3.1 UI

The power bar is **0–100 %**, with V-shaped notches at 25 / 50 / 75 % and a **yellow
slit marking your previous power** so you can repeat a shot. **[PERIOD]**

### 3.2 Internal representation **[BINARY] [REWRITE]**

Power is *not* a percentage internally. It is a **native integer `P` in
`1 … 10 · forceMax`**, where `forceMax` is the mobile's max-firing-power field
(`characterdata.dat` `[25]/[40]`):

```
P = clamp( int(percent × forceMax / 10), 1, 10 × forceMax )
```

| # | Mobile | forceMax | max native `P` | min power |
|---|---|---|---|---|
| 1 | Mage | 45 | 450 | 0.222 % |
| 2 | Bigfoot | 42 | 420 | 0.238 % |
| 3 | Nak | 41 | 410 | 0.244 % |
| 4 | Armor | 46 | 460 | 0.217 % |
| 5 | Trico | 43 | 430 | 0.233 % |
| 6 | Boomer | 35 | 350 | 0.286 % |
| 7 | Raon | 44 | 440 | 0.227 % |
| 8 | Lightning | 47 | 470 | 0.213 % |
| 9 | JD | 50 | 500 | 0.200 % |
| 10 | ASate | 45 | 450 | 0.222 % |
| 11 | Ice | 50 | 500 | 0.200 % |
| 12 | Turtle | 46 | 460 | 0.217 % |
| 13 | Grub | 50 | 500 | 0.200 % |
| 14 | Dragon | 50 | 500 | 0.200 % |
| 15 | Knight | 48 | 480 | 0.208 % |
| 16 | Aduka | 48 | 480 | 0.208 % |

`P = 1` is a hard floor, so **you can never fire at zero power** — the minimum
charge is one native unit, ~0.2 % of the bar.

### 3.3 Charging **[BINARY] [REWRITE]**

Three shooting modes **[PERIOD]**: **Slice**, **Sniper**, **Dragshot**.

- **Slice** (keyboard): hold Space to charge, release to fire. Full charge takes
  **3 s**. The original's per-tick charging starts at `floor(forceMax / 6)`
  (`0x4615a8–0x4615de`) and adds that integer each tick (`0x4616e6–0x461722`),
  so a `forceMax` that is not divisible by 6 does not fill exactly on the 60th
  tick (Boomer: `floor(35/6) = 5`, so 70 increments). **[BINARY]**
  *Caveat:* the "uniform 3-second charge" that the faithful rewrite adopts is an
  explicit **engineering decision** of that project, not a proven original
  constant — the original had several charge paths (temporal, per-tick, mouse
  drag) and they did not all agree. **[REWRITE]**
- **Dragshot** (mouse): power increments by `trunc(ΔmouseX / 2)`, clamped to ≥ 1
  (`0x4c1879–0x4c191c`); releasing applies the cap `10 × forceMax`
  (`0x4baeda–0x4baf53`). **[BINARY]**
  The ±2 "tremor" while the cursor does not advance is a **presentation-layer
  adaptation** of the rewrite project — the sources do not give the original's
  tremor amplitude. **[REWRITE]**
- **Sniper**: a mouse variant of slice.

The keyboard path also clamps at a minimum of 1 native unit
(`0x461765–0x4617b7`), which is why the physical floor is `P = 1` and not 1 %.

---

## 4. Turn system

### 4.1 Turn order is a delay ordering, not a rotation

There is no round-robin. Every player carries an **accumulated delay**, and the turn
order is **re-sorted ascending by that value every turn**. The client's
`SortTurnOrderByDelay` adds the local player's *pending* delay into the per-player
delay array at `g_clientContext + 0xebef4`, sorts the order array by it, then
subtracts the value back — a temporary perturbation so the *displayed* order
reflects the shot the player is about to take. The sort is gated on two mobile
flags (`+0x8bbd` and `+0x8ba8`), so it only applies to mobiles in a state where the
reordering is legal. **[BINARY]**

Consequences:

- A player with **low delay acts again before** a player with higher delay — you can
  take consecutive turns.
- Because delay is re-sorted every turn, a player who shoots cheaply and quickly can
  climb back to the front.
- The **initial** order is randomised server-side (the community server shuffles it),
  not by the client. **[REWRITE]**

### 4.2 The turn window

**20 seconds** (400 ticks at 50 ms) is the best estimate of the original. The
decompilation's delay formula contains the literal `400` and divides by `20`, and
the same clock cell drives the on-screen timer; but the client-side countdown
length itself was not isolated, so this is **inferred, not proven**. **[INFER]**
The C# client and the faithful rewrite both use **30 s**, and the original's
"pass on timeout" cost was likewise never isolated. **[REWRITE]**

Timing out is a **pass**. Its cost is *not* established from the binary; the
rewrite project settled on **200** as a documented hypothesis (a fixed `[34] = 200`
field exists in `characterdata.dat` but was never traced to a code path). **[INFER]**
The period FAQ's own teaching model implies a timeout pass is expensive — you lose
the turn *and* pay the 10-per-second penalty — but it does not state a number. **[PERIOD]**

### 4.3 The player list: absolute for you, relative for everyone else

The roster renderer prints **`"%5d"` (absolute) for the row that matches your own
slot, and `"%+5d"` (relative to you) for every other row**. The value is **divided
by 10** first. **[BINARY]**

So the list is read as *"how much earlier or later than me is this person"* — with the
exception of your own row, which is your absolute delay. The period FAQ's worked
example uses exactly this convention: teammate −300, enemy −250, you 730, enemy +70. **[PERIOD]**

The roster also prefers a **cached** delay value stored on your mobile at `+0xae6c`
(validity flag `+0xae68`) and only recomputes via `ComputeTurnDelay` when the cache
is cold. **[BINARY]**

### 4.4 Special Shot lock

SS is **open on your first turn**, and after use it is **locked for four of your own
turns**. **[REWRITE]** (spec REQ-07, `DECISIONS.md`: *"o SS segue a trava de quatro
turnos"*, implemented in `match.gd.can_use_special`).

*Caveat:* the original client's SS lock was **never traced in the decompilation**
— the rewrite project's own audit lists it among the rules not recovered from the
binary. So the four-turn lock is the faithful rewrite's rule, **not** a proven
original constant. The commonly repeated "SS is ready again after 9 turns" figure
is **also unproven** — it is fan-guide lore, and it is *not* corroborated by the
rewrite either. **[INFER]** Treat "four turns" as the best current answer and
"nine turns" as unverified.

### 4.5 What is *not* in the delay economy

**There is no per-step or per-turn movement term in the original delay formula.**
`ComputeTurnDelay` sums base + time-spent + shot cost + item term — nothing about
distance walked. Movement in the original was governed separately by **stamina**,
and you moved *and* fired inside one turn. **[BINARY]**

The one indirect channel is the **time-spent term**: standing around (walking,
aiming, dithering) costs you 10 delay per second, so movement is charged at the
same rate as indecision rather than at a special rate. **[BINARY]**

*(This is directly relevant to `docs/BACKLOG.md` §"Does turning cost delay?" — in
the original there was no separate "turn to face" action and no facing cost at all.
Crater Kings' CK-006 introduces a `face` action that the original never had, so
there is no original precedent for a facing delay either way; the +15 in the
backlog's recommendation is a **design choice**, not a fidelity claim. The honest
statement is: the original charged for *time*, and had no instantaneous re-aim
action to charge for.)* **[INFER]**

---

## 5. Delay system — the core model

### 5.1 The formula **[BINARY]**

```
delay = ( base + ((400 − clock) / 20) × perSecond + shotCost + itemTerm ) × 10
```

`clock` is the turn clock cell (`mobile + 0x8bc4`), which the wind gauge renders as
`value / 20` (ticks of 50 ms) and which the tick handler compares against `0x8c`
(7 s) to fire the time-warning. It counts **down** from 400, so `(400 − clock) / 20`
is **whole seconds elapsed this turn**, truncated. **[BINARY]**

The roster **divides by 10** before printing. The `× 10` is a **display scale**,
not a game rule: the stored value `7700` is the displayed `770`. Publish the
*displayed* number. **[BINARY]**

| Term | Meaning | Value |
|---|---|---|
| `base` | The mobile's base delay — `characterdata.dat` `[28]` | **480–550**, per mobile (§5.3; the rewrite's audit quotes the field range as 500–550, which is slightly off at the low end) |
| `wholeSecondsSpent × perSecond` | The **time-spent penalty** — the turn timer | **10 per whole second**, **12 for Turtle** |
| `shotCost` | The shot type's cost — `[30]` / `[31]` / `[32]` | **S1 = 250**, **S2 = 300–440**, **SS = 800–840** |
| `itemTerm` | Loadout-dependent term — item quantity by icon id (`+0xbfbc`) against per-slot guard blocks | see §5.4 |

The timer term is integer-truncated to whole seconds, so the penalty steps in
10-point jumps at each second boundary.

### 5.2 How this matches the period FAQ **[PERIOD] → [BINARY]**

The FAQ teaches: *"Most mobiles have 10 delay added per second. The only exception is
Turtle, who has 12 delay per second."* That is literally the `perSecond` field.
It also teaches *"Shot 1 has the least delay, Shot 2 the middle-most delay, and the
SS Shot has the most delay"* — that is the `shotCost` ordering. And its worked
example ("if you can shoot with Shot 1 within 7 seconds, you can go again before
Enemy 2") is arithmetic on the same rule: 7 s × 10 = 70, which is exactly the
+70 the roster shows for Enemy 2. **The designer's stated model and the binary's
formula are the same model.** **[BINARY]**

### 5.3 Per-mobile base delay and shot presets **[BINARY] [REWRITE]**

`base` = the S1 preset minus the 250 S1 cost. Full preset table (total delay after
firing, i.e. `base + shotCost`):

| # | Mobile | base | S1 | S2 | SS | perSecond |
|---|---|---|---|---|---|---|
| 1 | Mage | 500 | 750 | 900 | 1300 | 10 |
| 2 | Bigfoot | 520 | 770 | 920 | 1320 | 10 |
| 3 | Nak | 520 | 770 | 920 | 1320 | 10 |
| 4 | Armor | 520 | 770 | 960 | 1320 | 10 |
| 5 | Trico | 490 | 740 | 890 | 1290 | 10 |
| 6 | Boomer | 480 | 730 | 880 | 1280 | 10 |
| 7 | Raon | 500 | 750 | 900 | 1300 | 10 |
| 8 | Lightning | 500 | 750 | 800 | 1300 | 10 |
| 9 | JD | 490 | 740 | 830 | 1290 | 10 |
| 10 | ASate | 480 | 730 | 880 | 1280 | 10 |
| 11 | Ice | 490 | 740 | 890 | 1290 | 10 |
| 12 | Turtle | 490 | 740 | 890 | 1290 | **12** |
| 13 | Grub | 490 | 740 | 890 | 1290 | 10 |
| 14 | Dragon | 550 | 800 | 950 | 1390 | 10 |
| 15 | Knight | 550 | 800 | 950 | 1390 | 10 |
| 16 | Aduka | 510 | 760 | 910 | 1310 | 10 |

Reading the table: **S1 cost is a flat 250** for every mobile, **S2 cost ranges
300–440**, and **SS cost ranges 800–840** — matching the `[30]/[31]/[32]` ranges
read out of `characterdata.dat`. The base is what varies.

*Caveat on Nak and Aduka:* the C# client's table disagrees with the original for
four rows (Nak, Aduka, Kalsiddon, JFrog). The rewrite project's audit concluded
that the C# file's Nak row (`760/910/1310`) is **row 15's** values — a row swap in
the fork — and that the original Nak is `770/920/1320`, which is what the rewrite
adopted. **Aduka's original row is the one that remains uncertain**: `760/910/1310`
is the C# value and may itself be displaced. Treat **Nak = 770/920/1320 as solid**
and **Aduka = 760/910/1310 as provisional**. **[REWRITE] [INFER]**

*Verification:* `base + shotCost` reproduces the C# `DelayPresets` exactly for
**12 of the 16** mobiles (Armor 770/960/1320, Mage 750/900/1300, Bigfoot
770/920/1320, Lightning 750/800/1300, JD 740/830/1290, and so on) — and the four
that miss are precisely the four named above. The period FAQ independently confirms
**Boomer S1 = 730**, which is what the table gives. **[BINARY] [PERIOD]**

*How the `base` column was obtained:* the S1 cost is a flat 250 for every mobile,
so base = S1 preset − 250. That derivation is independently confirmed for **Grub**,
where the rewrite's client-fix notes record the raw `characterdata.dat` fields
directly: `[28] = 490` + `[30/31/32] = 250/400/800` → 740/890/1290, exactly the
row above. **[BINARY]**

*The base/split is individually confirmed only for Grub.* The rewrite's audit
quotes the `[28]` field range as 500–550, which is a little above the 480–550 the
table implies, and two rows (Boomer, ASate, base 480) sit below that stated range.
So either the S1 cost is not exactly 250 for those two, or the audit's range was
approximate. Grub at 490 proves the field does go below 500. **Treat the
per-mobile base values as derived, not directly read.** **[INFER]**

### 5.4 Item delay **[BINARY] [REWRITE]**

From the delay column of `itemdata.dat`. **Carrying** an item changes your delay —
this is why the formula is loadout-sensitive:

| Item | Delay | Effect |
|---|---|---|
| Dual | 600 | Fires the selected shot twice; the second starts 1 s after the first |
| Dual+ | 250 | Fires S1, then S2 (or S1 again) |
| Energy Up 2 | 300 | Heals 30 % max HP; Bionic +3 % |
| Power Up | 150 | +30 % attack for the turn |
| Change Wind | 150 | Wind angle +180° (same force) |
| Thunder | 200 | Every projectile this turn gains the electric property |
| Energy Up 1 | 100 | Heals 12 % max HP |
| Teleport | 100 | The shot becomes a marker; the mobile teleports to where it lands |
| Team Teleport | 50 | Swap with your most-wounded ally |
| Bunge Shot | 50 | Crater ×1.25 |
| Blood | 0 | +33 % attack for the turn, −8 % max HP |

Note the ordering: **Dual (600) costs more than an S1 shot (250)** — an item can
push you behind an opponent who has not fired at all. That is the intended
tactical texture of the original.

*Caveat:* the item *cost* column is solid, but the rewrite's audit notes the
item term in `ComputeTurnDelay` is `quantity − 3 × attribute` and was **not fully
understood**; 6 of the 11 values match the C# client. Also note that the C# client
disagreed with the original on three of them (Dual+ 450 vs 250, Teleport 150 vs
100, Change Wind 120 vs 150) — the `itemdata.dat` column above is the original's,
and the C# figures are the outliers. **[INFER]**

### 5.5 Weather **[BINARY] [REWRITE] [PERIOD]**

Wind is quantised in integer force units. **Initial force 0–25**; weather events
roll **0–26**; and the force **oscillates by a fixed cycle of `[−1, 0, +1, 0, +1, 0, −1, 0]`**
applied once per turn. Wind angle 90° means straight up on screen. **[REWRITE]**
(the force range and the oscillation cycle come from the faithful port of the
client's wind model; the range also matches what the decompiled wind-gauge
routine accepts).

Other classic weather: **Force** (a sunbeam that amplifies shots passing through
it), **Moon** (heals all players), **Lightning**, **Item Lock** (the item bar is
disabled for the turn), **Wind Change**, **Thor**, **Hurricane**. **[PERIOD] [MODERN]**

The Moon heal is worth noting for fidelity work: it is **not** a flat number — the
client's Lua heals **8 % of max HP**, and the guard flag is `+0x8bb4 == 1`. **[BINARY]**

---

## 6. Ballistics

**20 Hz** fixed-point simulation, **8 fractional bits** (8.8), with a **360-entry
float sine LUT** and an int16 angle LUT. **[BINARY] [REWRITE]**

```
vx =  q( T(S[θ+90] × P) << 8, 10 )
vy = -q( T(S[θ]   × P) << 8, 10 )
ax =  q( T(W × S[φ+90]) << 8, 100 )
ay =  q( (G - T(W × S[φ])) << 8, 100 )
```

where `S[]` is the sine LUT, `W` the wind force, `φ` the wind angle, `G` the
mobile's gravity, and `q()` a truncating fixed-point divide.

**Gravity is per mobile** (`characterdata.dat` `[40]`), expressed in **G units**
(nominal 4 G scale) and quantised into pixels: `G 98 → 250/256 × 400 = 390.625 px/s²`,
`G 94 → 240/256 × 400 = 375 px/s²`, `G 90 → 230/256 × 400 = 359.375 px/s²`.

| # | Mobile | G (f40) | px/s² | # | Mobile | G (f40) | px/s² |
|---|---|---|---|---|---|---|---|
| 1 | Mage | 90 | 359.4 | 9 | JD | 98 | 390.6 |
| 2 | Bigfoot | 98 | 390.6 | 10 | ASate | 98 | 390.6 |
| 3 | Nak | 98 | 390.6 | 11 | Ice | 98 | 390.6 |
| 4 | Armor | 98 | 390.6 | 12 | Turtle | 98 | 390.6 |
| 5 | Trico | 98 | 390.6 | 13 | Grub | 98 | 390.6 |
| 6 | Boomer | 98 | 390.6 | 14 | Dragon | 90 | 359.4 |
| 7 | Raon | 98 | 390.6 | 15 | Knight | 98 | 390.6 |
| 8 | Lightning | 90 | 359.4 | 16 | Aduka | 94 | 375.0 |

Note this is **not** exactly 392 px/s² — the quantisation step is 10/256 × 400.

---

## 7. How this compares to Crater Kings today

For the record, so the clone's deltas are explicit rather than accidental:

| Mechanic | Original GunBound | Crater Kings now |
|---|---|---|
| Gravity | 390.6 px/s², **per mobile** (90–98) | `GRAV = 300` × `world.gravity` (`shared/sim.js:5`) — one global base |
| Wind | force 0–25, oscillating ±1 per turn, 8-bit fixed point | `WIND_ACCEL = 7.5` px/s² per wind unit (`sim.js:6`); profiles 0–9 units (`data.js` `WIND_PROFILES`) |
| Aim | integer degrees, **per-mobile per-shot clamp**, true/false angle bands | `ch.aimDir` + aim angle; no per-mobile clamp, no true/false band |
| Power | 0–100 % UI → native integer `1 … 10·forceMax` | continuous power 0–100 → `powerToSpeed()` linear speed range |
| Turn order | re-sorted ascending by accumulated delay every turn | `turnDelay` accumulates per action (`sim.js` `runAction`) |
| Delay terms | base + seconds×(10\|12) + shotCost + itemTerm | `ch.baseDelay` (680–720) + shot cost (50/240/600) or item delay + 30×steps for movement — **no time-spent term** |
| Turn window | ~20 s (inferred, §4.2) | `TURN_TIME = 30` s, `PREP_TIME = 40` s (`data.js`) |
| Movement cost | stamina only; no delay term | stamina **and** 30 delay per step |
| Player list | absolute for you, relative for others | — |

**The single biggest missing mechanic is the time-spent penalty.** In the original,
*hesitating costs you your place in the turn order* — 10 delay per second (12 for
Turtle). Crater Kings currently charges no time penalty, so it has no reason to
hurry, and the "who goes next" texture that makes GunBound's turns tense is absent.

---

## 8. Conflicts resolved — where the community was wrong

| Claim | Where it comes from | Verdict |
|---|---|---|
| "Teleport adds 150 delay" | `gunboundggh.com` guide **[MODERN]** | **Wrong.** The original `itemdata.dat` delay column says **100**; the C# client's 150 is the outlier the audit corrected. |
| "The wind meter's maximum is 12" | repeated across fan sites **[MODERN]** | **Wrong.** The client's wind model: initial **0–25**, events **0–26**. |
| "The player list shows a total delay for every player" | inferred from guides **[MODERN]** | **Wrong.** The renderer prints **absolute for your own row, relative for all others** (`"%5d"` vs `"%+5d"`). |
| "SS becomes available again after 9 turns" | fan guides **[MODERN]** | **Unproven, and probably wrong.** The original's SS lock was never traced; the faithful port uses **four of your own turns**. Neither figure is binary-backed. |
| "Delay is a fixed number per shot" | most guides **[MODERN]** | **Incomplete.** Delay also grows with **time spent** (10/s, 12/s for Turtle) and with the **item loadout** — the shot cost is only one of four terms. |
| Modern aim-assistant constants (`force^1.08 × 0.12`, gravity 9.8 m/s², Euler integration) | `andorx/gunbound-aim-assistant` **[MODERN]** | **Not the original.** Those are that tool's own tunable model. Never cite them as GunBound physics. The original is 8.8 fixed point, 20 Hz, per-mobile gravity. |
| Boomer S1 delay = 730 | period FAQ **[PERIOD]** | **Confirmed** — `base 480 + S1 cost 250`. |
| "10 delay per second, Turtle 12" | period FAQ **[PERIOD]** | **Confirmed** — this is the `perSecond` field (`characterdata.dat` `[29]`) verbatim. |
| "Shot 1 < Shot 2 < SS in delay" | period FAQ **[PERIOD]** | **Confirmed** — the `[30]/[31]/[32]` cost ordering (250 / 300–440 / 800–840). |

---

## 9. Unverified / still open

The artefacts do **not** settle the following. Treat them as open, not as facts:

1. **The 2001 closed-beta build.** It was tank/fortress-style; no surviving artefact
   describes its aiming, power or turn systems. Nothing in this document can be
   attributed to it.
2. **The exact `itemTerm` arithmetic.** `ComputeTurnDelay` folds item quantities
   against per-slot guard blocks, but the full guard-cell derivation for every item
   slot is not traced. The per-item delay *values* are solid; the way they combine
   with slot state is not fully documented.
3. **True-angle band boundaries per mobile.** The band exists and is per shot type,
   but the exact inner/outer split for each of the 16 mobiles × 3 shot types was not
   extracted, and the split itself is not traced in the binary (only the aim-limit
   pairs are).
4. **Item *effects* on delay beyond the flat value** (e.g. whether an item's
   quantity modulates its own delay). The audit notes the item term is
   `quantity − 3 × attribute` and was not understood in full; the item *cost* values
   in §5.4 are solid (6 of 11 match the C# client), the interaction is not.
5. **Sudden-death / gold / item-lock event rules** — present in the period FAQ
   ("Sudden Death Turn: the number of turns needed to pass…"), not traced in the
   binary.
6. **The turn countdown length and the timeout-pass cost** (§4.2) — the `400`/20
   literal in the delay formula is solid, but the client-side timer and the pass
   cost were not isolated.
7. **The SS lock duration** (§4.4) — the four-turn rule is the faithful rewrite's
   choice; the original's lock was never traced.
8. **Tie-breaking when two players have identical delay** — listed as "not recovered
   from the original" in the rewrite project's audit.
9. **Death, fall, damage and sudden-death rules** — likewise not recovered from the
   original by that audit.

---

## 10. Reproducing this

```bash
git clone --depth 1 https://github.com/colemancda/GunBound-Decomp.git
git clone --depth 1 https://github.com/guichafy/gunbound-recomp.git

# the delay formula
sed -n '1,140p' GunBound-Decomp/src/battle/ComputeTurnDelay.c
sed -n '1,150p' GunBound-Decomp/src/battle/SortTurnOrderByDelay.c

# the characterdata.dat field map
sed -n '/characterdata/,/^## /p' GunBound-Decomp/FILEFORMATS.md

# the per-mobile tables
sed -n '20,140p' gunbound-recomp/scripts/classic_mobiles.gd
sed -n '40,180p' gunbound-recomp/scripts/mobiles.gd

# the ballistics
sed -n '1,80p' gunbound-recomp/scripts/classic_ballistics.gd
cat gunbound-recomp/docs/sdd/CLASSIC_BALLISTICS_0_20.md
cat gunbound-recomp/docs/sdd/AIMING_0_12.md
```

A worked example of the same hunt, written up as a reusable method, lives in the
`game-mechanics-research` skill at
`~/.hermes/profiles/ernie/skills/research/game-mechanics-research/references/gunbound-thors-hammer-mechanics.md`.
