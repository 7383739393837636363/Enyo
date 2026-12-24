const { getPrefix } = global.utils;
const { commands, aliases } = global.GoatBot;

function getDescription(config, langCode) {
  const desc = config.shortDescription || config.description || config.longDescription;

  if (!desc) return "No description available ok";
  if (typeof desc === "string") return desc;

  if (typeof desc === "object") {
    return desc[langCode] || desc.en || Object.values(desc)[0] || "No description available";
  }

  return "No description available";
}

function getGuideText(config, langCode, prefix) {
  let guide = config.guide;

  if (!guide) return "";

  if (typeof guide === "object") {
    guide = guide[langCode] || guide.en || guide.body || Object.values(guide).find(value => typeof value === "string") || "";
    if (typeof guide === "object") guide = guide.body || "";
  }

  if (typeof guide !== "string") return "";

  return guide
    .replace(/\{pn\}/g, prefix + config.name)
    .replace(/\{p\}/g, prefix);
}

function getCategoryEmoji(category) {
  const map = {
    AI: "🤖",
    ANIME: "🌸",
    "BOX CHAT": "💬",
    ECONOMY: "💰",
    "FUN & SOCIAL": "🎉",
    GAMES: "🎮",
    IMAGE: "🖼️",
    ISLAMIC: "🕌",
    LOVE: "💖",
    MEDIA: "🎵",
    OWNER: "👑",
    RANK: "🏆",
    SYSTEM: "⚙️",
    TOOLS: "🛠️",
    TTS: "🗣️",
    UTILITY: "🧰",
    OTHERS: "✨"
  };
  return map[category] || "✨";
}

module.exports = {
  config: {
    name: "help",
    aliases: ["commands", "cmds"],
    version: "4.1",
    author: "Inno Alt",
    countDown: 5,
    role: 0,
    shortDescription: { en: "View command usage" },
    longDescription: { en: "View all available commands" },
    description: "View command usage and command list",
    category: "SYSTEM",
    guide: { en: "{pn} [command name]" },
    priority: 1
  },

  langs: {
    en: {
      commandNotFound: "⚠️ 𝐂𝐨𝐦𝐦𝐚𝐧𝐝 \"%1\" 𝐧𝐨𝐭 𝐟𝐨𝐮𝐧𝐝!",
      getInfoCommand: `╭───〔 📌 𝐂𝐎𝐌𝐌𝐀𝐍𝐃 𝐈𝐍𝐅𝐎 〕───╮
│
│ ✨ 𝐍𝐚𝐦𝐞        : %1
│ 📝 𝐃𝐞𝐬𝐜𝐫𝐢𝐩𝐭𝐢𝐨𝐧 : %2
│ 🏷️ 𝐀𝐥𝐢𝐚𝐬𝐞𝐬     : %3
│ 🧬 𝐕𝐞𝐫𝐬𝐢𝐨𝐧     : %4
│ 🛡️ 𝐑𝐨𝐥𝐞        : %5
│ ⏳ 𝐂𝐨𝐨𝐥𝐝𝐨𝐰𝐧    : %6s
│ 👤 𝐀𝐮𝐭𝐡𝐨𝐫      : %7
│
├───〔 📖 𝐔𝐒𝐀𝐆𝐄 〕─────────┤
%8
╰────────────────────────╯`
    }
  },

  onStart: async function ({ api, message, args, event, usersData, threadsData, getLang, role }) {
    const { threadID } = event;
    const langCode = await threadsData.get(threadID, "data.lang") || global.GoatBot.config.language;
    const prefix = getPrefix(threadID);

    const commandName = (args[0] || "").toLowerCase();
    const command = commands.get(commandName) || commands.get(aliases.get(commandName));

    if (!args[0]) {
      const categories = {};
      let totalCommands = 0;

      for (const [, value] of commands) {
        if (value.config.role > role) continue;

        const category = (value.config.category || "OTHERS").toUpperCase();

        if (!categories[category]) {
          categories[category] = [];
        }

        categories[category].push(value.config.name);
        totalCommands++;
      }

      let adminName = "Not Set";
      const adminList = global.GoatBot?.config?.adminBot;
      if (Array.isArray(adminList) && adminList.length > 0) {
        const firstAdminUid = String(adminList[0]).trim();
        if (firstAdminUid) {
          try {
            adminName = await usersData.getName(firstAdminUid);
          } catch (_) {
            adminName = null;
          }
          if (!adminName && api && typeof api.getUserInfo === "function") {
            try {
              const info = await api.getUserInfo(firstAdminUid);
              adminName = info?.[firstAdminUid]?.name || firstAdminUid;
            } catch (_) {
              adminName = firstAdminUid;
            }
          }
          if (!adminName) {
            adminName = firstAdminUid;
          }
        }
      }

      let helpMsg = `╭━━━━━〔 ✨ SAAN 𝐀𝐈 𝐌𝐄𝐍𝐔 ✨ 〕━━━━━╮
┃
`;

      for (const category of Object.keys(categories).sort()) {
        const names = categories[category].sort();
        const emoji = getCategoryEmoji(category);

        helpMsg += `┣━━〔 ${emoji} ${category} (${names.length}) 〕\n`;
        helpMsg += `┃ ${names.map(cmd => `〘 ${cmd} 〙`).join(" ")}\n`;
        helpMsg += `┃\n`;
      }

      helpMsg += `┣━━〔 📊 𝐈𝐍𝐅𝐎 〕━━━━━━━━━━━━━┫
┃
┃ 👑 𝐀𝐝𝐦𝐢𝐧    : ${adminName}
┃ 💠 𝐏𝐫𝐞𝐟𝐢𝐱    : ${prefix}
┃ 📦 𝐂𝐨𝐦𝐦𝐚𝐧𝐝𝐬  : ${totalCommands}
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯
💡 𝐓𝐢𝐩: ${prefix}help <command> 𝐝𝐢𝐲𝐞 𝐝𝐞𝐭𝐚𝐢𝐥𝐬 𝐝𝐞𝐤𝐡𝐨`;

      return message.reply(helpMsg);
    }

    if (!command) {
      return message.reply(getLang("commandNotFound", args[0]));
    }

    const config = command.config;
    const description = getDescription(config, langCode);
    const usage = getGuideText(config, langCode, prefix);

    const permission =
      config.role == 0 ? "All Users" :
      config.role == 1 ? "Group Admin" :
      config.role == 2 ? "Bot Admin" :
      config.role == 3 ? "Premium User" :
      config.role == 4 ? "Developer" :
      "Unknown";

    const usageText = usage
      .split("\n")
      .map(line => `│   ${line}`)
      .join("\n");

    return message.reply(
      getLang(
        "getInfoCommand",
        config.name,
        description,
        config.aliases?.join(", ") || "None",
        config.version || "1.0.0",
        permission,
        config.countDown || 1,
        config.author || "Unknown",
        usageText
      )
    );
  }
};
