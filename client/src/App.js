// ─────────────────────────────────────────────────────────────────────────────
//  src/App.js
//  Entry point: generates / retrieves the sessionId from localStorage and
//  renders the ChatWindow.  The session persists across page refreshes.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from "react";
import { v4 as uuidv4 } from "uuid";
import ChatWindow from "./components/ChatWindow";

const SESSION_KEY = "campus_chatbot_session_id";

function App() {
  const [sessionId, setSessionId] = useState(null);

  // ── On mount: reuse the existing session or mint a fresh UUID ─────────────
  useEffect(() => {
    let storedId = localStorage.getItem(SESSION_KEY);

    if (!storedId) {
      storedId = uuidv4();
      localStorage.setItem(SESSION_KEY, storedId);
      console.log("[App] New session created:", storedId);
    } else {
      console.log("[App] Existing session restored:", storedId);
    }

    setSessionId(storedId);
  }, []);

  // ── Called when user clicks "New Chat" ────────────────────────────────────
  const handleNewChat = () => {
    const newId = uuidv4();
    localStorage.setItem(SESSION_KEY, newId);
    setSessionId(newId);
    console.log("[App] Session reset, new ID:", newId);
  };

  // ── Wait until sessionId is ready before rendering ────────────────────────
  if (!sessionId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-brand-50 to-slate-200 flex items-center justify-center p-4">
      {/* Constrained chat container */}
      <div className="w-full max-w-lg h-[85vh] min-h-[500px]">
        <ChatWindow sessionId={sessionId} onNewChat={handleNewChat} />
      </div>
    </div>
  );
}

export default App;
