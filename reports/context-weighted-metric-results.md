# Context-weighted goalie metric: first test on NHL data

Companion to [Build context into GSAx without adding noise](report.html#context-weighted-metric) (the literature review). Run on 2026-10-31.

## Bottom line (updated after the 11-season run)

**None of the four ideas clearly beats plain GSAx as a measure of goalie skill.**

The 5-season run made save importance look like a large gain. On 11 seasons (2015-16 to 2025-26, 816,073 shots, 75,828 goals) most of that gain disappeared:
- **Split-half reliability:** .213 for importance-weighted against .213 for plain GSAx.
- **Year-over-year:** .22 against .17. That gap's 95% CI runs from −0.01 to +0.12, so it is not established.

The other ideas:
- **Shooter quality** improves goal prediction by 0.29% but leaves goalie rankings essentially unchanged (.996 rank correlation in 2025-26).
- **Opponent dominance** adds nothing.
- **Back-to-backs** raise the xG a tired team allows by about 0.09 per game, with no clear effect on its goalie's saves.

**Impact GSAx** (each save weighted by how much a goal would have changed the game) is still a sound *value* number, about as repeatable as plain GSAx and possibly a little more. It tells a different story from plain GSAx (2025-26 rank correlation .90). It should be shown as "where and when a goalie's saves mattered", not as a better skill rating. That matches the literature review's expectation.

The 5-season figures below are kept for the record; the 11-season figures are in the next section.

## 11-season confirmation (2015-16 to 2025-26; test seasons 2018-19 onward)

| Metric | Split-half r (296 goalie-seasons) | Year over year (211 pairs) | Predicts next season's plain GSAx |
|---|---|---|---|
| Plain GSAx | .213 (.10–.31) | .167 | .167 (.05–.28) |
| All layers | .217 | .183 | .176 (.06–.29) |
| Impact-weighted (all layers) | .213 (.09–.32) | .227 | .220 (.09–.34) |
| Impact-weighted (base xG) | .213 | .215 | .208 (.08–.32) |

- **Impact-weighted vs plain at predicting next season:** +0.054 for all layers (paired bootstrap 95% CI −0.008 to +0.116) and +0.042 for base xG (−0.018 to +0.102).
- **By season pair:** the gain shows up in some pairs (2023→24 .00 vs .15, 2024→25 .30 vs .44) and not others (2018→19 .36 vs .32).

Log-loss gain over base xG:

| Layer | Gain |
|---|---|
| Shooter, both terms | 0.29% |
| Finishing only | 0.29% |
| Points per game only | 0.17% |
| Opponent | −0.01% |
| Back-to-back | 0.01% |

Power-play importance weight: 1.03, against 1.00 at even strength and 0.94 short-handed.

Back-to-backs:
- **Team defence:** the team allows +0.08 xG per game against its own average (against −0.01 otherwise), about one shot more per game, with danger per shot unchanged.
- **Rested goalie behind a tired team:** −0.23 against −0.07 goals saved per 100 shots (gap 95% CI −0.38 to +0.07).
- **Goalie who played the night before:** −0.08, no different from a rested team (CI −0.48 to +0.39).

The 5-season run's "goalie who played the night before" dip did not hold up.

## First run (5 seasons, kept for the record)

## Data and method

- **Data:** 389,364 shots on goal and 38,078 goals from the NHL play-by-play feed, regular season, 2021-22 to 2025-26. Empty nets and shootouts are excluded.
- **Base expected goals (xG):** distance, angle, shot type, rebound, rush, cross-ice, manpower, score state and period.
- **Testing:** walk-forward. Each test season (2023-24, 2024-25, 2025-26) uses a model fitted only on the seasons before it.
- **No leakage:** every shooter and team rating uses only games before the shot.
- **Importance:** a win-probability model on score difference, time left and home ice. Each shot's weight is the drop in the defending team's win probability if that shot had gone in. An overtime goal ends the game. Weights are scaled to average 1.
- **Separate from difficulty:** importance multiplies the goals-saved result (xG minus goal) and is never fed into xG, so power-play difficulty is counted once.

## Results

### Does each idea predict goals better? (average log loss, 3 test seasons)

| Layer | Improvement over base | Verdict |
|---|---|---|
| Shooter finishing (prior goals ÷ prior xG, shrunk) | 0.22% | Small but real |
| Shooter points per game (prior, shrunk) | 0.12% | Small; some overlap with finishing |
| Both shooter terms | 0.24% | |
| Opponent and own-team strength | −0.01% | No gain |
| Back-to-backs (either team, goalie on consecutive nights) | 0.00% | No gain |
| All layers | 0.23% | |

The shrunk shooter multiplier runs from about 0.90 (5th percentile) to 1.14 (95th). An elite finisher's shot is roughly 14% more likely to go in than the same shot by an average shooter. Across a season of shots that mostly averages out: 2025-26 goalie rankings under the all-layers model correlate **0.985** with plain GSAx (Spearman, 45 goalies with 800+ shots).

### Is it more of a skill? (reliability, goals saved per shot)

| Metric | Split-half r (odd vs even games, 117 goalie-seasons) | Year over year r (64 goalie pairs) | Predicts next season's plain GSAx |
|---|---|---|---|
| Plain GSAx (our base xG) | .23 | .17 | .17 (95% CI −.09 to .43) |
| All layers | .26 | .17 | .21 (−.08 to .45) |
| **Impact-weighted (all layers)** | **.33** | **.24** | **.35 (.11 to .55)** |
| Impact-weighted (base xG) | .30 | .24 | .31 (.08 to .52) |

The impact-weighted version beat plain GSAx at predicting next season's GSAx by 0.18 (paired bootstrap 95% CI 0.05 to 0.32).

My reading, which is inference rather than a tested finding: the weight discounts shots in blowouts. Those shots may be the noisiest part of a goalie's record, because effort, deployment and score effects change when a game is decided.

This runs against the literature's expectation that leverage weighting would repeat *worse* (see the companion report). The sample is only two season-to-season pairs, so it needs the 11-season confirmation.

### How much more does a power-play save matter?

| Situation | Average importance weight |
|---|---|
| Opponent on the power play | 1.03 |
| Even strength | 1.00 |
| Opponent short-handed | 0.94 |

A power-play save matters only about 3–4% more than an even-strength one once difficulty is counted separately. Most of what makes power-play saves feel bigger is that the shots are harder, and xG already credits that.

### Back-to-backs

- **Team defence:** on the second night, a team allows about 0.06 more xG per game than its own season average (+0.05 against −0.01). It allows about half a shot more per game, and the danger per shot is unchanged.
- **Rested goalie behind a tired team:** no difference from a rested team. Goals saved per 100 shots was −0.32 against −0.32 (gap 95% CI −0.36 to +0.36).
- **Goalie who also played the night before:** −0.69 against −0.32 per 100 shots. That direction fits fatigue, but the gap's 95% CI runs from −1.07 to +0.40 (3,931 shots), so it is not established.
- **Verdict:** GSAx already credits the goalie for harder nights. No extra back-to-back adjustment is justified on this data.

### Biggest movers, 2025-26 (impact-weighted vs plain GSAx, 800+ shots)

| Goalie | Shots | Plain GSAx | Impact GSAx |
|---|---|---|---|
| Jeremy Swayman | 1,572 | 24.4 | 38.9 |
| Logan Thompson | 1,587 | 31.5 | 38.5 |
| Ilya Sorokin | 1,530 | 25.9 | 33.4 |
| Andrei Vasilevskiy | 1,485 | 22.4 | 30.2 |
| Jakub Dobes | 1,187 | 11.1 | 22.7 |

Rankings correlate 0.90 with plain GSAx (Spearman). The new number reorders goalies without replacing the old one.

These totals come from our own xG model, which runs high in some seasons: season sums are not zero, because scoring changed between the training and test seasons. Before display, each season would be re-centred so the league total is zero, as NST and MoneyPuck do. A video spot-check of individual shots is still to do.

## Caveats

- Five seasons, three test seasons and 64 year-over-year pairs give wide confidence intervals on every reliability figure.
- The win-probability model is simple: score, time and home ice, with no manpower or team strength. A manpower-aware model is the next refinement.
- The feed has no passes or screens, so pre-shot movement is approximated (rebound, rush, cross-ice).
- Shooter talent uses only shots on goal and a fixed shrinkage of 60 expected goals. Tuning it might add a little.

## Proposed metric

**Impact GSAx:** goals saved above expected, with each shot counted by how much a goal there would have changed the game. Saves in tight, late games count for more than saves in a 6–1 game. It is shown next to plain GSAx, not instead of it. The 11-season run did not confirm a reliability gain, so it is labelled a value stat, not a skill rating.

**Shooter, opponent and back-to-back layers:** leave them out of the site metric. They add complexity without changing rankings.
