import React, { useRef } from "react";
import {
  Database,
  Plus,
  Upload,
  Star,
  RefreshCw,
  Clock,
  Sparkles,
  HelpCircle,
  DatabaseZap
} from "lucide-react";
import { DatabaseSchema, FavoriteQuery } from "../types";
import SchemaBrowser from "./SchemaBrowser";

interface SidebarProps {
  schema: DatabaseSchema | null;
  databaseName: string;
  favorites: FavoriteQuery[];
  pastQueries: { id: string; question: string; sql: string }[];
  onSelectFavorite: (fav: FavoriteQuery) => void;
  onSelectPastQuery: (question: string) => void;
  onClearConversation: () => void;
  onLoadSampleDb: () => void;
  onUploadFile: (file: File) => void;
  isUploading: boolean;
}

export default function Sidebar({
  schema,
  databaseName,
  favorites,
  pastQueries,
  onSelectFavorite,
  onSelectPastQuery,
  onClearConversation,
  onLoadSampleDb,
  onUploadFile,
  isUploading
}: SidebarProps): React.ReactElement {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (isUploading) return;
    const file = e.dataTransfer.files[0];
    if (file) {
      onUploadFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isUploading) return;
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
  };

  return (
    <div className="w-80 bg-white border-r border-slate-200 flex flex-col h-screen shrink-0 select-none">
      
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-md">
            <DatabaseZap className="w-4.5 h-4.5 text-white font-bold" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-slate-900 tracking-tight font-sans">
              QueryTalk AI
            </h1>
            <p className="text-[10px] text-indigo-600 font-mono tracking-wider font-bold">NL-TO-SQL AGENT</p>
          </div>
        </div>

        <button
          onClick={onClearConversation}
          className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 border border-slate-200 transition-colors cursor-pointer"
          title="New Conversation"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Main sidebar content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
        
        {/* Upload & Database Options */}
        <div className="space-y-3">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1">Dataset Management</span>
          
          {/* File Upload Drag Area */}
          <div
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
              isUploading
                ? "border-indigo-500 bg-indigo-50/50 animate-pulse text-indigo-600"
                : "border-slate-200 bg-slate-50/50 hover:border-indigo-400 hover:bg-slate-50"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv,.db,.sqlite"
              className="hidden"
              disabled={isUploading}
            />
            {isUploading ? (
              <div className="flex flex-col items-center gap-1.5 py-1">
                <RefreshCw className="w-5 h-5 text-indigo-600 animate-spin" />
                <p className="text-xs font-semibold text-indigo-600">Uploading dataset...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 py-1">
                <Upload className="w-5 h-5 text-slate-400" />
                <p className="text-xs font-semibold text-slate-700">Bring-your-own-data</p>
                <p className="text-[10px] text-slate-400">Drag & drop CSV or SQLite file</p>
              </div>
            )}
          </div>

          {/* Load Sample DB Button */}
          <button
            onClick={onLoadSampleDb}
            className="w-full py-2 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 hover:text-indigo-600 text-xs border border-slate-200 shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-indigo-500" />
            Use Sample E-Commerce DB
          </button>
        </div>

        {/* Dynamic Schema Inspector */}
        <div className="space-y-2 h-[260px] flex flex-col">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1 shrink-0">Schema Inspector</span>
          <div className="flex-1 min-h-0">
            <SchemaBrowser schema={schema} databaseName={databaseName} />
          </div>
        </div>

        {/* Favorite Starred Queries */}
        <div className="space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1">Favorite Queries</span>
          {favorites.length === 0 ? (
            <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[10px] text-slate-400 italic">
              <Star className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              Starred queries appear here for quick recall.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1">
              {favorites.map((fav) => (
                <div
                  key={fav.id}
                  onClick={() => onSelectFavorite(fav)}
                  className="p-2 bg-white border border-slate-250 hover:border-indigo-300 rounded-lg text-left cursor-pointer transition-all group shadow-sm hover:bg-slate-50"
                >
                  <p className="text-xs font-medium text-slate-700 group-hover:text-indigo-600 truncate">
                    {fav.question}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                    {fav.sql}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Conversation History / Past Questions */}
        <div className="space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1">Query History</span>
          {pastQueries.length === 0 ? (
            <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[10px] text-slate-400 italic">
              <Clock className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              No queries yet in this session.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1">
              {pastQueries.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectPastQuery(item.question)}
                  className="p-2 bg-white border border-slate-100 hover:border-slate-200 hover:bg-slate-50 rounded-lg text-left cursor-pointer transition-all group shadow-sm"
                >
                  <p className="text-xs text-slate-600 group-hover:text-slate-900 truncate font-sans">
                    {item.question}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Footer Branding */}
      <div className="p-4 border-t border-slate-200 bg-slate-50 text-center flex items-center justify-center gap-1.5 text-[10px] text-slate-400 font-mono">
        <span>Powered by</span>
        <Sparkles className="w-3 h-3 text-indigo-600 animate-pulse" />
        <span className="font-semibold text-slate-500">Gemini 3.5 Flash</span>
      </div>

    </div>
  );
}
