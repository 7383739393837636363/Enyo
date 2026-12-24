const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");

const API_BASE_URL = String(
  global.GoatBot?.config?.cmdStoreUrl ||
  global.GoatBot?.config?.cmdStore?.baseUrl ||
  "https://nx-command-store.vercel.app"
).trim().replace(/\/+$/, "");

const PAGE_SIZE = 20;
const API_LIMIT = 100;
const MAX_RESULT_NAMES = 20;
const MAX_SOURCE_BYTES = 2 * 1024 * 1024;

function getUploadKey() {
  return String(
    global.GoatBot?.config?.cmdStoreUploadKey ||
    global.GoatBot?.config?.cmdStore?.uploadKey ||
    process.env.CMD_STORE_UPLOAD_KEY ||
    "xalmanx210"
  ).trim();
}

const STORE_TAG = "SA 𝗦𝗧𝗢𝗥𝗘";
const HEAD = `╭━━━〔 📦 ${STORE_TAG} 〕━━━╮`;
const FOOT = "╰━━━━━━━━━━━━━━━━━━━╯";
const LINE = "┣━━━━━━━━━━━━━━━━━━━";

function box(...lines) {
  const body = lines
    .flatMap(l => String(l).split("\n"))
    .map(l => (l === "---" ? LINE : l === "" ? "┃" : `┃ ${l}`));
  return [HEAD, "┃", ...body, "┃", FOOT].join("\n");
}

const ui = {
  ok: (title, ...lines) => box(`✅ ${title}`, "", ...lines),
  warn: (...lines) => box("⚠️ 𝗡𝗲𝗲𝗱 𝗦𝗼𝗺𝗲𝘁𝗵𝗶𝗻𝗴", "", ...lines),
  fail: (...lines) => box("❌ 𝗙𝗮𝗶𝗹𝗲𝗱", "", ...lines),
  info: (...lines) => box(...lines)
};

function formatItem(command, number) {
  const author = command.author || command.authorSlug || "unknown";
  const version = command.version ? ` • v${command.version}` : "";
  return `◈ ${number}. ${command.name}\n   👤 ${author}${version}\n   🆔 ID: ${command.id}`;
}

function getRawPath(command) {
  return (
    command.rawPath ||
    `/api/commands/${encodeURIComponent(command.authorSlug)}/${encodeURIComponent(command.name)}/raw`
  );
}

function getCommandIdsFromReply(body) {
  if (typeof body !== "string") return [];
  return [...body.matchAll(/\bID:\s*(\d{1,20})/g)].map(m => m[1]);
}

