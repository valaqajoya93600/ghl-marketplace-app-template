import { Composer } from "grammy";
import { GHL } from "../../index";

const composer = new Composer();

composer.on("message:text", async (ctx) => {
    const chatId = ctx.message.chat.id;
    const messageText = ctx.message.text;
    const from = ctx.message.from;

    const locationId = process.env.GHL_LOCATION_ID;

    if (!locationId) {
        console.error("GHL_LOCATION_ID is not set.");
        return;
    }

    console.log(`Received message from ${chatId}: "${messageText}"`);

    try {
        // Step 1: Find or create contact
        const contactSearchResult = await GHL.contacts.searchWithFilters({
            locationId,
            pageLimit: 1,
            filters: [{
                field: 'custom.telegram_id',
                operator: 'eq',
                value: chatId.toString()
            }]
        } as any); // Using 'as any' to bypass strict type check for filters

        let contact = contactSearchResult.contacts[0];

        if (!contact) {
            console.log(`Contact not found for chatId ${chatId}. Creating a new one.`);
            contact = await GHL.contacts.create({
                locationId: locationId,
                firstName: from?.first_name || 'Telegram User',
                lastName: from?.last_name || '',
                customFields: { telegram_id: chatId.toString() } as any
            });
            console.log(`New contact created with ID: ${contact.id}`);
        } else {
            console.log(`Found existing contact with ID: ${contact.id}`);
        }

        const contactId = contact?.id;

        if (!contactId) {
            console.error('Could not determine contactId');
            return;
        }

        // Step 2: Find or create conversation
        const conversationSearchResult = await GHL.conversations.search({ locationId, contactId });
        let conversation = conversationSearchResult.conversation[0];

        if (!conversation) {
            console.log(`No conversation found for contact ${contactId}. Creating one.`);
            conversation = await GHL.conversations.create(locationId, contactId);
            console.log(`New conversation created with ID: ${conversation.id}`);
        } else {
            console.log(`Found existing conversation with ID: ${conversation.id}`);
        }

        // Step 3: Add inbound message to the conversation
        await GHL.conversations.messages.addInbound(conversation.id, {
            type: 'Custom',
            message: messageText,
        });

        console.log(`Successfully added inbound message to conversation ${conversation.id}`);

    } catch (error) {
        console.error('An error occurred while processing the message:', error);
    }
});

export default composer;
