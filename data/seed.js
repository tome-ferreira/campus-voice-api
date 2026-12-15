const bcrypt = require("bcrypt");
const {
  criarUtilizador,
  criarSugestao,
  criarComentario,
  criarVotacao,
  criarVotoSugestao,
  criarVotoVotacao,
  criarNotificacao
} = require("./types");

/* ---------- SEED (os mesmos dados que a app tinha em mocks/) ---------- */

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

const DEFAULT_PASSWORD = bcrypt.hashSync("password", 10);

const minutosAtras = (n) => new Date(Date.now() - n * MINUTO).toISOString();
const horasAtras = (n) => new Date(Date.now() - n * HORA).toISOString();
const diasAtras = (n) => new Date(Date.now() - n * DIA).toISOString();
const diasDaqui = (n) => new Date(Date.now() + n * DIA).toISOString();

// idsUtilizadores(3, 6) -> ["u3", "u4", "u5", "u6"]
const idsUtilizadores = (de, ate) => {
  const ids = [];
  for (let i = de; i <= ate; i++) ids.push("u" + i);
  return ids;
};

const utilizador = (id, firstName, lastName, email, extra = {}) =>
  criarUtilizador({ id, firstName, lastName, email, emailVerified: true, password: DEFAULT_PASSWORD, ...extra });

// Passwords em texto no seed; convertidas para bcrypt antes de serem guardadas. A password padrão é "password".
const criarUsers = () => [
  utilizador("a1", "Administração", "ESTG", "admin@ipvc.pt", {
    password: bcrypt.hashSync("password123", 10),
    role: "admin",
    isProtected: true
  }),
  utilizador("a2", "Helena", "Brito", "helena.brito@ipvc.pt", { role: "admin" }),
  utilizador("u1", "Ana", "Silva", "ana.silva@ipvc.pt", { password: bcrypt.hashSync("password123", 10) }),
  utilizador("u2", "Rita", "Costa", "rita.costa@ipvc.pt"),
  utilizador("u3", "João", "Pereira", "joao.pereira@ipvc.pt"),
  utilizador("u4", "Pedro", "Martins", "pedro.martins@ipvc.pt"),
  utilizador("u5", "Inês", "Fernandes", "ines.fernandes@ipvc.pt"),
  utilizador("u6", "Miguel", "Sousa", "miguel.sousa@ipvc.pt"),
  utilizador("u7", "Beatriz", "Rodrigues", "beatriz.rodrigues@ipvc.pt"),
  utilizador("u8", "Carlos", "Gomes", "carlos.gomes@ipvc.pt"),
  utilizador("u9", "Sofia", "Lopes", "sofia.lopes@ipvc.pt"),
  utilizador("u10", "Rui", "Almeida", "rui.almeida@ipvc.pt"),
  utilizador("u11", "Diana", "Ribeiro", "diana.ribeiro@ipvc.pt"),
  utilizador("u12", "Tiago", "Carvalho", "tiago.carvalho@ipvc.pt"),
  utilizador("u13", "Marta", "Oliveira", "marta.oliveira@ipvc.pt"),
  utilizador("u14", "Joana", "Teixeira", "joana.teixeira@ipvc.pt"),
  utilizador("u15", "Luís", "Moreira", "luis.moreira@ipvc.pt")
];

