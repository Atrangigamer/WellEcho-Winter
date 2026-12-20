const portable = document.documentElement.hasAttribute("data-portable");
let hindi = false;
try {
  hindi = localStorage.getItem("wellLang") === "hi";
} catch {}
const say = (en, hi) => (hindi ? hi : en);
let focusArea = -1,
  historyIndex = 1,
  exampleMode = false;
const routeKey = (i, j) => i + "-" + j;
function connections(p, j) {
  return p.wells
    .map((w, i) => i)
    .filter(
      (i) => p.wells[i].links.includes(j) && !p.closed.includes(routeKey(i, j)),
    );
}
function fieldRender() {
  const { input: p, result: r } = report;
  const coords = [
    [18, 17],
    [28, 49],
    [17, 83],
    [77, 12],
    [65, 37],
    [82, 62],
    [65, 87],
  ];
  let lines =
    '<path d="M-10 84Q200 0 290 162T630 220" stroke="#fff" fill="none" stroke-width="22"/><path d="M302 -10Q195 90 328 225T230 370" stroke="#aeddec" stroke-width="16" fill="none"/>';
  const group = $("pins");
  group.replaceChildren();
  function pin(index, title, sub, tone, on, fn) {
    const b = document.createElement("button");
    const [x, y] = coords[index];
    b.style.cssText = "left:" + x + "%;top:" + y + "%;--tone:" + tone;
    if (index < 3) b.className = "well";
    b.setAttribute("aria-pressed", String(on));
    b.textContent = title;
    if (sub) {
      const tag = document.createElement("b");
      tag.textContent = sub;
      b.append(tag);
    }
    b.onclick = fn;
    group.append(b);
  }
  const switches = $("switches");
  switches.replaceChildren();
  p.wells.forEach((w, i) => {
    pin(
      i,
      "◉ " + w.name,
      "",
      "#143e56",
      focusArea < 0 && i === selected,
      () => {
        focusArea = -1;
        selected = i;
        window.clearEcho();
        render();
      },
    );
    w.links.forEach((j) => {
      const key = routeKey(i, j),
        closed = p.closed.includes(key),
        active = focusArea >= 0 ? focusArea === j : i === selected;
      const [x, y] = coords[i],
        [a, b] = coords[j + 3];
      lines +=
        '<line x1="' +
        x * 6 +
        '" y1="' +
        y * 3.4 +
        '" x2="' +
        a * 6 +
        '" y2="' +
        b * 3.4 +
        '" stroke="' +
        (closed ? "#bd492e" : active ? "#00796c" : "#89aaba") +
        '" stroke-width="' +
        (active ? 5 : 3) +
        '" ' +
        (closed ? 'stroke-dasharray="8 5"' : "") +
        "/>";
      if (active) {
        const btn = document.createElement("button");
        btn.textContent =
          (closed ? say("Reopen", "खोलें") : say("Close", "बंद करें")) +
          " · " +
          w.name +
          " → " +
          p.areas[j];
        btn.onclick = () =>
          document.querySelector('#closures [data-key="' + key + '"]').click();
        switches.append(btn);
      }
    });
  });
  $("paths").innerHTML = lines;
  p.areas.forEach((name, j) => {
    const n = connections(p, j).length;
    pin(
      3 + j,
      name,
      n + say(" open", " खुले"),
      ["#b13624", "#925300", "#007567"][Math.min(2, n)],
      j === focusArea,
      () => {
        focusArea = j;
        fieldRender();
      },
    );
  });
  const j = focusArea,
    w = p.wells[selected],
    a = r.rows[selected];
  $("routeInfo").innerHTML =
    j < 0
      ? "<strong>" +
        esc(w.name) +
        "</strong>" +
        say(
          "Households losing coverage if offline",
          "बंद होने पर प्रभावित घर",
        ) +
        " · " +
        a.exposed +
        " / " +
        r.total
      : "<strong>" +
        esc(p.areas[j]) +
        "</strong>" +
        say("Demand", "मांग") +
        " · " +
        p.demand[j] +
        "<br>" +
        say("Open sources", "खुले स्रोत") +
        " · " +
        (connections(p, j)
          .map((i) => esc(p.wells[i].name))
          .join(", ") || "—");
  $("historyWell").replaceChildren(
    ...p.wells.map((w, i) => new Option(w.name, String(i))),
  );
  $("historyWell").value = String(historyIndex);
  drawHistory();
}
function today() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
$("logged").max = $("logged").value = today();
const storageKey = "wellecho.depth.v1";
function readings() {
  try {
    const items = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (
      !Array.isArray(items) ||
      !items.every(
        (r) =>
          typeof r.name === "string" &&
          /^\d{4}-\d\d-\d\d$/.test(r.date) &&
          Number.isFinite(r.depth) &&
          r.depth > 0 &&
          r.depth <= 300 &&
          ["manual", "model"].includes(r.source),
      )
    )
      throw Error();
    return items;
  } catch {
    label(
      "logStatus",
      say(
        "Local history unavailable. Enable browser storage.",
        "इतिहास के लिए ब्राउज़र स्टोरेज चालू करें।",
      ),
    );
    return null;
  }
}
function writeLog(list) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(list));
    label("logStatus", say("Stored on this device.", "इस डिवाइस पर सहेजा।"));
    return true;
  } catch {
    label("logStatus", say("Could not save locally.", "सहेजा नहीं गया।"));
    return false;
  }
}
function historyFor(name, list) {
  return (list || [])
    .filter((row) => row.name === name)
    .sort((a, b) => a.date.localeCompare(b.date));
}
const sourceLabel = (s) =>
  s === "manual" ? say("Measured", "मापा गया") : say("Model", "मॉडल");
