const crypto = require("crypto");

const SESSION_COOKIE_NAME = "message_board_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const sessions = new Map();

function createSession(userId) {
  const token = createSessionToken();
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
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`
  ].join("; ");
}

function createClearSessionCookie() {
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0"
  ].join("; ");
}

function getSessionTokenFromRequest(req) {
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
