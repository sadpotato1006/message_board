const LIMITS = {
  nicknameMaxLength: 20,
  contentMaxLength: 200
};

const elements = {
  form: document.getElementById("messageForm"),
  nicknameInput: document.getElementById("nicknameInput"),
  nicknameError: document.getElementById("nicknameError"),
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
  deletePasscodeGroup: document.getElementById("deletePasscodeGroup"),
  deletePasscodeInput: document.getElementById("deletePasscodeInput"),
  deletePasscodeError: document.getElementById("deletePasscodeError"),
  deleteDialogMessage: document.getElementById("deleteDialogMessage"),
  cancelDeleteBtn: document.getElementById("cancelDeleteBtn"),
  confirmDeleteBtn: document.getElementById("confirmDeleteBtn")
};

const state = {
  deleteRequiresPasscode: false,
  configLoaded: false,
  pendingDelete: null
};

const api = {
  async getConfig() {
    const response = await fetch("/api/config");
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

  async deleteMessage(id, passcode) {
    const headers = {};

    if (passcode) {
      headers["X-Delete-Passcode"] = passcode;
    }

    const response = await fetch(`/api/messages/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers
    });

    return parseJsonResponse(response);
  }
};

elements.form.addEventListener("submit", handleSubmit);
elements.contentInput.addEventListener("input", updateContentCounter);
elements.messageList.addEventListener("click", handleMessageListClick);
elements.deleteConfirmForm.addEventListener("submit", handleDeleteConfirm);
elements.cancelDeleteBtn.addEventListener("click", closeDeleteDialog);
elements.deleteDialog.addEventListener("close", resetDeleteDialog);

updateContentCounter();
loadConfig();
loadMessages();

async function loadConfig() {
  try {
    const config = await api.getConfig();
    state.deleteRequiresPasscode = Boolean(config.deleteRequiresPasscode);
  } catch (error) {
    state.deleteRequiresPasscode = false;
  } finally {
    state.configLoaded = true;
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

async function handleMessageListClick(event) {
  const deleteButton = event.target.closest("[data-action='delete-message']");

  if (!deleteButton) {
    return;
  }

  const messageItem = deleteButton.closest("[data-message-id]");

  if (!messageItem) {
    return;
  }

  if (!state.configLoaded) {
    await loadConfig();
  }

  openDeleteDialog(messageItem, deleteButton);
}

async function handleDeleteConfirm(event) {
  event.preventDefault();

  if (!state.pendingDelete) {
    closeDeleteDialog();
    return;
  }

  const passcode = elements.deletePasscodeInput.value;

  clearDeleteDialogMessage();

  if (state.deleteRequiresPasscode && !passcode) {
    elements.deletePasscodeInput.setAttribute("aria-invalid", "true");
    elements.deletePasscodeError.textContent = "请输入删除口令";
    return;
  }

  await deletePendingMessage(passcode);
}

function openDeleteDialog(messageItem, deleteButton) {
  const nickname = messageItem.querySelector(".message-meta strong")?.textContent || "匿名用户";
  const content = messageItem.querySelector(".message-content")?.textContent || "";

  state.pendingDelete = {
    id: messageItem.dataset.messageId,
    button: deleteButton
  };

  elements.deletePreview.textContent = `${nickname}：${truncateText(content, 90)}`;
  elements.deletePasscodeGroup.hidden = !state.deleteRequiresPasscode;
  elements.deletePasscodeInput.required = state.deleteRequiresPasscode;
  elements.deletePasscodeInput.value = "";
  clearDeleteDialogMessage();

  if (typeof elements.deleteDialog.showModal === "function") {
    elements.deleteDialog.showModal();

    if (state.deleteRequiresPasscode) {
      elements.deletePasscodeInput.focus();
    } else {
      elements.confirmDeleteBtn.focus();
    }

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

  const passcode = state.deleteRequiresPasscode
    ? window.prompt("请输入删除口令") || ""
    : "";

  await deletePendingMessage(passcode);
}

async function deletePendingMessage(passcode) {
  const pendingDelete = state.pendingDelete;

  if (!pendingDelete) {
    return;
  }

  setDeleteDialogBusy(true);
  pendingDelete.button.disabled = true;

  try {
    await api.deleteMessage(pendingDelete.id, passcode);
    closeDeleteDialog();
    showFormMessage("留言已删除", "success");
    await loadMessages();
  } catch (error) {
    pendingDelete.button.disabled = false;
    revealDeletePasscodeField(error);
    showDeleteDialogMessage(error.message || "删除留言失败", "error");
  } finally {
    setDeleteDialogBusy(false);
  }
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

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete-message";
  deleteButton.textContent = "删除";

  meta.append(nickname, time, deleteButton);

  const content = document.createElement("p");
  content.className = "message-content";
  content.textContent = message.content;

  item.append(meta, content);

  return item;
}

async function parseJsonResponse(response) {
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
    nickname: elements.nicknameInput.value,
    content: elements.contentInput.value
  };
}

function validateMessage(data) {
  const nickname = data.nickname.trim().replace(/\s+/g, " ");
  const content = data.content.trim();
  const errors = {};

  if (!nickname) {
    errors.nickname = "请输入昵称";
  } else if (nickname.length > LIMITS.nicknameMaxLength) {
    errors.nickname = `昵称不能超过 ${LIMITS.nicknameMaxLength} 个字符`;
  }

  if (!content) {
    errors.content = "请输入留言内容";
  } else if (content.length > LIMITS.contentMaxLength) {
    errors.content = `留言不能超过 ${LIMITS.contentMaxLength} 个字符`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    value: { nickname, content },
    errors
  };
}

function showValidationErrors(errors) {
  if (errors.nickname) {
    elements.nicknameInput.setAttribute("aria-invalid", "true");
    elements.nicknameError.textContent = errors.nickname;
  }

  if (errors.content) {
    elements.contentInput.setAttribute("aria-invalid", "true");
    elements.contentError.textContent = errors.content;
  }
}

function clearFieldErrors() {
  elements.nicknameInput.removeAttribute("aria-invalid");
  elements.contentInput.removeAttribute("aria-invalid");
  elements.nicknameError.textContent = "";
  elements.contentError.textContent = "";
}

function clearDeleteDialogMessage() {
  elements.deletePasscodeInput.removeAttribute("aria-invalid");
  elements.deletePasscodeError.textContent = "";
  elements.deleteDialogMessage.textContent = "";
  elements.deleteDialogMessage.dataset.type = "";
}

function updateContentCounter() {
  const length = elements.contentInput.value.length;
  elements.contentCounter.textContent = `${length} / ${LIMITS.contentMaxLength}`;
}

function setSubmitting(isSubmitting) {
  elements.submitBtn.disabled = isSubmitting;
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

function revealDeletePasscodeField(error) {
  if (error.status !== 403 || state.deleteRequiresPasscode) {
    return;
  }

  state.deleteRequiresPasscode = true;
  elements.deletePasscodeGroup.hidden = false;
  elements.deletePasscodeInput.required = true;
  elements.deletePasscodeInput.focus();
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
  elements.deletePasscodeInput.value = "";
  clearDeleteDialogMessage();
  setDeleteDialogBusy(false);
}

function setDeleteDialogBusy(isBusy) {
  elements.cancelDeleteBtn.disabled = isBusy;
  elements.confirmDeleteBtn.disabled = isBusy;
  elements.deletePasscodeInput.disabled = isBusy;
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
