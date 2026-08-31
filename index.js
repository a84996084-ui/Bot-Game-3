const configFile = require("./config.json");

const token = process.env.DISCORD_TOKEN || configFile.token;
const owners = configFile.owners;
const prefix = configFile.prefix;
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField
} = require("discord.js");

const fs = require("fs");
const path = require("path");
const config = require("./config");
const { QuickDB } = require("quick.db");
const { GlobalFonts } = require("canvas-constructor/napi-rs");
const ms = require("ms");
const colors = require("colors");
const { createGameState } = require('./game-state');

// ===============================
// Fonts
// ===============================

const cairoFontPath = path.join(process.cwd(), "Al Qabas Bold.ttf");
const emojisFontPath = path.join(process.cwd(), "Emojis.ttf");

try {
  if (fs.existsSync(cairoFontPath)) {
    GlobalFonts.registerFromPath(cairoFontPath, "cairo");
  } else {
    console.log("⚠️ Al Qabas Bold.ttf not found".yellow);
  }

  if (fs.existsSync(emojisFontPath)) {
    GlobalFonts.registerFromPath(emojisFontPath, "Emojis");
  } else {
    console.log("⚠️ Emojis.ttf not found".yellow);
  }
} catch (error) {
  console.error("❌ Error loading fonts:", error);
}

// ===============================
// Database
// ===============================

const dbq = new QuickDB();

// ===============================
// Discord Client
// ===============================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  rest: {
    timeout: 30000,
    retries: 5,
    retryDelay: 5000
  },
  ws: {
    properties: {
      $browser: "Discord iOS"
    }
  }
});

// ===============================
// Game Data
// ===============================

const has_play = new Map();
let gameRunning = false;
let times = false;

// نظام حفظ البيانات المؤقتة عند قطع الاتصال
const saveGameData = () => {
  try {
    const gameData = {
      has_play: Array.from(has_play.entries()),
      gameRunning,
      times,
      timestamp: Date.now()
    };
    fs.writeFileSync('./temp_game_data.json', JSON.stringify(gameData, null, 2));
    console.log('💾 Game data saved successfully'.green);
  } catch (error) {
    console.error('❌ Error saving game data:', error);
  }
};

// نظام استعادة البيانات المؤقتة عند إعادة الاتصال
const loadGameData = () => {
  try {
    if (fs.existsSync('./temp_game_data.json')) {
      const gameData = JSON.parse(fs.readFileSync('./temp_game_data.json', 'utf8'));
      const dataAge = Date.now() - gameData.timestamp;
      
      // استعادة البيانات فقط إذا كانت أقل من 5 دقائق
      if (dataAge < 300000) {
        has_play.clear();
        gameData.has_play.forEach(([key, value]) => has_play.set(key, value));
        gameRunning = gameData.gameRunning;
        times = gameData.times;
        console.log('🔄 Game data restored successfully'.green);
      } else {
        console.log('⏰ Game data too old, starting fresh'.yellow);
      }
    }
  } catch (error) {
    console.error('❌ Error loading game data:', error);
  }
};

// ===============================
// Game Functions
// ===============================

function isGameRunning() {
  return gameState.isGameRunning();
}

function setGameRunning(state) {
  const result = gameState.setGameRunning(state);
  gameRunning = gameState.gameRunning;
  times = gameState.times;
  return result;
}

function timeout(msValue) {
  return new Promise((resolve) => setTimeout(resolve, msValue));
}

// ===============================
// Load Commands
// ===============================

const commandsPath = path.join(process.cwd(), "commands");

if (!fs.existsSync(commandsPath)) {
  console.error("❌ Commands folder not found:", commandsPath);
  process.exit(1);
}

const commandFiles = fs
  .readdirSync(commandsPath)
  .filter((file) => file.endsWith(".js"));

for (const file of commandFiles) {
  const command = require(`./commands/${file}`);
  if (command.execute) {
    command.execute(client, dbq, has_play, config, {
      isGameRunning,
      setGameRunning,
      times,
      setTimes: (value) => times = value,
      owners,
      prefix,
      timeout,
      EmbedBuilder,
      ActionRowBuilder,
      ButtonBuilder,
      ButtonStyle,
      PermissionsBitField,
      ms,
      fs,
      path
    });
  }
}

// ===============================
// Ready
// ===============================

client.once("ready", () => {
  try {
    const botId = client.user.id;

    config.botId =
      `https://discord.com/oauth2/authorize?client_id=${botId}&permissions=8&scope=bot`;

    console.log(`Client Ready Bot On ${client.user.tag}`.red);

    console.log(
      `https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot`
        .bgGreen
    );
  } catch (error) {
    console.error("❌ Ready event error:", error);
  }
});

// ===============================
// Resume
// ===============================

client.on("resume", () => {
  console.log(
    "🔄 Bot reconnected successfully after avatar change".yellow
  );

  loadGameData();
});

// ===============================
// Activity
// ===============================

client.once("ready", async () => {
  try {
    let activity = await dbq.get(`activity_${client.user.id}`);

    if (!activity) {
      activity = {
        name: "Winter",
        type: 1,
        url: "https://www.twitch.tv/#$"
      };
    }

    client.user.setActivity(activity);

    console.log(
      "Discord.gg/Winter\n\nDeveloped By UJ0Z | Laith | Winter Team".green
    );
  } catch (error) {
    console.log(
      "Error In The Activity:",
      error.message
    );
  }

  // تحديث Activity كل 5 دقائق
  setInterval(async () => {
    try {
      if (
        !client.isReady() ||
        !client.user ||
        client.ws.status !== 0
      ) {
        return;
      }

      let activity = await dbq.get(`activity_${client.user.id}`);

      const existActivity =
        client.user.presence.activities[0];

      if (!activity) {
        activity = {
          name: "Winter",
          type: 1,
          url: "https://www.twitch.tv/#$"
        };
      }

      if (
        existActivity &&
        existActivity.name === activity.name &&
        existActivity.type === activity.type
      ) {
        return;
      }

      client.user.setActivity(activity);
    } catch (error) {
      console.log(
        "❌ خطأ في تحديث الـ Activity:",
        error.message
      );
    }
  }, 300000);
});

