/* TIME, DATE, CYCLES, AND PREGNANCY v3 | INPUT */
const modifier = (text) => {
  const game = LWS.initialize(state);
  return LWS.processInput(game, text, history, storyCards, state);
};
modifier(text);
