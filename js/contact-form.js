// js/contact-form.js — checks the contact form and sends it to the Worker in contact-worker/.
// The Worker's address is the form's action attribute in contact.html.
(() => {
  const TIMEOUT_MS = 20000;
  // Keep the limits and the email pattern in step with contact-worker/src/index.js.
  const MAX_LENGTH = { name: 100, email: 254, message: 5000 };
  const EMAIL_PATTERN = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

  const form = document.getElementById("contact-form");
  if (!form) return;

  const nameField = document.getElementById("contact-name");
  const emailField = document.getElementById("contact-email");
  const messageField = document.getElementById("contact-message");
  const fields = [nameField, emailField, messageField];
  const honeypot = document.getElementById("contact-website");
  const submitButton = document.getElementById("contact-submit");
  const status = document.getElementById("contact-status");
  const spamCheck = document.getElementById("spam-check");
  const spamCheckError = document.getElementById("spam-check-error");
  const success = document.getElementById("contact-success");

  // ---------- Validation ----------
  function findProblem(field) {
    const value = field.value.trim();
    if (field === nameField) {
      if (!value) return "Enter your name.";
      if (value.length > MAX_LENGTH.name) return `Shorten your name to ${MAX_LENGTH.name} characters or fewer.`;
    }
    if (field === emailField) {
      if (!value) return "Enter your email address so I can reply.";
      if (value.length > MAX_LENGTH.email || !EMAIL_PATTERN.test(value)) {
        return "Enter a full email address, like name@example.com.";
      }
    }
    if (field === messageField) {
      if (!value) return "Enter a message.";
      if (value.length > MAX_LENGTH.message) {
        const limit = MAX_LENGTH.message.toLocaleString("en-US");
        return `Shorten your message to ${limit} characters. It has ${value.length.toLocaleString("en-US")} now.`;
      }
    }
    return "";
  }

  function showProblem(field, problem) {
    document.getElementById(`${field.id}-error`).textContent = problem;
    if (problem) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }

  // Shows every problem and moves to the first one. Returns true when there are none.
  function validate() {
    fields.forEach((field) => showProblem(field, findProblem(field)));
    const firstInvalid = fields.find((field) => field.hasAttribute("aria-invalid"));
    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  }

  // Once a field is marked wrong, update it as the visitor types.
  fields.forEach((field) => {
    field.addEventListener("input", () => {
      if (field.hasAttribute("aria-invalid")) showProblem(field, findProblem(field));
    });
  });

  // ---------- Spam check (Turnstile) ----------
  // Turnstile retries these errors by itself: failed or timed out checks, and loading trouble.
  const RETRIED_ERRORS = /^(300|600|1106|2005)/;
  let widgetId;
  let isWaiting = false; // the visitor tried to send before the spam check passed

  function setSpamCheckError(text) {
    if (spamCheckError.textContent !== text) spamCheckError.textContent = text;
    if (isWaiting) explainWaiting();
  }

  function explainWaiting() {
    setStatus(
      spamCheckError.textContent
        ? "Your message wasn't sent because the spam check hasn't passed."
        : "Finish the spam check above, then send your message again.",
      true
    );
  }

  // Turnstile's script in contact.html calls this when it is ready.
  window.onSpamCheckReady = () => {
    widgetId = window.turnstile.render(spamCheck, {
      sitekey: spamCheck.dataset.sitekey,
      theme: "light",
      // The flexible size needs 300px; very narrow phones get the compact one.
      size: spamCheck.clientWidth < 300 ? "compact" : "flexible",
      "response-field": false,
      callback: () => {
        setSpamCheckError("");
        if (isWaiting) setStatus("The spam check passed. You can send your message now.");
        isWaiting = false;
      },
      // A retry is asking the visitor to tick the box, so the last error no longer applies.
      "before-interactive-callback": () => setSpamCheckError(""),
      "error-callback": (code) => {
        setSpamCheckError(
          RETRIED_ERRORS.test(code)
            ? "The spam check didn't pass. It will try again in a few seconds. If it keeps failing, try another browser."
            : "The spam check couldn't run. Copy your message, then reload the page to try again."
        );
      },
    });
  };

  document.getElementById("turnstile-script").addEventListener("error", () => {
    setSpamCheckError("The spam check didn't load, so this form can't send. An ad blocker may be stopping it.");
  });

  function getToken() {
    return (widgetId !== undefined && window.turnstile.getResponse(widgetId)) || "";
  }

  // ---------- Sending ----------
  let sending = false;

  function setStatus(text, isError = false) {
    status.textContent = text;
    status.classList.toggle("is-error", isError);
  }

  // aria-disabled instead of disabled, so keyboard focus stays on the button.
  function setSending(isSending) {
    sending = isSending;
    submitButton.setAttribute("aria-disabled", String(isSending));
  }

  function explainFailure(code) {
    switch (code) {
      case "invalid_fields":
        return "Your message wasn't sent. Check the fields above and try again.";
      case "verification_failed":
        return "The spam check didn't go through, so your message wasn't sent. Please try again.";
      case "rate_limited":
        return "You've sent several messages in a row. Wait a minute, then try again.";
      case "no_answer":
        return "I couldn't confirm that your message was sent. Check your connection and try again.";
      default:
        return "Something went wrong on my end and your message wasn't sent. Please try again in a few minutes.";
    }
  }

  // Resolves to "" when the message was sent, or to an error code.
  async function send(message) {
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(message),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.ok === true) return "";
      return result.error || "server_error";
    } catch {
      return "no_answer"; // offline, blocked, or timed out
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    setStatus("");
    isWaiting = false;
    if (!validate()) return;

    const token = getToken();
    if (!token) {
      isWaiting = true;
      explainWaiting();
      return;
    }

    setSending(true);
    setStatus("Sending…");
    const email = emailField.value.trim();
    const failure = await send({
      name: nameField.value.trim(),
      email,
      message: messageField.value.trim(),
      website: honeypot.value,
      token,
    });
    setSending(false);
    window.turnstile.reset(widgetId); // each token works once

    if (failure) {
      setStatus(explainFailure(failure), true);
      return;
    }
    setStatus("");
    form.reset();
    document.getElementById("contact-reply-to").textContent = email;
    form.hidden = true;
    success.hidden = false;
    success.focus();
  });

  document.getElementById("contact-again").addEventListener("click", () => {
    success.hidden = true;
    form.hidden = false;
    nameField.focus();
  });

  // The button starts disabled in the HTML so nothing can be submitted before this script is ready.
  submitButton.disabled = false;
})();
