const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const rateLimit = require("express-rate-limit");
const { User, Session } = require("../data/models");
const { criarUtilizador } = require("../data/types");
const auth = require("../middleware/auth");
const { enviarCodigoConfirmacao } = require("../utils/email");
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

const rateLimitLogin = rateLimit({
  windowMs: 60 * 1000, // 1 min
  limit: 5,            
  skipSuccessfulRequests: true, 
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a 1 minuto." },
});

const rateLimitiEmailConfirmacao = rateLimit({
  windowMs: 15 * 60 * 1000, // 5 min
  limit: 2,                
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a 5 minutos." },
});

const rateLimitReenvio = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 min
  limit: 2,                 
  message: { message: "Demasiados pedidos. Tenta novamente daqui a 5 minutos." },
});

/* ---------- LOGIN / LOGOUT ---------- */

router.post("/login", rateLimitLogin, async (req, res) => {
  const { errors, email } = validarLogin(req.body);
  
  if (erroValidacao(res, errors)){
    return;
  }

  const user = await User.findOne({ email: email });

  if (!user){
    return res.status(401).json({ message: "Não existe nenhum utilizador com este email." });
  }

  const passwordDesencriptar = await bcrypt.compare(req.body.password, user.password);

  if (!passwordDesencriptar) {
    return res.status(401).json({ message: "Password incorreta." });
  }

  if (user.emailVerified !== true) {
    return res.status(401).json({ message: "Conta não confirmada, tens de confirmar o teu email." });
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

  try {
    await enviarCodigoConfirmacao({
      destino: email,
      nome: req.body.firstName.trim(),
      codigo: verificationCode
    });
  } catch (e) {
    console.error("Erro ao enviar o email de confirmação:", e.message);
  }

  res.status(201).json({ message: "Conta criada. Verifica o teu email para confirmares a conta." });
});

router.post("/confirm-email", rateLimitiEmailConfirmacao, async (req, res) => {
  if (erroValidacao(res, validarCodigo(req.body))) return;

  const code = String(req.body.code).trim();

  const user = await User.findOne({
    verificationCode: code,
    emailVerified: false,
  });

  if (!user) {
    return res.status(400).json({
      message: "Não foi possível confirmar o email.",
      errors: { code: "Código inválido ou expirado." },
    });
  }

  user.emailVerified = true;
  user.verificationCode = null;
  await user.save();

  res.json({ message: "Email confirmado. Já podes iniciar sessão." });
});

router.post("/resend-code", rateLimitReenvio, async (req, res) => {
  const email = String(req.body.email).trim().toLowerCase();

  const user = await User.findOne({ email: email, emailVerified: false });

  if (user.emailVerified) {
    return res.status(404).json({
      message: "Este email já foi confirmado."
    });
  }

  if (!user) {
    return res.status(404).json({
      message: "Utilizador não encontrado"
    });
  }

  const codigo = crypto.randomInt(100000, 1000000).toString();
  user.verificationCode = codigo;
  await user.save();

  try {
    await enviarCodigoConfirmacao({
      destino: user.email,
      nome: user.firstName,
      codigo: codigo,
    });
  } catch (e) {
    console.error("Erro ao enviar o email de confirmação:", e.message);
  }

  res.json({ message: "Novo email enviado com sucesso." });
});

// TODO: enviar o email com as instruções para definir uma nova password
router.post("/forgot-password", (req, res) => {
  if (erroValidacao(res, validarRecuperacao(req.body))) return;
  res.status(501).json(NAO_DISPONIVEL);
});

module.exports = router;