function drawHistory() {
  const w = report.input.wells[historyIndex],
    a = report.result.rows[historyIndex];
  const model = $("source").value === "model";
  $("depth").readOnly = model;
  if (model) $("depth").value = (w.baseline + a.change).toFixed(3);
  $("example").textContent = exampleMode
    ? say("Back to my readings", "मेरे आँकड़े")
    : say("View example", "उदाहरण देखें");
  const list = readings();
  const rows = exampleMode
    ? [17, 17.4, 17.1, 17.9, 18.2].map((depth, i) => ({
        date: "2026-01-0" + (i + 1),
        depth,
        source: "model",
      }))
    : historyFor(w.name, list);
  const target = $("logRows");
  target.replaceChildren();
  const chart = $("timeline");
  label(
    "trendKey",
    exampleMode
      ? say(
          "Fictional example only · excluded from reports",
          "काल्पनिक उदाहरण · रिपोर्ट में नहीं",
        )
      : say(
          "● Independent measurement   ◆ Model estimate · lines join same-source readings",
          "● स्वतंत्र माप   ◆ मॉडल अनुमान · रेखाएँ एक ही स्रोत के बिंदुओं को जोड़ती हैं",
        ),
  );
  if (!rows.length) {
    label("trend", say("No entries yet", "अभी कोई प्रविष्टि नहीं"));
    chart.innerHTML =
      '<text x="280" y="118" text-anchor="middle" fill="#426375">' +
      say("Add readings or preview the example", "माप जोड़ें या उदाहरण देखें") +
      "</text>";
    return;
  }
  const first = rows[0],
    last = rows.at(-1);
  label(
    "trend",
    (exampleMode ? say("Example", "उदाहरण") : w.name) +
      " · " +
      last.depth +
      " m · " +
      last.date,
  );
  const low = rows.reduce((n, r) => Math.min(n, r.depth), 300) - 0.1,
    high = rows.reduce((n, r) => Math.max(n, r.depth), 0) + 0.1;
  const x = (r) =>
    first.date === last.date
      ? 290
      : 67 +
        (448 * (Date.parse(r.date) - Date.parse(first.date))) /
          (Date.parse(last.date) - Date.parse(first.date));
  const y = (r) => 24 + (163 * (r.depth - low)) / (high - low);
  let svg = "";
  for (let k = 0; k < 5; k++) {
    let yy = 24 + (163 * k) / 4;
    svg +=
      '<path d="M62 ' +
      yy +
      'H530" stroke="#c4dadd"/><text x="55" y="' +
      (yy + 5) +
      '" text-anchor="end">' +
      (low + ((high - low) * k) / 4).toFixed(2) +
      "</text>";
  }
  svg +=
    '<text x="62" y="220">' +
    first.date +
    '</text><text x="530" y="220" text-anchor="end">' +
    last.date +
    "</text>";
  for (const s of ["manual", "model"]) {
    const pts = rows.filter((r) => r.source === s),
      color = s === "manual" ? "#007569" : "#aa5318";
    if (pts.length > 1)
      svg +=
        '<polyline fill="none" stroke="' +
        color +
        '" stroke-width="3" points="' +
        pts.map((r) => x(r) + "," + y(r)).join(" ") +
        '"/>';
    for (const r of pts)
      svg +=
        '<g transform="translate(' +
        x(r) +
        " " +
        y(r) +
        ')" fill="' +
        color +
        '"><title>' +
        r.date +
        " · " +
        r.depth +
        " m</title>" +
        (s === "manual"
          ? '<circle r="5"/>'
          : '<path d="M0 -7L7 0L0 7L-7 0Z"/>') +
        "</g>";
  }
  chart.innerHTML = svg;
  for (const r of rows.slice().reverse()) {
    const row = document.createElement("div");
    row.textContent =
      r.date + " · " + r.depth + " m · " + sourceLabel(r.source);
    if (!exampleMode) {
      const del = document.createElement("button");
      del.textContent = say("Remove", "हटाएँ");
      del.onclick = () => {
        if (confirm(say("Remove this reading?", "यह माप हटाएँ?"))) {
          const latest = readings();
          if (latest && writeLog(latest.filter((item) => item.id !== r.id)))
            drawHistory();
        }
      };
      row.append(del);
    }
    target.append(row);
  }
}
$("historyWell").onchange = (e) => {
  historyIndex = Number(e.target.value);
  exampleMode = false;
  $("depth").value = "";
  drawHistory();
};
$("source").onchange = () => {
  $("depth").value = "";
  drawHistory();
};
$("example").onclick = () => {
  exampleMode = !exampleMode;
  drawHistory();
};
$("logForm").onsubmit = (e) => {
  e.preventDefault();
  const list = readings();
  if (!list) return;
  const name = report.input.wells[historyIndex].name,
    source = $("source").value,
    date = $("logged").value,
    depth = Number($("depth").value);
  if (source === "model" && !report.result.rows[historyIndex].repeated)
    return label(
      "logStatus",
      say(
        "Timings disagree. Repeat the test.",
        "समय मेल नहीं खाते। दोबारा जाँचें।",
      ),
    );
  if (
    !Number.isFinite(depth) ||
    !depth ||
    depth > 300 ||
    depth < 0.001 ||
    date > today() ||
    !/^\d{4}-\d\d-\d\d$/.test(date)
  )
    return label(
      "logStatus",
      say("Check date and depth.", "तारीख और गहराई जाँचें।"),
    );
  if (list.length >= 5000)
    return label(
      "logStatus",
      say(
        "History full. Download a report first.",
        "इतिहास भर गया है। पहले रिपोर्ट डाउनलोड करें।",
      ),
    );
  if (
    list.some((r) => r.name === name && r.source === source && r.date === date)
  )
    return label(
      "logStatus",
      say(
        "Already logged for this date and source. Remove the old entry first.",
        "इस तारीख और स्रोत की प्रविष्टि पहले से है। पहले इसे हटाएँ।",
      ),
    );
  if (
    writeLog([...list, { id: crypto.randomUUID(), name, source, date, depth }])
  ) {
    exampleMode = false;
    drawHistory();
  }
};
window.addEventListener("storage", (e) => {
  if (report && e.key === storageKey) drawHistory();
});
