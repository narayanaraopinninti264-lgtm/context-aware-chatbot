# 🎓 Campus Support Chatbot — Context-Aware MERN Application

A full-stack customer support chatbot that demonstrates **Short-Term Memory** using a MongoDB-backed session model. Built with MongoDB, Express, React, and Node.js.

---

## 📁 Folder Structure

```
campus-support-chatbot/
├── client/                          # React frontend
│   ├── public/
│   │   └── index.html               # Tailwind CDN + custom animations
│   └── src/
│       ├── components/
│       │   └── ChatWindow.js        # Core chat UI component
│       ├── App.js                   # Session UUID management
│       └── index.js                 # React DOM entry
│
├── server/                          # Express + Node backend
│   ├── models/
│   │   └── Conversation.js          # Mongoose schema (session, messages, metadata)
│   ├── routes/
│   │   └── chat.js                  # POST /api/chat, GET history, DELETE session
│   ├── utils/
│   │   └── aiController.js          # Simulated LLM — intent detection + contextual reply
│   ├── server.js                    # Express entry point, CORS, MongoDB connect
│   └── .env                         # Environment variables
│
└── README.md
```

---

## 🧠 How Session Persistence Works

| Mechanism | How it's used |
|---|---|
| **`localStorage`** | The React `App.js` generates a UUID on first visit and stores it as `campus_chatbot_session_id`. On every subsequent page refresh, the same UUID is read back — no new session is created. |
| **MongoDB** | The server stores the full message history and extracted metadata (intent, orderId) in a `Conversation` document keyed by `sessionId`. |
| **History Restore** | When `ChatWindow` mounts, it calls `GET /api/chat/:sessionId/history` and re-renders all past messages from the database. |
| **Context Window** | Each AI call receives the **last 5 messages** from the DB (configurable via `CONTEXT_WINDOW` in `routes/chat.js`), so the bot never sees the full history but retains recent context. |

---

## ⚙️ Prerequisites

- Node.js ≥ 18
- MongoDB running locally (default: `mongodb://localhost:27017`)  
  _Or use a free [MongoDB Atlas](https://www.mongodb.com/atlas) connection string in `.env`_
- npm ≥ 9

---

## 🚀 Setup & Run

### 1. Clone / Download the project

```bash
# If using git
git clone <your-repo-url>
cd campus-support-chatbot
```

### 2. Start MongoDB locally

```bash
# macOS (Homebrew)
brew services start mongodb-community

# Windows — run mongod in a terminal
mongod

# Or use MongoDB Atlas — paste your URI into server/.env
```

### 3. Install & run the backend

```bash
cd server
npm install
npm run dev          # nodemon — auto-restarts on file changes
```

Server starts at **http://localhost:5000**  
Health check: http://localhost:5000/health

### 4. Install & run the frontend (new terminal)

```bash
cd client
npm install
npm start            # React dev server with proxy to :5000
```

App opens at **http://localhost:3000**

---

## ✅ API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/chat/:sessionId/history` | Restore full conversation on page load |
| `POST` | `/api/chat` | Send a message, get a context-aware reply |
| `DELETE` | `/api/chat/:sessionId` | Clear session (New Chat button) |

**POST body:**
```json
{
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Where is my order?"
}
```

---

## 🧪 Test Cases — Demonstrating Context Memory

These three scenarios are specifically designed to show that the bot **remembers information** across multiple turns.

---

### 🔵 Test Case 1: Order ID Memory

**Goal:** User mentions an order ID early in the conversation; the bot references it in a later, vague follow-up question.

| Turn | You say | Bot should reply |
|------|---------|-----------------|
| 1 | `Hello!` | General greeting |
| 2 | `I need help tracking my order ORD-5523` | Bot confirms it found **ORD-5523** and stores it in metadata |
| 3 | `Where is it?` | Bot replies referencing **ORD-5523** without you mentioning it again (e.g., _"I can see you're asking about your order **ORD-5523** that you mentioned earlier…"_) |

**What to verify in MongoDB:**
```js
db.conversations.findOne({})
// metadata.orderId should be "ORD-5523"
// metadata.intent should be "order_tracking"
```

---

### 🔴 Test Case 2: Complaint + Order Linkage

**Goal:** User raises a complaint about a previously mentioned order.

| Turn | You say | Bot should reply |
|------|---------|-----------------|
| 1 | `My order ORD-8821 was supposed to arrive yesterday` | Bot tracks **ORD-8821** |
| 2 | `There's a problem — it still hasn't arrived` | Bot replies referencing **ORD-8821** in the complaint response |
| 3 | `I want a refund` | Bot initiates refund for **ORD-8821** without asking again |

**What to verify in MongoDB:**
```js
// metadata.orderId   = "ORD-8821"
// metadata.intent    = "refund"
// metadata.problemType = "late_delivery"
```

---

### 🟢 Test Case 3: Page Refresh — Session Persistence

**Goal:** Verify that the conversation history survives a browser refresh.

| Step | Action | Expected result |
|------|--------|----------------|
| 1 | Have a multi-turn conversation (send 4-5 messages) | Normal chat |
| 2 | Hard-refresh the browser (`Ctrl+R` / `Cmd+R`) | All past messages re-appear |
| 3 | Continue chatting | Bot still knows the order ID / intent from before the refresh |

**What to verify:**
- `localStorage.getItem("campus_chatbot_session_id")` — same UUID before and after refresh
- Network tab shows `GET /api/chat/<uuid>/history` returning `200` with all messages

---

## 🔧 Configuration

Edit `server/.env` to change defaults:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/campus_chatbot
CLIENT_URL=http://localhost:3000
```

Edit `server/routes/chat.js` to change the context window size:

```js
const CONTEXT_WINDOW = 5;   // increase to 10 for deeper memory
```

---

## 📦 Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Tailwind CSS (CDN) |
| Backend | Node.js, Express 4 |
| Database | MongoDB with Mongoose ODM |
| Session ID | `uuid` v4 via npm |
| Dev tooling | nodemon |
