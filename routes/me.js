const express = require("express");
const { carregarDados } = require("../data/db");
const { User } = require("../data/models");
const auth = require("../middleware/auth");
const { formatarUtilizadorAtual, formatarSugestao } = require("../utils/respostas");
const { erroValidacao, validarPerfil, validarAlterarPassword } = require("../utils/validacao");

const router = express.Router();

router.use(auth);

// Só nome e apelido: o email não pode ser alterado
router.patch("/", async (req, res) => {
  const { errors, dados } = validarPerfil(req.body);
  if (erroValidacao(res, errors)) return;

  req.user.firstName = dados.firstName;
  req.user.lastName = dados.lastName;

  await User.updateOne(
    { id: req.user.id },
    { $set: { firstName: dados.firstName, lastName: dados.lastName } }
  );
  res.json(formatarUtilizadorAtual(req.user));
});

router.get("/suggestions", async (req, res) => {
  const dados = await carregarDados();
  const sugestoes = dados.suggestions
    .filter((s) => s.authorId === req.user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((s) => formatarSugestao(s, req.user, dados));

  res.json(sugestoes);
});

// TODO: confirmar a password atual e guardar a nova
router.put("/password", (req, res) => {
  if (erroValidacao(res, validarAlterarPassword(req.body))) return;
  res.status(501).json({ message: "Funcionalidade ainda não disponível" });
});

module.exports = router;
