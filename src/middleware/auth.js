const {
  getSessionTokenFromRequest,
  getSessionUserId
} = require("../services/sessionStore");
const { findUserById, toPublicUser } = require("../services/userStore");

async function attachCurrentUser(req, res, next) {
  try {
    // 每次请求都从 cookie/session 尝试还原当前用户。
    const token = getSessionTokenFromRequest(req);
    const userId = getSessionUserId(token);

    req.sessionToken = token;
    req.currentUser = null;

    if (userId) {
      // 只挂公开用户信息，避免 passwordHash 这类字段进前端。
      req.currentUser = toPublicUser(await findUserById(userId));
    }

    next();
  } catch (error) {
    next(error);
  }
}

function requireAuth(req, res, next) {
  // 作为路由守门员：没登录就不要进入后面的处理函数。
  if (!req.currentUser) {
    return res.status(401).json({ error: "请先登录后再操作" });
  }

  next();
}

module.exports = {
  attachCurrentUser,
  requireAuth
};
