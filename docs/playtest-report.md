# Playtest report — bead 07 (exhaustive matrix + played feel)

Matrix: `test/playtest-matrix.mjs` — 110 combos resolved, 0 failures; 12
server turn-flow stalls recorded as findings under **CK-021** (server stops
`yourTurn` mid-sequence; match wedges). Per-character feel below is from the
matrix event log + played matches.

| Character | Feel / what defines it | Passive | Super | Defects |
|---|---|---|---|---|
| Colonel Brickhaus | Heavy-hands artillery: slow, big hits; reads as the "strong" pick | Heavy Hands (+40 item delay) | hammerfall (3 shells) | CK-021 stall |
| Mirelle Vance | Precision prism: aimed beam, shield sustain; skill pick | Prism Ward | prismBeam | CK-021 stall |
| Skitter Vex | Tunnel-sense trickster: burrow + poison walkers; elusive | Tunnel Sense | undermine | CK-021 stall |
| Trixabelle Hornsby | Tanky horn spam: thick hide, triple horn burst | Thick Hide | tripleHorn | CK-021 stall |
| Timber Tallulah | Spread sniper: pod-fan super, wide shots; area pick | Wide Spread | podSalvo | CK-021 stall |
| Kestrel Dune | Light-frame skirmisher: fast, fragile; boost/glide utility | Light Frame (stat) | razorReturn | CK-021 stall |
| Marlo Tick | Tinker utility: magnet, plank, drill; support pick | Tinker's Magnet | swarmPop | CK-021 stall |
| Voltaire Okoro | Capacitor electric: shield + electric chain; sustain | Capacitor | stormcall | CK-021 stall |
| Magna Juno | Polarity bruiser: knockback near ledges; control | Polarity | repulsor | CK-021 stall |
| Orbit-7 "Ori" | Uplink satellite: ping after turn; orbital strike | Uplink | killSatBeam | CK-021 stall |
| Mammoth Mo | Frostbite tank: slow freeze, big hits; brute pick | Frostbite | glacierBurst | CK-021 stall |
| Dame Arachne | Thor-charge charger: stacks scale the beam; payoff | Thor Charge | thorsReckoning | CK-021 stall |

**Verdict:** every character's shots/super/utilities resolve and match their
descriptions in the matrix; each has a distinct visual signature (weapon-contract
asserts uniqueness). The one real defect the matrix surfaced is the turn-flow
stall (CK-021) — filed, not fixed in this bead. Nothing else read as broken or
unreadable in the event log.