const LIMITS = {
  usernameMinLength: 3,
  usernameMaxLength: 20,
  nicknameMaxLength: 20,
  passwordMinLength: 6,
  passwordMaxLength: 64,
  contentMaxLength: 200
};

const elements = {
  guestAuth: document.getElementById("guestAuth"),
  userPanel: document.getElementById("userPanel"),
  showLoginBtn: document.getElementById("showLoginBtn"),
  showRegisterBtn: document.getElementById("showRegisterBtn"),
  loginForm: document.getElementById("loginForm"),
  loginUsernameInput: document.getElementById("loginUsernameInput"),
  loginPasswordInput: document.getElementById("loginPasswordInput"),
  loginUsernameError: document.getElementById("loginUsernameError"),
  loginPasswordError: document.getElementById("loginPasswordError"),
  loginMessage: document.getElementById("loginMessage"),
  loginBtn: document.getElementById("loginBtn"),
  registerForm: document.getElementById("registerForm"),
  registerUsernameInput: document.getElementById("registerUsernameInput"),
  registerNicknameInput: document.getElementById("registerNicknameInput"),
  registerPasswordInput: document.getElementById("registerPasswordInput"),
  registerUsernameError: document.getElementById("registerUsernameError"),
  registerNicknameError: document.getElementById("registerNicknameError"),
  registerPasswordError: document.getElementById("registerPasswordError"),
  registerMessage: document.getElementById("registerMessage"),
  registerBtn: document.getElementById("registerBtn"),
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
  confirmDeleteBtn: document.getElementById("confirmDeleteBtn")
};

const state = {
  currentUser: null,
  pendingDelete: null
};

const api = {
  async currentUser() {
    const response = await fetch("/api/auth/me");
    return parseJsonResponse(response);
  },

  async register(user) {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(user)
    });

    return parseJsonResponse(response);
  },

  async login(credentials) {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(credentials)
    });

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
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(message)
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

elements.showLoginBtn.addEventListener("click", () => switchAuthMode("login"));
elements.showRegisterBtn.addEventListener("click", () => switchAuthMode("register"));
elements.loginForm.addEventListener("submit", handleLogin);
elements.registerForm.addEventListener("submit", handleRegister);
elements.logoutBtn.addEventListener("click", handleLogout);
elements.form.addEventListener("submit", handleSubmit);
elements.contentInput.addEventListener("input", updateContentCounter);
elements.messageList.addEventListener("click", handleMessageListClick);
elements.deleteConfirmForm.addEventListener("submit", handleDeleteConfirm);
elements.cancelDeleteBtn.addEventListener("click", closeDeleteDialog);
elements.deleteDialog.addEventListener("close", resetDeleteDialog);

init();

async function init() {
  updateContentCounter();

  try {
    const data = await api.currentUser();
    state.currentUser = data.user || null;
  } catch (error) {
    state.currentUser = null;
  }

  renderAuthState();
  await loadMessages();
}

async function handleLogin(event) {
  event.preventDefault();

  const formData = {
    username: elements.loginUsernameInput.value,
    password: elements.loginPasswordInput.value
  };
  const validation = validateLogin(formData);

  clearLoginErrors();

  if (!validation.isValid) {
    showLoginErrors(validation.errors);
    return;
  }

  setAuthBusy("login", true);

  try {
    const data = await api.login(validation.value);
    state.currentUser = data.user;
    elements.loginPasswordInput.value = "";
    showLoginMessage("", "");
    renderAuthState();
    await loadMessages();
  } catch (error) {
    showLoginErrors(error.errors || {});
    showLoginMessage(error.message || "登录失败", "error");
  } finally {
    setAuthBusy("login", false);
  }
}

async function handleRegister(event) {
  event.preventDefault();

  const formData = {
    username: elements.registerUsernameInput.value,
    nickname: elements.registerNicknameInput.value,
    password: elements.registerPasswordInput.value
  };
  const validation = validateRegister(formData);

  clearRegisterErrors();

  if (!validation.isValid) {
    showRegisterErrors(validation.errors);
    return;
  }

  setAuthBusy("register", true);

  try {
    const data = await api.register(validation.value);
    state.currentUser = data.user;
    elements.registerPasswordInput.value = "";
    showRegisterMessage("", "");
    renderAuthState();
    await loadMessages();
  } catch (error) {
    showRegisterErrors(error.errors || {});
    showRegisterMessage(error.message || "注册失败", "error");
  } finally {
    setAuthBusy("register", false);
  }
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

  const formData = getFormData();
  const validation = validateMessage(formData);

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

  if (!deleteButton) {
    return;
  }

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

function switchAuthMode(mode) {
  const isLogin = mode === "login";

  elements.showLoginBtn.classList.toggle("is-active", isLogin);
  elements.showRegisterBtn.classList.toggle("is-active", !isLogin);
  elements.loginForm.hidden = !isLogin;
  elements.registerForm.hidden = isLogin;
  clearLoginErrors();
  clearRegisterErrors();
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

  const time = document.createElement("time");
  time.dateTime = message.createdAt || "";
  time.textContent = formatTimestamp(message.createdAt);

  meta.append(nickname, time);

  if (message.canDelete) {
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.dataset.action = "delete-message";
    deleteButton.textContent = "删除";
    meta.append(deleteButton);
  }

  const content = document.createElement("p");
  content.className = "message-content";
  content.textContent = message.content;

  item.append(meta, content);

  return item;
}

async function parseJsonResponse(response) {
  if (response.status === 204) {
    return {};
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || "请求失败");
    error.status = response.status;
    error.errors = data.errors || {};
    throw error;
  }

  return data;
}

