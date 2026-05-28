const crypto = require("crypto");

const SESSION_COOKIE_NAME = "message_board_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
// 服务端保存 token -> userId；浏览器只保存 token。
const sessions = new Map();

function createSession(userId) {
  const token = createSessionToken();
  // 登录成功后创建 session，后续请求靠 token 找回用户。
  sessions.set(token, {
    userId,
    createdAt: Date.now()
  });
  return token;
}

function getSessionUserId(token) {
  const normalizedToken = String(token || "");
  const session = sessions.get(normalizedToken);

  if (!session) {
    return null;
  }

  // 服务端也检查过期，不能只依赖浏览器 cookie 的 Max-Age。
  if (Date.now() - session.createdAt > SESSION_MAX_AGE_SECONDS * 1000) {
    sessions.delete(normalizedToken);
    return null;
  }

  return session.userId;
}

function deleteSession(token) {
  sessions.delete(String(token || ""));
}

function createSessionCookie(token) {
  // Set-Cookie 会让浏览器保存这个 token。
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`
  ].join("; ");
}

function createClearSessionCookie() {
  // 同名 cookie 加 Max-Age=0，浏览器会删除原 cookie。
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0"
  ].join("; ");
}

function getSessionTokenFromRequest(req) {
  // Cookie 请求头是一整串字符串，这里只取登录 session 那一项。
  const cookieHeader = req.headers.cookie || "";
  const cookies = cookieHeader.split(";").map((cookie) => cookie.trim());
  const sessionCookie = cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE_NAME}=`));

  if (!sessionCookie) {
    return "";
  }

  return decodeURIComponent(sessionCookie.slice(SESSION_COOKIE_NAME.length + 1));
}

function createSessionToken() {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return crypto.randomBytes(32).toString("hex");
}

module.exports = {
  createClearSessionCookie,
  createSession,
  createSessionCookie,
  deleteSession,
  getSessionTokenFromRequest,
  getSessionUserId
};
