const assert = require("node:assert/strict");
const data = require("./storm.json");
const plan = require("./planner");
const { handler } = require("./.aws-sam/build/WinterPlanner/lambda.js");
handler(data)
  .then((result) => {
    assert.deepEqual(result, plan(data));
    assert.equal(result.repairs.best.floor, 75);
    assert.equal(result.repairs.baseline.floor, 35);
    console.log("Packaged handler matches local planner", result.repairs.best);
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
