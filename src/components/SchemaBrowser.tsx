import React, { useState } from "react";
import { Table, ChevronDown, ChevronRight, Eye, Database, Columns } from "lucide-react";
import { DatabaseSchema, TableSchema } from "../types";

interface SchemaBrowserProps {
  schema: DatabaseSchema | null;
  databaseName: string;
}

export default function SchemaBrowser({ schema, databaseName }: SchemaBrowserProps): React.ReactElement {
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});
  const [activeSampleTable, setActiveSampleTable] = useState<TableSchema | null>(null);

  if (!schema || Object.keys(schema).length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 bg-slate-50 rounded-xl border border-slate-200 text-center shadow-sm">
        <Database className="w-8 h-8 text-slate-400 mb-2 animate-pulse" />
        <p className="text-sm font-medium text-slate-600">No schema loaded</p>
        <p className="text-xs text-slate-400 mt-1">Upload a dataset to see its structure.</p>
      </div>
    );
  }

  const toggleTable = (tableName: string) => {
    setExpandedTables((prev) => ({
      ...prev,
      [tableName]: !prev[tableName],
    }));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-2 bg-indigo-50/50 rounded-lg border border-indigo-100/60 mb-3 shadow-sm">
        <Database className="w-4 h-4 text-indigo-600 shrink-0" />
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider font-bold text-indigo-600 font-mono">Active Database</p>
          <p className="text-xs font-semibold text-slate-700 truncate" title={databaseName}>
            {databaseName}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
        {Object.values(schema).map((table) => {
          const isExpanded = expandedTables[table.tableName];
          return (
            <div
              key={table.tableName}
              className="bg-white rounded-lg border border-slate-200 overflow-hidden transition-all duration-200 hover:border-slate-300 shadow-sm"
            >
              <div
                onClick={() => toggleTable(table.tableName)}
                className="flex items-center justify-between p-2.5 cursor-pointer hover:bg-slate-50 select-none"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <Table className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span className="text-xs font-semibold text-slate-700 truncate font-mono">
                    {table.tableName}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveSampleTable(table);
                  }}
                  className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-slate-100 transition-colors"
                  title="View sample data"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>

              {isExpanded && (
                <div className="px-3 pb-3 pt-1 border-t border-slate-100 bg-slate-50/30 divide-y divide-slate-100">
                  {table.columns.map((col) => (
                    <div key={col.name} className="flex items-center justify-between py-1.5 text-[11px]">
                      <span className="font-mono text-slate-600 font-medium truncate pr-2 flex items-center gap-1">
                        <Columns className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {col.name}
                      </span>
                      <span className="font-mono text-[9px] uppercase font-bold text-slate-400 shrink-0 px-1.5 py-0.5 rounded bg-white border border-slate-200">
                        {col.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Sample Data Modal */}
      {activeSampleTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm transition-opacity">
          <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in duration-150">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <Table className="w-5 h-5 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-800 font-mono">
                    {activeSampleTable.tableName}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Sample rows showing data preview</p>
                </div>
              </div>
              <button
                onClick={() => setActiveSampleTable(null)}
                className="text-slate-400 hover:text-slate-700 p-1.5 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Content Table */}
            <div className="flex-1 overflow-auto p-6">
              {activeSampleTable.sampleRows.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  No sample rows available for this table.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        {activeSampleTable.columns.map((col) => (
                          <th key={col.name} className="p-3 font-mono font-medium text-slate-600 border-r border-slate-100 last:border-r-0">
                            {col.name}
                            <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-bold mt-0.5">
                              {col.type}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-150">
                      {activeSampleTable.sampleRows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                          {activeSampleTable.columns.map((col) => (
                            <td key={col.name} className="p-3 font-mono text-slate-700 border-r border-slate-100 last:border-r-0">
                              {row[col.name] !== undefined && row[col.name] !== null
                                ? String(row[col.name])
                                : <span className="text-slate-300 italic font-medium">NULL</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end px-6 py-4 border-t border-slate-200 bg-slate-50">
              <button
                onClick={() => setActiveSampleTable(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shadow-sm transition-colors cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
