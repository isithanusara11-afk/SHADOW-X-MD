module.exports = {
    name: "menu",
    description: "Show bot menu",
    command: "menu",

    async execute(sock, msg) {
        const jid = msg.key.remoteJid;

        const menu = `
╭━━━〔 SHADOW X MD 〕━━━╮
┃
┃ 👑 BOT MENU
┃
┃ ⚡ .ping
┃ ⚡ .menu
┃
┃ 🤖 Status: Online
┃ 🔰 Version: 1.0.0
┃ 👨‍💻 Developer: ISITH ANUSARA
┃
╰━━━━━━━━━━━━━━━━━━╯
        `;

        await sock.sendMessage(jid, {
            text: menu
        }, { quoted: msg });
    }
};
