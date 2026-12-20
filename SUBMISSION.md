# WellEcho | Which well should we check first?

On a freezing morning, a village water coordinator has one inspection slot. Cold air can distort echo-based depth estimates. A frozen backup pipe can leave a neighbourhood dependent on one well even while every tap still works.

WellEcho takes three echo timings per well, compares fixed and temperature-adjusted depths, and rejects inconsistent readings. A maximum-flow model removes one well at a time to measure the additional households that would lose coverage. In the synthetic village, freezing one backup link raises Orchard’s potential shortfall from 25 to 55 households.

AWS Cedar runs locally via cedar-wasm. It permits a simulated coordinator to queue a review only when the readings agree, the drop clears a margin and households would lose coverage. A viewer gets denied. The demo shows the policy and both decisions.

This is a planning prototype using synthetic data. The current [hosted version](https://wellecho-winter.moulikgupta35.chatgpt.site/) adds an optional in-browser microphone test, account libraries and shared snapshots. Candidate echoes need independent verification. WellEcho does not predict pump failure. Next comes a comparison with instrument readings and actual operator decisions.

AI disclosure — OpenAI Codex generated the code, tests, documentation and narrated demo under participant direction. The initial idea came from the supplied Breakthrough AWS Hackathon Project Ideas PDF. Cedar is Apache-2.0. See the README for tool credits.

## Repair and signal experiments

Echo Lab derives candidate timings from three controlled chirps, using browser-side correlation and rejection of ambiguous peaks. In a separate three-pipe freeze scenario, the planner compares seven feasible plans with a two-repair budget. The best plan raises worst-case coverage from 35 to 75 homes across single-well outages. These are simulated allocations. AWS SAM CLI validated and built a private Lambda package. Its handler matched the local planner under Node.js. No cloud deployment is claimed.
