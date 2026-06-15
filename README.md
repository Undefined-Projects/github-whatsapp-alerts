# GitHub → WhatsApp Alerts

A small Next.js app, hosted on Vercel, that sends a WhatsApp **template** message to a
list of numbers whenever **anything** happens in your GitHub organization. Includes a
password-protected dashboard to manage the recipient list.

```
GitHub org webhook  ──▶  /api/github-webhook  ──▶  WhatsApp Cloud API  ──▶  6 phones
                                  │
                          Upstash Redis (recipient list)  ◀──  /dashboard
```

## Why the official WhatsApp Cloud API (and not whatsapp-web.js)

Your message uses a structured template (header / body / footer / URL button). That format
only exists in Meta's **WhatsApp Business Cloud API**. It's also the only option that runs
on Vercel: `whatsapp-web.js` needs a persistent Chromium + WhatsApp Web socket, which
serverless functions can't keep alive. The Cloud API is plain HTTPS, so it's a clean fit.

## Template field mapping

The Cloud API fills your template's positional variables like this:

| Placeholder | Field        | Value sent                                                        |
|-------------|--------------|-------------------------------------------------------------------|
| `{{1}}`     | Repository   | `org/repo` (also the button URL suffix → `https://github.com/org/repo`) |
| `{{2}}`     | Author       | the user who triggered the event (`sender.login`)                 |
| `{{3}}`     | Timestamp    | readable time (push uses commit time; otherwise receipt time)     |
| `{{4}}`     | Commit msg   | commit message for pushes; a short description for other events   |

**Every** org event is forwarded. Because non-push events have no commit message, `{{4}}`
gets a sensible one-line description instead — e.g. `Issue #42 opened: Login bug`,
`PR #7 merged: Add billing`, `New star ⭐`, `Created tag v1.2.0`. The mapping lives in
`lib/format.ts` (`describeEvent`); tweak the wording there anytime.

> Note on the button link: WhatsApp substitutes the `{{1}}` suffix into
> `https://github.com/{{1}}`. Send yourself one test event and confirm the **View on
> github** button opens `https://github.com/org/repo` correctly. If the `/` ends up
> URL-encoded by WhatsApp, tell me and we'll adjust the template/value.

---

## Setup

### 1. Install and run locally (optional)

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:3000
```

### 2. WhatsApp Cloud API values

You already have the Meta Business account and an approved template. You need:

- **WHATSAPP_PHONE_NUMBER_ID** — Meta ▸ WhatsApp ▸ API Setup (the *Phone number ID*, not the number itself).
- **WHATSAPP_TOKEN** — a long-lived/system-user access token (the 24-hour test token is fine only for trying it out).
- **WHATSAPP_TEMPLATE_NAME** — the template's machine name (lowercase, e.g. `github_alert`).
- **WHATSAPP_TEMPLATE_LANG** — the language code exactly as registered (`en_US`, `es_MX`, `es`, …). A mismatch here is the most common cause of a `132001` error.

### 3. Deploy to Vercel + add Upstash

1. Push this folder to a GitHub repo and **Import** it in Vercel.
2. In the Vercel project ▸ **Storage** ▸ Marketplace ▸ **Upstash** ▸ create a Redis database and connect it. Vercel injects `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` automatically.
3. In **Settings ▸ Environment Variables**, add the rest from `.env.example`:
   `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG`, `GITHUB_WEBHOOK_SECRET`, `DASHBOARD_PASSWORD` (and optionally `WHATSAPP_API_VERSION`, `ALERT_TIMEZONE`).
4. Redeploy so the variables take effect.

Generate the webhook secret with:

```bash
openssl rand -hex 32
```

### 4. Point the domain

In Vercel ▸ **Settings ▸ Domains**, add `api.undefinedclub.org` and follow the DNS
instructions (a CNAME to Vercel on your DNS provider). Wait for it to verify.

### 5. Configure the GitHub organization webhook

GitHub ▸ your org ▸ **Settings ▸ Webhooks ▸ Add webhook**:

- **Payload URL:** `https://api.undefinedclub.org/api/github-webhook`
- **Content type:** `application/json`
- **Secret:** the same value as `GITHUB_WEBHOOK_SECRET`
- **Which events?** *Send me everything*
- **Active:** checked

GitHub sends a `ping` on save — the app replies 200 and sends no message. The webhook's
**Recent Deliveries** tab shows the response for every event, which is handy for debugging.

### 6. Add recipients

Open `https://api.undefinedclub.org/dashboard`, sign in with `DASHBOARD_PASSWORD`, and add
your numbers (country code + number, digits only — e.g. `5216141234567`). They're stored in
Upstash, so changes take effect immediately with no redeploy.

---

## Notes

- **Cost.** Each alert is a business-initiated **utility** template — cheap (roughly a fraction of a cent to a few cents per message in Mexico). Six recipients × normal commit volume is well under a dollar a month, but a very busy org sending on *every* event adds up. To mute noisy event types, add them to `IGNORED_EVENTS` in `app/api/github-webhook/route.ts`.
- **Security.** The webhook verifies GitHub's `X-Hub-Signature-256` HMAC on the raw body, so forged requests are rejected. The dashboard and numbers API require the session cookie.
- **Scaling.** Sends are parallel and fast for a handful of numbers. If you ever grow to many recipients, move the sending to a queue (e.g. Upstash QStash) so the webhook always returns quickly.
- **Graph API version.** Defaults to `v21.0`. If Meta deprecates it, set `WHATSAPP_API_VERSION` to a newer one — no code change needed.

## Project structure

```
app/
  api/github-webhook/route.ts   # verify signature → format → send to all numbers
  api/numbers/route.ts          # list / add / remove (cookie-protected)
  api/login|logout/route.ts     # dashboard session
  dashboard/                    # recipient manager UI
  login/                        # password screen
lib/
  whatsapp.ts                   # Cloud API template send
  format.ts                     # event → {repo, author, timestamp, commit}
  redis.ts                      # Upstash client + number CRUD
  auth.ts                       # password check + signed session cookie
```
