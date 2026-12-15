const { Poll } = require("../data/models");
const { carregarDados } = require("../data/db");
const { formatarVotacao } = require("../utils/respostas");
const { obterIo, visualizadoresAtuais, emitirComSeguranca } = require("./index");

const emitirVotacao = emitirComSeguranca("poll:updated", async (pollId) => {
  const io = obterIo();
  if (!io) return;

  // Buscar todos os sockets conectados à sala da votação
  const sockets = await io.in(`poll:${pollId}`).fetchSockets();
  if (sockets.length === 0) return;

  // Buscar a votação no banco de dados
  const votacao = await Poll.findOne({ id: pollId }).lean();
  if (!votacao) return;

  const dados = await carregarDados();
  const instanteAtual = Date.now();

  // Emitir a votação para cada socket, formatada para quem está a ver agora
  for (const { socket, user } of await visualizadoresAtuais(sockets, dados)) {
    if (user.role !== "admin" && new Date(votacao.openedAt).getTime() > instanteAtual) continue;

    socket.emit("poll:updated", formatarVotacao(votacao, user, dados));
  }
});

module.exports = { emitirVotacao };
