import { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Database,
  RefreshCw,
  Send,
  DatabaseZap,
  Trash2,
  FileSpreadsheet,
  Terminal,
  Play
} from "lucide-react";
import Sidebar from "./components/Sidebar";
import MessageItem from "./components/MessageItem";
import { DatabaseSchema, FavoriteQuery, Message } from "./types";

const generateId = () => Math.random().toString(36).substring(2, 11);

export default function App() {
  const [schema, setSchema] = useState<DatabaseSchema | null>(null);
  const [databaseName, setDatabaseName] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [favorites, setFavorites] = useState<FavoriteQuery[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

  // Load favorites from localStorage
  useEffect(() => {
    const savedFavs = localStorage.getItem("querytalk_favorites");
    if (savedFavs) {
      try {
        setFavorites(JSON.parse(savedFavs));
      } catch (e) {
        console.error("Failed to load favorites", e);
      }
    }

    // Auto load sample database on startup
    handleLoadSampleDb(true);
  }, []);

  // Save favorites to localStorage
  const saveFavorites = (newFavs: FavoriteQuery[]) => {
    setFavorites(newFavs);
    localStorage.setItem("querytalk_favorites", JSON.stringify(newFavs));
  };

  // 1. Initial Sample DB Loading
  const handleLoadSampleDb = async (quiet = false) => {
    if (!quiet) setIsInitializing(true);
    try {
      const response = await fetch("/api/sample-db", { method: "POST" });
      const data = await response.json();
      if (data.success) {
        setSchema(data.schema);
        setDatabaseName(data.databaseName);
        if (!quiet) {
          // Clear messages and say hello
          setMessages([
            {
              id: generateId(),
              role: "assistant",
              explanation: "I have initialized the built-in E-Commerce Database! It contains information about customers, products, orders, and order items. Ask me any question in plain English, for example: 'Show me total sales by product category.'",
              sql: "SELECT category, SUM(price * quantity) AS total_sales FROM products JOIN order_items ON products.id = order_items.product_id JOIN orders ON order_items.order_id = orders.id WHERE orders.status = 'Completed' GROUP BY category ORDER BY total_sales DESC;",
              chartSuggestion: {
                type: "bar",
                xAxis: "category",
                yAxis: "total_sales"
              }
            }
          ]);
        }
      }
    } catch (e) {
      console.error("Error loading sample DB", e);
    } finally {
      setIsInitializing(false);
    }
  };

  // 2. Bring Your Own Data Upload handler
  const handleUploadFile = async (file: File) => {
    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (data.success) {
        setSchema(data.schema);
        setDatabaseName(data.databaseName);
        setMessages([
          {
            id: generateId(),
            role: "assistant",
            explanation: `Successfully ingested "${file.name}" into a secure SQLite table! I have analyzed the schema, auto-detected all column data types, and cached it as context. Try asking me a question about this dataset!`,
            needsClarification: false
          }
        ]);
      } else {
        alert(data.error || "Failed to process file.");
      }
    } catch (err: any) {
      console.error("File upload error", err);
      alert("Error uploading file: " + err.message);
    } finally {
      setIsUploading(false);
    }
  };

  // 3. Clear conversation
  const handleClearConversation = () => {
    setMessages([]);
  };

  // 4. Send plain-English question to Gemini for SQL translation
  const handleSendMessage = async (textToSend?: string) => {
    const question = textToSend || inputValue;
    if (!question.trim()) return;

    if (!textToSend) setInputValue("");

    // 1. Add user message
    const userMsgId = generateId();
    const newMessages: Message[] = [
      ...messages,
      { id: userMsgId, role: "user", content: question }
    ];
    setMessages(newMessages);
    setIsGenerating(true);

    try {
      // Collect last 5 turns of conversation history for refinement queries
      const historyTurns = messages
        .filter(m => m.role === "assistant" && m.sql)
        .slice(-5)
        .map(m => ({
          question: m.question,
          sql: m.isEdited ? m.editedSql : m.sql,
          explanation: m.explanation
        }));

      const response = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          history: historyTurns,
          schema
        })
      });

      const data = await response.json();

      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "assistant",
          question, // Save original question
          sql: data.sql,
          explanation: data.explanation,
          chartSuggestion: data.chart_suggestion,
          needsClarification: data.needs_clarification,
          clarificationQuestion: data.clarification_question
        }
      ]);
    } catch (err: any) {
      console.error("NL-to-SQL error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: generateId(),
          role: "assistant",
          explanation: "Sorry, I ran into an error communicating with Gemini. Please try again.",
          error: err.message
        }
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  // 5. Execute SQL statement with safety guardrails
  const handleExecuteSql = async (messageId: string, sqlQuery: string) => {
    // Set executing loader on the target message
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? { ...msg, executing: true, error: undefined, results: undefined }
          : msg
      )
    );

    try {
      const response = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql: sqlQuery })
      });

      const data = await response.json();

      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId) return msg;
          if (data.success) {
            return {
              ...msg,
              executing: false,
              executed: true,
              results: data.results,
              executedSql: data.executedSql
            };
          } else {
            return {
              ...msg,
              executing: false,
              executed: true,
              error: data.error,
              canCorrect: data.canCorrect,
              correction: data.correction
            };
          }
        })
      );
    } catch (err: any) {
      console.error("SQL Execution error:", err);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId
            ? { ...msg, executing: false, executed: true, error: err.message }
            : msg
        )
      );
    }
  };

  // Apply Gemini Auto-Correction suggestion
  const handleApplyCorrection = (messageId: string, correctedSql: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? {
              ...msg,
              sql: correctedSql,
              isEdited: true,
              editedSql: correctedSql,
              error: undefined,
              executed: false,
              canCorrect: false,
              correction: undefined
            }
          : msg
      )
    );
    // Run the corrected SQL automatically
    handleExecuteSql(messageId, correctedSql);
  };

  // Star / Favorite a query
  const handleStarQuery = (question: string, sql: string) => {
    const isAlreadyStarred = favorites.some((f) => f.sql === sql);
    if (isAlreadyStarred) {
      // Remove from favorites
      const filtered = favorites.filter((f) => f.sql !== sql);
      saveFavorites(filtered);
    } else {
      // Add to favorites
      const newFav: FavoriteQuery = {
        id: generateId(),
        question,
        sql,
        timestamp: new Date().toLocaleDateString()
      };
      saveFavorites([...favorites, newFav]);
    }
  };

  const isStarred = (sql: string) => favorites.some((f) => f.sql === sql);

  const handleSelectFavorite = (fav: FavoriteQuery) => {
    setInputValue(fav.question);
  };

  const handleSelectPastQuery = (question: string) => {
    setInputValue(question);
  };

  // Collect history turns
  const pastQueriesList = messages
    .filter((m) => m.role === "assistant" && m.question)
    .map((m) => ({
      id: m.id,
      question: m.question!,
      sql: m.sql || ""
    }));

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-slate-900">
        <div className="flex flex-col items-center gap-4 text-center p-6 animate-in fade-in duration-300">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shadow-lg shadow-indigo-100">
            <DatabaseZap className="w-8 h-8 text-indigo-600 animate-pulse" />
          </div>
          <div>
            <h2 className="text-lg font-bold font-display text-slate-950">QueryTalk AI</h2>
            <p className="text-xs text-slate-400 font-mono mt-1">Bootstrapping SQLite, parsing schemas...</p>
          </div>
          <RefreshCw className="w-5 h-5 text-indigo-600 animate-spin mt-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden font-sans">
      
      {/* Sidebar - Controls DB uploads, schema browsing, favorites, history */}
      <Sidebar
        schema={schema}
        databaseName={databaseName}
        favorites={favorites}
        pastQueries={pastQueriesList}
        onSelectFavorite={handleSelectFavorite}
        onSelectPastQuery={handleSelectPastQuery}
        onClearConversation={handleClearConversation}
        onLoadSampleDb={() => handleLoadSampleDb(false)}
        onUploadFile={handleUploadFile}
        isUploading={isUploading}
      />

      {/* Main Chat/Editor Working Canvas */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative bg-slate-50">
        
        {/* Top Header Panel */}
        <header className="px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-indigo-600 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Dataset In Use</span>
              <span className="text-xs font-semibold text-slate-700 truncate block max-w-xs md:max-w-md font-mono" title={databaseName}>
                {databaseName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {messages.length > 0 && (
              <button
                onClick={handleClearConversation}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-rose-50 text-rose-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Thread
              </button>
            )}
          </div>
        </header>

        {/* Chat Thread Container */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-slate-50/50">
          
          {messages.length === 0 ? (
            /* Welcome Landing Hero State if no chat messages exist */
            <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto px-4 space-y-6 select-none">
              
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shadow-md">
                <Terminal className="w-8 h-8 text-indigo-600" />
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold tracking-tight font-display bg-gradient-to-r from-indigo-600 to-indigo-800 bg-clip-text text-transparent">
                  QueryTalk Natural Language to SQL
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  QueryTalk uses Gemini 3.5 Flash to securely convert plain-English questions into valid SQLite queries, explain what they do, and auto-visualize results!
                </p>
              </div>

              {/* Sample Queries Starter */}
              <div className="w-full space-y-3">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Sample queries to try:</span>
                
                <div className="grid grid-cols-1 gap-2.5">
                  {[
                    "Show sales revenue by product name",
                    "Which region has the most customers?",
                    "List all products under Electronics costing more than $100",
                    "What is the average order amount for Diana Prince?"
                  ].map((qStr) => (
                    <button
                      key={qStr}
                      onClick={() => handleSendMessage(qStr)}
                      className="text-left px-4 py-3 bg-white border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-700 transition-all shadow-sm flex items-center justify-between group cursor-pointer"
                    >
                      <span className="truncate">{qStr}</span>
                      <Play className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 shrink-0 fill-current ml-2 opacity-0 group-hover:opacity-100 transition-all" />
                    </button>
                  ))}
                </div>
              </div>

            </div>
          ) : (
            /* Conversation items thread */
            <div className="max-w-3xl mx-auto w-full">
              {messages.map((msg) => (
                <MessageItem
                  key={msg.id}
                  message={msg}
                  onExecute={handleExecuteSql}
                  onApplyCorrection={handleApplyCorrection}
                  onStar={handleStarQuery}
                  isStarred={isStarred}
                />
              ))}

              {/* Loader during model reply generation */}
              {isGenerating && (
                <div className="flex items-center gap-3 py-3.5 px-5 bg-white border border-slate-200 rounded-2xl max-w-3xl animate-pulse shadow-sm">
                  <div className="w-5 h-5 rounded bg-indigo-50 flex items-center justify-center border border-indigo-100 shrink-0">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                  </div>
                  <span className="text-xs text-slate-500 font-sans">QueryTalk is optimizing SQL query schemas, preparing plain-English analysis...</span>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}

        </div>

        {/* Bottom Floating Chat Input Area */}
        <div className="p-4 border-t border-slate-200 bg-white/80 backdrop-blur-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="max-w-3xl mx-auto flex items-center gap-3 bg-slate-50 border border-slate-200 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 px-4 py-2.5 rounded-full shadow-sm transition-all"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask a question about your database (e.g. 'Who are our top customers by spending?')"
              className="flex-1 bg-transparent border-0 text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:ring-0"
              disabled={isGenerating || isUploading}
            />
            
            <button
              type="submit"
              disabled={!inputValue.trim() || isGenerating || isUploading}
              className="p-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-slate-100 disabled:text-slate-400 transition-colors cursor-pointer shrink-0"
              title="Send prompt"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
          
          <div className="max-w-3xl mx-auto flex justify-between items-center px-4 mt-2">
            <p className="text-[10px] text-slate-400 font-sans">
              Press Enter to ask. Conversation context is automatically sent for follow-up questions.
            </p>
            <p className="text-[10px] text-indigo-600 font-mono flex items-center gap-1 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-ping"></span>
              Secure Sandbox Ready
            </p>
          </div>
        </div>

      </div>

    </div>
  );
}
