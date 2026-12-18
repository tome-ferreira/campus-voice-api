const {
  tempoRelativo,
  formatarData,
  comentariosLabel,
  votosLabel,
  respostasLabel,
  notificacoesPorLerLabel,
  nomeCompleto,
  PAPEIS,
  ESTADOS_SUGESTAO,
  ESTADOS_VOTACAO
} = require("./format");
const {
  calcularVotos,
  contarComentarios,
  contarRespostas,
  votacaoFechada,
  votacaoAindaNaoAbriu,
  calcularPercentagens
} = require("./calculos");

// Objetos prontos a mostrar: valores crus, textos formatados e flags can* para quem está a ver.

/* ---------- UTILIZADORES ---------- */

const formatarUtilizador = (user) => ({
  id: user.id,
  firstName: user.firstName,
  lastName: user.lastName,
  name: nomeCompleto(user),
  email: user.email,
  role: user.role,
  roleLabel: PAPEIS[user.role],
  isProtected: user.isProtected,
  emailVerified: user.emailVerified,
});

const formatarUtilizadorAtual = (user) => ({
  ...formatarUtilizador(user),
  greeting: "Olá " + user.firstName
});

// Lista da administração: a própria conta e as protegidas não podem ser alteradas
const formatarUtilizadorParaAdmin = (user, admin) => {
  const proprio = user.id === admin.id;
  const bloqueio = user.isProtected
    ? "Conta protegida"
    : proprio
      ? "Não podes alterar a tua própria conta"
      : null;

  return {
    ...formatarUtilizador(user),
    isCurrentUser: proprio,
    canChangeRole: bloqueio === null,
    canDelete: bloqueio === null,
    lockReason: bloqueio
  };
};

// Autor de um registo (com as cascatas não devia faltar)
const autor = (userId, dados) => {
  const user = dados.users.find((u) => u.id === userId);
  if (!user) return { id: userId, name: "Utilizador removido", firstName: "Utilizador" };
  return { id: user.id, name: nomeCompleto(user), firstName: user.firstName };
};

/* ---------- SUGESTÕES ---------- */

const textoApagarSugestao = (commentCount) => {
  const comentarios =
    commentCount === 0
      ? ""
      : (commentCount === 1 ? "o " : "os ") + comentariosLabel(commentCount) + " e ";
  return "Vão ser apagados também " + comentarios + "todos os votos desta sugestão. Esta ação não pode ser desfeita.";
};

const formatarSugestao = (sugestao, viewer, dados) => {
  const { score, userVote } = calcularVotos(sugestao.id, viewer.id, dados);
  const commentCount = contarComentarios(sugestao.id, dados);
  const aplicada = sugestao.status === "applied";
  const eUtilizador = viewer.role === "user";
  const eAdmin = viewer.role === "admin";

  return {
    id: sugestao.id,
    title: sugestao.title,
    body: sugestao.body,
    author: autor(sugestao.authorId, dados),
    status: sugestao.status,
    statusLabel: ESTADOS_SUGESTAO[sugestao.status],
    createdAt: sugestao.createdAt,
    createdAtLabel: tempoRelativo(sugestao.createdAt),
    appliedAt: sugestao.appliedAt,
    appliedAtLabel: sugestao.appliedAt ? "Aplicada em " + formatarData(sugestao.appliedAt) : null,
    score,
    scoreLabel: String(score),
    userVote,
    commentCount,
    commentCountLabel: comentariosLabel(commentCount),
    canVote: eUtilizador && !aplicada,
    canComment: eUtilizador && !aplicada,
    canMarkApplied: eAdmin && !aplicada,
    canDelete: eAdmin,
    votesDisabledReason: eUtilizador && aplicada ? "Esta sugestão já foi aplicada" : null,
    deleteConfirmText: eAdmin ? textoApagarSugestao(commentCount) : null
  };
};

/* ---------- COMENTÁRIOS ---------- */

const textoApagarComentario = (respostas) => {
  if (respostas === 0) return "Esta ação não pode ser desfeita.";
  const inicio =
    respostas === 1
      ? "Vai ser apagada também a resposta"
      : "Vão ser apagadas também as " + respostasLabel(respostas);
  return inicio + " a este comentário. Esta ação não pode ser desfeita.";
};

const formatarComentario = (comentario, replies, sugestao, viewer, dados) => {
  const eAdmin = viewer.role === "admin";
  return {
    id: comentario.id,
    body: comentario.body,
    author: autor(comentario.authorId, dados),
    createdAt: comentario.createdAt,
    createdAtLabel: tempoRelativo(comentario.createdAt),
    canReply: viewer.role === "user" && sugestao.status !== "applied",
    canDelete: eAdmin,
    deleteConfirmText: eAdmin ? textoApagarComentario(contarRespostas(comentario.id, dados)) : null,
    replies
  };
};

// Comentários de topo dos mais recentes para os mais antigos; respostas por ordem cronológica
const montarArvore = (registos, parentId, sugestao, viewer, dados) =>
  registos
    .filter((c) => c.parentId === parentId)
    .sort((a, b) =>
      parentId ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)
    )
    .map((c) =>
      formatarComentario(c, montarArvore(registos, c.id, sugestao, viewer, dados), sugestao, viewer, dados)
    );

// Secção de comentários completa de uma sugestão
const formatarConversa = (sugestao, viewer, dados) => {
  const registos = dados.comments.filter((c) => c.suggestionId === sugestao.id);
  const aplicada = sugestao.status === "applied";
  const eUtilizador = viewer.role === "user";

  return {
    suggestionId: sugestao.id,
    commentCount: registos.length,
    commentCountLabel: comentariosLabel(registos.length),
    canComment: eUtilizador && !aplicada,
    closedNotice: eUtilizador && aplicada ? "Esta sugestão foi aplicada e já não aceita comentários." : null,
    comments: montarArvore(registos, null, sugestao, viewer, dados)
  };
};

