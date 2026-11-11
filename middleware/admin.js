// Usar depois do middleware de auth
const admin = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Esta ação está reservada à administração." });
  }
  next();
};

module.exports = admin;
