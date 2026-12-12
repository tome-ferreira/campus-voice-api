const { obterIo } = require("./index");
const { carregarDados } = require("../data/db");
const { Suggestion } = require("../data/models");
const { formatarConversa } = require("../utils/respostas");

// Steps: recebe id sugestão -> verifica quem está na servidor de sockets -> manda a conversa atualizada para cada cliente 

async function emitirConversa(suggestionId) {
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
  const sugestao = await Suggestion.findOne({ id: suggestionId });

  if (!sugestao) { // Se a sugestão não existir
    io.to(sugestaoRoom).emit("comments:removed"); // Remove comentarios
    return;
  }

  const dados = await carregarDados();

  // Para cada cliente
  for (const socket of sockets){
    const conversa = formatarConversa(sugestao, socket.data.user, dados); // Sugestao, viewer, dados
    socket.emit("comments:updated", conversa); // Update a conversa
  }
}

module.exports = { emitirConversa };
