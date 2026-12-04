/* TIME, DATE, CYCLES, AND PREGNANCY v3 | CONTEXT */
const modifier = (text) => {
  const game = LWS.initialize(state);
  return LWS.processContext(game, text, storyCards, state, info, addStoryCard, updateStoryCard);
};
modifier(text);
