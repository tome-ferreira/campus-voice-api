/* ---------- VALIDAÇÃO (as regras que estavam nos schemas zod da app) ---------- */

const DOMINIO_EMAIL = "@ipvc.pt";
const PASSWORD_MIN = 8;
const SUGESTAO_TITULO_MAX = 120;
const SUGESTAO_DESCRICAO_MAX = 1000;
const COMENTARIO_MAX = 500;
const VOTACAO_TITULO_MAX = 120;
const VOTACAO_DESCRICAO_MAX = 1000;
const OPCAO_MAX = 80;
const OPCOES_MIN = 2;
const OPCOES_MAX = 10;

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");

const dataValida = (valor) => typeof valor === "string" && valor !== "" && !Number.isNaN(new Date(valor).getTime());

const dataNoFuturo = (valor) => new Date(valor).getTime() > Date.now();

// Resposta 400 com os erros por campo (ou null se estiver tudo bem)
const erroValidacao = (res, errors) => {
  if (Object.keys(errors).length === 0) return null;
  return res.status(400).json({ message: "Verifica os campos assinalados.", errors });
};

const validarEmail = (valor, errors, campo = "email") => {
  const email = texto(valor);
  if (!email) errors[campo] = "Indica o teu email.";
  else if (!REGEX_EMAIL.test(email)) errors[campo] = "Indica um email válido.";
  return email.toLowerCase();
};

const validarEmailIpvc = (valor, errors) => {
  const email = validarEmail(valor, errors);
  if (!errors.email && !email.endsWith(DOMINIO_EMAIL)) {
    errors.email = "Apenas emails com domínio " + DOMINIO_EMAIL + " são permitidos.";
  }
  return email;
};

const validarNovaPassword = (valor, errors, campo) => {
  if (typeof valor !== "string" || valor.length < PASSWORD_MIN) {
    errors[campo] = "A password tem de ter pelo menos " + PASSWORD_MIN + " caracteres.";
  }
};

/* ---------- AUTENTICAÇÃO ---------- */

const validarLogin = (body) => {
  const errors = {};
  const email = validarEmail(body.email, errors);
  if (typeof body.password !== "string" || body.password === "") errors.password = "Indica a tua password.";
  return { errors, email };
};

const validarRegisto = (body) => {
  const errors = {};
  if (!texto(body.firstName)) errors.firstName = "Indica o teu nome.";
  if (!texto(body.lastName)) errors.lastName = "Indica o teu apelido.";
  validarEmailIpvc(body.email, errors);
  validarNovaPassword(body.password, errors, "password");
  if (!body.confirmPassword) errors.confirmPassword = "Confirma a tua password.";
  else if (body.confirmPassword !== body.password) errors.confirmPassword = "As passwords não coincidem.";
  return errors;
};

const validarCodigo = (body) => {
  const errors = {};
  if (!/^\d{6}$/.test(texto(body.code))) errors.code = "Insere o código de 6 dígitos.";
  return errors;
};

const validarRecuperacao = (body) => {
  const errors = {};
  const email = validarEmailIpvc(body.email, errors);
  return { errors, email };
};

const validarCodigoRecuperacao = (body) => {
  const errors = {};
  const email = validarEmailIpvc(body.email, errors);
  if (!/^\d{6}$/.test(texto(body.code))) errors.code = "Insere o código de 6 dígitos.";
  return { errors, email };
};

const validarRedefinirPassword = (body) => {
  const errors = {};
  const email = validarEmailIpvc(body.email, errors);
  if (!/^\d{6}$/.test(texto(body.code))) errors.code = "Insere o código de 6 dígitos.";
  validarNovaPassword(body.newPassword, errors, "newPassword");
  if (!body.confirmNewPassword) errors.confirmNewPassword = "Confirma a nova password.";
  else if (body.confirmNewPassword !== body.newPassword) errors.confirmNewPassword = "As passwords não coincidem.";
  return { errors, email };
};

const validarAlterarPassword = (body) => {
  const errors = {};
  if (!body.currentPassword) errors.currentPassword = "Indica a tua password atual.";
  if (!body.newPassword) errors.newPassword = "Indica a nova password.";
  else {
    validarNovaPassword(body.newPassword, errors, "newPassword");
    if (!errors.newPassword && body.newPassword === body.currentPassword) {
      errors.newPassword = "A nova password tem de ser diferente da atual.";
    }
  }
  if (!body.confirmNewPassword) errors.confirmNewPassword = "Confirma a nova password.";
  else if (body.confirmNewPassword !== body.newPassword) errors.confirmNewPassword = "As passwords não coincidem.";
  return errors;
};

/* ---------- PERFIL ---------- */

