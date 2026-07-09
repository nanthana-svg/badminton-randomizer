const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;

function loadEnvFile(filename) {
    const filePath = path.join(root, filename);

    if (!fs.existsSync(filePath)) {
        return;
    }

    const content = fs.readFileSync(filePath, "utf8");

    content.split("\n").forEach(line => {
        const trimmed = line.trim();

        if (!trimmed || trimmed.startsWith("#")) {
            return;
        }

        const separatorIndex = trimmed.indexOf("=");

        if (separatorIndex === -1) {
            return;
        }

        const key = trimmed.slice(0, separatorIndex).trim();
        const value = trimmed.slice(separatorIndex + 1).trim().replace(/^["']|["']$/g, "");

        if (!process.env[key]) {
            process.env[key] = value;
        }
    });
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const storage = require("./storage");

const port = Number(process.env.PORT) || 5173;

const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml"
};

function readJsonBody(request) {
    return new Promise((resolve, reject) => {
        let body = "";

        request.on("data", chunk => {
            body += chunk;
        });

        request.on("end", () => {
            if (!body) {
                resolve({});
                return;
            }

            try {
                resolve(JSON.parse(body));
            } catch (error) {
                reject(error);
            }
        });

        request.on("error", reject);
    });
}

function sendJson(response, statusCode, payload) {
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    response.end(JSON.stringify(payload));
}

async function handleApi(request, response, urlPath, method) {
    try {
        if (urlPath === "/api/stats" && method === "GET") {
            sendJson(response, 200, await storage.readStats());
            return;
        }

        if (urlPath === "/api/stats/win" && method === "POST") {
            const body = await readJsonBody(request);

            if (!Array.isArray(body.members) || body.members.length === 0) {
                sendJson(response, 400, { error: "members is required" });
                return;
            }

            sendJson(response, 200, await storage.recordTeamWin(body.members));
            return;
        }

        if (urlPath === "/api/stats/reset" && method === "POST") {
            sendJson(response, 200, await storage.resetAllStats());
            return;
        }

        if (urlPath === "/api/stats/reset-session" && method === "POST") {
            sendJson(response, 200, await storage.resetSessionStats());
            return;
        }

        if (urlPath === "/api/game" && method === "GET") {
            sendJson(response, 200, await storage.readGame());
            return;
        }

        if (urlPath === "/api/game" && method === "PUT") {
            const body = await readJsonBody(request);
            sendJson(response, 200, await storage.writeGame(body));
            return;
        }

        sendJson(response, 404, { error: "Not found" });
    } catch (error) {
        console.error(error);
        sendJson(response, 500, { error: "Server error" });
    }
}

function serveStatic(requestedPath, response) {
    const filePath = path.resolve(root, `.${requestedPath}`);

    if (!filePath.startsWith(root)) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            response.writeHead(404);
            response.end("Not found");
            return;
        }

        response.writeHead(200, {
            "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream"
        });
        response.end(content);
    });
}

const server = http.createServer(async (request, response) => {
    const urlPath = decodeURIComponent(request.url.split("?")[0]);
    const method = request.method || "GET";

    if (urlPath.startsWith("/api/")) {
        await handleApi(request, response, urlPath, method);
        return;
    }

    const requestedPath = urlPath === "/" ? "/index.html" : urlPath;
    serveStatic(requestedPath, response);
});

server.listen(port, "0.0.0.0", () => {
    console.log(`Badminton Queue Manager: http://localhost:${port}`);
    console.log(`Storage mode: ${storage.getStorageMode()}`);

    if (storage.getStorageMode() === "file") {
        console.log("Tip: set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY for cloud persistence.");
    }
});
