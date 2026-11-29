import express, { Request, Response } from "express";

const app = express();
app.use(express.json({ limit: "2mb" }));

const port = Number(process.env.PORT || 3000);
const verifyToken = process.env.VERIFY_TOKEN || "";
const accessToken = process.env.WHATSAPP_TOKEN || "";
const phoneNumberId = process.env.PHONE_NUMBER_ID || "";
const defaultLanguage = process.env.DEFAULT_LANGUAGE === "en" ? "en" : "ar";
const webhookPath = process.env.WEBHOOK_PATH || "/webhooks/whatsapp";

const messages = {
  ar: {
    start: "مرحباً! كيف يمكنني مساعدتك؟\n1️⃣ الحجوزات\n2️⃣ المتجر\n3️⃣ التحدث مع موظف",
    booking: "حجز الموعد قيد التطوير. ارسل المدينة والخدمة والتاريخ والوقت.",
    shop: "المتجر قيد التطوير. ارسل اسم المنتج الذي تبحث عنه.",
    agent: "تم إرسال طلبك إلى فريق الدعم.",
    unknown: "أرسل 'مرحبا' لرؤية القائمة، أو 'english' للتبديل إلى الإنجليزية."
  },
  en: {
    start: "Hello! How can I help?\n1️⃣ Bookings\n2️⃣ Shop\n3️⃣ Talk to an agent",
    booking: "Booking is ready for setup. Send your city, service, date and time.",
    shop: "The shop is ready for setup. Send the product you are looking for.",
    agent: "Your request has been sent to the support team.",
    unknown: "Send 'hello' for the menu or 'عربي' to switch to Arabic."
  }
} as const;

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "whatsapp-business-bot" });
});

app.get(webhookPath, (req: Request, res: Response) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === verifyToken) {
    return res.status(200).send(String(challenge || ""));
  }

  return res.sendStatus(403);
});

async function sendText(to: string, text: string): Promise<void> {
  if (!accessToken || !phoneNumberId) {
    console.warn("WhatsApp credentials are not configured");
    return;
  }

  const response = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { preview_url: false, body: text }
    })
  });

  if (!response.ok) {
    throw new Error(`WhatsApp API returned ${response.status}: ${await response.text()}`);
  }
}

app.post(webhookPath, async (req: Request, res: Response) => {
  res.sendStatus(200);

  try {
    const entries = req.body?.entry;
    if (!Array.isArray(entries)) return;

    for (const entry of entries) {
      const changes = entry?.changes;
      if (!Array.isArray(changes)) continue;

      for (const change of changes) {
        const value = change?.value;
        const messagesList = value?.messages;
        if (!Array.isArray(messagesList)) continue;

        for (const incoming of messagesList) {
          const from = incoming?.from;
          const text = incoming?.text?.body?.trim?.() || "";
          if (!from) continue;

          const lower = text.toLowerCase();
          const language: "ar" | "en" = lower === "english" || lower === "en"
            ? "en"
            : lower === "عربي" || lower === "ar"
              ? "ar"
              : defaultLanguage;

          let reply: string;
          if (["مرحبا", "أهلا", "hi", "hello", "hey", "menu"].includes(lower)) {
            reply = messages[language].start;
          } else if (["1", "حجز", "booking"].includes(lower)) {
            reply = messages[language].booking;
          } else if (["2", "متجر", "shop", "store"].includes(lower)) {
            reply = messages[language].shop;
          } else if (["3", "موظف", "agent", "support"].includes(lower)) {
            reply = messages[language].agent;
          } else {
            reply = messages[language].unknown;
          }

          await sendText(from, reply);
        }
      }
    }
  } catch (error) {
    console.error("Webhook processing error", error);
  }
});

app.listen(port, "0.0.0.0", () => {
  console.log(`WhatsApp bot listening on port ${port}`);
});
