const { colors } = require('../func/colors.js');
const moment = require("moment-timezone");
const characters = '';
const getCurrentTime = () => colors.gray(moment().tz("Asia/Ho_Chi_Minh").format("HH:mm:ss DD/MM/YYYY"));

const MAX_LOG_CHARS = 400;

function compact(value) {
	if (value === undefined || value === null) return String(value);
	if (value instanceof Error || (typeof value === "object" && typeof value.stack === "string")) {
		const head = String(value.message || value.name || "Error");
		const frames = String(value.stack).split("\n").slice(1, 4).map(l => l.trim()).join(" | ");
		return frames ? `${head} (${frames})` : head;
	}
	if (typeof value !== "object") return String(value);
	const SUMMARY_KEYS = ["name", "message", "code", "status", "statusText", "errno", "syscall", "error"];
	const picked = {};
	for (const key of SUMMARY_KEYS) {
		if (value[key] !== undefined && (typeof value[key] !== "object" || value[key] === null)) picked[key] = value[key];
	}
	if (Object.keys(picked).length) {
		const summary = JSON.stringify(picked);
		return summary.length > MAX_LOG_CHARS ? summary.slice(0, MAX_LOG_CHARS) + "... [truncated]" : summary;
	}
	const seen = new WeakSet();
	let text;
	try {
		text = JSON.stringify(value, (key, val) => {
			if (val && typeof val === "object") {
				if (seen.has(val)) return "[circular]";
				seen.add(val);
			}
			return val;
		});
	} catch (e) {
		text = "[unserializable object]";
	}
	if (typeof text !== "string") text = String(text);
	return text.length > MAX_LOG_CHARS ? text.slice(0, MAX_LOG_CHARS) + "... [truncated]" : text;
}

function logError(prefix, message) {
	if (message === undefined) {
		message = prefix;
		prefix = "ERROR";
	}
	console.log(`${getCurrentTime()} ${colors.redBright(`${characters} ${prefix}:`)}`, message);
	const error = Object.values(arguments).slice(2);
	for (const err of error) {
		console.log(`${getCurrentTime()} ${colors.redBright(`${characters} ${prefix}:`)}`, compact(err));
	}
}

module.exports = {
	compact,
	err: logError,
	error: logError,
	warn: function (prefix, message) {
		if (message === undefined) {
			message = prefix;
			prefix = "WARN";
		}
		console.log(`${getCurrentTime()} ${colors.yellowBright(`${characters} ${prefix}:`)}`, message);
	},
	info: function (prefix, message) {
		if (message === undefined) {
			message = prefix;
			prefix = "INFO";
		}
		console.log(`${getCurrentTime()} ${colors.greenBright(`${characters} ${prefix}:`)}`, message);
	},
	success: function (prefix, message) {
		if (message === undefined) {
			message = prefix;
			prefix = "SUCCES";
		}
		console.log(`${getCurrentTime()} ${colors.cyanBright(`${characters} ${prefix}:`)}`, message);
	},
	master: function (prefix, message) {
		if (message === undefined) {
			message = prefix;
			prefix = "MASTER";
		}
		console.log(`${getCurrentTime()} ${colors.hex("#eb6734", `${characters} ${prefix}:`)}`, message);
	},
	dev: (...args) => {
		if (["development", "production"].includes(process.env.NODE_ENV) == false)
			return;
		try {
			throw new Error();
		}
		catch (err) {
			const at = err.stack.split('\n')[2];
			let position = at.slice(at.indexOf(process.cwd()) + process.cwd().length + 1);
			position.endsWith(')') ? position = position.slice(0, -1) : null;
			console.log(`\x1b[36m${position} =>\x1b[0m`, ...args);
		}
	}
};
