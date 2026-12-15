const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, default: null },
  emailVerified: { type: Boolean, default: false },
  verificationCode: { type: String, default: null, select: false },
  passwordResetCode: { type: String, default: null, select: false },
  passwordResetExpiresAt: { type: Date, default: null, select: false },
  role: { type: String, enum: ["user", "admin"], default: "user" },
  isProtected: { type: Boolean, default: false }
}, { versionKey: false, collection: "users" });

const suggestionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  authorId: { type: String, required: true },
  createdAt: { type: String, required: true },
  status: { type: String, enum: ["open", "applied"], default: "open" },
  appliedAt: { type: String, default: null },
  // Último saldo não nulo (1 ou -1; 0 se nunca teve votos), para notificar quando muda de sinal
  lastScoreSign: { type: Number, default: 0 }
}, { versionKey: false, collection: "suggestions" });

const commentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  suggestionId: { type: String, required: true },
  parentId: { type: String, default: null },
  authorId: { type: String, required: true },
  body: { type: String, required: true },
  createdAt: { type: String, required: true }
}, { versionKey: false, collection: "comments" });

const pollOptionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  label: { type: String, required: true }
}, { _id: false });

const pollSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  openedAt: { type: String, required: true },
  closesAt: { type: String, required: true },
  options: { type: [pollOptionSchema], default: [] },
  // Último estado já notificado ("scheduled", "open" ou "closed"); null até ser verificado pela primeira vez
  notifiedStatus: { type: String, enum: ["scheduled", "open", "closed", null], default: null }
}, { versionKey: false, collection: "polls" });

const suggestionVoteSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  suggestionId: { type: String, required: true },
  value: { type: String, enum: ["up", "down"], required: true }
}, { versionKey: false, collection: "suggestionVotes" });

suggestionVoteSchema.index(
  { userId: 1, suggestionId: 1 },
  { unique: true }
);

const pollVoteSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  pollId: { type: String, required: true },
  optionId: { type: String, required: true }
}, { versionKey: false, collection: "pollVotes" });

pollVoteSchema.index(
  { userId: 1, pollId: 1 },
  { unique: true }
);

const sessionSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  userId: { type: String, required: true }
}, { versionKey: false, collection: "sessions" });

const notificationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  type: { type: String, required: true },
  // Cópias do momento: a sugestão ou votação pode mudar de título ou ser apagada depois
  title: { type: String, default: null },
  actorName: { type: String, default: null },
  suggestionId: { type: String, default: null },
  pollId: { type: String, default: null },
  createdAt: { type: String, required: true },
  readAt: { type: String, default: null }
}, { versionKey: false, collection: "notifications" });

notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = {
  User: mongoose.model("User", userSchema),
  Suggestion: mongoose.model("Suggestion", suggestionSchema),
  Comment: mongoose.model("Comment", commentSchema),
  Poll: mongoose.model("Poll", pollSchema),
  SuggestionVote: mongoose.model("SuggestionVote", suggestionVoteSchema),
  PollVote: mongoose.model("PollVote", pollVoteSchema),
  Session: mongoose.model("Session", sessionSchema),
  Notification: mongoose.model("Notification", notificationSchema)
};
