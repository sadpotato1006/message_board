const fs = require("fs/promises");
const path = require("path");
const { createApp } = require("../src/app");
const { ensureMessageStore } = require("../src/services/messageStore");

const DATA_FILE = path.join(__dirname, "..", "data", "messages.json");

async function main() {
  const originalDeletePasscode = process.env.DELETE_PASSCODE;
  process.env.DELETE_PASSCODE = "smoke-delete-passcode";

  await ensureMessageStore();

  const snapshot = await fs.readFile(DATA_FILE, "utf8");
  const server = await listen(createApp());
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const configResponse = await fetch(`${baseUrl}/api/config`);
    const config = await configResponse.json();
    assert(config.deleteRequiresPasscode === true, "设置删除口令后接口应该要求口令");

    const invalidResponse = await fetch(`${baseUrl}/api/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ nickname: "", content: "" })
    });

    assert(invalidResponse.status === 400, "空昵称和空留言应该返回 400");

    const createResponse = await fetch(`${baseUrl}/api/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ nickname: "测试用户", content: "测试留言" })
    });

    assert(createResponse.status === 201, "创建留言应该返回 201");

    const createdMessage = await createResponse.json();
    assert(createdMessage.id, "新留言应该包含 id");
    assert(createdMessage.nickname === "测试用户", "新留言应该保存昵称");
    assert(createdMessage.createdAt, "新留言应该包含创建时间");

    const listResponse = await fetch(`${baseUrl}/api/messages`);
    const messages = await listResponse.json();
    assert(Array.isArray(messages), "留言列表应该是数组");
    assert(
      messages.some((message) => message.id === createdMessage.id),
      "创建后的留言应该能从列表中读到"
    );

    const blockedDeleteResponse = await fetch(
      `${baseUrl}/api/messages/${encodeURIComponent(createdMessage.id)}`,
      { method: "DELETE" }
    );

    assert(blockedDeleteResponse.status === 403, "没有删除口令时应该拒绝删除");

    const deleteResponse = await fetch(
      `${baseUrl}/api/messages/${encodeURIComponent(createdMessage.id)}`,
      {
        method: "DELETE",
        headers: {
          "X-Delete-Passcode": "smoke-delete-passcode"
        }
      }
    );

    assert(deleteResponse.status === 200, "删除已有留言应该返回 200");

    console.log("api smoke test passed");
  } finally {
    await fs.writeFile(DATA_FILE, snapshot, "utf8");
    await close(server);

    if (originalDeletePasscode === undefined) {
      delete process.env.DELETE_PASSCODE;
    } else {
      process.env.DELETE_PASSCODE = originalDeletePasscode;
    }
  }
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
