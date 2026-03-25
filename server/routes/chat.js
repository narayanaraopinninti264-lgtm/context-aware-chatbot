// ─────────────────────────────────────────────────────────────────────────────
//  routes/chat.js
//  POST /api/chat  – core endpoint driving all chatbot interactions
//  GET  /api/chat/:sessionId/history  – fetch full conversation on page load
// ─────────────────────────────────────────────────────────────────────────────

const express        = require("express");
const router         = express.Router();
const Conversation   = require("../models/Conversation");
const { generateBotReply } = require("../utils/aiController");

// ── Constants ─────────────────────────────────────────────────────────────────
const CONTEXT_WINDOW = 5; // how many recent messages the AI "sees"

// ─────────────────────────────────────────────────────────────────────────────
//  GET /api/chat/:sessionId/history
//  Called on page load to restore the full conversation for a returning session.
// ─────────────────────────────────────────────────────────────────────────────
router.get("/:sessionId/history", async (req, res) => {
  try {
    const { sessionId } = req.params;

    const conversation = await Conversation.findOne({ sessionId });

    if (!conversation) {
      // First visit — nothing to restore yet
      return res.status(200).json({ messages: [], metadata: {} });
    }

    return res.status(200).json({
      messages: conversation.messages,
      metadata: conversation.metadata,
    });
  } catch (error) {
    console.error("[GET /history] Error:", error.message);
    return res.status(500).json({ error: "Failed to retrieve conversation history." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  POST /api/chat
//  Body: { sessionId: string, message: string }
//  1. Look up (or create) a Conversation document by sessionId
//  2. Slice the last CONTEXT_WINDOW messages as context for the AI
//  3. Generate a bot reply with intent detection
//  4. Persist both the user message and the bot reply to MongoDB
//  5. Return the bot reply + updated metadata to the client
// ─────────────────────────────────────────────────────────────────────────────
router.post("/", async (req, res) => {
  try {
    const { sessionId, message } = req.body;

    // ── Validation ────────────────────────────────────────────────────────────
    if (!sessionId || typeof sessionId !== "string") {
      return res.status(400).json({ error: "A valid sessionId is required." });
    }
    if (!message || typeof message !== "string" || message.trim() === "") {
      return res.status(400).json({ error: "Message cannot be empty." });
    }

    // ── 1. Find or create the session document ────────────────────────────────
    let conversation = await Conversation.findOne({ sessionId });

    if (!conversation) {
      console.log(`[POST /chat] New session started: ${sessionId}`);
      conversation = new Conversation({ sessionId, messages: [], metadata: {} });
    }

    // ── 2. Retrieve the last N messages as the context window ─────────────────
    const recentMessages = conversation.messages.slice(-CONTEXT_WINDOW);

    // ── 3. Generate bot reply (intent detection + contextual memory) ──────────
    const { reply, updatedMetadata } = generateBotReply(
      message.trim(),
      recentMessages,
      conversation.metadata
    );

    // ── 4. Build message objects ───────────────────────────────────────────────
    const userMessage = {
      sender:    "user",
      text:      message.trim(),
      timestamp: new Date(),
    };
    const botMessage = {
      sender:    "bot",
      text:      reply,
      timestamp: new Date(),
    };

    // ── 5. Push messages & update metadata, then persist ──────────────────────
    conversation.messages.push(userMessage, botMessage);
    conversation.metadata = updatedMetadata;
    await conversation.save();

    // ── 6. Respond to the client ───────────────────────────────────────────────
    return res.status(200).json({
      reply,
      metadata: updatedMetadata,
      messageCount: conversation.messages.length,
    });
  } catch (error) {
    console.error("[POST /chat] Error:", error.message);
    return res.status(500).json({ error: "An internal server error occurred. Please try again." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  DELETE /api/chat/:sessionId
//  Clears a session (useful for "New Chat" button on the frontend)
// ─────────────────────────────────────────────────────────────────────────────
router.delete("/:sessionId", async (req, res) => {
  try {
    await Conversation.findOneAndDelete({ sessionId: req.params.sessionId });
    return res.status(200).json({ message: "Session cleared successfully." });
  } catch (error) {
    console.error("[DELETE /chat] Error:", error.message);
    return res.status(500).json({ error: "Failed to clear session." });
  }
});

module.exports = router;
