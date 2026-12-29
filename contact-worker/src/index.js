// contact-worker/src/index.js — receives the contact form from alexandercabrales.com and emails it.
// Setup and deploy steps are in contact-worker/README.md.

const SITE_ORIGINS = ["https://alexandercabrales.com", "https://www.alexandercabrales.com"];
const LOCALHOST_ORIGIN = /^https?:\/\/localhost(:\d{1,5})?$/;

const FROM = { email: "contact@cabralescritique.com", name: "Website contact form" };
const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITEVERIFY_TIMEOUT_MS = 10000;

// Keep the field limits and the email pattern in step with js/contact-form.js.
const MAX_LENGTH = { name: 100, email: 254, message: 5000 };
const EMAIL_PATTERN = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const MAX_TOKEN_LENGTH = 2048; // Turnstile's own maximum
const MAX_BODY_BYTES = 32 * 1024;

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") ?? "";
    if (!SITE_ORIGINS.includes(origin) && !LOCALHOST_ORIGIN.test(origin)) {
      return new Response("Forbidden", { status: 403 });
    }
    if (request.method === "OPTIONS") return preflight(origin);
    if (request.method !== "POST") return reply(origin, 405, { error: "method_not_allowed" });

    try {
      return await handleMessage(request, env, origin);
    } catch (error) {
      logError("Unexpected error", error);
      return reply(origin, 500, { error: "server_error" });
    }
  },
};

async function handleMessage(request, env, origin) {
  if (!env.TURNSTILE_SECRET || !env.DESTINATION_EMAIL) {
    console.error("TURNSTILE_SECRET or DESTINATION_EMAIL is not set");
    return reply(origin, 500, { error: "server_error" });
  }

  // Turnstile can accept the same token more than once within a few seconds, so cap each visitor.
  const { success: underLimit } = await env.RATE_LIMITER.limit({ key: visitorKey(request) });
  if (!underLimit) return reply(origin, 429, { error: "rate_limited" });

  // JSON only: browsers then send a preflight, so other sites can't post here with a plain form.
  const type = request.headers.get("Content-Type") ?? "";
  if (type.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reply(origin, 415, { error: "unsupported_type" });
  }

  const body = await readBody(request);
  if (body === null) return reply(origin, 413, { error: "too_large" });

  let data;
  try {
    data = JSON.parse(body);
  } catch {
    data = null;
  }
  if (typeof data !== "object" || data === null) {
    return reply(origin, 400, { error: "invalid_request" });
  }

  // Honeypot: people never see this field. Answer like a success so bots learn nothing.
  if (data.website) return reply(origin, 200, { ok: true });

  const name = cleanLine(data.name);
  const email = cleanLine(data.email);
  const message = cleanText(data.message);

  const invalid = [];
  if (!name || name.length > MAX_LENGTH.name) invalid.push("name");
  if (email.length > MAX_LENGTH.email || !EMAIL_PATTERN.test(email)) invalid.push("email");
  if (!message || message.length > MAX_LENGTH.message) invalid.push("message");
  if (invalid.length > 0) return reply(origin, 400, { error: "invalid_fields", fields: invalid });

  const verdict = await checkTurnstile(data.token, env.TURNSTILE_SECRET, new URL(origin).hostname);
  if (verdict === "unavailable") return reply(origin, 503, { error: "verification_unavailable" });
  if (verdict === "failed") return reply(origin, 403, { error: "verification_failed" });

  try {
    await env.EMAIL.send({
      to: env.DESTINATION_EMAIL,
      from: FROM,
      replyTo: email,
      subject: `Website message from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\n${message}\n`,
      html: emailHtml(name, email, message),
    });
  } catch (error) {
    logError("Email not sent", error);
    return reply(origin, 502, { error: "send_failed" });
  }
  return reply(origin, 200, { ok: true });
}

// One IPv6 visitor usually has a whole /64 block of addresses, so count the block, not the address.
function visitorKey(request) {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  return ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
}

// Returns "passed", "failed", or "unavailable" when Turnstile itself can't be reached.
async function checkTurnstile(token, secret, hostname) {
  if (typeof token !== "string" || !token || token.length > MAX_TOKEN_LENGTH) return "failed";

  let result;
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
    });
    result = await response.json();
  } catch (error) {
    logError("Turnstile unreachable", error);
    return "unavailable";
  }

  // The token must come from the same site that is sending the message.
  if (result.success === true && result.hostname === hostname) return "passed";
  console.warn("Turnstile rejected a token:", result["error-codes"], result.hostname);
  return "failed";
}

// Reads the body as text, or returns null once it passes the size limit.
async function readBody(request) {
  if (!request.body) return "";
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return new Blob(chunks).text();
}

// ---------- Text ----------
// Control characters could break email headers; bidi overrides can disguise text.
const BIDI = "\\u202A-\\u202E\\u2066-\\u2069";
const UNSAFE_IN_LINE = new RegExp(`[\\p{Cc}\\p{Zl}\\p{Zp}${BIDI}]+`, "gu");
const UNSAFE_IN_TEXT = new RegExp(`(?![\\n\\t])[\\p{Cc}${BIDI}]`, "gu");

function cleanLine(value) {
  return typeof value === "string" ? value.replace(UNSAFE_IN_LINE, " ").trim() : "";
}

function cleanText(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n?/g, "\n").replace(UNSAFE_IN_TEXT, "").trim();
}

function escapeHtml(text) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return text.replace(/[&<>"']/g, (character) => entities[character]);
}

function emailHtml(name, email, message) {
  return [
    `<p><strong>Name:</strong> ${escapeHtml(name)}<br>`,
    `<strong>Email:</strong> ${escapeHtml(email)}</p>`,
    `<p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
  ].join("\n");
}

// ---------- Responses ----------
function preflight(origin) {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    },
  });
}

function reply(origin, status, body) {
  return Response.json(body, {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      Vary: "Origin",
    },
  });
}

// Logs only the error's code or type: messages can contain email addresses.
function logError(label, error) {
  console.error(`${label}:`, error?.code ?? error?.name ?? "unknown");
}
