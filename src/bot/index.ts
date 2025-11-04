import { Bot } from "grammy";

import ghlFeature from "./features/ghl";
import commandsFeature from "./features/commands";

export const setupBot = (bot: Bot) => {
    // Register all features
    bot.use(commandsFeature);
    bot.use(ghlFeature);

    console.log("Bot logic has been set up.");
};
