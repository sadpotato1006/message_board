const { createApp } = require("./src/app");
const { ensureMessageStore } = require("./src/services/messageStore");
const { ensureUserStore } = require("./src/services/userStore");

const PORT = process.env.PORT || 3000;

async function startServer() {
  await ensureMessageStore();
  await ensureUserStore();

  const app = createApp();

  app.listen(PORT, () => {
    console.log(`服务器已启动：http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("服务器启动失败：", error);
  process.exit(1);
});
