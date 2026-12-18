/* ---------- MODELOS DE DADOS ---------- */

// Forma de cada registo guardado através de models.js. Tanto o seed como as rotas criam registos
// só através destas funções, para que todos tenham sempre os mesmos campos.

const PAPEIS = ["user", "admin"];
const ESTADOS_SUGESTAO = ["open", "applied"];
const VALORES_VOTO = ["up", "down"];
const TIPOS_NOTIFICACAO = [
  "comment",
  "reply",
  "score_positive",
  "score_negative",
  "suggestion_deleted",
  "suggestion_applied",
  "poll_opened",
  "poll_closed",
  "role_promoted",
  "role_demoted"
];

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

const criarSugestao = ({ id, title, body, authorId, createdAt, status = "open", appliedAt = null, lastScoreSign = 0 }) => ({
  id,
  title,
  body,
  authorId,
  createdAt,
  status,
  appliedAt,
  lastScoreSign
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

const criarVotacao = ({ id, title, description, openedAt, closesAt, options = [], notifiedStatus = null }) => ({
  id,
  title,
  description,
  openedAt,
  closesAt,
  options: options.map(criarOpcao),
  notifiedStatus
});

const criarVotoSugestao = ({ userId, suggestionId, value }) => ({ userId, suggestionId, value });

const criarVotoVotacao = ({ userId, pollId, optionId }) => ({ userId, pollId, optionId });

const criarNotificacao = ({
  id,
  userId,
  type,
  title = null,
  actorName = null,
  suggestionId = null,
  pollId = null,
  createdAt,
  readAt = null
}) => ({ id, userId, type, title, actorName, suggestionId, pollId, createdAt, readAt });

module.exports = {
  PAPEIS,
  ESTADOS_SUGESTAO,
  VALORES_VOTO,
  TIPOS_NOTIFICACAO,
  criarUtilizador,
  criarSugestao,
  criarComentario,
  criarOpcao,
  criarVotacao,
  criarVotoSugestao,
  criarVotoVotacao,
  criarNotificacao
};
