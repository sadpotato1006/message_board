const LIMITS = {
  contentMaxLength: 200
};

function validateMessageInput(body) {
  const content = normalizeContent(body && body.content);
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
