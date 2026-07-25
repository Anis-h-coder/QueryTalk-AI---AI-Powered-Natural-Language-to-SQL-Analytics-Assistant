import React, { useState } from "react";
import {
  Code,
  Play,
  Edit2,
  Check,
  X,
  AlertTriangle,
  Download,
  Database,
  HelpCircle,
  TrendingUp,
  Table as TableIcon,
  ChevronDown,
  ChevronUp,
  Sparkles
} from "lucide-react";
import { Message } from "../types";
import ChartViewer from "./ChartViewer";

interface MessageItemProps {
  key?: React.Key;
  message: Message;
  onExecute: (messageId: string, sql: string) => void;
  onApplyCorrection: (messageId: string, correctedSql: string) => void;
  onStar: (question: string, sql: string) => void;
  isStarred: (sql: string) => boolean;
}

export default function MessageItem({
  message,
  onExecute,
  onApplyCorrection,
  onStar,
  isStarred
}: MessageItemProps): React.ReactElement {
  const [isEditing, setIsEditing] = useState(false);
  const [editedSql, setEditedSql] = useState(message.editedSql || message.sql || "");
  const [isSqlCollapsed, setIsSqlCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<"table" | "chart">("table");

  const isUser = message.role === "user";

  const handleSaveEdit = () => {
    setIsEditing(false);
    message.isEdited = true;
    message.editedSql = editedSql;
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedSql(message.editedSql || message.sql || "");
  };

  // Safe client-side CSV download
  const handleExportCsv = () => {
    if (!message.results || message.results.length === 0) return;
    
    try {
      const headers = Object.keys(message.results[0]);
      const csvRows = [];
      
      // Add headers
      csvRows.push(headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(","));
      
      // Add rows
      for (const row of message.results) {
        const values = headers.map(header => {
          const val = row[header];
          if (val === null || val === undefined) return "";
          return `"${String(val).replace(/"/g, '""')}"`;
        });
        csvRows.push(values.join(","));
      }

      const csvContent = csvRows.join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `querytalk_results_${message.id.slice(0, 6)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("Export CSV failed", e);
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end mb-6 animate-in fade-in slide-in-from-bottom-2 duration-200">
        <div className="max-w-[80%] bg-indigo-600 rounded-2xl rounded-tr-none px-4 py-2.5 shadow-sm">
          <p className="text-sm text-white font-sans leading-relaxed break-words">{message.content}</p>
        </div>
      </div>
    );
  }

  // Assistant response
  const showChartTab = message.chartSuggestion && message.chartSuggestion.type !== "table";

  return (
    <div className="mb-8 animate-in fade-in slide-in-from-bottom-3 duration-300">
      <div className="bg-white border border-slate-200 rounded-2xl p-4.5 shadow-sm space-y-4">
        
        {/* Top Header Row */}
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center border border-indigo-100">
              <Sparkles className="w-4 h-4 text-indigo-600" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-sans">QueryTalk Agent</h3>
              <p className="text-[10px] text-slate-400 font-sans">Gemini NL-to-SQL Optimizer</p>
            </div>
          </div>
          
          {message.sql && (
            <button
              onClick={() => onStar(message.question || "", message.sql || "")}
              className={`p-1.5 rounded-lg border transition-all text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                isStarred(message.sql)
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-600"
                  : "bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              }`}
            >
              ★ {isStarred(message.sql) ? "Starred" : "Star"}
            </button>
          )}
        </div>

        {/* 1. Clarification Block (if query is ambiguous) */}
        {message.needsClarification ? (
          <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-4 flex gap-3 text-slate-700">
            <HelpCircle className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-bold text-indigo-600 font-sans uppercase tracking-wider">Clarification Required</p>
              <p className="text-sm text-slate-700 leading-relaxed font-sans">{message.clarificationQuestion}</p>
            </div>
          </div>
        ) : (
          <>
            {/* 2. Plain English Explanation */}
            <div className="space-y-1 bg-slate-50 p-3.5 rounded-xl border border-slate-200/60 shadow-sm">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Plain English Explanation</span>
              <p className="text-sm text-slate-700 leading-relaxed font-sans">{message.explanation}</p>
            </div>

            {/* 3. SQL Query Editor / Code Block */}
            <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-slate-900 shadow-md">
              {/* Code block header */}
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-950/80 border-b border-slate-900">
                <button
                  onClick={() => setIsSqlCollapsed(!isSqlCollapsed)}
                  className="flex items-center gap-2 text-slate-400 hover:text-slate-200 text-xs font-mono cursor-pointer"
                >
                  <Code className="w-3.5 h-3.5 text-indigo-400" />
                  SQLite SELECT Statement
                  {isSqlCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                </button>

                <div className="flex items-center gap-2">
                  {message.isEdited && (
                    <span className="text-[9px] font-bold bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30">
                      EDITED
                    </span>
                  )}
                  {!isEditing && (
                    <button
                      onClick={() => setIsEditing(true)}
                      className="text-[10px] text-slate-400 hover:text-slate-200 hover:bg-slate-800 px-2 py-1 rounded transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      Edit SQL
                    </button>
                  )}
                </div>
              </div>

              {/* SQL Code Content */}
              {!isSqlCollapsed && (
                <div className="p-4">
                  {isEditing ? (
                    <div className="space-y-3">
                      <textarea
                        value={editedSql}
                        onChange={(e) => setEditedSql(e.target.value)}
                        className="w-full h-28 bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-xs text-slate-100 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                        placeholder="SELECT * FROM table..."
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={handleCancelEdit}
                          className="px-3 py-1.5 text-xs text-slate-400 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3 h-3" /> Cancel
                        </button>
                        <button
                          onClick={handleSaveEdit}
                          className="px-3 py-1.5 text-xs text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> Save Changes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <pre className="text-xs font-mono text-indigo-300 overflow-x-auto whitespace-pre-wrap leading-relaxed select-all">
                      {message.isEdited ? message.editedSql : message.sql}
                    </pre>
                  )}
                </div>
              )}
            </div>

            {/* 4. Run SQL Action Panel */}
            {!message.executed && !message.executing && (
              <div className="flex justify-start">
                <button
                  onClick={() => onExecute(message.id, message.isEdited ? (message.editedSql || "") : (message.sql || ""))}
                  className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Run Query
                </button>
              </div>
            )}

            {/* 5. SQL Execution Loading State */}
            {message.executing && (
              <div className="flex items-center gap-3 py-3 px-4 bg-indigo-50/50 rounded-xl border border-indigo-100/60 animate-pulse">
                <Database className="w-4 h-4 text-indigo-600 animate-spin" />
                <span className="text-xs text-slate-500 font-sans">Querying local SQLite database, applying guardrails...</span>
              </div>
            )}

            {/* 6. SQL Execution Failed Banner & Correction Helper */}
            {message.executed && message.error && (
              <div className="space-y-4 animate-in fade-in duration-200">
                {/* Error Banner */}
                <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 flex gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-rose-600 font-sans uppercase tracking-wider">Database Error</p>
                    <p className="text-xs font-mono text-slate-700 leading-relaxed break-words">{message.error}</p>
                  </div>
                </div>

                {/* Gemini Auto Correction */}
                {message.canCorrect && message.correction && (
                  <div className="bg-amber-50/50 border border-amber-200/60 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wider font-sans">
                        Gemini Auto-Correction Suggestion
                      </h4>
                    </div>
                    <p className="text-xs text-slate-600 font-sans leading-relaxed">
                      {message.correction.explanation}
                    </p>
                    <div className="bg-slate-950 border border-slate-900 rounded-lg p-3 font-mono text-[11px] text-amber-300/90 whitespace-pre-wrap overflow-x-auto">
                      {message.correction.corrected_sql}
                    </div>
                    <button
                      onClick={() => onApplyCorrection(message.id, message.correction!.corrected_sql)}
                      className="px-3.5 py-2 text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Use Corrected Query
                    </button>
                  </div>
                )}
              </div>
            )}            {/* 7. SQL Execution Success Results Layout */}
            {message.executed && !message.error && message.results && (
              <div className="space-y-4 animate-in fade-in duration-300">
                
                {/* Tabs & CSV export row */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setActiveTab("table")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                        activeTab === "table"
                          ? "bg-slate-100 text-indigo-600 shadow-sm border border-slate-200"
                          : "text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      <TableIcon className="w-3.5 h-3.5" />
                      Table View ({message.results.length})
                    </button>
                    {showChartTab && (
                      <button
                        onClick={() => setActiveTab("chart")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          activeTab === "chart"
                            ? "bg-slate-100 text-indigo-600 shadow-sm border border-slate-200"
                            : "text-slate-400 hover:text-slate-600"
                        }`}
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        Chart Visualizer
                      </button>
                    )}
                  </div>

                  <button
                    onClick={handleExportCsv}
                    className="p-1.5 rounded-lg hover:bg-slate-50 hover:text-indigo-600 text-slate-400 text-xs transition-colors flex items-center gap-1 border border-transparent hover:border-slate-200 cursor-pointer"
                    title="Export query result to CSV"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>

                {/* Tab content */}
                {activeTab === "table" ? (
                  message.results.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-xs italic bg-slate-50 rounded-xl border border-slate-250">
                      Empty set: Query returned 0 rows successfully.
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
                      <div className="overflow-x-auto max-h-72 custom-scrollbar">
                        <table className="w-full text-left border-collapse text-[11px] font-sans">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 shadow-sm">
                              {Object.keys(message.results[0]).map((col) => (
                                <th key={col} className="p-2.5 font-mono font-semibold text-slate-500 border-r border-slate-100 last:border-r-0">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {message.results.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-slate-50/40 transition-colors">
                                {Object.keys(message.results[0]).map((col) => (
                                  <td key={col} className="p-2.5 font-mono text-slate-650 border-r border-slate-100 last:border-r-0 max-w-[200px] truncate" title={String(row[col])}>
                                    {row[col] !== null && row[col] !== undefined ? String(row[col]) : <span className="text-slate-300 italic font-medium">NULL</span>}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )
                ) : (
                  <ChartViewer suggestion={message.chartSuggestion} data={message.results} />
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
