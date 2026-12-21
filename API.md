# API do CampusVoice

API em Node.js + Express que serve a app `campus-voice`. É **dona de toda a lógica**: cálculos (scores, contagens, percentagens), regras de negócio, validação, permissões e textos formatados em PT-PT. A app limita-se a mostrar o que recebe.

## Arrancar

```bash
npm install
cp .env.example .env     # PORT=3001, CORS_ORIGIN=http://localhost:3000
npm start                # ou: npm run dev (reinicia ao gravar, node --watch)
```

A API fica em `http://localhost:3001`. Utilizar o MongoDB através do Mongoose. Copia `.env.example` para `.env` e configura `MONGODB_URI_STAGING` e `MONGODB_URI_PROD` com as ligações às bases de dados (por exemplo, `mongodb://127.0.0.1:27017/campus-voice` para MongoDB local); `IS_PROD=true` usa a de produção e `IS_PROD=false` a de staging. Para enviar códigos de confirmação e recuperação, configura também `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` e `MAIL_FROM` com os dados do teu fornecedor de email. Com Gmail, usa uma palavra-passe de aplicação em `SMTP_PASS`, não uses a palavra-passe normal da conta. Com `SMTP_DISABLED=true` não é enviado nenhum email: os códigos aparecem no log da API (útil em desenvolvimento e nos testes). Com `EMAIL_CONFIRMATION_DISABLED=true` (servidor sem envio de emails, ex.: plano gratuito do Render) as contas são criadas já confirmadas, o login não exige confirmação e a recuperação de password fica indisponível (ver `GET /auth/options`). No primeiro arranque, os dados de exemplo são inseridos se a coleção `users` estiver vazia. Os dados permanecem após reiniciar a API; `POST /dev/reset` apaga os dados das coleções da API e volta a inserir o seed (apenas fora de `NODE_ENV=production`).

Numa base de dados que já tem dados (criada antes das notificações), `npm run seed:notificacoes` junta as notificações de exemplo da Ana e da Rita sem apagar nem alterar mais nada: só atua se a coleção `notifications` estiver vazia e só para utilizadores que existam.

Testes: com o MongoDB e a API a correr com `SMTP_DISABLED=true` e `EMAIL_CONFIRMATION_DISABLED=false`, `npm test` (corre a coleção Postman com Newman). A coleção chama `POST /dev/reset`, que também repõe os limites de pedidos, por isso pode ser repetida.


## Utilizadores de exemplo

Contas principais para testar:

| Email | Password | Papel |
|---|---|---|
| `ana.silva@ipvc.pt` | `password123` | utilizador comum |
| `admin@ipvc.pt` | `password123` | admin (conta protegida, `isProtected: true`) |

Os restantes utilizadores do seed (`u2`…`u15` e `helena.brito@ipvc.pt`, admin) são autores e votantes e entram com a password `password`. As passwords são guardadas com bcrypt.

## Token

1. `POST /auth/login` devolve `{ token, user }`.
2. As rotas protegidas recebem `Authorization: Bearer <token>`.
3. O token é um UUID guardado na coleção `sessions` do MongoDB (`token → id do utilizador`). Não expira; deixa de valer com `POST /auth/logout`, quando o utilizador é apagado ou quando os dados são repostos em `/dev/reset`.

Níveis de acesso usados abaixo: **nenhuma**, **utilizador** (qualquer sessão válida), **admin** (sessão com `role: "admin"`).

## Formato dos erros

Todos os erros têm uma `message` em PT-PT. Os erros de validação (`400`) trazem também `errors`, com uma mensagem por campo:

```json
{
  "message": "Verifica os campos assinalados.",
  "errors": {
    "title": "Indica um título.",
    "options.1": "Esta opção está repetida."
  }
}
```

Nos arrays, os erros de cada elemento usam a chave `campo.<índice>` (ex.: `options.1`).