const criarSuggestions = () => [
  {
    id: "s1",
    title: "Mobiliário de jardim",
    body:
      "O espaço verde em frente ao bloco principal é muito usado nos intervalos e à hora de almoço, mas não tem onde nos sentarmos. " +
      "Proponho a instalação de mesas e bancos de jardim, de preferência com alguma sombra, para que possamos almoçar, estudar ou simplesmente descansar ao ar livre. " +
      "Nos dias de sol o relvado enche-se de pessoas sentadas no chão, o que mostra bem que há procura. " +
      "Seria também uma forma de aproveitar melhor um espaço que já existe e tornar o campus mais acolhedor para quem cá passa o dia inteiro.",
    authorId: "u2",
    createdAt: horasAtras(2)
  },
  {
    id: "s2",
    title: "Wi-Fi na biblioteca",
    body:
      "A rede Wi-Fi na biblioteca está constantemente a falhar, sobretudo no piso de cima e nas horas de maior movimento. " +
      "Em época de exames é praticamente impossível aceder à plataforma de e-learning ou descarregar materiais. " +
      "Sugiro que se reforce o número de pontos de acesso e que se reveja a largura de banda disponível neste edifício.",
    authorId: "u3",
    createdAt: minutosAtras(15)
  },
  {
    id: "s3",
    title: "Mais tomadas nas salas de aula",
    body:
      "Muitas salas têm apenas duas ou três tomadas, quase sempre longe das mesas. Com cada vez mais aulas a exigir portátil, " +
      "seria importante instalar calhas com tomadas ao longo das filas ou, pelo menos, extensões fixas.",
    authorId: "u6",
    createdAt: diasAtras(1)
  },
  {
    id: "s4",
    title: "Bebedouros de água filtrada",
    body:
      "Proponho a instalação de bebedouros de água filtrada em cada bloco, com torneira para encher garrafas reutilizáveis. " +
      "Ajudava a reduzir o consumo de garrafas de plástico no campus.",
    authorId: "u7",
    createdAt: diasAtras(6),
    status: "applied",
    appliedAt: diasAtras(1)
  },
  {
    id: "s5",
    title: "Horário alargado do bar",
    body:
      "O bar fecha às 18h, mas há aulas até às 23h para os estudantes em regime pós-laboral. " +
      "Seria útil prolongar o horário, nem que fosse com uma oferta mais reduzida.",
    authorId: "u10",
    createdAt: diasAtras(3)
  },
  {
    id: "s6",
    title: "Estacionamento coberto para bicicletas",
    body:
      "Cada vez mais pessoas vêm de bicicleta para a escola, mas o único suporte que existe está ao ar livre e já não chega para todas. " +
      "Um parque coberto e com mais lugares incentivava a mobilidade sustentável.",
    authorId: "u12",
    createdAt: horasAtras(5)
  },
  {
    id: "s7",
    title: "Micro-ondas na cantina",
    body:
      "Quem traz comida de casa tem apenas dois micro-ondas disponíveis, o que gera filas enormes à hora de almoço. " +
      "Seria ótimo ter pelo menos mais dois.",
    authorId: "u1",
    createdAt: diasAtras(2)
  },
  {
    id: "s8",
    title: "Sinalização das salas no bloco B",
    body:
      "A numeração das salas no bloco B é confusa e quem chega pela primeira vez perde-se com facilidade. " +
      "Uma planta à entrada e placas nos corredores resolviam o problema.",
    authorId: "u1",
    createdAt: diasAtras(4)
  }
].map(criarSugestao);

const votosSugestao = (suggestionId, up, down = []) => [
  ...up.map((userId) => criarVotoSugestao({ userId, suggestionId, value: "up" })),
  ...down.map((userId) => criarVotoSugestao({ userId, suggestionId, value: "down" }))
];

const criarSuggestionVotes = () => [
  ...votosSugestao("s1", idsUtilizadores(2, 15)),
  ...votosSugestao("s2", ["u1", ...idsUtilizadores(3, 12)], ["u13"]),
  ...votosSugestao("s3", idsUtilizadores(4, 11), ["u14"]),
  ...votosSugestao("s4", idsUtilizadores(5, 10)),
  ...votosSugestao("s5", ["u1", "u2", "u3", "u4", "u11"]),
  ...votosSugestao("s6", ["u12", "u13", "u14"]),
  ...votosSugestao("s7", ["u1", "u8"]),
  ...votosSugestao("s8", ["u3"], ["u4", "u5", "u6"])
];

// [id, suggestionId, parentId, authorId, body, createdAt]
const comentario = (id, suggestionId, parentId, authorId, body, createdAt) =>
  criarComentario({ id, suggestionId, parentId, authorId, body, createdAt });

