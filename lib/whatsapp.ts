import type { Fields } from "./format";

type SendResult =
  | { ok: true; status: number; result: any }
  | { ok: false; status: number; error: any };

/**
 * Sends the approved template to one recipient via the WhatsApp Cloud API.
 *
 * Template components (positional placeholders {{1}}..{{4}}):
 *   body:   {{1}} repo, {{2}} author, {{3}} timestamp, {{4}} commit
 *   button: URL button index 0, suffix = repo (so https://github.com/{{1}} resolves)
 */
export async function sendTemplate(to: string, fields: Fields): Promise<SendResult> {
  const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_TOKEN;
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  const lang = process.env.WHATSAPP_TEMPLATE_LANG || "en_US";

  if (!phoneNumberId || !token || !templateName) {
    return {
      ok: false,
      status: 0,
      error:
        "Missing WhatsApp config: set WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TOKEN, WHATSAPP_TEMPLATE_NAME.",
    };
  }

  const body = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: lang },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: fields.repo },
            { type: "text", text: fields.author },
            { type: "text", text: fields.timestamp },
            { type: "text", text: fields.commit },
          ],
        },
        {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: fields.repo }],
        },
      ],
    },
  };

  try {
    const res = await fetch(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: json };
    return { ok: true, status: res.status, result: json };
  } catch (err) {
    return { ok: false, status: 0, error: String(err) };
  }
}