| Código | Quando |
|---|---|
| `200` | OK |
| `201` | Criado |
| `204` | OK sem corpo (logout, apagar sugestão/utilizador, reset) |
| `400` | Validação (`errors` por campo) ou JSON inválido |
| `401` | Sem token, token inválido, credenciais erradas |
| `403` | Sem permissão (não é admin, admin a participar, conta protegida/própria) |
| `404` | Recurso ou rota inexistente |
| `409` | Conflito de estado (sugestão aplicada, votação fechada/aberta) |
| `429` | Demasiadas tentativas de login (5 falhas por minuto) |
| `501` | Funcionalidade ainda não disponível |

## Objetos devolvidos

Os valores crus vêm ao lado dos formatados (`createdAt` + `createdAtLabel`) e cada item traz flags `can*` calculadas para quem está a ver.

### Utilizador (`/auth/me`, `PATCH /me`, `login.user`)
```json
{
  "id": "u1", "firstName": "Ana", "lastName": "Silva", "name": "Ana Silva",
  "email": "ana.silva@ipvc.pt", "role": "user", "roleLabel": "Utilizador",
  "isProtected": false, "greeting": "Olá Ana"
}
```
Na lista de administração (`GET /users`) vem sem `greeting` e com `isCurrentUser`, `emailVerified`, `canChangeRole`, `canDelete` e `lockReason` (`"Conta protegida"`, `"Não podes alterar a tua própria conta"` ou `null`). O `verificationCode` nunca é devolvido pela API.

### Sugestão
```json
{
  "id": "s1", "title": "Mobiliário de jardim", "body": "…",
  "author": { "id": "u2", "name": "Rita Costa", "firstName": "Rita" },
  "status": "open", "statusLabel": "Aberta",
  "createdAt": "2026-11-11T15:22:16.525Z", "createdAtLabel": "Há 2 horas",
  "appliedAt": null, "appliedAtLabel": null,
  "score": 14, "scoreLabel": "14", "userVote": null,
  "commentCount": 21, "commentCountLabel": "21 comentários",
  "canVote": true, "canComment": true, "canMarkApplied": false, "canDelete": false,
  "votesDisabledReason": null, "deleteConfirmText": null
}
```
- `userVote`: `"up"`, `"down"` ou `null` (voto de quem está a ver).
- `appliedAtLabel`: `"Aplicada em 10/11/2026"`.
- `votesDisabledReason`: `"Esta sugestão já foi aplicada"` para utilizadores numa sugestão aplicada.
- `deleteConfirmText` (só admin): `"Vão ser apagados também os 21 comentários e todos os votos desta sugestão. Esta ação não pode ser desfeita."`

### Secção de comentários
```json
{
  "suggestionId": "s1", "commentCount": 21, "commentCountLabel": "21 comentários",
  "canComment": true, "closedNotice": null,
  "comments": [
    {
      "id": "c1", "body": "Concordo totalmente! …",
      "author": { "id": "u4", "name": "Pedro Martins", "firstName": "Pedro" },
      "createdAt": "…", "createdAtLabel": "Há 1 hora",
      "canReply": true, "canDelete": false, "deleteConfirmText": null,
      "replies": [ { "id": "c2", "…": "…", "replies": [] } ]
    }
  ]
}
```
Comentários de topo do mais recente para o mais antigo e respostas por ordem cronológica. `closedNotice` = `"Esta sugestão foi aplicada e já não aceita comentários."` (utilizador, sugestão aplicada). `deleteConfirmText` (só admin) indica quantas respostas vão ser apagadas.

