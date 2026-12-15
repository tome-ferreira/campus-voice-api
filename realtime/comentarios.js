const { obterIo, visualizadoresAtuais, emitirComSeguranca } = require("./index");
const { carregarDados } = require("../data/db");
const { Suggestion } = require("../data/models");
const { formatarConversa } = require("../utils/respostas");

const emitirConversa = emitirComSeguranca("comments:updated", async (suggestionId) => {
  const io = obterIo(); // Server de sockets

  if (!io) {
    return;
  }

  // Sala de comentarios da sugestao
  const sugestaoRoom = `suggestion:${suggestionId}:comments`;

  // Fetch aos sockets conectados
  const sockets = await io.in(sugestaoRoom).fetchSockets();

  // Se não tiver clientes sai
  if (sockets.length === 0) {
    return;
  }

  // Encontrar a sugestao
  const sugestao = await Suggestion.findOne({ id: suggestionId }).lean();

  if (!sugestao) { // A sugestão foi apagada: só um sinal, sem dados
    io.to(sugestaoRoom).emit("comments:removed", { suggestionId });
    return;
  }

  const dados = await carregarDados();

  // Para cada cliente, a conversa formatada para quem está a ver agora
  for (const { socket, user } of await visualizadoresAtuais(sockets, dados)) {
    socket.emit("comments:updated", formatarConversa(sugestao, user, dados));
  }
});

module.exports = { emitirConversa };
