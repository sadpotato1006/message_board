const AUTH_LIMITS = {
  usernameMinLength: 3,
  usernameMaxLength: 20,
  nicknameMaxLength: 20,
  passwordMinLength: 1,
  passwordMaxLength: 64
};

function validateRegisterInput(body) {
  const username = normalizeUsername(body && body.username);
  const nickname = normalizeNickname(body && body.nickname);
  const password = normalizePassword(body && body.password);
  const errors = {};

  validateUsername(username, errors);
  validateNickname(nickname, errors);
  validatePassword(password, errors);

  return {
    isValid: Object.keys(errors).length === 0,
    value: { username, nickname, password },
    errors
  };
}

function validateLoginInput(body) {
  const username = normalizeUsername(body && body.username);
  const password = normalizePassword(body && body.password);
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

function validateUsername(username, errors) {
  if (!username) {
    errors.username = "请输入用户名";
  } else if (
    username.length < AUTH_LIMITS.usernameMinLength ||
    username.length > AUTH_LIMITS.usernameMaxLength
  ) {
    errors.username = `用户名长度需要在 ${AUTH_LIMITS.usernameMinLength}-${AUTH_LIMITS.usernameMaxLength} 个字符之间`;
  } else if (!/^[a-z0-9_]+$/.test(username)) {
    errors.username = "用户名只能包含小写字母、数字和下划线";
  }
}

function validateNickname(nickname, errors) {
  if (!nickname) {
    errors.nickname = "请输入昵称";
  } else if (nickname.length > AUTH_LIMITS.nicknameMaxLength) {
    errors.nickname = `昵称不能超过 ${AUTH_LIMITS.nicknameMaxLength} 个字符`;
  }
}

function validatePassword(password, errors) {
  if (!password) {
    errors.password = "请输入密码";
  } else if (
    password.length < AUTH_LIMITS.passwordMinLength ||
    password.length > AUTH_LIMITS.passwordMaxLength
  ) {
    errors.password = `密码长度需要在 ${AUTH_LIMITS.passwordMinLength}-${AUTH_LIMITS.passwordMaxLength} 个字符之间`;
  }
}

function normalizeUsername(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().toLowerCase();
}

function normalizeNickname(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().replace(/\s+/g, " ");
}

function normalizePassword(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value;
}

module.exports = {
  AUTH_LIMITS,
  validateLoginInput,
  validateRegisterInput
};
