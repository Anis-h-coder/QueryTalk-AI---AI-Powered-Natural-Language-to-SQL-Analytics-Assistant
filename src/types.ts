export interface ChartSuggestion {
  type: 'bar' | 'line' | 'pie' | 'table';
  xAxis?: string;
  yAxis?: string;
}

export interface Correction {
  corrected_sql: string;
  explanation: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content?: string;
  
  // Assistant NL to SQL details
  question?: string;
  sql?: string;
  explanation?: string;
  chartSuggestion?: ChartSuggestion;
  needsClarification?: boolean;
  clarificationQuestion?: string;
  
  // Execution details
  executing?: boolean;
  executed?: boolean;
  executedSql?: string;
  results?: any[];
  error?: string;
  canCorrect?: boolean;
  correction?: Correction;
  
  // User manual editing details
  isEdited?: boolean;
  editedSql?: string;
}

export interface ColumnSchema {
  name: string;
  type: string;
}

export interface TableSchema {
  tableName: string;
  columns: ColumnSchema[];
  sampleRows: any[];
}

export interface DatabaseSchema {
  [tableName: string]: TableSchema;
}

export interface FavoriteQuery {
  id: string;
  question: string;
  sql: string;
  timestamp: string;
}
