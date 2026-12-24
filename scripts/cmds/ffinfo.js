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
    name: "ffinfo",
    aliases: ["freefireinfo"],
    version: "4.0",
    author: "Inno Alt",
    countDown: 5,
    role: 0,
    shortDescription: "Get Free Fire player info",
    category: "utility",
    guide: { en: "{pn} <UID>" }
  },

  onStart: async function ({ message, args, event, api }) {
    const uid = args[0];

    if (!uid || isNaN(uid)) {
      return message.reply("⚠️ Please provide a valid Free Fire UID.\nExample: /ffid 6348433559");
    }

    try {
      api.setMessageReaction("⏳", event.messageID, () => {}, true);

      const base = await getApiBaseUrl();
      const apiUrl = `${base}/api/ffinfo?uid=${encodeURIComponent(uid)}`;

      const res = await axios.get(apiUrl, {
        timeout: 15000,
        headers: { "User-Agent": "Mozilla/5.0" }
      });

      const json = res.data;

      if (!json?.status || !json?.player_info) {
        throw new Error(json?.message || "Player not found.");
      }

      const p = json.player_info;
      const br = json.battle_royale || {};
      const cs = json.clash_squad || {};
      const g = json.guild_info || {};
      const pet = json.pet_info || {};
      const eq = json.equipments || {};
      const operator = json.operator || "Inno Alt";

      let msg = `╭──〔 𝐅𝐑𝐄𝐄 𝐅𝐈𝐑𝐄 𝐈𝐍𝐅𝐎 〕──╮\n`;
      msg += `│\n│ 👤 Name: ${p.name || "N/A"}\n`;
      msg += `│ 🆔 UID: ${p.uid || "N/A"}\n`;
      msg += `│ 🆙 Level: ${p.level || "N/A"} (Exp: ${p.exp || "N/A"})\n`;
      msg += `│ 🌍 Region: ${p.region || "N/A"}\n`;
      msg += `│ 👍 Likes: ${p.likes || "N/A"}\n`;
      msg += `│ 📅 Created: ${p.created_at || "N/A"}\n`;
      msg += `│ 🕒 Last Login: ${p.last_login || "N/A"}\n`;
      msg += `│ 📦 Version: ${p.version || "N/A"}\n`;
      msg += `│ ⚙️ Release: ${p.release_version || "N/A"} (Season ${p.season_id || "N/A"})\n`;
      msg += `│ 🎮 Mode Prefer: ${p.mode_prefer || "N/A"}\n`;
      msg += `│ 👑 Prime Level: ${p.prime_level || "N/A"}\n`;
      msg += `│ 📺 Rank Show: ${p.rank_show || "N/A"}\n`;
      msg += `│ 🏷️ Title: ${p.title || "N/A"}\n`;
      msg += `│ 🔢 Account Type: ${p.account_type || "N/A"}\n`;
      msg += `│ ⏳ Time Active: ${p.time_active || "N/A"}\n`;
      msg += `│ 🖼️ Banner: ${p.banner_image || "N/A"}\n`;
      msg += `│ 📡 Source: ${p.source || "N/A"}\n`;
      msg += `│\n`;

      msg += `├──〔 𝐑𝐀𝐍𝐊 〕──\n`;
      msg += `│ 🏆 BR Rank: ${br.br_rank || "N/A"} (Max: ${br.br_max_rank || "N/A"})\n`;
      msg += `│ 🏅 BR Points: ${br.br_rank_point || 0}pts\n`;
      msg += `│ 📺 Show BR Rank: ${br.show_br_rank || "N/A"}\n`;
      msg += `│ 🛡️ CS Rank: ${cs.cs_rank || "N/A"} (Max: ${cs.cs_max_rank || "N/A"})\n`;
      msg += `│ 🏅 CS Points: ${cs.cs_rank_point || 0}pts\n`;
      msg += `│ 📺 Show CS Rank: ${cs.show_cs_rank || "N/A"}\n`;
      msg += `│\n`;

      msg += `├──〔 𝐒𝐎𝐂𝐈𝐀𝐋 〕──\n`;
      msg += `│ 🌐 Language: ${p.language || "N/A"}\n`;
      msg += `│ 👫 Gender: ${p.gender || "N/A"}\n`;
      msg += `│ 📝 Bio: ${p.signature || "N/A"}\n`;
      msg += `│\n`;

      msg += `├──〔 𝐏𝐄𝐓 〕──\n`;
      msg += `│ 🐶 Pet: ${pet.pet_name || "N/A"} (Lv. ${pet.pet_level || "N/A"})\n`;
      msg += `│ ✨ Active: ${pet.pet_is_selected || "No"}\n`;
      msg += `│ ⭐ Pet Exp: ${pet.pet_exp || 0}\n`;
      msg += `│ 🆔 Pet ID: ${pet.pet_id || "N/A"}\n`;
      msg += `│ 🎨 Skin ID: ${pet.pet_skin_id || "N/A"}\n`;
      msg += `│ 🛠️ Skill ID: ${pet.pet_selected_skill_id || "N/A"}\n`;
      msg += `│\n`;

      msg += `├──〔 𝐂𝐑𝐄𝐃𝐈𝐓 〕──\n`;
      msg += `│ 💯 Score: ${p.credit_score || "N/A"}\n`;
      msg += `│\n`;

      if (g.guild_name) {
        msg += `├──〔 𝐂𝐋𝐀𝐍 〕──\n`;
        msg += `│ 📝 Name: ${g.guild_name || "N/A"}\n`;
        msg += `│ 🆔 ID: ${g.guild_id || "N/A"}\n`;
        msg += `│ 📈 Level: ${g.guild_level || "N/A"}\n`;
        msg += `│ 👥 Members: ${g.guild_member || "N/A"}\n`;
        msg += `│ 👑 Owner ID: ${g.guild_owner_id || "N/A"}\n`;
        msg += `│\n`;
      }

      if (g.guild_leader_name) {
        msg += `├──〔 𝐂𝐋𝐀𝐍 𝐋𝐄𝐀𝐃𝐄𝐑 〕──\n`;
        msg += `│ 👤 Name: ${g.guild_leader_name || "N/A"}\n`;
        msg += `│ 🆔 UID: ${g.guild_leader_uid || "N/A"}\n`;
        msg += `│ 🆙 Level: ${g.guild_leader_level || "N/A"}\n`;
        msg += `│ 🌍 Region: ${g.guild_leader_region || "N/A"}\n`;
        msg += `│ 🏆 BR Rank: ${g.guild_leader_br_rank || "N/A"} (${g.guild_leader_br_points || 0}pts, Max: ${g.guild_leader_br_max_rank || "N/A"})\n`;
        msg += `│ 🛡️ CS Rank: ${g.guild_leader_cs_rank || "N/A"} (${g.guild_leader_cs_points || 0}pts, Max: ${g.guild_leader_cs_max_rank || "N/A"})\n`;
        msg += `│ 👍 Likes: ${g.guild_leader_likes || 0}\n`;
        msg += `│ 💎 Elite Pass: ${g.guild_leader_has_elite_pass || "N/A"}\n`;
        msg += `│ 🎨 Avatar ID: ${g.guild_leader_avatar_id || "N/A"}\n`;
        msg += `│ 🏅 Badge ID: ${g.guild_leader_badge_id || "N/A"}\n`;
        msg += `│ 🖼️ Banner ID: ${g.guild_leader_banner_id || "N/A"}\n`;
        msg += `│ 🎖️ BP Badges: ${g.guild_leader_bp_badges || "N/A"}\n`;
        msg += `│ 📅 Created: ${g.guild_leader_created_at || "N/A"}\n`;
        msg += `│ 🕒 Last Login: ${g.guild_leader_last_login || "N/A"}\n`;
        msg += `│ 📌 Pin ID: ${g.guild_leader_pin_id || "N/A"}\n`;
        msg += `│ 📊 Season ID: ${g.guild_leader_season_id || "N/A"}\n`;
        msg += `│ 🔫 Weapon Skins: ${g.guild_leader_weapon_skins || "N/A"}\n`;
        msg += `│\n`;
      }

      msg += `├──〔 𝐄𝐐𝐔𝐈𝐏𝐌𝐄𝐍𝐓𝐒 〕──\n`;
      msg += `│ 🎨 Outfit: ${eq.equipped_outfit || "N/A"}\n`;
      msg += `│ 🛡️ Avatar ID: ${eq.equipped_avatar_id || "N/A"}\n`;
      msg += `│ 🖼️ Banner ID: ${eq.equipped_banner_id || "N/A"}\n`;
      msg += `│ 🎖️ BP Badges: ${eq.equipped_bp_badges || "N/A"}\n`;
      msg += `│ 🎖️ BP ID: ${eq.equipped_bp_id || "N/A"}\n`;
      msg += `│ 🔫 Weapon: ${eq.equipped_weapon || "N/A"}\n`;
      msg += `│ 🧠 Skills: ${eq.equipped_skills || "N/A"}\n`;
      msg += `│\n`;

      msg += `╰─────────────────────\n`;
      msg += `✨ Operator: ${operator}`;

      api.setMessageReaction("✅", event.messageID, () => {}, true);
      return message.reply(msg);

    } catch (err) {
      console.error(err);
      api.setMessageReaction("❌", event.messageID, () => {}, true);
      return message.reply(`❌ Failed to fetch Free Fire ID info.\n⚠️ Error: ${err.message}`);
    }
  }
};
