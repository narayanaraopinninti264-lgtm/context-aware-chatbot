// ─────────────────────────────────────────────────────────────────────────────
//  utils/aiController.js
//  Simulated LLM that understands intent and remembers context across turns.
// ─────────────────────────────────────────────────────────────────────────────

// ── Keyword maps ──────────────────────────────────────────────────────────────
const ORDER_KEYWORDS    = ["order", "tracking", "shipment", "delivery", "package", "parcel"];
const PROBLEM_KEYWORDS  = ["problem", "issue", "broken", "damaged", "wrong", "missing",
                           "not working", "complaint", "help", "error", "failed"];
const REFUND_KEYWORDS   = ["refund", "return", "money back", "cancel", "chargeback"];
const GREETING_KEYWORDS = ["hi", "hello", "hey", "good morning", "good evening", "greetings"];
const THANKS_KEYWORDS   = ["thank", "thanks", "thank you", "thx", "appreciate"];

// ── Utility helpers ───────────────────────────────────────────────────────────

/** Returns true if any keyword appears in the lowercased text */
const contains = (text, keywords) =>
  keywords.some((kw) => text.toLowerCase().includes(kw));

/**
 * Extracts an order ID from text.
 * Matches patterns like ORD-1234, #12345, ORDER123, or standalone 4-8 digit numbers.
 */
