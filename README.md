# DEEP 个人主页 · AI 分身项目

> 单文件 HTML 个人主页 + Cloudflare Worker + DeepSeek 真实对话分身

---

## ⚠️ 重要：访问 AI 分身 / Worker 必须使用 VPN（梯子）

`*.workers.dev` 在中国大陆被 GFW 双重封锁：

1. **DNS 污染**：所有国内 DNS（电信、阿里、DNSPod、114）都把 `*.workers.dev` 解析到 Facebook 的 IP（`69.171.224.40` 等）
2. **SNI 复位**：即使手动指定 Cloudflare IP，TLS 握手中的 SNI 字段 `persona-worker.mengfanrui.workers.dev` 也会被 RST

**结论**：国内网络下**裸连 100% 失败**。要测试、调试、访问分身，必须挂代理。

### 推荐方案

| 工具 | 说明 | 适用场景 |
|------|------|---------|
| **Cloudflare WARP** | Cloudflare 官方免费 VPN（基于 WireGuard） | 本地调试首选，零配置 |
| 任意海外代理 / SSR / V2Ray | 已有代理工具 | 已经有梯子就用这个 |
| 海外服务器转发 | `ssh -D` / `nginx stream` | 服务器党 |

- WARP 下载：https://1.1.1.1/
- 挂上之后浏览器会自动走代理；cmd / curl 需要额外指定代理或者用 WARP 的本地端口

---

## 📦 项目结构

```
DEEP 个人主页/
├── index.html                # 个人主页（前端：HTML+CSS+JS，单文件）
├── README.md                  # 本文档
└── persona-worker/            # AI 分身后端（Cloudflare Worker）
    ├── src/
    │   ├── index.js           # Worker 主入口（CORS / 健康检查 / DeepSeek 代理 / 限流）
    │   └── system-prompt.js   # 分身人设 + 事实清单 + 回答规则
    ├── wrangler.toml          # Worker 配置（model / baseUrl / maxTokens / rate）
    ├── package.json           # wrangler 脚本
    ├── deploy.cmd             # 一键部署（Cloudflare API 直传，绕开 wrangler 交互）
    ├── test.cmd               # 一键测试（需要 VPN）
    ├── .dev.vars              # 本地开发用 DeepSeek Key（已 gitignore）
    ├── .gitignore
    └── README.md              # Worker 专属文档
```

---

## 🧬 技术栈

| 层 | 选型 | 备注 |
|----|------|------|
| 前端 | 单文件 HTML + 原生 JS + CSS | 无任何框架 / 构建 |
| 后端 | Cloudflare Workers（V8 isolate） | 冷启动 <5ms，Free Tier 每日 100k 请求 |
| AI | DeepSeek Chat Completions API | `deepseek-chat`，已对接 |
| 鉴权 | 无（前端直连 Worker） | Worker secret 持有 DeepSeek Key |

**安全设计**：DeepSeek Key 只存在 Cloudflare Workers 的 Secret Storage 里，前端永远拿不到。

---

## 🚀 部署信息

| 项目 | 值 |
|------|-----|
| Worker 名称 | `persona-worker` |
| Cloudflare 账号 | `15916164213@163.com` |
| 账号 ID | `4d83711b5945901fd57db4223875d6f2` |
| workers.dev 子域名 | `mengfanrui.workers.dev` |
| Worker URL | `https://persona-worker.mengfanrui.workers.dev` |
| 当前 Version ID | `363ff7fc8-6f18-4ad3-8640-3f70255ccfca` |
| AI 模型 | `deepseek-chat` |
| Secret | `DEEPSEEK_API_KEY`（Cloudflare Secret Storage） |
| 限流 | 20 次/分钟/IP（基于 KV，目前未绑 KV → 实际不启用） |
| CORS | `Access-Control-Allow-Origin: *` |

---

## ✅ 验证 / 调试

### 1. 检查 Worker 是否在线（需 VPN）

挂上梯子后，在项目根目录 cmd 运行：

```cmd
persona-worker\test.cmd
```

预期输出：

