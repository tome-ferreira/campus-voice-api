const { db } = require("../data/db");

/* ---------- SUGESTÕES ---------- */

// Score (+1 / -1 por voto) e o voto de quem está a ver
const calcularVotos = (suggestionId, userId) => {
  let score = 0;
  let userVote = null;

  for (const voto of db.suggestionVotes) {
    if (voto.suggestionId !== suggestionId) continue;
    score += voto.value === "up" ? 1 : -1;
    if (voto.userId === userId) userVote = voto.value;
  }

  return { score, userVote };
};

// Inclui as respostas
const contarComentarios = (suggestionId) =>
  db.comments.filter((c) => c.suggestionId === suggestionId).length;

/* ---------- COMENTÁRIOS ---------- */

// Ids do comentário e de todas as respostas descendentes
const idsDaSubarvore = (commentId) => {
  const ids = new Set([commentId]);
  let cresceu = true;

  while (cresceu) {
    cresceu = false;
    for (const c of db.comments) {
      if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        cresceu = true;
      }
    }
  }

  return ids;
};

const contarRespostas = (commentId) => idsDaSubarvore(commentId).size - 1;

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

const apagarComentarios = (commentIds) => {
  const apagar = new Set();
  for (const id of commentIds) idsDaSubarvore(id).forEach((c) => apagar.add(c));
  db.comments = db.comments.filter((c) => !apagar.has(c.id));
};

const apagarSugestao = (suggestionId) => {
  db.comments = db.comments.filter((c) => c.suggestionId !== suggestionId);
  db.suggestionVotes = db.suggestionVotes.filter((v) => v.suggestionId !== suggestionId);
  db.suggestions = db.suggestions.filter((s) => s.id !== suggestionId);
};

// Sugestões (com a cascata acima), comentários (com as respostas, mesmo de outros), votos e sessões
const apagarUtilizador = (userId) => {
  db.suggestions.filter((s) => s.authorId === userId).forEach((s) => apagarSugestao(s.id));
  apagarComentarios(db.comments.filter((c) => c.authorId === userId).map((c) => c.id));
  db.suggestionVotes = db.suggestionVotes.filter((v) => v.userId !== userId);
  db.pollVotes = db.pollVotes.filter((v) => v.userId !== userId);
  db.users = db.users.filter((u) => u.id !== userId);

  for (const token in db.sessions) {
    if (db.sessions[token] === userId) delete db.sessions[token];
  }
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