const criarComments = () => [
  // "Mobiliário de jardim": 21 comentários no total
  comentario("c1", "s1", null, "u4", "Concordo totalmente! No verão é impossível estar lá fora sem ter onde nos sentarmos.", minutosAtras(110)),
  comentario("c2", "s1", "c1", "u5", "E se tivessem guarda-sóis melhor ainda.", minutosAtras(100)),
  comentario("c3", "s1", "c2", "u4", "Ou árvores, que dão sombra e não se estragam com o vento.", minutosAtras(95)),
  comentario("c4", "s1", "c3", "u6", "As árvores demoram anos a crescer, os guarda-sóis eram uma solução mais rápida.", minutosAtras(90)),
  comentario("c5", "s1", "c4", "u5", "Pode fazer-se as duas coisas: guarda-sóis agora e árvores a pensar no futuro.", minutosAtras(85)),
  comentario("c6", "s1", "c1", "u7", "Também acho, e com tomadas para carregar o portátil seria perfeito.", minutosAtras(80)),
  comentario("c7", "s1", null, "u8", "Boa ideia, mas é preciso pensar na manutenção. As mesas de madeira estragam-se depressa com a chuva.", minutosAtras(75)),
  comentario("c8", "s1", "c7", "u9", "Há mobiliário de exterior em alumínio que aguenta bem o tempo.", minutosAtras(70)),
  comentario("c9", "s1", "c7", "u2", "Sim, a ideia seria usar materiais próprios para o exterior.", minutosAtras(65)),
  comentario("c10", "s1", "c9", "u8", "Assim já faz mais sentido, conta com o meu voto.", minutosAtras(60)),
  comentario("c11", "s1", null, "u10", "Era ótimo para quem almoça marmita e não arranja lugar na cantina.", minutosAtras(55)),
  comentario("c12", "s1", null, "u11", "Podia ser um projeto da associação de estudantes em conjunto com a Direção.", minutosAtras(50)),
  comentario("c13", "s1", "c12", "u3", "A AE já falou disto numa reunião no ano passado, vale a pena insistir.", minutosAtras(45)),
  comentario("c14", "s1", null, "u12", "Não esquecer as pessoas com mobilidade reduzida: as mesas têm de ser acessíveis.", minutosAtras(40)),
  comentario("c15", "s1", "c14", "u2", "Muito bem lembrado, vou acrescentar isso à proposta.", minutosAtras(35)),
  comentario("c16", "s1", null, "u13", "Apoio! Ficava um espaço muito mais agradável.", minutosAtras(30)),
  comentario("c17", "s1", null, "u14", "E umas papeleiras de reciclagem ao lado das mesas, para não ficar lixo no relvado.", minutosAtras(25)),
  comentario("c18", "s1", "c17", "u15", "Concordo, hoje em dia não há nenhuma naquela zona.", minutosAtras(20)),
  comentario("c19", "s1", "c17", "u9", "Sim, e com separação de resíduos.", minutosAtras(18)),
  comentario("c20", "s1", null, "u6", "Quanto custaria algo assim? Seria bom ter uma estimativa.", minutosAtras(12)),
  comentario("c21", "s1", null, "u15", "Votado! Espero que avance antes da primavera.", minutosAtras(5)),
  // "Wi-Fi na biblioteca"
  comentario("c22", "s2", null, "u5", "No piso 1 então nem se fala, é preciso ir para o corredor para ter rede.", minutosAtras(12)),
  comentario("c23", "s2", "c22", "u3", "Exatamente, é lá que acontece mais.", minutosAtras(10)),
  comentario("c24", "s2", null, "u13", "Já reportei aos serviços informáticos, mas ainda não houve resposta.", minutosAtras(8)),
  comentario("c25", "s3", null, "u14", "Nas salas do bloco C há muito poucas, concordo.", horasAtras(20)),
  comentario("c26", "s3", null, "u4", "Pelo menos uma por mesa resolvia.", horasAtras(18)),
  // "Bebedouros de água filtrada" (já aplicada)
  comentario("c29", "s4", null, "u9", "Excelente ideia, uso sempre garrafa reutilizável.", diasAtras(5)),
  comentario("c30", "s4", "c29", "u7", "Obrigada pelo apoio! Seria ótimo começar pelo bloco A.", diasAtras(4)),
  comentario("c27", "s5", null, "u11", "Faz muita falta para quem está no pós-laboral.", diasAtras(2)),
  comentario("c28", "s7", null, "u8", "As filas à hora de almoço são enormes, apoio.", diasAtras(1))
];