```json
=== [2/3] Health check (GET /) ===
{"ok":true,"service":"persona-worker","model":"deepseek-chat","hasKey":true,...}

=== [3/3] Real QA (POST /) ===
{"answer":"...","model":"deepseek-chat"}
```

如果 `connection reset` 或 timeout → 梯子没挂好。
如果返回 `{"error":"server_misconfigured"...}` → DeepSeek Key 没设。
如果返回 `{"error":"upstream_error","status":401...}` → DeepSeek Key 无效或欠费。

### 2. 浏览器手动打开主页

直接双击 `index.html`（或 `file://` 打开）。**注意**：浏览器也需要走代理才能让分身按钮工作。

点右下角「问我的分身」→ 输入问题 → 应能拿到 DeepSeek 真实回答。

### 3. curl 手动调试（需 VPN）

```cmd
curl https://persona-worker.mengfanrui.workers.dev/
curl -X POST https://persona-worker.mengfanrui.workers.dev/ -H "Content-Type: application/json" --data "{\"question\":\"你是谁？\",\"history\":[]}"
```

---

## 🛠️ 维护指南

### 修改分身回答 / 人设 / 事实清单

编辑 `persona-worker/src/system-prompt.js`，然后重新部署：

```cmd
cd persona-worker
npx wrangler deploy --name persona-worker
```

> ⚠️ `wrangler deploy` 在 cmd 里偶尔因为 ANSI 终端支持差卡住。**首选 Windows Terminal**（Win+X → Terminal）。如果还是卡，用 `deploy.cmd` 直接走 Cloudflare API。

### 切换 DeepSeek 模型（如 reasoning）

编辑 `persona-worker/wrangler.toml`：

```toml
[vars]
DEEPSEEK_MODEL = "deepseek-reasoner"   # 或 deepseek-chat
```

然后 `npx wrangler deploy --name persona-worker`。

### 更换 DeepSeek API Key

```cmd
cd persona-worker
npx wrangler secret put DEEPSEEK_API_KEY
```

按提示粘贴新 Key，回车确认。

### 调整限流

`wrangler.toml` 里改 `RATE_PER_MIN`，并通过 Dashboard 给 Worker 绑一个 KV namespace（binding 名 `RATE_KV`）。

### 修改前端 UI

`index.html` 是单文件，所有逻辑、样式都在里面。第 2222 行起的 IIFE 就是 AI 分身模块。

---

## 🐛 故障排查

| 症状 | 原因 | 解决 |
|------|------|------|
| 主页打开 AI 分身按钮调用失败 | 国内网络阻 workers.dev | **挂 VPN / WARP** |
| `connection reset` | GFW SNI 复位 | 同上 |
| DNS 解析到 `69.171.224.40`（Facebook IP） | GFW DNS 污染 | 同上 |
| Worker 返回 401 | DeepSeek Key 无效 | `wrangler secret put DEEPSEEK_API_KEY` 换 Key |
| Worker 返回 402 / 429 | DeepSeek 余额不足 / 限流 | 去 DeepSeek 控制台充值 / 等 |
| Worker 返回 502 upstream_error | DeepSeek 上游故障 | 等几分钟，或换模型 |
| `wrangler deploy` 一直卡住 | cmd 渲染 @clack/prompts 失败 | 用 Windows Terminal，或跑 `deploy.cmd` |
| `Missing {` 或 worker 部署失败 | `src/` 改动后没 `node --check` | `cd persona-worker && node --check src/index.js` |
| 部署成功但 `hasKey:false` | secret 没设上 | `wrangler secret put DEEPSEEK_API_KEY` |
| 子域名未注册 | 账号首次部署 | `curl -X PUT .../workers/subdomain -d '{"subdomain":"xxx"}'` |

---

## 📜 备注

- 这是一个**个人主页**项目，主页内容、文案由孟繁瑞本人维护
- AI 分身的回答规则、人设由 `system-prompt.js` 严格约束，**不会编造主页以外的事实**
- Worker Free Tier 完全够用（每日 100k 请求，单日分身聊几十次绰绰有余）
- 如果将来访客增多、国内访问需求增加，最直接的方案是**花几块钱买一个 `.cn` / `.top` 域名 → 走 Cloudflare Custom Domain**
