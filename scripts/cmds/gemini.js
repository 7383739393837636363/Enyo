const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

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

async function callGemini({ question, imageUrl, sessionId }) {
  const base = await getApiBaseUrl();
  const params = new URLSearchParams();
  if (question) params.append("q", question);
  if (imageUrl) params.append("url", imageUrl);
  params.append("session_id", sessionId || "");

  const apiUrl = `${base}/api/gemini-vision?${params.toString()}`;

  const res = await axios.get(apiUrl, {
    timeout: 180000,
    responseType: "arraybuffer",
    validateStatus: () => true,
    headers: { "User-Agent": "Mozilla/5.0" }
  });

  const contentType = res.headers["content-type"] || "";
  const buffer = Buffer.from(res.data);

  if (contentType.includes("image")) {
    return { isImage: true, buffer, contentType };
  }

  let json = null;
  try {
    json = JSON.parse(buffer.toString("utf-8"));
  } catch (e) {}

  return { isImage: false, json };
}

async function sendGeminiReply({ api, message, messageID, result, sessionId, senderID }) {
  if (result.isImage) {
    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);
    const ext = result.contentType.includes("png") ? "png" : "jpg";
    const outPath = path.join(cacheDir, `gemini_${Date.now()}.${ext}`);
    await fs.writeFile(outPath, result.buffer);

    api.setMessageReaction("✅", messageID, () => {}, true);

    return message.reply(
      {
        body: `🤖 𝗚𝗘𝗠𝗜𝗡𝗜 𝗔𝗜\n━━━━━━━━━━━━━━━━━━\n🎨 Image Generated`,
        attachment: fs.createReadStream(outPath)
      },
      (err, info) => {
        if (outPath && fs.existsSync(outPath)) fs.unlink(outPath, () => {});
        if (err || !info) return;
        global.GoatBot.onReply.set(info.messageID, {
          commandName: "gemini",
          author: senderID,
          sessionId
        });
      },
      messageID
    );
  }

  const json = result.json;
  if (!json?.status || !json?.answer) {
    let errMsg = json?.message || "Failed to get response from Gemini.";
    if (json?.examples) {
      errMsg += `\n\n💡 Examples:\n• ${json.examples.join("\n• ")}`;
    }
    api.setMessageReaction("❌", messageID, () => {}, true);
    return message.reply(`❌ ${errMsg}`);
  }

  const answer = json.answer;
  const newSessionId = json.session_id || sessionId;

  const bodyText =
    `🤖 𝗚𝗘𝗠𝗜𝗡𝗜 𝗔𝗜\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `${answer}`;

  api.setMessageReaction("✅", messageID, () => {}, true);

  return message.reply(
    bodyText,
    (err, info) => {
      if (err || !info) return;
      global.GoatBot.onReply.set(info.messageID, {
        commandName: "gemini",
        author: senderID,
        sessionId: newSessionId
      });
    },
    messageID
  );
}

module.exports = {
  config: {
    name: "gemini",
    version: "2.0.0",
    author: "Inno Alt",
    countDown: 5,
    role: 0,
    shortDescription: "Chat with Gemini AI with image generattion and persistent sessions",
    category: "AI",
    guide: {
      en:
        "{pn} <question / prompt> → start new session\n" +
        "{pn} (reply to an image) <question / edit prompt>\n" +
        "Reply to bot's answer to continue same session"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    const { messageID, senderID } = event;
    const question = args.join(" ").trim();

    let imageUrl = "";
    if (event.type === "message_reply" && event.messageReply?.attachments?.length > 0) {
      const att = event.messageReply.attachments[0];
      if (att.type === "photo") imageUrl = att.url;
    }

    if (!question && !imageUrl) {
      return message.reply(
        "⚠️ Please provide a prompt, ask a question, or reply to an image.\nExample: /gemini What is the capital of Bangladesh?"
      );
    }

    try {
      api.setMessageReaction("⏳", messageID, () => {}, true);

      const sessionId = `s_${senderID}_${Date.now()}`;
      const result = await callGemini({ question, imageUrl, sessionId });

      return await sendGeminiReply({
        api,
        message,
        messageID,
        result,
        sessionId: result?.json?.session_id || sessionId,
        senderID
      });
    } catch (err) {
      console.error(err);
      api.setMessageReaction("❌", messageID, () => {}, true);
      return message.reply("❌ Error: " + err.message);
    }
  },

  onReply: async function ({ api, event, message, Reply }) {
    if (!Reply) return;
    if (Reply.author && event.senderID !== Reply.author) return;

    const question = String(event.body || "").trim();

    let imageUrl = "";
    if (event.messageReply?.attachments?.length > 0) {
      const att = event.messageReply.attachments[0];
      if (att.type === "photo") imageUrl = att.url;
    }

    if (!question && !imageUrl) {
      return message.reply("⚠️ Please type something or reply with an image.");
    }

    try {
      api.setMessageReaction("⏳", event.messageID, () => {}, true);

      const sessionId = Reply.sessionId;
      const result = await callGemini({ question, imageUrl, sessionId });

      return await sendGeminiReply({
        api,
        message,
        messageID: event.messageID,
        result,
        sessionId: result?.json?.session_id || sessionId,
        senderID: event.senderID
      });
    } catch (err) {
      console.error(err);
      api.setMessageReaction("❌", event.messageID, () => {}, true);
      return message.reply("❌ Error: " + err.message);
    }
  }
};