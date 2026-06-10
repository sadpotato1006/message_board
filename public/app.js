const LIMITS = {
  contentMaxLength: 200
};
const elements = {
  guestAuth: document.getElementById("guestAuth"),
  userPanel: document.getElementById("userPanel"),
  currentUserNickname: document.getElementById("currentUserNickname"),
  currentUsername: document.getElementById("currentUsername"),
  logoutBtn: document.getElementById("logoutBtn"),
  form: document.getElementById("messageForm"),
  contentInput: document.getElementById("contentInput"),
  contentError: document.getElementById("contentError"),
  contentCounter: document.getElementById("contentCounter"),
  submitBtn: document.getElementById("submitBtn"),
  formMessage: document.getElementById("formMessage"),
  messageList: document.getElementById("messageList"),
  messageCount: document.getElementById("messageCount"),
  emptyState: document.getElementById("emptyState"),
  deleteDialog: document.getElementById("deleteConfirmDialog"),
  deleteConfirmForm: document.getElementById("deleteConfirmForm"),
  deletePreview: document.getElementById("deletePreview"),
  deleteDialogMessage: document.getElementById("deleteDialogMessage"),
  cancelDeleteBtn: document.getElementById("cancelDeleteBtn"),
  confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),
};

const state = {
  // 前端页面状态；真正的登录身份仍以后端 session 为准。
  currentUser: null,
  pendingDelete: null
};

