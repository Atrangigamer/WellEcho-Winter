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

test("closely spaced reflections do not pass as one clean echo", () => {
  for (const gap of [1, 2, 5, 10, 15]) {
    const x = sample([100, 100, 100]);
    for (let j = 0; j < 3; j++)
      require("./signal")
        .chirp()
        .forEach((v, k) => (x[j * 16000 + 2800 + 16 * gap + k] += v * 1.3));
    assert.throws(() => analyze(x), /Competing/);
  }
});
test("known distance comparison uses median and reports repeat spread", () => {
  const r = require("./signal").compareDistance([101, 99, 100], 20, 17);
  assert.ok(Math.abs(r.error - 0.171) < 1e-9);
  assert.ok(Math.abs(r.spread - 0.34342) < 1e-9);
});
test("independent delayed playback with gain, offsets and background noise", () => {
  const { chirp, align } = require("./signal");
  let seed = 53;
  for (const delay of [20, 31.25, 60.125, 127.5, 301, 520, 799.75, 800]) {
    const x = Float32Array.from(
      { length: 67200 },
      () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.008,
    );
    for (let j = 0; j < 3; j++)
      chirp().forEach((v, k) => {
        const t = 6800 + j * 16000 + k;
        x[t] += v * 0.7;
        x[t + delay * 16] += v * (j % 2 ? -0.13 : 0.2);
      });
    assert.deepEqual(
      analyze(align(x)).map((p) => p.ms),
      Array(3).fill(delay),
    );
  }
});
