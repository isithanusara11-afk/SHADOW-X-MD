const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason
} = require("@whiskeysockets/baileys");

const pino = require("pino");
const config = require("./config");
const path = require("path");
const pluginLoader = require("./lib/pluginLoader");

let sock = null;
let qrCode = null;
let botStatus = "offline";
let authState = null;

let reconnectTimer = null;
let startPromise = null;
let isStopping = false;
let reconnectAttempts = 0;

const SESSION_PATH = path.join(__dirname, "sessions");


// LOAD PLUGINS
function loadBotPlugins() {
    try {
        pluginLoader.loadPlugins();
        console.log("SHADOW X MD: Plugins Loaded");
    } catch (error) {
        console.error("Plugin loading error:", error);
    }
}


// START BOT
async function startBot() {

    if (sock) {
        return {
            success: false,
            message: "Bot already started"
        };
    }

    if (startPromise) {
        return startPromise;
    }

    isStopping = false;

    startPromise = (async () => {

        try {

            botStatus = "connecting";

            loadBotPlugins();

            const {
                state,
                saveCreds
            } = await useMultiFileAuthState(SESSION_PATH);

            authState = state;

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
                ],

                markOnlineOnConnect: false

            });

            const currentSocket = sock;

            currentSocket.ev.on(
                "creds.update",
                saveCreds
            );


            // CONNECTION UPDATE
            currentSocket.ev.on(
                "connection.update",
                async (update) => {

                    const {
                        connection,
                        lastDisconnect,
                        qr
                    } = update;

                    if (currentSocket !== sock) return;

                    if (qr) {

                        qrCode = qr;

                        console.log("QR Code Ready");

                    }


                    if (connection === "connecting") {

                        botStatus = "connecting";

                    }


                    if (connection === "open") {

                        botStatus = "online";

                        qrCode = null;

                        reconnectAttempts = 0;

                        console.log(
                            "SHADOW X MD CONNECTED"
                        );

                    }


                    if (connection === "close") {

                        botStatus = "offline";

                        qrCode = null;

                        sock = null;

                        const statusCode =
                            lastDisconnect?.error?.output?.statusCode;

                        console.log(
                            "Connection Closed:",
                            statusCode
                        );

                        // LOGGED OUT
                        if (
                            statusCode === DisconnectReason.loggedOut
                        ) {

                            console.log(
                                "WhatsApp logged out. Login required."
                            );

                            return;

                        }

                        // AUTO RECONNECT
                        if (!isStopping) {

                            reconnectAttempts++;

                            const delay = Math.min(
                                5000 * reconnectAttempts,
                                30000
                            );

                            console.log(
                                `Reconnecting in ${delay / 1000} seconds...`
                            );

                            clearTimeout(reconnectTimer);

                            reconnectTimer = setTimeout(() => {

                                if (!isStopping && !sock) {
                                    startBot();
                                }

                            }, delay);

                        }

                    }

                }
            );


            // MESSAGE HANDLER
            currentSocket.ev.on(
                "messages.upsert",
                async ({ messages, type }) => {

                    if (type !== "notify") return;

                    for (const msg of messages) {

                        try {

                            if (!msg.message) continue;

                            if (msg.key.fromMe) continue;

                            const jid = msg.key.remoteJid;

                            if (!jid) continue;

                            if (jid === "status@broadcast") continue;

                            // GET MESSAGE TEXT
                            const message = msg.message;

                            const text =
                                message.conversation ||
                                message.extendedTextMessage?.text ||
                                message.imageMessage?.caption ||
                                message.videoMessage?.caption ||
                                "";

                            if (!text) continue;

                            const prefix = config.PREFIX;

                            if (!text.startsWith(prefix)) continue;

                            // COMMAND
                            const args = text
                                .slice(prefix.length)
                                .trim()
                                .split(/\s+/);

                            const command = args
                                .shift()
                                .toLowerCase();

                            if (!command) continue;

                            console.log(
                                `Command: ${command}`
                            );

                            // EXECUTE PLUGIN
                            await pluginLoader.executePlugin(
                                command,
                                currentSocket,
                                msg,
                                args
                            );

                        } catch (error) {

                            console.error(
                                "Message Error:",
                                error
                            );

                        }

                    }

                }
            );


            return {
                success: true,
                message: "Bot initialization started"
            };

        } catch (error) {

            console.error(
                "Bot Start Error:",
                error
            );

            sock = null;

            authState = null;

            botStatus = "offline";

            return {
                success: false,
                message: "Bot initialization failed"
            };

        }

    })();

    try {
        return await startPromise;
    } finally {
        startPromise = null;
    }

}


// PAIRING CODE
async function requestPairingCode(number) {

    if (!sock) {

        await startBot();

    }

    if (!sock) {

        throw new Error(
            "Bot is not initialized"
        );

    }

    if (authState?.creds?.registered) {

        throw new Error(
            "WhatsApp is already registered"
        );

    }

    const phone = String(number).replace(/\D/g, "");

    if (!/^[0-9]{10,15}$/.test(phone)) {

        throw new Error(
            "Invalid phone number. Use international format."
        );

    }

    try {

        const code = await sock.requestPairingCode(phone);

        console.log("Pairing code generated");

        return code;

    } catch (error) {

        console.error(
            "Pairing Error:",
            error
        );

        throw new Error(
            "Unable to generate pairing code"
        );

    }

}


// BOT STATUS
function getBotStatus() {

    return {

        status: botStatus,

        qr: qrCode

    };

}


// STOP BOT
async function stopBot() {

    isStopping = true;

    clearTimeout(reconnectTimer);

    reconnectTimer = null;

    const currentSocket = sock;

    sock = null;

    botStatus = "offline";

    qrCode = null;

    if (currentSocket) {

        try {

            currentSocket.end(undefined);

        } catch (error) {

            console.error(
                "Stop Error:",
                error
            );

        }

    }

    return {

        success: true,

        message: "Bot stopped"

    };

}


// EXPORT
module.exports = {

    startBot,

    stopBot,

    requestPairingCode,

    getBotStatus

};
