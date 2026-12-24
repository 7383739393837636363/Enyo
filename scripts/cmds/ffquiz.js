const axios = require("axios");

const API_CONFIG_URL = "https://raw.githubusercontent.com/xalmandevv/xalmanx210/refs/heads/main/apis.json";

const apiKey = () => "xalman-hub";
const FALLBACK = () => "https://xalman-apis.vercel.app";

let apiBaseUrl = null;
let apiConfigRequest = null;

async function getApiBaseUrl() {
  if (apiBaseUrl) return apiBaseUrl;
  if (!apiConfigRequest) {
    apiConfigRequest = axios
      .get(API_CONFIG_URL, { timeout: 15000 })
      .then(({ data }) => {
        const key = apiKey();
        const baseUrl = data?.[key];
        if (typeof baseUrl !== "string" || !baseUrl.trim()) {
          throw new Error(`Missing API key in apis.json: ${key}`);
        }
        apiBaseUrl = baseUrl.replace(/\/+$/, "");
        return apiBaseUrl;
      })
      .catch((error) => {
        const fallback = FALLBACK();
        if (fallback && fallback.trim()) {
          apiBaseUrl = fallback.replace(/\/+$/, "");
          return apiBaseUrl;
        }
        throw error;
      })
      .finally(() => {
        apiConfigRequest = null;
      });
  }
  return apiConfigRequest;
}

module.exports = {
  config: {
    name: "ffquiz",
    aliases: ["ffqz"],
    version: "1.0",
    author: "Inno Alt",
    role: 0,
    category: "GAMES",
    description: " Free Fire Quiz"
  },

  onStart: async function({ api, event, usersData }) {
    try {
      if (!global.GoatBot.onReply) global.GoatBot.onReply = new Map();

      const base = await getApiBaseUrl();
      const apiUrl = `${base}/api/ffquiz`;
      
      const response = await axios.get(apiUrl, { timeout: 15000 });
      const q = response.data;

      if (!q || !q.status || !q.question) {
        throw new Error("Invalid API response");
      }

      const options = {
        A: q.options[0].replace(/^A\.?\s*/, ""),
        B: q.options[1].replace(/^B\.?\s*/, ""),
        C: q.options[2].replace(/^C\.?\s*/, ""),
        D: q.options[3].replace(/^D\.?\s*/, "")
      };

      const quizMsg = `╭───〔 🎯 𝗙𝗙 𝗤𝗨𝗜𝗭 〕───╮\n│\n│ ❓ ${q.question}\n│\n│ 🅰️ 𝗔) ${options.A}\n│ 🅱️ 𝗕) ${options.B}\n│ 🅾️ 𝗖) ${options.C}\n│ 🅳 𝗗) ${options.D}\n│\n│ ⏱️ 𝗥𝗲𝗽𝗹𝘆 𝘄𝗶𝘁𝗵 𝗔, 𝗕, 𝗖 𝗼𝗿 𝗗\n│\n╰─────────────────────`;

      const msg = await api.sendMessage(quizMsg, event.threadID, event.messageID);

      global.GoatBot.onReply.set(msg.messageID, {
        type: "reply",
        commandName: this.config.name,
        author: event.senderID,
        messageID: msg.messageID,
        correctAnswer: q.answer.toUpperCase(),
        correctText: q.correct_text
      });

      setTimeout(() => {
        try { api.unsendMessage(msg.messageID); } catch {}
        global.GoatBot.onReply.delete(msg.messageID);
      }, 60000);

    } catch (error) {
      if (error.response && error.response.status === 429) {
        api.sendMessage("⚠️ 𝗦𝗲𝗿𝘃𝗲𝗿 𝗶𝘀 𝗯𝘂𝘀𝘆. 𝗣𝗹𝗲𝗮𝘀𝗲 𝘁𝗿𝘆 𝗮𝗴𝗮𝗶𝗻 𝗶𝗻 𝗮 𝗳𝗲𝘄 𝘀𝗲𝗰𝗼𝗻𝗱𝘀.", event.threadID, event.messageID);
      } else {
        api.sendMessage(`❌ 𝗘𝗿𝗿𝗼𝗿: ${error.message}`, event.threadID, event.messageID);
      }
    }
  },

  onReply: async function({ api, event, Reply, usersData }) {
    if (!Reply) return;

    const { correctAnswer, correctText, author, messageID } = Reply;

    if (event.senderID !== author)
      return api.sendMessage("🐸 𝗧𝗵𝗶𝘀 𝗾𝘂𝗶𝘇 𝗶𝘀 𝗻𝗼𝘁 𝗳𝗼𝗿 𝘆𝗼𝘂! 𝗦𝘁𝗮𝗿𝘁 𝘆𝗼𝘂𝗿 𝗼𝘄𝗻.", event.threadID, event.messageID);

    const userReply = event.body.trim().toUpperCase();

    if (!["A","B","C","D"].includes(userReply))
      return api.sendMessage("❌ 𝗣𝗹𝗲𝗮𝘀𝗲 𝗿𝗲𝗽𝗹𝘆 𝘄𝗶𝘁𝗵 𝗔, 𝗕, 𝗖 𝗼𝗿 𝗗 𝗼𝗻𝗹𝘆!", event.threadID, event.messageID);

    const userData = await usersData.get(author);
    const rewardCoins = 500;

    if (userReply === correctAnswer.toUpperCase()) {
      await usersData.set(author, {
        money: (userData.money || 0) + rewardCoins,
        data: userData.data || {}
      });

      const editedMsg = `╭───〔 🎯 𝗙𝗙 𝗤𝗨𝗜𝗭 〕───╮\n│\n│ ✅ 𝗖𝗢𝗥𝗥𝗘𝗖𝗧 𝗔𝗡𝗦𝗪𝗘𝗥!\n│\n│ 📖 𝗘𝘅𝗽𝗹𝗮𝗻𝗮𝘁𝗶𝗼𝗻: ${correctText}\n│ 🎁 𝗥𝗲𝘄𝗮𝗿𝗱: +${rewardCoins} 𝗖𝗼𝗶𝗻𝘀\n│\n╰─────────────────────`;

      try {
        await api.editMessage(editedMsg, messageID);
      } catch (e) {
        await api.sendMessage(editedMsg, event.threadID);
      }
      
    } else {
      const editedMsg = `╭───〔 🎯 𝗙𝗙 𝗤𝗨𝗜𝗭 〕───╮\n│\n│ ❌ 𝗪𝗥𝗢𝗡𝗚 𝗔𝗡𝗦𝗪𝗘𝗥!\n│\n│ ✔ 𝗥𝗶𝗴𝗵𝘁 𝗔𝗻𝘀𝘄𝗲𝗿: ${correctAnswer.toUpperCase()} (${correctText})\n│\n╰─────────────────────`;

      try {
        await api.editMessage(editedMsg, messageID);
      } catch (e) {
        await api.sendMessage(editedMsg, event.threadID);
      }
    }

    global.GoatBot.onReply.delete(messageID);
  }
};
