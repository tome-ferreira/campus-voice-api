const express = require("express");
const { carregarDados, criarId } = require("../data/db");
const { Comment, Suggestion } = require("../data/models");
const { criarComentario } = require("../data/types");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { formatarConversa } = require("../utils/respostas");
const { apagarComentarios } = require("../utils/calculos");
const { erroValidacao, validarComentario } = require("../utils/validacao");
const { emitirConversa } = require("../realtime/comentarios");
const { notificarComentario } = require("../utils/notificacoes");

const router = express.Router();

// As respostas de escrita devolvem a secção de comentários inteira, já atualizada.

router.get("/suggestions/:id/comments", auth, async (req, res) => {
  const sugestao = await Suggestion.findOne({ id: req.params.id }).lean();
  if (!sugestao) {
    return res.status(404).json({ message: "Esta sugestão não existe ou foi removida." });
  }
  const dados = await carregarDados();
  res.json(formatarConversa(sugestao, req.user, dados));
});

// parentId opcional: com ele é uma resposta
router.post("/suggestions/:id/comments", auth, async (req, res) => {
  if (req.user.role !== "user") {
    return res.status(403).json({ message: "A administração não comenta sugestões." });
  }

  const sugestao = await Suggestion.findOne({ id: req.params.id }).lean();
  if (!sugestao) {
    return res.status(404).json({ message: "Esta sugestão não existe ou foi removida." });
  }

  const { errors, corpo } = validarComentario(req.body);
  if (erroValidacao(res, errors)) return;

  if (sugestao.status === "applied") {
    return res.status(409).json({ message: "Esta sugestão já foi aplicada e não aceita comentários." });
  }

  const parentId = req.body.parentId || null;
  const pai = parentId ? await Comment.findOne({ id: parentId, suggestionId: sugestao.id }).lean() : null;
  if (parentId && !pai) {
    return res.status(404).json({ message: "O comentário a que estás a responder já não existe." });
  }

  const comentario = criarComentario({
    id: criarId("c"),
    suggestionId: sugestao.id,
    parentId,
    authorId: req.user.id,
    body: corpo,
    createdAt: new Date().toISOString()
  });
  await Comment.create(comentario);

  await emitirConversa(sugestao.id);
  await notificarComentario(sugestao, pai, req.user);

  const dados = await carregarDados();
  res.status(201).json({ commentId: comentario.id, ...formatarConversa(sugestao, req.user, dados) });
});

// Apaga também as respostas descendentes
router.delete("/comments/:id", auth, admin, async (req, res) => {
  const comentario = await Comment.findOne({ id: req.params.id }).lean();
  if (!comentario) {
    return res.status(404).json({ message: "Este comentário já não existe." });
  }

  await apagarComentarios([comentario.id]);

  await emitirConversa(comentario.suggestionId);

  const sugestao = await Suggestion.findOne({ id: comentario.suggestionId }).lean();
  const dados = await carregarDados();
  res.json(formatarConversa(sugestao, req.user, dados));
});

module.exports = router;
