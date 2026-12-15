const express = require("express");
const { carregarDados, criarId } = require("../data/db");
const { Suggestion, SuggestionVote } = require("../data/models");
const { ESTADOS_SUGESTAO, criarSugestao, criarVotoSugestao } = require("../data/types");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { formatarSugestao } = require("../utils/respostas");
const { apagarSugestao } = require("../utils/calculos");
const { erroValidacao, validarSugestao, validarVotoSugestao } = require("../utils/validacao");
const { emitirConversa } = require("../realtime/comentarios");
const { enviarNotificacoes, saldoDaSugestao, notificarMudancaDeSaldo } = require("../utils/notificacoes");

const router = express.Router();

router.use(auth);

const ORDENACOES = ["popular", "recent"];
const ESTADOS = [...ESTADOS_SUGESTAO, "all"];

const encontrarSugestao = async (req, res) => {
  const sugestao = await Suggestion.findOne({ id: req.params.id }).lean();
  if (!sugestao) res.status(404).json({ message: "Esta sugestão não existe ou foi removida." });
  return sugestao;
};

/* ---------- LISTAR E VER ---------- */

router.get("/", async (req, res) => {
  const sort = req.query.sort || "popular";
  const status = req.query.status || "all";

  const errors = {};
  if (!ORDENACOES.includes(sort)) errors.sort = "Ordenação inválida (popular ou recent).";
  if (!ESTADOS.includes(status)) errors.status = "Estado inválido (open, applied ou all).";
  if (erroValidacao(res, errors)) return;

  const dados = await carregarDados();
  const sugestoes = dados.suggestions
    .filter((s) => status === "all" || s.status === status)
    .map((s) => formatarSugestao(s, req.user, dados));

  if (sort === "popular") {
    sugestoes.sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt));
  } else {
    sugestoes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  res.json(sugestoes);
});

router.get("/:id", async (req, res) => {
  const sugestao = await encontrarSugestao(req, res);
  if (!sugestao) return;
  const dados = await carregarDados();
  res.json(formatarSugestao(sugestao, req.user, dados));
});

/* ---------- UTILIZADOR ---------- */

router.post("/", async (req, res) => {
  if (req.user.role !== "user") {
    return res.status(403).json({ message: "A administração não publica sugestões." });
  }

  const { errors, dados } = validarSugestao(req.body);
  if (erroValidacao(res, errors)) return;

  const sugestao = criarSugestao({
    id: criarId("s"),
    title: dados.title,
    body: dados.body,
    authorId: req.user.id,
    createdAt: new Date().toISOString()
  });
  await Suggestion.create(sugestao);

  const estado = await carregarDados();
  res.status(201).json(formatarSugestao(sugestao, req.user, estado));
});

// value: "up", "down" ou null (remove o voto)
router.post("/:id/vote", async (req, res) => {
  if (req.user.role !== "user") {
    return res.status(403).json({ message: "A administração não vota em sugestões." });
  }

  const sugestao = await encontrarSugestao(req, res);
  if (!sugestao) return;
  if (erroValidacao(res, validarVotoSugestao(req.body))) return;

  if (sugestao.status === "applied") {
    return res.status(409).json({ message: "Esta sugestão já foi aplicada e não aceita votos." });
  }

  const saldoAntes = await saldoDaSugestao(sugestao.id);

  if (req.body.value) {
    await SuggestionVote.updateOne(
      { suggestionId: sugestao.id, userId: req.user.id },
      { $set: criarVotoSugestao({ userId: req.user.id, suggestionId: sugestao.id, value: req.body.value }) },
      { upsert: true }
    );
  } else {
    await SuggestionVote.deleteOne({ suggestionId: sugestao.id, userId: req.user.id });
  }

  await notificarMudancaDeSaldo(sugestao, saldoAntes, await saldoDaSugestao(sugestao.id), req.user);

  const dados = await carregarDados();
  res.json(formatarSugestao(sugestao, req.user, dados));
});

/* ---------- ADMINISTRAÇÃO ---------- */

router.post("/:id/apply", admin, async (req, res) => {
  const sugestao = await encontrarSugestao(req, res);
  if (!sugestao) return;

  if (sugestao.status === "applied") {
    return res.status(409).json({ message: "Esta sugestão já está marcada como aplicada." });
  }

  sugestao.status = "applied";
  sugestao.appliedAt = new Date().toISOString();
  await Suggestion.updateOne(
    { id: sugestao.id },
    { $set: { status: sugestao.status, appliedAt: sugestao.appliedAt } }
  );

  // Deixa de aceitar comentários
  await emitirConversa(sugestao.id);
  await enviarNotificacoes([sugestao.authorId], {
    type: "suggestion_applied",
    title: sugestao.title,
    suggestionId: sugestao.id
  });

  const dados = await carregarDados();
  res.json(formatarSugestao(sugestao, req.user, dados));
});

// Apaga também os comentários (com as respostas) e os votos
router.delete("/:id", admin, async (req, res) => {
  const sugestao = await encontrarSugestao(req, res);
  if (!sugestao) return;

  await apagarSugestao(sugestao.id);
  await emitirConversa(sugestao.id);
  // O título fica guardado na notificação: a sugestão já não existe
  await enviarNotificacoes([sugestao.authorId], {
    type: "suggestion_deleted",
    title: sugestao.title,
    suggestionId: sugestao.id
  });
  res.status(204).end();
});

module.exports = router;
