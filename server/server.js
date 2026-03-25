// ─────────────────────────────────────────────────────────────────────────────
//  server.js  –  Express entry point for the Campus Support Chatbot
// ─────────────────────────────────────────────────────────────────────────────

require("dotenv").config();

const express   = require("express");
const cors      = require("cors");
const mongoose  = require("mongoose");
const chatRoutes = require("./routes/chat");

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────

// Allow requests from the React dev server (and production origin)
app.use(
  cors({
    origin: [
      process.env.CLIENT_URL || "http://localhost:3000",
      "http://localhost:3000",
    ],
    methods: ["GET", "POST", "DELETE"],
    allowedHeaders: ["Content-Type"],
  })
);

// Parse incoming JSON bodies
app.use(express.json());

// Request logger (lightweight — no extra dependency)
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}]  ${req.method}  ${req.originalUrl}`);
  next();
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/chat", chatRoutes);

// Health-check so you can quickly verify the server is alive
app.get("/health", (_req, res) =>
  res.json({ status: "ok", timestamp: new Date().toISOString() })
);

// 404 catch-all
app.use((_req, res) => res.status(404).json({ error: "Route not found." }));

// ── MongoDB connection → then start listening ─────────────────────────────────
const startServer = async () => {
  try {
    const mongoUri = process.env.MONGO_URI.replace("localhost", "127.0.0.1");
    // Explicitly enforce IPv4 (family: 4) to ensure no ::1 resolution issues
    await mongoose.connect(mongoUri, {
      family: 4
    });
    console.log("✅  MongoDB connected:", mongoUri);

    app.listen(PORT, () => {
      console.log(`🚀  Server running on http://localhost:${PORT}`);
      console.log(`    Health check → http://localhost:${PORT}/health`);
    });
  } catch (err) {
    console.error("❌  MongoDB connection failed:", err.message);
    process.exit(1);
  }
};

startServer();
