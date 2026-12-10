# Question koro — Premium Black & White AI Chatbot

ChatGPT-inspired multilingual learning assistant website, deployed on **GitHub Pages**, with an optional **free-tier AI backend** powered by **Cloudflare Workers AI**.

## What works

- Premium monochrome light/dark interface
- Multiple chats stored in browser localStorage, copy, regenerate, delete
- Mobile chat interface, Markdown-formatted responses, typing state
- Voice dictation and text-to-speech when your browser supports them
- Real AI replies after connecting a **deployed Cloudflare Worker**
- Bengali, English, Hindi, Arabic and other languages (quality depends on model)
- Image mode UI, **but free backend does not generate images** (it returns a clear error)

**Important:** The GitHub Pages site alone is not a real AI chatbot. You must deploy the Worker and connect its URL to activate AI answers. The free allowance is subject to usage limits and model availability; no claim of unlimited questions or free image generation is made.

## Setup: Free AI chat with Cloudflare Workers AI

Cloudflare Workers AI includes a limited daily free inference allocation. **No separate OpenAI/Gemini API key** is needed for this integration.

### Step 1 — Create an account

Go to <https://dash.cloudflare.com/> and create/sign in to a Cloudflare account.

### Step 2 — Deploy the backend (recommended CLI path)

Download or clone this repository, install Node.js if needed, then in the project root run:

```sh
npx wrangler login
npx wrangler deploy --config backend/wrangler.jsonc
```

The config defines the Worker `question-koro-ai`, Workers AI binding `AI`, request rate limiter `RATE_LIMITER`, and an exact allowed origin for this GitHub Pages website. If Cloudflare requires selecting an account, do so in your own logged-in session. It prints a `*.workers.dev` URL after deployment. Ensure your account allows Workers AI on the free tier.

**Alternative dashboard approach:** Create a Worker in Cloudflare Workers & Pages, paste `backend/cloudflare-worker.js` in Edit Code, deploy, then add a **Workers AI binding named `AI`** and **Rate Limiting binding named `RATE_LIMITER`** with an approximate limit of 8 requests/60s. Add `ALLOWED_ORIGIN` = `https://rabiul009-shams.github.io`. Dashboard settings must match `backend/wrangler.jsonc`. Using the CLI above is easier because it configures both bindings.

### Step 3 — Connect your website

Open your site: <https://rabiul009-shams.github.io/Question-koro/>.

Open **Settings → AI connection**, paste:

```
https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/chat
```

Replace the placeholder with the actual URL printed by Cloudflare, append `/chat`, and save. Start a new chat and ask:

> বাংলাদেশ সম্পর্কে ৫টি তথ্য বলো।

You should see a real model response. If you see demo replies, the Worker endpoint was not saved or is inaccessible.

### What happens on each question

1. Browser submits recent chat messages to the deployed Worker.
2. Worker checks the origin, applies per-IP rate limiting, and validates message size.
3. Worker calls the `@cf/google/gemma-4-26b-a4b-it` AI model via its private `AI` binding.
4. Response returns to the frontend as `{ "reply": "..." }`.

The backend requires no user-supplied secret. Your chat content *is sent to Cloudflare inference when the endpoint is enabled*. Do not send sensitive personal information in a public student demo. Browser chat history remains in your localStorage.

## Free tier and public-site protection

- Cloudflare Workers AI currently documents a free allocation of **10,000 Neurons/day**, with model availability and limits subject to change.
- The Worker also uses approximate per-IP rate limiting (8 requests/minute per Cloudflare location). This is **not strong authentication**; on a public website, add Cloudflare Turnstile or authentication and monitor usage before promoting widely.
- CORS is a browser restriction, **not** proof that callers are authorized; non-browser clients may still call the Worker.
- If the daily free allocation runs out, the backend may return a quota/capacity error until service becomes available again.
- The `AI_MODEL` var and `ALLOWED_ORIGIN` are in `backend/wrangler.jsonc`. Do not add API secrets to this public repo.

## Image generation

**Not enabled in the free text-chat setup.** Image Mode is retained in the UI for a future image-provider integration, but `/image` returns HTTP 501 with an explicit message. Real image generation generally requires another model/service and may be charged. It is not simulated or misrepresented as generated content.

## Files

- `index.html` — site
- `assets/app.js` — chat UI and backend API integration
- `assets/style.css` + `assets/monochrome.css` — premium design
- `assets/favicon.svg` — app icon
- `backend/cloudflare-worker.js` — free AI text backend
- `backend/wrangler.jsonc` — Cloudflare bindings and limits
- `.nojekyll` — GitHub Pages

## Troubleshooting

- **Demo mode:** Open Settings and paste the full deployed Worker URL ending in `/chat`.
- **403 origin error:** `ALLOWED_ORIGIN` must be `https://rabiul009-shams.github.io` (no slash or repository path).
- **503 binding error:** Confirm both `AI` and `RATE_LIMITER` are configured and deployed.
- **429:** You hit the rate limit/free tier cap. Try later.
- **502:** Check Worker logs and Cloudflare Workers AI service/model availability.
- **Image Mode error:** Image generation is intentionally not supported by this free text-chat backend.

## Lab Project 07

CO2: Modern HTML/CSS/JavaScript responsive chatbot UI and interaction.

CO3: Connects with a real language model through an API-capable Worker with multilingual AI answers and secure inference separation.

## Official reference docs

- <https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/>
- <https://developers.cloudflare.com/workers-ai/platform/pricing/>
- <https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/>