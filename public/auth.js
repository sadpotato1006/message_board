const LIMITS = {
  usernameMinLength: 3,
  usernameMaxLength: 20,
  nicknameMaxLength: 20,
  passwordMinLength: 1,
  passwordMaxLength: 64
};

const page = document.body.dataset.authPage;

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
  }
};

const loginElements = {
  form: document.getElementById("loginForm"),
  usernameInput: document.getElementById("loginUsernameInput"),
  passwordInput: document.getElementById("loginPasswordInput"),
  usernameError: document.getElementById("loginUsernameError"),
  passwordError: document.getElementById("loginPasswordError"),
  message: document.getElementById("loginMessage"),
  button: document.getElementById("loginBtn")
};

const registerElements = {
  form: document.getElementById("registerForm"),
  usernameInput: document.getElementById("registerUsernameInput"),
  nicknameInput: document.getElementById("registerNicknameInput"),
  passwordInput: document.getElementById("registerPasswordInput"),
  usernameError: document.getElementById("registerUsernameError"),
  nicknameError: document.getElementById("registerNicknameError"),
  passwordError: document.getElementById("registerPasswordError"),
  message: document.getElementById("registerMessage"),
  button: document.getElementById("registerBtn")
};

if (page === "login") {
  loginElements.form.addEventListener("submit", handleLogin);
}

if (page === "register") {
  registerElements.form.addEventListener("submit", handleRegister);
}

initAuthPage();

async function initAuthPage() {
  try {
    const data = await api.currentUser();

    if (data.user) {
      window.location.replace("/");
      return;
    }
  } catch (error) {
    // 认证页可以在获取状态失败时继续使用表单。
  }

  if (page === "login") {
    loginElements.usernameInput.focus();
    return;
  }

  if (page === "register") {
    registerElements.usernameInput.focus();
  }
}

async function handleLogin(event) {
  event.preventDefault();

  const formData = {
    username: loginElements.usernameInput.value,
    password: loginElements.passwordInput.value
  };
  const validation = validateLogin(formData);

  clearLoginErrors();

  if (!validation.isValid) {
    showLoginErrors(validation.errors);
    return;
  }

  setLoginBusy(true);

  try {
    await api.login(validation.value);
    loginElements.passwordInput.value = "";
    window.location.assign("/");
  } catch (error) {
    showLoginErrors(error.errors || {});
    showLoginMessage(error.message || "登录失败", "error");
  } finally {
    setLoginBusy(false);
  }
}

async function handleRegister(event) {
  event.preventDefault();

  const formData = {
    username: registerElements.usernameInput.value,
    nickname: registerElements.nicknameInput.value,
    password: registerElements.passwordInput.value
  };
  const validation = validateRegister(formData);

  clearRegisterErrors();

  if (!validation.isValid) {
    showRegisterErrors(validation.errors);
    return;
  }

  setRegisterBusy(true);

  try {
    await api.register(validation.value);
    registerElements.passwordInput.value = "";
    window.location.assign("/");
  } catch (error) {
    showRegisterErrors(error.errors || {});
    showRegisterMessage(error.message || "注册失败", "error");
  } finally {
    setRegisterBusy(false);
  }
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

function showLoginErrors(errors) {
  if (errors.username) {
    loginElements.usernameInput.setAttribute("aria-invalid", "true");
    loginElements.usernameError.textContent = errors.username;
  }

  if (errors.password) {
    loginElements.passwordInput.setAttribute("aria-invalid", "true");
    loginElements.passwordError.textContent = errors.password;
  }
}

function showRegisterErrors(errors) {
  if (errors.username) {
    registerElements.usernameInput.setAttribute("aria-invalid", "true");
    registerElements.usernameError.textContent = errors.username;
  }

  if (errors.nickname) {
    registerElements.nicknameInput.setAttribute("aria-invalid", "true");
    registerElements.nicknameError.textContent = errors.nickname;
  }

  if (errors.password) {
    registerElements.passwordInput.setAttribute("aria-invalid", "true");
    registerElements.passwordError.textContent = errors.password;
  }
}

function clearLoginErrors() {
  loginElements.usernameInput.removeAttribute("aria-invalid");
  loginElements.passwordInput.removeAttribute("aria-invalid");
  loginElements.usernameError.textContent = "";
  loginElements.passwordError.textContent = "";
  showLoginMessage("", "");
}

function clearRegisterErrors() {
  registerElements.usernameInput.removeAttribute("aria-invalid");
  registerElements.nicknameInput.removeAttribute("aria-invalid");
  registerElements.passwordInput.removeAttribute("aria-invalid");
  registerElements.usernameError.textContent = "";
  registerElements.nicknameError.textContent = "";
  registerElements.passwordError.textContent = "";
  showRegisterMessage("", "");
}

function setLoginBusy(isBusy) {
  loginElements.button.disabled = isBusy;
  loginElements.button.textContent = isBusy ? "登录中..." : "登录";
}

function setRegisterBusy(isBusy) {
  registerElements.button.disabled = isBusy;
  registerElements.button.textContent = isBusy ? "注册中..." : "注册";
}

function showLoginMessage(message, type) {
  loginElements.message.textContent = message;
  loginElements.message.dataset.type = type;
}

function showRegisterMessage(message, type) {
  registerElements.message.textContent = message;
  registerElements.message.dataset.type = type;
}

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}
