<div align="center"><img src="https://capsule-render.vercel.app/api?type=waving&color=0:050505,50:191919,100:7000FF&height=280&section=header&text=SAAN%20EXHAUSTED&fontSize=66&fontColor=FFFFFF&animation=fadeIn&fontAlignY=38&desc=⚡%20Rebuilt.%20Refined.%20Reloaded.%20⚡&descSize=19&descAlignY=62&descColor=00D9FF" width="100%" alt="SAAN EXHAUSTED"/><br/><img src="https://files.catbox.moe/h3e95f.jpg" width="220" alt="Siam Ahmed Saan"/><br/><br/>

<img src="https://readme-typing-svg.demolab.com?font=Orbitron&weight=800&size=28&duration=2800&pause=600&color=9D4EDD&center=true&vCenter=true&width=850&lines=🔥+SAAN+EXHAUSTED;⚡+Next-Generation+Messenger+Bot;💎+Premium+Automation+System;🚀+Fast+%7C+Stable+%7C+Powerful;🛡️+Built+For+Performance" alt="Typing Animation"/><br/><br/>

<a href="https://github.com/7383739393837636363/Enyo"><img src="https://img.shields.io/badge/REPOSITORY-ENYO-7000FF?style=for-the-badge&logo=github&logoColor=white" alt="Repository"/></a>
<img src="https://img.shields.io/badge/DEVELOPER-SIAM%20AHMED%20SAAN-00D9FF?style=for-the-badge" alt="Developer"/>
<img src="https://img.shields.io/badge/NODE.JS-22.x-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js"/>
<img src="https://img.shields.io/badge/ENGINE-fca--nx-7000FF?style=for-the-badge&logo=npm&logoColor=white" alt="Engine"/>

<br/><br/>

<a href="https://github.com/7383739393837636363/Enyo"><img src="https://img.shields.io/github/stars/7383739393837636363/Enyo?style=for-the-badge&logo=github&label=STARS&color=7000FF" alt="Stars"/></a>
<a href="https://github.com/7383739393837636363/Enyo/network/members"><img src="https://img.shields.io/github/forks/7383739393837636363/Enyo?style=for-the-badge&logo=github&label=FORKS&color=00D9FF" alt="Forks"/></a>
<a href="https://github.com/7383739393837636363/Enyo"><img src="https://img.shields.io/github/last-commit/7383739393837636363/Enyo?style=for-the-badge&logo=github&label=LAST%20UPDATE&color=FFD700" alt="Last Commit"/></a>

<br/><br/>

<a href="#about">About</a> •
<a href="#features">Features</a> •
<a href="#roles">Roles</a> •
<a href="#structure">Structure</a> •
<a href="#install">Installation</a> •
<a href="#config">Configuration</a> •
<a href="#developer">Developer</a>

</div>---

<a id="about"></a>

<div align="center">🖤 ABOUT THE PROJECT

SAAN EXHAUSTED

Next-Generation Facebook Messenger Automation

Powerful • Modular • Fast • Customizable

</div>SAAN EXHAUSTED is a customized Facebook Messenger automation project built around a modular command system. It brings together automation, AI integrations, media utilities, user management, group management and customizable bot features.

The project focuses on flexibility, performance and a clean command-based architecture.

<div align="center">⚡ Automation| 🧩 Modular| 💎 Premium| 🌐 Dashboard
Fast execution| Custom commands| Role management| Web interface

</div>---

<a id="features"></a>

🚀 FEATURES

<table>
<tr>
<td width="50%" valign="top">🤖 Automation

- Fast command execution
- Modular command system
- Event-based architecture
- Real-time Messenger events
- Command cooldowns
- Custom event handlers

</td>
<td width="50%" valign="top">👑 Premium System

- Premium membership
- VIP commands
- Role-based permissions
- Membership expiration
- User management
- Thread management

</td>
</tr>
<tr>
<td width="50%" valign="top">🧠 AI Integration

