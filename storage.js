const fs = require("fs");
const path = require("path");

const root = __dirname;
const dataDir = path.join(root, "data");
const statsFile = path.join(dataDir, "stats.json");
const gameFile = path.join(dataDir, "game.json");
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const useSupabase = Boolean(supabaseUrl && supabaseKey);

function getStorageMode() {
    return useSupabase ? "supabase" : "file";
}

function getTeamStatsKey(members) {
    return [...members].sort((memberA, memberB) => memberA.localeCompare(memberB, "th")).join("|");
}

function createEmptyStats() {
    return {
        lifetimeStats: {},
        sessionWins: {},
        updatedAt: Date.now()
    };
}

function createEmptyGame() {
    return {
        playersInput: "",
        teams: [],
        queueIds: [],
        courtAId: null,
        courtBId: null,
        reservePlayers: [],
        wheelPlayers: [],
        currentPair: [],
        wheelRotation: 0,
        wheelStatus: "พร้อมสุ่มทีมละ 2 คน",
        updatedAt: Date.now()
    };
}

function ensureDataDir() {
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }
}

function readJsonFile(filePath, fallbackFactory) {
    ensureDataDir();

    if (!fs.existsSync(filePath)) {
        return fallbackFactory();
    }

    try {
        return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch (error) {
        return fallbackFactory();
    }
}

function writeJsonFile(filePath, payload) {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");
}

function normalizeStats(parsed) {
    return {
        lifetimeStats: parsed.lifetimeStats && typeof parsed.lifetimeStats === "object" ? parsed.lifetimeStats : {},
        sessionWins: parsed.sessionWins && typeof parsed.sessionWins === "object" ? parsed.sessionWins : {},
        updatedAt: Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : Date.now()
    };
}

function normalizeGame(parsed) {
    return {
        playersInput: typeof parsed.playersInput === "string" ? parsed.playersInput : "",
        teams: Array.isArray(parsed.teams) ? parsed.teams : [],
        queueIds: Array.isArray(parsed.queueIds) ? parsed.queueIds : [],
        courtAId: parsed.courtAId || null,
        courtBId: parsed.courtBId || null,
        reservePlayers: Array.isArray(parsed.reservePlayers) ? parsed.reservePlayers : [],
        wheelPlayers: Array.isArray(parsed.wheelPlayers) ? parsed.wheelPlayers : [],
        currentPair: Array.isArray(parsed.currentPair) ? parsed.currentPair : [],
        wheelRotation: Number.isFinite(parsed.wheelRotation) ? parsed.wheelRotation : 0,
        wheelStatus: typeof parsed.wheelStatus === "string" ? parsed.wheelStatus : "พร้อมสุ่มทีมละ 2 คน",
        updatedAt: Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : Date.now()
    };
}

function supabaseHeaders() {
    return {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json"
    };
}

async function supabaseRead(key) {
    const response = await fetch(
        `${supabaseUrl}/rest/v1/app_storage?key=eq.${encodeURIComponent(key)}&select=value,updated_at`,
        { headers: supabaseHeaders() }
    );

    if (!response.ok) {
        throw new Error(`Supabase read failed: ${response.status}`);
    }

    const rows = await response.json();
    return rows[0] || null;
}

async function supabaseUpsert(key, value, updatedAt) {
    const response = await fetch(`${supabaseUrl}/rest/v1/app_storage`, {
        method: "POST",
        headers: {
            ...supabaseHeaders(),
            Prefer: "resolution=merge-duplicates,return=representation"
        },
        body: JSON.stringify({
            key,
            value,
            updated_at: updatedAt
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Supabase write failed: ${response.status} ${errorText}`);
    }
}

async function readStats() {
    if (useSupabase) {
        const row = await supabaseRead("stats");

        if (!row) {
            return createEmptyStats();
        }

        return normalizeStats({
            lifetimeStats: row.value?.lifetimeStats,
            sessionWins: row.value?.sessionWins,
            updatedAt: row.updated_at
        });
    }

    return normalizeStats(readJsonFile(statsFile, createEmptyStats));
}

async function writeStats(stats) {
    const payload = {
        lifetimeStats: stats.lifetimeStats,
        sessionWins: stats.sessionWins,
        updatedAt: Date.now()
    };

    if (useSupabase) {
        await supabaseUpsert(
            "stats",
            {
                lifetimeStats: payload.lifetimeStats,
                sessionWins: payload.sessionWins
            },
            payload.updatedAt
        );
        return payload;
    }

    writeJsonFile(statsFile, payload);
    return payload;
}

async function readGame() {
    if (useSupabase) {
        const row = await supabaseRead("game");

        if (!row) {
            return createEmptyGame();
        }

        return normalizeGame({
            ...row.value,
            updatedAt: row.updated_at
        });
    }

    return normalizeGame(readJsonFile(gameFile, createEmptyGame));
}

async function writeGame(game) {
    const payload = normalizeGame({
        playersInput: game.playersInput || "",
        teams: Array.isArray(game.teams) ? game.teams : [],
        queueIds: Array.isArray(game.queueIds) ? game.queueIds : [],
        courtAId: game.courtAId || null,
        courtBId: game.courtBId || null,
        reservePlayers: Array.isArray(game.reservePlayers) ? game.reservePlayers : [],
        wheelPlayers: Array.isArray(game.wheelPlayers) ? game.wheelPlayers : [],
        currentPair: Array.isArray(game.currentPair) ? game.currentPair : [],
        wheelRotation: Number.isFinite(game.wheelRotation) ? game.wheelRotation : 0,
        wheelStatus: game.wheelStatus || "พร้อมสุ่มทีมละ 2 คน",
        updatedAt: Date.now()
    });

    if (useSupabase) {
        const { updatedAt, ...value } = payload;
        await supabaseUpsert("game", value, updatedAt);
        return payload;
    }

    writeJsonFile(gameFile, payload);
    return payload;
}

async function recordTeamWin(members) {
    const stats = await readStats();
    const key = getTeamStatsKey(members);

    if (!stats.lifetimeStats[key]) {
        stats.lifetimeStats[key] = {
            members: [...members],
            total: 0
        };
    }

    stats.lifetimeStats[key].total++;
    stats.sessionWins[key] = (stats.sessionWins[key] || 0) + 1;

    return writeStats(stats);
}

async function resetAllStats() {
    return writeStats(createEmptyStats());
}

async function resetSessionStats() {
    const stats = await readStats();
    stats.sessionWins = {};
    return writeStats(stats);
}

module.exports = {
    getStorageMode,
    readStats,
    writeStats,
    readGame,
    writeGame,
    recordTeamWin,
    resetAllStats,
    resetSessionStats
};
