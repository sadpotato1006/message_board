# Message Board 留言板

一个基于 Node.js + Express 的简易留言板项目。用户可以注册账号、登录、发布留言、查看所有留言，并且只能删除自己发布的留言。用户和留言数据会保存到本地 JSON 文件中。

## 功能

- 账号注册、登录、退出登录。
- 登录后发布留言，未登录用户只能查看留言。
- 展示留言列表，包含昵称、内容、发布时间和当前用户的删除权限。
- 作者本人可以删除自己的留言，其他用户不能删除。
- 前后端都会校验账号、昵称、密码和留言内容。
- 用户数据保存到 `data/users.json`，留言数据保存到 `data/messages.json`。
- 提供 API 冒烟测试脚本，覆盖注册、发帖、列表、权限删除和退出登录等核心流程。

## 技术栈

- Node.js
- Express
- 原生 HTML / CSS / JavaScript
- 本地 JSON 文件存储

## 项目结构

```text
message-board/
  data/
    messages.json
    users.json
  public/
    index.html
    login.html
    register.html
    app.js
    auth.js
    styles.css
  scripts/
    smoke-test.js
  src/
    app.js
    middleware/
      auth.js
    routes/
      authRoutes.js
      messageRoutes.js
    services/
      messageStore.js
      sessionStore.js
      userStore.js
    validation/
      authValidation.js
      messageValidation.js
  server.js
  package.json
```

主要文件说明：

| 文件 | 作用 |
| --- | --- |
| `server.js` | 启动服务，并确保数据文件存在 |
| `src/app.js` | 创建 Express 应用，挂载静态文件、登录注册 API 和留言 API |
| `src/middleware/auth.js` | 从 Cookie 读取会话，并提供登录权限校验 |
| `src/routes/authRoutes.js` | 注册、登录、退出登录、获取当前用户 API |
| `src/routes/messageRoutes.js` | 留言列表、发布留言、删除留言 API |
| `src/services/userStore.js` | 用户读写、密码哈希、账号查询和校验 |
| `src/services/sessionStore.js` | 内存会话和登录 Cookie 管理 |
| `src/services/messageStore.js` | 留言读写、创建和删除 |
| `src/validation/authValidation.js` | 注册和登录输入校验 |
| `src/validation/messageValidation.js` | 留言输入校验 |
| `public/index.html` | 留言板主页 |
| `public/login.html` | 独立登录页 |
| `public/register.html` | 独立注册页 |
| `public/app.js` | 留言板主页交互逻辑 |
| `public/auth.js` | 登录页和注册页交互逻辑 |
| `scripts/smoke-test.js` | API 冒烟测试 |

## 安装依赖

```bash
npm install
```

## 启动项目

```bash
npm start
```

默认访问地址：

```text
http://localhost:3000
```

如需修改端口，可以设置 `PORT` 环境变量。

PowerShell 示例：

```powershell
$env:PORT="3001"; npm start
```

macOS / Linux 示例：

```bash
PORT=3001 npm start
```

## 使用流程

1. 打开 `http://localhost:3000`。
2. 注册账号，用户名会自动转换为小写。
3. 登录后发布留言。
4. 在留言列表中查看所有留言。
5. 只能删除当前账号自己发布的留言。

## API

### 获取当前登录用户

```http
GET /api/auth/me
```

响应示例：

```json
{
  "user": {
    "id": "user-id",
    "username": "alice",
    "nickname": "Alice",
    "createdAt": "2026-05-24T10:00:00.000Z"
  }
}
```

未登录时：

```json
{
  "user": null
}
```

### 注册

```http
POST /api/auth/register
Content-Type: application/json
```

请求体：

```json
{
  "username": "alice",
  "nickname": "Alice",
  "password": "secret1"
}
```

注册成功会返回 `201`，并通过 `Set-Cookie` 写入登录会话。

### 登录

```http
POST /api/auth/login
Content-Type: application/json
```

请求体：

```json
{
  "username": "alice",
  "password": "secret1"
}
```

登录成功会返回当前用户，并通过 `Set-Cookie` 写入登录会话。

### 退出登录

```http
POST /api/auth/logout
```

成功时返回 `204`，并清除登录 Cookie。

### 获取留言列表

```http
GET /api/messages
```

响应示例：

```json
[
  {
    "id": "message-id",
    "userId": "user-id",
    "username": "alice",
    "nickname": "Alice",
    "content": "这是一条留言",
    "createdAt": "2026-05-24T10:00:00.000Z",
    "canDelete": true
  }
]
```

`canDelete` 表示当前登录用户是否可以删除这条留言。

### 发布留言

```http
POST /api/messages
Content-Type: application/json
```

需要先登录。请求体：

```json
{
  "content": "这是一条留言"
}
```

### 删除留言

```http
DELETE /api/messages/:id
```

需要先登录，并且只能删除自己的留言。

常见响应：

| 状态码 | 含义 |
| --- | --- |
| `200` | 删除成功 |
| `401` | 未登录 |
| `403` | 不是留言作者，不能删除 |
| `404` | 没有找到这条留言 |

## 校验规则

| 字段 | 规则 |
| --- | --- |
| `username` | 必填，3-20 个字符，只能包含小写字母、数字和下划线 |
| `nickname` | 必填，最多 20 个字符 |
| `password` | 必填，6-64 个字符 |
| `content` | 必填，最多 200 个字符 |

## 测试

运行语法检查和 API 冒烟测试：

```bash
npm test
```

测试脚本会临时启动 Express 应用，检查未登录限制、注册、重复用户名、发布留言、列表权限、跨用户删除限制、作者删除和退出登录。测试结束后会恢复 `data/messages.json` 和 `data/users.json` 的原始内容。

## 数据存储和会话

- 留言数据保存在 `data/messages.json`。
- 用户数据保存在 `data/users.json`，密码会使用随机盐和 PBKDF2 哈希后保存。
- 登录会话保存在服务端内存中，Cookie 名称为 `message_board_session`，有效期为 7 天。
- 因为会话是内存存储，重启服务后需要重新登录。

这个项目适合本地学习和演示。如果要用于生产环境，建议替换为数据库存储、持久化会话、HTTPS、CSRF 防护和更完整的安全策略。
