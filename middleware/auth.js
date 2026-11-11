const { db } = require("../data/db");

// Lê "Authorization: Bearer <token>" e carrega o utilizador em req.user
const auth = (req, res, next) => {
  const cabecalho = req.headers.authorization || "";
  const token = cabecalho.startsWith("Bearer ") ? cabecalho.slice(7) : null;
  const userId = token ? db.sessions[token] : null;
  const user = userId ? db.users.find((u) => u.id === userId) : null;

  if (!user) {
    return res.status(401).json({ message: "Sessão inválida ou expirada. Inicia sessão novamente." });
  }

  req.token = token;
  req.user = user;
  next();
};

module.exports = auth;
