const test = require("node:test"),
  assert = require("node:assert/strict");
const { sample, analyze } = require("./signal");
test("matched filter resolves fractional milliseconds in synthetic noise", () => {
  for (const ms of [
    [30, 90, 800],
    [127.5, 127.5625, 127.625],
    [20, 400, 791],
  ])
    assert.deepEqual(
      analyze(sample(ms)).map((r) => r.ms),
      ms,
    );
});
test("silence, clipping, competing peaks and short files are rejected", () => {
  const bad = sample();
  bad[0] = 1;
  for (const s of [
    new Float32Array(48000),
    bad,
    sample(undefined, true),
    new Float32Array(10),
  ])
    assert.throws(() => analyze(s));
});
test("inverted echoes retain timing", () => {
  const x = sample();
  for (let j = 0; j < 3; j++)
    for (let k = 3000; k < 3800; k++) x[j * 16000 + k] *= -1;
  assert.equal(analyze(x)[0].ms, 127.5);
});
test("microphone alignment tolerates leading silence and rejects empty input", () => {
  const { align, chirp } = require("./signal");
  const captured = new Float32Array(67200);
  captured.set(sample(), 6350);
  assert.deepEqual(
    analyze(align(captured)).map((r) => r.ms),
    [127.5, 127.5625, 127.625],
  );
  assert.throws(() => align(new Float32Array(67200)));
  assert.equal(chirp().length, 192);
});