const extractOrderId = (text) => {
  const patterns = [
    /\b(ORD[-#]?\d{4,10})\b/i,   // ORD-1234 / ORD#1234
    /\border\s*#?\s*(\d{4,10})\b/i, // order 12345
    /\b#(\d{4,10})\b/,             // #12345
    /\b(\d{5,10})\b/,              // raw number fallback
  ];
  for (const re of patterns) {
    const match = text.match(re);
    if (match) return match[1].toUpperCase();
  }
  return null;
};

/**
 * Derives intent from the current user message.
 * Returns one of: "order_tracking" | "complaint" | "refund" | "greeting" | "general_inquiry"
 */
const detectIntent = (text) => {
  if (contains(text, GREETING_KEYWORDS)) return "greeting";
  if (contains(text, REFUND_KEYWORDS))   return "refund";
  if (contains(text, PROBLEM_KEYWORDS))  return "complaint";
  if (contains(text, ORDER_KEYWORDS))    return "order_tracking";
  return "general_inquiry";
};

// ── Response templates ────────────────────────────────────────────────────────

const RESPONSES = {
  greeting: [
    "Hello! 👋 Welcome to Campus Support. How can I assist you today?",
    "Hi there! I'm your Campus Support assistant. What can I help you with?",
  ],

  order_tracking: (orderId, isRemembered) => {
    if (isRemembered) {
      return `I can see you're asking about your order **${orderId}** that you mentioned earlier. Let me pull up the latest status — it's currently *In Transit* and expected to arrive within 2 business days. Is there anything specific about this shipment you'd like to know?`;
    }
    if (orderId) {
      return `Got it! I've located order **${orderId}**. 📦 It's currently *In Transit* and should arrive within 2 business days. I'll keep this order ID in mind for the rest of our conversation — feel free to ask follow-up questions!`;
    }
    return "I'd be happy to help track your order! Could you please share your **Order ID**? It usually looks like ORD-12345 or a similar format.";
  },

  complaint: (orderId, problemType) => {
    const orderRef = orderId ? ` regarding order **${orderId}**` : "";
    const base = `I'm really sorry to hear you're experiencing an issue${orderRef}. 😟`;
    if (problemType === "late_delivery") {
      return `${base} Delivery delays can be frustrating. I've flagged this as a priority and our logistics team will reach out within 24 hours. Would you like to also raise a formal complaint ticket?`;
    }
    return `${base} I want to make sure this gets resolved quickly for you. Could you describe the problem in a bit more detail so I can route it to the right team?`;
  },

  refund: (orderId) => {
    const orderRef = orderId ? ` for order **${orderId}**` : "";
    return `I understand you'd like a refund${orderRef}. Our refund policy allows returns within 30 days of delivery. I'll initiate the refund process — you should receive a confirmation email within 1 hour. Is there anything else I can help you with?`;
  },

  thanks: [
    "You're welcome! 😊 Feel free to reach out anytime. Is there anything else I can help you with?",
    "Happy to help! Don't hesitate to come back if you need anything.",
  ],

  general_inquiry: [
    "That's a great question! Our support team is available 24/7. Could you give me a bit more detail so I can point you in the right direction?",
    "I'd be glad to help with that. Could you elaborate a bit more so I can provide the most accurate information?",
    "Thanks for reaching out! Let me see how I can best assist you — could you share a few more details?",
  ],
};

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ── Main exported function ────────────────────────────────────────────────────

/**
 * generateBotReply
 *
 * @param {string}   userText       - The latest message from the user
 * @param {object[]} recentMessages - Last N messages from DB (for context window)
 * @param {object}   metadata       - Current session metadata from MongoDB
 *
 * @returns {{ reply: string, updatedMetadata: object }}
 */
const generateBotReply = (userText, recentMessages = [], metadata = {}) => {
  const text = userText.trim();

  // ── 1. Detect intent from current message ──────────────────────────────────
  const currentIntent = detectIntent(text);

  // ── 2. Extract any Order ID in the current message ─────────────────────────
  const freshOrderId = extractOrderId(text);

  // ── 3. Build updated metadata (merge with existing session state) ──────────
  const updatedMetadata = {
    intent:      currentIntent !== "general_inquiry" ? currentIntent : (metadata.intent || "general_inquiry"),
    orderId:     freshOrderId || metadata.orderId || null,   // ← remembered across turns
    problemType: metadata.problemType || null,
    resolvedAt:  metadata.resolvedAt  || null,
  };

  // Detect sub-problem type
  if (currentIntent === "complaint") {
    if (text.toLowerCase().includes("late") || text.toLowerCase().includes("delay")) {
      updatedMetadata.problemType = "late_delivery";
    } else if (text.toLowerCase().includes("wrong") || text.toLowerCase().includes("incorrect")) {
      updatedMetadata.problemType = "wrong_item";
    } else if (text.toLowerCase().includes("damage") || text.toLowerCase().includes("broken")) {
      updatedMetadata.problemType = "damaged_item";
    }
  }

  // ── 4. Check if the user is referencing a previously established order ─────
  //       e.g. "Where is it?" / "What's the status?" — no new order ID but one in memory
  const isContextualOrderRef =
    !freshOrderId &&
    updatedMetadata.orderId &&
    (text.toLowerCase().includes("it") ||
      text.toLowerCase().includes("status") ||
      text.toLowerCase().includes("where") ||
      text.toLowerCase().includes("update") ||
      contains(text, ORDER_KEYWORDS));

  // ── 5. Generate the reply ──────────────────────────────────────────────────
  let reply;

  if (contains(text, THANKS_KEYWORDS)) {
    reply = pickRandom(RESPONSES.thanks);
  } else if (currentIntent === "greeting") {
    reply = pickRandom(RESPONSES.greeting);
  } else if (currentIntent === "refund") {
    reply = RESPONSES.refund(updatedMetadata.orderId);
  } else if (currentIntent === "complaint") {
    reply = RESPONSES.complaint(updatedMetadata.orderId, updatedMetadata.problemType);
  } else if (currentIntent === "order_tracking" || isContextualOrderRef) {
    reply = RESPONSES.order_tracking(
      updatedMetadata.orderId,
      isContextualOrderRef // tells template "this is a remembered order"
    );
  } else {
    // ── Contextual fallback: if we already know the order, reference it ──────
    if (updatedMetadata.orderId) {
      reply = `I see you have an open case related to order **${updatedMetadata.orderId}**. ${pickRandom(RESPONSES.general_inquiry)}`;
    } else {
      reply = pickRandom(RESPONSES.general_inquiry);
    }
  }

  return { reply, updatedMetadata };
};

module.exports = { generateBotReply };
