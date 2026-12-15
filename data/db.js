const ligarMongoDB = require("./ligacao");
const { criarSeed } = require("./seed");
const { User, Suggestion, Comment, Poll, SuggestionVote, PollVote, Session, Notification } = require("./models");


/* ---------- PERSISTÊNCIA MONGODB ---------- */

const criarId = (prefixo) =>
  prefixo + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const carregarDados = async () => {
  const [users, suggestions, comments, polls, suggestionVotes, pollVotes] = await Promise.all([
    User.find().lean(),
    Suggestion.find().lean(),
    Comment.find().lean(),
    Poll.find().lean(),
    SuggestionVote.find().lean(),
    PollVote.find().lean()
  ]);

  return { users, suggestions, comments, polls, suggestionVotes, pollVotes };
};

const reiniciarDados = async () => {
  await Promise.all([
    User.deleteMany({}),
    Suggestion.deleteMany({}),
    Comment.deleteMany({}),
    Poll.deleteMany({}),
    SuggestionVote.deleteMany({}),
    PollVote.deleteMany({}),
    Session.deleteMany({}),
    Notification.deleteMany({})
  ]);

  const seed = criarSeed();
  await Promise.all([
    User.insertMany(seed.users),
    Suggestion.insertMany(seed.suggestions),
    Comment.insertMany(seed.comments),
    Poll.insertMany(seed.polls),
    SuggestionVote.insertMany(seed.suggestionVotes),
    PollVote.insertMany(seed.pollVotes)
  ]);
};

const semearSeVazio = async () => {
  if (await User.exists({})) return;

  const seed = criarSeed();
  await Promise.all([
    User.insertMany(seed.users),
    Suggestion.insertMany(seed.suggestions),
    Comment.insertMany(seed.comments),
    Poll.insertMany(seed.polls),
    SuggestionVote.insertMany(seed.suggestionVotes),
    PollVote.insertMany(seed.pollVotes)
  ]);
};

module.exports = {
  carregarDados,
  reiniciarDados,
  semearSeVazio,
  criarId,
  ligarMongoDB
};