/* ---------- VOTAÇÕES ---------- */

// Voto secreto: só saem contagens agregadas e o voto do próprio utilizador
const formatarVotacao = (votacao, viewer, dados) => {
  const votos = dados.pollVotes.filter((v) => v.pollId === votacao.id);
  const contagens = votacao.options.map((o) => votos.filter((v) => v.optionId === o.id).length);
  const percentagens = calcularPercentagens(contagens);
  const maximo = Math.max(0, ...contagens);

  const fechada = votacaoFechada(votacao);
  const eAdmin = viewer.role === "admin";
  const meuVoto = votos.find((v) => v.userId === viewer.id);
  const userOptionId = meuVoto ? meuVoto.optionId : null;

  // O utilizador só vê os resultados depois de votar ou com a votação fechada; a administração vê sempre
  const resultadosVisiveis = eAdmin || fechada || userOptionId !== null;

  const options = votacao.options.map((o, i) => {
    const opcao = { id: o.id, label: o.label };
    if (!resultadosVisiveis) return opcao;

    opcao.percentage = percentagens[i];
    opcao.percentageLabel = percentagens[i] + "%";
    if (eAdmin) {
      opcao.voteCount = contagens[i];
      opcao.voteCountLabel = votosLabel(contagens[i]);
      opcao.isLeading = maximo > 0 && contagens[i] === maximo;
    }
    return opcao;
  });

  const resposta = {
    id: votacao.id,
    title: votacao.title,
    description: votacao.description,
    openedAt: votacao.openedAt,
    openedAtLabel: (votacaoAindaNaoAbriu(votacao) ? "Abre: " : "Abriu: ") + formatarData(votacao.openedAt),
    closesAt: votacao.closesAt,
    closesAtLabel: (fechada ? "Fechou: " : "Fecha: ") + formatarData(votacao.closesAt),
    status: fechada ? "closed" : "open",
    statusLabel: fechada ? ESTADOS_VOTACAO.closed : ESTADOS_VOTACAO.open,
    userOptionId,
    hasVoted: userOptionId !== null,
    resultsVisible: resultadosVisiveis,
    options,
    canVote: viewer.role === "user" && !fechada,
    canClose: eAdmin && !fechada,
    canReopen: eAdmin && fechada
  };

  if (eAdmin) {
    resposta.totalVotes = votos.length;
    resposta.totalVotesLabel = votosLabel(votos.length);
  }

  return resposta;
};

/* ---------- NOTIFICAÇÕES ---------- */

// Título curto (para o alerta) e texto de cada tipo. Os títulos vêm entre «» e são cópias do momento.
const TEXTOS_NOTIFICACAO = {
  comment: (n) => ["Novo comentário", `${n.actorName} comentou a tua sugestão «${n.title}».`],
  reply: (n) => ["Nova resposta", `${n.actorName} respondeu ao teu comentário em «${n.title}».`],
  score_positive: (n) => ["Saldo positivo", `A tua sugestão «${n.title}» passou a ter mais votos a favor do que contra.`],
  score_negative: (n) => ["Saldo negativo", `A tua sugestão «${n.title}» passou a ter mais votos contra do que a favor.`],
  suggestion_deleted: (n) => ["Sugestão removida", `A tua sugestão «${n.title}» foi removida pela administração.`],
  suggestion_applied: (n) => ["Sugestão aplicada", `A tua sugestão «${n.title}» foi marcada como aplicada.`],
  poll_opened: (n) => ["Votação aberta", `A votação «${n.title}» está aberta. Participa!`],
  poll_closed: (n) => ["Votação fechada", `A votação «${n.title}» fechou. Já podes ver os resultados.`],
  role_promoted: () => ["Acesso de administração", "A tua conta passou a ter acesso à área de administração."],
  role_demoted: () => ["Acesso de administração removido", "A tua conta deixou de ter acesso à área de administração."]
};

// Para onde a notificação leva; null se já não existir (ex.: sugestão apagada).
// existentes: { suggestionIds: Set, pollIds: Set } (sem ele assume que tudo existe)
const alvoNotificacao = (n, existentes) => {
  if (n.type === "suggestion_deleted") return null;
  if (n.suggestionId && (!existentes || existentes.suggestionIds.has(n.suggestionId))) {
    return { type: "suggestion", id: n.suggestionId };
  }
  if (n.pollId && (!existentes || existentes.pollIds.has(n.pollId))) {
    return { type: "poll", id: n.pollId };
  }
  return null;
};

const formatarNotificacao = (n, existentes) => {
  const [title, message] = TEXTOS_NOTIFICACAO[n.type](n);
  return {
    id: n.id,
    type: n.type,
    title,
    message,
    createdAt: n.createdAt,
    createdAtLabel: tempoRelativo(n.createdAt),
    isRead: n.readAt !== null,
    target: alvoNotificacao(n, existentes)
  };
};

const formatarContagemPorLer = (unreadCount) => ({
  unreadCount,
  unreadCountLabel: notificacoesPorLerLabel(unreadCount)
});

module.exports = {
  formatarUtilizador,
  formatarUtilizadorAtual,
  formatarUtilizadorParaAdmin,
  formatarSugestao,
  formatarConversa,
  formatarVotacao,
  formatarNotificacao,
  formatarContagemPorLer
};
