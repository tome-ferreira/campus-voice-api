const mongoose = require("mongoose");

async function ligarMongoDB() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI não está definido no ficheiro .env");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Ligação ao MongoDB estabelecida com sucesso.");
}

module.exports = ligarMongoDB;
