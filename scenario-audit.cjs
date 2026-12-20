// Reproducible synthetic acceptance lab. Runs entirely on the local machine.
const assert = require("node:assert/strict");
const planner = require("./planner");
const { analyze, sample } = require("./signal");
const demo = require("./storm.json");
let seed = 20261220;
const rand = (n) => {
  seed = (seed * 16807) % 2147483647;
  return Math.floor((n * seed) / 2147483647);
};
// Independent bound: enumerate subsets of service areas. Each subset is
// limited by the capacity of its neighbouring wells. Count all other demand.
function bound(p, closed, out) {
  let best = Infinity;
  for (let mask = 0; mask < 16; mask++) {
    let n = 0;
    p.demand.forEach((v, j) => {
      if (!(mask & (1 << j))) n += v;
    });
    p.wells.forEach((w, i) => {
      if (
        i !== out &&
        w.links.some((j) => mask & (1 << j) && !closed.includes(i + "-" + j))
      )
        n += w.capacity;
    });
    best = Math.min(n, best);
  }
  return best;
}
function audit(p) {
  const r = planner(p),
    best = r.repairs.best;
  const options = [[]];
  p.closed.forEach((key, i) => {
    options.push([key]);
    if (p.budget === 2)
      for (const prev of p.closed.slice(0, i)) options.push([prev, key]);
  });
  assert.equal(options.length, r.repairs.count);
  let found = false;
  for (const fix of options) {
    const blocked = p.closed.filter((k) => !fix.includes(k));
    const served = bound(p, blocked, -1),
      outages = [0, 1, 2].map((i) => bound(p, blocked, i));
    const floor = Math.min(...outages);
    if (!fix.length) {
      assert.equal(served, r.served);
      assert.deepEqual(outages, r.repairs.baseline.outages);
      outages.forEach((v, i) => {
        assert.equal(r.rows[i].exposed, served - v);
        const row = r.rows[i];
        assert.equal(
          row.allowed,
          p.role === "coordinator" &&
            row.repeated &&
            row.low > 0.6 &&
            served > v,
        );
      });
    }
    assert.ok(
      best.floor > floor ||
        (best.floor === floor &&
          (best.served > served ||
            (best.served === served && best.fix.length <= fix.length))),
    );
    if (best.fix.join() === fix.slice().sort().join()) {
      found = true;
      assert.deepEqual(best.outages, outages);
      assert.equal(best.served, served);
      assert.equal(best.floor, floor);
    }
  }
  assert.ok(found);
  assert.deepEqual(
    r.queue,
    r.rows
      .map((v, i) => i)
      .filter((i) => r.rows[i].allowed)
      .sort((a, b) => r.rows[b].exposed - r.rows[a].exposed),
  );
  return options.length;
}
// Accept either a Field Kit plan or an exported review. Recalculate all results.
if (process.argv[2]) {
  const fs = require("node:fs");
  try {
    const path = process.argv[2];
    if (fs.statSync(path).size > 100000) throw Error("Plan is too large");
    const value = JSON.parse(
      fs.readFileSync(path, "utf8").replace(/^\uFEFF/, ""),
    );
    const input = value.input ?? value;
    const budgets = [1, 2].map((budget) => {
      const p = { ...input, budget };
      const choices = audit(p);
      const { best, baseline } = planner(p).repairs;
      return {
        budget,
        choices,
        restore: best.fix.map((key) => {
          const [i, j] = key.split("-");
          return p.wells[i].name + " → " + p.areas[j];
        }),
        worstBefore: baseline.floor,
        worstAfter: best.floor,
        remainingShortfall: p.demand.reduce((a, b) => a + b) - best.floor,
        criticalOutages: p.wells
          .filter((_, i) => best.outages[i] === best.floor)
          .map((w) => w.name),
      };
    });
    console.log(
      JSON.stringify(
        {
          verified: true,
          budgets,
          benefitOfSecondSlot: budgets[1].worstAfter - budgets[0].worstAfter,
        },
        null,
        2,
      ),
    );
  } catch (e) {
    console.error("Audit failed:", e.message);
    process.exitCode = 1;
  }
  return;
}

let choices = 0;
for (let n = 0; n < 500; n++) {
  const p = structuredClone(demo);
  p.budget = (n % 2) + 1;
  p.temp = rand(51) - 20;
  p.role = n % 3 ? "coordinator" : "viewer";
  p.demand = p.demand.map(() => 1 + rand(500));
  p.wells.forEach((w) => {
    w.links = [0, 1, 2, 3].filter(() => rand(3) > 0);
    w.capacity = 1 + rand(500);
  });
  const keys = p.wells.flatMap((w, i) => w.links.map((j) => i + "-" + j));
  p.closed = keys.filter(() => rand(2));
  choices += audit(p);
}
const full = structuredClone(demo);
full.wells.forEach((w) => {
  w.links = [0, 1, 2, 3];
  w.capacity = 100000;
});
full.demand.fill(100000);
full.closed = full.wells.flatMap((w, i) => w.links.map((j) => i + "-" + j));
assert.equal(audit(full), 79);
assert.equal(planner(full).served, 0);
const invalid = [
  { budget: 0 },
  { budget: 3 },
  { closed: ["0-0", "0-0"] },
  { closed: ["0-3"] },
  { temp: 31 },
  { temp: -21 },
  { role: "admin" },
  { demand: [1, 2, 3, 0] },
  { areas: ["कुआँ", "कुआँ", "A", "B"] },
  { wells: [] },
];
for (const change of invalid)
  assert.throws(() => planner({ ...demo, ...change }));
for (let i = 0; i < 30; i++) {
  const ms = Array.from({ length: 3 }, () => 20 + rand(12481) / 16);
  assert.deepEqual(
    analyze(sample(ms)).map((x) => x.ms),
    ms,
  );
}
console.log(
  JSON.stringify(
    {
      seed: 20261220,
      syntheticNetworks: 500,
      repairChoices: choices,
      capacityComparisons: choices * 4,
      fullyDisconnectedChoices: 79,
      rejectedInvalidInputs: invalid.length,
      syntheticEchoTimings: 90,
      status: "PASS",
    },
    null,
    2,
  ),
);
