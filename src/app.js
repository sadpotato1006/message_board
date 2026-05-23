const express = require("express");
const path = require("path");
const { attachCurrentUser } = require("./middleware/auth");
const authRoutes = require("./routes/authRoutes");
const messageRoutes = require("./routes/messageRoutes");

function createApp() {
  const app = express();

  app.use(express.json({ limit: "20kb" }));
  app.use(express.static(path.join(__dirname, "..", "public")));

  app.use(attachCurrentUser);
  app.use("/api/auth", authRoutes);
  app.use("/api/messages", messageRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: "没有找到请求的资源" });
  });

  app.use((error, req, res, next) => {
    console.error(error);
    res.status(500).json({ error: "服务器内部错误" });
  });

  return app;
}

module.exports = { createApp };
