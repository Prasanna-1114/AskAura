import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { generateAnswer, transcribeAudio } from "./lib/askAura.js";

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
    });

    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });

    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function askAuraApiPlugin(apiKey) {
  return {
    name: "askaura-api",
    configureServer(server) {
      server.middlewares.use("/api/chat", async (req, res, next) => {
        if (req.method !== "POST") {
          sendJson(res, 405, { error: "Only POST method is allowed" });
          return;
        }

        try {
          const body = await readRequestBody(req);
          const question = body.question?.trim();

          if (!question) {
            sendJson(res, 400, { error: "Question is required" });
            return;
          }

          const answer = await generateAnswer(question, apiKey);
          sendJson(res, 200, { answer });
        } catch (error) {
          console.error("AskAura dev API error:", error);

          const message =
            error.message === "Missing GEMINI_API_KEY"
              ? "Missing GEMINI_API_KEY in .env.local"
              : "AskAura could not generate an answer. Please try again.";

          sendJson(res, 500, { error: message });
        }
      });

      server.middlewares.use("/api/transcribe", async (req, res) => {
        if (req.method !== "POST") {
          sendJson(res, 405, { error: "Only POST method is allowed" });
          return;
        }

        try {
          const body = await readRequestBody(req);

          if (!body.audio) {
            sendJson(res, 400, { error: "Audio is required" });
            return;
          }

          const transcript = await transcribeAudio(
            body.audio,
            body.mimeType || "audio/webm",
            apiKey
          );

          if (!transcript) {
            sendJson(res, 400, {
              error:
                "Could not understand the audio. Please speak clearly and try again.",
            });
            return;
          }

          sendJson(res, 200, { transcript });
        } catch (error) {
          console.error("AskAura dev transcribe error:", error);

          const message =
            error.message === "Missing GEMINI_API_KEY"
              ? "Missing GEMINI_API_KEY in .env.local"
              : "Could not process your voice. Please try again or type your question.";

          sendJson(res, 500, { error: message });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react(), askAuraApiPlugin(env.GEMINI_API_KEY)],
  };
});
