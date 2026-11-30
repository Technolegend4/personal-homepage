# persona-worker · AI 分身后端

> Cloudflare Worker 代理，把前端的请求转发给 DeepSeek 大模型。
> 不存任何 Key 在前端，不暴露任何服务端逻辑给访客。

---

## ⚠️ 调试 / 测试必须挂 VPN

`*.workers.dev` 在中国大陆被 GFW 双重封锁（DNS 污染 + SNI 复位）。**本地调试、curl 测试、浏览器打开主页** 全都需要挂代理（WARP / 任意梯子）。

详见根目录 `../README.md`。

---

## 📦 文件说明

| 文件 | 用途 |
|------|------|
| `src/index.js` | Worker 主入口：CORS / 健康检查 / DeepSeek 代理 / KV 限流 |
| `src/system-prompt.js` | 分身人设 + 事实清单 + 回答规则（改这里就改"大脑"） |
| `wrangler.toml` | 模型、BaseURL、限流等配置 |
| `package.json` | wrangler 脚本（dev / deploy / tail / secret:put） |
| `.dev.vars` | 本地开发的 DeepSeek Key（gitignore） |
| `deploy.cmd` | 绕开 wrangler 交互的一键部署脚本 |
| `test.cmd` | 挂 VPN 后的一键验证脚本 |

---

## 🔑 本地开发

```cmd
cd persona-worker
npm install
echo DEEPSEEK_API_KEY=sk-你的Key > .dev.vars
npm run dev
```

本地默认监听 `http://localhost:8787`。

测试：
```cmd
curl http://localhost:8787/
curl -X POST http://localhost:8787/ -H "Content-Type: application/json" --data "{\"question\":\"你是谁？\",\"history\":[]}"
```

---

## 🚀 部署到 Cloudflare

### 方式 A：wrangler（首选，要用 Windows Terminal 避免卡死）

```cmd
npx wrangler deploy --name persona-worker
```

`--name` 必须带，新版 wrangler 默认不会从 `wrangler.toml` 读 name。

### 方式 B：deploy.cmd（绕开 wrangler 的 cmd 渲染问题）

```cmd
deploy.cmd
```

直接走 Cloudflare REST API 上传代码 + 设置 secret。需要环境变量 `CLOUDFLARE_API_TOKEN` 已设。

### 设置 / 更新 DeepSeek Key

```cmd
npx wrangler secret put DEEPSEEK_API_KEY
```

按提示粘贴，回车。

---

## 🧬 接口约定

### 健康检查 `GET /`

```json
{"ok":true,"service":"persona-worker","model":"deepseek-chat","hasKey":true,"rateLimit":"off (no KV bound)"}
```

### 问答 `POST /`

请求：
```json
{
  "question": "你做过什么项目？",
  "history": [
    {"role": "user", "content": "..."},
    {"role": "assistant", "content": "..."}
  ],
  "model": "deepseek-chat"   // 可选，覆盖默认模型
}
```

响应（成功）：
```json
{
  "answer": "我做过...",
  "model": "deepseek-chat"
}
```

响应（错误）：
```json
{"error":"empty_question","detail":""}
{"error":"rate_limited","detail":"too many requests, slow down"}
{"error":"upstream_error","status":401,"detail":"..."}
{"error":"server_misconfigured","detail":"DEEPSEEK_API_KEY not set"}
```

---

## 🔐 安全设计

- DeepSeek Key 通过 `wrangler secret put` 注入 Workers Secret Storage，**加密存储**
- Worker 响应里**绝不返回** Key
- CORS 设为 `*`（前端直连）
- 限流按 IP（CF-Connecting-IP），每分钟 N 次（需绑 KV namespace）
- 输入校验：question 截断 2000 字符，history 截断最近 8 条且每条 2000 字符
- 不暴露内部错误堆栈，错误信息截断 300 字符

---

## 🐛 故障排查

参见根目录 `../README.md`。