function getFormData() {
  return {
    content: elements.contentInput.value
  };
}

function validateLogin(data) {
  const username = normalizeUsername(data.username);
  const password = data.password;
  const errors = {};

  if (!username) {
    errors.username = "请输入用户名";
  }

  if (!password) {
    errors.password = "请输入密码";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    value: { username, password },
    errors
  };
}

function validateRegister(data) {
  const username = normalizeUsername(data.username);
  const nickname = data.nickname.trim().replace(/\s+/g, " ");
  const password = data.password;
  const errors = {};

  if (!username) {
    errors.username = "请输入用户名";
  } else if (username.length < LIMITS.usernameMinLength || username.length > LIMITS.usernameMaxLength) {
    errors.username = `用户名长度需要在 ${LIMITS.usernameMinLength}-${LIMITS.usernameMaxLength} 个字符之间`;
  } else if (!/^[a-z0-9_]+$/.test(username)) {
    errors.username = "用户名只能包含小写字母、数字和下划线";
  }

  if (!nickname) {
    errors.nickname = "请输入昵称";
  } else if (nickname.length > LIMITS.nicknameMaxLength) {
    errors.nickname = `昵称不能超过 ${LIMITS.nicknameMaxLength} 个字符`;
  }

  if (!password) {
    errors.password = "请输入密码";
  } else if (password.length < LIMITS.passwordMinLength || password.length > LIMITS.passwordMaxLength) {
    errors.password = `密码长度需要在 ${LIMITS.passwordMinLength}-${LIMITS.passwordMaxLength} 个字符之间`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    value: { username, nickname, password },
    errors
  };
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

function showLoginErrors(errors) {
  if (errors.username) {
    elements.loginUsernameInput.setAttribute("aria-invalid", "true");
    elements.loginUsernameError.textContent = errors.username;
  }

  if (errors.password) {
    elements.loginPasswordInput.setAttribute("aria-invalid", "true");
    elements.loginPasswordError.textContent = errors.password;
  }
}

function showRegisterErrors(errors) {
  if (errors.username) {
    elements.registerUsernameInput.setAttribute("aria-invalid", "true");
    elements.registerUsernameError.textContent = errors.username;
  }

  if (errors.nickname) {
    elements.registerNicknameInput.setAttribute("aria-invalid", "true");
    elements.registerNicknameError.textContent = errors.nickname;
  }

  if (errors.password) {
    elements.registerPasswordInput.setAttribute("aria-invalid", "true");
    elements.registerPasswordError.textContent = errors.password;
  }
}

function showValidationErrors(errors) {
  if (errors.content) {
    elements.contentInput.setAttribute("aria-invalid", "true");
    elements.contentError.textContent = errors.content;
  }
}

function clearLoginErrors() {
  elements.loginUsernameInput.removeAttribute("aria-invalid");
  elements.loginPasswordInput.removeAttribute("aria-invalid");
  elements.loginUsernameError.textContent = "";
  elements.loginPasswordError.textContent = "";
  showLoginMessage("", "");
}

function clearRegisterErrors() {
  elements.registerUsernameInput.removeAttribute("aria-invalid");
  elements.registerNicknameInput.removeAttribute("aria-invalid");
  elements.registerPasswordInput.removeAttribute("aria-invalid");
  elements.registerUsernameError.textContent = "";
  elements.registerNicknameError.textContent = "";
  elements.registerPasswordError.textContent = "";
  showRegisterMessage("", "");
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

function setAuthBusy(mode, isBusy) {
  if (mode === "login") {
    elements.loginBtn.disabled = isBusy;
    elements.loginBtn.textContent = isBusy ? "登录中..." : "登录";
    return;
  }

  elements.registerBtn.disabled = isBusy;
  elements.registerBtn.textContent = isBusy ? "注册中..." : "注册";
}

function setSubmitting(isSubmitting) {
  elements.submitBtn.disabled = isSubmitting || !state.currentUser;
  elements.submitBtn.textContent = isSubmitting ? "发布中..." : "发布";
}

function showLoginMessage(message, type) {
  elements.loginMessage.textContent = message;
  elements.loginMessage.dataset.type = type;
}

function showRegisterMessage(message, type) {
  elements.registerMessage.textContent = message;
  elements.registerMessage.dataset.type = type;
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

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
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
