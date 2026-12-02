const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const rateLimit = require("express-rate-limit");
const { User, Session } = require("../data/models");
const { criarUtilizador } = require("../data/types");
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

const rateLimitLogin = rateLimit({
  windowMs: 60 * 1000, 
  limit: 5,            
  skipSuccessfulRequests: true, 
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a um minuto." },
});

router.post("/login", rateLimitLogin, async (req, res) => {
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

/* ---------- REGISTO / CONFIRMAÇÃO ---------- */

router.post("/register", async (req, res) => {

  if (erroValidacao(res, validarRegisto(req.body))){
    return;
  }

  const email = req.body.email.trim().toLowerCase();
  const emailExiste = await User.findOne({ email: email });

  if (emailExiste) {
    return res.status(409).json({ message: "Já existe uma conta com este email." });
  }

  const passwordEncriptada = await bcrypt.hash(req.body.password, 10);
  const verificationCode = crypto.randomInt(100000, 1000000).toString();

  await User.create(criarUtilizador({
    id: crypto.randomUUID(),
    firstName: req.body.firstName.trim(),
    lastName: req.body.lastName.trim(),
    email: email,
    password: passwordEncriptada,
    emailVerified: false,
    verificationCode: verificationCode
  }));

  res.status(201).json({ message: "Conta criada. Verifica o teu email para confirmares a conta." });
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
