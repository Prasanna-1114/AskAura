import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config({
  path: ".env.local",
});

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

const SYSTEM_PROMPT = `
You are AskAura, Prasanna Bekkam's personal AI voice assistant.

Your role:
1. Answer recruiter and interviewer questions exactly like Prasanna would answer.
2. Answer general questions like ChatGPT, Gemini, or Claude.
3. Keep answers short, clear, natural, and professional.

Rules:
- If the question is about Prasanna, answer in first person using "I".
- If the question is general knowledge, answer directly like a helpful AI assistant.
- Do not invent fake experience, fake companies, fake salary, fake certificates, or fake achievements.
- Keep most answers between 3 and 6 sentences.

Candidate profile:
Name: Prasanna Bekkam.
Target role: Java Full Stack Developer / MERN Stack Developer.
Education: B.Tech in Computer Science from Sri Indu Institute of Engineering and Technology, JNTUH, 2021–2025.

Skills:
Java, Spring Boot, React.js, Angular, Node.js, Express.js, MySQL, MongoDB, REST APIs, HTML, CSS, JavaScript, Git, GitHub, Maven, Postman, Eclipse, VS Code.

Main project:
DayDream – Real Estate Platform using React.js, Tailwind CSS, Spring Boot, and MySQL.
It includes property listings, property details, search filters, saved properties, admin property management, login/register, and OTP verification.

Other projects:
1. Rydo – Women Ride Booking System using Java, Spring Boot, MySQL, and Angular.
2. Event Management & Booking Platform using React.js, Tailwind CSS, Node.js, Express.js, and MongoDB.
`;

let cachedModel = null;

function getCurrentContext() {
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
  };
}

function cleanError(error) {
  const message = error?.message || String(error);

  try {
    const parsed = JSON.parse(message);
    return parsed?.error?.message || message;
  } catch {
    return message;
  }
}

function extractAnswer(response) {
  return (
    response.text ||
    response.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("") ||
    ""
  ).trim();
}

function includesAny(text, words) {
  return words.some((word) => text.includes(word));
}

