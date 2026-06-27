import { useCallback, useEffect, useRef, useState } from "react";
import "./index.css";

const GREETING = "Hello, I'm Aura. How can I help you today?";

function getApiUrl() {
  if (window.location.hostname === "localhost") {
    return "http://localhost:3000/api/chat";
  }

  return "/api/chat";
}

function getSpeechRecognition() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function cleanDisplayText(text) {
  return String(text || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function getFriendlyError(error) {
  const message = error?.message || String(error);

  if (message.includes("429") || message.includes("quota")) {
    return "Gemini quota is finished for this project. Please use a new Google AI Studio project key or wait until quota resets.";
  }

  if (message.includes("404") || message.includes("not found")) {
    return "Gemini model is not available for this API key. AskAura backend will still answer interview/profile questions using backup answers.";
  }

  if (message.includes("API key") || message.includes("GEMINI_API_KEY")) {
    return "Gemini API key is missing. Please check your .env.local file and restart backend.";
  }

  return message || "AskAura could not answer right now. Please try again.";
}

export default function App() {
  const introVideoRef = useRef(null);
  const preferredVoiceRef = useRef(null);
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const greetedRef = useRef(false);
  const answerBoxRef = useRef(null);

  const [introStarted, setIntroStarted] = useState(false);
  const [introFinished, setIntroFinished] = useState(false);

  const [mode, setMode] = useState("ready");
  const [status, setStatus] = useState("Ready");
  const [question, setQuestion] = useState("");
  const [displayedAnswer, setDisplayedAnswer] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const resetToReady = useCallback(() => {
    setMode("ready");
    setStatus("Ready");
    setIsBusy(false);
    setIsRecording(false);
  }, []);

  const scrollAnswerToTop = useCallback(() => {
    setTimeout(() => {
      if (answerBoxRef.current) {
        answerBoxRef.current.scrollTop = 0;
      }
    }, 0);
  }, []);

  const updateAnswer = useCallback(
    (text) => {
      setDisplayedAnswer(cleanDisplayText(text));
      scrollAnswerToTop();
    },
    [scrollAnswerToTop]
  );

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    clearSilenceTimer();

    try {
      recognitionRef.current?.stop();
    } catch (error) {
      console.log(error);
    }

    recognitionRef.current = null;
    setIsRecording(false);
  }, [clearSilenceTimer]);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    resetToReady();
  }, [resetToReady]);

  const startIntro = async () => {
    const video = introVideoRef.current;

    if (!video) return;

    setIntroStarted(true);

    video.currentTime = 0;
    video.muted = false;
    video.volume = 1;

    try {
      await video.play();
    } catch (error) {
      console.log("Intro video play failed:", error);
    }
  };

  const finishIntro = () => {
    setIntroFinished(true);
  };

  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis?.getVoices?.() || [];

      const femaleVoice =
        voices.find((voice) => voice.name.toLowerCase().includes("zira")) ||
        voices.find((voice) => voice.name.toLowerCase().includes("samantha")) ||
        voices.find((voice) => voice.name.toLowerCase().includes("jenny")) ||
        voices.find((voice) => voice.name.toLowerCase().includes("aria")) ||
        voices.find((voice) => voice.name.toLowerCase().includes("female")) ||
        voices.find(
          (voice) =>
            voice.lang.toLowerCase().startsWith("en") &&
            !voice.name.toLowerCase().includes("david") &&
            !voice.name.toLowerCase().includes("mark") &&
            !voice.name.toLowerCase().includes("guy")
        ) ||
        voices.find((voice) => voice.lang.toLowerCase().startsWith("en")) ||
        voices[0];

      preferredVoiceRef.current = femaleVoice || null;
    };

    loadVoices();

    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    return () => {
      window.speechSynthesis?.cancel();
      stopRecognition();
      clearSilenceTimer();
    };
  }, [stopRecognition, clearSilenceTimer]);

  const speakText = useCallback(
    (text) => {
      const answer = cleanDisplayText(text);

      if (!answer) {
        resetToReady();
        return;
      }

      updateAnswer(answer);

      if (!window.speechSynthesis) {
        resetToReady();
        return;
      }

      window.speechSynthesis.cancel();

      const speech = new SpeechSynthesisUtterance(answer);

      speech.lang = preferredVoiceRef.current?.lang || "en-US";
      speech.rate = 0.92;
      speech.pitch = 1.2;
      speech.volume = 1;

      if (preferredVoiceRef.current) {
        speech.voice = preferredVoiceRef.current;
      }

      speech.onstart = () => {
        setMode("speaking");
        setStatus("Speaking");
        setIsBusy(true);
      };

      speech.onend = () => {
        resetToReady();
      };

      speech.onerror = () => {
        resetToReady();
      };

      window.speechSynthesis.speak(speech);
    },
    [resetToReady, updateAnswer]
  );

  useEffect(() => {
    if (!introFinished || greetedRef.current) return;

    greetedRef.current = true;
    updateAnswer(GREETING);

    setTimeout(() => {
      speakText(GREETING);
    }, 800);
  }, [introFinished, speakText, updateAnswer]);

  const askQuestion = useCallback(
    async (questionText) => {
      const trimmed = String(questionText || "").trim();

      if (!trimmed || mode === "thinking" || isRecording) return;

      window.speechSynthesis?.cancel();
      stopRecognition();

      setQuestion(trimmed);
      setIsBusy(true);
      setMode("thinking");
      setStatus("Thinking");
      updateAnswer("Preparing answer...");

      try {
        const response = await fetch(getApiUrl(), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question: trimmed,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Backend error");
        }

        speakText(data.answer);
      } catch (error) {
        updateAnswer(getFriendlyError(error));
        resetToReady();
      }
    },
    [
      mode,
      isRecording,
      speakText,
      stopRecognition,
      resetToReady,
      updateAnswer,
    ]
  );

  const startListening = useCallback(async () => {
    if (mode === "thinking" || isRecording) return;

    const SpeechRecognition = getSpeechRecognition();

    if (!SpeechRecognition) {
      updateAnswer(
        "Voice recognition is not supported in this browser. Please use Google Chrome or type your question."
      );
      return;
    }

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });

        stream.getTracks().forEach((track) => track.stop());
      }
    } catch (error) {
      updateAnswer(
        "Microphone permission is blocked. Please allow microphone permission in Chrome and reload the page."
      );
      return;
    }

    window.speechSynthesis?.cancel();
    stopRecognition();

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";
    let latestTranscript = "";
    let alreadySubmitted = false;

    const submitTranscript = () => {
      if (alreadySubmitted) return;

      alreadySubmitted = true;
      clearSilenceTimer();

      const finalText = (finalTranscript || latestTranscript).trim();

      recognitionRef.current = null;
      setIsRecording(false);

      if (!finalText) {
        updateAnswer("I did not hear anything. Please try again.");
        resetToReady();
        return;
      }

      setQuestion(finalText);
      askQuestion(finalText);
    };

    recognition.onstart = () => {
      recognitionRef.current = recognition;
      setIsRecording(true);
      setIsBusy(false);
      setMode("listening");
      setStatus("Listening");
      updateAnswer("Listening... speak now.");

      clearSilenceTimer();

      silenceTimerRef.current = setTimeout(() => {
        try {
          recognition.stop();
        } catch (error) {
          console.log(error);
        }
      }, 8000);
    };

    recognition.onresult = (event) => {
      let text = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        text += event.results[i][0].transcript;

        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }

      latestTranscript = text || finalTranscript;

      if (latestTranscript.trim()) {
        setQuestion(latestTranscript.trim());
        updateAnswer(`Heard: ${latestTranscript.trim()}`);

        clearSilenceTimer();

        silenceTimerRef.current = setTimeout(() => {
          try {
            recognition.stop();
          } catch (error) {
            console.log(error);
          }
        }, 1200);
      }
    };

    recognition.onerror = (event) => {
      clearSilenceTimer();
      recognitionRef.current = null;
      setIsRecording(false);

      if (event.error === "no-speech") {
        updateAnswer("I did not hear anything. Please try again.");
      } else if (event.error === "not-allowed") {
        updateAnswer(
          "Microphone permission is blocked. Please allow microphone permission."
        );
      } else {
        updateAnswer(
          "Voice recognition failed. Please try again or type your question."
        );
      }

      resetToReady();
    };

    recognition.onend = () => {
      clearSilenceTimer();

      if (!alreadySubmitted) {
        submitTranscript();
      }
    };

    try {
      recognition.start();
    } catch (error) {
      updateAnswer(
        "Voice recognition could not start. Please reload the page and try again."
      );
      resetToReady();
    }
  }, [
    askQuestion,
    clearSilenceTimer,
    isRecording,
    mode,
    resetToReady,
    stopRecognition,
    updateAnswer,
  ]);

  const handleAuraButtonClick = () => {
    if (mode === "speaking") {
      stopSpeaking();
      return;
    }

    if (isRecording || mode === "listening") {
      stopRecognition();
      resetToReady();
      updateAnswer("Listening stopped.");
      return;
    }

    if (mode === "thinking") {
      return;
    }

    startListening();
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (mode === "thinking" || isRecording) {
      return;
    }

    if (mode === "speaking") {
      stopSpeaking();
    }

    askQuestion(question);
  };

  const getButtonText = () => {
    if (mode === "speaking") return "Stop Speaking";
    if (isRecording || mode === "listening") return "Stop Listening";
    if (mode === "thinking") return "Thinking...";
    return "Speak Aura";
  };

  if (!introFinished) {
    return (
      <main className="page">
        <section className={`intro-screen ${introStarted ? "playing" : ""}`}>
          <video
            ref={introVideoRef}
            className="intro-video"
            src="/intro.mp4"
            playsInline
            preload="auto"
            onEnded={finishIntro}
          />

          {!introStarted && (
            <div className="intro-overlay">
              <nav className="intro-navbar">
                <h2>AskAura</h2>
                <span>AI Voice Bot</span>
              </nav>

              <div className="intro-content">
                <p className="intro-kicker">Welcome to</p>
                <h1>AskAura</h1>
                <p className="intro-line">
                  A personal AI voice assistant built for professional interview
                  conversations.
                </p>

                <button className="intro-start-btn" onClick={startIntro}>
                  Enter AskAura
                </button>
              </div>

              <p className="intro-footer">Built by Prasanna Bekkam</p>
            </div>
          )}

          {introStarted && (
            <div className="intro-playing-label">Launching AskAura...</div>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <section className="main-screen">
        <video
          className="main-bg-video"
          src="/intro.mp4"
          autoPlay
          muted
          loop
          playsInline
        />

        <div className="main-layer"></div>
        <div className="grid-layer"></div>
        <div className="light-orb orb-a"></div>
        <div className="light-orb orb-b"></div>

        <nav className="main-navbar">
          <h2>AskAura</h2>

          <div className={`status ${mode}`}>
            <span></span>
            {status}
          </div>
        </nav>

        <section className="aura-main">
          <div className="aura-layout">
            <div className={`aura-robot ${mode}`}>
              <div className="aura-glow"></div>

              <img
                src="/aura-girl.png"
                alt="Aura AI Assistant"
                className="aura-image"
              />
            </div>

            <div className="aura-panel">
              <button
                type="button"
                className={`primary-btn speak-aura-btn ${mode}`}
                onClick={handleAuraButtonClick}
                disabled={mode === "thinking"}
              >
                {getButtonText()}
              </button>

              <form className="type-box" onSubmit={handleSubmit}>
                <input
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Type your question if microphone is unavailable..."
                  disabled={mode === "thinking" || isRecording}
                />

                <button
                  type="submit"
                  disabled={
                    mode === "thinking" || isRecording || !question.trim()
                  }
                >
                  Send
                </button>
              </form>

              <div className="answer-box" ref={answerBoxRef}>
                <p>{displayedAnswer}</p>
              </div>
            </div>
          </div>
        </section>

        <p className="footer-text">Built by Prasanna Bekkam</p>
      </section>
    </main>
  );
}