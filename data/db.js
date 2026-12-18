const ligarMongoDB = require("./ligacao");
const { criarSeed, criarNotifications } = require("./seed");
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
    PollVote.insertMany(seed.pollVotes),
    Notification.insertMany(seed.notifications)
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
    PollVote.insertMany(seed.pollVotes),
    Notification.insertMany(seed.notifications)
  ]);
};

// Para bases de dados já em uso: só junta as notificações do seed se ainda não houver nenhuma
// e só as dos utilizadores que existem. Não apaga nem altera mais nada.
const semearNotificacoesSeVazio = async () => {
  if (await Notification.exists({})) return 0;

  const existentes = new Set((await User.find().select("id").lean()).map((u) => u.id));
  const notificacoes = criarNotifications().filter((n) => existentes.has(n.userId));
  if (notificacoes.length) await Notification.insertMany(notificacoes);
  return notificacoes.length;
};

module.exports = {
  carregarDados,
  reiniciarDados,
  semearSeVazio,
  semearNotificacoesSeVazio,
  criarId,
  ligarMongoDB
};
