/* TIME, DATE, CYCLES, AND PREGNANCY v3 | OUTPUT */
const modifier = (text) => {
  const game = LWS.initialize(state);
  return LWS.processOutput(game, text, state);
};
modifier(text);
