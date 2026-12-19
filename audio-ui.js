(() => {
  const el = (id) => document.getElementById(id);
  let ticket = 0;
  function show(samples, source) {
    const results = EchoLab.analyze(samples);
    const ms = results.map((t) => t.ms);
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
    ticket++;
    el("plot").replaceChildren();
    el("applyTimes").disabled = true;
    el("signalInfo").textContent =
      "Select a well in Echo Review, then analyse three pulses.";
  }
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
