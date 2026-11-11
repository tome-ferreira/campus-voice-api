const express = require("express");
const { db } = require("../data/db");
const auth = require("../middleware/auth");
const { formatarUtilizadorAtual, formatarSugestao } = require("../utils/respostas");
const { erroValidacao, validarPerfil, validarAlterarPassword } = require("../utils/validacao");

const router = express.Router();

router.use(auth);

// Só nome e apelido: o email não pode ser alterado
router.patch("/", (req, res) => {
  const { errors, dados } = validarPerfil(req.body);
  if (erroValidacao(res, errors)) return;

  req.user.firstName = dados.firstName;
  req.user.lastName = dados.lastName;

  res.json(formatarUtilizadorAtual(req.user));
});

router.get("/suggestions", (req, res) => {
  const sugestoes = db.suggestions
    .filter((s) => s.authorId === req.user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((s) => formatarSugestao(s, req.user));

  res.json(sugestoes);
});

// TODO: confirmar a password atual e guardar a nova
router.put("/password", (req, res) => {
  if (erroValidacao(res, validarAlterarPassword(req.body))) return;
  res.status(501).json({ message: "Funcionalidade ainda não disponível" });
});

module.exports = router;
