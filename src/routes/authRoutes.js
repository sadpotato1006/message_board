const express = require("express");
const { validateLoginInput, validateRegisterInput } = require("../validation/authValidation");
const {
  createUser,
  findUserByUsername,
  verifyUserPassword
} = require("../services/userStore");
const {
  createClearSessionCookie,
  createSession,
  createSessionCookie,
  deleteSession
} = require("../services/sessionStore");

const router = express.Router();

// 前端刷新页面时用这个接口恢复 state.currentUser。
router.get("/me", (req, res) => {
  res.json({ user: req.currentUser || null });
});

router.post("/register", asyncHandler(async (req, res) => {
  const result = validateRegisterInput(req.body);

  if (!result.isValid) {
    return res.status(400).json({
      error: "注册信息不符合要求",
      errors: result.errors
    });
  }

  const existingUser = await findUserByUsername(result.value.username);

  if (existingUser) {
    return res.status(409).json({
      error: "用户名已被注册",
      errors: { username: "用户名已被注册" }
    });
  }

  const user = await createUser(result.value);

  if (!user) {
    return res.status(409).json({
      error: "用户名已被注册",
      errors: { username: "用户名已被注册" }
    });
  }

  const token = createSession(user.id);

  // Set-Cookie 是响应头，告诉浏览器保存登录 cookie。
  res.setHeader("Set-Cookie", createSessionCookie(token));
  signInUser(res, user);
  res.status(201).json({ user });
}));

router.post("/login", asyncHandler(async (req, res) => {
  const result = validateLoginInput(req.body);

  if (!result.isValid) {
    return res.status(400).json({
      error: "登录信息不符合要求",
      errors: result.errors
    });
  }

  const user = await verifyUserPassword(result.value.username, result.value.password);

  if (!user) {
    return res.status(401).json({ error: "用户名或密码不正确" });
  }

  const token = createSession(user.id);
  // 登录成功后同样创建 session，并让浏览器保存 token。
  res.setHeader("Set-Cookie", createSessionCookie(token));
  signInUser(res, user);
  res.json({ user });
}));

router.post("/logout", (req, res) => {
  // 退出要同时清服务端 session 和浏览器 cookie。
  if (req.sessionToken) {
    deleteSession(req.sessionToken);
  }

  res.setHeader("Set-Cookie", createClearSessionCookie());
  // 204 表示成功但没有响应体，前端不能再解析 JSON。
  res.status(204).end();
});

function asyncHandler(routeHandler) {
  return (req, res, next) => {
    Promise.resolve(routeHandler(req, res, next)).catch(next);
  };
}

function signInUser(res, user){
  const token = createSession(user.id);
  res.setHeader("Set-Cookie", createSessionCookie(token));
}
module.exports = router;
