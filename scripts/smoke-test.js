const fs = require("fs/promises");
const path = require("path");
const { createApp } = require("../src/app");
const { ensureMessageStore } = require("../src/services/messageStore");
const { ensureUserStore } = require("../src/services/userStore");

const MESSAGES_FILE = path.join(__dirname, "..", "data", "messages.json");
const USERS_FILE = path.join(__dirname, "..", "data", "users.json");

async function main() {
  await ensureMessageStore();
  await ensureUserStore();

  const messagesSnapshot = await fs.readFile(MESSAGES_FILE, "utf8");
  const usersSnapshot = await fs.readFile(USERS_FILE, "utf8");
  const server = await listen(createApp());
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const anonymousCreateResponse = await fetch(`${baseUrl}/api/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ content: "匿名留言" })
    });

    assert(anonymousCreateResponse.status === 401, "未登录时不能发布留言");

    const aliceCookie = await registerUser(baseUrl, {
      username: "alice_test",
      nickname: "Alice",
      password: "secret1"
    });

    const bobCookie = await registerUser(baseUrl, {
      username: "bob_test",
      nickname: "Bob",
      password: "secret2"
    });

    const duplicateResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        username: "alice_test",
        nickname: "Alice 2",
        password: "secret1"
      })
    });

    assert(duplicateResponse.status === 409, "重复用户名应该返回 409");

    const createResponse = await fetch(`${baseUrl}/api/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: aliceCookie
      },
      body: JSON.stringify({ content: "Alice 的留言" })
    });

    assert(createResponse.status === 201, "登录后创建留言应该返回 201");

    const createdMessage = await createResponse.json();
    assert(createdMessage.id, "新留言应该包含 id");
    assert(createdMessage.nickname === "Alice", "新留言应该使用登录用户昵称");
    assert(createdMessage.userId, "新留言应该绑定用户 id");

    const anonymousListResponse = await fetch(`${baseUrl}/api/messages`);
    const anonymousMessages = await anonymousListResponse.json();
    const anonymousMessage = anonymousMessages.find((message) => message.id === createdMessage.id);
    assert(anonymousMessage.canDelete === false, "未登录列表不应该允许删除留言");

    const aliceListResponse = await fetch(`${baseUrl}/api/messages`, {
      headers: {
        Cookie: aliceCookie
      }
    });
    const aliceMessages = await aliceListResponse.json();
    const aliceMessage = aliceMessages.find((message) => message.id === createdMessage.id);
    assert(aliceMessage.canDelete === true, "作者本人应该能看到删除权限");

    const bobDeleteResponse = await fetch(
      `${baseUrl}/api/messages/${encodeURIComponent(createdMessage.id)}`,
      {
        method: "DELETE",
        headers: {
          Cookie: bobCookie
        }
      }
    );

    assert(bobDeleteResponse.status === 403, "其他用户不能删除这条留言");

    const aliceDeleteResponse = await fetch(
      `${baseUrl}/api/messages/${encodeURIComponent(createdMessage.id)}`,
      {
        method: "DELETE",
        headers: {
          Cookie: aliceCookie
        }
      }
    );

    assert(aliceDeleteResponse.status === 200, "作者本人删除留言应该返回 200");

    const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: {
        Cookie: aliceCookie
      }
    });

    assert(logoutResponse.status === 204, "退出登录应该返回 204");

    console.log("api smoke test passed");
  } finally {
    await fs.writeFile(MESSAGES_FILE, messagesSnapshot, "utf8");
    await fs.writeFile(USERS_FILE, usersSnapshot, "utf8");
    await close(server);
  }
}

async function registerUser(baseUrl, user) {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(user)
  });

  assert(response.status === 201, `${user.username} 注册应该返回 201`);

  const cookie = extractCookie(response);
  assert(cookie, `${user.username} 注册后应该返回登录 Cookie`);

  return cookie;
}

function extractCookie(response) {
  const setCookie = response.headers.get("set-cookie") || "";
  return setCookie.split(";")[0];
}

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
