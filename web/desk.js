const panel = $("panel"),
  content = $("content");
let signed = false;
const note = (s) => label("message", s);
function openPanel(title, html) {
  label("panelTitle", title);
  content.innerHTML = html;
  note("");
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
$("dismiss").onclick = () => panel.close();
async function api(path, body) {
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "content-type": "application/json", "x-wellecho": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Request failed.");
  return result;
}
async function account() {
  try {
    signed = (await api("session")).signedIn;
  } catch {
    signed = false;
  }
  label("account", signed ? "Sign out" : "Sign in");
  $("account").href = signed ? "/signout-with-chatgpt?return_to=%2F" : "/login";
}
function remember() {
  try {
    if (!signed && report && !$("export").disabled)
      sessionStorage.setItem(
        "pendingPlan",
        JSON.stringify(clean(report.input)),
      );
  } catch {}
}
$("account").onclick = remember;
function requireAccount() {
  if (signed) return true;
  openPanel(
    "Keep plans across devices",
    '<p>Sign in to save up to 30 private scenarios. You can keep exploring and sharing snapshots as a guest.</p><a class="primary" id="login" target="_top" href="/login">Sign in</a>',
  );
  $("login").onclick = remember;
  return false;
}
function current() {
  if (!report || $("export").disabled)
    throw Error("Wait for a successful calculation first.");
  return clean(report.input);
}
async function restore(input, name) {
  const p = clean(input);
  selected = 1;
  $("temp").value = p.temp;
  $("role").value = p.role;
  if (
    !(await update(
      { areas: p.areas, demand: p.demand, wells: p.wells },
      true,
      p,
    ))
  )
    throw Error("Unable to load plan.");
  label("planName", name);
  label("notice", "");
  panel.close();
  window.scrollTo(0, 0);
}
function guard(fn) {
  return async (e) => {
    try {
      await fn(e);
    } catch (err) {
      if (panel.open) note(err.message);
      else label("notice", err.message);
    }
  };
}
$("save").onclick = guard(async () => {
  if (!requireAccount()) return;
  const snapshot = current();
  openPanel(
    "Save a private copy",
    '<form id="nameForm"><label>Plan name<input id="nameField" required maxlength="60"></label><p>Save the network, temperature, timings, simulated role and repair settings. Raw audio stays on this device.</p><button class="primary">Save copy</button></form>',
  );
  $("nameField").value = $("planName").textContent;
  $("nameForm").onsubmit = guard(async (e) => {
    e.preventDefault();
    const title = $("nameField").value.trim();
    if (!title) return note("Enter a plan name.");
    const button = e.submitter;
    button.disabled = true;
    try {
      await api("plans", { action: "save", title, input: snapshot });
      label("planName", title);
      panel.close();
      label("notice", "Saved to My plans.");
    } finally {
      button.disabled = false;
    }
  });
});
$("library").onclick = guard(async () => {
  if (!requireAccount()) return;
  openPanel("My plans", "<p>Loading your plans…</p>");
  const loading = content.firstElementChild;
  const items = await api("plans");
  if (!panel.open || content.firstElementChild !== loading) return;
  content.textContent = items.length
    ? items.length + say(" of 30 plans", " / 30 योजनाएँ")
    : say("No saved plans. Choose Save plan to keep a copy.", "कोई योजना नहीं है। एक प्रति रखने के लिए योजना सहेजें।");
  for (const item of items) {
    const row = document.createElement("div");
    row.className = "plan";
    row.innerHTML =
      "<div><b></b><span></span></div><button>Open</button><button>Remove</button>";
    row.querySelector("b").textContent = item.title;
    row.querySelector("span").textContent =
      new Date(item.created).toLocaleString() +
      " · " +
      item.input.closed.length +
      say(" frozen", " जमे हुए पाइप");
    const [load, remove] = row.querySelectorAll("button");
    load.textContent = say("Open", "खोलें");
    remove.textContent = say("Remove", "हटाएँ");
    load.onclick = guard(() => restore(item.input, item.title));
    remove.onclick = guard(async () => {
      if (!confirm(say("Remove this saved plan? ", "यह योजना हटाएँ? ") + item.title)) return;
      await api("plans", { action: "remove", id: item.id });
      $("library").click();
    });
    content.append(row);
  }
});
$("share").onclick = guard(() => {
  const encoded = btoa(
    String.fromCharCode(...new TextEncoder().encode(JSON.stringify(current()))),
  );
  openPanel(
    "Share a snapshot",
    '<p>Anyone with this link can read all network names, timings and scenario settings. It contains no raw audio or account details. Changes do not sync. Only share fictional or non-sensitive data.</p><input aria-label="Snapshot URL" readonly id="shareLink"><p><button class="primary" id="copy">Copy link</button></p>',
  );
  $("shareLink").value = location.origin + "/#plan=" + encoded;
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("shareLink").value);
      note("Copied.");
    } catch {
      $("shareLink").select();
      note("Copy the selected link.");
    }
  };
});
$("guide").onclick = () =>
  openPanel(
    "A three-minute field exercise",
    "<p><b>1. Check the readings.</b> Compare Ridge at 20°C and 2°C. The same echo can imply different depths. River needs a repeat.</p><p><b>2. Trace the backup.</b> Select Orchard and freeze River to East bank. Watch the number of homes exposed rise from 25 to 55.</p><p><b>3. Plan repairs.</b> Try three frozen pipes, then choose two slots. Check the worst outage before and after repairs.</p><p><b>4. Try Echo Lab.</b> Compare clear and competing returns. A return is not proof of a water surface.</p><p>The coordinator and viewer controls simulate Cedar policy decisions. Signing in only controls your private library.</p>",
  );
