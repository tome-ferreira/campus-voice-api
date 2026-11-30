const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const { User, Session } = require("../data/models");
const auth = require("../middleware/auth");
const { formatarUtilizadorAtual } = require("../utils/respostas");
const {
  erroValidacao,
  validarLogin,
  validarRegisto,
  validarCodigo,
  validarRecuperacao
} = require("../utils/validacao");

const router = express.Router();

const NAO_DISPONIVEL = { message: "Funcionalidade ainda não disponível" };

/* ---------- LOGIN / LOGOUT ---------- */

router.post("/login", async (req, res) => {
  const { errors, email } = validarLogin(req.body);
  
  if (erroValidacao(res, errors)){
    return;
  }

  const user = await User.findOne({ email: email });

  if (!user){
    return res.status(401).json({ message: "Email ou password incorretos." });
  }

  const passwordDesencriptar = await bcrypt.compare(req.body.password, user.password);

  if (!passwordDesencriptar) {
    return res.status(401).json({ message: "Email ou password incorretos." });
  }

  // Cria sessão
  const token = crypto.randomUUID();
  await Session.create({ token, userId: user.id });

  res.json({ token, user: formatarUtilizadorAtual(user) });
});

router.post("/logout", auth, async (req, res) => {
  await Session.deleteOne({ token: req.token });
  res.status(204).end();
});

router.get("/me", auth, (req, res) => {
  res.json(formatarUtilizadorAtual(req.user));
});

/* ---------- AINDA NÃO IMPLEMENTADO (501) ---------- */

// TODO: criar a conta por confirmar e enviar o código por email
router.post("/register", (req, res) => {
  if (erroValidacao(res, validarRegisto(req.body))) return;
  res.status(501).json(NAO_DISPONIVEL);
});

// TODO: validar o código enviado por email e ativar a conta
router.post("/confirm-email", (req, res) => {
  if (erroValidacao(res, validarCodigo(req.body))) return;
  res.status(501).json(NAO_DISPONIVEL);
});

// TODO: reenviar o código de confirmação
router.post("/resend-code", (req, res) => {
  res.status(501).json(NAO_DISPONIVEL);
});

// TODO: enviar o email com as instruções para definir uma nova password
router.post("/forgot-password", (req, res) => {
  if (erroValidacao(res, validarRecuperacao(req.body))) return;
  res.status(501).json(NAO_DISPONIVEL);
});

module.exports = router;
