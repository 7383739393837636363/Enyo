module.exports = {
	config: {
		name: "offbot",
		version: "2.0",
		author: "Inno Alt",
		countDown: 45,
		role: 2,
		shortDescription: "Turn off bot",
		longDescription: "Turn off bot",
		category: "owner",
		guide: "{p}{n}"
	},
	onStart: async function ({event, api}) {
		api.sendMessage("📴Successfully Archives✅",event.threadID, () =>process.exit(0))}
};