- AI-powered commands
- AI image generation integrations
- AI video generation integrations
- Image transformation
- Prompt processing
- External API integration

</td>
<td width="50%" valign="top">📦 Media Utilities

- Image processing
- Audio utilities
- Video utilities
- Media downloading
- File uploading
- URL processing

</td>
</tr>
<tr>
<td width="50%" valign="top">🛡️ Security

- Permission system
- Admin controls
- Spam protection
- Whitelist mode
- Error handling
- Configurable restrictions

</td>
<td width="50%" valign="top">⚡ Performance

- Lightweight architecture
- Optimized command loading
- Automatic recovery features
- Notification integrations
- Efficient data handling
- Extensible structure

</td>
</tr>
</table>---

<a id="roles"></a>

👑 SMART ROLE SYSTEM

The bot supports permission-based access control.

Role| Level| Description
👨‍💻 Developer| 4| Highest-level developer access
💎 Premium| 3| Premium command access
👑 Bot Admin| 2| Bot administration
🛡️ Group Admin| 1| Group-level administration
👤 Member| 0| Standard user access

---

🎨 PROJECT IDENTITY

<div align="center">Information| Details
🖤 Project Name| SAAN EXHAUSTED
⚙️ Repository| Enyo
👨‍💻 Developer| Siam Ahmed Saan
🏷️ Version| 2.0
🟢 Node.js| 22.x
📦 Engine| fca-nx
📜 License| MIT

</div>---

<a id="structure"></a>

📁 PROJECT STRUCTURE

Enyo/
├── index.js
├── Goat.js
├── config.json
├── configCommands.json
├── account.txt
│
├── bot/
│   ├── login/
│   └── handler/
│
├── scripts/
│   ├── cmds/
│   └── events/
│
├── database/
├── dashboard/
├── languages/
├── logger/
├── func/
│
├── updater.js
├── package.json
└── Dockerfile

The structure above is a general overview. Actual files may vary depending on the project version.

🧩 COMMAND STRUCTURE

Commands are organized inside "scripts/cmds/".

Example:

module.exports = {
  config: {
    name: "hello",
    aliases: ["hi"],
    version: "1.0.0",
    author: "Siam Ahmed Saan",
    countDown: 5,
    role: 0,
    description: "Say hello",
    category: "FUN & SOCIAL",
    guide: "{pn} <text>"
  },

  onStart: async function ({ message, args }) {
    return message.reply(
      `Hello ${args.join(" ") || "there"} 👋`
    );
  }
};

Commands may also support additional handlers such as "onReply", "onChat", "onReaction" and "onEvent", depending on the command implementation.

---

📋 REQUIREMENTS

Requirement| Version
Node.js| 22.x
npm| 7+
Git| Latest
Facebook account| Required

---

<a id="install"></a>

📥 INSTALLATION

1. Clone the repository

git clone https://github.com/7383739393837636363/Enyo.git

2. Enter the project directory

cd Enyo

3. Install dependencies

npm install

4. Configure your bot

Set up your required configuration files, including:

- "account.txt" — Facebook session, if required by the project.
- "config.json" — Main bot configuration.
- "configCommands.json" — Command-specific configuration.

5. Start the bot

node index.js

«[!WARNING]
Never upload Facebook session files, passwords, API keys, database credentials or other private information to a public GitHub repository. Keep sensitive files private.»

---

<a id="config"></a>

⚙️ CONFIGURATION

The available configuration options depend on the project version.

Setting| Description
"prefix"| Command prefix
"usePrefix"| Enable or disable prefix requirement
"language"| Bot language
"adminBot"| Bot administrator UIDs
"devUsers"| Developer UIDs
"premiumUsers"| Premium user UIDs
"database.type"| Database selection
"dashBoard"| Dashboard configuration
"serverUptime"| Uptime server configuration
"autoRestart"| Automatic restart settings
"whiteListMode"| Whitelist restrictions
"optionsFca"| FCA engine options

