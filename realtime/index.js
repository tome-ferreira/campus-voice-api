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

/* ---------- QUEM ESTÁ A VER ---------- */

// O socket.data.user é do momento do handshake. Antes de emitir volta-se à BD: a sessão pode ter
// terminado (logout, conta apagada) e o papel pode ter mudado (um admin despromovido deixa de ver contagens).
// Devolve [{ socket, user }] só com sockets válidos; os outros são desligados.
const visualizadoresAtuais = async (sockets, dados) => {
  const tokens = sockets.map((socket) => socket.data.token);
  const sessoes = await Session.find({ token: { $in: tokens } }).lean();
  const userIdPorToken = new Map(sessoes.map((sessao) => [sessao.token, sessao.userId]));

  const visualizadores = [];
  for (const socket of sockets) {
    const userId = userIdPorToken.get(socket.data.token);
    const user = userId ? dados.users.find((u) => u.id === userId) : null;
    if (!user) {
      socket.disconnect(true);
      continue;
    }
    socket.data.user = user;
    visualizadores.push({ socket, user });
  }
  return visualizadores;
};

// As emissões correm depois de a escrita já estar na BD: uma falha no tempo real não pode virar um 500
const emitirComSeguranca = (nome, emitir) => async (...args) => {
  try {
    await emitir(...args);
  } catch (erro) {
    console.error(`Erro ao emitir ${nome}:`, erro);
  }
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

module.exports = { iniciarRealtime, obterIo, visualizadoresAtuais, emitirComSeguranca };
