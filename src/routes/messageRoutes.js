const express = require("express");
const {
  addMessage,
  deleteMessage,
  getMessages
} = require("../services/messageStore");
const {
  DELETE_PASSCODE_HEADER,
  isDeletePasscodeConfigured,
  verifyDeletePasscode
} = require("../services/deleteAuthorization");
const { validateMessageInput } = require("../validation/messageValidation");

const router = express.Router();

router.get("/", asyncHandler(async (req, res) => {
  const messages = await getMessages();
  res.json(messages);
}));

router.post("/", asyncHandler(async (req, res) => {
  const result = validateMessageInput(req.body);

  if (!result.isValid) {
    return res.status(400).json({
      error: "留言内容不符合要求",
      errors: result.errors
    });
  }

  const message = await addMessage(result.value);
  res.status(201).json(message);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  if (
    isDeletePasscodeConfigured() &&
    !verifyDeletePasscode(req.get(DELETE_PASSCODE_HEADER))
  ) {
    return res.status(403).json({ error: "删除口令不正确" });
  }

  const deletedMessage = await deleteMessage(req.params.id);

  if (!deletedMessage) {
    return res.status(404).json({ error: "没有找到这条留言" });
  }

  res.json({ message: deletedMessage });
}));

function asyncHandler(routeHandler) {
  return (req, res, next) => {
    Promise.resolve(routeHandler(req, res, next)).catch(next);
  };
}

module.exports = router;
