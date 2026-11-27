const { User, Session } = require("../data/models");

// Lê "Authorization: Bearer <token>" e carrega o utilizador em req.user
const auth = async (req, res, next) => {
  const cabecalho = req.headers.authorization || "";
  const token = cabecalho.startsWith("Bearer ") ? cabecalho.slice(7) : null;
  const sessao = token ? await Session.findOne({ token }).lean() : null;
  const user = sessao ? await User.findOne({ id: sessao.userId }).lean() : null;

  if (!user) {
    return res.status(401).json({ message: "Sessão inválida ou expirada. Inicia sessão novamente." });
  }

  req.token = token;
  req.user = user;
  next();
};

module.exports = auth;