// ===============================
// Mention Reply
// ===============================

client.on("messageCreate", async (message) => {
  try {
    if (message.author.bot) return;

    if (
      message.content === `<@${client.user.id}>`
    ) {
      await message.reply({
        content: `**Hello My prefix is ${prefix}**`
      });
    }
  } catch (error) {
    console.error("❌ Message event error:", error);
  }
});

// ===============================
// Disconnect / Reconnect
// ===============================

client.on("shardDisconnect", () => {
  console.log(
    "⚠️ Bot disconnected, attempting to reconnect...".yellow
  );

  saveGameData();
});

client.on("shardReconnecting", () => {
  console.log(
    "🔄 Bot is reconnecting...".yellow
  );
});

// ===============================
// Discord Errors
// ===============================

client.on("error", (error) => {
  console.error(
    "❌ Discord client error:",
    error
  );
});

client.on("warn", (info) => {
  console.warn(
    "⚠️ Discord warning:",
    info
  );
});

// ===============================
// Guild Create
// ===============================

client.on("guildCreate", async (guild) => {
  try {
    const owner = await guild.fetchOwner();

    const privetch = client.channels.cache.get(
      "1205043952017870858"
    );

    const addembed = new EmbedBuilder()
      .setTitle("Joined new guild 🛒")
      .setDescription(
        `**Guild name:** ${guild.name} \n **Members:** ${guild.memberCount} \n **Guild ID:** ${guild.id} \n **Owner:** <@${owner.user.id}>`
      )
      .setThumbnail(
        guild.iconURL()
      );

    if (privetch) {
      await privetch.send({
        embeds: [addembed]
      });
    }
  } catch (error) {
    console.error(
      "An error occurred while sending the join message:",
      error
    );
  }
});

// ===============================
// Guild Delete
// ===============================

client.on("guildDelete", async (guild) => {
  try {
    const privetch = client.channels.cache.get(
      "1207604124032569426"
    );

    let owner = null;

    try {
      owner = await guild.fetchOwner();
    } catch (error) {
      owner = null;
    }

    const removeembed = new EmbedBuilder()
      .setTitle("Left a guild 🛒")
      .setDescription(
        `**Guild name:** ${guild.name} \n **Members:** ${guild.memberCount} \n **Guild ID:** ${guild.id} \n **Owner:** ${
          owner ? `<@${owner.user.id}>` : "Unknown"
        }`
      )
      .setThumbnail(
        guild.iconURL()
      );

    if (privetch) {
      await privetch.send({
        embeds: [removeembed]
      });
    }
  } catch (error) {
    console.error(
      "An error occurred while sending the leave message:",
      error
    );
  }
});

// ===============================
// Process Errors
// ===============================

process.on("uncaughtException", (error) => {
  console.error(
    "❌ Uncaught Exception:",
    error
  );
});

process.on(
  "unhandledRejection",
  (reason, promise) => {
    console.error(
      "❌ Unhandled Rejection at:",
      promise,
      "reason:",
      reason
    );
  }
);

process.on(
  "rejectionHandled",
  (promise) => {
    console.log(
      "✅ Rejection handled:",
      promise
    );
  }
);

// ===============================
// Max Listeners
// ===============================

require("events").EventEmitter.defaultMaxListeners = 50;

// ===============================
// Graceful Shutdown
// ===============================

const gracefulShutdown = (signal) => {
  console.log(
    `\n🛑 Received ${signal}, saving data and shutting down gracefully...`
      .yellow
  );

  saveGameData();

  try {
    client.destroy();
  } catch (error) {
    console.error(
      "❌ Error destroying client:",
      error
    );
  }

  process.exit(0);
};

process.on("SIGINT", () => {
  gracefulShutdown("SIGINT");
});

process.on("SIGTERM", () => {
  gracefulShutdown("SIGTERM");
});

// ===============================
// Token Check
// ===============================

if (
  !token ||
  typeof token !== "string" ||
  token.trim().length < 50
) {
  console.error(
    "❌ Invalid or missing bot token! Please check your config.json file."
      .red
  );

  process.exit(1);
}

// ===============================
// Login
// ===============================

client
  .login(token.trim())
  .then(() => {
    console.log("✅ Bot login request sent successfully.".green);
  })
  .catch((error) => {
    console.error(
      "❌ Failed to login:",
      error.message
    );

    if (error.code === 50035) {
      console.error(
        "💡 Invalid bot token! Please check your config.json file."
          .yellow
      );
    } else if (error.code === 4004) {
      console.error(
        "💡 Bot token is invalid or expired! Please regenerate it from Discord Developer Portal."
          .yellow
      );
    } else if (
      error.message &&
      error.message.includes("ENOTFOUND")
    ) {
      console.error(
        "💡 Network connection issue. Please check your internet connection."
          .yellow
      );
    } else {
      console.error(
        "💡 Make sure your bot token is correct and the bot is not already running."
          .yellow
      );
    }

    process.exit(1);
  });