---

🔗 OFFICIAL LINKS

<div align="center"><a href="https://github.com/7383739393837636363/Enyo"><img src="https://img.shields.io/badge/GITHUB-REPOSITORY-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub"/></a>

<a href="https://github.com/7383739393837636363"><img src="https://img.shields.io/badge/GITHUB-DEVELOPER-7000FF?style=for-the-badge&logo=github&logoColor=white" alt="Developer GitHub"/></a>

<a href="https://facebook.com/siam.ahmed.491801"><img src="https://img.shields.io/badge/FACEBOOK-SIAM%20AHMED-1877F2?style=for-the-badge&logo=facebook&logoColor=white" alt="Facebook"/></a>

<a href="https://instagram.com/siam_exists"><img src="https://img.shields.io/badge/INSTAGRAM-SIAM_EXISTS-E4405F?style=for-the-badge&logo=instagram&logoColor=white" alt="Instagram"/></a>

<a href="https://t.me/saansupremacy"><img src="https://img.shields.io/badge/TELEGRAM-SAAN%20SUPREMACY-26A5E4?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram"/></a>

<a href="https://tiktok.com/@saan.16"><img src="https://img.shields.io/badge/TIKTOK-SAAN.16-000000?style=for-the-badge&logo=tiktok&logoColor=white" alt="TikTok"/></a>

<a href="https://youtube.com/@saan-exists"><img src="https://img.shields.io/badge/YOUTUBE-SAAN%20EXISTS-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="YouTube"/></a>

</div>---

🤝 CONTRIBUTING

Suggestions, improvements and contributions are welcome.

flowchart LR
    A[🍴 Fork] --> B[🌿 Create Branch]
    B --> C[✏️ Make Changes]
    C --> D[💾 Commit]
    D --> E[📤 Push]
    E --> F[🔀 Pull Request]

---

⭐ SUPPORT THE PROJECT

<div align="center">If you appreciate this project:

⭐ Star the repository

🍴 Fork the project

🐛 Report bugs

💡 Suggest new features

🤝 Contribute improvements

</div>---

📜 CREDITS & DISCLAIMER

This project is based on the Goat Bot ecosystem and its original open-source work by NTKhang.

Customized and maintained under the SAAN EXHAUSTED identity by Siam Ahmed Saan.

All original authors and contributors retain credit for their respective work.

«[!NOTE]
This project interacts with Facebook Messenger through a personal account. Automated activity may violate platform rules or result in account restrictions. Use responsibly and at your own risk.»

---

<a id="developer"></a>

<div align="center">🖤 DEVELOPER

<img src="https://files.catbox.moe/h3e95f.jpg" width="150" alt="Siam Ahmed Saan"/>SIAM AHMED SAAN

〲 SAAN EXHAUSTED 〲

Developer • Builder • Creator

Code | AI | Automation | Innovation

<br/><img src="https://readme-typing-svg.demolab.com?font=Orbitron&weight=700&size=22&duration=3000&pause=800&color=7000FF&center=true&vCenter=true&width=650&lines=BUILDING+THE+FUTURE;CODE+%7C+AI+%7C+AUTOMATION;SAAN+EXHAUSTED" alt="SAAN EXHAUSTED"/><br/><br/>

<a href="https://github.com/7383739393837636363/Enyo"><img src="https://img.shields.io/badge/SAAN%20EXHAUSTED-ENYO-7000FF?style=for-the-badge&logo=github&logoColor=white" alt="Enyo Repository"/></a>

<br/><br/>

〲 𝐒𝐀𝐀𝐍 𝐄𝐗𝐇𝐀𝐔𝐒𝐓𝐄𝐃 〲

<br/><img src="https://capsule-render.vercel.app/api?type=waving&color=0:7000FF,50:191919,100:050505&height=140&section=footer" width="100%" alt="Footer"/></div>