import express, { Express, Request, Response } from "express";
import dotenv from "dotenv";
import { Gohighlevel } from 'gohl';
import TelegramBot from "node-telegram-bot-api";
import { json } from "body-parser";

const path = __dirname + "/ui/dist/";

dotenv.config();
const app: Express = express();
app.use(json({ type: 'application/json' }))

app.use(express.static(path));

const GHL = new Gohighlevel({
    clientId: process.env.GHL_APP_CLIENT_ID,
    clientSecret: process.env.GHL_APP_CLIENT_SECRET,
    redirectUri: process.env.REDIRECT_URI,
})

const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN as string, { polling: true });

const port = process.env.PORT;

app.get("/authorize-handler", async (req: Request, res: Response) => {
    const { code } = req.query;
    await GHL.oauth.getCallbackAuthTokens({ code: code as string });
    res.redirect("https://app.gohighlevel.com/");
});

// Listen for any kind of message.
bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const messageText = msg.text;
    const locationId = process.env.GHL_LOCATION_ID;

    if (!locationId) {
        console.error("GHL_LOCATION_ID is not set in environment variables.");
        return;
    }

    if (!messageText) {
        return;
    }

    console.log(`Received message from ${chatId}: "${messageText}"`);

    try {
        // Step 1: Fetch all contacts and find the one with the matching telegram_id
        const allContacts = await GHL.contacts.get(locationId, {});
        const existingContact = allContacts.contacts.find((c: any) =>
            c.customFields?.some((cf: any) => cf.key === 'telegram_id' && cf.field_value === chatId.toString())
        );

        let contactId = existingContact?.id;

        // Step 2: If contact does not exist, create one
        if (!contactId) {
            console.log(`Contact not found for chatId ${chatId}. Creating a new one.`);
            const newContact = await GHL.contacts.create({
                locationId: locationId,
                firstName: msg.from?.first_name || 'Telegram User',
                lastName: msg.from?.last_name || '',
                customFields: {
                    telegram_id: chatId.toString()
                } as any
            });
            contactId = newContact.id;
            console.log(`New contact created with ID: ${contactId}`);
        } else {
            console.log(`Found existing contact with ID: ${contactId}`);
        }

        // Step 3: Add the message as a note to the contact
        if (contactId) {
            await GHL.contacts.notes.add(contactId, {
                body: `[Telegram Message]\n${messageText}`,
                contactId: contactId
            });
            console.log(`Successfully added message as a note for contact ${contactId}`);
        }

    } catch (error) {
        console.error('An error occurred while processing the message:', error);
    }
});

app.post('/send-telegram', async (req: Request, res: Response) => {
    const { contactId, message } = req.body;

    if (!contactId || !message) {
        return res.status(400).send('Missing contactId or message in request body.');
    }

    console.log(`Request to send message to contact ${contactId}: "${message}"`);

    try {
        const contact = await GHL.contacts.getOne(contactId);

        if (!contact) {
            return res.status(404).send('Contact not found.');
        }

        const telegramIdField = (contact as any).customFields?.telegram_id;

        if (telegramIdField) {
            const telegramId = telegramIdField;
            await bot.sendMessage(telegramId, message);

            console.log(`Message sent successfully to Telegram ID: ${telegramId}`);

            // Add the outbound message as a note
            await GHL.contacts.notes.add(contactId, {
                body: `[Message sent to Telegram]\n${message}`,
                contactId: contactId
            });

            res.status(200).send('Message sent successfully.');
        } else {
            console.log(`Contact ${contactId} does not have a telegram_id.`);
            res.status(404).send('Contact does not have a Telegram ID.');
        }

    } catch (error) {
        console.error('Failed to send message:', error);
        res.status(500).send('An error occurred while sending the message.');
    }
});

app.get("/", function (req, res) {
  res.sendFile(path + "index.html");
});

/*`app.listen(port, () => {
  console.log(`GHL app listening on port `);
});` is starting the Express server and making it listen on the specified port. */
app.listen(port, () => {
  console.log(`GHL app listening on port ${port}`);
});
