# WellEcho | Winter water desk

A local what-if tool for village water coordinators. A drop in water level and the loss of a backup pipe are different events. Explore both before choosing which well to check. All 130 households and all measurements in the example are fictional.

## Run

Use Node.js 22 or later with npm. From this directory run

    npm ci
    npm test
    npm start

Open http://127.0.0.1:4173 in a browser. After installation the app uses only localhost. Stop with Ctrl+C. Keep this demo local. The role selector simulates identities and provides no authentication.

## Reproduce the demo

1. Compare Ridge at 20°C and 2°C. A 0.98 m apparent drop disappears. This is an illustration of temperature bias, not a field measurement.
2. Click River. Its timings disagree. Repeat before considering a review.
3. Select Orchard. Freeze River → East bank. Current coverage remains 130, but the incremental loss if Orchard fails changes from 25 to 55.
4. Expand the calculation to see the actual AWS Cedar policy. Switch to Viewer. The same input now gets DENY. Reset restores the original case.
5. Edit scenario accepts the format in sample.json. Use unique short names, exactly three wells and four areas, positive integer household counts up to 100000, depths in (0,200] m and three round trips in (0,1500] ms per well. Each link is a zero-based area index. Applying edits clears closures. Save review JSON exports the inputs, policy and decisions. Edits live in memory until refresh.

## Implementation and credits

The browser posts to a local Node process. engine.js calculates the estimates and network capacity. planner.js invokes [Cedar](https://github.com/cedar-policy/cedar) through @cedar-policy/cedar-wasm 4.16.0 (Apache-2.0) on each well. The queue contains authorized indices only. No cloud account required. See [graph design](GRAPH.md) and [submission notes](SUBMISSION.md).

Concept inspired by the WellEcho proposal in the user-supplied Breakthrough AWS Hackathon Project Ideas PDF. No PDF assets included. OpenAI Codex generated the implementation, tests, documentation and demo under participant direction. Browser captures used Playwright Core (Apache-2.0), Windows speech synthesis and FFmpeg. These tools are not distributed here.

For planning experiments only. No microphone capture, real-time telemetry, failure prediction, health advice, dispatch or water quality testing.

## Verification

The ten Node tests exercise the policy, signal model, input validation, recovery estimates and HTTP endpoints. An exhaustive minimum-cut oracle checks 256 combinations. For a browser smoke test, follow the five steps above and verify that the viewer queue is empty. With the River → East bank link frozen and Orchard offline, coverage should be 75. Restoring that pipe increases it to 105.

## Why winter matters

[NITI Aayog documents frozen distribution pipes in Ladakh](https://www.niti.gov.in/sites/default/files/2025-10/Compendium_on_All_Weather_Tap_Water_Supply_in_the_Higher_Reaches_of_the_Himalayas.pdf#page=70). [Echo-based measurement](https://www.bris.in.ua/en/urovnemer) and [network criticality](https://www.tandfonline.com/doi/full/10.1080/15732479.2020.1751664) have existing precedents. This experiment combines both with a review policy. It makes no claim to have invented the individual methods.
