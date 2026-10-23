const jwt = require("jsonwebtoken");

function authenticateToken(req, res, next) {
  const authorization = req.headers.authorization;
  const [scheme, token] = typeof authorization === "string"
    ? authorization.split(" ")
    : [];

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Authentication required. Please sign in." });
  }

  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is missing from the environment.");
    return res.status(500).json({ message: "Authentication is not configured on the server." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.userId) {
      return res.status(401).json({ message: "Invalid authentication token." });
    }
    req.userId = payload.userId;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token. Please sign in again." });
  }
}

module.exports = authenticateToken;