const api = {
  async currentUser() {
    const response = await fetch("/api/auth/me");
    return parseJsonResponse(response);
  },

  async logout() {
    const response = await fetch("/api/auth/logout", {
      method: "POST"
    });

    return parseJsonResponse(response);
  },

  async listMessages() {
    const response = await fetch("/api/messages");
    return parseJsonResponse(response);
  },

  async createMessage(message) {
    const response = await fetch("/api/messages", {
      method: "POST",
      // 配合后端 express.json()，把 message 解析到 req.body。
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(message)
    });

    return parseJsonResponse(response);
  },

  async editMessage(messageId, messageInput) {
    const response = await fetch(`/api/messages/edit/${encodeURIComponent(messageId)}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(messageInput)
    });

    return parseJsonResponse(response);
  },

  async replyMessage(messageId, replyInput) {
    const response = await fetch(`/api/messages/reply/${encodeURIComponent(messageId)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(replyInput)
    });

    return parseJsonResponse(response);
  },

  async deleteMessage(id) {
    const response = await fetch(`/api/messages/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });

    return parseJsonResponse(response);
  }
};

elements.logoutBtn.addEventListener("click", handleLogout);
elements.form.addEventListener("submit", handleSubmit);
elements.contentInput.addEventListener("input", updateContentCounter);
// 删除按钮是动态渲染的，所以监听整个列表。
elements.messageList.addEventListener("click", handleMessageListClick);
elements.deleteConfirmForm.addEventListener("submit", handleDeleteConfirm);
elements.cancelDeleteBtn.addEventListener("click", closeDeleteDialog);
elements.deleteDialog.addEventListener("close", resetDeleteDialog);

init();

async function init() {
  updateContentCounter();

  try {
    const data = await api.currentUser();
    // 页面刷新后，从 /api/auth/me 恢复前端登录显示状态。
    state.currentUser = data.user || null;
  } catch (error) {
    state.currentUser = null;
  }

  renderAuthState();
  await loadMessages();
}

async function handleLogout() {
  elements.logoutBtn.disabled = true;

  try {
    await api.logout();
    state.currentUser = null;
    renderAuthState();
    await loadMessages();
  } catch (error) {
    showFormMessage(error.message || "退出失败", "error");
  } finally {
    elements.logoutBtn.disabled = false;
  }
}

async function loadMessages() {
  try {
    const messages = await api.listMessages();
    renderMessages(messages);
  } catch (error) {
    showFormMessage(error.message || "加载留言失败", "error");
  }
}

async function handleSubmit(event) {
  event.preventDefault();

  if (!state.currentUser) {
    showFormMessage("请先登录后再发布留言", "error");
    return;
  }

  const validation = validateMessage({
    content: elements.contentInput.value
  });

  clearFieldErrors();
  showFormMessage("", "");

  if (!validation.isValid) {
    showValidationErrors(validation.errors);
    return;
  }

  setSubmitting(true);

  try {
    await api.createMessage(validation.value);
    elements.contentInput.value = "";
    updateContentCounter();
    showFormMessage("留言已发布", "success");
    await loadMessages();
  } catch (error) {
    showValidationErrors(error.errors || {});
    showFormMessage(error.message || "发布留言失败", "error");
  } finally {
    setSubmitting(false);
  }
}

function handleMessageListClick(event) {
  const deleteButton = event.target.closest("[data-action='delete-message']");
  // 从点击位置向上找删除按钮；点普通留言会得到 null。
  const editButton = event.target.closest("[data-action='edit-message']");
  const replyButton = event.target.closest("[data-action='reply-message']");

  if (replyButton) {
    handleReplyMessage(replyButton);
    return;
  }

  if (editButton) {
    handleEditMessage(editButton);
    return;
  }

  if (deleteButton) {
    handleDeleteMessage(deleteButton);
  }
}

async function handleReplyMessage(replyButton) {
  const messageItem = replyButton.closest("[data-message-id]");

  if (!messageItem) {
    return;
  }

  const messageId = messageItem.dataset.messageId;
  const newContent = window.prompt("请输入回复内容");

  if (newContent === null) {
    return;
  }

  const validation = validateMessage({
    content: newContent
  });

  if (!validation.isValid) {
    showValidationErrors(validation.errors);
    return;
  }

  try {
    await api.replyMessage(messageId, validation.value);
    showFormMessage("回复已发布", "success");
    await loadMessages();
  } catch (error) {
    showFormMessage(error.message || "发布回复失败", "error");
  }
}

async function handleEditMessage(editButton) {
  const messageItem = editButton.closest("[data-message-id]");
  if (!messageItem) {
    return;
  }
  const messageId = messageItem.dataset.messageId;
  const oldContent = messageItem.querySelector(".message-content")?.textContent || "";
  const newContent = window.prompt("请输入新的留言内容", oldContent);

  if (newContent === null) {
    return;
  }

  const validation = validateMessage({
    content: newContent
  });

  if (!validation.isValid) {
    showValidationErrors(validation.errors);
    return;
  }

  try {
    await api.editMessage(messageId, validation.value);
    showFormMessage("留言已编辑", "success");
    await loadMessages();
  } catch (error) {
    showFormMessage(error.message || "编辑留言失败", "error");
  }
}

function handleDeleteMessage(deleteButton) {
  const messageItem = deleteButton.closest("[data-message-id]");
  if (!messageItem) {
    return;
  }
  openDeleteDialog(messageItem, deleteButton);
}

async function handleDeleteConfirm(event) {
  event.preventDefault();

  if (!state.pendingDelete) {
    closeDeleteDialog();
    return;
  }

  await deletePendingMessage();
}

function openDeleteDialog(messageItem, deleteButton) {
  const nickname = messageItem.querySelector(".message-meta strong")?.textContent || "匿名用户";
  const content = messageItem.querySelector(".message-content")?.textContent || "";

  state.pendingDelete = {
    id: messageItem.dataset.messageId,
    button: deleteButton
  };

  elements.deletePreview.textContent = `${nickname}：${truncateText(content, 90)}`;
  clearDeleteDialogMessage();

  if (typeof elements.deleteDialog.showModal === "function") {
    elements.deleteDialog.showModal();
    elements.confirmDeleteBtn.focus();
    return;
  }

  handleDeleteFallback();
}

async function handleDeleteFallback() {
  const shouldDelete = window.confirm("确认删除这条留言？删除后无法恢复。");

  if (!shouldDelete) {
    resetDeleteDialog();
    return;
  }

  await deletePendingMessage();
}

async function deletePendingMessage() {
  const pendingDelete = state.pendingDelete;

  if (!pendingDelete) {
    return;
  }

  setDeleteDialogBusy(true);
  pendingDelete.button.disabled = true;

  try {
    await api.deleteMessage(pendingDelete.id);
    closeDeleteDialog();
    showFormMessage("留言已删除", "success");
    await loadMessages();
  } catch (error) {
    pendingDelete.button.disabled = false;
    showDeleteDialogMessage(error.message || "删除留言失败", "error");
  } finally {
    setDeleteDialogBusy(false);
  }
}

function renderAuthState() {
  const isLoggedIn = Boolean(state.currentUser);

  elements.guestAuth.hidden = isLoggedIn;
  elements.userPanel.hidden = !isLoggedIn;
  elements.contentInput.disabled = !isLoggedIn;
  elements.submitBtn.disabled = !isLoggedIn;

  if (isLoggedIn) {
    elements.currentUserNickname.textContent = state.currentUser.nickname;
    elements.currentUsername.textContent = `@${state.currentUser.username}`;
    elements.contentInput.placeholder = "写下你的留言";
    showFormMessage("", "");
    return;
  }

  elements.currentUserNickname.textContent = "";
  elements.currentUsername.textContent = "";
  elements.contentInput.placeholder = "登录后可以发布留言";
  showFormMessage("请先登录或注册后发布留言", "");
}

function renderMessages(messages) {
  const fragment = document.createDocumentFragment();
  const visibleMessages = [...messages].reverse();

  visibleMessages.forEach((message) => {
    fragment.appendChild(createMessageElement(message));
  });

  elements.messageList.replaceChildren(fragment);
  elements.emptyState.hidden = visibleMessages.length > 0;
  elements.messageCount.textContent = `${visibleMessages.length} 条`;
}

function createMessageElement(message) {
  const item = document.createElement("li");
  item.className = "message-item";
  item.dataset.messageId = message.id;

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const nickname = document.createElement("strong");
  nickname.textContent = message.nickname || "匿名用户";

  const times = document.createElement("div");
  times.className = "message-times";

  const time = document.createElement("time");
  time.dateTime = message.createdAt || "";
  time.textContent = formatTimestamp(message.createdAt);
  times.append(time);

  if (message.updatedAt) {
    const updatedTime = document.createElement("time");
    updatedTime.className = "edited-time";
    updatedTime.dateTime = message.updatedAt;
    updatedTime.textContent = `编辑于 ${formatTimestamp(message.updatedAt)}`;
    times.append(updatedTime);
  }

  const actions = document.createElement("div");
  actions.className = "message-actions";

  if (state.currentUser) {
    const replyButton = document.createElement("button");
    replyButton.className = "reply-button";
    replyButton.type = "button";
    replyButton.dataset.action = "reply-message";
    replyButton.textContent = "回复";
    actions.append(replyButton);
  }

  if (message.canEdit) {
    const editButton = document.createElement("button");
    editButton.className = "edit-button";
    editButton.type = "button";
    editButton.dataset.action = "edit-message";
    editButton.textContent = "编辑";
    actions.append(editButton);
  }

  if (message.canDelete) {
    // canDelete 是后端算好的权限结果，true 才显示删除按钮。
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.dataset.action = "delete-message";
    deleteButton.textContent = "删除";
    actions.append(deleteButton);
  }

  meta.append(nickname, times);

  if (actions.children.length > 0) {
    meta.append(actions);
  }

  const content = document.createElement("p");
  content.className = "message-content";
  content.textContent = message.content;

  item.append(meta, content);

  const replies = Array.isArray(message.replies) ? message.replies : [];

  if (replies.length > 0) {
    item.append(createReplyList(replies));
  }

  return item;
}

function createReplyList(replies) {
  const list = document.createElement("ul");
  list.className = "reply-list";

  replies.forEach((reply) => {
    const item = document.createElement("li");
    item.className = "reply-item";

    const meta = document.createElement("div");
    meta.className = "reply-meta";

    const nickname = document.createElement("strong");
    nickname.textContent = reply.nickname || "匿名用户";

    const time = document.createElement("time");
    time.dateTime = reply.createdAt || "";
    time.textContent = formatTimestamp(reply.createdAt);

    const content = document.createElement("p");
    content.className = "reply-content";
    content.textContent = reply.content || "";

    meta.append(nickname, time);
    item.append(meta, content);
    list.append(item);
  });

  return list;
}

async function parseJsonResponse(response) {
  // 204 成功但没有响应体，不能继续 response.json()。
  if (response.status === 204) {
    return {};
  }

  const data = await response.json().catch(() => ({}));

  // response.ok 由浏览器根据 HTTP 状态码自动计算。
  if (!response.ok) {
    const error = new Error(data.error || "请求失败");
    error.status = response.status;
    error.errors = data.errors || {};
    throw error;
  }

  return data;
}

function validateMessage(data) {
  const content = data.content.trim();
  const errors = {};

  if (!content) {
    errors.content = "请输入留言内容";
  } else if (content.length > LIMITS.contentMaxLength) {
    errors.content = `留言不能超过 ${LIMITS.contentMaxLength} 个字符`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    value: { content },
    errors
  };
}

function showValidationErrors(errors) {
  if (errors.content) {
    elements.contentInput.setAttribute("aria-invalid", "true");
    elements.contentError.textContent = errors.content;
  }
}

function clearFieldErrors() {
  elements.contentInput.removeAttribute("aria-invalid");
  elements.contentError.textContent = "";
}

function clearDeleteDialogMessage() {
  elements.deleteDialogMessage.textContent = "";
  elements.deleteDialogMessage.dataset.type = "";
}

function updateContentCounter() {
  const length = elements.contentInput.value.length;
  elements.contentCounter.textContent = `${length} / ${LIMITS.contentMaxLength}`;
}

function setSubmitting(isSubmitting) {
  elements.submitBtn.disabled = isSubmitting || !state.currentUser;
  elements.submitBtn.textContent = isSubmitting ? "发布中..." : "发布";
}

function showFormMessage(message, type) {
  elements.formMessage.textContent = message;
  elements.formMessage.dataset.type = type;
}

function showDeleteDialogMessage(message, type) {
  elements.deleteDialogMessage.textContent = message;
  elements.deleteDialogMessage.dataset.type = type;
}

function closeDeleteDialog() {
  if (elements.deleteDialog.open) {
    elements.deleteDialog.close();
    return;
  }

  resetDeleteDialog();
}

function resetDeleteDialog() {
  state.pendingDelete = null;
  elements.deletePreview.textContent = "";
  clearDeleteDialogMessage();
  setDeleteDialogBusy(false);
}

function setDeleteDialogBusy(isBusy) {
  elements.cancelDeleteBtn.disabled = isBusy;
  elements.confirmDeleteBtn.disabled = isBusy;
  elements.confirmDeleteBtn.textContent = isBusy ? "删除中..." : "确认删除";
}

function truncateText(value, maxLength) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength)}...`;
}

function formatTimestamp(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "时间未知";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}
