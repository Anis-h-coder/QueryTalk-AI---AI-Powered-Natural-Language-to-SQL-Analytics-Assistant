import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";
import { AlertCircle, BarChart2, LineChart as LineIcon, PieChart as PieIcon, Table } from "lucide-react";
import { ChartSuggestion } from "../types";

interface ChartViewerProps {
  suggestion: ChartSuggestion | undefined;
  data: any[];
}

// Sleek modern indigo-first color palette
const COLORS = [
  "#6366f1", // Indigo
  "#06b6d4", // Cyan
  "#10b981", // Emerald
  "#ec4899", // Pink
  "#f59e0b", // Amber
  "#3b82f6", // Blue
  "#8b5cf6"  // Violet
];

export default function ChartViewer({ suggestion, data }: ChartViewerProps): React.ReactElement {
  // Graceful fallback checks
  const { type, xAxis, yAxis } = useMemo(() => {
    if (!suggestion) return { type: "table" as const };
    
    let x = suggestion.xAxis;
    let y = suggestion.yAxis;

    if (!data || data.length === 0) {
      return { type: suggestion.type, xAxis: x, yAxis: y };
    }

    // Try to auto-resolve if undefined or not present in columns
    const firstRowKeys = Object.keys(data[0]);
    
    if (!x || !firstRowKeys.includes(x)) {
      x = firstRowKeys[0];
    }
    
    if (!y || !firstRowKeys.includes(y)) {
      // Find the first column that has numeric values
      const numericKey = firstRowKeys.find(key => {
        if (key === x) return false;
        return data.some(row => !isNaN(Number(row[key])));
      });
      y = numericKey || firstRowKeys[1] || firstRowKeys[0];
    }

    return { type: suggestion.type, xAxis: x, yAxis: y };
  }, [suggestion, data]);

  // Transform data values to numbers for safety on Y-axis
  const processedData = useMemo(() => {
    if (!data || data.length === 0 || !yAxis) return [];
    return data.map(row => ({
      ...row,
      // Stringify X-axis value for clean rendering
      [xAxis!]: row[xAxis!] !== null && row[xAxis!] !== undefined ? String(row[xAxis!]) : "N/A",
      // Cast Y-axis to numeric
      [yAxis!]: row[yAxis!] !== null && row[yAxis!] !== undefined ? Number(row[yAxis!]) : 0
    }));
  }, [data, xAxis, yAxis]);

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center gap-2 text-slate-400 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs italic">
        <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
        No rows returned to chart.
      </div>
    );
  }

  if (type === "table") {
    return (
      <div className="flex items-center gap-2 text-slate-400 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs italic">
        <Table className="w-4 h-4 text-slate-400 shrink-0" />
        Data is best viewed as a table.
      </div>
    );
  }

  // Double check if pie chart has too many categories
  const resolvedType = type === "pie" && processedData.length > 8 ? "bar" : type;

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-slate-200 p-2.5 rounded-lg shadow-xl font-mono text-[11px] text-slate-700">
          <p className="font-semibold text-slate-400 mb-1 truncate max-w-[200px]">
            {payload[0].payload[xAxis!]}
          </p>
          <p className="flex items-center gap-1.5 font-bold text-indigo-600">
            <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
            {yAxis}: <span className="text-slate-800">{payload[0].value}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-[340px] shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {resolvedType === "bar" && <BarChart2 className="w-4 h-4 text-indigo-600" />}
          {resolvedType === "line" && <LineIcon className="w-4 h-4 text-cyan-600" />}
          {resolvedType === "pie" && <PieIcon className="w-4 h-4 text-violet-600" />}
          <h4 className="text-xs font-semibold text-slate-700 capitalize">
            {resolvedType} Chart: <span className="font-mono text-indigo-600">{yAxis}</span> by <span className="font-mono text-cyan-600">{xAxis}</span>
          </h4>
        </div>
        <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase bg-slate-50 text-slate-400 px-2 py-0.5 rounded border border-slate-200 shadow-inner">
          Auto-Visualizer
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          {resolvedType === "bar" ? (
            <BarChart data={processedData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey={xAxis}
                stroke="#94a3b8"
                fontSize={9}
                tickLine={false}
                axisLine={false}
                dy={8}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={9}
                tickLine={false}
                axisLine={false}
                dx={-8}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "#f1f5f9", opacity: 0.5 }} />
              <Bar dataKey={yAxis!} fill="#6366f1" radius={[4, 4, 0, 0]}>
                {processedData.map((_entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          ) : resolvedType === "line" ? (
            <LineChart data={processedData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey={xAxis}
                stroke="#94a3b8"
                fontSize={9}
                tickLine={false}
                axisLine={false}
                dy={8}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={9}
                tickLine={false}
                axisLine={false}
                dx={-8}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey={yAxis!}
                stroke="#6366f1"
                strokeWidth={2}
                dot={{ r: 3, stroke: "#6366f1", strokeWidth: 1, fill: "#ffffff" }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          ) : (
            <PieChart>
              <Pie
                data={processedData}
                dataKey={yAxis!}
                nameKey={xAxis}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={2}
              >
                {processedData.map((_entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="bottom"
                height={36}
                iconType="circle"
                iconSize={8}
                formatter={(value) => <span className="text-[10px] text-slate-500 font-mono">{value}</span>}
              />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
