function clean(input) {
  validate(input);
  const { wells, areas, demand, temp, closed, budget, role } = input;
  if (![1, 2].includes(budget) || !Number.isInteger(temp))
    throw Error("Invalid scenario");
  return {
    areas,
    demand,
    temp,
    closed,
    budget,
    role,
    wells: wells.map(
      ({ name, capacity, links, baseline, ms, timingSource }) => ({
        name,
        capacity,
        links,
        baseline,
        ms,
        ...(["Synthetic chirps", "Local WAV", "Microphone test"].includes(
          timingSource,
        )
          ? { timingSource }
          : {}),
      }),
    ),
  };
}
