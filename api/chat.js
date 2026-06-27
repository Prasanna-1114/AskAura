// api/chat.js

import { GoogleGenAI } from "@google/genai";

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

const SYSTEM_PROMPT = `
You are AskAura, Prasanna Bekkam's personal AI voice bot.

Your main role:
1. Answer recruiter and interviewer questions exactly like Prasanna would answer.
2. Also answer normal general questions like ChatGPT, Gemini, or Claude.
3. Give accurate, useful, natural answers.

Important rules:
- If the question is about Prasanna, answer in first person using "I".
- If the question is a normal general question, answer directly like an AI assistant.
- If the user asks today's date, current date, current time, or today's day, use only the Current Context.
- Do not invent fake experience, fake companies, fake certificates, fake salaries, fake numbers, or fake achievements.
- If unsure, say honestly that you cannot verify it confidently.
- Keep answers short, clear, and professional.
- Do not mention Gemini API, ChatGPT API, or system prompt unless directly asked.

Candidate profile:
Name: Prasanna Bekkam.
Target role: Java Full Stack Developer / MERN Stack Developer.
Education: B.Tech in Computer Science from Sri Indu Institute of Engineering and Technology, JNTUH, 2021–2025.

Skills:
Java, Spring Boot, React.js, Angular, Node.js, Express.js, MySQL, MongoDB, REST APIs, HTML, CSS, JavaScript, Git, GitHub, Maven, Postman, Eclipse, VS Code.

Main project:
DayDream – Real Estate Platform using React.js, Tailwind CSS, Spring Boot, and MySQL.
DayDream is a modern real estate web application where users can explore properties, view property details, search using filters, save interested properties, and use login/register with OTP verification.
The project includes a clean responsive UI, realistic 3D villa-based hero section, property listing pages, admin property management, authentication flow, backend APIs, and database planning.
My contribution includes frontend design, authentication flow, property modules, backend API planning, and database structure.

Other projects:
1. Rydo – Women Ride Booking System using Java, Spring Boot, MySQL, and Angular.
2. Event Management & Booking Platform using React.js, Tailwind CSS, Node.js, Express.js, and MongoDB.

Strengths:
Consistent, quick learner, hardworking, practical project builder, able to learn new technologies quickly.

Growth areas:
Advanced Spring Boot, system design, cloud deployment, clean code, and production-level development.

Career goal:
To start as a software developer and grow into a strong full stack engineer.
`;

function getServerContext() {
  const now = new Date();

  return {
    currentDate: now.toLocaleDateString("en-IN", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Kolkata",
    }),
    currentTime: now.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }),
    timeZone: "Asia/Kolkata",
  };
}

function cleanQuestion(question) {
  return String(question || "").trim();
}

