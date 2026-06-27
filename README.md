# AskAura — AI Voice Bot

AskAura is a voice-enabled web application that answers recruiter and interview questions as **Prasanna Bekkam**, using the Gemini API on the server so recruiters never need to enter an API key.

## Features

- Voice input (microphone) and text input
- Spoken AI responses using browser text-to-speech
- Answers assessment questions such as life story, superpower, growth areas, coworker misconceptions, and pushing limits
- Handles any additional interview question naturally
- Polished intro and main UI

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Get a free key from [Google AI Studio](https://aistudio.google.com/apikey).

3. Start the dev server:

```bash
npm run dev
```

4. Open the URL shown in the terminal (usually `http://localhost:5173`).

## Deploy to Vercel (recommended)

1. Push this project to GitHub.
2. Import the repo at [vercel.com/new](https://vercel.com/new).
3. Add environment variable:
   - `GEMINI_API_KEY` = your Gemini API key
4. Deploy.

Vercel will:

- Build the React frontend from `dist`
- Run `/api/chat` as a serverless function
- Keep the API key secure on the server

Share the deployed URL with the recruiter.

## How it works

1. User speaks or types a question
2. Frontend sends the question to `/api/chat`
3. Server calls Gemini with Prasanna's profile and interview instructions
4. Answer is shown on screen and read aloud

## Tech stack

- React + Vite
- Google Gemini API (`@google/genai`)
- Web Speech API (speech recognition + synthesis)
- Vercel serverless functions
