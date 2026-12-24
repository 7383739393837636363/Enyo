const EFFECTS = ["LOVE", "GIFT_WRAP", "CELEBRATION", "FIRE"];

module.exports = {
  config: {
    name: "effect",
    aliases: ["fx"],
    version: "1.0",
    author: "Inno Alt",
    countDown: 3,
    role: 0,
    shortDescription: "Send a text bubble effect",
    category: "boxchat",
    guide: "{pn} fire hello"
  },

  onStart: async ({ api, event, args }) => {
    const name = String(args[0] || "").toUpperCase();
    const body = args.slice(1).join(" ").trim();
    if (!EFFECTS.includes(name) || !body) {
      return api.sendMessage(
        "Use: effect <love|gift_wrap|celebration|fire> <text>",
        event.threadID,
        event.messageID
      );
    }
    return api.sendMessage(
      { body, effect: name },
      event.threadID,
      event.messageID
    );
  }
};