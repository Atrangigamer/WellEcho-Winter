// One second per pulse. Correlate against the same Hann-windowed reference
// in each frame. Absolute amplitude only gates detections relative to noise.
const EchoLab = (() => {
  const hz = 16000,
    duration = 192;
  const ref = Float64Array.from({ length: duration }, (_, i) => {
    const t = i / hz;
    return (
      Math.sin((Math.PI * i) / (duration - 1)) ** 2 *
      Math.sin(2 * Math.PI * (450 * t + (1550 * t * t) / (duration / hz)))
    );
  });
  function sample(delays = [127.5, 127.5625, 127.625], ambiguous = false) {
    let seed = 127;
    const out = Float32Array.from({ length: hz * 3 }, () => {
      seed = (seed * 16807) % 2147483647;
      return 0.03 * (seed / 2147483647 - 0.5);
    });
    delays.forEach((d, j) => {
      const pos = j * hz + 1200;
      ref.forEach((v, i) => {
        out[pos + i] += 0.72 * v;
        out[pos + Math.round(d * 16) + i] += 0.25 * v;
        if (ambiguous) out[pos + 4400 + i] += 0.23 * v;
      });
    });
    return out;
  }
  function analyze(x) {
    if (
      x.length !== hz * 3 ||
      x.some((v) => !Number.isFinite(v) || Math.abs(v) >= 0.999)
    )
      throw Error("Expected three seconds of unclipped audio.");
    const result = [];
    for (let j = 0; j < 3; j++) {
      const scores = new Float64Array(hz - duration + 1);
      for (let t = 0; t < scores.length; t++) {
        let sum = 0;
        for (let k = 0; k < duration; k++) sum += x[j * hz + t + k] * ref[k];
        scores[t] = Math.abs(sum);
      }
      // Exclude only the central correlation lobe (12 samples, 0.75 ms).
      const peak = (start, end, avoid = -9999) => {
        let best = -1,
          val = -1;
        for (let i = start; i < end; i++)
          if (Math.abs(i - avoid) > 12 && scores[i] > val) {
            val = scores[i];
            best = i;
          }
        return best;
      };
      const origin = peak(0, 2400),
        lo = origin + 320,
        hi = origin + 12801;
      const echo = peak(lo, hi),
        other = peak(lo, hi, echo);
      const noise =
        Float64Array.from(scores).sort()[Math.floor(scores.length / 2)];
      const min = Math.max(0.00001, noise * 12);
      if (
        scores[origin] < min ||
        scores[echo] < min ||
        scores[echo] < 0.035 * scores[origin]
      )
        throw Error("No clear echo in pulse " + (j + 1) + ".");
      if (
        scores[echo] > 0.9 * scores[origin] ||
        scores[other] > 0.7 * scores[echo] ||
        scores[peak(0, lo - 12, origin)] > 0.7 * scores[echo]
      )
        throw Error(
          "Competing peaks in pulse " + (j + 1) + ". Repeat the test.",
        );
      result.push({
        ms: (echo - origin) / 16,
        trace: Array.from(
          { length: 200 },
          (_, i) =>
            Math.max(...scores.slice(origin + i * 64, origin + i * 64 + 64)) /
            scores[origin],
        ),
      });
    }
    return result;
  }
  function align(pcm) {
    let best = 0,
      start = -1;
    for (let i = 1200; i <= Math.min(17200, pcm.length - 46800); i++) {
      let sum = 0;
      for (let j = 0; j < duration; j++) sum += pcm[i + j] * ref[j];
      if (Math.abs(sum) > best) {
        best = Math.abs(sum);
        start = i;
      }
    }
    if (best < 0.001 || start < 1200)
      throw Error("No reference chirp detected.");
    return pcm.slice(start - 1200, start - 1200 + 48000);
  }
  function chirp() {
    return Float32Array.from(ref, (v) => v * 0.18);
  }
  function compareDistance(ms, temp, known) {
    const scale = (331.3 + 0.606 * temp) / 2000;
    const [a, b, c] = [...ms].sort((x, y) => x - y);
    return {
      median: b * scale,
      spread: (c - a) * scale,
      error: b * scale - known,
      minimum: 20 * scale,
      maximum: 800 * scale,
    };
  }
  return { sample, analyze, hz, align, chirp, compareDistance };
})();
if (typeof module !== "undefined") module.exports = EchoLab;
