function checkCapacity(p, one, two) {
  for (const trial of [one.baseline, one.best, two.best]) {
    const closed = p.closed.filter(k => !trial.fix.includes(k));
    const values = p.wells.map((_,i) => bound(p, closed, i));
    if (trial.served !== bound(p, closed, -1) ||
        trial.floor !== Math.min(...values) ||
        values.some((n,i) => n !== trial.outages[i])) return null;
  }
  return [one.baseline.floor, one.best.floor, two.best.floor];
}
const capacityNote = document.createElement("aside");
capacityNote.id = "capacityNote";
$("comparison").after(capacityNote);
function crossCheck() {
  capacityNote.replaceChildren();
  const p = report.input;
  capacityNote.hidden = !p.closed.length;
  if (capacityNote.hidden) return;
  const option = budget => p.budget === budget ? report.result.repairs : repairs({...p, budget});
  const values = checkCapacity(p, option(1), option(2));
  if (!values) {
    capacityNote.textContent = say("Capacity mismatch. Do not rely on this plan.", "क्षमता मेल नहीं खाती। इस योजना पर भरोसा न करें।");
    return;
  }
  const [base, one, two] = values;
  const title = document.createElement("strong");
  title.textContent = say("Second repair slot · +" + (two-one) + " homes", "दूसरी मरम्मत का लाभ · +" + (two-one) + " घर");
  const detail = document.createElement("div");
  detail.textContent = say("Worst outage coverage", "सबसे खराब स्थिति में आपूर्ति") + " · " +
    say("No repairs", "बिना मरम्मत") + " " + base + " → " +
    say("Up to one", "एक तक") + " " + one + " → " + say("Up to two", "दो तक") + " " + two;
  const note = document.createElement("small");
  note.textContent = say("Each budget is optimized separately. Capacity checked independently in the simulation.", "हर बजट की योजना अलग है। सिमुलेशन में क्षमता की स्वतंत्र जाँच की गई है।");
  capacityNote.append(title, detail, note);
}
