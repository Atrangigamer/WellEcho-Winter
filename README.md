# WellEcho | Winter water desk

[Open WellEcho](https://wellecho-winter.moulikgupta35.chatgpt.site/) · [Sign in](https://wellecho-winter.moulikgupta35.chatgpt.site/login) · [Watch the Winter Hacks demo](https://youtu.be/FJh3kXKl5wI)

[**Download the PowerPoint**](https://github.com/Atrangigamer/WellEcho-Winter/raw/refs/heads/main/WellEcho.pptx) · [**Project guide and test protocol**](GUIDE.md)

A what-if tool for village water coordinators. A drop in water level and the loss of a backup pipe are different events. Explore both before choosing which well to check. All 130 households and all measurements in the example are fictional.

## Public planner

Use **Edit network** to change the three wells, four areas, allocations and routes. Cedar runs in the browser. **Share** encodes a snapshot in the URL fragment. Anyone with that link can read the scenario. Keep data fictional. Sign in with ChatGPT to save up to 30 plans per account. Use **My plans** to reopen or remove copies. The role selector simulates review policy independently of login.

Echo Lab can play and record three chirps after you choose the microphone test and grant permission. Use low volume in a quiet room. Device processing or reflections may cause rejection or a wrong peak. Raw audio stays in memory in the browser. Only applied timings enter a plan. A detected return cannot identify a water surface. Use Check a known distance with an independent reference and the appropriate temperature. For example, at 20 °C a 5 m reflector implies a round trip near 29.12 ms. Keep the speaker and microphone together. Record repeated trials and rejected runs separately. The 20–800 ms search interval excludes close reflectors. No physical accuracy has been established.

## Using the browser field kit

- Select हिन्दी for the Hindi interface. Technical details, code and some diagnostic text remain in English.
- Village map shows schematic connections only. Select East bank and close River to see how losing one backup changes exposure. Connection counts alone cannot establish capacity.
- History accepts measured depths and model estimates separately, one reading per well name, calendar date and source. The example never enters reports. Records use this browser's local storage and are visible to other people sharing the same browser profile. Separate villages by using distinct well names. No history sync or backup is implied.
- Enter an independently known distance before analysing pulses. Export trials includes rejected analyses. Mean absolute error is computed only for accepted returns in the selected source group. Microphone permission failures do not generate a recording. Physical accuracy has not been established.
- Download the offline HTML and open it with a recent browser supporting WebAssembly and DecompressionStream. The planner, Cedar policy, synthetic audio, WAV import and report generation travel with it. Use Export plan and Import plan for network scenarios. Cloud saves and microphone capture are online features. Browser storage for locally opened files varies by device.
- Download inspection report creates a self-contained printable HTML file. It includes matching local readings. Check for private data before sharing.

## Run the standalone version

Use Node.js 22.13 or later with npm. From this directory run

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

The standalone browser posts to a local Node process. engine.js calculates the estimates and network capacity. planner.js invokes [Cedar](https://github.com/cedar-policy/cedar) through @cedar-policy/cedar-wasm 4.16.0 (Apache-2.0) on each well. The queue contains authorized indices only. No cloud account required. See [graph design](GRAPH.md) and [submission notes](SUBMISSION.md).

Concept inspired by the WellEcho proposal in the user-supplied Breakthrough AWS Hackathon Project Ideas PDF. No PDF assets included. OpenAI Codex generated the implementation, tests, documentation and demo under participant direction. Browser captures used Playwright Core (Apache-2.0), Windows speech synthesis and FFmpeg. These tools are not distributed here.

For planning experiments only. No real-time telemetry, failure prediction, health advice, dispatch or water quality testing.

## Independent repair check

After npm ci, run `node scenario-audit.cjs storm.json` or substitute a plan exported from Field Kit. The checker recomputes service using every subset of neighbourhoods, verifies the repair ranking and lists the extra households covered by a second repair. It prints the remaining shortfall and the limiting outages. No upload or AWS credentials are needed.

Run `node scenario-audit.cjs` without a file for the reproducible test suite. It checks 500 synthetic networks, an all-closed stress case, ten invalid inputs and ninety synthetic echo timings. These exercises test implementation consistency. They do not establish real-world accuracy.

## Verification

The 29 Node tests exercise the policy, signal model, input validation, recovery estimates and HTTP endpoints. An exhaustive minimum-cut oracle checks 256 combinations. For a browser smoke test, follow the five steps above and verify that the viewer queue is empty. With the River → East bank link frozen and Orchard offline, coverage should be 75. Restoring that pipe increases it to 105.

## Hosted build

Run `node web/build.cjs worker/index.js` after npm ci. The generated module serves the browser assets and private plan API. Use a Sites Worker with the DB binding and web/drizzle migration. This service relies on the Sites identity proxy to supply the authenticated user ID. Never expose it behind an untrusted forwarding layer. The hosted tests exercise two synthetic identities with SQLite. They do not perform a real account login.

## Why winter matters

[NITI Aayog documents frozen distribution pipes in Ladakh](https://www.niti.gov.in/sites/default/files/2025-10/Compendium_on_All_Weather_Tap_Water_Supply_in_the_Higher_Reaches_of_the_Himalayas.pdf#page=70). [Echo-based measurement](https://www.bris.in.ua/en/urovnemer) and [network criticality](https://www.tandfonline.com/doi/full/10.1080/15732479.2020.1751664) have existing precedents. This experiment combines both with a review policy. It makes no claim to have invented the individual methods.

## Compare repairs

Open **Try three frozen pipes** and select **Two repairs**. Seven plans include doing nothing, three single repairs and three pairs. The best pair restores Ridge → Upper lane and Orchard → Old school. With all wells operating, coverage rises from 65 to 130. If any one well stops, the worst case improves from 35 to 75. Use the orange buttons to change the freeze pattern. This comparison assumes each repair consumes one equal slot and does not dispatch a crew.

## AWS SAM workspace

The same planner powers the web app and a private AWS Lambda handler. With AWS SAM CLI, Node and npm installed, run these from the repository root.

    sam validate --lint --region ap-south-1
    sam build
    node check-build.js

The last command invokes the packaged JavaScript handler in the local Node runtime and verifies it against the browser backend. For a container run with Docker active, use `sam local invoke WinterPlanner -e storm.json`. No deployment is required. No public route is configured. The sample caller supplies its demo role, so never expose this handler as an authenticated service without binding the principal to trusted identity claims.


## Echo Lab

Select Orchard, scroll to Echo Lab and try the two synthetic examples. The clear case resolves three peaks near 127.56 ms. Competing echoes disable Apply. Applying an accepted set replaces the selected well's timings and recalculates the review. A compatible recording is decoded locally in the browser. The server gets the timings and source label only.

The experiment requires exactly three seconds of mono WAV under 2 MB. Each second starts with a 12 ms Hann-windowed linear sweep from 450 Hz to 3550 Hz within its first 150 ms. The browser resamples at 16 kHz. signal.js defines the reference and deterministic synthetic generator. A matched filter looks 20–800 ms after the reference in each frame. A noise threshold, relative amplitude tests and competing-peak checks reject some unreliable inputs. These checks cannot distinguish a water surface from another strong reflector. Never infer water safety or pump status from this prototype.