async function requestJson(route, options = {}) {
  const response = await fetch(`${API_BASE_URL}${route}`, {
    ...options,
    headers: { Accept: "application/json", ...(options.headers || {}) },
    signal: options.signal || AbortSignal.timeout(15000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.ok) {
    const error = new Error(payload?.error?.message || `Command Store returned HTTP ${response.status}`);
    error.status = response.status;
    error.code = payload?.error?.code;
    throw error;
  }
  return payload.data;
}

async function requestSource(route) {
  const response = await fetch(`${API_BASE_URL}${route}`, {
    headers: { Accept: "text/plain, application/javascript" },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    throw Object.assign(new Error(`Command source returned HTTP ${response.status}`), { status: response.status });
  }
  return response.text();
}

function installFromSource(
  fileName, configCommands, api, threadModel, userModel,
  dashBoardModel, globalModel, threadsData, usersData,
  dashBoardData, globalData, getLang, rawCode
) {
  const GoatBot = global.GoatBot;
  let dirPath = null;
  let backup = null;
  let wrote = false;

  try {
    const safeName = path.basename(String(fileName || "")).replace(/\.js$/i, "");
    if (!/^[\w.-]+$/.test(safeName)) throw new Error("Invalid file name.");
    if (typeof rawCode !== "string" || !rawCode.trim()) throw new Error("Command source is empty.");
    if (Buffer.byteLength(rawCode) > MAX_SOURCE_BYTES) throw new Error("Command source is too large (max 2MB).");

    rawCode = rawCode
      .replace(/^\uFEFF/, "")
      .replace(/^\s*```(?:js|javascript)?\s*\n?/i, "")
      .replace(/\n?```\s*$/, "");

    dirPath = path.join(__dirname, `${safeName}.js`);
    const replaced = fs.existsSync(dirPath);
    if (replaced) backup = fs.readFileSync(dirPath, "utf-8");

    fs.writeFileSync(dirPath, rawCode, "utf-8");
    wrote = true;

    delete require.cache[require.resolve(dirPath)];
    const command = require(dirPath);
    const cfg = command.config;
    if (!cfg || !cfg.name) throw new Error("Invalid module: config.name is undefined.");

    const commandName = String(cfg.name).toLowerCase();
    const aliases = cfg.aliases || [];
    if (!Array.isArray(aliases)) throw new Error('"config.aliases" must be an array.');

    const old = GoatBot.commands.get(commandName);
    if (old) {
      for (const a of old.config?.aliases || []) GoatBot.aliases.delete(a);
      GoatBot.commands.delete(commandName);
      for (const key of ["onChat", "onEvent", "onAnyEvent"]) {
        const i = GoatBot[key].indexOf(commandName);
        if (i !== -1) GoatBot[key].splice(i, 1);
      }
      GoatBot.onFirstChat = GoatBot.onFirstChat.filter(x => x.commandName !== commandName);
      const idx = GoatBot.commandFilesPath.findIndex(x => x.commandName.includes(commandName));
      if (idx !== -1) GoatBot.commandFilesPath.splice(idx, 1);
    }

    for (const a of aliases) {
      if (GoatBot.aliases.has(a) && GoatBot.aliases.get(a) !== commandName)
        throw new Error(`Alias "${a}" already used by "${GoatBot.aliases.get(a)}"`);
    }
    for (const a of aliases) GoatBot.aliases.set(a, commandName);

    if (cfg.envGlobal && typeof cfg.envGlobal === "object" && !Array.isArray(cfg.envGlobal)) {
      configCommands.envGlobal = configCommands.envGlobal || {};
      for (const k in cfg.envGlobal)
        if (!configCommands.envGlobal[k]) configCommands.envGlobal[k] = cfg.envGlobal[k];
    }
    if (cfg.envConfig && typeof cfg.envConfig === "object" && !Array.isArray(cfg.envConfig)) {
      configCommands.envCommands = configCommands.envCommands || {};
      configCommands.envCommands[commandName] = configCommands.envCommands[commandName] || {};
      for (const [k, v] of Object.entries(cfg.envConfig))
        if (configCommands.envCommands[commandName][k] === undefined)
          configCommands.envCommands[commandName][k] = v;
    }

    if (command.onChat) GoatBot.onChat.push(commandName);
    if (command.onFirstChat) GoatBot.onFirstChat.push({ commandName, threadIDsChattedFirstTime: [] });
    if (command.onEvent) GoatBot.onEvent.push(commandName);
    if (command.onAnyEvent) GoatBot.onAnyEvent.push(commandName);

    GoatBot.commands.set(commandName, command);
    GoatBot.commandFilesPath.push({
      filePath: path.normalize(dirPath),
      commandName: [commandName, ...aliases]
    });

    if (Array.isArray(configCommands.commandUnload)) {
      const i = configCommands.commandUnload.indexOf(`${safeName}.js`);
      if (i !== -1) configCommands.commandUnload.splice(i, 1);
    }
    fs.writeFileSync(global.client.dirConfigCommands, JSON.stringify(configCommands, null, 2));

    if (typeof command.onLoad === "function") {
      command.onLoad({
        api, threadModel, userModel, dashBoardModel, globalModel,
        threadsData, usersData, dashBoardData, globalData
      });
    }

    return { status: "success", name: commandName, command, replaced };
  } catch (error) {
    try {
      if (wrote && dirPath) {
        if (backup !== null) fs.writeFileSync(dirPath, backup, "utf-8");
        else fs.removeSync(dirPath);
        delete require.cache[require.resolve(dirPath)];
      }
    } catch {}
    return { status: "failed", name: fileName, error };
  }
}

function runInstall(name, source, context) {
  const c = context;
  const result = installFromSource(
    name, c.configCommands, c.api, c.threadModel, c.userModel,
    c.dashBoardModel, c.globalModel, c.threadsData, c.usersData,
    c.dashBoardData, c.globalData, c.getLang, source
  );
  if (result.status !== "success") throw result.error || new Error("Command installation failed.");
  return result;
}

async function installFromStore({ commandId, replyBody, context }) {
  let id = String(commandId || "").trim();

  if (/^\d+$/.test(id)) {
    const ordinal = Number(id);
    const repliedIds = getCommandIdsFromReply(replyBody);
    if (Number.isSafeInteger(ordinal) && ordinal >= 1 && ordinal <= repliedIds.length) {
      id = repliedIds[ordinal - 1];
    }
  }

  if (!/^\d{1,20}$/.test(id)) {
    throw new Error("Use a command ID, or reply to search results with a list number such as 1.");
  }

  const command = await requestJson(`/api/commands/id/${encodeURIComponent(id)}`);
  const source = await requestSource(getRawPath(command));
  const result = runInstall(command.name, source, context);
  return { command, result };
}

async function installFromUrl({ url, fileName, context }) {
  if (!url || !/^https?:\/\//i.test(url)) throw new Error("Please provide a valid URL (http/https).");

  let targetName = String(fileName || "").trim();
  if (!targetName) {
    try {
      const base = path.basename(new URL(url).pathname);
      if (base && base.endsWith(".js")) targetName = base;
    } catch {}
  }
  if (!targetName) targetName = `cmd_${Date.now()}.js`;
  if (!targetName.endsWith(".js")) targetName += ".js";

  let fetchUrl = url;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host === "pastebin.com") {
      fetchUrl = url.replace(/https:\/\/pastebin\.com\/(?!raw\/)(.*)/, "https://pastebin.com/raw/$1").replace(/\/$/, "");
    } else if (host === "github.com") {
      fetchUrl = url.replace(/https:\/\/github\.com\/(.*)\/blob\/(.*)/, "https://raw.githubusercontent.com/$1/$2");
    }
  } catch {}

  const res = await axios.get(fetchUrl, {
    timeout: 20000,
    maxContentLength: MAX_SOURCE_BYTES,
    responseType: "text",
    transformResponse: [d => d],
    headers: { "User-Agent": "Mozilla/5.0" }
  });

  const source = res.data;
  if (typeof source !== "string" || !source.trim()) throw new Error("Failed to read source code from URL.");

  const cleanName = targetName.replace(/\.js$/i, "");
  const result = runInstall(cleanName, source, context);
  return { name: result.name || cleanName, fileName: targetName, replaced: result.replaced };
}

function getLocalCommandFiles() {
  return fs.readdirSync(__dirname).filter(file =>
    file.toLowerCase().endsWith(".js") &&
    !file.startsWith(".") &&
    !file.endsWith(".eg.js")
  );
}

function findLocalCommandFile(requestedName) {
  const wanted = String(requestedName || "").toLowerCase().replace(/\.js$/, "");
  if (!wanted) return null;
  const files = getLocalCommandFiles();

  const exact = files.find(file => path.basename(file, ".js").toLowerCase() === wanted);
  if (exact) return exact;

  return files.find(file => {
    const source = fs.readFileSync(path.join(__dirname, file), "utf8");
    const match = source.match(/\bname\s*:\s*["']([^"']+)["']/);
    return match && match[1].toLowerCase() === wanted;
  }) || null;
}

function getUploadOptions() {
  const key = getUploadKey();
  if (!key) throw new Error("Upload key is not set. Add cmdStoreUploadKey in config.json.");
  return { headers: { "Content-Type": "application/json", "x-upload-key": key } };
}

async function inspectLocalCommand(fileName) {
  const source = fs.readFileSync(path.join(__dirname, fileName), "utf8");
  const result = await requestJson("/api/uploads/inspect", {
    method: "POST",
    ...getUploadOptions(),
    body: JSON.stringify({ source })
  });
  return { fileName, source, result };
}

async function publishLocalCommand(inspected) {
  return requestJson("/api/uploads/commit", {
    method: "POST",
    ...getUploadOptions(),
    body: JSON.stringify({ source: inspected.source })
  });
}

function compactNames(items) {
  if (!items.length) return "—";
  const shown = items.slice(0, MAX_RESULT_NAMES).join(", ");
  return items.length > MAX_RESULT_NAMES ? `${shown}, … (+${items.length - MAX_RESULT_NAMES})` : shown;
}

function resolveName(obj, fallback) {
  if (!obj) return fallback;
  if (typeof obj === "string") return obj;
  return obj.name || obj.commandName || obj.fileName || obj.title || obj.slug || obj.id || fallback;
}

function resolveVersion(obj) {
  if (!obj || typeof obj === "string") return "";
  const v = obj.version || obj.commandVersion || obj.ver;
  return v ? ` v${v}` : "";
}

function resolveId(obj) {
  if (!obj || typeof obj === "string") return "";
  const id = obj.id || obj.commandId || obj.storeId;
  return id ? ` (#${id})` : "";
}

function formatUploadLabel(item) {
  return `${resolveName(item, "unknown")}${resolveVersion(item)}${resolveId(item)}`;
}

async function uploadFiles(fileNames) {
  const summary = { published: [], updated: [], already: [], failed: [] };

  for (const fileName of fileNames) {
    try {
      const inspected = await inspectLocalCommand(fileName);
      const labelName = inspected.result.name || inspected.result.commandName || path.basename(fileName, ".js");

      if (inspected.result.decision !== "newer") {
        summary.already.push({ name: labelName, version: inspected.result.version });
        continue;
      }

      try {
        const committed = await publishLocalCommand(inspected);
        const entry = {
          name: committed?.name || committed?.commandName || labelName,
          version: committed?.version || inspected.result.version,
          id: committed?.id || committed?.commandId || committed?.storeId
        };
        summary[inspected.result.storedVersion ? "updated" : "published"].push(entry);
      } catch (error) {
        if (error.code === "VERSION_NOT_NEWER") {
          summary.already.push({ name: labelName, version: inspected.result.version });
        } else {
          throw error;
        }
      }
    } catch (error) {
      summary.failed.push({ name: path.basename(fileName, ".js"), error: error.message });
    }
  }
  return summary;
}

function formatUploadSummary(summary, scope) {
  const section = (title, items, render) => [
    title,
    ...(items.length ? items.map(render) : ["   — None"]),
    ""
  ];

  const lines = [
    "📤 𝗨𝗽𝗹𝗼𝗮𝗱 𝗥𝗲𝗽𝗼𝗿𝘁",
    `🎯 Scope: ${scope}`,
    "---",
    "",
    ...section(`🆕 𝗡𝗲𝘄 (${summary.published.length})`, summary.published, i => `   ➜ ${formatUploadLabel(i)}`),
    ...section(`♻️ 𝗨𝗽𝗱𝗮𝘁𝗲𝗱 (${summary.updated.length})`, summary.updated, i => `   ➜ ${formatUploadLabel(i)}`)
  ];

  lines.push(`✅ 𝗨𝗽-𝘁𝗼-𝗱𝗮𝘁𝗲 (${summary.already.length})`);
  lines.push(
    summary.already.length
      ? `   ${compactNames(summary.already.map(i => (typeof i === "string" ? i : `${resolveName(i, "unknown")}${resolveVersion(i)}`)))}`
      : "   — None"
  );

  if (summary.failed.length) {
    lines.push("", `❌ 𝗙𝗮𝗶𝗹𝗲𝗱 (${summary.failed.length})`);
    for (const item of summary.failed) {
      lines.push(typeof item === "string" ? `   ➜ ${item}` : `   ➜ ${item.name}.js: ${item.error}`);
    }
  }
  return box(...lines);
}

async function listAuthorCommands(author, requestedPage) {
  const page = Math.max(1, requestedPage);
  const offset = (page - 1) * PAGE_SIZE;
  const apiPage = Math.floor(offset / API_LIMIT) + 1;

  const response = await requestJson(
    `/api/commands?author=${encodeURIComponent(author)}&page=${apiPage}&limit=${API_LIMIT}`
  );

  const items = Array.isArray(response.items) ? response.items : [];
  return {
    commands: items.slice(offset % API_LIMIT, (offset % API_LIMIT) + PAGE_SIZE),
    total: response.total,
    page,
    totalPages: Math.ceil(response.total / PAGE_SIZE)
  };
}

module.exports = {
  config: {
    name: "cmdstore",
    aliases: ["cs"],
    version: "2.0.0",
    author: "Inno Alt",
    countDown: 3,
    role: 2,
    shortDescription: { en: "Search, publish, update, and install commands" },
    longDescription: { en: "Manage commands from NX Command Store: search, author lists, uploads, updates, URL install, and live installation." },
    description: "Search, publish, update, and install commands from NX Command Store or direct URLs.",
    category: "owner",
    guide: {
      en:
        "   {pn} search <words> → search commands\n" +
        "   {pn} show <id> → get command raw link\n" +
        "   {pn} install <id|reply-number> → install from store\n" +
        "   {pn} install <url> [name.js] → install from raw URL\n" +
        "   {pn} upload <name> → publish/update one local command\n" +
        "   {pn} upload --all → publish/update all local commands\n" +
        "   {pn} -a <author> [page] → list an author's commands\n" +
        "   {pn} <number> (reply to results) → show a command\n\n" +
        "   💬 Store message e reply diye shudhu '2' ba 'install 2' likhleo kaj korbe."
    }
  },

  onChat: async function (context) {
    const { event, api, message, role } = context;
    try {
      if (!event?.messageReply || typeof event.body !== "string") return;
      if (role !== undefined && role < 2) return;

      const match = event.body.trim().match(/^(?:(install|show)\s+)?(\d{1,20})$/i);
      if (!match) return;

      const replied = event.messageReply;
      const botID = String(api.getCurrentUserID?.() || "");
      if (botID && String(replied.senderID) !== botID) return;
      if (typeof replied.body !== "string" || !replied.body.includes(STORE_TAG)) return;

      const action = (match[1] || "show").toLowerCase();
      return module.exports.onStart({ ...context, args: [action, match[2]] });
    } catch (error) {
      console.error("[cmdstore:onChat]", error);
      if (message) return message.reply(ui.fail(error.message));
    }
  },

  onStart: async function (context) {
    const { args, message, event } = context;

    if (!API_BASE_URL || !/^https?:\/\//i.test(API_BASE_URL)) {
      return message.reply(ui.fail("Store URL is not configured.", "💡 Set cmdStoreUrl in config."));
    }

    const rawAction = String(args[0] || "").trim();
    const action = rawAction.toLowerCase();
    const replyBody = event?.messageReply?.body;
    const rawPrefix = context.prefix || global.utils?.getPrefix?.(event?.threadID) || "";
    const cs = `${rawPrefix}cs`;
    const installContext = () => ({ ...context, configCommands: global.GoatBot.configCommands });

    try {
            if (action === "upload") {
        const target = String(args[1] || "").toLowerCase();
        const files = target === "--all"
          ? getLocalCommandFiles()
          : [findLocalCommandFile(args.slice(1).join(" "))].filter(Boolean);

        if (!files.length) {
          return message.reply(ui.warn(
            "Command khuje paoa jayni.", "",
            "📖 Usage:",
            `◈ ${cs} upload <name>`,
            `◈ ${cs} upload --all`
          ));
        }

        const summary = await uploadFiles(files);
        return message.reply(formatUploadSummary(summary, target === "--all" ? "all commands" : files[0]));
      }

            if (action === "install" || action.startsWith("install")) {
        const attachedId = action.startsWith("install") && action !== "install" ? rawAction.slice(7) : "";
        const firstParam = attachedId || String(args[1] || "").trim();

        if (!firstParam) {
          return message.reply(ui.warn(
            "Kon command install korbo?", "",
            `◈ ${cs} install <ID>`,
            `◈ ${cs} install <raw-url> [name.js]`,
            "◈ Search result e reply: install 1"
          ));
        }

        if (/^https?:\/\//i.test(firstParam)) {
          const fileName = args[2] ? String(args[2]).trim() : "";
          const installed = await installFromUrl({ url: firstParam, fileName, context: installContext() });

          return message.reply(ui.ok(
            installed.replaced ? "𝗨𝗽𝗱𝗮𝘁𝗲𝗱 𝗳𝗿𝗼𝗺 𝗨𝗥𝗟" : "𝗜𝗻𝘀𝘁𝗮𝗹𝗹𝗲𝗱 𝗳𝗿𝗼𝗺 𝗨𝗥𝗟",
            `📦 Name   : ${installed.name}`,
            `📄 File   : ${installed.fileName}`,
            "🟢 Status : 𝗔𝗖𝗧𝗜𝗩𝗘"
          ));
        }

        const installed = await installFromStore({ commandId: firstParam, replyBody, context: installContext() });

        return message.reply(ui.ok(
          installed.result.replaced ? "𝗨𝗽𝗱𝗮𝘁𝗲𝗱 𝗳𝗿𝗼𝗺 𝗦𝘁𝗼𝗿𝗲" : "𝗜𝗻𝘀𝘁𝗮𝗹𝗹𝗲𝗱 𝗳𝗿𝗼𝗺 𝗦𝘁𝗼𝗿𝗲",
          `📦 Name    : ${installed.command.name}`,
          `🏷️ Version : v${installed.command.version || "N/A"}`,
          `🆔 ID      : ${installed.command.id}`,
          "🟢 Status  : 𝗔𝗖𝗧𝗜𝗩𝗘"
        ));
      }

            if (["-a", "--author", "author"].includes(action)) {
        const authorArgs = args.slice(1).map(String);
        const hasPage = authorArgs.length > 1 && /^\d+$/.test(authorArgs[authorArgs.length - 1]);
        const pageArg = hasPage ? authorArgs.pop() : "1";
        const author = authorArgs.join(" ").trim();

        if (!author) {
          return message.reply(ui.warn("Author er naam dao.", "", `💡 Example: ${cs} -a xalman`));
        }
        if (!/^\d+$/.test(pageArg) || Number(pageArg) < 1) {
          return message.reply(ui.warn("Page number 1 ba tar beshi hote hobe."));
        }

        const result = await listAuthorCommands(author, Number(pageArg));

        if (!result.total) return message.reply(ui.info(`🔍 "${author}" er kono command nai.`));
        if (result.page > result.totalPages) {
          return message.reply(ui.warn(`Total ${result.total} ta command.`, `📄 Last page: ${result.totalPages}`));
        }

        const start = (result.page - 1) * PAGE_SIZE;
        const authorArg = /\s/.test(author) ? `"${author}"` : author;
        const nav = [];
        if (result.page > 1) nav.push(`◀️ Prev : ${cs} -a ${authorArg} ${result.page - 1}`);
        if (result.page < result.totalPages) nav.push(`▶️ Next : ${cs} -a ${authorArg} ${result.page + 1}`);

        return message.reply(box(
          `👤 𝗔𝘂𝘁𝗵𝗼𝗿 : ${author}`,
          `📦 𝗧𝗼𝘁𝗮𝗹  : ${result.total} commands`,
          `📄 𝗣𝗮𝗴𝗲   : ${result.page}/${result.totalPages}`,
          "---",
          "",
          result.commands.map((c, i) => formatItem(c, start + i + 1)).join("\n\n"),
          "",
          ...(nav.length ? ["---", ...nav, ""] : []),
          "---",
          `💡 Install: ${cs} install <ID>`
        ));
      }

            if (action === "search") {
        const query = args.slice(1).join(" ").trim();
        if (!query) return message.reply(ui.warn(`Usage: ${cs} search <command name>`));

        const result = await requestJson(`/api/search?q=${encodeURIComponent(query)}`);
        const items = Array.isArray(result.items) ? result.items.slice(0, 10) : [];

        if (!items.length) return message.reply(ui.info(`🔍 "${query}" er kono result nai.`));

        return message.reply(box(
          `🔍 𝗤𝘂𝗲𝗿𝘆   : ${query}`,
          `📦 𝗙𝗼𝘂𝗻𝗱   : ${result.total} results`,
          `📄 𝗦𝗵𝗼𝘄𝗶𝗻𝗴 : ${items.length}`,
          "---",
          "",
          items.map((c, i) => formatItem(c, i + 1)).join("\n\n"),
          "",
          "---",
          `💬 Reply "1-${items.length}" → details`,
          "💬 Reply \"install 1\" → install",
          `💡 Or: ${cs} install <ID>`
        ));
      }

            let id = "";
      if (action === "show" || action === "raw") {
        id = String(args[1] || "");
        if (/^\d+$/.test(id)) {
          const ordinal = Number(id);
          const repliedIds = getCommandIdsFromReply(replyBody);
          if (Number.isSafeInteger(ordinal) && ordinal >= 1 && ordinal <= repliedIds.length) {
            id = repliedIds[ordinal - 1];
          }
        }
      } else if (/^\d{1,20}$/.test(action)) {
        const ordinal = Number(action);
        const repliedIds = getCommandIdsFromReply(replyBody);
        id = Number.isSafeInteger(ordinal) && ordinal >= 1 && ordinal <= repliedIds.length
          ? repliedIds[ordinal - 1]
          : action;
      } else {
        return message.reply(box(
          "📖 𝗛𝗼𝘄 𝘁𝗼 𝘂𝘀𝗲",
          "---",
          "",
          `🔍 ${cs} search <words>`,
          `👁️ ${cs} show <id>`,
          `📥 ${cs} install <id>`,
          `🔗 ${cs} install <raw-url> [name.js]`,
          `📤 ${cs} upload <name | --all>`,
          `👤 ${cs} -a <author> [page]`,
          "",
          "---",
          "💬 Result e reply diye 2 / install 2 likhte paro"
        ));
      }

      if (!/^\d{1,20}$/.test(id)) {
        return message.reply(ui.warn("Ekta valid ID dao.", "", `💡 Example: ${cs} show 27627`));
      }

      const command = await requestJson(`/api/commands/id/${encodeURIComponent(id)}`);
      const rawUrl = `${API_BASE_URL}${getRawPath(command)}`;

      return message.reply(box(
        `📦 𝗡𝗮𝗺𝗲    : ${command.name}`,
        `👤 𝗔𝘂𝘁𝗵𝗼𝗿  : ${command.author || command.authorSlug}`,
        `🏷️ 𝗩𝗲𝗿𝘀𝗶𝗼𝗻 : ${command.version ? `v${command.version}` : "N/A"}`,
        `🆔 ID: ${command.id}`,
        "---",
        "🔗 𝗥𝗮𝘄 𝗟𝗶𝗻𝗸:",
        rawUrl,
        "---",
        "💬 Reply \"install 1\" → install",
        `💡 ${cs} install ${command.id}`,
        `💡 ${cs} install ${rawUrl} ${command.name}.js`
      ));

    } catch (error) {
      if (error.status === 404) return message.reply(ui.fail("Ei ID te kono command nai."));
      if (error.name === "TimeoutError") return message.reply(ui.fail("⏱️ Request timeout hoyeche.", "Pore abar try koro."));
      console.error("[cmdstore]", error);
      return message.reply(ui.fail(error.message));
    }
  }
};
