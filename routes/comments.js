const express = require("express");
const { db, criarId } = require("../data/db");
const { criarComentario } = require("../data/types");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { formatarConversa } = require("../utils/respostas");
const { apagarComentarios } = require("../utils/calculos");
const { erroValidacao, validarComentario } = require("../utils/validacao");

const router = express.Router();

// As respostas de escrita devolvem a secção de comentários inteira, já atualizada.

router.get("/suggestions/:id/comments", auth, (req, res) => {
  const sugestao = db.suggestions.find((s) => s.id === req.params.id);
  if (!sugestao) {
    return res.status(404).json({ message: "Esta sugestão não existe ou foi removida." });
  }
  res.json(formatarConversa(sugestao, req.user));
});

// parentId opcional: com ele é uma resposta
router.post("/suggestions/:id/comments", auth, (req, res) => {
  if (req.user.role !== "user") {
    return res.status(403).json({ message: "A administração não comenta sugestões." });
  }

  const sugestao = db.suggestions.find((s) => s.id === req.params.id);
  if (!sugestao) {
    return res.status(404).json({ message: "Esta sugestão não existe ou foi removida." });
  }

  const { errors, corpo } = validarComentario(req.body);
  if (erroValidacao(res, errors)) return;

  if (sugestao.status === "applied") {
    return res.status(409).json({ message: "Esta sugestão já foi aplicada e não aceita comentários." });
  }

  const parentId = req.body.parentId || null;
  if (parentId && !db.comments.some((c) => c.id === parentId && c.suggestionId === sugestao.id)) {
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
  db.comments.push(comentario);

  res.status(201).json({ commentId: comentario.id, ...formatarConversa(sugestao, req.user) });
});

// Apaga também as respostas descendentes
router.delete("/comments/:id", auth, admin, (req, res) => {
  const comentario = db.comments.find((c) => c.id === req.params.id);
  if (!comentario) {
    return res.status(404).json({ message: "Este comentário já não existe." });
  }

  apagarComentarios([comentario.id]);

  const sugestao = db.suggestions.find((s) => s.id === comentario.suggestionId);
  res.json(formatarConversa(sugestao, req.user));
});

module.exports = router;
