/* ---------- FORMATAÇÃO (PT-PT) ---------- */

const LOCALE = "pt-PT";
const FUSO = "Europe/Lisbon";

const formatoRelativo = new Intl.RelativeTimeFormat(LOCALE, { numeric: "always" });
const formatoData = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: FUSO
});

const UNIDADES = [
  { unidade: "year", segundos: 60 * 60 * 24 * 365 },
  { unidade: "month", segundos: 60 * 60 * 24 * 30 },
  { unidade: "week", segundos: 60 * 60 * 24 * 7 },
  { unidade: "day", segundos: 60 * 60 * 24 },
  { unidade: "hour", segundos: 60 * 60 },
  { unidade: "minute", segundos: 60 }
];

const capitalizar = (texto) => texto.charAt(0).toLocaleUpperCase(LOCALE) + texto.slice(1);

// "Há 15 minutos", "Há 2 horas", "Há 1 dia" (menos de um minuto: "Agora mesmo")
const tempoRelativo = (iso) => {
  const diferenca = (new Date(iso).getTime() - Date.now()) / 1000;
  if (Math.abs(diferenca) < 60) return "Agora mesmo";

  const escolhida = UNIDADES.find((u) => Math.abs(diferenca) >= u.segundos);
  const valor = Math.trunc(diferenca / escolhida.segundos);
  return capitalizar(formatoRelativo.format(valor, escolhida.unidade));
};

// "10/10/2026"
const formatarData = (iso) => formatoData.format(new Date(iso));

const plural = (n, singular, plural) => n + " " + (n === 1 ? singular : plural);

const comentariosLabel = (n) => plural(n, "comentário", "comentários");
const votosLabel = (n) => plural(n, "voto", "votos");
const respostasLabel = (n) => plural(n, "resposta", "respostas");
const notificacoesPorLerLabel = (n) =>
  n === 0 ? "Sem notificações por ler" : plural(n, "notificação por ler", "notificações por ler");

const nomeCompleto = (user) => user.firstName + " " + user.lastName;

const PAPEIS = { admin: "Admin", user: "Utilizador" };
const ESTADOS_SUGESTAO = { open: "Aberta", applied: "Aplicada" };
const ESTADOS_VOTACAO = { open: "Aberta", closed: "Fechada" };

module.exports = {
  tempoRelativo,
  formatarData,
  comentariosLabel,
  votosLabel,
  respostasLabel,
  notificacoesPorLerLabel,
  nomeCompleto,
  PAPEIS,
  ESTADOS_SUGESTAO,
  ESTADOS_VOTACAO
};
