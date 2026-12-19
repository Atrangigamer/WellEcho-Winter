const { flow } = require("./engine");

// Exhaustively compare equal-cost repair sets with a budget of one or two.
// Maximize worst-case service, then current service, then minimize work.
function compare(a, b) {
  return (
    b.floor - a.floor ||
    b.served - a.served ||
    a.fix.length - b.fix.length ||
    a.fix.join().localeCompare(b.fix.join())
  );
}
function repairs(input) {
  const { closed, wells, budget = 1 } = input;
  if (![1, 2].includes(budget)) throw Error("Invalid budget");
  const choices = [[]];
  for (const key of [...closed].sort()) {
    for (const subset of choices.slice())
      if (subset.length < budget) choices.push([...subset, key]);
  }
  const trials = choices.map((fix) => {
    const blocked = closed.filter((key) => !fix.includes(key));
    const served = flow(input, blocked);
    const outages = wells.map((_, i) => flow(input, blocked, i));
    return { fix, served, outages, floor: Math.min(...outages) };
  });
  const baseline = trials[0];
  trials.sort(compare);
  return {
    budget,
    baseline,
    best: trials[0],
    count: trials.length,
    alternatives: trials.slice(1, 4),
  };
}
module.exports = repairs;
