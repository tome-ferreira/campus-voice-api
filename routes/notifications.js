const express = require("express");
const { Notification, Suggestion, Poll } = require("../data/models");
const auth = require("../middleware/auth");
const { formatarNotificacao, formatarContagemPorLer } = require("../utils/respostas");
const { emitirContagem } = require("../realtime/notificacoes");

const router = express.Router();

router.use(auth);

// As notificações não são apagadas: a lista mostra só as mais recentes
const LIMITE_LISTA = 50;

const contarPorLer = (userId) => Notification.countDocuments({ userId, readAt: null });

// Só as do próprio utilizador; a de outra pessoa responde 404 (não revela que existe)
const encontrarNotificacao = async (req, res) => {
  const notificacao = await Notification.findOne({ id: req.params.id, userId: req.user.id }).lean();
  if (!notificacao) res.status(404).json({ message: "Esta notificação não existe." });
  return notificacao;
};

// Ids que ainda existem, para não ligar a sugestões ou votações apagadas
const alvosExistentes = async (notificacoes) => {
  const suggestionIds = [...new Set(notificacoes.map((n) => n.suggestionId).filter(Boolean))];
  const pollIds = [...new Set(notificacoes.map((n) => n.pollId).filter(Boolean))];
  const [sugestoes, votacoes] = await Promise.all([
    Suggestion.find({ id: { $in: suggestionIds } }).select("id").lean(),
    Poll.find({ id: { $in: pollIds } }).select("id").lean()
  ]);
  return {
    suggestionIds: new Set(sugestoes.map((s) => s.id)),
    pollIds: new Set(votacoes.map((p) => p.id))
  };
};

const listar = async (userId) => {
  const [notificacoes, porLer] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: -1 }).limit(LIMITE_LISTA).lean(),
    contarPorLer(userId)
  ]);
  const existentes = await alvosExistentes(notificacoes);
  return {
    ...formatarContagemPorLer(porLer),
    notifications: notificacoes.map((n) => formatarNotificacao(n, existentes))
  };
};

/* ---------- LISTAR ---------- */

router.get("/", async (req, res) => {
  res.json(await listar(req.user.id));
});

router.get("/unread-count", async (req, res) => {
  res.json(formatarContagemPorLer(await contarPorLer(req.user.id)));
});

/* ---------- MARCAR COMO LIDAS ---------- */

router.post("/read-all", async (req, res) => {
  await Notification.updateMany(
    { userId: req.user.id, readAt: null },
    { $set: { readAt: new Date().toISOString() } }
  );

  const lista = await listar(req.user.id);
  await emitirContagem(req.user.id, formatarContagemPorLer(lista.unreadCount));
  res.json(lista);
});

router.post("/:id/read", async (req, res) => {
  const notificacao = await encontrarNotificacao(req, res);
  if (!notificacao) return;

  if (notificacao.readAt === null) {
    notificacao.readAt = new Date().toISOString();
    await Notification.updateOne({ id: notificacao.id }, { $set: { readAt: notificacao.readAt } });
  }

  const [existentes, porLer] = await Promise.all([alvosExistentes([notificacao]), contarPorLer(req.user.id)]);
  await emitirContagem(req.user.id, formatarContagemPorLer(porLer));
  res.json({ notification: formatarNotificacao(notificacao, existentes), ...formatarContagemPorLer(porLer) });
});

module.exports = router;
