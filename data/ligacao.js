const mongoose = require("mongoose");

async function ligarMongoDB() {
  const producao = process.env.IS_PROD === "true";
  const variavel = producao ? "MONGODB_URI_PROD" : "MONGODB_URI_STAGING";
  const uri = process.env[variavel];

  if (!uri) {
    throw new Error(`${variavel} não está definido no ficheiro .env`);
  }

  await mongoose.connect(uri);
  console.log(`Ligação ao MongoDB (${producao ? "produção" : "staging"}) estabelecida com sucesso.`);
}

module.exports = ligarMongoDB;
