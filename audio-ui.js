(() => {
  const el = (id) => document.getElementById(id);
  let ticket = 0,
    observed = null;
  const check = document.createElement("section");
  check.innerHTML =
    '<h3>Check a known distance</h3><p>Compare a candidate return with an independently measured flat reflector. Use the temperature slider above. Keep speaker and microphone together. A match cannot identify the reflector.</p><label>Measured distance (m) <input type="number" id="knownDistance" min="0.01" step="any" placeholder="e.g. 5"></label><p id="distanceResult" role="status"></p>';
  el("signalInfo").after(check);
  function compare() {
    const t = Number(el("temp").value),
      known = el("knownDistance").valueAsNumber;
    const r = EchoLab.compareDistance(observed?.ms || [0, 0, 0], t, known);
    const range =
      "At " +
      t +
      "°C the search spans " +
      r.minimum.toFixed(2) +
      "–" +
      r.maximum.toFixed(2) +
      " m. ";
    const summary = observed
      ? observed.source +
        " · median " +
        r.median.toFixed(3) +
        " m · spread " +
        r.spread.toFixed(3) +
        " m. "
      : "";
    const outside = known < r.minimum || known > r.maximum;
    el("distanceResult").textContent =
      range +
      summary +
      (outside
        ? "Reference outside search range."
        : !observed
          ? "Analyse three pulses to compare."
          : r.spread > 0.15
            ? "Returns disagree. Repeat the test."
            : !Number.isFinite(known)
              ? "Enter an independent reference to calculate error."
              : "Absolute difference " + Math.abs(r.error).toFixed(3) + " m.");
  }
  el("temp").addEventListener("input", compare);
  el("knownDistance").addEventListener("input", compare);
  compare();
  function show(samples, source) {
    const results = EchoLab.analyze(samples);
    const ms = results.map((t) => t.ms);
    observed = { ms, source };
    compare();
    const i = selected;
    el("plot").innerHTML = results
      .map((t, j) => {
        const x = 42 + t.ms * 0.8,
          y = 62 + j * 70;
        return (
          '<path stroke="#73e8d4" stroke-width="2" fill="none" d="' +
          t.trace
            .map(
              (v, k) =>
                (k ? "L" : "M") +
                (42 + k * 3.2) +
                " " +
                (y - Math.min(47, v * 70)),
            )
            .join(" ") +
          '"/><circle fill="#f5b653" cx="' +
          x +
          '" cy="' +
          (y - 4) +
          '" r="5"/><text x="10" y="' +
          (y - 6) +
          '" fill="white">' +
          (j + 1) +
          '</text><text x="700" y="' +
          (y - 5) +
          '" fill="white">' +
          t.ms.toFixed(2) +
          " ms</text>"
        );
      })
      .join("");
    el("signalInfo").textContent =
      source + " · " + data.wells[i].name + " · " + ms.join(" / ") + " ms";
    el("applyTimes").disabled = false;
    el("applyTimes").onclick = async () => {
      if (i !== selected) return;
      const d = structuredClone(data);
      d.wells[i].ms = ms;
      d.wells[i].timingSource = source;
      if (await update(d))
        el("signalInfo").textContent =
          "Applied to " + d.wells[i].name + ". Check the Cedar review above.";
    };
  }
  function clear() {
    observed = null;
    compare();
    ticket++;
    stopMic?.();
    el("plot").replaceChildren();
    el("applyTimes").disabled = true;
    el("signalInfo").textContent =
      "Select a well in Echo Review, then analyse three pulses.";
  }
  // Capture only after an explicit click. AudioWorklet records mono blocks without monitoring.
  const listen = document.createElement("button");
  listen.textContent = "Run microphone test";
  listen.id = "listen";
  el("lab").querySelector(".controls").append(listen);
  const hint = document.createElement("p");
  hint.className = "muted";
  hint.textContent =
    "Optional microphone test plays three soft chirps through your speaker. Use a quiet room at low volume, without headphones. The recording lasts about four seconds. This cannot establish a water level.";
  listen.parentElement.after(hint);
  let stopMic;
  listen.onclick = async () => {
    if (stopMic) {
      stopMic();
      return;
    }
    clear();
    const current = ticket;
    let stream,
      ctx,
      timer,
      stopped = false,
      port,
      finish;
    const info = (text) => {
      if (ticket === current) el("signalInfo").textContent = text;
    };
    function stop() {
      stopped = true;
      clearTimeout(timer);
      port?.close();
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
      finish?.();
    }
    stopMic = () => {
      stop();
      info("Microphone test stopped.");
    };
    listen.textContent = "Stop test";
    window.addEventListener("pagehide", stop);
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode)
        throw Error("No microphone access in this browser. Try a local WAV.");
      ctx = new AudioContext();
      await ctx.resume();
      if (stopped) return;
      info("Waiting for microphone permission…");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          autoGainControl: false,
          noiseSuppression: false,
          echoCancellation: false,
        },
      });
      if (stopped || ticket !== current) return;
      await ctx.audioWorklet.addModule("/capture.js");
      if (stopped || ticket !== current) return;
      const recorder = new AudioWorkletNode(ctx, "echo-capture");
      const source = ctx.createMediaStreamSource(stream);
      const buffer = ctx.createBuffer(1, 48000, 16000);
      for (let j = 0; j < 3; j++)
        buffer.getChannelData(0).set(EchoLab.chirp(), j * 16000 + 1200);
      const player = ctx.createBufferSource();
      player.buffer = buffer;
      player.connect(ctx.destination);
      const frames = [];
      port = recorder.port;
      let count = 0;
      const done = new Promise((resolve, reject) => {
        finish = resolve;
        timer = setTimeout(
          () => reject(Error("Recording timed out. Try a WAV file.")),
          7500,
        );
        port.onmessage = ({ data }) => {
          frames.push(data);
          count += data.length;
          if (count >= ctx.sampleRate * 4.2) resolve();
        };
      });
      source.connect(recorder).connect(ctx.destination);
      player.start(ctx.currentTime + 0.35);
      info("Listening for three chirps…");
      await done;
      if (stopped || ticket !== current) return;
      const raw = ctx.createBuffer(1, count, ctx.sampleRate);
      let offset = 0;
      for (const block of frames) {
        raw.copyToChannel(block, 0, offset);
        offset += block.length;
      }
      stream.getTracks().forEach((t) => t.stop());
      const offline = new OfflineAudioContext(
        1,
        Math.floor(raw.duration * 16000),
        16000,
      );
      const clip = offline.createBufferSource();
      clip.buffer = raw;
      clip.connect(offline.destination);
      clip.start();
      const pcm = (await offline.startRendering()).getChannelData(0);
      if (stopped || ticket !== current) return;
      const aligned = EchoLab.align(pcm);
      show(aligned, "Microphone test");
    } catch (err) {
      if (!stopped)
        info(
          err.name === "NotAllowedError"
            ? "Microphone unavailable. You can still use a WAV file."
            : err.message,
        );
    } finally {
      window.removeEventListener("pagehide", stop);
      stop();
      stopMic = null;
      listen.textContent = "Run microphone test";
    }
  };

  window.clearEcho = clear;
  function fail(e) {
    el("signalInfo").textContent = e.message;
  }
  for (const id of ["clean", "noisy"])
    el(id).onclick = () => {
      clear();
      try {
        show(EchoLab.sample(undefined, id === "noisy"), "Synthetic chirps");
      } catch (e) {
        fail(e);
      }
    };
  el("audioFile").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    clear();
    const current = ticket;
    e.target.value = "";
    try {
      if (!file.name.toLowerCase().endsWith(".wav") || file.size > 2000000)
        throw Error("Choose a WAV under 2 MB.");
      const ctx = new OfflineAudioContext(1, 48000, EchoLab.hz);
      const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
      if (current !== ticket) return;
      if (decoded.numberOfChannels !== 1) throw Error("Choose a mono WAV.");
      show(decoded.getChannelData(0), "Local WAV");
    } catch (err) {
      if (ticket === current) fail(err);
    }
  };
  clear();
})();