$("inputs").onclick = guard(() => {
  const p = current();
  openPanel(
    "Edit the network",
    '<p>Enter household allocations per round. Applying clears closures. Names must be unique within each group.</p><form id="networkForm"></form>',
  );
  const form = $("networkForm");
  const field = (name, title, v, type = "number") => {
    const box = document.createElement("label");
    box.textContent = title;
    const input = document.createElement("input");
    input.name = name;
    input.type = type;
    input.value = v;
    input.required = true;
    if (type === "text") input.maxLength = 15;
    else {
      input.min = "0.000001";
      input.step = "any";
    }
    box.append(input);
    return box;
  };
  function block(title) {
    const b = document.createElement("fieldset");
    b.innerHTML = "<legend>" + title + "</legend>";
    form.append(b);
    return b;
  }
  const grid = (b, ...fields) => {
    const div = document.createElement("div");
    div.className = fields.length === 3 ? "fields times" : "fields";
    div.append(...fields);
    b.append(div);
  };
  const areas = block("Service areas");
  p.areas.forEach((a, i) =>
    grid(
      areas,
      field("a" + i, "Area " + (i + 1), a, "text"),
      field("d" + i, "Demand", p.demand[i]),
    ),
  );
  p.wells.forEach((w, i) => {
    const b = block("Well " + (i + 1));
    grid(
      b,
      field("w" + i, "Well name", w.name, "text"),
      field("c" + i, "Capacity", w.capacity),
    );
    grid(b, field("b" + i, "Baseline (m)", w.baseline));
    grid(
      b,
      ...w.ms.map((m, k) => field("m" + i + k, "Echo " + (k + 1) + " (ms)", m)),
    );
    const routes = document.createElement("div");
    routes.className = "routes";
    p.areas.forEach((a, k) => {
      const l = document.createElement("label");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.name = "r" + i + k;
      check.checked = w.links.includes(k);
      l.append(check, "Area " + (k + 1));
      routes.append(l);
    });
    b.append("Supply routes", routes);
  });
  const go = document.createElement("button");
  go.className = "primary";
  go.textContent = "Apply network";
  form.append(go);
  form.onsubmit = guard(async (e) => {
    e.preventDefault();
    const fd = new FormData(form),
      v = (k) => fd.get(k).trim();
    try {
      await restore(
        {
          ...p,
          closed: [],
          areas: p.areas.map((_, i) => v("a" + i)),
          demand: p.demand.map((_, i) => +v("d" + i)),
          wells: p.wells.map((w, i) => ({
            name: v("w" + i),
            capacity: +v("c" + i),
            baseline: +v("b" + i),
            ms: w.ms.map((_, k) => +v("m" + i + k)),
            links: [0, 1, 2, 3].filter((k) => fd.has("r" + i + k)),
          })),
        },
        "Edited network",
      );
    } catch {
      note(
        "Check unique names, positive integer capacities and demand, baselines up to 200 m and timings up to 1500 ms.",
      );
    }
  });
});
$("reset").onclick = () => {
  label("planName", "Demo village");
  label("notice", "");
  reset();
};
async function boot() {
  if (!portable) await account();
  try {
    const shared = location.hash.startsWith("#plan=");
    let saved;
    if (!portable) {
      try {
        saved = sessionStorage.getItem("pendingPlan");
        sessionStorage.removeItem("pendingPlan");
      } catch { /* Shared links still work with storage disabled. */ }
    }
    if (shared || saved) {
      if (shared && location.hash.length > 16000) throw Error();
      const input = JSON.parse(
        shared
          ? new TextDecoder().decode(
              Uint8Array.from(atob(location.hash.slice(6)), (x) =>
                x.charCodeAt(0),
              ),
            )
          : saved,
      );
      await restore(input, shared ? "Shared snapshot" : "Restored draft");
      history.replaceState(null, "", "/");
      return;
    }
  } catch {
    label(
      "notice",
      "Could not restore the shared or saved scenario. Showing the demo.",
    );
  }
  await reset();
}
window.addEventListener("hashchange", () => {
  if (location.hash.startsWith("#plan=")) boot();
});
