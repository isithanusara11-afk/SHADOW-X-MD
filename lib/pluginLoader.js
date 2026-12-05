const fs = require("fs");
const path = require("path");

const plugins = new Map();

function loadPlugins() {
    const pluginDir = path.join(__dirname, "../plugins");

    if (!fs.existsSync(pluginDir)) {
        fs.mkdirSync(pluginDir, { recursive: true });
    }

    plugins.clear();

    const files = fs.readdirSync(pluginDir)
        .filter(file => file.endsWith(".js"));

    for (const file of files) {
        try {
            const plugin = require(path.join(pluginDir, file));

            if (plugin.command && typeof plugin.execute === "function") {
                plugins.set(plugin.command, plugin);
                console.log(`Loaded plugin: ${plugin.command}`);
            }
        } catch (error) {
            console.error(`Plugin error (${file}):`, error);
        }
    }

    return plugins;
}

async function executePlugin(command, sock, msg, args) {
    const plugin = plugins.get(command);

    if (!plugin) return false;

    await plugin.execute(sock, msg, args);
    return true;
}

function getPlugins() {
    return [...plugins.values()];
}

module.exports = {
    loadPlugins,
    executePlugin,
    getPlugins
};
