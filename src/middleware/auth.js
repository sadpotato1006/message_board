const {
  getSessionTokenFromRequest,
  getSessionUserId
} = require("../services/sessionStore");
const { findUserById, toPublicUser } = require("../services/userStore");

async function attachCurrentUser(req, res, next) {
  try {
    const token = getSessionTokenFromRequest(req);
    const userId = getSessionUserId(token);

    req.sessionToken = token;
    req.currentUser = null;

    if (userId) {
      req.currentUser = toPublicUser(await findUserById(userId));
    }

    next();
  } catch (error) {
    next(error);
  }
}

function requireAuth(req, res, next) {
  if (!req.currentUser) {
    return res.status(401).json({ error: "请先登录后再操作" });
  }

  next();
}

module.exports = {
  attachCurrentUser,
  requireAuth
};
