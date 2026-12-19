const $ = (id) => document.getElementById(id);
const label = (id, t) => ($(id).textContent = t);
const fmt = (n) => (Math.abs(n) < 0.005 ? "0.00" : n.toFixed(2));
const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
let frozen = [];
let data,
  selected = 1,
  run = 0,
  report;
function render() {
  const { input: p, result: r } = report;
  const i = selected,
    w = p.wells[i],
    a = r.rows[i],
    first = r.queue[0];
  label("degrees", p.temp + "°C");
  label(
    "title",
    first === undefined
      ? "No review queued"
      : "Check " + p.wells[first].name + " first",
  );
  label(
    "why",
    first === undefined
      ? p.role === "viewer"
        ? "Viewer mode cannot queue inspections."
        : "No well meets every review condition."
      : "If this well stops, " +
          r.rows[first].exposed +
          " fewer households could be supplied this round.",
  );
  label("coverage", r.served + " / " + r.total);
  label(
    "impact",
    w.name +
      " offline • " +
      a.withoutWell +
      " / " +
      r.total +
      " still covered. " +
      (p.closed.length
        ? (p.closed.length === 1
            ? "Restoring this pipe would recover "
            : "Restoring all frozen pipes would recover ") +
          (r.openServed - a.openExposure - a.withoutWell) +
          " allocations in that outage."
        : "Freeze a pipe to test the backup."),
  );
  label(
    "queue",
    "Review order  ·  " +
      (r.queue.map((k) => p.wells[k].name).join(" → ") || "None"),
  );
  const y = (k) => 45 + 77 * k,
    z = (j) => 30 + 61 * j;
  let svg = "";
  p.wells.forEach((v, k) =>
    v.links.forEach((j) => {
      const off = p.closed.includes(k + "-" + j);
      svg +=
        '<path d="M155 ' +
        y(k) +
        " C245 " +
        y(k) +
        " 245 " +
        z(j) +
        " 335 " +
        z(j) +
        '" stroke="' +
        (off ? "#bf5018" : k === i ? "#008675" : "#bdd0dc") +
        '" stroke-width="5" fill="none" ' +
        (off ? 'stroke-dasharray="6 6"' : "") +
        "/>";
    }),
  );
  function box(x, h, s, on) {
    return (
      '<rect x="' +
      x +
      '" y="' +
      (h - 22) +
      '" width="155" height="44" rx="10" fill="' +
      (on ? "#103b50" : "#eff4f7") +
      '"/><text x="' +
      (x + 77) +
      '" y="' +
      (h + 4) +
      '" text-anchor="middle" fill="' +
      (on ? "white" : "#103b50") +
      '">' +
      esc(s) +
      "</text>"
    );
  }
  p.wells.forEach(
    (v, k) => (svg += box(0, y(k), v.name + " · " + v.capacity, k === i)),
  );
  p.areas.forEach(
    (s, j) => (svg += box(335, z(j), s + " · " + p.demand[j], false)),
  );
  $("graph").innerHTML = svg;
  const max = Math.max(
    0.6,
    ...r.rows.flatMap((t) => [Math.abs(t.raw), Math.abs(t.change)]),
  );
  const bar = (n) =>
    '<span class="bar" data-share="' + (100 * Math.abs(n)) / max + '"></span>';
  $("rows").innerHTML = r.rows
    .map(
      (t, k) =>
        '<button class="row" aria-pressed="' +
        (k === i) +
        '"><span>' +
        esc(p.wells[k].name) +
        " &nbsp; <em>" +
        (!t.repeated
          ? "Repeat test"
          : t.low > 0.6
            ? "Drop flagged"
            : "Below threshold") +
        "</em></span><span>" +
        t.exposed +
        " homes</span><span>" +
        bar(t.raw) +
        bar(t.change) +
        "</span><b>" +
        fmt(t.raw) +
        " → " +
        fmt(t.change) +
        "</b></button>",
    )
    .join("");
  document
    .querySelectorAll(".bar")
    .forEach((el) => (el.style.width = el.getAttribute("data-share") + "%"));
  document.querySelectorAll(".row").forEach(
    (el, k) =>
      (el.onclick = () => {
        selected = k;
        window.clearEcho?.();
        render();
      }),
  );
  const reason =
    p.role === "viewer"
      ? "Viewer role"
      : !a.repeated
        ? "Readings disagree"
        : a.low <= 0.6
          ? "Lower estimate ≤ 0.60 m"
          : !a.exposed
            ? "Backup covers demand"
            : "Repeated drop with uncovered demand";
  label(
    "decision",
    w.name + "   /   " + (a.allowed ? "ALLOW" : "DENY") + "   ·   " + reason,
  );
  label(
    "math",
    "Round trips (ms) " +
      w.ms.join(" / ") +
      " • Baseline " +
      w.baseline +
      " m • Median × (331.3 + 0.606 × " +
      p.temp +
      ") / 2000 − baseline = " +
      fmt(a.change) +
      " m. Range " +
      fmt(a.low) +
      " to " +
      fmt(a.high) +
      " m using extremes and ±3°C. Allow only for a coordinator with spread ≤ 0.15 m, lower bound > 0.60 m and additional loss > 0. Bars show magnitude. Cedar " +
      r.version,
  );
  label("policy", r.policy);
  renderRepairs(p, r);
}
async function update(d = data, reset = false) {
  const n = ++run;
  const editing = dlg.open;
  const input = {
    ...d,
    temp: Number($("temp").value),
    role: $("role").value,
    closed: reset ? [] : [...frozen],
    budget: reset ? 1 : Number($("budget").value),
  };
  $("export").disabled = true;
  try {
    const res = await fetch("/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw Error();
    const result = await res.json();
    if (n !== run) return;
    if (reset) window.clearEcho?.();
    data = d;
    report = { input, result };
    if (reset) {
      frozen = [];
      $("budget").value = "1";
      $("closures").replaceChildren();
      d.wells.forEach((w, i) =>
        w.links.forEach((j) => {
          const b = document.createElement("button");
          b.textContent = w.name + " → " + d.areas[j];
          const key = i + "-" + j;
          b.dataset.key = key;
          b.onclick = () => {
            frozen = frozen.includes(key)
              ? frozen.filter((k) => k !== key)
              : [...frozen, key];
            update();
          };
          $("closures").append(b);
        }),
      );
      $("preset").disabled = $("closures").children.length < 3;
      $("pipe").replaceChildren(new Option("All pipes open", ""));
      d.wells.forEach((w, i) =>
        w.links.forEach((j) =>
          $("pipe").add(new Option(w.name + " → " + d.areas[j], i + "-" + j)),
        ),
      );
    }
    render();
    label("error", "");
    $("results").hidden = false;
    $("edit").disabled = false;
    $("export").disabled = false;
    return true;
  } catch {
    if (n !== run) return false;
    if (editing) {
      $("export").disabled = !report;
      return false;
    }
    report = null;
    $("results").hidden = true;
    label("title", "Calculation unavailable");
    label("why", "");
    label("degrees", "");
    label("error", "Check the local server and reset to retry.");
    return false;
  }
}
async function reset() {
  selected = 1;
  $("temp").value = 2;
  $("role").value = "coordinator";
  try {
    const response = await fetch("/sample.json");
    if (!response.ok) throw Error();
    await update(await response.json(), true);
  } catch {
    run++;
    report = null;
    $("results").hidden = true;
    $("export").disabled = true;
    label("title", "Sample unavailable");
    label("why", "");
    label("error", "Restart the local server and reset to retry.");
  }
}
$("reset").onclick = reset;
for (const id of ["temp", "role", "budget"]) $(id).oninput = () => update();
$("pipe").oninput = () => {
  frozen = $("pipe").value ? [$("pipe").value] : [];
  update();
};
$("preset").onclick = () => {
  const keys = Array.from($("closures").children, (b) => b.dataset.key);
  const example = ["0-0", "1-2", "2-3"];
  frozen = example.every((k) => keys.includes(k)) ? example : keys.slice(0, 3);
  update();
};
function renderRepairs(p, r) {
  const { best, baseline, count, alternatives } = r.repairs;
  const name = (key) => {
    const [i, j] = key.split("-");
    return p.wells[i].name + " → " + p.areas[j];
  };
  const names = (plan) => plan.fix.map(name).join(" + ") || "No repairs";
  for (const b of $("closures").children) {
    const off = p.closed.includes(b.dataset.key);
    b.setAttribute("aria-pressed", String(off));
    b.textContent = (off ? "Frozen · " : "Open · ") + name(b.dataset.key);
  }
  $("pipe").querySelector('[value="multi"]')?.remove();
  if (p.closed.length > 1) {
    const opt = new Option(p.closed.length + " frozen · see planner", "multi");
    opt.disabled = true;
    $("pipe").add(opt);
    $("pipe").value = "multi";
  } else $("pipe").value = p.closed[0] || "";
  label(
    "repairResult",
    p.closed.length
      ? names(best) + "  ·  " + count + " plans compared"
      : "All pipes open. Select a pipe above to test a closure.",
  );
  $("comparison").innerHTML = [
    "All wells running",
    ...p.wells.map((w) => w.name + " offline"),
    "Worst single outage",
  ]
    .map((s, k) => {
      const val = (t) =>
        k === 0 ? t.served : k === 4 ? t.floor : t.outages[k - 1];
      return (
        '<div class="measure"><span>' +
        esc(s) +
        '</span><progress aria-label="' +
        (k + 1) +
        ' coverage after repairs" max="' +
        r.total +
        '" value="' +
        val(best) +
        '"></progress><strong>' +
        val(baseline) +
        " → " +
        val(best) +
        "</strong></div>"
      );
    })
    .join("");
  $("options").replaceChildren();
  for (const option of alternatives) {
    const line = document.createElement("p");
    line.textContent =
      names(option) +
      " · " +
      option.floor +
      " worst case · " +
      option.served +
      " all wells running";
    $("options").append(line);
  }
  if (!alternatives.length) label("options", "No frozen pipes to compare.");
}
const dlg = document.querySelector("dialog"),
  area = document.querySelector("textarea");
$("edit").onclick = () => {
  area.value = JSON.stringify(data, null, 2);
  label("bad", "");
  dlg.showModal();
};
$("cancel").onclick = () => dlg.close();
$("form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const { areas, demand, wells } = JSON.parse(area.value);
    if (await update({ areas, demand, wells }, true)) {
      dlg.close();
      return;
    }
  } catch {}
  label(
    "bad",
    "Invalid input. Check unique names, positive values, links and network size.",
  );
};
$("export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
  );
  a.download = "well-review.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
reset();
