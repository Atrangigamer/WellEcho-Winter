// Assemble the existing planner for an in-browser Cedar runtime and a Sites Worker.
const fs = require("node:fs"),
  path = require("node:path"),
  zlib = require("node:zlib");
const read = (f) =>
  fs
    .readFileSync(path.join(__dirname, "..", f), "utf8")
    .replaceAll("\r\n", "\n");
const web = (f) => read("web/" + f);
const cedar = "node_modules/@cedar-policy/cedar-wasm/web/";
const asset = {};
function file(url, type, value) {
  asset[url] = [type, value];
}
const logic = read("engine.js").split("module.exports")[0] + web("clean.js");
const planner = read("planner.js")
  .split("function plan(input)")[1]
  .split("module.exports")[0]
  .replace('require("./repairs")(input)', "repairs(input)");
const core =
  logic +
  read("repairs.js")
    .split("\n")
    .slice(1)
    .join("\n")
    .split("module.exports")[0] +
  "const policy=" +
  JSON.stringify(read("review.cedar")) +
  ";\nfunction plan(input)" +
  planner;
let app = read("app.js")
  .replace(
    'document.querySelector("dialog")',
    'document.querySelector("dialog:not(#panel)")',
  )
  .replace(
    /const res = await fetch\("\/plan"[\s\S]*?const result = await res.json\(\);/,
    "await ready; const result=plan(input);",
  )
  .replace(
    "async function update(d = data, reset = false)",
    "async function update(d = data, reset = false, restore = null)",
  )
  .replace(
    "closed: reset ? [] : [...frozen]",
    "closed: restore?.closed ?? (reset ? [] : [...frozen])",
  )
  .replace(
    'budget: reset ? 1 : Number($("budget").value)',
    'budget: restore?.budget ?? (reset ? 1 : Number($("budget").value))',
  )
  .replace(
    'frozen = [];\n      $("budget").value = "1";',
    'frozen = [...input.closed]; $("budget").value = String(input.budget);',
  )
  .replace(
    "Check the local server and reset to retry.",
    "Check your internet connection and reload.",
  )
  .replace("Restart the local server and reset to retry.", "Reload to retry.")
  .replace(
    "async function reset() {",
    'async function reset() {history.replaceState(null,"","/");',
  )
  .replace(/reset\(\);\s*$/, "");
if (
  app.includes('fetch("/plan"') ||
  !app.includes("frozen = [...input.closed]")
)
  throw Error("Upstream changed");
app = app
  .replace("renderRepairs(p, r);", "renderRepairs(p, r);fieldRender();crossCheck();")
  .replace("selected = k;", "selected = k;focusArea=-1;")
  .replace(
    "if (reset) window.clearEcho?.();",
    "if(reset){focusArea=-1;historyIndex=1;exampleMode=false;$('depth').value='';window.clearEcho?.()}",
  );
let html = read("index.html")
  .replace(/<header>[\s\S]*?<main>/, web("nav.html"))
  .replace(
    /<script src="\/signal.js"[\s\S]*?<\/html>/,
    '<script type="module" src="/desk.js"></script></html>',
  )
  .replaceAll(/0[1-6] &nbsp; \/ &nbsp; /g, "")
  .replace("LOCAL POLICY", "SIMULATED ROLES")
  .replace("Edit scenario", "Advanced JSON")
  .replace("<footer>", '<footer><a href="/license">Cedar license</a>')
  .replace('class="hero"', 'class="hero" id="overview"');
html = html
  .replace(
    '<article class="audit" id="storm">',
    web("field.html").split('<article class="audit" id="fieldwork">')[0] +
      '<article class="audit" id="storm">',
  )
  .replace(
    "<footer>",
    '<article class="audit" id="fieldwork">' +
      web("field.html").split('<article class="audit" id="fieldwork">')[1] +
      "<footer>",
  );
file("/", "text/html; charset=utf-8", html);
file("/login", "text/html; charset=utf-8", web("login.html"));
file(
  "/style.css",
  "text/css",
  read("style.css") + web("desk.css") + web("field.css"),
);
file("/sample.json", "application/json", read("sample.json"));
file("/cedar.js", "text/javascript", read(cedar + "cedar_wasm.js"));
file(
  "/cedar_wasm_bg.wasm",
  "application/wasm",
  zlib
    .gzipSync(
      fs.readFileSync(path.join(__dirname, "..", cedar, "cedar_wasm_bg.wasm")),
    )
    .toString("base64"),
);
file("/capture.js", "text/javascript", web("capture.js"));
file(
  "/desk.js",
  "text/javascript",
  [
    'import init,* as cedar from "/cedar.js";const ready=init();',
    core,
    read("signal.js"),
    app,
    read("audio-ui.js")
      .replace(
        "const aligned = EchoLab.align(pcm);",
        "let aligned;try{aligned=EchoLab.align(pcm)}catch(err){trialRecord('Microphone test',null,err.message);throw err}",
      )
      .replace(
        "const results = EchoLab.analyze(samples);",
        "let results;try{results=EchoLab.analyze(samples)}catch(err){trialRecord(source,null,err.message);throw err}",
      )
      .replace(
        "observed = { ms, source };",
        "trialRecord(source,ms);observed = { ms, source };",
      ),
    web("desk.js"),
    web("field.js"),
    web("reports.js"),
    read("capacity-bound.js").split("module.exports")[0],
    web("crosscheck.js"),
    web("language.js"),
    "boot();",
  ].join("\n;\n"),
);
file("/license", "text/plain; charset=utf-8", web("CEDAR-LICENSE.txt"));
const out = process.argv[2] || "worker/index.js";
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(
  out,
  "const assets=" +
    JSON.stringify(asset) +
    ";\n" +
    logic +
    "\n" +
    web("portable.js") +
    "\n" +
    web("service.mjs"),
);
