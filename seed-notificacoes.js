require("dotenv").config();
const mongoose = require("mongoose");
const { ligarMongoDB, semearNotificacoesSeVazio } = require("./data/db");

/* ---------- SEED DAS NOTIFICAÇÕES ---------- */

// Junta as notificações de exemplo a uma base de dados que já tem dados, sem apagar nada
const semear = async () => {
  try {
    await ligarMongoDB();
    const inseridas = await semearNotificacoesSeVazio();
    console.log(inseridas ? `Notificações inseridas: ${inseridas}.` : "Já existem notificações: nada foi alterado.");
  } catch (erro) {
    console.error("Erro ao semear as notificações:", erro);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

semear();
