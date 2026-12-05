const express = require("express");
const cors = require("cors");
const QRCode = require("qrcode");

const bot = require("./bot");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

let startedAt = null;
let logs = [];

function addLog(message) {
    logs.unshift({
        message,
        time: new Date().toLocaleTimeString()
    });

    logs = logs.slice(0, 50);

    console.log(message);
}

// HOME
app.get("/", (req, res) => {
    res.sendFile(__dirname + "/index.html");
});

// STATUS
app.get("/api/status", (req, res) => {
    const status = bot.getBotStatus();

    res.json({
        name: "SHADOW X MD",
        version: "1.0.0",
        status: status.status,
        uptime: startedAt
            ? Math.floor((Date.now() - startedAt) / 1000)
            : 0
    });
});

// START BOT
app.post("/api/start", async (req, res) => {
    try {
        const result = await bot.startBot();

        if (result.success) {
            startedAt = Date.now();
            addLog("Bot initialization requested");
        }

        res.json(result);

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// QR CODE
app.get("/api/qr", async (req, res) => {
    try {
        const data = bot.getBotStatus();

        if (!data.qr) {
            return res.json({
                success: false,
                message: "QR not ready"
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
            message: error.message
        });
    }
});

// PAIRING CODE
app.post("/api/pair", async (req, res) => {
    try {
        const { number } = req.body;

        if (!number) {
            return res.status(400).json({
                success: false,
                message: "Phone number required"
            });
        }

        const code = await bot.requestPairingCode(number);

        addLog("Pairing code requested");

        res.json({
            success: true,
            code
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// STOP BOT
app.post("/api/stop", async (req, res) => {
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
            message: error.message
        });
    }
});

// LOGS
app.get("/api/logs", (req, res) => {
    res.json(logs);
});

// SERVER
app.listen(PORT, "0.0.0.0", () => {
    console.log("🥷 SHADOW X MD SERVER");
    console.log("Port: " + PORT);
});