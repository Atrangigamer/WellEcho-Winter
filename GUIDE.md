# WellEcho | Project and operator guide

**Lock Horizon · Winter Hacks**  
[Open the planner](https://wellecho-winter.moulikgupta35.chatgpt.site/) · [Watch the demo](https://youtu.be/FJh3kXKl5wI) · [Read the graph design](GRAPH.md) · [Download the example scenario](storm.json)

## The decision

A village water coordinator can inspect one well this morning. All 130 homes appear to have service. A backup route froze overnight. Which well deserves attention, and how much difference would a second pipe repair make?

WellEcho separates two questions. Three echo timings give a candidate change in depth. A supply graph estimates how many household allocations would disappear if a well stopped. A Cedar policy combines both pieces of evidence to decide which simulated reviews may enter a queue.

**Scope.** The village, measurements, roles and repair costs are fictional. This is a planning exercise. It cannot establish the cause of an echo, predict a failure, evaluate drinking water, dispatch crews or control pumps. All household counts below describe modeled coverage.

## Reproduce the demonstration

Open the hosted planner as a guest and select **Reset**. Use **हिन्दी** for the Hindi interface. Some diagnostic messages and technical terms remain in English.

1. **Test for a temperature effect.** Select Ridge and compare 20 °C with 2 °C. The same 180.44 ms median suggests a 0.98 m drop at 20 °C and practically zero at 2 °C. Leave the temperature at 2 °C.
2. **Compare repeatability.** River has widely separated timings of 99, 120 and 94 ms. Request another reading. Orchard has a median of 127.55 ms and a modeled drop of about 1.21 m. With the coordinator role and all pipes open, Orchard enters the review queue.
3. **Remove a backup.** Freeze only River → East bank. All 130 allocations remain possible. Take Orchard offline in the model and coverage falls to 75. With the backup open, the same outage leaves 105. The frozen pipe puts **30 additional homes** at risk in this particular outage.
4. **Inspect the policy.** Change the simulated role to Viewer. The underlying coverage calculation stays the same, while the review queue empties. Switch back to Coordinator.
5. **Compare repair budgets.** Choose **Try three frozen pipes**. This replaces the single closure with a separate scenario. Compare one and two slots, then export a plan from Field kit to reproduce the calculation later.

### Expected repair results

The [storm case](storm.json) closes Ridge → Upper lane, Orchard → Old school and River → East bank. Every numerical cell below counts covered homes out of 130. Each outage column removes just the named well.

| Restored routes | All running | Ridge out | Orchard out | River out | Worst outage |
|---|---:|---:|---:|---:|---:|
| None | 65 | 65 | 35 | 65 | **35** |
| Ridge → Upper lane | 105 | 65 | 75 | 105 | **65** |
| Ridge → Upper lane and Orchard → Old school | 130 | 90 | 75 | 130 | **75** |

The first slot raises worst-case coverage by 30. The second adds 10 more. After both repairs, an Orchard outage still leaves 55 allocations uncovered. Each budget is optimized separately, so in a different network the best pair could exclude the best single repair.

## Echo Lab and calibration

Start with the clear synthetic example. Expect three candidate returns near 127.56 ms. Try the competing-reflection example and confirm **Apply** is unavailable. Applying accepted timings changes the selected well's inputs and reruns the model.

For a file test, use a three-second mono WAV under 2 MB. Each one-second frame needs the reference chirp within its first 150 ms. The reference is a 12 ms Hann-windowed linear sweep from 450 to 3550 Hz. The browser resamples to 16 kHz. The matched filter in [signal.js](signal.js) searches 20–800 ms after each reference, checking noise, amplitude and competing peaks. An arbitrary voice recording is unsuitable.

For a controlled comparison, enter an independently measured reflector distance before analysis. At 20 °C a reflector 5 m away gives a 10 m round trip and an expected delay of approximately 29.12 ms. Record the air temperature and device. Keep the speaker and microphone close together. Use a quiet location and low volume for the optional online microphone test. Export the trials, count rejected attempts separately and compare accepted distances with the reference. A low mean absolute error among accepted trials can coexist with frequent rejections.

### How to interpret a depth estimate

For temperature T in °C, the approximation is `speed = 331.3 + 0.606 × T` in m/s. Multiply the median round-trip time in milliseconds by speed and divide by 2000 to get one-way distance in metres. Subtract the baseline. A positive difference indicates a more distant reflector.

The lower estimate uses the earliest return at T − 3 °C. The upper estimate uses the latest at T + 3 °C. This is a sensitivity range, without a statistical confidence guarantee. A stable echo from a wall could still pass the checks. A future validation study should compare independent reference measurements across temperatures, devices, noise levels and geometries and report both errors and rejection rates.

## Architecture and decision rules

| Layer | Implementation | Responsibility |
|---|---|---|
| Signal and evidence | [signal.js](signal.js), [engine.js](engine.js) | Match the chirp, assess repeatability and adjust the travel time calculation for temperature. |
| Network | [engine.js](engine.js) | Compute the maximum supply with current closures, then repeat without each well. |
| Review | [planner.js](planner.js), [review.cedar](review.cedar) | Evaluate AWS open-source Cedar through WebAssembly for every well. Rank allowed reviews by descending exposure. |
| Repairs | [repairs.js](repairs.js), [capacity-bound.js](capacity-bound.js) | Search repair sets and independently check selected coverage figures. |
| Browser and storage | [web/build.cjs](web/build.cjs), [web/service.mjs](web/service.mjs) | Package the client and offline edition, serve assets and handle private copies. |

**Graph.** A source supplies three wells up to their capacities. Each open pipe connects a well to an area with a limit equal to that area's demand. Four areas feed the sink up to demand. Edmonds–Karp can reroute existing allocations through residual edges. Exposure equals current maximum flow minus maximum flow without a chosen well. The graph models equal household allocations for one period. It omits pressure, geography, pipe-specific throughput, priority classes and repair travel times.

**Cedar.** The simulated coordinator can queue a review only when the distance spread is at most 0.15 m, the lower estimated drop strictly exceeds 0.60 m and exposure is positive. Policy evaluation errors stop the calculation. The role selector has no authority over private accounts. The live calculation runs in the browser and does not require an AWS cloud deployment.

**Optimization.** With three closures and two equal-cost slots, there are seven choices including no work. Maximize the minimum coverage across single-well outages, then maximize current coverage, prefer fewer repairs and break remaining ties by route key. An independent check looks at all 16 subsets of areas. For each subset, add the capacity of distinct available wells connected to it to the demand outside it. The smallest such sum bounds achievable coverage and equals the network maximum for this model.

## Scenario format

Use **Edit network** or import [storm.json](storm.json). A hosted plan requires the following fields.

| Field | Accepted value |
|---|---|
| `areas`, `demand` | Four distinct area names and four corresponding integer demands from 1 to 100,000. |
| `wells` | Three uniquely named wells. Well and area names must be trimmed and no longer than 15 characters. Names within each group are compared without regard to case. |
| Well fields | `name`, integer `capacity` from 1 to 100,000, `baseline` above zero through 200 m, exactly three `ms` values above zero through 1500 ms, and `links` containing distinct area indices 0–3. |
| `temp`, `role`, `budget` | Integer temperature from −20 to 30 °C, `viewer` or `coordinator`, and one or two repair slots. |
| `closed` | Unique existing pipe keys. For example, `"2-3"` connects the third well to the fourth area using zero-based indices. Use an empty array for all open. |

## Saving, sharing and offline use

- **Guest.** Export a JSON plan for portability. A shared link includes readable scenario data in its URL fragment. Anyone with the link can read it. Use fictional names and values.
- **Private library.** Sign in through the host for up to 30 saved copies. Use **My plans** to reopen or remove a copy. The plan contains applied timings rather than raw audio.
- **History.** Measured and modeled readings stay separate. Records are local to a browser profile and keyed by well name, date and source. Avoid reusing names across villages. Anyone sharing the same profile may see the records. Check printable reports for matching history before sharing.
- **Offline.** Download the offline HTML before disconnecting. Open it with a recent browser supporting WebAssembly and DecompressionStream. Transfer scenarios through JSON. WAV import and synthetic examples work offline. Account access and microphone capture require the online edition.

## Build and verify

Use Node.js 22.13 or later and npm in the repository root.

```sh
npm ci
npm test
node scenario-audit.cjs storm.json
node scenario-audit.cjs
npm start
```

Open [the standalone planner](http://127.0.0.1:4173) and stop the server with Ctrl+C. This local edition uses a Node process for calculations and has simulated roles. Keep it on localhost. The hosted edition includes the account and field workflows.

The submission build passed 29 automated tests. The reproducible audit with seed 20261220 checked 500 synthetic networks, 4,339 repair choices and 17,356 capacity comparisons. It also checked 79 choices with all routes initially closed, rejected ten invalid inputs and tested 90 synthetic echo timings. Run the audit with an exported plan path in place of `storm.json` for a separate check. These results establish agreement for the tested scenarios only.

### Hosted operations

Build using `node web/build.cjs worker/index.js`. The Sites Worker requires the DB binding and [schema migration](web/drizzle). The service trusts the platform identity proxy. Never expose it on a server that accepts a caller-supplied identity header. Reads and removals are scoped to the authenticated owner.

| Request | Behavior |
|---|---|
| GET `/api/session` | Return whether an authenticated owner is present. |
| GET `/api/plans` | Return the owner's saved copies, newest first. |
| POST `/api/plans` | Save with `action`, `title` and `input`, or remove with `action` and `id`. Use the same origin, JSON content type and the `x-wellecho` header set to `1`. Limit requests to 12,000 bytes and titles to 60 characters. |

For the optional AWS SAM package, run `sam validate --lint --region ap-south-1`, `sam build` and `node check-build.js`. With Docker running, `sam local invoke WinterPlanner -e storm.json` exercises the handler locally. The template provides no public endpoint. A production deployment would need a trusted principal independent of user input.

## Troubleshooting

| Symptom | Next check |
|---|---|
| Empty review queue | Check the role, repeat spread, lower estimate and incremental exposure. A well can have a large estimated drop and still fail the policy. |
| Echo rejected | Try the clear synthetic example first, then check recording duration, chirp alignment and competing reflections. Retain rejected trials. |
| Unexpected zero benefit | Check which outage limits the plan. A repaired pipe may improve ordinary service without changing the worst case. |
| Capacity mismatch | Set the recommendation aside, export the scenario and run the independent audit. Preserve the input and error for debugging. |
| Cannot save | Export JSON first. A 401 requires sign-in, 409 indicates a full library and 503 means storage is unavailable. |
| Missing readings on another computer | Local history does not sync with the plan library. Check the original browser profile and well name. |

See the [project overview and credits](README.md) for background, references and attribution.