### Votação
```json
{
  "id": "p1", "title": "…", "description": "…",
  "openedAt": "…", "openedAtLabel": "Abriu: 01/11/2026",
  "closesAt": "…", "closesAtLabel": "Fecha: 14/11/2026",
  "status": "open", "statusLabel": "Aberta",
  "userOptionId": "p1o2", "hasVoted": true, "resultsVisible": true,
  "options": [
    { "id": "p1o1", "label": "Abrir até à meia-noite", "percentage": 60, "percentageLabel": "60%" }
  ],
  "canVote": true, "canClose": false, "canReopen": false
}
```
- `openedAtLabel` diz `"Abre: …"` se ainda não abriu; `closesAtLabel` diz `"Fechou: …"` se já fechou.
- `status` é derivado de `closesAt` (`agora >= closesAt` → `closed`).
- **Resultados**: o utilizador só os recebe depois de votar ou com a votação fechada (`resultsVisible`); antes disso as opções vêm só com `id` e `label`.
- **Admin** recebe sempre os resultados e ainda `voteCount`, `voteCountLabel` (`"9 votos"`) e `isLeading` por opção, mais `totalVotes` e `totalVotesLabel`.
- **Voto secreto**: nenhuma resposta diz quem votou em quê.

### Notificação

```json
{
  "id": "n_mxonltya9e3gu",
  "type": "comment",
  "title": "Novo comentário",
  "message": "Rita Costa comentou a tua sugestão «Micro-ondas na cantina».",
  "createdAt": "2026-12-15T12:04:25.186Z",
  "createdAtLabel": "Há 5 minutos",
  "isRead": false,
  "target": { "type": "suggestion", "id": "s7" }
}
```

- `title` é um título curto (para o alerta) e `message` o texto completo, ambos em PT-PT.
- `target` diz para onde a notificação leva: `{ type: "suggestion" | "poll", id }`, ou `null` (mudança de papel, sugestão apagada, ou sugestão/votação que entretanto deixou de existir).
- Os títulos das sugestões e votações e o nome de quem fez a ação são guardados no momento da notificação.

## Endpoints

### Auth

| Método | URL | Auth | Body | Resposta |
|---|---|---|---|---|
| GET | `/auth/options` | nenhuma | – | `200 { requiresEmailConfirmation, canRecoverPassword }` |
| POST | `/auth/login` | nenhuma | `{ email, password }` | `200 { token, user }` |
| POST | `/auth/logout` | utilizador | – | `204` |
| GET | `/auth/me` | utilizador | – | `200` utilizador (com `greeting`) |
| POST | `/auth/register` | nenhuma | `{ firstName, lastName, email, password, confirmPassword }` | `201 { message, requiresEmailConfirmation }` |
| POST | `/auth/confirm-email` | nenhuma | `{ code }` | `200 { message }` |
| POST | `/auth/resend-code` | nenhuma | `{ email }` | `200 { message }` |
| POST | `/auth/forgot-password` | nenhuma | `{ email }` | `200 { message }` |
| POST | `/auth/verify-reset-code` | nenhuma | `{ email, code }` | `200 { message }` |
| POST | `/auth/reset-password` | nenhuma | `{ email, code, newPassword, confirmNewPassword }` | `200 { message }` |

- Opções: `GET /auth/options` diz à app que fluxos dependentes de email existem neste servidor. Ambos `true` normalmente; ambos `false` com `EMAIL_CONFIRMATION_DISABLED=true`. A app usa-os para decidir se mostra a página do código depois do registo e o link de recuperação de password.
- Login: `400` (`email`: "Indica o teu email." / "Indica um email válido."; `password`: "Indica a tua password."), `401` "Email ou password incorretos." (a mesma resposta para email inexistente e password errada, para não revelar se a conta existe), `401` "Conta não confirmada, tens de confirmar o teu email." (só com a password certa e com a confirmação ativa), `429` após 5 falhas no mesmo minuto.
- Registo: cria a conta por confirmar e envia por email um código de 6 dígitos; responde `{ message, requiresEmailConfirmation: true }`. Só se faz login depois de confirmar. Com `EMAIL_CONFIRMATION_DISABLED=true` cria a conta já confirmada, não envia email e responde `{ message: "Conta criada. Já podes iniciar sessão.", requiresEmailConfirmation: false }`. `400` (validação), `409` (email já registado).
- Sem emails (`EMAIL_CONFIRMATION_DISABLED=true`): `confirm-email` e `resend-code` respondem `409` "A confirmação de email não está ativa: as contas ficam confirmadas ao serem criadas."; `forgot-password`, `verify-reset-code` e `reset-password` respondem `501` "A recuperação de password não está disponível de momento."
- Confirmar email: `400` com `errors.code` para código inválido ou expirado; `429` após 2 tentativas em 5 minutos.
- Reenviar código: gera e envia um código novo a uma conta por confirmar; `404` se não houver conta por confirmar com esse email; `429` após 2 pedidos em 5 minutos.
- Recuperar password: `POST /auth/forgot-password` envia por email um código de 6 dígitos válido durante 10 minutos. Limite de 3 pedidos por 15 minutos.
- Validar código: `POST /auth/verify-reset-code` verifica o email e o código antes da app avançar para a página de nova password. Responde `400` para código inválido ou expirado.
- Redefinir password: `POST /auth/reset-password` recebe o email, o código já validado e a nova password com confirmação. O código é de utilização única. Ao redefinir a password, todas as sessões da conta são terminadas. Responde `400` para código inválido ou expirado e limita a 5 tentativas por 15 minutos.
- `PUT /me/password` ainda responde `501`, mas **valida primeiro o body** (`400` com `errors`).

