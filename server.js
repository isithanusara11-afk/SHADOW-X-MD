const express = require("express");
const QRCode = require("qrcode");
const crypto = require("crypto");
const path = require("path");

const bot = require("./bot");

const app = express();
const PORT = process.env.SERVER_PORT || process.env.PORT || 3000;
app.disable("x-powered-by");

app.use(express.json({ limit: "10kb" }));
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/connect.html", (req, res) => {
    res.sendFile(path.join(__dirname, "connect.html"));
});

app.get("/control.html", (req, res) => {
    res.sendFile(path.join(__dirname, "control.html"));
});
let startedAt = null;
let logs = [];

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

// LOG SYSTEM
function addLog(message) {
    logs.unshift({
        message,
        time: new Date().toLocaleTimeString()
    });

    logs = logs.slice(0, 50);

    console.log(message);
}

// AUTHENTICATION
function authenticate(req, res, next) {

    if (!ADMIN_TOKEN) {
        return res.status(503).json({
            success: false,
            message: "ADMIN_TOKEN is not configured"
        });
    }

    const provided = req.get("x-admin-token") || "";

    const expectedBuffer = Buffer.from(ADMIN_TOKEN);
    const providedBuffer = Buffer.from(provided);

    if (
        expectedBuffer.length !== providedBuffer.length ||
        !crypto.timingSafeEqual(
            expectedBuffer,
            providedBuffer
        )
    ) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized"
        });
    }

    next();
}

// HOME
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// STATUS
app.get("/api/status", (req, res) => {

    const status = bot.getBotStatus();

    res.json({
        success: true,
        name: "SHADOW X MD",
        version: "1.0.0",
        status: status.status,
        uptime: startedAt && status.status === "online"
            ? Math.floor((Date.now() - startedAt) / 1000)
            : 0
    });

});

// START BOT
app.post("/api/start", authenticate, async (req, res) => {

    try {

        const result = await bot.startBot();

        if (result.success) {
            startedAt = Date.now();
            addLog("Bot start requested");
        }

        res.json(result);

    } catch (error) {

        addLog("Bot start failed");

        res.status(500).json({
            success: false,
            message: "Unable to start bot"
        });

    }

});

// QR CODE
app.get("/api/qr", authenticate, async (req, res) => {

    try {

        const data = bot.getBotStatus();

        if (!data.qr) {
            return res.status(404).json({
                success: false,
                message: "QR code is not ready"
            });
        }

        const image = await QRCode.toDataURL(data.qr);

        res.json({
            success: true,
            qr: image
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Unable to generate QR"
        });

    }

});

// PAIRING CODE
app.post("/api/pair", authenticate, async (req, res) => {

    try {

        const { number } = req.body || {};

        if (!number) {
            return res.status(400).json({
                success: false,
                message: "Phone number required"
            });
        }

        const code = await bot.requestPairingCode(number);

        addLog("Pairing code generated");

        res.json({
            success: true,
            code
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });

    }

});

// STOP BOT
app.post("/api/stop", authenticate, async (req, res) => {

    try {

        await bot.stopBot();

        startedAt = null;

        addLog("Bot stopped");

        res.json({
            success: true,
            message: "Bot stopped"
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Unable to stop bot"
        });

    }

});

// LOGS
app.get("/api/logs", authenticate, (req, res) => {
    res.json(logs);
});

// 404
app.use((req, res) => {

    res.status(404).json({
        success: false,
        message: "Route not found"
    });

});

// SERVER
app.listen(PORT, "0.0.0.0", () => {

    console.log("================================");
    console.log("🥷 SHADOW X MD SERVER");
    console.log("🚀 Port: " + PORT);
    console.log("================================");

});
