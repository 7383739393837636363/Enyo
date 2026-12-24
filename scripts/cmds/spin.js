module.exports = {
  config: {
    name: "spin",
    version: "3.1",
    author: "Inno Alt",
    role: 0,
    countDown: 9,
    category: "GAMES",
    guide: {
      en: "{pn} <amount>"
    }
  },

  onStart: async ({ message, event, args, usersData, api }) => {
    const { senderID, threadID } = event;
    

    const formatMoney = (num) => {
      const n = Number(num);
      if (n === Infinity || isNaN(n)) return "∞";
      if (n < 1000) return n.toFixed(0);
      const units = [
        { v: 1e12, s: "T" },
        { v: 1e9, s: "B" },
        { v: 1e6, s: "M" },
        { v: 1e3, s: "K" }
      ];
      for (let u of units) {
        if (n >= u.v)
          return (n / u.v).toFixed(2).replace(/\.00$/, "") + u.s;
      }
      return n.toLocaleString();
    };

    function parseAmount(input) {
      if (!input) return NaN;
      let a = input.toLowerCase();
      if (a.endsWith("k")) return parseFloat(a) * 1e3;
      if (a.endsWith("m")) return parseFloat(a) * 1e6;
      if (a.endsWith("b")) return parseFloat(a) * 1e9;
      if (a.endsWith("t")) return parseFloat(a) * 1e12;
      return parseInt(a);
    }

    const betAmount = parseAmount(args[0]);
    const minBet = 100;
    const maxBet = 600000000000;

    if (isNaN(betAmount) || betAmount < minBet) {
      return message.reply(`🎰 Minimum bet is 100$\nExample: /spin 1k`);
    }

    if (betAmount > maxBet) {
      return message.reply(`🚫 Max bet: ${formatMoney(maxBet)}$`);
    }

    let userData = await usersData.get(senderID);
    if (!userData) {
      userData = { money: 0 };
    }
    const currentMoney = Number(userData.money || 0);

    if (betAmount > currentMoney) {
      return message.reply(`💸 Not enough balance!\nBalance: ${formatMoney(currentMoney)}$`);
    }

    if (!global.spinLimit) global.spinLimit = {};
    const now = Date.now();
    if (!global.spinLimit[senderID] || (now - global.spinLimit[senderID].lastReset > 12 * 60 * 60 * 1000)) {
      global.spinLimit[senderID] = { count: 0, lastReset: now };
    }

    const maxSpins = 15;
    if (global.spinLimit[senderID].count >= maxSpins) {
      return message.reply(`🚫 Daily limit reached (${maxSpins} spins)`);
    }

    const spinChance = Math.floor(Math.random() * 100);
    let winType = "loss";
    let multiplier = 0;

    if (spinChance < 60) {
      const winTypeRoll = Math.floor(Math.random() * 100);
      if (winTypeRoll < 40) { winType = "1x"; multiplier = 1; }
      else if (winTypeRoll < 70) { winType = "2x"; multiplier = 2; }
      else if (winTypeRoll < 90) { winType = "3x"; multiplier = 3; }
      else { winType = "4x"; multiplier = 4; }
    }

    const win = winType !== "loss";

    if (!global.gameStats) global.gameStats = {};
    if (!global.gameStats.spin) global.gameStats.spin = {};
    if (!global.gameStats.spin[senderID]) global.gameStats.spin[senderID] = { wins: 0, losses: 0 };
    global.gameStats.spin[senderID][win ? "wins" : "losses"]++;
    const gameStat = global.gameStats.spin[senderID];
    const totalGames = gameStat.wins + gameStat.losses;
    const actualRate = totalGames ? (gameStat.wins / totalGames * 100).toFixed(1) : "0.0";

    const bonus = win ? betAmount * multiplier : 0;
    const finalMoney = win ? currentMoney + bonus : currentMoney - betAmount;

    userData.money = finalMoney;
    await usersData.set(senderID, userData);
    global.spinLimit[senderID].count++;

    const statusText = win ? `JACKPOT MATCH (${multiplier}X) ✨` : "NO MATCH FOUND 💔";
    const payoutText = win ? "Payout: +" + formatMoney(bonus) + "$" : "Loss: -" + formatMoney(betAmount) + "$";
    const outcomeEmoji = win ? "🎉" : "💀";

    const msgBody = `🎡 𝗦𝗣𝗜𝗡 𝗪𝗛𝗘𝗘𝗟

${outcomeEmoji} Result: ${statusText}
💰 ${payoutText}
💳 Balance: ${formatMoney(finalMoney)}$
📊 Spun Today: ${global.spinLimit[senderID].count}/15
📈 Win Rate: ${actualRate}% (${gameStat.wins}W/${gameStat.losses}L)`;

    return message.reply(msgBody);
  }
};