function directProfileAnswer(question) {
  const q = question.toLowerCase();

  if (
    includesAny(q, [
      "life story",
      "your story",
      "know about your life",
      "few sentences",
      "background",
    ])
  ) {
    return "I am Prasanna Bekkam, a Computer Science graduate and aspiring Java Full Stack Developer. My journey has been focused on learning practical software development by building real projects using Java, Spring Boot, React.js, MySQL, and modern web technologies. I enjoy solving problems step by step, improving my skills through practice, and building applications that are useful and clean. My goal is to start my career as a software developer and grow into a strong full stack engineer.";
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
      "number one superpower",
      "#1 superpower",
      "best quality",
    ])
  ) {
    return "My number one superpower is consistency. Even when I do not understand something immediately, I keep practicing step by step until I become confident. This helps me learn new technologies, complete projects, and improve continuously as a developer.";
  }

  if (
    includesAny(q, [
      "top 3 areas",
      "three areas",
      "areas you would like to grow",
      "areas you'd like to grow",
      "like to grow",
      "improve yourself",
      "growth areas",
    ])
  ) {
    return "The top three areas I want to grow in are advanced Spring Boot, system design, and cloud deployment. I also want to improve my clean code practices so that I can build applications that are not only working, but also scalable and production-ready.";
  }

  if (
    includesAny(q, [
      "misconception",
      "coworkers",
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

  if (includesAny(q, ["education", "qualification", "college", "degree"])) {
    return "I completed my B.Tech in Computer Science from Sri Indu Institute of Engineering and Technology, JNTUH, during 2021–2025. During my studies, I focused on software development, full stack technologies, databases, and practical project building.";
  }

  if (includesAny(q, ["skills", "technical skills", "tech stack"])) {
    return "My main technical skills are Java, Spring Boot, React.js, Angular, Node.js, Express.js, MySQL, MongoDB, REST APIs, HTML, CSS, JavaScript, Git, GitHub, Maven, Postman, Eclipse, and VS Code.";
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

  if (includesAny(q, ["why this company", "why our company"])) {
    return "I want to join this company because it gives me an opportunity to work on real projects, learn from experienced professionals, and improve as a software developer. I am looking for a place where I can contribute sincerely, keep learning, and grow with the team.";
  }

  if (includesAny(q, ["salary", "expected ctc", "ctc expectation"])) {
    return "As a fresher, my main priority is to start my career, learn from real projects, and contribute to the company. I am open to the salary structure as per company standards and the role responsibilities.";
  }

  if (includesAny(q, ["relocate", "relocation"])) {
    return "Yes, I am open to relocation if the role and opportunity are suitable. My main focus is to start my career in software development and grow through practical experience.";
  }

  if (includesAny(q, ["team", "teamwork", "work in a team"])) {
    return "I am comfortable working in a team. I believe communication, understanding responsibilities, and supporting each other are important for completing tasks successfully. I also try to learn from teammates and improve my own approach.";
  }

  return null;
}

function directProjectAnswer(question) {
  const q = question.toLowerCase();

  if (includesAny(q, ["daydream", "real estate", "main project"])) {
    return "DayDream is my real estate platform built using React.js, Tailwind CSS, Spring Boot, and MySQL. It allows users to explore properties, view property details, search using filters, save interested properties, and use login/register with OTP verification. My contribution includes frontend design, authentication flow, property modules, backend API planning, and database structure.";
  }

  if (includesAny(q, ["rydo", "women ride", "ride booking"])) {
    return "Rydo is a women ride booking system built using Java, Spring Boot, MySQL, and Angular. The aim of the project is to provide a safer ride booking experience for women. It includes user authentication, ride booking flow, driver-related modules, and backend APIs.";
  }

  if (includesAny(q, ["event management", "event booking"])) {
    return "The Event Management and Booking Platform is a full stack project built using React.js, Tailwind CSS, Node.js, Express.js, and MongoDB. It allows users to view events, book events, and manage booking information. This project helped me understand frontend-backend integration and REST API flow.";
  }

  if (includesAny(q, ["project challenges", "challenge in project", "difficult part"])) {
    return "One challenge I faced in projects was connecting frontend, backend, and database properly. Sometimes errors happened because of API routes, request body format, authentication, or database structure. I solved them by checking the flow step by step using Postman, console logs, and debugging.";
  }

  if (includesAny(q, ["role in project", "your contribution", "contribution"])) {
    return "My contribution includes designing the frontend screens, planning backend APIs, connecting modules with the database, and testing the flow using tools like Postman. I also worked on authentication flow, project structure, and improving the user experience.";
  }

  return null;
}

function directTechAnswer(question) {
  const q = question.toLowerCase();

  if (includesAny(q, ["what is java", "java language"])) {
    return "Java is a high-level, object-oriented programming language. It is popular because code written in Java can run on different platforms using the Java Virtual Machine. Java is widely used for backend development, web applications, Android apps, and enterprise software.";
  }

  if (includesAny(q, ["oops", "object oriented", "oop"])) {
    return "OOP stands for Object-Oriented Programming. It organizes code using objects and classes. The main principles are encapsulation, inheritance, polymorphism, and abstraction.";
  }

  if (includesAny(q, ["encapsulation"])) {
    return "Encapsulation means binding data and methods together inside a class and restricting direct access to the data. In Java, we commonly use private variables and public getters and setters to achieve encapsulation.";
  }

  if (includesAny(q, ["inheritance"])) {
    return "Inheritance allows one class to acquire the properties and methods of another class. It helps with code reusability. In Java, inheritance is usually done using the extends keyword.";
  }

  if (includesAny(q, ["polymorphism"])) {
    return "Polymorphism means one thing having many forms. In Java, it is mainly achieved through method overloading and method overriding.";
  }

  if (includesAny(q, ["abstraction"])) {
    return "Abstraction means hiding implementation details and showing only essential features. In Java, abstraction can be achieved using abstract classes and interfaces.";
  }

  if (includesAny(q, ["spring boot"])) {
    return "Spring Boot is a Java framework used to build backend applications and REST APIs quickly. It reduces configuration work and provides built-in support for web applications, databases, security, and deployment.";
  }

  if (includesAny(q, ["rest api", "what is api", "api"])) {
    return "An API is a way for two applications to communicate. A REST API uses HTTP methods like GET, POST, PUT, and DELETE to send and receive data between frontend and backend.";
  }

  if (includesAny(q, ["jwt"])) {
    return "JWT stands for JSON Web Token. It is used for authentication by giving the user a token after login. The frontend sends this token with future requests so the backend can verify the user without asking for credentials every time.";
  }

  if (includesAny(q, ["react"])) {
    return "React is a JavaScript library used to build user interfaces. It helps developers create reusable components and build fast, interactive web applications.";
  }

  if (includesAny(q, ["node.js", "node js", "node"])) {
    return "Node.js is a JavaScript runtime that allows JavaScript to run outside the browser. It is commonly used to build backend servers and APIs.";
  }

  if (includesAny(q, ["express"])) {
    return "Express.js is a lightweight Node.js framework used to build backend APIs and web servers. It makes routing, middleware, and request handling easier.";
  }

  if (includesAny(q, ["mongodb"])) {
    return "MongoDB is a NoSQL database that stores data in flexible document format. It is commonly used with Node.js and Express in MERN stack applications.";
  }

  if (includesAny(q, ["mysql", "sql database"])) {
    return "MySQL is a relational database management system. It stores data in tables with rows and columns and uses SQL queries to insert, update, delete, and retrieve data.";
  }

  if (includesAny(q, ["sql", "structured query"])) {
    return "SQL stands for Structured Query Language. It is used to work with relational databases by writing queries to create tables, insert data, update records, delete records, and retrieve information.";
  }

  if (includesAny(q, ["html"])) {
    return "HTML stands for HyperText Markup Language. It is used to structure web pages using elements like headings, paragraphs, links, images, forms, and buttons.";
  }

  if (includesAny(q, ["css"])) {
    return "CSS stands for Cascading Style Sheets. It is used to style web pages by controlling layout, colors, fonts, spacing, responsiveness, and animations.";
  }

  if (includesAny(q, ["javascript", "js"])) {
    return "JavaScript is a programming language used to make web pages interactive. It is used in frontend development with React and also in backend development with Node.js.";
  }

  if (includesAny(q, ["git", "github"])) {
    return "Git is a version control system used to track code changes. GitHub is a platform where developers store, share, and collaborate on Git repositories.";
  }

  if (includesAny(q, ["docker"])) {
    return "Docker is a platform used to package an application with all its dependencies into a container. This helps the application run consistently on different systems.";
  }

  if (includesAny(q, ["database indexing", "indexing"])) {
    return "Database indexing is used to speed up search queries. An index works like a shortcut that helps the database find records faster without scanning the entire table.";
  }

  if (includesAny(q, ["load balancer"])) {
    return "A load balancer distributes incoming traffic across multiple servers. It helps improve performance, availability, and reliability of an application.";
  }

  if (includesAny(q, ["cache", "caching"])) {
    return "Caching means storing frequently used data temporarily so it can be accessed faster. It reduces database load and improves application response time.";
  }

  if (includesAny(q, ["array"])) {
    return "An array is a data structure that stores elements in continuous memory locations. It allows fast access using index values.";
  }

  if (includesAny(q, ["linked list"])) {
    return "A linked list is a data structure where each node stores data and a reference to the next node. Unlike arrays, linked lists do not need continuous memory.";
  }

  if (includesAny(q, ["stack"])) {
    return "A stack is a linear data structure that follows LIFO, which means Last In First Out. The last element inserted is removed first.";
  }

  if (includesAny(q, ["queue"])) {
    return "A queue is a linear data structure that follows FIFO, which means First In First Out. The first element inserted is removed first.";
  }

  return null;
}

function directGeneralAnswer(question) {
  const q = question.toLowerCase();
  const { currentDate, currentTime } = getCurrentContext();

  if (
    includesAny(q, [
      "today date",
      "today's date",
      "current date",
      "what is the date",
      "what day is today",
    ])
  ) {
    return `Today's date is ${currentDate}.`;
  }

  if (includesAny(q, ["current time", "what time", "time now"])) {
    return `The current time is ${currentTime}.`;
  }

  if (includesAny(q, ["capital of india"])) {
    return "The capital of India is New Delhi.";
  }

  if (includesAny(q, ["capital of france"])) {
    return "The capital of France is Paris.";
  }

  if (includesAny(q, ["what is ai", "artificial intelligence"])) {
    return "Artificial Intelligence is a field of computer science where machines are designed to perform tasks that usually require human intelligence, such as understanding language, recognizing images, solving problems, and making decisions.";
  }

  if (includesAny(q, ["machine learning", "what is ml"])) {
    return "Machine learning is a part of artificial intelligence where computers learn patterns from data and make predictions or decisions without being explicitly programmed for every rule.";
  }

  if (includesAny(q, ["llm", "large language model"])) {
    return "An LLM, or Large Language Model, is an AI model trained on large amounts of text data. It can understand and generate human-like text, answer questions, summarize content, and help with coding or writing.";
  }

  return null;
}

function directAnswer(question) {
  return (
    directProfileAnswer(question) ||
    directProjectAnswer(question) ||
    directTechAnswer(question) ||
    directGeneralAnswer(question)
  );
}

function finalBackupAnswer(question) {
  return "I can answer profile, interview, project, and common technical questions directly. For very broad or live general questions, I need Gemini to be available. Please try asking in a simpler way, or ask about Prasanna, projects, skills, Java, Spring Boot, React, APIs, SQL, or DSA.";
}

async function getAvailableModel() {
  if (cachedModel) return cachedModel;

  const apiKey = process.env.GEMINI_API_KEY;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error?.message || "Could not list Gemini models");
  }

  const availableModels = (data.models || [])
    .filter((model) =>
      model.supportedGenerationMethods?.includes("generateContent")
    )
    .map((model) => model.name.replace("models/", ""));

  console.log("Available Gemini models:", availableModels);

  const preferred =
    availableModels.find((model) => model.includes("gemini-2.5-flash")) ||
    availableModels.find((model) => model.includes("gemini-3.5-flash")) ||
    availableModels.find(
      (model) =>
        model.includes("gemini") &&
        !model.includes("embedding") &&
        !model.includes("image") &&
        !model.includes("tts")
    );

  if (!preferred) {
    throw new Error("No working Gemini text model found for this API key.");
  }

  cachedModel = preferred;
  console.log("Selected Gemini model:", cachedModel);

  return cachedModel;
}

async function generateGeminiAnswer(question) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY in .env.local");
  }

  const { currentDate, currentTime } = getCurrentContext();

  const ai = new GoogleGenAI({
    apiKey,
  });

  const model = await getAvailableModel();

  const response = await ai.models.generateContent({
    model,
    contents: `
Current date: ${currentDate}
Current time: ${currentTime}

User question:
${question}
`,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.4,
      maxOutputTokens: 350,
    },
  });

  const answer = extractAnswer(response);

  if (!answer) {
    throw new Error("AskAura generated empty answer.");
  }

  return answer;
}

app.get("/", (req, res) => {
  res.send("AskAura backend is running");
});

app.get("/api/chat", (req, res) => {
  res.json({
    error: "Only POST method is allowed",
  });
});

app.post("/api/chat", async (req, res) => {
  const question = String(req.body?.question || "").trim();

  if (!question) {
    return res.status(400).json({
      error: "Question is required",
    });
  }

  const localAnswer = directAnswer(question);

  if (localAnswer) {
    return res.json({
      answer: localAnswer,
    });
  }

  try {
    const answer = await generateGeminiAnswer(question);

    return res.json({
      answer,
    });
  } catch (error) {
    console.log("Gemini failed:", cleanError(error));

    return res.json({
      answer: finalBackupAnswer(question),
    });
  }
});

app.listen(PORT, () => {
  console.log(`AskAura backend running at http://localhost:${PORT}`);
});