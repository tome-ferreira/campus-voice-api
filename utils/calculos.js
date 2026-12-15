const { Comment, Suggestion, SuggestionVote, PollVote, Session, User, Notification } = require("../data/models");

/* ---------- SUGESTÕES ---------- */

// Score (+1 / -1 por voto) e o voto de quem está a ver
const calcularVotos = (suggestionId, userId, dados) => {
  let score = 0;
  let userVote = null;

  for (const voto of dados.suggestionVotes) {
    if (voto.suggestionId !== suggestionId) continue;
    score += voto.value === "up" ? 1 : -1;
    if (voto.userId === userId) userVote = voto.value;
  }

  return { score, userVote };
};

// Inclui as respostas
const contarComentarios = (suggestionId, dados) =>
  dados.comments.filter((c) => c.suggestionId === suggestionId).length;

/* ---------- COMENTÁRIOS ---------- */

// Ids do comentário e de todas as respostas descendentes
const idsDaSubarvore = (commentId, dados) => {
  const ids = new Set([commentId]);
  let cresceu = true;

  while (cresceu) {
    cresceu = false;
    for (const c of dados.comments) {
      if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        cresceu = true;
      }
    }
  }

  return ids;
};

const contarRespostas = (commentId, dados) => idsDaSubarvore(commentId, dados).size - 1;

/* ---------- VOTAÇÕES ---------- */

const votacaoFechada = (poll) => Date.now() >= new Date(poll.closesAt).getTime();
const votacaoAindaNaoAbriu = (poll) => Date.now() < new Date(poll.openedAt).getTime();

// Percentagens inteiras que somam 100 (método do maior resto)
const calcularPercentagens = (contagens) => {
  const total = contagens.reduce((soma, n) => soma + n, 0);
  if (total === 0) return contagens.map(() => 0);

  const exatas = contagens.map((n) => (n / total) * 100);
  const percentagens = exatas.map(Math.floor);
  let falta = 100 - percentagens.reduce((soma, n) => soma + n, 0);

  exatas
    .map((valor, i) => ({ i, resto: valor - Math.floor(valor) }))
    .sort((a, b) => b.resto - a.resto)
    .forEach(({ i }) => {
      if (falta > 0) {
        percentagens[i] += 1;
        falta -= 1;
      }
    });

  return percentagens;
};

/* ---------- CASCATAS ---------- */

const apagarComentarios = async (commentIds) => {
  const dados = { comments: await Comment.find().select("id parentId").lean() };
  const apagar = new Set();
  for (const id of commentIds) idsDaSubarvore(id, dados).forEach((c) => apagar.add(c));
  await Comment.deleteMany({ id: { $in: [...apagar] } });
};

const apagarSugestao = async (suggestionId) => {
  await Promise.all([
    Comment.deleteMany({ suggestionId }),
    SuggestionVote.deleteMany({ suggestionId }),
    Suggestion.deleteOne({ id: suggestionId })
  ]);
};

// Sugestões (com a cascata acima), comentários (com as respostas, mesmo de outros), votos e sessões
const apagarUtilizador = async (userId) => {
  const sugestoes = await Suggestion.find({ authorId: userId }).select("id").lean();
  await Promise.all(sugestoes.map((sugestao) => apagarSugestao(sugestao.id)));

  const comentariosDoUtilizador = await Comment.find({ authorId: userId }).select("id").lean();
  await apagarComentarios(comentariosDoUtilizador.map((comentario) => comentario.id));

  await Promise.all([
    SuggestionVote.deleteMany({ userId }),
    PollVote.deleteMany({ userId }),
    Session.deleteMany({ userId }),
    Notification.deleteMany({ userId }),
    User.deleteOne({ id: userId })
  ]);
};

module.exports = {
  calcularVotos,
  contarComentarios,
  contarRespostas,
  votacaoFechada,
  votacaoAindaNaoAbriu,
  calcularPercentagens,
  apagarComentarios,
  apagarSugestao,
  apagarUtilizador
};