### Perfil (`/me`)

| Método | URL | Auth | Body | Resposta |
|---|---|---|---|---|
| PATCH | `/me` | utilizador | `{ firstName, lastName }` | `200` utilizador |
| GET | `/me/suggestions` | utilizador | – | `200` sugestões do próprio, mais recentes primeiro |
| PUT | `/me/password` | utilizador | `{ currentPassword, newPassword, confirmNewPassword }` | `501` |

Erros: `400` (nome/apelido vazios; password: atual em falta, nova < 8 ou igual à atual, confirmação diferente), `401`.

### Sugestões

| Método | URL | Auth | Body / Query | Resposta |
|---|---|---|---|---|
| GET | `/suggestions` | utilizador | `?sort=popular\|recent` (popular) `&status=open\|applied\|all` (all) | `200` lista |
| GET | `/suggestions/:id` | utilizador | – | `200` sugestão |
| POST | `/suggestions` | utilizador (role user) | `{ title, body }` | `201` sugestão |
| POST | `/suggestions/:id/vote` | utilizador (role user) | `{ value: "up" \| "down" \| null }` | `200` sugestão atualizada |
| POST | `/suggestions/:id/apply` | admin | – | `200` sugestão atualizada |
| DELETE | `/suggestions/:id` | admin | – | `204` |

- `popular`: score descendente (empate: mais recente). `recent`: data descendente.
- `value: null` remove o voto; votar outra vez substitui o voto anterior.
- Erros: `400` (sort/status inválidos; `title` obrigatório e ≤ 120; `body` ≤ 1000; `value` inválido), `401`, `403` (admin a publicar/votar; utilizador a aplicar/apagar), `404`, `409` (votar numa aplicada; aplicar uma já aplicada).

Exemplo — `POST /suggestions/s1/vote` com `{ "value": "up" }` → `200` com `"score": 15, "userVote": "up"`.

### Comentários

| Método | URL | Auth | Body | Resposta |
|---|---|---|---|---|
| GET | `/suggestions/:id/comments` | utilizador | – | `200` secção de comentários |
| POST | `/suggestions/:id/comments` | utilizador (role user) | `{ body, parentId? }` | `201 { commentId, …secção }` |
| DELETE | `/comments/:id` | admin | – | `200` secção atualizada |

- As escritas devolvem a secção inteira já atualizada (árvore e `commentCount`), para a app substituir o que mostra.
- Erros: `400` (`body`: "Escreve um comentário." / máximo 500), `401`, `403` (admin a comentar; utilizador a apagar), `404` (sugestão, comentário pai ou comentário inexistentes), `409` (sugestão aplicada).

#### Tempo real

- Entrar na sala com `socket.emit("entrar", "suggestion:<id>:comments")` (ligação como nas votações).
- Depois de um comentário novo, de um comentário apagado (com as respostas), de a sugestão ser aplicada ou de um utilizador ser apagado (cascata), os membros recebem `comments:updated` com o mesmo formato de `GET /suggestions/:id/comments`, calculado para cada um.
- Se a sugestão for apagada, a sala recebe `comments:removed` com `{ suggestionId }` (sem outros dados).

