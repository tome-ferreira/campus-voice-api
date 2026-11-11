const { criarSeed } = require("./seed");

/* ---------- DADOS EM MEMÓRIA ---------- */

// Sem base de dados por agora: tudo vive neste objeto e volta ao seed quando a API reinicia.
const db = {
  users: [],
  suggestions: [],
  comments: [],
  polls: [],
  suggestionVotes: [],
  pollVotes: [],
  // token -> id do utilizador
  sessions: {}
};

const reset = () => {
  Object.assign(db, criarSeed());
  db.sessions = {};
};

const criarId = (prefixo) =>
  prefixo + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

reset();

module.exports = { db, reset, criarId };
