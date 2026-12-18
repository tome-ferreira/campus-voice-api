const { User } = require("../data/models");
const { obterIo, visualizadoresAtuais, emitirComSeguranca } = require("./index");

// Cada socket autenticado entra sozinho na sala "user:<id>" ao ligar-se (realtime/index.js)
const socketsDoUtilizador = async (userId) => {
  const io = obterIo();
  if (!io) return [];

  const sockets = await io.in(`user:${userId}`).fetchSockets();
  if (sockets.length === 0) return [];

  // Só sockets com a sessão ainda válida
  const users = await User.find({ id: userId }).lean();
  const visualizadores = await visualizadoresAtuais(sockets, { users });
  return visualizadores.map((v) => v.socket);
};

// Notificação nova: { notification, unreadCount, unreadCountLabel }
const notificar = emitirComSeguranca("notification:new", async (userId, payload) => {
  for (const socket of await socketsDoUtilizador(userId)) {
    socket.emit("notification:new", payload);
  }
});

// Notificações lidas (ex.: noutro separador): { unreadCount, unreadCountLabel }
const emitirContagem = emitirComSeguranca("notifications:read", async (userId, payload) => {
  for (const socket of await socketsDoUtilizador(userId)) {
    socket.emit("notifications:read", payload);
  }
});

module.exports = { notificar, emitirContagem };
