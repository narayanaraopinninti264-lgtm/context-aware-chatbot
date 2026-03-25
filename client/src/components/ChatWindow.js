// ─────────────────────────────────────────────────────────────────────────────
//  src/components/ChatWindow.js
//  Core chat UI: loads history on mount, sends messages, shows typing indicator
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useRef, useCallback } from "react";

// ── Small helper components ───────────────────────────────────────────────────

const TypingIndicator = () => (
  <div className="flex items-end gap-2 msg-animate">
    <BotAvatar />
    <div className="flex items-center gap-1 bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-bl-sm shadow-sm">
      <span className="typing-dot w-2 h-2 rounded-full bg-brand-500 inline-block" />
      <span className="typing-dot w-2 h-2 rounded-full bg-brand-500 inline-block" />
      <span className="typing-dot w-2 h-2 rounded-full bg-brand-500 inline-block" />
    </div>
  </div>
);

const BotAvatar = () => (
  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow">
    <span className="text-white text-xs font-bold">CS</span>
  </div>
);

const UserAvatar = () => (
  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center shadow">
    <span className="text-white text-xs font-bold">You</span>
  </div>
);

const IntentBadge = ({ intent }) => {
  const map = {
    order_tracking: { label: "📦 Order Tracking",  color: "bg-blue-100 text-blue-700"   },
    complaint:      { label: "⚠️ Complaint",        color: "bg-red-100 text-red-700"     },
    refund:         { label: "💳 Refund",            color: "bg-yellow-100 text-yellow-700" },
    greeting:       { label: "👋 Greeting",          color: "bg-green-100 text-green-700" },
    general_inquiry:{ label: "💬 General Inquiry",  color: "bg-slate-100 text-slate-600" },
  };
  const cfg = map[intent] || map.general_inquiry;
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${cfg.color}`}>
      {cfg.label}
    </span>
  );
};

// ── Format timestamp ──────────────────────────────────────────────────────────
const formatTime = (ts) =>
  new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// ── Main component ────────────────────────────────────────────────────────────

const ChatWindow = ({ sessionId, onNewChat }) => {
  const [messages,  setMessages]  = useState([]);
  const [inputText, setInputText] = useState("");
  const [isTyping,  setIsTyping]  = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [metadata,  setMetadata]  = useState({});
  const [error,     setError]     = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef       = useRef(null);

  // ── Auto-scroll to bottom whenever messages change ───────────────────────
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, isTyping, scrollToBottom]);

  // ── Load conversation history on mount ───────────────────────────────────
  useEffect(() => {
    if (!sessionId) return;

    const loadHistory = async () => {
      setIsLoading(true);
      try {
        const res  = await fetch(`/api/chat/${sessionId}/history`);
        const data = await res.json();

        if (!res.ok) throw new Error(data.error || "Failed to load history");

        setMessages(data.messages || []);
        setMetadata(data.metadata || {});
      } catch (err) {
        console.error("History load error:", err);
        // Non-fatal: start fresh if history can't be loaded
        setMessages([]);
      } finally {
        setIsLoading(false);
        inputRef.current?.focus();
      }
    };

    loadHistory();
  }, [sessionId]);

  // ── Send a message ────────────────────────────────────────────────────────
  const sendMessage = async () => {
    const text = inputText.trim();
    if (!text || isTyping) return;

    setError(null);
    setInputText("");

    // Optimistically render the user's message immediately
    const optimisticUser = { sender: "user", text, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, optimisticUser]);
    setIsTyping(true);

    try {
      const res  = await fetch("/api/chat", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ sessionId, message: text }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Server error");

      const botMsg = {
        sender:    "bot",
        text:      data.reply,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, botMsg]);
      setMetadata(data.metadata || {});
    } catch (err) {
      console.error("Send error:", err);
      setError("Oops! Couldn't reach the server. Is it running?");
      // Remove the optimistic message on failure
      setMessages((prev) => prev.slice(0, -1));
      setInputText(text); // restore input
    } finally {
      setIsTyping(false);
      inputRef.current?.focus();
    }
  };

  // ── Handle Enter key ──────────────────────────────────────────────────────
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // ── New Chat (clears session) ─────────────────────────────────────────────
  const handleNewChat = async () => {
    try {
      await fetch(`/api/chat/${sessionId}`, { method: "DELETE" });
    } catch (_) { /* best-effort */ }
    onNewChat();
  };

  // ─────────────────────────────────────────────────────────────────────────
  //  Render
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full max-h-[100dvh] bg-white rounded-2xl shadow-2xl overflow-hidden">

      {/* ── Header ── */}
      <header className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-brand-600 to-brand-700 text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
            <span className="text-lg">🎓</span>
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight">Campus Support Bot</h1>
            <p className="text-white/70 text-xs">Context-Aware Assistant</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {metadata.intent && <IntentBadge intent={metadata.intent} />}
          {metadata.orderId && (
            <span className="text-xs bg-white/20 px-2 py-1 rounded-full font-mono">
              #{metadata.orderId}
            </span>
          )}
          <button
            onClick={handleNewChat}
            className="text-white/80 hover:text-white text-xs border border-white/30 hover:border-white/60 px-3 py-1.5 rounded-lg transition-all"
            title="Start a new chat"
          >
            New Chat
          </button>
        </div>
      </header>

      {/* ── Messages area ── */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 chat-scroll bg-slate-50">

        {isLoading ? (
          <div className="flex items-center justify-center h-full text-slate-400 text-sm gap-2">
            <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
            Restoring your session…
          </div>
        ) : messages.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center h-full text-center gap-4 py-10">
            <div className="w-16 h-16 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center text-3xl">
              💬
            </div>
            <div>
              <p className="font-semibold text-slate-700">How can I help you today?</p>
              <p className="text-slate-400 text-sm mt-1">Try: "I have a problem with order ORD-8821"</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 mt-2">
              {["Track my order", "I have a complaint", "Request a refund", "Hello!"].map((s) => (
                <button
                  key={s}
                  onClick={() => { setInputText(s); inputRef.current?.focus(); }}
                  className="text-xs px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-600 hover:border-brand-400 hover:text-brand-600 transition-all shadow-sm"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-end gap-2 msg-animate ${
                msg.sender === "user" ? "flex-row-reverse" : "flex-row"
              }`}
            >
              {msg.sender === "bot" ? <BotAvatar /> : <UserAvatar />}

              <div
                className={`max-w-[75%] px-4 py-3 rounded-2xl shadow-sm text-sm leading-relaxed ${
                  msg.sender === "user"
                    ? "bg-brand-600 text-white rounded-br-sm"
                    : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                }`}
              >
                {/* Render **bold** markdown subset */}
                <span
                  dangerouslySetInnerHTML={{
                    __html: msg.text
                      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
                      .replace(/\*(.*?)\*/g,     "<em>$1</em>")
                      .replace(/\n/g,            "<br/>"),
                  }}
                />
                <p
                  className={`text-[10px] mt-1.5 ${
                    msg.sender === "user" ? "text-white/60 text-right" : "text-slate-400"
                  }`}
                >
                  {formatTime(msg.timestamp)}
                </p>
              </div>
            </div>
          ))
        )}

        {isTyping && <TypingIndicator />}
        <div ref={messagesEndRef} />
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-red-600 text-xs text-center">
          {error}
        </div>
      )}

      {/* ── Input area ── */}
      <div className="px-4 py-3 bg-white border-t border-slate-100">
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100 transition-all">
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message… (Enter to send)"
            className="flex-1 bg-transparent text-sm text-slate-800 placeholder-slate-400 outline-none"
            disabled={isLoading}
          />
          <button
            onClick={sendMessage}
            disabled={!inputText.trim() || isTyping || isLoading}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-brand-600 text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-brand-700 active:scale-95 transition-all"
            title="Send (Enter)"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z"/>
            </svg>
          </button>
        </div>
        <p className="text-center text-[10px] text-slate-300 mt-2">
          Session: <span className="font-mono">{sessionId?.slice(0, 8)}…</span>
        </p>
      </div>
    </div>
  );
};

export default ChatWindow;
