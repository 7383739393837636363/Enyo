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

const RATIOS = ["auto", "1:1", "16:9", "9:16", "3:2", "2:3", "3:4", "4:3", "21:9"];

module.exports = {
  config: {
    name: "nanobanana",
    aliases: ["nb"],
    version: "1.5.1",
    author: "Inno Alt",
    countDown: 10,
    role: 0,
    shortDescription: "Generate or edit images using Nano Banana AI",
    longDescription: "Generate or edit high-quality images using Nano Banana AI",
    category: "AI",
    guide: {
      en:
        "{pn} <prompt> → generate image (default ratio 1:1)\n" +
        "{pn} <prompt> --ar 16:9 → generate with specific ratio\n" +
        "{pn} <prompt> (reply to an image) → edit that image\n" +
        "{pn} <prompt> --ar 9:16 (reply to an image) → edit image with specific ratio\n" +
        "Available ratios: auto, 1:1, 16:9, 9:16, 3:2, 2:3, 3:4, 4:3, 21:9"
    }
  },

  onStart: async function ({ api, event, args }) {
    const { threadID, messageID } = event;

    let ratio = "1:1";
    const ratioIdx = args.findIndex(a => a === "--ar" || a === "-ar" || a === "--ratio" || a === "-r");
    if (ratioIdx !== -1 && args[ratioIdx + 1]) {
      const req = args[ratioIdx + 1];
      if (RATIOS.includes(req)) ratio = req;
      args.splice(ratioIdx, 2);
    }

    const prompt = args.join(" ").trim();
    const hasImage = event.messageReply && event.messageReply.attachments?.length > 0 &&
      event.messageReply.attachments[0].type === "photo";

    if (!prompt) {
      return api.sendMessage(
        "Please provide a prompt.\n" +
        "• Generate: nanobanana a cute cat\n" +
        "• Edit: reply to an image with nanobanana make it anime style",
        threadID,
        messageID
      );
    }

    try {
      api.setMessageReaction(hasImage ? "✏️" : "🎨", messageID, () => {}, true);

      const base = await getApiBaseUrl();
      let url = `${base}/api/nb?prompt=${encodeURIComponent(prompt)}&ratio=${encodeURIComponent(ratio)}`;

      if (hasImage) {
        const imgUrl = event.messageReply.attachments[0].url;
        url += `&image=${encodeURIComponent(imgUrl)}`;
      }

      const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 120000,
        validateStatus: () => true,
        headers: { "User-Agent": "Mozilla/5.0" }
      });

      const contentType = response.headers["content-type"] || "";

      if (!contentType.includes("image")) {
        let errMsg = "Failed to generate image.";
        try {
          const jsonStr = Buffer.from(response.data).toString();
          const json = JSON.parse(jsonStr);
          if (json.message) {
            errMsg = `⚠️ ${json.message}`;
            if (json.available_ratios) {
              errMsg += `\n\n📐 𝗔𝘃𝗮𝗶𝗹𝗮𝗯𝗹𝗲 𝗥𝗮𝘁𝗶𝗼𝘀:\n• ${json.available_ratios.join(", ")}`;
            }
          }
        } catch { }
        api.setMessageReaction("❌", messageID, () => {}, true);
        return api.sendMessage(errMsg, threadID, messageID);
      }

      const cacheDir = path.join(__dirname, "cache");
      await fs.ensureDir(cacheDir);
      const filePath = path.join(cacheDir, `nb_${event.senderID}_${Date.now()}.png`);
      await fs.writeFile(filePath, Buffer.from(response.data));

      api.setMessageReaction("✅", messageID, () => {}, true);

      let caption = `🎨 𝗡𝗔𝗡𝗢𝗕𝗔𝗡𝗔𝗡𝗔 𝗚𝗘𝗡𝗘𝗥𝗔𝗧𝗘𝗗\n━━━━━━━━━━━━━━━━━━`;
      if (hasImage) {
        caption += `\n🖼️ Mode: Edit`;
        if (ratio !== "auto") caption += `\n📐 Ratio: ${ratio}`;
      } else {
        caption += `\n🖼️ Mode: Text2Image`;
        if (ratio !== "auto") caption += `\n📐 Ratio: ${ratio}`;
      }

      return api.sendMessage({
        body: caption,
        attachment: fs.createReadStream(filePath)
      }, threadID, async () => {
        if (fs.existsSync(filePath)) await fs.unlink(filePath);
      }, messageID);

    } catch (error) {
      console.error(error);
      api.setMessageReaction("❌", messageID, () => {}, true);
      return api.sendMessage("❌ Failed: " + error.message, threadID, messageID);
    }
  }
};