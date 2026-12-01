/* ---------- MODELOS DE DADOS ---------- */

// Forma de cada registo guardado através de models.js. Tanto o seed como as rotas criam registos
// só através destas funções, para que todos tenham sempre os mesmos campos.

const PAPEIS = ["user", "admin"];
const ESTADOS_SUGESTAO = ["open", "applied"];
const VALORES_VOTO = ["up", "down"];

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} email
 * @property {string|null} password   só as contas que fazem login têm password
 * @property {boolean} emailVerified
 * @property {string|null} verificationCode
 * @property {"user"|"admin"} role
 * @property {boolean} isProtected     conta que não pode ser alterada nem apagada
 */
const criarUtilizador = ({
  id,
  firstName,
  lastName,
  email,
  password = null,
  emailVerified = false,
  verificationCode = null,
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
  role,
  isProtected
});

/**
 * @typedef {Object} Suggestion
 * @property {string} id
 * @property {string} title
 * @property {string} body
 * @property {string} authorId
 * @property {string} createdAt        ISO 8601
 * @property {"open"|"applied"} status
 * @property {string|null} appliedAt   ISO 8601
 */
const criarSugestao = ({ id, title, body, authorId, createdAt, status = "open", appliedAt = null }) => ({
  id,
  title,
  body,
  authorId,
  createdAt,
  status,
  appliedAt
});

/**
 * @typedef {Object} Comment
 * @property {string} id
 * @property {string} suggestionId
 * @property {string|null} parentId    preenchido quando é uma resposta
 * @property {string} authorId
 * @property {string} body
 * @property {string} createdAt        ISO 8601
 */
const criarComentario = ({ id, suggestionId, parentId = null, authorId, body, createdAt }) => ({
  id,
  suggestionId,
  parentId,
  authorId,
  body,
  createdAt
});

/**
 * @typedef {Object} PollOption
 * @property {string} id
 * @property {string} label
 */
const criarOpcao = ({ id, label }) => ({ id, label });

/**
 * @typedef {Object} Poll
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {string} openedAt         ISO 8601
 * @property {string} closesAt         ISO 8601
 * @property {PollOption[]} options
 */
const criarVotacao = ({ id, title, description, openedAt, closesAt, options = [] }) => ({
  id,
  title,
  description,
  openedAt,
  closesAt,
  options: options.map(criarOpcao)
});

/**
 * @typedef {Object} SuggestionVote
 * @property {string} userId
 * @property {string} suggestionId
 * @property {"up"|"down"} value
 */
const criarVotoSugestao = ({ userId, suggestionId, value }) => ({ userId, suggestionId, value });

/**
 * Voto secreto: nunca sai da API, só as contagens.
 * @typedef {Object} PollVote
 * @property {string} userId
 * @property {string} pollId
 * @property {string} optionId
 */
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
