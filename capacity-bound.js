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
module.exports = bound;