const validarPerfil = (body) => {
  const errors = {};
  const firstName = texto(body.firstName);
  const lastName = texto(body.lastName);
  if (!firstName) errors.firstName = "Indica o teu nome.";
  if (!lastName) errors.lastName = "Indica o teu apelido.";
  return { errors, dados: { firstName, lastName } };
};

/* ---------- SUGESTÕES E COMENTÁRIOS ---------- */

const validarSugestao = (body) => {
  const errors = {};
  const title = texto(body.title);
  const descricao = texto(body.body);
  if (!title) errors.title = "Indica um título.";
  else if (title.length > SUGESTAO_TITULO_MAX) {
    errors.title = "O título não pode ter mais de " + SUGESTAO_TITULO_MAX + " caracteres.";
  }
  if (descricao.length > SUGESTAO_DESCRICAO_MAX) {
    errors.body = "A descrição não pode ter mais de " + SUGESTAO_DESCRICAO_MAX + " caracteres.";
  }
  return { errors, dados: { title, body: descricao } };
};

const validarVotoSugestao = (body) => {
  const errors = {};
  if (!["up", "down", null].includes(body.value)) errors.value = "O voto tem de ser \"up\", \"down\" ou null.";
  return errors;
};

const validarComentario = (body) => {
  const errors = {};
  const corpo = texto(body.body);
  if (!corpo) errors.body = "Escreve um comentário.";
  else if (corpo.length > COMENTARIO_MAX) {
    errors.body = "O comentário não pode ter mais de " + COMENTARIO_MAX + " caracteres.";
  }
  return { errors, corpo };
};

/* ---------- VOTAÇÕES ---------- */

const validarVotacao = (body) => {
  const errors = {};
  const title = texto(body.title);
  const description = texto(body.description);

  if (!title) errors.title = "Indica um título.";
  else if (title.length > VOTACAO_TITULO_MAX) {
    errors.title = "O título não pode ter mais de " + VOTACAO_TITULO_MAX + " caracteres.";
  }

  if (!description) errors.description = "Indica uma descrição.";
  else if (description.length > VOTACAO_DESCRICAO_MAX) {
    errors.description = "A descrição não pode ter mais de " + VOTACAO_DESCRICAO_MAX + " caracteres.";
  }

  if (!body.openedAt) errors.openedAt = "Indica a data de abertura.";
  else if (!dataValida(body.openedAt)) errors.openedAt = "Indica uma data válida.";

  if (!body.closesAt) errors.closesAt = "Indica a data de fecho.";
  else if (!dataValida(body.closesAt)) errors.closesAt = "Indica uma data válida.";
  else if (!dataNoFuturo(body.closesAt)) errors.closesAt = "A data de fecho tem de ser no futuro.";
  else if (!errors.openedAt && new Date(body.closesAt) <= new Date(body.openedAt)) {
    errors.closesAt = "A data de fecho tem de ser depois da abertura.";
  }

  const opcoes = Array.isArray(body.options) ? body.options.map(texto) : [];
  if (opcoes.length < OPCOES_MIN) errors.options = "Indica pelo menos " + OPCOES_MIN + " opções.";
  else if (opcoes.length > OPCOES_MAX) errors.options = "Indica no máximo " + OPCOES_MAX + " opções.";

  // Erros de cada opção em "options.<índice>"
  const vistas = new Set();
  opcoes.forEach((label, i) => {
    const chave = label.toLocaleLowerCase("pt-PT");
    if (!label) errors["options." + i] = "Preenche esta opção ou remove-a.";
    else if (label.length > OPCAO_MAX) errors["options." + i] = "A opção não pode ter mais de " + OPCAO_MAX + " caracteres.";
    else if (vistas.has(chave)) errors["options." + i] = "Esta opção está repetida.";
    vistas.add(chave);
  });

  return {
    errors,
    dados: {
      title,
      description,
      openedAt: dataValida(body.openedAt) ? new Date(body.openedAt).toISOString() : null,
      closesAt: dataValida(body.closesAt) ? new Date(body.closesAt).toISOString() : null,
      options: opcoes
    }
  };
};

const validarReabertura = (body) => {
  const errors = {};
  if (!body.closesAt) errors.closesAt = "Indica a nova data de fecho.";
  else if (!dataValida(body.closesAt)) errors.closesAt = "Indica uma data válida.";
  else if (!dataNoFuturo(body.closesAt)) errors.closesAt = "A nova data de fecho tem de ser no futuro.";
  return errors;
};

module.exports = {
  erroValidacao,
  validarLogin,
  validarRegisto,
  validarCodigo,
  validarRecuperacao,
  validarCodigoRecuperacao,
  validarRedefinirPassword,
  validarAlterarPassword,
  validarPerfil,
  validarSugestao,
  validarVotoSugestao,
  validarComentario,
  validarVotacao,
  validarReabertura
};
