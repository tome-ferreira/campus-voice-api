require("dotenv").config();

const express = require("express");
const cors = require("cors");
const http = require("node:http");
//const { reset } = require("./data/db");
const { reiniciarDados, semearSeVazio, ligarMongoDB } = require("./data/db");
const { iniciarRealtime } = require("./realtime");
const { reiniciarLimites } = require("./middleware/limites");
const { iniciarVerificacaoDeVotacoes } = require("./utils/notificacoes");

const authRoutes = require("./routes/auth");
const meRoutes = require("./routes/me");
const suggestionsRoutes = require("./routes/suggestions");
const commentsRoutes = require("./routes/comments");
const pollsRoutes = require("./routes/polls");
const usersRoutes = require("./routes/users");
const notificationsRoutes = require("./routes/notifications");

const app = express();

// Atrás do proxy do Render: o IP real vem no X-Forwarded-For (preciso para os limites de pedidos)
app.set("trust proxy", 1);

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

app.get("/", (req, res) => {
  res.json({ message: "API do CampusVoice está a funcionar." });
});

app.use("/auth", authRoutes);
app.use("/me", meRoutes);
app.use("/suggestions", suggestionsRoutes);
app.use("/", commentsRoutes);
app.use("/polls", pollsRoutes);
app.use("/users", usersRoutes);
app.use("/notifications", notificationsRoutes);

// Só para testes (Postman/Newman): volta aos dados do seed
if (process.env.NODE_ENV !== "production") {
  app.post("/dev/reset", async (req, res) => {
    await reiniciarDados();
    await reiniciarLimites();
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

const iniciarServidor = async () => {
  try {
    await ligarMongoDB();
    await semearSeVazio();

    const servidor = http.createServer(app);
    iniciarRealtime(servidor);

    servidor.listen(PORT, () => {
      console.log(`API do CampusVoice a funcionar em http://localhost:${PORT}`);
    });

    // Notifica quando as votações abrem ou fecham com o passar do tempo
    iniciarVerificacaoDeVotacoes();
  } catch (erro) {
    console.error("Erro ao ligar ao MongoDB:", erro.message);
    process.exit(1);
  }
};

iniciarServidor();
