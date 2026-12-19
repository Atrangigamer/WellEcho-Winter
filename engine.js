// Each capacity unit is one household allocation for the planning period.
function flow({ areas, demand, wells }, closed = [], omit = -1) {
  const end = wells.length + areas.length + 1;
  const cap = Array.from({ length: end + 1 }, () => Array(end + 1).fill(0));
  wells.forEach((w, i) => {
    cap[0][i + 1] = i === omit ? 0 : w.capacity;
    for (const j of w.links)
      if (!closed.includes(i + "-" + j))
        cap[i + 1][1 + wells.length + j] = demand[j];
  });
  demand.forEach((d, j) => (cap[1 + wells.length + j][end] = d));
  let total = 0;
  // Edmonds-Karp. Reverse residual edges let a shared backup switch areas.
  while (true) {
    const parent = Array(end + 1).fill(-1),
      queue = [0];
    parent[0] = 0;
    for (const u of queue)
      cap[u].forEach((c, v) => {
        if (c > 0 && parent[v] < 0) {
          parent[v] = u;
          queue.push(v);
        }
      });
    if (parent[end] < 0) return total;
    let amount = Infinity;
    for (let v = end; v; v = parent[v])
      amount = Math.min(amount, cap[parent[v]][v]);
    for (let v = end; v; v = parent[v]) {
      cap[parent[v]][v] -= amount;
      cap[v][parent[v]] += amount;
    }
    total += amount;
  }
}
function assess(w, temp) {
  const [a, b, c] = [...w.ms].sort((x, y) => x - y);
  const speed = (t) => 331.3 + 0.606 * t;
  const delta = (t) => (b * speed(t)) / 2000 - w.baseline;
  return {
    median: b,
    raw: delta(20),
    change: delta(temp),
    low: (a * speed(temp - 3)) / 2000 - w.baseline,
    high: (c * speed(temp + 3)) / 2000 - w.baseline,
    repeated: ((c - a) * speed(temp)) / 2000 <= 0.15,
  };
}
function validate({ wells, areas, demand, temp, closed, role }) {
  const num = (n, max) => Number.isFinite(n) && n > 0 && n <= max;
  const label = (s) => typeof s === "string" && s.trim() && s.length <= 15;
  const count = (n) => Number.isInteger(n) && num(n, 100000);
  if (
    !Array.isArray(wells) ||
    wells.length !== 3 ||
    !Array.isArray(areas) ||
    areas.length !== 4 ||
    !areas.every(label) ||
    !Array.isArray(demand) ||
    demand.length !== 4 ||
    !demand.every(count) ||
    !Number.isFinite(temp) ||
    temp < -20 ||
    temp > 30 ||
    !Array.isArray(closed) ||
    !closed.every((k) => typeof k === "string" && /^[0-2]-[0-3]$/.test(k)) ||
    !["viewer", "coordinator"].includes(role)
  )
    throw Error("Invalid network");
  for (const names of [areas, wells.map((w) => w.name)]) {
    if (
      names.some((n) => !label(n) || n !== n.trim()) ||
      new Set(names.map((n) => n.toLowerCase())).size !== names.length
    )
      throw Error("Use unique, trimmed labels");
  }
  for (const w of wells)
    if (
      !label(w.name) ||
      !count(w.capacity) ||
      !num(w.baseline, 200) ||
      !Array.isArray(w.ms) ||
      w.ms.length !== 3 ||
      !w.ms.every((t) => num(t, 1500)) ||
      !Array.isArray(w.links) ||
      new Set(w.links).size !== w.links.length ||
      !w.links.every((i) => Number.isInteger(i) && i >= 0 && i < 4)
    )
      throw Error("Invalid well");
  const keys = wells.flatMap((w, i) => w.links.map((j) => i + "-" + j));
  if (
    new Set(closed).size !== closed.length ||
    closed.some((k) => !keys.includes(k))
  )
    throw Error("Invalid closure");
}
module.exports = { assess, flow, validate };
