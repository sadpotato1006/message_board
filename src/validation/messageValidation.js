const LIMITS = {
  nicknameMaxLength: 20,
  contentMaxLength: 200
};

function validateMessageInput(body) {
  const nickname = normalizeNickname(body && (body.nickname || body.name));
  const content = normalizeContent(body && body.content);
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

function normalizeNickname(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().replace(/\s+/g, " ");
}

function normalizeContent(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

module.exports = {
  LIMITS,
  validateMessageInput
};
