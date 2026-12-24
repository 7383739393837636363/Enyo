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

const ENDPOINT = "/api/gptimage2";
const RATIOS = ["1:1", "3:4", "4:3", "16:9", "9:16"];

function getImageUrl(event) {
  const pick = (list) => list?.find((a) => a.type === "photo")?.url || null;
  return pick(event.messageReply?.attachments) || pick(event.attachments);
}

function shorten(text, max = 60) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function detectExtension(buffer, contentType) {
  const magic = buffer.slice(0, 12).toString("hex");
  if (magic.startsWith("89504e470d0a1a0a")) return "png";
  if (magic.startsWith("ffd8ff")) return "jpg";
  if (magic.startsWith("47494638")) return "gif";
  if (magic.startsWith("52494646") && magic.includes("57454250")) return "webp";
  if (contentType.includes("png")) return "png";
  if (contentType.includes("gif")) return "gif";
  if (contentType.includes("webp")) return "webp";
  return "jpg";
}

const CARD_TOP = "┏━━━━ 🧠 𝐆𝐏𝐓 𝐈𝐌𝐀𝐆𝐄 𝟐 ━━━━┓";
const CARD_BOTTOM = "┗━━━━━━━━━━━━━━━━━━━━━┛";

function usageText(prefix, commandName) {
  return [
    CARD_TOP,
    "┃",
    `┃ ✍️ ${prefix}${commandName} <prompt>`,
    `┃ 📐 ${prefix}${commandName} <prompt> --ar 16:9`,
    "┃ 🖌️ Reply to an image + prompt",
    "┃",
    `┃ 📏 ${RATIOS.join(" • ")}`,
    CARD_BOTTOM
  ].join("\n");
}

function resultText({ isEdit, ratio, seconds, prompt }) {
  return [
    CARD_TOP,
    "┃",
    `┃ ${isEdit ? "🖌️" : "🎨"} 𝐌𝐨𝐝𝐞 ⟶ ${isEdit ? "Edit" : "Text → Image"}`,
    `┃ 📐 𝐑𝐚𝐭𝐢𝐨 ⟶ ${ratio}`,
    `┃ ⏱️ 𝐓𝐢𝐦𝐞 ⟶ ${seconds}s`,
    `┃ 💬 𝐏𝐫𝐨𝐦𝐩𝐭 ⟶ ${shorten(prompt)}`,
    "┃",
    CARD_BOTTOM
  ].join("\n");
}

module.exports = {
  config: {
    name: "gpt",
    aliases: ["gptimg"],
    version: "1.2",
    author: "Inno Alt",
    countDown: 10,
    role: 0,
    shortDescription: { en: "Generate or edit images with GPT Image 2" },
    longDescription: { en: "Text-to-image or image-edit generation using GPT Image 2" },
    category: "AI",
    guide: {
      en:
        "   {pn} <prompt> --ar <ratio>\n" +
        "   Reply to an image + {pn} <prompt> → edit that image\n\n" +
        `📐 Ratios: ${RATIOS.join(", ")}`
    }
  },

  onStart: async function ({ api, event, args, message, prefix, commandName }) {
    const { messageID } = event;


    let workingArgs = [...args];
    let ratio = null;

    const arIndex = workingArgs.findIndex((a) => a.toLowerCase() === "--ar");
    if (arIndex !== -1) {
      const ratioArg = workingArgs[arIndex + 1];
      if (!ratioArg || !RATIOS.includes(ratioArg)) {
        return message.reply(`❌ Invalid ratio. Use one of: ${RATIOS.join(", ")}`);
      }
      ratio = ratioArg;
      workingArgs = [...workingArgs.slice(0, arIndex), ...workingArgs.slice(arIndex + 2)];
    }

    const prompt = workingArgs.join(" ").trim();
    const imageUrl = getImageUrl(event);

    if (!prompt) {
      return message.reply(
        imageUrl
          ? "❌ Please write what you want to change in the image."
          : usageText(prefix, commandName)
      );
    }

    const isEdit = Boolean(imageUrl);
    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    api.setMessageReaction("⏳", messageID, () => {}, true);

    const startedAt = Date.now();
    let filePath;

    try {
      const baseUrl = await getApiBaseUrl();

      const res = await axios.get(`${baseUrl}${ENDPOINT}`, {
        params: { prompt, ratio: ratio || undefined, image: imageUrl || undefined },
        timeout: 180000,
        responseType: "arraybuffer",
        validateStatus: () => true
      });

      const contentType = res.headers["content-type"] || "";
      const buffer = Buffer.from(res.data);
      const isError = contentType.includes("json") || contentType.includes("text") || res.status >= 400;

      if (isError) {
        let errMsg = `HTTP ${res.status} ${res.statusText || ""}`.trim();
        try {
          const errData = JSON.parse(buffer.toString("utf-8"));
          errMsg = errData?.message || errData?.error || errMsg;
        } catch {
          const snippet = buffer.toString("utf-8").replace(/\s+/g, " ").trim().slice(0, 150);
          if (snippet) errMsg = snippet;
        }
        api.setMessageReaction("❌", messageID, () => {}, true);
        return message.reply(`❌ GPT Image 2 failed: ${errMsg}`);
      }

      const usedRatio = res.headers["x-ratio"] || ratio || "default";
      filePath = path.join(cacheDir, `gpt_${Date.now()}.${detectExtension(buffer, contentType)}`);
      await fs.writeFile(filePath, buffer);

      api.setMessageReaction("✅", messageID, () => {}, true);

      return message.reply({
        body: resultText({
          isEdit,
          ratio: usedRatio,
          seconds: Math.round((Date.now() - startedAt) / 1000),
          prompt
        }),
        attachment: fs.createReadStream(filePath)
      });
    } catch (err) {
      console.error("[gpt] Error:", err.message);
      api.setMessageReaction("❌", messageID, () => {}, true);
      return message.reply(`❌ GPT Image 2 failed: ${err.message}`);
    } finally {
      if (filePath) fs.remove(filePath).catch(() => {});
    }
  }
};