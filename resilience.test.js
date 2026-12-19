const test = require("node:test");
const assert = require("node:assert/strict");
const { flow } = require("./engine");
const plan = require("./planner");
const { handler } = require("./lambda");
const base = {
  ...require("./sample.json"),
  temp: 2,
  role: "coordinator",
  closed: [],
};
const keys = base.wells.flatMap((w, i) => w.links.map((j) => i + "-" + j));
test("AWS handler and local service agree on the same scenario", async () => {
  const input = { ...base, closed: ["1-2", "2-3"], budget: 2 };
  assert.deepEqual(await handler(input), plan(input));
  await assert.rejects(handler({ ...input, budget: 3 }));
  await assert.rejects(handler({ ...input, closed: [["1-2"]] }));
});
test("every repair choice matches a brute force search over all closure masks", () => {
  for (let mask = 0; mask < 64; mask++) {
    const closed = keys.filter((_, i) => mask & (1 << i));
    for (const budget of [1, 2]) {
      const { best, count } = plan({ ...base, budget, closed }).repairs;
      let checked = 0;
      for (let rest = 0; rest < 64; rest++) {
        if (rest & ~mask) continue;
        const remaining = keys.filter((_, i) => rest & (1 << i));
        const cost = closed.length - remaining.length;
        if (cost > budget) continue;
        checked++;
        const worst = Math.min(
          ...[0, 1, 2].map((i) => flow(base, remaining, i)),
        );
        const served = flow(base, remaining);
        assert.ok(
          best.floor > worst ||
            (best.floor === worst &&
              (best.served > served ||
                (best.served === served && best.fix.length <= cost))),
        );
      }
      assert.equal(checked, count);
      assert.ok(best.fix.every((k) => closed.includes(k)));
      assert.deepEqual(
        plan({ ...base, budget, closed: closed.slice().reverse() }).repairs
          .best,
        best,
      );
    }
  }
});
test("no frozen pipes means no work", () => {
  const r = plan(base).repairs;
  assert.deepEqual(r.best.fix, []);
  assert.equal(r.count, 1);
});
test("two repairs can restore coverage missed by one", () => {
  const input = { ...base, closed: ["0-0", "1-2", "2-3"] };
  const one = plan(input).repairs.best,
    two = plan({ ...input, budget: 2 }).repairs.best;
  assert.ok(two.floor > one.floor);
  assert.equal(two.served, 130);
});
