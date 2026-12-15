const { criarId } = require("../data/db");
const { Notification, Suggestion, SuggestionVote, Poll, User } = require("../data/models");
const { criarNotificacao } = require("../data/types");
const { formatarNotificacao, formatarContagemPorLer } = require("./respostas");
const { nomeCompleto } = require("./format");
const { votacaoFechada, votacaoAindaNaoAbriu } = require("./calculos");
const { notificar } = require("../realtime/notificacoes");

/* ---------- CRIAR E ENTREGAR ---------- */

// Guarda uma notificação para cada destinatário e entrega-a logo a quem tem a app aberta.
// dados: { type, title, actorName, suggestionId, pollId }
// Nunca lança erro: a ação que originou a notificação já foi feita e não pode falhar por causa disto.
const enviarNotificacoes = async (userIds, dados) => {
  try {
    const destinatarios = [...new Set(userIds)].filter(Boolean);
    if (destinatarios.length === 0) return;

    const createdAt = new Date().toISOString();
    const registos = destinatarios.map((userId) =>
      criarNotificacao({ id: criarId("n"), userId, createdAt, ...dados })
    );
    await Notification.insertMany(registos);

    await Promise.all(registos.map(async (registo) => {
      const porLer = await Notification.countDocuments({ userId: registo.userId, readAt: null });
      await notificar(registo.userId, {
        notification: formatarNotificacao(registo),
        ...formatarContagemPorLer(porLer)
      });
    }));
  } catch (erro) {
    console.error("Erro ao criar notificações:", erro);
  }
};

/* ---------- COMENTÁRIOS ---------- */

// Resposta: avisa o autor do comentário respondido. Comentário: avisa o autor da sugestão
// (se já não recebeu a resposta). Nunca avisa quem escreveu.
const notificarComentario = async (sugestao, pai, autor) => {
  const base = { title: sugestao.title, actorName: nomeCompleto(autor), suggestionId: sugestao.id };
  const autorDoPai = pai ? pai.authorId : null;

  if (autorDoPai && autorDoPai !== autor.id) {
    await enviarNotificacoes([autorDoPai], { type: "reply", ...base });
  }
  if (sugestao.authorId !== autor.id && sugestao.authorId !== autorDoPai) {
    await enviarNotificacoes([sugestao.authorId], { type: "comment", ...base });
  }
};

/* ---------- SALDO DE VOTOS ---------- */

const saldoDaSugestao = async (suggestionId) => {
  const votos = await SuggestionVote.find({ suggestionId }).select("value").lean();
  return votos.reduce((saldo, voto) => saldo + (voto.value === "up" ? 1 : -1), 0);
};

// Avisa o autor quando o saldo passa de positivo a negativo ou vice-versa (passar pelo 0 não conta).
// lastScoreSign guarda o último sinal não nulo; nas sugestões antigas, sem ele, vale o sinal de antes do voto.
const notificarMudancaDeSaldo = async (sugestao, saldoAntes, saldoDepois, votante) => {
  const sinal = Math.sign(saldoDepois);
  const sinalAnterior = sugestao.lastScoreSign || Math.sign(saldoAntes);
  if (sinal === 0 || sinal === sinalAnterior) return;

  // Só um pedido atualiza o sinal (e notifica), mesmo com votos ao mesmo tempo
  const resultado = await Suggestion.updateOne(
    { id: sugestao.id, lastScoreSign: { $ne: sinal } },
    { $set: { lastScoreSign: sinal } }
  );
  if (resultado.modifiedCount === 0 || sinalAnterior === 0 || votante.id === sugestao.authorId) return;

  await enviarNotificacoes([sugestao.authorId], {
    type: sinal > 0 ? "score_positive" : "score_negative",
    title: sugestao.title,
    suggestionId: sugestao.id
  });
};

/* ---------- VOTAÇÕES ---------- */

const INTERVALO_VERIFICACAO = 15 * 1000; // 15 s

const estadoVotacao = (votacao) => {
  if (votacaoAindaNaoAbriu(votacao)) return "scheduled";
  return votacaoFechada(votacao) ? "closed" : "open";
};

// Abrir e fechar dependem da hora, por isso compara-se o estado atual com o último já notificado.
// Votações sem estado notificado (antigas ou do seed) ficam com o atual, sem notificar ninguém.
const verificarEstadoVotacao = async (votacao) => {
  try {
    const estado = estadoVotacao(votacao);
    const anterior = votacao.notifiedStatus ?? null;
    if (estado === anterior) return;

    // Só um pedido (ou a verificação periódica) muda o estado e notifica
    const resultado = await Poll.updateOne(
      { id: votacao.id, notifiedStatus: anterior },
      { $set: { notifiedStatus: estado } }
    );
    if (resultado.modifiedCount === 0 || anterior === null || estado === "scheduled") return;

    const utilizadores = await User.find({ role: "user", emailVerified: true }).select("id").lean();
    await enviarNotificacoes(utilizadores.map((u) => u.id), {
      type: estado === "open" ? "poll_opened" : "poll_closed",
      title: votacao.title,
      pollId: votacao.id
    });
  } catch (erro) {
    console.error("Erro ao verificar o estado da votação:", erro);
  }
};

const iniciarVerificacaoDeVotacoes = () => {
  let aVerificar = false;
  const verificar = async () => {
    if (aVerificar) return;
    aVerificar = true;
    try {
      const votacoes = await Poll.find().lean();
      for (const votacao of votacoes) await verificarEstadoVotacao(votacao);
    } catch (erro) {
      console.error("Erro ao verificar as votações:", erro);
    } finally {
      aVerificar = false;
    }
  };

  verificar();
  return setInterval(verificar, INTERVALO_VERIFICACAO);
};

module.exports = {
  enviarNotificacoes,
  notificarComentario,
  saldoDaSugestao,
  notificarMudancaDeSaldo,
  verificarEstadoVotacao,
  iniciarVerificacaoDeVotacoes
};
