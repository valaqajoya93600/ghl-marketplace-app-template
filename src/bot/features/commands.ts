import { Composer } from "grammy";

const composer = new Composer();

// Handle the /start command.
composer.command("start", (ctx) => {
    const welcomeMessage = "Welcome! This bot integrates with our CRM. Start chatting with us, and we'll assist you shortly.";
    ctx.reply(welcomeMessage);
});

// Handle the /help command.
composer.command("help", (ctx) => {
    const helpMessage = "This bot allows you to communicate with our team directly. Simply send your messages here.\n\nAvailable commands:\n/start - Welcome message\n/help - Show this help";
    ctx.reply(helpMessage);
});

export default composer;
