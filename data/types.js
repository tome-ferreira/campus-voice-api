/* ---------- MODELOS DE DADOS ---------- */

// Forma de cada registo guardado através de models.js. Tanto o seed como as rotas criam registos
// só através destas funções, para que todos tenham sempre os mesmos campos.

const PAPEIS = ["user", "admin"];
const ESTADOS_SUGESTAO = ["open", "applied"];
const VALORES_VOTO = ["up", "down"];

const criarUtilizador = ({
  id,
  firstName,
  lastName,
  email,
  password = null,
  emailVerified = false,
  verificationCode = null,
  passwordResetCode = null,
  passwordResetExpiresAt = null,
  role = "user",
  isProtected = false
}) => ({
  id,
  firstName,
  lastName,
  email,
  password,
  emailVerified,
  verificationCode,
  passwordResetCode,
  passwordResetExpiresAt,
  role,
  isProtected
});

const criarSugestao = ({ id, title, body, authorId, createdAt, status = "open", appliedAt = null }) => ({
  id,
  title,
  body,
  authorId,
  createdAt,
  status,
  appliedAt
});

const criarComentario = ({ id, suggestionId, parentId = null, authorId, body, createdAt }) => ({
  id,
  suggestionId,
  parentId,
  authorId,
  body,
  createdAt
});


const criarOpcao = ({ id, label }) => ({ id, label });

const criarVotacao = ({ id, title, description, openedAt, closesAt, options = [] }) => ({
  id,
  title,
  description,
  openedAt,
  closesAt,
  options: options.map(criarOpcao)
});

const criarVotoSugestao = ({ userId, suggestionId, value }) => ({ userId, suggestionId, value });

const criarVotoVotacao = ({ userId, pollId, optionId }) => ({ userId, pollId, optionId });

module.exports = {
  PAPEIS,
  ESTADOS_SUGESTAO,
  VALORES_VOTO,
  criarUtilizador,
  criarSugestao,
  criarComentario,
  criarOpcao,
  criarVotacao,
  criarVotoSugestao,
  criarVotoVotacao
};
