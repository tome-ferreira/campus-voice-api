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
- Dependências: só `express`, `cors` e `dotenv`. Não acrescentes outras sem necessidade real.
- Porta em `PORT` (por defeito 3001), origem da app em `CORS_ORIGIN` (por defeito `http://localhost:3000`). Scripts: `npm start`, `npm run dev` (`node --watch`), `npm test` (Newman).

## Estrutura

```
server.js              app, cors, json, monta as rotas, /dev/reset, 404/500, listen
data/types.js          modelos dos dados (criarUtilizador, criarSugestao, ...) e listas de valores; seed e rotas criam registos só por aqui
data/seed.js           dados iniciais (os mesmos da app antes da API)
data/db.js             arrays em memória (users, suggestions, comments, polls, suggestionVotes, pollVotes, sessions) + reset()
middleware/auth.js     Bearer token → req.user (401)
middleware/admin.js    exige role admin (403)
routes/                auth.js, me.js, suggestions.js, comments.js, polls.js, users.js
utils/format.js        datas, tempo relativo, plurais e labels (PT-PT)
utils/calculos.js      score, contagens, percentagens, estado da votação, cascatas
utils/validacao.js     regras de validação (as que estavam nos schemas zod da app)
utils/respostas.js     objetos prontos a mostrar (formatarSugestao, formatarVotacao, ...) com as flags can*
postman/               coleção v2.1 + environment
```

## Dados

- Em memória, semeados ao arrancar. Sem base de dados por agora.
- Votos guardados por utilizador (`suggestionVotes`, `pollVotes`); scores e contagens são sempre calculados a partir deles, nunca guardados.
- `admin@ipvc.pt` é a conta protegida (`isProtected: true`).

## Erros

- Sempre `{ message }` em PT-PT. Validação: `400 { message, errors: { campo: "mensagem" } }` (arrays: `campo.<índice>`).
- Códigos: `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409` (conflito de estado), `501` (`{ message: "Funcionalidade ainda não disponível" }`).

## Autenticação (mínima, de propósito)

- Só fazem login `ana.silva@ipvc.pt` e `admin@ipvc.pt` (`password123`, em texto simples no seed).
- Token UUID num objeto de sessões em memória; sem expiração.
- Registo, confirmação de email, reenvio de código, recuperação e alteração de password validam o body e respondem `501`.

## Fluxo de trabalho

- Depois de mudar a API: arrancar (`npm start`) e correr `npm test` (Newman). Todos os testes têm de passar.
- Qualquer endpoint ou campo novo entra em `API.md` e na coleção Postman (com testes).