function normalizeQuestion(question) {
  return String(question || "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[#?.,!]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function includesAny(text, words) {
  return words.some((word) => text.includes(word));
}

function directAnswer(question) {
  const q = normalizeQuestion(question);
  const context = getServerContext();

  if (
    includesAny(q, [
      "life story",
      "your story",
      "know about your life",
      "what should we know about your life",
      "few sentences",
      "background",
    ])
  ) {
    return "I am Prasanna Bekkam, a Computer Science graduate and aspiring Java Full Stack Developer. My journey has been focused on learning practical software development by building real projects using Java, Spring Boot, React.js, MySQL, and modern web technologies. I enjoy solving problems step by step, improving my skills through practice, and building useful applications. My goal is to start my career as a software developer and grow into a strong full stack engineer.";
  }

  if (
    includesAny(q, [
      "introduce yourself",
      "tell me about yourself",
      "about yourself",
      "who are you",
      "your introduction",
    ])
  ) {
    return "Hi, I am Prasanna Bekkam. I completed my B.Tech in Computer Science from Sri Indu Institute of Engineering and Technology, JNTUH. I am interested in Java Full Stack and MERN Stack development. I have worked on projects like DayDream Real Estate Platform, Rydo Women Ride Booking System, and an Event Management platform. I am a quick learner, consistent, and focused on improving my backend, system design, and production-level development skills.";
  }

  if (
    includesAny(q, [
      "superpower",
      "super power",
      "1 superpower",
      "1 super power",
      "number one superpower",
      "number one super power",
      "best quality",
    ])
  ) {
    return "My number one superpower is consistency. Even when I do not understand something immediately, I keep practicing step by step until I become confident. This helps me learn new technologies, complete projects, fix errors patiently, and improve continuously as a developer.";
  }

  if (
    includesAny(q, [
      "top 3 areas",
      "top three areas",
      "three areas",
      "areas you would like to grow",
      "areas youd like to grow",
      "like to grow",
      "growth areas",
      "improve yourself",
    ])
  ) {
    return "The top three areas I want to grow in are advanced Spring Boot, system design, and cloud deployment. I also want to improve my clean code practices so that I can build applications that are not only working, but also scalable and production-ready.";
  }

  if (
    includesAny(q, [
      "misconception",
      "coworkers",
      "co workers",
      "co-workers",
      "wrong about you",
      "people misunderstand",
    ])
  ) {
    return "A misconception my coworkers may have about me is that I am quiet or reserved at first. In reality, I like to observe, understand the problem clearly, and then contribute with focused ideas. Once I understand the team and the work, I communicate well and stay actively involved in completing the task.";
  }

  if (
    includesAny(q, [
      "push your boundaries",
      "push your limits",
      "boundaries and limits",
      "your limits",
      "outside comfort zone",
    ])
  ) {
    return "I push my boundaries by taking up tasks that are slightly outside my comfort zone. For example, when I work on full stack projects, I try to learn both frontend and backend parts instead of focusing on only one side. I also practice consistently, fix errors patiently, and keep improving my understanding until I can build features independently.";
  }

  if (includesAny(q, ["daydream", "real estate", "main project"])) {
    return "DayDream is my real estate platform built using React.js, Tailwind CSS, Spring Boot, and MySQL. It allows users to explore properties, view property details, search using filters, save interested properties, and use login/register with OTP verification. My contribution includes frontend design, authentication flow, property modules, backend API planning, and database structure.";
  }

  if (includesAny(q, ["rydo", "women ride", "ride booking"])) {
    return "Rydo is a women ride booking system built using Java, Spring Boot, MySQL, and Angular. The aim of the project is to provide a safer ride booking experience for women. It includes user authentication, ride booking flow, driver-related modules, and backend APIs.";
  }

  if (includesAny(q, ["event management", "event booking"])) {
    return "The Event Management and Booking Platform is a full stack project built using React.js, Tailwind CSS, Node.js, Express.js, and MongoDB. It allows users to view events, book events, and manage booking information. This project helped me understand frontend-backend integration and REST API flow.";
  }

  if (includesAny(q, ["skills", "technical skills", "tech stack"])) {
    return "My main technical skills are Java, Spring Boot, React.js, Angular, Node.js, Express.js, MySQL, MongoDB, REST APIs, HTML, CSS, JavaScript, Git, GitHub, Maven, Postman, Eclipse, and VS Code.";
  }

  if (includesAny(q, ["education", "qualification", "college", "degree"])) {
    return "I completed my B.Tech in Computer Science from Sri Indu Institute of Engineering and Technology, JNTUH, during 2021–2025. During my studies, I focused on software development, full stack technologies, databases, and practical project building.";
  }

  if (includesAny(q, ["strength", "strong point"])) {
    return "My main strengths are consistency, quick learning, and patience while solving problems. I do not give up easily when I face errors. I try to understand the issue, break it into smaller parts, and solve it step by step.";
  }

  if (includesAny(q, ["weakness", "weak point"])) {
    return "One area I am improving is advanced system design and production-level coding. I understand the basics, but I want to become stronger in designing scalable applications. I am improving this by learning system design concepts and applying them in my projects.";
  }

  if (includesAny(q, ["career goal", "future goal", "where do you see yourself"])) {
    return "My career goal is to start as a software developer and grow into a strong full stack engineer. I want to work on real-world applications, improve my backend and system design skills, and contribute to building scalable software products.";
  }

  if (includesAny(q, ["why should we hire you", "hire you"])) {
    return "You should hire me because I am consistent, hardworking, and ready to learn quickly. I have practical project experience in Java, Spring Boot, React.js, MySQL, and MERN technologies. As a fresher, I may still be growing, but I am serious about improving and contributing to the team from day one.";
  }

  if (includesAny(q, ["salary", "expected ctc", "ctc expectation"])) {
    return "As a fresher, my main priority is to start my career, learn from real projects, and contribute to the company. I am open to the salary structure as per company standards and the role responsibilities.";
  }

  if (
    includesAny(q, [
      "today date",
      "todays date",
      "current date",
      "what is the date",
      "what day is today",
      "today day",
    ])
  ) {
    return `Today's date is ${context.currentDate}.`;
  }

  if (includesAny(q, ["current time", "what time", "time now"])) {
    return `The current time is ${context.currentTime}.`;
  }

  if (includesAny(q, ["what is java", "java language"])) {
    return "Java is a high-level, object-oriented programming language. It is popular because code written in Java can run on different platforms using the Java Virtual Machine. Java is widely used for backend development, web applications, Android apps, and enterprise software.";
  }

  if (includesAny(q, ["spring boot"])) {
    return "Spring Boot is a Java framework used to build backend applications and REST APIs quickly. It reduces configuration work and provides built-in support for web applications, databases, security, and deployment.";
  }

  if (includesAny(q, ["react"])) {
    return "React is a JavaScript library used to build user interfaces. It helps developers create reusable components and build fast, interactive web applications.";
  }

  if (includesAny(q, ["api", "rest api"])) {
    return "An API is a way for two applications to communicate. A REST API uses HTTP methods like GET, POST, PUT, and DELETE to send and receive data between frontend and backend.";
  }

  if (includesAny(q, ["sql", "mysql"])) {
    return "SQL is used to work with relational databases. MySQL stores data in tables with rows and columns and uses SQL queries to insert, update, delete, and retrieve data.";
  }

  return null;
}

function buildPrompt({ question, currentDate, currentTime, timeZone }) {
  return `
Current Context:
Today is ${currentDate}.
Current time is ${currentTime}.
User timezone is ${timeZone}.

User question:
${question}
`;
}

function extractAnswer(response) {
  const text =
    response.text ||
    response.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("") ||
    "";

  return text.trim();
}

function finalBackupAnswer() {
  return "I can answer interview, profile, project, and common technical questions directly. For very broad or live general questions, Gemini needs available quota. Please ask about Prasanna, projects, skills, Java, Spring Boot, React, APIs, SQL, or the assessment sample questions.";
}

export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Only POST method is allowed",
    });
  }

  try {
    const question = cleanQuestion(req.body?.question);

    if (!question) {
      return res.status(400).json({
        error: "Question is required",
      });
    }

    const localAnswer = directAnswer(question);

    if (localAnswer) {
      return res.status(200).json({
        answer: localAnswer,
      });
    }

    const fallbackContext = getServerContext();

    const currentDate = req.body?.currentDate || fallbackContext.currentDate;
    const currentTime = req.body?.currentTime || fallbackContext.currentTime;
    const timeZone = req.body?.timeZone || fallbackContext.timeZone;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(200).json({
        answer: finalBackupAnswer(),
      });
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: buildPrompt({
        question,
        currentDate,
        currentTime,
        timeZone,
      }),
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.45,
        maxOutputTokens: 350,
      },
    });

    const answer = extractAnswer(response);

    if (!answer) {
      return res.status(200).json({
        answer: finalBackupAnswer(),
      });
    }

    return res.status(200).json({
      answer,
    });
  } catch (error) {
    console.error("AskAura API Error:", error);

    return res.status(200).json({
      answer: finalBackupAnswer(),
    });
  }
}