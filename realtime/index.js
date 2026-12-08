const { Server } = require("socket.io");
const { User, Session } = require("../data/models");

let io = null;

/* ---------- AUTENTICAÇÃO ---------- */

// O cliente liga-se com io(URL, { auth: { token } }), o mesmo token do header Bearer
const autenticar = async (socket, next) => {
  const token = socket.handshake.auth?.token || null;
  const sessao = token ? await Session.findOne({ token }).lean() : null;
  const user = sessao ? await User.findOne({ id: sessao.userId }).lean() : null;

  if (!user) {
    return next(new Error("Sessão inválida ou expirada. Inicia sessão novamente."));
  }

  socket.data.token = token;
  socket.data.user = user;
  next();
};

/* ---------- SALAS ---------- */

// Só estas salas podem ser pedidas pelo cliente; a sala "user:<id>" é automática
const salaPermitida = (sala) =>
  typeof sala === "string" && (/^poll:[\w-]+$/.test(sala) || /^suggestion:[\w-]+:comments$/.test(sala));

const ligar = (socket) => {
  socket.join(`user:${socket.data.user.id}`);

  socket.on("entrar", (sala) => {
    if (salaPermitida(sala)) socket.join(sala);
  });

  socket.on("sair", (sala) => {
    if (salaPermitida(sala)) socket.leave(sala);
  });
};

/* ---------- ARRANQUE ---------- */

const iniciarRealtime = (servidor) => {
  io = new Server(servidor, {
    cors: { origin: process.env.CORS_ORIGIN || "http://localhost:3000" }
  });

  io.use((socket, next) => {
    autenticar(socket, next).catch(next);
  });
  io.on("connection", ligar);

  return io;
};

const obterIo = () => io;

module.exports = { iniciarRealtime, obterIo };
