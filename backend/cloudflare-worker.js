/**
 * QUESTION KORO — FREE Workers AI backend.
 * Deploy with backend/wrangler.jsonc: npx wrangler deploy --config backend/wrangler.jsonc
 * Uses the AI binding; no OpenAI/Gemini API key is needed.
 * Requires Cloudflare Workers AI free allowance and an active Cloudflare account.
 * This is a public demo: limit anonymous usage, monitor daily quota, and consider
 * Turnstile/authentication before broad public distribution. CORS is not authentication.
 */
const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const MAX_BYTES = 16000;
const ALLOWED_ORIGIN = 'https://rabiul009-shams.github.io';
const systemPrompt = 'You are Question koro, a warm, capable AI learning assistant. Give a useful, accurate and direct answer to the user. Speak in the language of the latest user message unless they ask for a different language. You support Bangla, English, Hindi, Arabic and other languages. For programming, write clear code and short explanations. Do not pretend to have browsed the web or generated images. If unsure, be transparent. Keep answers friendly, readable and concise unless more detail is requested.';

function headers(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  };
}
function result(data, status, origin) {
  return new Response(JSON.stringify(data), {status, headers: headers(origin)});
}
function extractText(data) {
  if (typeof data?.response === 'string') return data.response;
  if (typeof data?.choices?.[0]?.message?.content === 'string') return data.choices[0].message.content;
  if (Array.isArray(data?.choices?.[0]?.message?.content))
    return data.choices[0].message.content.filter(x => x?.type === 'text').map(x => x.text).join('\n');
  return '';
}

export default {
  async fetch(request, env) {
    // Use exact Github Pages origin (not wildcard); protects browser callers only.
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || ALLOWED_ORIGIN;
    if (origin !== allowed) return new Response('Origin not allowed', {status: 403});
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: headers(allowed)});
    if (request.method !== 'POST') return result({error: 'POST required'}, 405, allowed);
    const path = new URL(request.url).pathname;
    if (path === '/image') return result({error: 'Image generation is not enabled in the free text AI setup.'}, 501, allowed);
    if (path !== '/chat') return result({error: 'Unknown API endpoint'}, 404, allowed);
    if (!env.AI?.run) return result({error: 'Workers AI binding is missing. Set binding name to AI in the Cloudflare Worker.'}, 503, allowed);
    if (!env.RATE_LIMITER?.limit) return result({error: 'Rate limiting is not configured. Deploy using backend/wrangler.jsonc.'}, 503, allowed);
    const length = Number(request.headers.get('Content-Length') || 0);
    if (length > MAX_BYTES) return result({error: 'Message is too long'}, 413, allowed);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const allowance = await env.RATE_LIMITER.limit({key: `question-koro-chat:${ip}`, delta: 1});
    if (!allowance.success) return result({error: 'Too many requests. Try again shortly.'}, 429, allowed);
    let raw;
    try {raw = await request.text();} catch {return result({error: 'Unable to read request'}, 400, allowed);}
    if (raw.length > MAX_BYTES) return result({error: 'Message is too long'}, 413, allowed);
    let payload;
    try {payload = JSON.parse(raw);} catch {return result({error: 'Invalid JSON'}, 400, allowed);}
    const messages = payload?.messages;
    if (!Array.isArray(messages) || !messages.length || messages.length > 12 ||
        messages.at(-1)?.role !== 'user' || messages.some(m =>
          !m || !['user', 'assistant'].includes(m.role) ||
          typeof m.content !== 'string' || !m.content.trim() || m.content.length > 4500
        )) return result({error: 'Invalid conversation. Use up to 12 messages of 4,500 characters.'}, 400, allowed);
    const bounded = messages.slice(-10).map(m => ({role: m.role, content: m.content.slice(0, 3500)}));
    const model = env.AI_MODEL || DEFAULT_MODEL;
    try {
      const ai = await env.AI.run(model, {
        messages: [{role: 'system', content: systemPrompt}, ...bounded],
        max_completion_tokens: 800,
        chat_template_kwargs: {enable_thinking: false},
      });
      const reply = extractText(ai).trim();
      if (!reply) return result({error: 'AI did not return an answer. Try another question.'}, 502, allowed);
      return result({reply: reply.slice(0, 12000), provider: 'Cloudflare Workers AI'}, 200, allowed);
    } catch (err) {
      // Do not leak internal details of inference and bindings to callers.
      const message = String(err?.message || '');
      const quota = /quota|limit|too many|capacity|insufficient|429|3040/i.test(message);
      return result({error: quota ? 'Free AI quota or capacity is exhausted. Please try later.' : 'AI model is temporarily unavailable. Check your Workers AI model and Cloudflare dashboard.'}, quota ? 429 : 502, allowed);
    }
  }
};