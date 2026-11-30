# Facts and model

Every number on screen or in the narration, with its source.

| Claim | Source / basis |
|---|---|
| Lake Tanganyika is 676 km long | Wikipedia, "Lake Tanganyika" (read 2026-11-30): "It extends for 676 km (420 mi) in a general north–south direction". Cross-check: the measured line drawn along the lake's centre line on the AWS terrain grid comes to 677 km (`window.MAPINFO.lineKm`). |
| Maximum depth 1,471 m ("almost 1.5 km") | Wikipedia: "a maximum depth of 1,471 m (4,826 ft) (in the northern basin)". |
| Only the top ~100 m holds oxygen | Wikipedia: the anoxic limit "is typically at depths around 100 m (330 ft) in the northern part of the lake and 240–250 m (790–820 ft) in the south". The section is drawn at 5° S, in the northern basin; "~100 m" is said with "or so". |
| 250+ kinds of cichlid, ~98% found nowhere else | Wikipedia: "home to at least 250 endemic species of cichlids … Almost all (roughly 98%) of the lake's cichlid species are found solely there". |
| "That's where the fish are" | Wikipedia: "Most Tanganyika cichlids live along the shoreline, down to a depth of 100 m". |
| 10 m down, every breath uses twice the air; at 40 m, five times | Boyle's law: absolute pressure ≈ 1 bar + depth/10 m (fresh water ≈ 1 bar per 10.3 m; rounded to 10 m as in standard dive training). Gas used per breath scales with absolute pressure: 2 bar at 10 m, 5 bar at 40 m. |
| 60 minutes of air at 5 m, 18 at 40 m | Output of `sim.js` with a stated model: 12 L cylinder at 200 bar, turn back at 50 bar (150 bar × 12 L = 1,800 L usable at surface pressure), surface air consumption 20 L/min, use at depth = 20 × (1 + d/10) L/min. 1800 / (20 × 1.5) = 60 min; 1800 / (20 × 5) = 18 min. Left out, and said on screen: descent and ascent gas, safety stop, and nitrogen (no-decompression) limits, which make deep dives shorter still. |
| Cross-section profile | Schematic, labelled on screen ("profile schematic"): the terrain tiles carry no lake bathymetry. The real figures in it are the maximum depth (1,471 m) and the oxygen limit (~100 m). Depth ×12, relief ×3, stated on screen. |

The simulation is deterministic (seed 7); 40 divers at depths evenly spread from 5 to 40 m. The fish (mint) are decoration: they appear at random positions and play no part in the result.
