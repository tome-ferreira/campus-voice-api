const express = require("express");
const { db, criarId } = require("../data/db");
const { ESTADOS_SUGESTAO, criarSugestao, criarVotoSugestao } = require("../data/types");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { formatarSugestao } = require("../utils/respostas");
const { apagarSugestao } = require("../utils/calculos");
const { erroValidacao, validarSugestao, validarVotoSugestao } = require("../utils/validacao");

const router = express.Router();

router.use(auth);

const ORDENACOES = ["popular", "recent"];
const ESTADOS = [...ESTADOS_SUGESTAO, "all"];

const encontrarSugestao = (req, res) => {
  const sugestao = db.suggestions.find((s) => s.id === req.params.id);
  if (!sugestao) res.status(404).json({ message: "Esta sugestão não existe ou foi removida." });
  return sugestao;
};

/* ---------- LISTAR E VER ---------- */

router.get("/", (req, res) => {
  const sort = req.query.sort || "popular";
  const status = req.query.status || "all";

  const errors = {};
  if (!ORDENACOES.includes(sort)) errors.sort = "Ordenação inválida (popular ou recent).";
  if (!ESTADOS.includes(status)) errors.status = "Estado inválido (open, applied ou all).";
  if (erroValidacao(res, errors)) return;

  const sugestoes = db.suggestions
    .filter((s) => status === "all" || s.status === status)
    .map((s) => formatarSugestao(s, req.user));

  if (sort === "popular") {
    sugestoes.sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt));
  } else {
    sugestoes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  res.json(sugestoes);
});

router.get("/:id", (req, res) => {
  const sugestao = encontrarSugestao(req, res);
  if (!sugestao) return;
  res.json(formatarSugestao(sugestao, req.user));
});

/* ---------- UTILIZADOR ---------- */

router.post("/", (req, res) => {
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
  db.suggestions.push(sugestao);

  res.status(201).json(formatarSugestao(sugestao, req.user));
});

// value: "up", "down" ou null (remove o voto)
router.post("/:id/vote", (req, res) => {
  if (req.user.role !== "user") {
    return res.status(403).json({ message: "A administração não vota em sugestões." });
  }

  const sugestao = encontrarSugestao(req, res);
  if (!sugestao) return;
  if (erroValidacao(res, validarVotoSugestao(req.body))) return;

  if (sugestao.status === "applied") {
    return res.status(409).json({ message: "Esta sugestão já foi aplicada e não aceita votos." });
  }

  db.suggestionVotes = db.suggestionVotes.filter(
    (v) => !(v.suggestionId === sugestao.id && v.userId === req.user.id)
  );
  if (req.body.value) {
    db.suggestionVotes.push(
      criarVotoSugestao({ userId: req.user.id, suggestionId: sugestao.id, value: req.body.value })
    );
  }

  res.json(formatarSugestao(sugestao, req.user));
});

/* ---------- ADMINISTRAÇÃO ---------- */

router.post("/:id/apply", admin, (req, res) => {
  const sugestao = encontrarSugestao(req, res);
  if (!sugestao) return;

  if (sugestao.status === "applied") {
    return res.status(409).json({ message: "Esta sugestão já está marcada como aplicada." });
  }

  sugestao.status = "applied";
  sugestao.appliedAt = new Date().toISOString();

  res.json(formatarSugestao(sugestao, req.user));
});

// Apaga também os comentários (com as respostas) e os votos
router.delete("/:id", admin, (req, res) => {
  const sugestao = encontrarSugestao(req, res);
  if (!sugestao) return;

  apagarSugestao(sugestao.id);
  res.status(204).end();
});

module.exports = router;
