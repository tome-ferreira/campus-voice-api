const { criarId } = require("../data/db");
const { Notification } = require("../data/models");
const { criarNotificacao } = require("../data/types");
const { formatarNotificacao, formatarContagemPorLer } = require("./respostas");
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

module.exports = { enviarNotificacoes };
