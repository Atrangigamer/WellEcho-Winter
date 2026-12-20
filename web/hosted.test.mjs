import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

test("Hosted planner assets, account isolation, limits and input validation", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "wellecho-"));
  const file = join(dir, "worker.mjs");
  const db = new DatabaseSync(":memory:");
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  db.exec(readFileSync("web/drizzle/0000_plans.sql", "utf8"));
  execFileSync(process.execPath, ["web/build.cjs", file]);
  const { default: worker } = await import(pathToFileURL(file));
  const DB = {
    prepare: (sql) => ({
      bind: (...args) => ({
        all: () => ({ results: db.prepare(sql).all(...args) }),
        run: () => ({ meta: db.prepare(sql).run(...args) }),
      }),
    }),
  };
  const site = "https://example.test";
  const request = (owner, data, origin = site, path = "/api/plans") => {
    const headers = {
      "content-type": "application/json",
      "x-wellecho": "1",
      origin,
    };
    if (owner) headers["oai-authenticated-user-id"] = owner;
    return worker.fetch(
      new Request(site + path, {
        method: data ? "POST" : "GET",
        headers,
        body: JSON.stringify(data),
      }),
      { DB },
    );
  };
  const input = {
    ...JSON.parse(readFileSync("sample.json")),
    temp: 2,
    role: "viewer",
    closed: ["0-0"],
    budget: 2,
  };
  const save = { action: "save", title: "Field test", input };
  assert.equal((await request(null)).status, 401);
  assert.equal((await request("A", save, "https://other.test")).status, 403);
  assert.equal((await request("A", { ...save, input: {} })).status, 400);
  assert.equal(
    (await request("A", { ...save, title: "a".repeat(13000) })).status,
    413,
  );
  const first = await request("A", save);
  assert.equal(first.status, 201);
  const { id } = await first.json();
  const remove = { action: "remove", id };
  assert.equal((await request("B", remove)).status, 200);
  assert.deepEqual(await (await request("B")).json(), []);
  assert.deepEqual((await (await request("A")).json())[0].input, input);
  for (let i = 1; i < 30; i++)
    assert.equal((await request("A", save)).status, 201);
  assert.equal((await request("A", save)).status, 409);
  await request("A", remove);
  assert.equal((await (await request("A")).json()).length, 29);
  const wasm = await request(null, undefined, site, "/cedar_wasm_bg.wasm");
  assert.ok(WebAssembly.validate(await wasm.arrayBuffer()));
});
