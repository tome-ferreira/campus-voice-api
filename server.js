require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { reset } = require("./data/db");

const authRoutes = require("./routes/auth");
const meRoutes = require("./routes/me");
const suggestionsRoutes = require("./routes/suggestions");
const commentsRoutes = require("./routes/comments");
const pollsRoutes = require("./routes/polls");
const usersRoutes = require("./routes/users");

const app = express();

const PORT = process.env.PORT || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:3000";

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

// Pedidos sem corpo: req.body fica {} em vez de undefined
app.use((req, res, next) => {
  req.body = req.body || {};
  next();
});

/* ---------- ROTAS ---------- */

app.use("/auth", authRoutes);
app.use("/me", meRoutes);
app.use("/suggestions", suggestionsRoutes);
app.use("/", commentsRoutes);
app.use("/polls", pollsRoutes);
app.use("/users", usersRoutes);

// Só para testes (Postman/Newman): volta aos dados do seed
if (process.env.NODE_ENV !== "production") {
  app.post("/dev/reset", (req, res) => {
    reset();
    res.status(204).end();
  });
}

/* ---------- ERROS ---------- */

app.use((req, res) => {
  res.status(404).json({ message: "Rota não encontrada." });
});

app.use((erro, req, res, next) => {
  if (erro.type === "entity.parse.failed") {
    return res.status(400).json({ message: "O corpo do pedido não é JSON válido." });
  }
  console.error(erro);
  res.status(500).json({ message: "Ocorreu um erro inesperado. Tenta novamente." });
});

/* ---------- ARRANQUE ---------- */

app.listen(PORT, () => {
  console.log(`API do CampusVoice a funcionar em http://localhost:${PORT}`);
});
