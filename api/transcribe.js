import { transcribeAudio } from "../lib/askAura.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Only POST method is allowed" });
  }

  try {
    const { audio, mimeType } = req.body || {};

    if (!audio) {
      return res.status(400).json({ error: "Audio is required" });
    }

    const transcript = await transcribeAudio(
      audio,
      mimeType || "audio/webm",
      process.env.GEMINI_API_KEY
    );

    if (!transcript) {
      return res.status(400).json({
        error: "Could not understand the audio. Please speak clearly and try again.",
      });
    }

    return res.status(200).json({ transcript });
  } catch (error) {
    console.error("AskAura transcribe error:", error);

    const message =
      error.message === "Missing GEMINI_API_KEY"
        ? "Server is missing GEMINI_API_KEY"
        : "Could not process your voice. Please try again or type your question.";

    return res.status(500).json({ error: message });
  }
}
