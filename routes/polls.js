const express = require("express");
const { db, criarId } = require("../data/db");
const { criarVotacao, criarVotoVotacao } = require("../data/types");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { formatarVotacao } = require("../utils/respostas");
const { votacaoFechada } = require("../utils/calculos");
const { erroValidacao, validarVotacao, validarReabertura } = require("../utils/validacao");

const router = express.Router();

router.use(auth);

const ORDENACOES = ["closingSoon", "newest"];

// Os utilizadores só veem uma votação a partir da data de abertura; a administração vê todas
const visivel = (votacao, user) =>
  user.role === "admin" || new Date(votacao.openedAt).getTime() <= Date.now();

const encontrarVotacao = (req, res) => {
  const votacao = db.polls.find((p) => p.id === req.params.id);
  if (!votacao || !visivel(votacao, req.user)) {
    res.status(404).json({ message: "Esta votação não existe ou foi removida." });
    return null;
  }
  return votacao;
};

/* ---------- LISTAR E VER ---------- */

router.get("/", (req, res) => {
  const sort = req.query.sort || "closingSoon";
  if (!ORDENACOES.includes(sort)) {
    return res.status(400).json({
      message: "Verifica os campos assinalados.",
      errors: { sort: "Ordenação inválida (closingSoon ou newest)." }
    });
  }

  const votacoes = db.polls.filter((p) => visivel(p, req.user)).map((p) => formatarVotacao(p, req.user));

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

router.get("/:id", (req, res) => {
  const votacao = encontrarVotacao(req, res);
  if (!votacao) return;
  res.json(formatarVotacao(votacao, req.user));
});

/* ---------- UTILIZADOR ---------- */

// Guarda ou altera o voto. Nunca se devolve quem votou em quê.
router.post("/:id/vote", (req, res) => {
  if (req.user.role !== "user") {
    return res.status(403).json({ message: "A administração não vota." });
  }

  const votacao = encontrarVotacao(req, res);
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

  db.pollVotes = db.pollVotes.filter((v) => !(v.pollId === votacao.id && v.userId === req.user.id));
  db.pollVotes.push(criarVotoVotacao({ userId: req.user.id, pollId: votacao.id, optionId }));

  res.json(formatarVotacao(votacao, req.user));
});

/* ---------- ADMINISTRAÇÃO ---------- */

router.post("/", admin, (req, res) => {
  const { errors, dados } = validarVotacao(req.body);
  if (erroValidacao(res, errors)) return;

  const id = criarId("p");
  const votacao = criarVotacao({
    id,
    title: dados.title,
    description: dados.description,
    openedAt: dados.openedAt,
    closesAt: dados.closesAt,
    options: dados.options.map((label, i) => ({ id: id + "o" + (i + 1), label }))
  });
  db.polls.push(votacao);

  res.status(201).json(formatarVotacao(votacao, req.user));
});

// Fechar mais cedo: closesAt passa a ser agora
router.post("/:id/close", admin, (req, res) => {
  const votacao = encontrarVotacao(req, res);
  if (!votacao) return;

  if (votacaoFechada(votacao)) {
    return res.status(409).json({ message: "Esta votação já está fechada." });
  }

  const agora = new Date().toISOString();
  votacao.closesAt = agora;
  if (votacao.openedAt > agora) votacao.openedAt = agora;

  res.json(formatarVotacao(votacao, req.user));
});

// Reabrir exige uma nova data de fecho no futuro
router.post("/:id/reopen", admin, (req, res) => {
  const votacao = encontrarVotacao(req, res);
  if (!votacao) return;

  if (!votacaoFechada(votacao)) {
    return res.status(409).json({ message: "Esta votação ainda está aberta." });
  }
  if (erroValidacao(res, validarReabertura(req.body))) return;

  votacao.closesAt = new Date(req.body.closesAt).toISOString();

  res.json(formatarVotacao(votacao, req.user));
});

module.exports = router;
