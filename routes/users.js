const express = require("express");
const { db } = require("../data/db");
const { PAPEIS } = require("../data/types");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { formatarUtilizadorParaAdmin } = require("../utils/respostas");
const { apagarUtilizador } = require("../utils/calculos");
const { nomeCompleto } = require("../utils/format");

const router = express.Router();

router.use(auth, admin);

// Minúsculas e sem acentos ("joao" encontra "João")
const normalizar = (texto) =>
  texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-PT").trim();

// A conta protegida e a própria conta não podem ser alteradas
const encontrarAlteravel = (req, res) => {
  const user = db.users.find((u) => u.id === req.params.id);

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

router.get("/", (req, res) => {
  const pesquisa = normalizar(String(req.query.search || ""));
  const role = req.query.role || "all";

  if (role !== "all" && !PAPEIS.includes(role)) {
    return res.status(400).json({
      message: "Verifica os campos assinalados.",
      errors: { role: "Papel inválido (user, admin ou all)." }
    });
  }

  const utilizadores = db.users
    .filter((u) => role === "all" || u.role === role)
    .filter((u) => !pesquisa || normalizar(nomeCompleto(u) + " " + u.email).includes(pesquisa))
    .sort((a, b) => nomeCompleto(a).localeCompare(nomeCompleto(b), "pt-PT"))
    .map((u) => formatarUtilizadorParaAdmin(u, req.user));

  res.json(utilizadores);
});

router.patch("/:id/role", (req, res) => {
  if (!PAPEIS.includes(req.body.role)) {
    return res.status(400).json({
      message: "Verifica os campos assinalados.",
      errors: { role: "O papel tem de ser \"user\" ou \"admin\"." }
    });
  }

  const user = encontrarAlteravel(req, res);
  if (!user) return;

  user.role = req.body.role;
  res.json(formatarUtilizadorParaAdmin(user, req.user));
});

// Apaga também sugestões, comentários (com respostas), votos em sugestões e votos em votações
router.delete("/:id", (req, res) => {
  const user = encontrarAlteravel(req, res);
  if (!user) return;

  apagarUtilizador(user.id);
  res.status(204).end();
});

module.exports = router;
