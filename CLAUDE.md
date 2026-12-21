# CampusVoice API — regras do projeto

API em Node.js + Express que serve a app `../campus-voice`. Contrato completo em `API.md`.

## A API é dona de toda a lógica

- Cálculos (score, `userVote`, `commentCount`, percentagens, `voteCount`, `totalVotes`, estado da votação), regras de negócio, cascatas, permissões e validação vivem **só aqui**.
- Toda a formatação para o ecrã também: datas e tempos relativos em PT-PT, labels (`createdAtLabel`, `commentCountLabel`, `statusLabel`, `roleLabel`, `closesAtLabel`, ...), saudação, textos de confirmação. Devolve o valor cru ao lado do formatado quando o cru for útil (`createdAt` + `createdAtLabel`).
- Cada item leva as flags `can*` calculadas para quem está a ver (`canVote`, `canComment`, `canDelete`, `canMarkApplied`, `canClose`, `canReopen`, `canChangeRole`, ...). O que não pode aparecer não é enviado (ex.: resultados de uma votação antes de o utilizador votar).
- Listas já ordenadas e filtradas (`sort`, `status`, `search`, `role` na query string); comentários em árvore (`replies`).
- **Voto secreto**: nenhum endpoint, nem de admin, revela quem votou em quê.
- Se a app precisar de um valor novo, acrescenta-o aqui (em `utils/respostas.js`) e documenta-o em `API.md`; a app não calcula.

## Estilo (segue o `../backend-example`)

- CommonJS (`require` / `module.exports`), `const`, handlers em arrow functions `(req, res) => {}`.
- Respostas com `res.json(...)` e `res.status(...).json(...)`; `204` com `res.status(204).end()`.
- Código simples, direto e académico: sem TypeScript, sem classes, sem camadas extra. Poucos comentários, em português, e separadores `/* ---------- SECÇÃO ---------- */`.
- Nomes internos em português (`sugestao`, `votacao`, `encontrarSugestao`); campos do JSON em inglês (são o contrato com a app).
- Dependências: `express`, `cors`, `dotenv`, `mongoose`, `bcrypt`, `socket.io`, `nodemailer` e `express-rate-limit`. Não acrescentes outras sem necessidade real.
- Porta em `PORT` (por defeito 3001), origem da app em `CORS_ORIGIN` (por defeito `http://localhost:3000`). Restantes variáveis em `.env.example`. Scripts: `npm start`, `npm run dev` (`node --watch`), `npm test` (Newman).

## Estrutura

```
server.js              app, trust proxy, cors, json, monta as rotas, /dev/reset, 404/500, liga à MongoDB, Socket.IO, listen
data/types.js          modelos dos dados (criarUtilizador, criarSugestao, ...) e listas de valores; seed e rotas criam registos só por aqui
data/seed.js           dados iniciais (os mesmos da app antes da API)
data/ligacao.js        ligação à MongoDB (MONGODB_URI_PROD se IS_PROD=true, senão MONGODB_URI_STAGING)
data/models.js         modelos Mongoose (User, Suggestion, Comment, Poll, SuggestionVote, PollVote, Session, Notification)
data/db.js             carregarDados, reiniciarDados (/dev/reset), semearSeVazio
middleware/auth.js     Bearer token → req.user (401)
middleware/admin.js    exige role admin (403)
middleware/limites.js  limites de pedidos (express-rate-limit) nas rotas de autenticação
routes/                auth.js, me.js, suggestions.js, comments.js, polls.js, users.js, notifications.js
realtime/              Socket.IO: autenticação por token, salas e eventos (comentários, votações, notificações)
utils/format.js        datas, tempo relativo, plurais e labels (PT-PT)
utils/calculos.js      score, contagens, percentagens, estado da votação, cascatas
utils/validacao.js     regras de validação (as que estavam nos schemas zod da app)
utils/respostas.js     objetos prontos a mostrar (formatarSugestao, formatarVotacao, ...) com as flags can*
utils/email.js         envio de emails (Nodemailer/SMTP; SMTP_DISABLED=true escreve os códigos no log)
utils/notificacoes.js  criação de notificações e verificação periódica das votações
postman/               coleção v2.1 + environment
```

## Dados

- MongoDB (Atlas) com Mongoose; bases de staging e produção separadas. Semeados só se a coleção `users` estiver vazia.
- Votos guardados por utilizador (`suggestionVotes`, `pollVotes`); scores e contagens são sempre calculados a partir deles, nunca guardados.
- `admin@ipvc.pt` é a conta protegida (`isProtected: true`).

## Erros

- Sempre `{ message }` em PT-PT. Validação: `400 { message, errors: { campo: "mensagem" } }` (arrays: `campo.<índice>`).
- Códigos: `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409` (conflito de estado), `501` (`{ message: "Funcionalidade ainda não disponível" }`).

## Autenticação (mínima, de propósito)

- Passwords guardadas com bcrypt. No seed, `ana.silva@ipvc.pt` e `admin@ipvc.pt` têm `password123`; os restantes `password`.
- Token UUID guardado na coleção `sessions`; sem expiração, termina no logout.
- Registo, confirmação de email, reenvio de código e recuperação de password estão implementados (desligáveis com `EMAIL_CONFIRMATION_DISABLED=true`, anunciado em `GET /auth/options`); a alteração de password (`PUT /me/password`) responde `501`.

## Fluxo de trabalho

- Depois de mudar a API: arrancar (`npm start`, com a base de staging e `SMTP_DISABLED=true`) e correr `npm test` (Newman). Todos os testes têm de passar.
- Deploy no Render: `NODE_ENV=production` (desliga o `/dev/reset`), `IS_PROD=true`, `CORS_ORIGIN` com o URL exato da app, `SMTP_DISABLED=true` e `EMAIL_CONFIRMATION_DISABLED=true` (o plano gratuito bloqueia SMTP: contas confirmadas ao criar, sem recuperação de password; a app lê `GET /auth/options`; ver README).
- Qualquer endpoint ou campo novo entra em `API.md` e na coleção Postman (com testes).
