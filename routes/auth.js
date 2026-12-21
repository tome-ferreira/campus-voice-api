const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const { User, Session } = require("../data/models");
const { criarUtilizador } = require("../data/types");
const auth = require("../middleware/auth");
const {
  rateLimitLogin,
  rateLimitConfirmEmail,
  rateLimitResendCode,
  rateLimitRecuperacao,
  rateLimitRedefinirPassword
} = require("../middleware/limites");
const { enviarCodigoConfirmacao, enviarCodigoRecuperacao, confirmacaoEmailDesligada } = require("../utils/email");
const { formatarUtilizadorAtual } = require("../utils/respostas");
const { erroValidacao, validarLogin, validarRegisto, validarCodigo, validarRecuperacao,validarCodigoRecuperacao, validarRedefinirPassword } = require("../utils/validacao");

const router = express.Router();

const HASH_FICTICIO = bcrypt.hashSync(crypto.randomUUID(), 10);

/* ---------- SEM EMAILS ---------- */

// Com EMAIL_CONFIRMATION_DISABLED=true não há códigos por email: estas rotas ficam indisponíveis
const exigirConfirmacaoEmail = (req, res, next) => {
  if (confirmacaoEmailDesligada()) {
    return res.status(409).json({ message: "A confirmação de email não está ativa: as contas ficam confirmadas ao serem criadas." });
  }
  next();
};

const exigirRecuperacaoPassword = (req, res, next) => {
  if (confirmacaoEmailDesligada()) {
    return res.status(501).json({ message: "A recuperação de password não está disponível de momento." });
  }
  next();
};

// O que a app pode mostrar antes do login (fluxos que dependem do envio de emails)
router.get("/options", (req, res) => {
  res.json({
    requiresEmailConfirmation: !confirmacaoEmailDesligada(),
    canRecoverPassword: !confirmacaoEmailDesligada()
  });
});

/* ---------- LOGIN / LOGOUT ---------- */

router.post("/login", rateLimitLogin, async (req, res) => {
  const { errors, email } = validarLogin(req.body);
  
  if (erroValidacao(res, errors)){
    return;
  }

  const user = await User.findOne({ email: email });

  // O bcrypt corre sempre (com um hash fictício se o email não existir) e a mensagem é a mesma:
  // nem a resposta nem o tempo que demora revelam se existe uma conta com este email
  const passwordCerta = await bcrypt.compare(req.body.password, user?.password || HASH_FICTICIO);

  if (!user || !passwordCerta) {
    return res.status(401).json({ message: "Email ou password incorretos." });
  }

  if (user.emailVerified !== true && !confirmacaoEmailDesligada()) {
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
  const semConfirmacao = confirmacaoEmailDesligada();
  const verificationCode = semConfirmacao ? null : crypto.randomInt(100000, 1000000).toString();

  await User.create(criarUtilizador({
    id: crypto.randomUUID(),
    firstName: req.body.firstName.trim(),
    lastName: req.body.lastName.trim(),
    email: email,
    password: passwordEncriptada,
    emailVerified: semConfirmacao,
    verificationCode: verificationCode
  }));

  if (semConfirmacao) {
    return res.status(201).json({ message: "Conta criada. Já podes iniciar sessão.", requiresEmailConfirmation: false });
  }

  try {
    await enviarCodigoConfirmacao({
      destino: email,
      nome: req.body.firstName.trim(),
      codigo: verificationCode
    });
  } catch (e) {
    console.error("Erro ao enviar o email de confirmação:", e.message);
  }

  res.status(201).json({ message: "Conta criada. Verifica o teu email para confirmares a conta.", requiresEmailConfirmation: true });
});

router.post("/confirm-email", exigirConfirmacaoEmail, rateLimitConfirmEmail, async (req, res) => {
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

router.post("/resend-code", exigirConfirmacaoEmail, rateLimitResendCode, async (req, res) => {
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

router.post("/forgot-password", exigirRecuperacaoPassword, rateLimitRecuperacao, async (req, res) => {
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

router.post("/verify-reset-code", exigirRecuperacaoPassword, rateLimitRedefinirPassword, async (req, res) => {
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

router.post("/reset-password", exigirRecuperacaoPassword, rateLimitRedefinirPassword, async (req, res) => {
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
