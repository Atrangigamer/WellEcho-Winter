const test = require("node:test"),
  assert = require("node:assert/strict");
const plan = require("./planner"),
  { flow } = require("./engine");
const sample = {
  ...require("./sample.json"),
  temp: 2,
  closed: [],
  role: "coordinator",
};
test("cold correction removes the apparent drop", () => {
  const r = plan(sample).rows[0];
  assert.ok(r.raw > 0.98 && Math.abs(r.change) < 0.001 && !r.allowed);
});
test("Cedar rejects noisy readings even with exposure", () => {
  const s = structuredClone(sample);
  s.wells[1].ms = [120, 140, 160];
  assert.deepEqual(plan(s).queue, []);
});
test("Cedar enforces role and ranks accepted cases", () => {
  assert.deepEqual(plan({ ...sample, role: "viewer" }).queue, []);
  assert.deepEqual(plan({ ...sample, temp: 20 }).queue, [0, 1]);
});
test("lost backup increases marginal loss without double counting", () => {
  assert.equal(plan(sample).rows[1].exposed, 25);
  assert.equal(plan({ ...sample, closed: ["2-3"] }).rows[1].exposed, 55);
  const p = plan({ ...sample, closed: ["1-2", "2-3"] });
  assert.equal(p.served, 105);
  assert.equal(p.rows[1].exposed, 30);
});
test("invalid data blocked", () => {
  for (const input of [
    { temp: null },
    { role: "admin" },
    { demand: [1, -1, 2, 3] },
    { closed: ["4-0"] },
    { wells: [] },
  ])
    assert.throws(() => plan({ ...sample, ...input }));
});
test("all pipe states and single outages agree with independent exhaustive min-cut", () => {
  const edges = sample.wells.flatMap((w, i) => w.links.map((j) => [i, j]));
  for (let bits = 0; bits < 64; bits++)
    for (let omit = -1; omit < 3; omit++) {
      const closed = edges
        .filter((_, i) => bits & (1 << i))
        .map((e) => e.join("-"));
      let min = Infinity;
      for (let mask = 0; mask < 128; mask++) {
        const inside = (i) => !!(mask & (1 << i));
        let cost = 0;
        sample.wells.forEach((w, i) => {
          if (!inside(i) && i !== omit) cost += w.capacity;
        });
        sample.demand.forEach((d, j) => {
          if (inside(j + 3)) cost += d;
        });
        edges.forEach(([i, j], k) => {
          if (!(bits & (1 << k)) && inside(i) && !inside(j + 3))
            cost += sample.demand[j];
        });
        min = Math.min(min, cost);
      }
      assert.equal(flow(sample, closed, omit), min);
    }
});
test("duplicate names and nonexistent closures rejected", () => {
  for (const args of [
    { areas: ["A", "a", "B", "C"] },
    { closed: ["1-0"] },
    { closed: ["2-3", "2-3"] },
  ])
    assert.throws(() => plan({ ...sample, ...args }));
});
test("restoring the backup recovers 30 only in the Orchard outage", () => {
  const p = plan({ ...sample, closed: ["2-3"] });
  assert.equal(p.openServed, p.served);
  assert.equal(p.rows[1].withoutWell, 75);
  assert.equal(
    p.openServed - p.rows[1].openExposure - p.rows[1].withoutWell,
    30,
  );
});
test("every closure and outage has bounded recovery and consistent Cedar decisions", () => {
  const keys = sample.wells.flatMap((w, i) => w.links.map((j) => i + "-" + j));
  for (let mask = 0; mask < 64; mask++) {
    const closed = keys.filter((_, i) => mask & (1 << i));
    const p = plan({ ...sample, closed });
    assert.ok(p.served <= p.openServed);
    for (const [i, r] of p.rows.entries()) {
      assert.ok(r.withoutWell >= 0 && r.withoutWell <= p.served);
      assert.ok(p.openServed - r.openExposure >= r.withoutWell);
      assert.equal(r.allowed, i === 1 && r.exposed > 0);
    }
  }
});
test("HTTP rejects bad JSON, invalid data, oversized posts and unknown files", async (t) => {
  const server = require("./server");
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  const post = (body) =>
    fetch(url + "/plan", {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
    });
  for (const data of ["{", "{}", " ".repeat(16001)])
    assert.equal((await post(data)).status, 400);
  assert.equal((await fetch(url + "/server.js")).status, 404);
  assert.equal((await fetch(url + "/")).status, 200);
  assert.deepEqual((await (await post(JSON.stringify(sample))).json()).queue, [
    1,
  ]);
});
