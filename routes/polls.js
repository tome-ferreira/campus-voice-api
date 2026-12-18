const express = require("express");
const { carregarDados, criarId } = require("../data/db");
const { Poll, PollVote } = require("../data/models");
const { criarVotacao, criarVotoVotacao } = require("../data/types");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { formatarVotacao } = require("../utils/respostas");
const { votacaoFechada } = require("../utils/calculos");
const { erroValidacao, validarVotacao, validarReabertura } = require("../utils/validacao");
const { emitirVotacao } = require("../realtime/votacoes");
const { verificarEstadoVotacao } = require("../utils/notificacoes");

const router = express.Router();

router.use(auth);

const ORDENACOES = ["closingSoon", "newest"];

// Os utilizadores só veem uma votação a partir da data de abertura; a administração vê todas
const visivel = (votacao, user) =>
  user.role === "admin" || new Date(votacao.openedAt).getTime() <= Date.now();

const encontrarVotacao = async (req, res) => {
  const votacao = await Poll.findOne({ id: req.params.id }).lean();
  if (!votacao || !visivel(votacao, req.user)) {
    res.status(404).json({ message: "Esta votação não existe ou foi removida." });
    return null;
  }
  return votacao;
};

/* ---------- LISTAR E VER ---------- */

router.get("/", async (req, res) => {
  const sort = req.query.sort || "closingSoon";
  if (!ORDENACOES.includes(sort)) {
    return res.status(400).json({
      message: "Verifica os campos assinalados.",
      errors: { sort: "Ordenação inválida (closingSoon ou newest)." }
    });
  }

  const dados = await carregarDados();
  const votacoes = dados.polls
    .filter((p) => visivel(p, req.user))
    .map((p) => formatarVotacao(p, req.user, dados));

  if (sort === "closingSoon") {
    // abertas primeiro (a fechar mais cedo no topo), depois as fechadas mais recentes
    votacoes.sort((a, b) => {
      if (a.status !== b.status) return a.status === "open" ? -1 : 1;
      return a.status === "open"
        ? a.closesAt.localeCompare(b.closesAt)
        : b.closesAt.localeCompare(a.closesAt);
    });
  } else {
    votacoes.sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  }

  res.json(votacoes);
});

router.get("/:id", async (req, res) => {
  const votacao = await encontrarVotacao(req, res);
  if (!votacao) return;
  const dados = await carregarDados();
  res.json(formatarVotacao(votacao, req.user, dados));
});

/* ---------- UTILIZADOR ---------- */

// Guarda ou altera o voto. Nunca se devolve quem votou em quê.
router.post("/:id/vote", async (req, res) => {
  if (req.user.role !== "user") {
    return res.status(403).json({ message: "A administração não vota." });
  }

  const votacao = await encontrarVotacao(req, res);
  if (!votacao) return;

  if (votacaoFechada(votacao)) {
    return res.status(409).json({ message: "Esta votação já fechou." });
  }

  const optionId = req.body.optionId;
  if (!votacao.options.some((o) => o.id === optionId)) {
    return res.status(400).json({
      message: "Verifica os campos assinalados.",
      errors: { optionId: "Escolhe uma das opções da votação." }
    });
  }

  await PollVote.updateOne(
    { pollId: votacao.id, userId: req.user.id },
    { $set: criarVotoVotacao({ userId: req.user.id, pollId: votacao.id, optionId }) },
    { upsert: true }
  );

  await emitirVotacao(votacao.id);
  const dados = await carregarDados();
  res.json(formatarVotacao(votacao, req.user, dados));
});

/* ---------- ADMINISTRAÇÃO ---------- */

router.post("/", admin, async (req, res) => {
  const { errors, dados } = validarVotacao(req.body);
  if (erroValidacao(res, errors)) return;

  const id = criarId("p");
  const votacao = criarVotacao({
    id,
    title: dados.title,
    description: dados.description,
    openedAt: dados.openedAt,
    closesAt: dados.closesAt,
    options: dados.options.map((label, i) => ({ id: id + "o" + (i + 1), label })),
    notifiedStatus: "scheduled"
  });
  await Poll.create(votacao);
  // Se já abriu, notifica agora; se abrir mais tarde, fica para a verificação periódica
  await verificarEstadoVotacao(votacao);

  const estado = await carregarDados();
  res.status(201).json(formatarVotacao(votacao, req.user, estado));
});

// Fechar mais cedo: closesAt passa a ser agora
router.post("/:id/close", admin, async (req, res) => {
  const votacao = await encontrarVotacao(req, res);
  if (!votacao) return;

  if (votacaoFechada(votacao)) {
    return res.status(409).json({ message: "Esta votação já está fechada." });
  }

  const agora = new Date().toISOString();
  votacao.closesAt = agora;
  if (votacao.openedAt > agora) votacao.openedAt = agora;
  await Poll.updateOne(
    { id: votacao.id },
    { $set: { closesAt: votacao.closesAt, openedAt: votacao.openedAt } }
  );

  await emitirVotacao(votacao.id);
  await verificarEstadoVotacao(votacao);
  const dados = await carregarDados();
  res.json(formatarVotacao(votacao, req.user, dados));
});

// Reabrir exige uma nova data de fecho no futuro
router.post("/:id/reopen", admin, async (req, res) => {
  const votacao = await encontrarVotacao(req, res);
  if (!votacao) return;

  if (!votacaoFechada(votacao)) {
    return res.status(409).json({ message: "Esta votação ainda está aberta." });
  }
  if (erroValidacao(res, validarReabertura(req.body))) return;

  votacao.closesAt = new Date(req.body.closesAt).toISOString();
  await Poll.updateOne({ id: votacao.id }, { $set: { closesAt: votacao.closesAt } });

  await emitirVotacao(votacao.id);
  await verificarEstadoVotacao(votacao);
  const dados = await carregarDados();
  res.json(formatarVotacao(votacao, req.user, dados));
});

module.exports = router;
