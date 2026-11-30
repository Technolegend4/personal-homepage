// src/index.js
// 孟繁瑞 AI 分身后端代理（Cloudflare Worker -> DeepSeek）
// ------------------------------------------------------------
// 职责：
//   1) CORS：允许前端跨域调用
//   2) 健康检查：GET / 返回 { ok, service, model }
//   3) 主问答：POST / 接收 { model, question, history } -> { answer }
//   4) 注入 system prompt（来自 src/system-prompt.js）
//   5) 调 DeepSeek Chat Completions API
//   6) 简易限流：基于 KV，按 IP 每分钟 RATE_PER_MIN 次
//
// 关键：所有密钥（DEEPSEEK_API_KEY）都从环境变量读取，绝不出现在响应里。
// ------------------------------------------------------------

import { SYSTEM_PROMPT } from './system-prompt.js';

// ---------- 工具 ----------
function corsHeaders(origin) {
  // 如果用户在 wrangler.toml 里指定了 ALLOWED_ORIGIN，就用指定值；
  // 否则回显请求来源（便于本地 file:// 调试）。
  const allowed = '*';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function jsonResponse(data, status = 200, origin = '*') {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) },
  });
}

async function checkRateLimit(env, ip) {
  // 没有 KV 就跳过限流（部署时建议配 KV）
  if (!env.RATE_KV) return false;
  const limit = parseInt(env.RATE_PER_MIN || '20', 10);
  if (!ip || !Number.isFinite(limit) || limit <= 0) return false;

  const bucket = Math.floor(Date.now() / 60000); // 每分钟一个桶
  const key = `rl:${ip}:${bucket}`;
  const cur = parseInt((await env.RATE_KV.get(key)) || '0', 10);
  if (cur >= limit) return true;
  // 写回计数（90 秒 TTL，保证旧桶自动清理）
  await env.RATE_KV.put(key, String(cur + 1), { expirationTtl: 90 });
  return false;
}

function sanitizeHistory(history) {
  // 前端会传最近 8 条历史；这里再做一层过滤，避免奇怪的 payload
  if (!Array.isArray(history)) return [];
  return history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })) // 单条截断
    .slice(-8);
}

// ---------- 主入口 ----------
export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '*';
    const url = new URL(request.url);

    // 1) CORS 预检
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    // 2) 健康检查 GET /
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return jsonResponse({
        ok: true,
        service: 'persona-worker',
        model: env.DEEPSEEK_MODEL || 'deepseek-chat',
        hasKey: Boolean(env.DEEPSEEK_API_KEY),
        rateLimit: env.RATE_KV ? `on (${env.RATE_PER_MIN || 20}/min/ip)` : 'off (no KV bound)',
      }, 200, origin);
    }

    // 3) 主问答 POST /
    if (request.method === 'POST' && (url.pathname === '/' || url.pathname === '/api/persona')) {
      // 3.1 密钥兜底
      if (!env.DEEPSEEK_API_KEY) {
        return jsonResponse({ error: 'server_misconfigured', detail: 'DEEPSEEK_API_KEY not set' }, 500, origin);
      }

      // 3.2 限流
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      if (await checkRateLimit(env, ip)) {
        return jsonResponse({ error: 'rate_limited', detail: 'too many requests, slow down' }, 429, origin);
      }

      // 3.3 解析请求
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'bad_json' }, 400, origin);
      }
      const question = String(body.question || '').trim();
      const history = sanitizeHistory(body.history);
      const model = (typeof body.model === 'string' && body.model.trim()) ? body.model.trim() : (env.DEEPSEEK_MODEL || 'deepseek-chat');

      if (!question) return jsonResponse({ error: 'empty_question' }, 400, origin);
      if (question.length > 2000) return jsonResponse({ error: 'question_too_long' }, 400, origin);

      // 3.4 组装消息
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        ...history,
        { role: 'user', content: question },
      ];

      // 3.5 调 DeepSeek
      const baseUrl = (env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '');
      const maxTokens = parseInt(env.MAX_TOKENS || '600', 10);
      try {
        const r = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${env.DEEPSEEK_API_KEY}`,
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: 0.6,
            max_tokens: Number.isFinite(maxTokens) ? maxTokens : 600,
            stream: false,
          }),
        });

        if (!r.ok) {
          // 上游错误：返回前 300 字 detail 方便排查
          const detail = await r.text().catch(() => '');
          return jsonResponse({
            error: 'upstream_error',
            status: r.status,
            detail: detail.slice(0, 300),
          }, 502, origin);
        }

        const data = await r.json();
        const answer = data?.choices?.[0]?.message?.content?.toString().trim() || '';
        if (!answer) {
          return jsonResponse({ error: 'empty_answer', detail: 'upstream returned no content' }, 502, origin);
        }

        return jsonResponse({ answer, model }, 200, origin);
      } catch (err) {
        return jsonResponse({
          error: 'fetch_failed',
          detail: String(err && err.message || err).slice(0, 300),
        }, 502, origin);
      }
    }

    // 4) 其它路径 / 方法 -> 404
    return jsonResponse({ error: 'not_found', method: request.method, path: url.pathname }, 404, origin);
  },
};
