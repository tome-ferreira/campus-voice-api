const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const rateLimit = require("express-rate-limit");
const { User, Session } = require("../data/models");
const { criarUtilizador } = require("../data/types");
const auth = require("../middleware/auth");
const { enviarCodigoConfirmacao, enviarCodigoRecuperacao } = require("../utils/email");
const { formatarUtilizadorAtual } = require("../utils/respostas");
const { erroValidacao, validarLogin, validarRegisto, validarCodigo, validarRecuperacao,validarCodigoRecuperacao, validarRedefinirPassword } = require("../utils/validacao");

const router = express.Router();

const rateLimitLogin = rateLimit({
  windowMs: 60 * 1000, // 1 min
  limit: 5,            
  skipSuccessfulRequests: true, 
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a 1 minuto." },
});

const rateLimitConfirmEmail = rateLimit({
  windowMs: 15 * 60 * 1000, // 5 min
  limit: 2,                
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a 5 minutos." },
});

const rateLimitResendCode = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 min
  limit: 2,                 
  message: { message: "Demasiados pedidos. Tenta novamente daqui a 5 minutos." },
});

const rateLimitRecuperacao = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  message: { message: "Demasiados pedidos. Tenta novamente daqui a 15 minutos." },
});

const rateLimitRedefinirPassword = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a 15 minutos." },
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

router.post("/confirm-email", rateLimitConfirmEmail, async (req, res) => {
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
  await user.save();

  res.json({ message: "Email confirmado. Já podes iniciar sessão." });
});

router.post("/resend-code", rateLimitResendCode, async (req, res) => {
  const email = String(req.body.email).trim().toLowerCase();
  console.log("Email", email);
  const user = await User.findOne({ email: email, emailVerified: false });

  if (!user) {
    return res.status(404).json({
      message: "Utilizador não encontrado"
    });
  }

  if (user.emailVerified) {
    return res.status(404).json({
      message: "Este email já foi confirmado."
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

router.post("/forgot-password", rateLimitRecuperacao, async (req, res) => {
  const { errors, email } = validarRecuperacao(req.body);
  if (erroValidacao(res, errors)) return;

  const user = await User.findOne({ email, emailVerified: true });
  const message = "Se existir uma conta associada a este email, receberá um código para recuperar a password.";

  if (!user) return res.json({ message });

  const codigo = crypto.randomInt(100000, 1000000).toString();
  user.passwordResetCode = crypto.createHash("sha256").update(codigo).digest("hex");
  user.passwordResetExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();

  try {
    await enviarCodigoRecuperacao({
      destino: user.email,
      nome: user.firstName,
      codigo
    });
  } catch (erro) {
    user.passwordResetCode = null;
    user.passwordResetExpiresAt = null;
    await user.save();
    console.error("Erro ao enviar o email de recuperação:", erro.message);
    return res.status(500).json({ message: "Não foi possível enviar o email de recuperação. Tenta novamente." });
  }

  res.json({ message });
});

router.post("/verify-reset-code", rateLimitRedefinirPassword, async (req, res) => {
  const { errors, email } = validarCodigoRecuperacao(req.body);
  if (erroValidacao(res, errors)) return;

  const codigo = crypto.createHash("sha256").update(String(req.body.code).trim()).digest("hex");
  const user = await User.findOne({
    email,
    emailVerified: true,
    passwordResetCode: codigo,
    passwordResetExpiresAt: { $gt: new Date() }
  });

  if (!user) {
    return res.status(400).json({
      message: "Não foi possível confirmar o código.",
      errors: { code: "Código inválido ou expirado." }
    });
  }

  res.json({ message: "Código confirmado." });
});

router.post("/reset-password", rateLimitRedefinirPassword, async (req, res) => {
  const { errors, email } = validarRedefinirPassword(req.body);
  if (erroValidacao(res, errors)) return;

  const codigo = crypto.createHash("sha256").update(String(req.body.code).trim()).digest("hex");
  const user = await User.findOne({
    email,
    emailVerified: true,
    passwordResetCode: codigo,
    passwordResetExpiresAt: { $gt: new Date() }
  });

  if (!user) {
    return res.status(400).json({
      message: "Não foi possível redefinir a password.",
      errors: { code: "Código inválido ou expirado." }
    });
  }

  user.password = await bcrypt.hash(req.body.newPassword, 10);
  user.passwordResetCode = null;
  user.passwordResetExpiresAt = null;
  await user.save();
  await Session.deleteMany({ userId: user.id });

  res.json({ message: "Password redefinida com sucesso. Já podes iniciar sessão." });
});

module.exports = router;
