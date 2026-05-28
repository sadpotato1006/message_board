const express = require("express");
const {
  addMessage,
  deleteMessage,
  getMessages
} = require("../services/messageStore");
const { requireAuth } = require("../middleware/auth");
const { validateMessageInput } = require("../validation/messageValidation");

const router = express.Router();

router.get("/", asyncHandler(async (req, res) => {
  const messages = await getMessages();
  // canDelete 由后端按当前用户计算，前端只负责显示按钮。
  res.json(messages.map((message) => ({
    ...message,
    canDelete: Boolean(req.currentUser && message.userId === req.currentUser.id)
  })));
}));

router.post("/", requireAuth, asyncHandler(async (req, res) => {
  const result = validateMessageInput(req.body);

  if (!result.isValid) {
    return res.status(400).json({
      error: "留言内容不符合要求",
      errors: result.errors
    });
  }

  const message = await addMessage(result.value, req.currentUser);
  res.status(201).json(message);
}));

router.delete("/:id", requireAuth, asyncHandler(async (req, res) => {
  const deletedMessage = await deleteMessage(req.params.id, req.currentUser.id);

  if (deletedMessage === false) {
    return res.status(403).json({ error: "只能删除自己的留言" });
  }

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
