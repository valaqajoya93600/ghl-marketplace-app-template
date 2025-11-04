import express, { Express, Request, Response } from "express";
import dotenv from "dotenv";
import { Gohighlevel } from 'gohl';
import { Bot, webhookCallback } from "grammy";
import { json } from "body-parser";
import * as crypto from 'crypto';

const path = __dirname + "/ui/dist/";

dotenv.config();
const app: Express = express();
app.use(json({ type: 'application/json' }))

app.use(express.static(path));

export const GHL = new Gohighlevel({
    clientId: process.env.GHL_APP_CLIENT_ID,
    clientSecret: process.env.GHL_APP_CLIENT_SECRET,
    redirectUri: process.env.REDIRECT_URI,
})

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN as string);

import { setupBot } from "./bot";
setupBot(bot);

const port = process.env.PORT;

app.get("/authorize-handler", async (req: Request, res: Response) => {
    const { code } = req.query;
    await GHL.oauth.getCallbackAuthTokens({ code: code as string });
    res.redirect("https://app.gohighlevel.com/");
});

const ghlWebhookSignatureMiddleware = (
  req: Request,
  res: Response,
  next: express.NextFunction
) => {
  const signature = req.headers["x-ghl-signature"];
  const sharedSecret = process.env.GHL_SHARED_SECRET;

  if (!signature || !sharedSecret) {
    return res.status(401).send("Unauthorized");
  }

  const hmac = crypto.createHmac("sha256", sharedSecret);
  const digest = Buffer.from(hmac.update(req.body).digest("hex"), "utf8");
  const receivedSignature = Buffer.from(signature as string, "utf8");

  if (!crypto.timingSafeEqual(digest, receivedSignature)) {
    return res.status(401).send("Unauthorized");
  }

  next();
};

app.post('/ghl-conversations-webhook', ghlWebhookSignatureMiddleware, async (req: Request, res: Response) => {
    console.log('Received GHL Conversation Webhook:', req.body);
    const { type, contactId, body } = req.body;

    if (type === 'OutboundMessage') {
        if (!contactId || !body) {
            return res.status(400).send('Missing contactId or body for OutboundMessage.');
        }

        try {
            const contact = await GHL.contacts.getOne(contactId);
            if (!contact) {
                return res.status(404).send('Contact not found.');
            }

            const telegramIdField = (contact as any).customFields?.telegram_id;
            if (telegramIdField) {
                const telegramId = telegramIdField;
                await bot.api.sendMessage(telegramId, body);
                console.log(`Message sent from GHL Conversations to Telegram ID: ${telegramId}`);
                return res.status(200).send('Message successfully sent to Telegram.');
            } else {
                console.log(`Contact ${contactId} does not have a telegram_id.`);
                return res.status(404).send('Contact does not have a Telegram ID.');
            }
        } catch (error) {
            console.error('Failed to process outbound message:', error);
            return res.status(500).send('An error occurred while sending the message.');
        }
    }

    res.status(200).send('Webhook received.');
});

// grammY webhook integration
app.use("/telegram-webhook", webhookCallback(bot, "express"));

app.get("/", function (req, res) {
  res.sendFile(path + "index.html");
});

/*`app.listen(port, () => {
  console.log(`GHL app listening on port `);
});` is starting the Express server and making it listen on the specified port. */
app.listen(port, () => {
  console.log(`GHL app listening on port ${port}`);
});
