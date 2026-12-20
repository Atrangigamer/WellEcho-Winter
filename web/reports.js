function saveFile(name, body, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([body], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
const trialLog = [];
function trialRecord(source, ms, error) {
  const distance = $("knownDistance").valueAsNumber,
    temp = Number($("temp").value);
  if (!Number.isFinite(distance) || distance <= 0) return;
  const r = EchoLab.compareDistance(ms || [0, 0, 0], temp, distance);
  const accepted =
    !!ms && r.spread <= 0.15 && distance >= r.minimum && distance <= r.maximum;
  trialLog.push({
    source,
    temp,
    distance,
    ms,
    accepted,
    reason: error || (!accepted ? "Outside range or inconsistent returns" : ""),
    error: accepted ? Math.abs(r.error) : null,
  });
  showTrials();
}
function showTrials() {
  const group = trialLog.filter((t) => t.source === trialLog.at(-1)?.source);
  const good = group.filter((t) => t.accepted);
  label(
    "bench",
    group.length
      ? group[0].source +
          " · " +
          good.length +
          " / " +
          group.length +
          say(
            " accepted · mean absolute error ",
            " स्वीकृत · औसत निरपेक्ष त्रुटि ",
          ) +
          (good.length
            ? (good.reduce((n, r) => n + r.error, 0) / good.length).toFixed(4) +
              " m"
            : "—")
      : say(
          "Enter a known distance before analysing each recording. Results are grouped by input source for this session.",
          "हर परीक्षण से पहले ज्ञात दूरी डालें। इस सत्र के परिणाम स्रोत के अनुसार दिखेंगे।",
        ),
  );
  $("trials").disabled = !trialLog.length;
}
$("distanceResult").insertAdjacentHTML(
  "afterend",
  '<p id="bench" role="status"></p><button id="trials">Export trials</button>',
);
$("trials").onclick = () =>
  saveFile(
    "WellEcho-trials.json",
    JSON.stringify(trialLog, null, 2),
    "application/json",
  );
showTrials();
$("fileSave").onclick = guard(() =>
  saveFile(
    "WellEcho-plan.json",
    JSON.stringify(current(), null, 2),
    "application/json",
  ),
);
$("fileOpen").onclick = () => $("planUpload").click();
$("planUpload").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    if (file.size > 40000) throw Error();
    const d = JSON.parse(await file.text());
    await restore(d.input || d, say("Imported plan", "आयातित योजना"));
    label("fileStatus", "");
  } catch {
    label(
      "fileStatus",
      say(
        "Invalid plan. Choose an exported WellEcho JSON file.",
        "अमान्य योजना। WellEcho की JSON फ़ाइल चुनें।",
      ),
    );
  }
};
function inspection() {
  const p = current(),
    r = report.result,
    b = r.repairs.best,
    prior = r.repairs.baseline;
  const line = (key) => {
    const [i, j] = key.split("-");
    return esc(p.wells[i].name) + " → " + esc(p.areas[j]);
  };
  const heading = (s) => "<h2>" + s + "</h2>";
  const table = (names, rows) =>
    "<table><thead><tr>" +
    names.map((n) => "<th>" + n + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (row) =>
          "<tr>" +
          row.map((value) => "<td>" + value + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>";
  const records = readings();
  return (
    '<!doctype html><html lang="' +
    (hindi ? "hi" : "en") +
    '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;;style-src &#39;unsafe-inline&#39;"><title>WellEcho</title><style>body{font:16px/1.5 system-ui;color:#14354b;margin:5% auto;padding:0 3%;max-width:1000px}h1,h2{color:#00695d}table{width:100%;border-collapse:collapse;font-size:clamp(10px,2vw,15px)}td,th{border-bottom:1px solid #c0d4dd;padding:6px;text-align:left;overflow-wrap:anywhere}th{background:#e4f2ee}tr{break-inside:avoid}h2{break-after:avoid}</style><strong>WELLECHO · ' +
    esc(new Date().toISOString()) +
    "</strong><h1>" +
    say("Inspection report", "निरीक्षण रिपोर्ट") +
    " · " +
    esc($("planName").textContent) +
    "</h1><p>" +
    say(
      "Planning simulation. Verify readings independently. No water safety assessment.",
      "योजना का अनुकरण। माप स्वतंत्र रूप से जाँचें। पानी की सुरक्षा का आकलन नहीं।",
    ) +
    "</p>" +
    p.temp +
    " °C · " +
    p.role +
    " · " +
    r.served +
    " / " +
    r.total +
    say(" households covered", " घरों को आपूर्ति") +
    heading(say("Inspection order", "निरीक्षण क्रम")) +
    (r.queue.map((i) => esc(p.wells[i].name)).join(" → ") || "—") +
    table(
      say(
        [
          "Well",
          "Input",
          "Trips (ms)",
          "Baseline (m)",
          "Estimate (m)",
          "Homes exposed",
          "Cedar",
        ],
        [
          "कुआँ",
          "स्रोत",
          "समय (ms)",
          "आधार (m)",
          "अनुमान (m)",
          "प्रभावित घर",
          "Cedar",
        ],
      ),
      p.wells.map((w, i) => [
        esc(w.name),
        esc(w.timingSource || say("Scenario", "परिदृश्य")),
        w.ms.join(" / "),
        w.baseline,
        r.rows[i].repeated
          ? (w.baseline + r.rows[i].change).toFixed(3)
          : say("Repeat", "दोहराएँ"),
        r.rows[i].exposed,
        r.rows[i].allowed ? "ALLOW" : "DENY",
      ]),
    ) +
    heading(say("Open sources by area", "क्षेत्रवार खुले स्रोत")) +
    table(
      say(
        ["Area", "Demand", "Connected wells"],
        ["क्षेत्र", "मांग", "जुड़े कुएँ"],
      ),
      p.areas.map((a, j) => [
        esc(a),
        p.demand[j],
        connections(p, j)
          .map((i) => esc(p.wells[i].name))
          .join(", ") || "—",
      ]),
    ) +
    heading(say("Repair plan", "मरम्मत योजना")) +
    say("Closed", "बंद") +
    " · " +
    (p.closed.map(line).join(", ") || "—") +
    "<p>" +
    say("Restore", "खोलें") +
    " · " +
    (b.fix.map(line).join(", ") || "—") +
    "</p>" +
    say("Worst single outage", "सबसे खराब एकल विफलता") +
    " · " +
    prior.floor +
    " → " +
    b.floor +
    heading(say("Local depth history", "स्थानीय गहराई इतिहास")) +
    (!records
      ? say("Storage unavailable", "स्टोरेज उपलब्ध नहीं")
      : table(
          say(
            ["Well", "Date", "Source", "Depth (m)"],
            ["कुआँ", "तारीख", "स्रोत", "गहराई (m)"],
          ),
          p.wells.flatMap((w) =>
            historyFor(w.name, records).map((row) => [
              esc(w.name),
              row.date,
              sourceLabel(row.source),
              row.depth,
            ]),
          ),
        )) +
    "<p>□ " +
    say(
      "Check the reference point and repeat the reading.",
      "आधार बिंदु जाँचें और माप दोहराएँ।",
    ) +
    "<br>□ " +
    say(
      "Confirm routes and capacity with the operator.",
      "मार्ग और क्षमता की पुष्टि करें।",
    ) +
    "</p></html>"
  );
}
$("printout").onclick = guard(() =>
  saveFile(
    "WellEcho-inspection-" + today() + ".html",
    inspection(),
    "text/html;charset=utf-8",
  ),
);
if (portable) {
  $("listen").parentElement.nextElementSibling.hidden = true;
  for (const id of ["account", "library", "share", "save", "offline", "listen"])
    $(id).hidden = true;
  $("offlineHelp").textContent =
    "Offline edition · Use exported JSON plans to move between devices. Echo Lab accepts WAV files.";
}
