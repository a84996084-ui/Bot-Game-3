const fs = require('fs');

function createGameState(storageFile = './temp_game_data.json') {
  const has_play = new Map();
  let gameRunning = false;
  let times = false;

  function cleanupRuntime() {
    if (has_play.size > 0) {
      return;
    }

    gameRunning = false;
    times = false;

    try {
      if (fs.existsSync(storageFile)) {
        fs.unlinkSync(storageFile);
      }
    } catch (error) {
      console.error('❌ Error clearing stale game data:', error);
    }
  }

  function clearGameSession(guildId = null) {
    if (guildId) {
      has_play.delete(guildId);
    }

    if (has_play.size === 0) {
      cleanupRuntime();
    }

    return true;
  }

  function stopActiveGame(guildId) {
    if (!guildId) {
      return false;
    }

    const wasActive = has_play.has(guildId) || gameRunning || times;
    has_play.delete(guildId);
    gameRunning = false;
    times = false;
    cleanupRuntime();
    return wasActive;
  }

  function saveGameData() {
    try {
      const hasActiveRuntime = has_play.size > 0 || gameRunning || times;

      if (!hasActiveRuntime) {
        if (fs.existsSync(storageFile)) {
          fs.unlinkSync(storageFile);
        }
        return false;
      }

      const gameData = {
        has_play: Array.from(has_play.entries()),
        gameRunning,
        times,
        timestamp: Date.now()
      };

      fs.writeFileSync(storageFile, JSON.stringify(gameData, null, 2));
      return true;
    } catch (error) {
      console.error('❌ Error saving game data:', error);
      return false;
    }
  }

  function loadGameData() {
    try {
      if (!fs.existsSync(storageFile)) {
        return false;
      }

      const gameData = JSON.parse(fs.readFileSync(storageFile, 'utf8'));
      const dataAge = Date.now() - (gameData.timestamp || 0);

      if (dataAge < 300000 && (gameData.has_play?.length || gameData.gameRunning || gameData.times)) {
        has_play.clear();
        gameData.has_play?.forEach(([key, value]) => has_play.set(key, value));
        gameRunning = !!gameData.gameRunning;
        times = !!gameData.times;
        return true;
      }

      has_play.clear();
      gameRunning = false;
      times = false;
      if (fs.existsSync(storageFile)) {
        fs.unlinkSync(storageFile);
      }
      return false;
    } catch (error) {
      console.error('❌ Error loading game data:', error);
      has_play.clear();
      gameRunning = false;
      times = false;
      return false;
    }
  }

  function isGameRunning() {
    return !!(gameRunning || times || has_play.size > 0);
  }

  function setGameRunning(state) {
    gameRunning = !!state;

    if (!gameRunning) {
      times = false;
    }

    if (!gameRunning && has_play.size === 0) {
      cleanupRuntime();
    }

    return gameRunning;
  }

  function setTimes(state) {
    times = !!state;

    if (!times) {
      if (has_play.size === 0) {
        gameRunning = false;
        cleanupRuntime();
      }
      return times;
    }

    if (times && has_play.size === 0 && !gameRunning) {
      gameRunning = true;
    }

    return times;
  }

  function getStateSnapshot() {
    return {
      has_play: new Map(has_play),
      gameRunning,
      times,
      hasActiveSession: has_play.size > 0 || gameRunning || times
    };
  }

  return {
    has_play,
    clearGameSession,
    stopActiveGame,
    saveGameData,
    loadGameData,
    isGameRunning,
    setGameRunning,
    setTimes,
    getStateSnapshot,
    get gameRunning() {
      return gameRunning;
    },
    get times() {
      return times;
    }
  };
}

module.exports = { createGameState };