### Votações

| Método | URL | Auth | Body / Query | Resposta |
|---|---|---|---|---|
| GET | `/polls` | utilizador | `?sort=closingSoon\|newest` (closingSoon) | `200` lista |
| GET | `/polls/:id` | utilizador | – | `200` votação |
| POST | `/polls/:id/vote` | utilizador (role user) | `{ optionId }` | `200` votação com resultados |
| POST | `/polls` | admin | `{ title, description, openedAt, closesAt, options: [string] }` | `201` votação |
| POST | `/polls/:id/close` | admin | – | `200` votação (fechada) |
| POST | `/polls/:id/reopen` | admin | `{ closesAt }` | `200` votação (aberta) |

- `closingSoon`: abertas primeiro (a fechar mais cedo no topo), depois as fechadas mais recentes. `newest`: por `openedAt` descendente.
- Os utilizadores só veem uma votação a partir de `openedAt`; antes disso recebem `404`. A administração vê todas.
- Datas em ISO 8601.
- Criar, regras: `title` obrigatório e ≤ 120; `description` obrigatória e ≤ 1000; `openedAt` e `closesAt` obrigatórias e válidas; `closesAt` no futuro e depois de `openedAt`; 2 a 10 opções, cada uma preenchida, ≤ 80 caracteres e sem repetidas (sem distinguir maiúsculas). Erros das opções em `options` (quantidade) e `options.<i>`.
- Erros: `400` (validação, `optionId` inválido, `closesAt` em falta/no passado ao reabrir), `401`, `403` (admin a votar; utilizador em rotas de admin), `404`, `409` (votar/fechar uma votação fechada; reabrir uma aberta).

#### Tempo real

- Ligar ao Socket.IO com o token normal: `io(URL, { auth: { token } })`.
- Entrar na sala da votação com `socket.emit("entrar", "poll:<id>")`.
- Após um voto, fecho ou reabertura, os membros recebem `poll:updated` com o mesmo formato de `GET /polls/:id`, calculado individualmente para cada utilizador. Utilizadores não recebem votações antes de estas abrirem.
- O evento não inclui a identidade de quem votou; quem ainda não votou continua sem ver os resultados enquanto a votação estiver aberta.
- Também é emitido quando um utilizador que votou é apagado (os resultados mudam).
- Antes de cada emissão a API volta a confirmar a sessão e o papel de cada socket: uma sessão terminada é desligada e um papel alterado passa a valer logo (um admin despromovido deixa de receber contagens).

Exemplo — `POST /polls/p1/reopen` com `{ "closesAt": "2020-01-01T10:00:00Z" }` → `400 { "errors": { "closesAt": "A nova data de fecho tem de ser no futuro." } }`.

### Notificações

| Método | URL | Auth | Body | Resposta |
|---|---|---|---|---|
| GET | `/notifications` | utilizador | – | `200 { unreadCount, unreadCountLabel, notifications }` |
| GET | `/notifications/unread-count` | utilizador | – | `200 { unreadCount, unreadCountLabel }` |
| POST | `/notifications/:id/read` | utilizador | – | `200 { notification, unreadCount, unreadCountLabel }` |
| POST | `/notifications/read-all` | utilizador | – | `200` igual a `GET /notifications` |

- Cada utilizador só vê as suas. A lista traz as 50 mais recentes, da mais nova para a mais antiga.
- `unreadCountLabel`: `"Sem notificações por ler"`, `"1 notificação por ler"`, `"3 notificações por ler"`.
- Erros: `401`, `404` (não existe ou é de outra pessoa).

