const { rateLimit, MemoryStore } = require("express-rate-limit");

// Cada limite guarda as contagens no seu MemoryStore, para o /dev/reset as poder limpar
const stores = [];

const limitar = (opcoes) => {
  const store = new MemoryStore();
  stores.push(store);
  return rateLimit({ ...opcoes, store });
};

const rateLimitLogin = limitar({
  windowMs: 60 * 1000, // 1 min
  limit: 5,
  skipSuccessfulRequests: true,
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a 1 minuto." }
});

const rateLimitConfirmEmail = limitar({
  windowMs: 5 * 60 * 1000, // 5 min
  limit: 2,
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a 5 minutos." }
});

const rateLimitResendCode = limitar({
  windowMs: 5 * 60 * 1000, // 5 min
  limit: 2,
  message: { message: "Demasiados pedidos. Tenta novamente daqui a 5 minutos." }
});

const rateLimitRecuperacao = limitar({
  windowMs: 15 * 60 * 1000, // 15 min
  limit: 3,
  message: { message: "Demasiados pedidos. Tenta novamente daqui a 15 minutos." }
});

const rateLimitRedefinirPassword = limitar({
  windowMs: 15 * 60 * 1000, // 15 min
  limit: 5,
  message: { message: "Demasiadas tentativas. Tenta novamente daqui a 15 minutos." }
});

const reiniciarLimites = () => Promise.all(stores.map((store) => store.resetAll()));

module.exports = {
  rateLimitLogin,
  rateLimitConfirmEmail,
  rateLimitResendCode,
  rateLimitRecuperacao,
  rateLimitRedefinirPassword,
  reiniciarLimites
};
