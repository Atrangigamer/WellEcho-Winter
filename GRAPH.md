# From echo timings to an inspection queue

## 1. Define the decision

A coordinator has one inspection slot. Rank wells with a reproducible change by the additional number of households they would leave without an allocation if they stopped. Do not claim expected loss. There is no probability model.

## 2. Test the signal before ranking

Use three supplied round trips, a surveyed baseline and a scenario estimate of mean air temperature along the sound path. Outside weather alone is insufficient. Approximate depth in metres as median milliseconds × (331.3 + 0.606 T) / 2000. Subtract baseline. Compare with a fixed 20°C calculation. The bars show absolute magnitudes on a shared scale with signed labels.

Use shortest delay at T−3 and longest at T+3 for sensitivity bounds, not a statistical confidence interval. Require depth spread at T ≤ 0.15 m and lower change > 0.60 m. These thresholds are illustrative. Repeated reflections from the same obstruction can pass both tests.

## 3. Model capacity

    source → well → service area → sink
             75 Ridge   → Upper lane 40, Market 35
             55 Orchard → Old school 25, East bank 30
             40 River   → Market 35, East bank 30

Count one equal household allocation per round. Source edges carry well capacities. Each open pipe can carry its destination demand. Each area has exactly one demand edge to the sink, so overlapping routes cannot count a home twice. A frozen link has zero capacity. This model omits pipe pressure, travel time, storage, fairness and real flow limits.

## 4. Compare outages

Find maximum flow F using breadth-first augmenting paths and reverse residual edges. Rerun with each well disabled. Loss = F − F_without_well. Always use the same closed pipes in each pair. Never sum marginal losses. With River → East bank closed, Orchard removal leaves 75 allocations instead of 105 with that link open. F stays 130. Losing Orchard now costs 55 allocations.

The residual matrix uses O(V²) space. Each BFS scans O(V²) cells. With O(VE) augmentations the conservative bound per solve is O(V³E). Four solves cover one network state. The comparison also evaluates the all-open case and the repair scenarios below. For a larger network use adjacency lists, per-pipe capacities and a separate fairness objective.

## 5. Apply policy and verify

AWS Cedar checks role, spread, lower bound and marginal loss. Rank approved wells by descending loss, preserving input order for ties. Do not dispatch automatically. The tests enumerate 64 link states × 4 well states against all 128 source/sink cuts per state. The independent test oracle checks capacity, not physical realism.

## 6. Before a real pilot

Ask a water operator to validate links, capacities and winter failure modes. Collect paired instrument measurements and reference depths with consent across seasons. Separate sites used for calibration from those used for evaluation. Compare fixed-temperature, adjusted and operator-only decisions. Report median absolute depth error, false flags, missed drops, rejection rate and inspection time. Record actual household interruptions separately. Stop at simulation until operators approve the assumptions and review failures. Add authenticated roles and local-language instructions before operational use.

## 7. Compare repair sets under single-well failures

For k closed links, the planner evaluates 1 + k choices for a one-slot budget, plus k(k−1)/2 pairs for two slots. Each candidate runs four flows, once with all wells and once with each well removed. Rank by highest minimum coverage across the three outages, then by current coverage, then by fewer repairs and stable link IDs. This avoids spending a slot when restoration changes neither objective.

The largest allowed graph has 12 links, so at most 79 repair sets are considered. The result includes a baseline, a best set, and up to three alternatives. The test suite independently enumerates allowed residual closure masks for every sample pattern under both budgets. It also checks that reversing the input order leaves the chosen plan unchanged. The repair view is advisory and independent of the Cedar inspection queue. Costs, repair times, simultaneous well failures and fairness would require an expanded model.

