const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason
} = require("@whiskeysockets/baileys");

const pino = require("pino");
const config = require("./config");
const path = require("path");

let sock = null;
let qrCode = null;
let pairingCode = null;
let botStatus = "offline";

async function startBot() {

    if (sock) {
        return {
            success: false,
            message: "Bot already started"
        };
    }

    try {

        const { state, saveCreds } =
            await useMultiFileAuthState(
                path.join(__dirname, "sessions")
            );

        sock = makeWASocket({

            auth: state,

            logger: pino({
                level: "silent"
            }),

            printQRInTerminal: false,

            browser: [
                "SHADOW X MD",
                "Chrome",
                "1.0.0"
            ]

        });

        sock.ev.on("creds.update", saveCreds);

        sock.ev.on(
            "connection.update",
            (update) => {

                const {
                    connection,
                    lastDisconnect,
                    qr
                } = update;

                if (qr) {
                    qrCode = qr;
                    pairingCode = null;
                    console.log("QR Code Ready");
                }

                if (connection === "open") {

                    botStatus = "online";
                    qrCode = null;
                    pairingCode = null;

                    console.log(
                        "SHADOW X MD CONNECTED"
                    );
                }

                if (connection === "close") {

                    botStatus = "offline";
                    sock = null;

                    const code =
                        lastDisconnect?.error?.output?.statusCode;

                    console.log(
                        "Connection closed:",
                        code
                    );

                }

            }
        );

        sock.ev.on(
            "messages.upsert",
            async ({ messages, type }) => {

                if (type !== "notify") return;

                for (const msg of messages) {

                    if (!msg.message) continue;
                    if (msg.key.fromMe) continue;

                    const jid = msg.key.remoteJid;

                    const text =
                        msg.message.conversation ||
                        msg.message.extendedTextMessage?.text ||
                        "";

                    const command =
                        text.trim().toLowerCase();

                    if (command === config.PREFIX + "ping") {

                        await sock.sendMessage(jid, {
                            text: "🏓 PONG!\n⚡ SHADOW X MD IS ACTIVE"
                        }, {
                            quoted: msg
                        });

                    }

                    if (command === config.PREFIX + "menu") {

                        await sock.sendMessage(jid, {
                            text:
`🥷 SHADOW X MD

⚡ VERSION: ${config.VERSION}

COMMANDS:

.ping
.menu

👑 DEVELOPER:
${config.DEVELOPER}`
                        }, {
                            quoted: msg
                        });

                    }

                }

            }
        );

        return {
            success: true,
            message: "Bot initialization started"
        };

    } catch (error) {

        console.error(error);

        sock = null;
        botStatus = "offline";

        return {
            success: false,
            message: "Bot initialization failed"
        };

    }

}

async function requestPairingCode(number) {

    if (!sock) {
        await startBot();
    }

    if (!sock) {
        throw new Error("Bot is not initialized");
    }

    if (sock.authState?.creds?.registered) {
        throw new Error("WhatsApp is already registered");
    }

    const phone = String(number).replace(/\D/g, "");

    if (!/^[0-9]{10,15}$/.test(phone)) {
        throw new Error("Invalid phone number");
    }

    pairingCode = await sock.requestPairingCode(phone);

    return pairingCode;

}

function getBotStatus() {

    return {
        status: botStatus,
        qr: qrCode,
        pairingCode: pairingCode
    };

}

async function stopBot() {

    if (sock) {
        sock.end(undefined);
        sock = null;
    }

    botStatus = "offline";
    qrCode = null;
    pairingCode = null;

    return {
        success: true,
        message: "Bot stopped"
    };

}

module.exports = {
    startBot,
    stopBot,
    requestPairingCode,
    getBotStatus
};