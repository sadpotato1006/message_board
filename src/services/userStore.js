const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const DATA_FILE = path.join(__dirname, "..", "..", "data", "users.json");
const PASSWORD_HASH_ITERATIONS = 120000;
const PASSWORD_HASH_LENGTH = 32;
const PASSWORD_HASH_DIGEST = "sha256";

async function ensureUserStore() {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });

  try {
    await fs.access(DATA_FILE);
  } catch (error) {
    await writeUsers([]);
  }
}

async function createUser(userInput) {
  const users = await readUsers();

  if (users.some((user) => user.username === userInput.username)) {
    return null;
  }

  const passwordSalt = crypto.randomBytes(16).toString("hex");
  const newUser = {
    id: createUserId(),
    username: userInput.username,
    nickname: userInput.nickname,
    passwordSalt,
    passwordHash: hashPassword(userInput.password, passwordSalt),
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  await writeUsers(users);

  return toPublicUser(newUser);
}

async function findUserById(id) {
  const users = await readUsers();
  const user = users.find((candidate) => candidate.id === String(id));
  return user || null;
}

async function findUserByUsername(username) {
  const users = await readUsers();
  const user = users.find((candidate) => candidate.username === String(username));
  return user || null;
}

async function verifyUserPassword(username, password) {
  const user = await findUserByUsername(username);

  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return null;
  }

  return toPublicUser(user);
}

function toPublicUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    createdAt: user.createdAt
  };
}

async function readUsers() {
  await ensureUserStore();

  const data = await fs.readFile(DATA_FILE, "utf8");

  if (!data.trim()) {
    return [];
  }

  const parsed = JSON.parse(data);

  if (!Array.isArray(parsed)) {
    throw new Error("users.json 必须保存为数组格式");
  }

  return parsed
    .map(normalizeStoredUser)
    .filter((user) => user !== null);
}

async function writeUsers(users) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, `${JSON.stringify(users, null, 2)}\n`, "utf8");
}

function normalizeStoredUser(user) {
  if (!user || typeof user !== "object") {
    return null;
  }

  const id = String(user.id || "");
  const username = String(user.username || "").trim().toLowerCase();
  const nickname = String(user.nickname || "").trim();
  const passwordSalt = String(user.passwordSalt || "");
  const passwordHash = String(user.passwordHash || "");

  if (!id || !username || !nickname || !passwordSalt || !passwordHash) {
    return null;
  }

  return {
    id,
    username,
    nickname,
    passwordSalt,
    passwordHash,
    createdAt: normalizeDate(user.createdAt || id)
  };
}

function hashPassword(password, salt) {
  return crypto
    .pbkdf2Sync(password, salt, PASSWORD_HASH_ITERATIONS, PASSWORD_HASH_LENGTH, PASSWORD_HASH_DIGEST)
    .toString("base64");
}

function verifyPassword(password, salt, expectedHash) {
  const actualHash = hashPassword(password, salt);
  const expectedBuffer = Buffer.from(expectedHash);
  const actualBuffer = Buffer.from(actualHash);

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

function normalizeDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString();
  }

  return date.toISOString();
}

function createUserId() {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

module.exports = {
  createUser,
  ensureUserStore,
  findUserById,
  findUserByUsername,
  toPublicUser,
  verifyUserPassword
};
