# QueryTalk AI — Natural Language to SQL Agent

QueryTalk AI is a full-stack web application that allows users to ask questions about their data in plain English and receive generated SQL queries, friendly plain-English explanations, actual query results, and auto-suggested interactive charts. Users can bring their own data by uploading a CSV or SQLite database file, or experiment using the built-in sample e-commerce dataset.

## Core Features

- **Bring-Your-Own-Data**: Instantly upload CSV files or SQLite database files (`.db`/`.sqlite`). CSV files are parsed and ingested into a local SQLite database with automatic column type inference (text/number/date).
- **Interactive Schema Inspector**: View active database tables, column names, column data types, and preview up to 3 sample rows per table.
- **Explain-Before-Execute**: Inspect the Gemini-generated SQL statement and its plain-English explanation side-by-side. Execute or manually edit the query before running it on the database.
- **Safety & Guardrails Layer**: Strict regex guardrails reject dangerous queries (INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, etc.). Missing LIMIT clauses are auto-appended (default 100). Safe execution timers abort slow queries (5-second timeout).
- **Gemini Auto-Correction**: If a SQL query fails during execution, the database error is fed back into Gemini once to attempt automatic query correction with a detailed visual explanation of the correction.
- **Conversational Refinement**: Ask follow-up questions (e.g., "show only products under Apparel") where previous conversation turns are used as context for refining queries.
- **Auto Chart Visualization**: Renders data using Recharts on the frontend as responsive bar, line, or pie charts based on Gemini's structural auto-suggestions.
- **Favorites & Saved Queries**: "Star" queries to save them in your favorites list for immediate recall.

## Tech Stack

- **Frontend**: React (Vite), Tailwind CSS, Lucide Icons, Recharts, PapaParse
- **Backend**: Node.js, Express, SQLite3, Multer, Google GenAI SDK (`@google/genai`)
- **LLM**: Gemini 3.5 Flash via official Google GenAI SDK

---
# 📸 Application Screenshots
## 🏠 Home Page

Start by selecting a sample e-commerce database or uploading your own CSV/SQLite file. QueryTalk AI provides suggested natural language queries to help users get started quickly.

<img width="1919" height="1003" alt="Screenshot 2026-08-03 160938" src="https://github.com/user-attachments/assets/55e5e7bd-e6a5-4356-b7f1-1a7cca274864" />

---

## 💬 Natural Language to SQL

Ask questions in plain English and let QueryTalk AI generate optimized SQL queries with clear explanations before execution.

<img width="1903" height="1007" alt="Screenshot 2026-08-03 161022" src="https://github.com/user-attachments/assets/bc3b85bc-69ea-4087-8a09-596763c5e935" />

---

## 📊 Query Results

View generated SQL, plain-English explanations, and structured query results in an interactive table with export support.

<img width="1428" height="1003" alt="Screenshot 2026-08-03 161045" src="https://github.com/user-attachments/assets/4740aadb-87a5-46d2-ac79-0f196f6ccd68" />

---

## 📈 AI Chart Visualization

Automatically visualize query results using intelligent chart suggestions, including bar, line, and pie charts for easier data analysis.

<img width="1428" height="999" alt="Screenshot 2026-08-03 161116" src="https://github.com/user-attachments/assets/761cd685-54f5-4a32-bb11-acdc60178c23" />


---
## Local Setup Instructions

Follow these steps to run the application locally on your computer.

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- A Gemini API Key from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone & Configure Environment Variables

Create a `.env` file in the root directory and add your Gemini API Key:

```env
GEMINI_API_KEY="your-gemini-api-key-here"
```

### 2. Install Dependencies

In the root directory, run:

```bash
npm install
```

This installs all packages for both the backend (Express server) and the frontend (Vite React application).

### 3. Run the Development Server

Start the full-stack server in development mode:

```bash
npm run dev
```

This runs `tsx server.ts` which boots the Express backend on port `3000` and configures the Vite middleware to bundle and serve the React frontend on the same port.

Open **`http://localhost:3000`** in your browser to start using QueryTalk AI!

### 4. Production Build & Execution

To compile and pack the application for production deployment:

```bash
# 1. Build the production assets and bundle the server using esbuild
npm run build

# 2. Start the production build using node
npm run start
```

This compiles the static React app into the `dist/` folder and compiles the custom `server.ts` file into a bundled, single-file CommonJS server at `dist/server.cjs` for cold-start performance and standalone deployment.
