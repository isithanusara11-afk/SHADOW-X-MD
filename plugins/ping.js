module.exports = {
    name: "ping",
    description: "Check bot response",
    command: "ping",

    async execute(sock, msg) {
        const jid = msg.key.remoteJid;

        await sock.sendMessage(jid, {
            text: "🏓 PONG!\n🔥 SHADOW X MD is Online!"
        }, { quoted: msg });
    }
};
