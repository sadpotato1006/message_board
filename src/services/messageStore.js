const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const DATA_FILE = path.join(__dirname, "..", "..", "data", "messages.json");

async function ensureMessageStore() {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });

  try {
    await fs.access(DATA_FILE);
  } catch (error) {
    await writeMessages([]);
  }
}

async function getMessages() {
  return readMessages();
}

async function addMessage(messageInput, user) {
  const messages = await readMessages();
  const newMessage = {
    id: createMessageId(),
    userId: user.id,
    username: user.username,
    nickname: user.nickname,
    content: messageInput.content,
    createdAt: new Date().toISOString(),
    replies: []
  };

  messages.push(newMessage);
  await writeMessages(messages);

  return newMessage;
}

async function editMessage(messageId, messageContent, userId) {
  const messages = await readMessages();
  const message = messages.find((message) => message.id === messageId);

  if(!message){
    return null;
  }

  if(message.userId !== String(userId)){
    return false;
  }

  message.content = messageContent;
  message.updatedAt = new Date().toISOString();
  await writeMessages(messages);

  return message;
}

async function replyMessage(messageId, messageContent, user){
  const messages = await readMessages();
  const message = messages.find((message) => message.id === messageId);

  if(!message){
    return null;
  }

  if (!Array.isArray(message.replies)) {
    message.replies = [];
  }
  const repliedMessage = {
    id: createMessageId(),
    userId: user.id,
    username: user.username,
    nickname: user.nickname,
    content: messageContent,
    createdAt: new Date().toISOString()
  }
  message.replies.push(repliedMessage);
  await writeMessages(messages);
  
  return repliedMessage;
}

async function deleteMessage(id, ownerUserId) {
  const messages = await readMessages();
  const targetId = String(id);
  const deletedMessage = messages.find((message) => message.id === targetId);

  if (!deletedMessage) {
    return null;
  }

  if (deletedMessage.userId !== String(ownerUserId)) {
    return false;
  }

  const nextMessages = messages.filter((message) => message.id !== targetId);
  await writeMessages(nextMessages);

  return deletedMessage;
}

async function readMessages() {
  await ensureMessageStore();

  const data = await fs.readFile(DATA_FILE, "utf8");

  if (!data.trim()) {
    return [];
  }

  const parsed = JSON.parse(data);

  if (!Array.isArray(parsed)) {
    throw new Error("messages.json 必须保存为数组格式");
  }

  return parsed
    .map(normalizeStoredMessage)
    .filter((message) => message !== null);
}

async function writeMessages(messages) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, `${JSON.stringify(messages, null, 2)}\n`, "utf8");
}

function normalizeStoredMessage(message) {
  if (!message || typeof message !== "object") {
    return null;
  }

  const id = String(message.id || "");
  const content = String(message.content || "").trim();
  const nickname = String(message.nickname || message.name || "匿名用户").trim();
  const userId = String(message.userId || "");
  const username = String(message.username || "");
  const replies = Array.isArray(message.replies) ? message.replies : [];

  if (!id || !content) {
    return null;
  }

  return {
    id,
    userId,
    username,
    nickname: nickname || "匿名用户",
    content,
    createdAt: normalizeDate(message.createdAt || message.timestamp || id),
    updatedAt: message.updatedAt ? normalizeDate(message.updatedAt) : "",
    replies
  };
}

function normalizeDate(value) {
  const numericValue = Number(value);
  const date = Number.isFinite(numericValue) && String(value).trim() !== ""
    ? new Date(numericValue)
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString();
  }

  return date.toISOString();
}

function createMessageId() {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

module.exports = {
  addMessage,
  editMessage,
  replyMessage,
  deleteMessage,
  ensureMessageStore,
  getMessages
};