| `type` | Quem recebe | Quando |
|---|---|---|
| `comment` | autor da sugestão | alguém comenta a sua sugestão |
| `reply` | autor do comentário | alguém responde ao seu comentário |
| `score_positive` / `score_negative` | autor da sugestão | o saldo de votos passa de negativo a positivo, ou o contrário (passar pelo 0 não conta) |
| `suggestion_applied` | autor da sugestão | a administração marca-a como aplicada |
| `suggestion_deleted` | autor da sugestão | a administração apaga-a |
| `poll_opened` | todos os utilizadores | uma votação abre (ao criar, na data de abertura ou ao reabrir) |
| `poll_closed` | todos os utilizadores | uma votação fecha (na data de fecho ou mais cedo pela administração) |
| `role_promoted` / `role_demoted` | o próprio | passa a admin / deixa de ser admin |

- Ninguém é notificado das suas próprias ações. Quem recebe a resposta a um comentário na própria sugestão só recebe `reply`.
- A abertura e o fecho pela passagem do tempo são verificados a cada 15 segundos.

#### Tempo real

- Cada socket autenticado entra sozinho na sala `user:<id>` (não é preciso `entrar`).
- Notificação nova: `notification:new` com `{ notification, unreadCount, unreadCountLabel }`.
- Notificações marcadas como lidas (por exemplo, noutro separador): `notifications:read` com `{ unreadCount, unreadCountLabel }`.

### Utilizadores (administração)

| Método | URL | Auth | Body / Query | Resposta |
|---|---|---|---|---|
| GET | `/users` | admin | `?search=texto&role=user\|admin\|all` | `200` lista ordenada por nome |
| PATCH | `/users/:id/role` | admin | `{ role: "user" \| "admin" }` | `200` utilizador |
| DELETE | `/users/:id` | admin | – | `204` |

- `search` procura no nome e no email sem distinguir maiúsculas nem acentos (`joao` encontra "João").
- `emailVerified` indica se a conta já confirmou o email. O `verificationCode` e os restantes campos internos de confirmação nunca são devolvidos.
- Erros: `400` (role inválido), `401`, `403` (não é admin; conta protegida; a própria conta), `404`.

### Testes

| Método | URL | Auth | Resposta |
|---|---|---|---|
| POST | `/dev/reset` | nenhuma | `204` — volta aos dados do seed |

Só existe com `NODE_ENV` diferente de `production`. A coleção Postman chama-o no início para poder ser repetida.

## Regras de negócio e cascatas

- **A administração modera, não participa**: não publica sugestões, não vota (em sugestões ou votações) e não comenta (`403`).
- **Sugestão aplicada** não aceita votos nem comentários novos (`409`); os existentes mantêm-se visíveis.
- **Scores e contagens** são sempre calculados a partir dos registos: `suggestionVotes` (+1/−1 por utilizador), `comments` (inclui respostas) e `pollVotes`.
- **Percentagens** inteiras que somam 100 (método do maior resto).
- **Estado da votação** derivado de `closesAt`. Fechar mais cedo = `closesAt` passa a ser agora. Reabrir exige uma nova `closesAt` no futuro.
- **Voto secreto**: os `pollVotes` nunca saem da API, nem para a administração; só contagens agregadas e o `userOptionId` do próprio.
- **Conta protegida** (`admin@ipvc.pt`) e a **própria conta** não podem ser promovidas, despromovidas ou apagadas (`403`).
- **Cascatas**:
  - apagar sugestão → apaga os seus comentários (e respostas) e os seus votos;
  - apagar comentário → apaga todas as respostas descendentes;
  - apagar utilizador → apaga as suas sugestões (com a cascata acima), os seus comentários (com as respostas, mesmo de outras pessoas), os seus votos em sugestões, os seus votos em votações e as suas sessões.

## Postman

- `postman/CampusVoice.postman_collection.json` (v2.1), com pastas por recurso, uma pasta de erros e uma de cascatas. Cada pedido tem testes.
- `postman/CampusVoice.postman_environment.json` define `baseUrl`.
- Os pedidos de login guardam o token em `token` (usado por omissão pela coleção) e em `userToken` / `adminToken`.

```bash
npx newman run postman/CampusVoice.postman_collection.json -e postman/CampusVoice.postman_environment.json
```
