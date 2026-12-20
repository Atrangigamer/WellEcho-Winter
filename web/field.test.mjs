import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
const read = (n) => readFileSync(n, "utf8");
const src = read("web/field.js");
const routes = Function(
  src.slice(
    src.indexOf("const routeKey"),
    src.indexOf("function fieldRender"),
  ) + ";return connections",
)();
test("map counts source redundancy and total isolation", () => {
  const p = { ...JSON.parse(read("sample.json")), closed: [] };
  assert.deepEqual(routes(p, 3), [1, 2]);
  p.closed.push("2-3");
  assert.deepEqual(routes(p, 3), [1]);
  p.closed.push("1-3");
  assert.deepEqual(routes(p, 3), []);
});
test("journal sorts readings by well and calendar date without mixing wells", () => {
  const history = Function(
    src.slice(
      src.indexOf("function historyFor"),
      src.indexOf("const sourceLabel"),
    ) + ";return historyFor",
  )();
  assert.deepEqual(
    history("A", [
      { name: "B", date: "2025-10-12" },
      { name: "A", date: "2026-01-01" },
      { name: "A", date: "2025-12-31" },
    ]).map((r) => r.date),
    ["2025-12-31", "2026-01-01"],
  );
});
test("trial statistics retain failures and exclude rejected errors", () => {
  const src = read("web/reports.js");
  const record = Function(
    "EchoLab",
    "$",
    src.slice(
      src.indexOf("const trialLog"),
      src.indexOf("function showTrials"),
    ) + ";function showTrials(){};return {trialRecord,trialLog}",
  )(signal, (id) => ({ valueAsNumber: 5, value: 20 }));
  record.trialRecord("A", [29.125, 29.125, 29.125]);
  record.trialRecord("B", null, "Missing");
  record.trialRecord("B", [20, 31, 40]);
  assert.deepEqual(
    record.trialLog.map((x) => x.accepted),
    [true, false, false],
  );
  assert.equal(record.trialLog[1].error, null);
});
import signal from "../signal.js";

test("offline download packages scripts, sample and WASM without a remote dependency", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "offline-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "index.mjs");
  execFileSync(process.execPath, ["web/build.cjs", file]);
  const { default: w } = await import(pathToFileURL(file));
  const response = await w.fetch(
    new Request("https://example.test/offline.html"),
    {},
  );
  assert.match(response.headers.get("content-disposition"), /attachment/);
  const html = await response.text();
  assert.ok(
    html.includes("data-portable") &&
      html.includes("data:text/javascript") &&
      html.includes("DecompressionStream") &&
      html.includes("Response.json({"),
  );
  assert.doesNotMatch(
    html,
    /<script src=|href="\/style.css"|fetch\("\/sample.json"/,
  );
  assert.ok(html.length > 1000000);
});
