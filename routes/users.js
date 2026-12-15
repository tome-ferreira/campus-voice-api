const express = require("express");
const { carregarDados } = require("../data/db");
const { User, Suggestion, Comment, PollVote } = require("../data/models");
const { PAPEIS } = require("../data/types");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { formatarUtilizadorParaAdmin } = require("../utils/respostas");
const { apagarUtilizador } = require("../utils/calculos");
const { nomeCompleto } = require("../utils/format");
const { emitirConversa } = require("../realtime/comentarios");
const { emitirVotacao } = require("../realtime/votacoes");
const { enviarNotificacoes } = require("../utils/notificacoes");

const router = express.Router();

router.use(auth, admin);

// Minúsculas e sem acentos ("joao" encontra "João")
const normalizar = (texto) =>
  texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-PT").trim();

// A conta protegida e a própria conta não podem ser alteradas
const encontrarAlteravel = async (req, res) => {
  const user = await User.findOne({ id: req.params.id }).lean();

  if (!user) {
    res.status(404).json({ message: "Este utilizador não existe ou foi removido." });
    return null;
  }
  if (user.isProtected) {
    res.status(403).json({ message: "Esta conta é protegida e não pode ser alterada." });
    return null;
  }
  if (user.id === req.user.id) {
    res.status(403).json({ message: "Não podes alterar a tua própria conta." });
    return null;
  }
  return user;
};

router.get("/", async (req, res) => {
  const pesquisa = normalizar(String(req.query.search || ""));
  const role = req.query.role || "all";

  if (role !== "all" && !PAPEIS.includes(role)) {
    return res.status(400).json({
      message: "Verifica os campos assinalados.",
      errors: { role: "Papel inválido (user, admin ou all)." }
    });
  }

  const dados = await carregarDados();
  const utilizadores = dados.users
    .filter((u) => role === "all" || u.role === role)
    .filter((u) => !pesquisa || normalizar(nomeCompleto(u) + " " + u.email).includes(pesquisa))
    .sort((a, b) => nomeCompleto(a).localeCompare(nomeCompleto(b), "pt-PT"))
    .map((u) => formatarUtilizadorParaAdmin(u, req.user));

  res.json(utilizadores);
});

router.patch("/:id/role", async (req, res) => {
  if (!PAPEIS.includes(req.body.role)) {
    return res.status(400).json({
      message: "Verifica os campos assinalados.",
      errors: { role: "O papel tem de ser \"user\" ou \"admin\"." }
    });
  }

  const user = await encontrarAlteravel(req, res);
  if (!user) return;

  const papelAnterior = user.role;
  user.role = req.body.role;
  await User.updateOne({ id: user.id }, { $set: { role: user.role } });

  if (papelAnterior !== user.role) {
    await enviarNotificacoes([user.id], { type: user.role === "admin" ? "role_promoted" : "role_demoted" });
  }
  res.json(formatarUtilizadorParaAdmin(user, req.user));
});

// Apaga também sugestões, comentários (com respostas), votos em sugestões e votos em votações
router.delete("/:id", async (req, res) => {
  const user = await encontrarAlteravel(req, res);
  if (!user) return;

  // A cascata muda conversas (sugestões e comentários do utilizador) e resultados de votações
  const [sugestoesAfetadas, conversasAfetadas, votacoesAfetadas] = await Promise.all([
    Suggestion.distinct("id", { authorId: user.id }),
    Comment.distinct("suggestionId", { authorId: user.id }),
    PollVote.distinct("pollId", { userId: user.id })
  ]);

  await apagarUtilizador(user.id);

  const conversas = new Set([...sugestoesAfetadas, ...conversasAfetadas]);
  await Promise.all([...conversas].map((id) => emitirConversa(id)));
  await Promise.all(votacoesAfetadas.map((id) => emitirVotacao(id)));

  res.status(204).end();
});

module.exports = router;
