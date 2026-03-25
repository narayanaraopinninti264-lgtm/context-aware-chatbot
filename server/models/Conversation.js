const mongoose = require("mongoose");

// ── Sub-schema: a single chat message ─────────────────────────────────────
const MessageSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      enum: ["user", "bot"],
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false } // no separate _id per message; keeps payload lean
);

// ── Sub-schema: session-level metadata extracted by the AI controller ──────
const MetadataSchema = new mongoose.Schema(
  {
    intent: {
      // e.g. "order_tracking", "complaint", "general_inquiry"
      type: String,
      default: "general_inquiry",
    },
    orderId: {
      // extracted order reference, persisted across turns
      type: String,
      default: null,
    },
    problemType: {
      // e.g. "late_delivery", "wrong_item", "refund"
      type: String,
      default: null,
    },
    resolvedAt: {
      // set when the bot marks the issue resolved
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

// ── Root schema: one document per browser session ──────────────────────────
const ConversationSchema = new mongoose.Schema(
  {
    sessionId: {
      // UUID generated client-side, stored in localStorage
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    messages: {
      type: [MessageSchema],
      default: [],
    },
    metadata: {
      type: MetadataSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true, // adds createdAt & updatedAt automatically
  }
);

module.exports = mongoose.model("Conversation", ConversationSchema);