const criarPolls = () => [
  {
    id: "p1",
    title: "Horário da biblioteca na época de exames",
    description:
      "A Direção da ESTG pretende ajustar o funcionamento da biblioteca durante a próxima época de exames. " +
      "Escolhe a opção que melhor responde às tuas necessidades. O resultado será tido em conta na decisão final.",
    openedAt: diasAtras(10),
    closesAt: diasDaqui(3),
    options: [
      { id: "p1o1", label: "Abrir até à meia-noite" },
      { id: "p1o2", label: "Abrir também ao fim de semana" },
      { id: "p1o3", label: "Manter o horário atual" }
    ]
  },
  {
    id: "p2",
    title: "Novo espaço no bloco C",
    description:
      "Com a conclusão das obras no bloco C, fica disponível uma sala ampla no rés-do-chão. " +
      "A Direção quer saber como preferes que esse espaço seja utilizado.",
    openedAt: diasAtras(2),
    closesAt: diasDaqui(12),
    options: [
      { id: "p2o1", label: "Sala de estudo silenciosa" },
      { id: "p2o2", label: "Espaço de trabalho em grupo" },
      { id: "p2o3", label: "Zona de descanso" }
    ]
  },
  {
    id: "p3",
    title: "Data da Semana Académica",
    description:
      "A Direção, em conjunto com a Associação de Estudantes, pediu à comunidade que escolhesse a data da próxima Semana Académica.",
    openedAt: diasAtras(40),
    closesAt: diasAtras(10),
    options: [
      { id: "p3o1", label: "Primeira semana de maio" },
      { id: "p3o2", label: "Última semana de abril" },
      { id: "p3o3", label: "Segunda semana de maio" }
    ]
  }
].map(criarVotacao);

const votosVotacao = (pollId, porOpcao) => {
  const votos = [];
  for (const optionId in porOpcao) {
    for (const userId of porOpcao[optionId]) votos.push(criarVotoVotacao({ userId, pollId, optionId }));
  }
  return votos;
};

// Votos secretos: nunca saem da API, só as contagens.
const criarPollVotes = () => [
  ...votosVotacao("p1", { p1o1: idsUtilizadores(2, 10), p1o2: idsUtilizadores(11, 13), p1o3: idsUtilizadores(14, 15) }),
  ...votosVotacao("p2", { p2o1: idsUtilizadores(3, 7), p2o2: idsUtilizadores(8, 11), p2o3: ["u12"] }),
  ...votosVotacao("p3", { p3o1: ["u1", ...idsUtilizadores(2, 7)], p3o2: idsUtilizadores(8, 11), p3o3: idsUtilizadores(12, 13) })
];

// Notificações já recebidas pela Ana e pela Rita, coerentes com os comentários, votos e votações acima
const notificacao = (id, userId, type, extra, createdAt, lida = false) =>
  criarNotificacao({ id, userId, type, ...extra, createdAt, readAt: lida ? createdAt : null });

const criarNotifications = () => [
  notificacao("n1", "u1", "poll_closed", { title: "Data da Semana Académica", pollId: "p3" }, diasAtras(10), true),
  notificacao("n2", "u1", "score_negative", { title: "Sinalização das salas no bloco B", suggestionId: "s8" }, diasAtras(3), true),
  notificacao("n3", "u1", "poll_opened", { title: "Novo espaço no bloco C", pollId: "p2" }, diasAtras(2)),
  notificacao("n4", "u1", "comment", { title: "Micro-ondas na cantina", actorName: "Carlos Gomes", suggestionId: "s7" }, diasAtras(1)),
  notificacao("n5", "u2", "poll_opened", { title: "Novo espaço no bloco C", pollId: "p2" }, diasAtras(2)),
  notificacao("n6", "u2", "comment", { title: "Mobiliário de jardim", actorName: "Pedro Martins", suggestionId: "s1" }, minutosAtras(110), true),
  notificacao("n7", "u2", "reply", { title: "Mobiliário de jardim", actorName: "Carlos Gomes", suggestionId: "s1" }, minutosAtras(60))
];

const criarSeed = () => ({
  users: criarUsers(),
  suggestions: criarSuggestions(),
  comments: criarComments(),
  polls: criarPolls(),
  suggestionVotes: criarSuggestionVotes(),
  pollVotes: criarPollVotes(),
  notifications: criarNotifications()
});

module.exports = { criarSeed, criarNotifications };
