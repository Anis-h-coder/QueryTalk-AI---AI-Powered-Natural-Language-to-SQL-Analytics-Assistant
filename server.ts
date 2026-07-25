import express from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { DatabaseSync } from "node:sqlite";
import Papa from "papaparse";

// Initialize Express app
const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Setup multer for file uploads
const upload = multer({ dest: "/tmp/querytalk-uploads/" });

// Initialize Gemini SDK lazily to prevent crashing on startup if key is missing
let aiClient: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required. Please set it in the Settings panel.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Database configuration
const DB_PATH = "/tmp/querytalk.db";
let db: any = null;

// Helper to close database safely
function closeDb(): void {
  if (db) {
    try {
      db.close();
    } catch (err) {
      console.error("Error closing database:", err);
    }
    db = null;
  }
}

// Helper to open or create database
function getDbConnection(forceNew = false): any {
  if (forceNew) {
    closeDb();
    if (fs.existsSync(DB_PATH)) {
      try {
        fs.unlinkSync(DB_PATH);
      } catch (e) {
        console.error("Failed to delete existing database file:", e);
      }
    }
  }

  if (!db) {
    db = new DatabaseSync(DB_PATH);
  }
  return db;
}

// Extracted Schema Cache
let currentSchema: any = null;
let activeDatabaseName = "Sample E-Commerce Database";

// Extract complete table schemas, columns, types, and sample rows from the SQLite database
function extractSchema(database: any): any {
  const tables = database.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
  ).all() as any[];

  const schema: any = {};

  for (const tableRow of tables) {
    const tableName = tableRow.name;
    
    // Get columns info
    const cols = database.prepare(`PRAGMA table_info("${tableName}")`).all() as any[];
    const columns = cols.map((c: any) => ({
      name: c.name,
      type: c.type || "TEXT"
    }));

    // Get sample rows (up to 3)
    let sampleRows: any[] = [];
    try {
      sampleRows = database.prepare(`SELECT * FROM "${tableName}" LIMIT 3`).all() as any[];
    } catch (sampleErr) {
      console.error(`Failed to get sample rows for ${tableName}:`, sampleErr);
    }

    schema[tableName] = {
      tableName,
      columns,
      sampleRows
    };
  }

  return schema;
}

// Convert CSV headers and data types to SQLite equivalents
function inferType(val: string): string {
  if (!val || val.trim() === "") return "TEXT";
  const num = Number(val);
  if (!isNaN(num)) {
    return Number.isInteger(num) ? "INTEGER" : "REAL";
  }
  // Basic date check
  if (
    /^\d{4}-\d{2}-\d{2}$/.test(val) ||
    /^\d{4}\/\d{2}\/\d{2}$/.test(val) ||
    !isNaN(Date.parse(val)) && val.length > 5 && isNaN(Number(val))
  ) {
    return "DATE";
  }
  return "TEXT";
}

// Seed the default sample database
function seedSampleDatabase(): any {
  const sqliteDb = getDbConnection(true);

  // 1. Create tables
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      signup_date DATE,
      region TEXT
    )
  `);

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL
    )
  `);

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER,
      order_date DATE,
      total_amount REAL,
      status TEXT,
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    )
  `);

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      product_id INTEGER,
      quantity INTEGER,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  // 2. Check if already seeded, if not insert records
  const checkResult = sqliteDb.prepare("SELECT count(*) as count FROM customers").all() as any[];
  if (checkResult && checkResult[0] && checkResult[0].count > 0) {
    // Already has data
    return extractSchema(sqliteDb);
  }

  // Insert seed customers
  const customerStmt = sqliteDb.prepare("INSERT INTO customers (name, email, signup_date, region) VALUES (?, ?, ?, ?)");
  const customers = [
    ["Alice Johnson", "alice@example.com", "2025-01-15", "North America"],
    ["Bob Smith", "bob@example.com", "2025-02-10", "Europe"],
    ["Charlie Brown", "charlie@example.com", "2025-03-05", "North America"],
    ["Diana Prince", "diana@example.com", "2025-03-22", "Europe"],
    ["Evan Wright", "evan@example.com", "2025-04-01", "Asia"],
    ["Fiona Gallagher", "fiona@example.com", "2025-04-18", "Asia"],
    ["George Costanza", "george@example.com", "2025-05-12", "North America"],
    ["Helen Hunt", "helen@example.com", "2025-06-02", "Europe"]
  ];
  for (const c of customers) {
    customerStmt.run(...c);
  }

  // Insert seed products
  const productStmt = sqliteDb.prepare("INSERT INTO products (name, category, price) VALUES (?, ?, ?)");
  const products = [
    ["iPhone 15", "Electronics", 999.99],
    ["Sony WH-1000XM4 Headphones", "Electronics", 349.99],
    ["Mechanical Keyboard", "Electronics", 129.99],
    ["Leather Jacket", "Apparel", 249.99],
    ["Running Shoes", "Apparel", 89.99],
    ["Ergonomic Office Chair", "Home & Office", 199.99],
    ["LED Desk Lamp", "Home & Office", 39.99],
    ["The Great Gatsby (Book)", "Books", 14.99],
    ["Clean Code (Book)", "Books", 44.99],
    ["Coffee Maker", "Home & Office", 79.99]
  ];
  for (const p of products) {
    productStmt.run(...p);
  }

  // Insert seed orders
  const orderStmt = sqliteDb.prepare("INSERT INTO orders (customer_id, order_date, total_amount, status) VALUES (?, ?, ?, ?)");
  const orders = [
    [1, "2025-01-20", 1349.98, "Completed"],
    [2, "2025-02-14", 349.99, "Completed"],
    [3, "2025-03-10", 104.98, "Completed"],
    [4, "2025-03-25", 999.99, "Completed"],
    [1, "2025-04-05", 144.98, "Shipped"],
    [5, "2025-04-10", 289.98, "Completed"],
    [6, "2025-05-01", 129.99, "Pending"],
    [7, "2025-05-15", 39.99, "Cancelled"],
    [2, "2025-06-05", 249.99, "Shipped"],
    [8, "2025-06-12", 59.98, "Completed"]
  ];
  for (const o of orders) {
    orderStmt.run(...o);
  }

  // Insert seed order items
  const itemStmt = sqliteDb.prepare("INSERT INTO order_items (order_id, product_id, quantity) VALUES (?, ?, ?)");
  const orderItems = [
    [1, 1, 1], // iPhone
    [1, 2, 1], // Sony WH
    [2, 2, 1], // Sony WH
    [3, 8, 1], // Great Gatsby
    [3, 5, 1], // Running Shoes (different category)
    [4, 1, 1], // iPhone
    [5, 9, 1], // Clean Code
    [5, 10, 1], // Coffee Maker
    [6, 4, 1], // Leather Jacket
    [6, 7, 1], // LED Desk Lamp
    [7, 3, 1], // Mechanical Keyboard
    [8, 7, 1], // LED Desk Lamp (cancelled)
    [9, 4, 1], // Leather Jacket
    [10, 8, 1], // Great Gatsby
    [10, 9, 1]  // Clean Code
  ];
  for (const oi of orderItems) {
    itemStmt.run(...oi);
  }

  // Extract and return schema
  return extractSchema(sqliteDb);
}

// Safety check function for SQL queries
function isSqlSafe(sql: string): { safe: boolean; reason?: string } {
  const trimmed = sql.trim().toUpperCase();
  const dangerousKeywords = [
    "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "TRUNCATE", 
    "ATTACH", "PRAGMA", "REPLACE", "CREATE", "GRANT", "REVOKE"
  ];

  for (const keyword of dangerousKeywords) {
    // Word boundary checks to avoid false positives (e.g., column named "status_updated" contains "UPDATE")
    const regex = new RegExp(`\\b${keyword}\\b`, "i");
    if (regex.test(trimmed)) {
      return {
        safe: false,
        reason: `Query rejected: Dangerous SQL operation '${keyword}' detected. Only SELECT queries are permitted.`
      };
    }
  }

  return { safe: true };
}

// Enforce LIMIT clause on SQL query
function enforceLimit(sql: string): string {
  let cleaned = sql.trim();
  // Remove trailing semicolon if present
  if (cleaned.endsWith(";")) {
    cleaned = cleaned.slice(0, -1).trim();
  }

  const limitRegex = /\bLIMIT\s+(\d+)\b/i;
  const match = cleaned.match(limitRegex);

  if (match) {
    const limitVal = parseInt(match[1], 10);
    if (limitVal > 100) {
      // Replace with 100 if user/LLM requested > 100
      cleaned = cleaned.replace(limitRegex, "LIMIT 100");
    }
  } else {
    // Append limit 100 if completely missing
    cleaned = `${cleaned} LIMIT 100`;
  }

  return cleaned + ";";
}

// REST API Endpoints

// Loading the built-in sample database
app.post("/api/sample-db", async (req, res) => {
  try {
    activeDatabaseName = "Sample E-Commerce Database";
    currentSchema = await seedSampleDatabase();
    res.json({
      success: true,
      databaseName: activeDatabaseName,
      schema: currentSchema
    });
  } catch (error: any) {
    console.error("Error loading sample DB:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// File upload endpoint accepting CSV or .sqlite/.db files
app.post("/api/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: "No file uploaded." });
    }

    const { originalname, path: tempFilePath } = req.file;
    const ext = path.extname(originalname).toLowerCase();

    if (ext === ".csv") {
      activeDatabaseName = originalname;
      const csvContent = fs.readFileSync(tempFilePath, "utf8");
      
      // Parse CSV
      const parseResult = Papa.parse(csvContent, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false
      });

      if (parseResult.errors.length > 0 && parseResult.data.length === 0) {
        throw new Error(`Failed to parse CSV: ${parseResult.errors[0].message}`);
      }

      const rows = parseResult.data as any[];
      if (rows.length === 0) {
        throw new Error("CSV file is empty.");
      }

      const headers = Object.keys(rows[0]);
      if (headers.length === 0) {
        throw new Error("CSV has no headers.");
      }

      // Recreate SQLite database
      const sqliteDb = getDbConnection(true);

      // Sanitize table name (filename without extension, alphanumeric only)
      const sanitizedTableName = path.basename(originalname, ext)
        .replace(/[^a-zA-Z0-9]/g, "_")
        .toLowerCase();

      // Determine columns types
      const typesMap: { [key: string]: string } = {};
      headers.forEach(header => {
        // Sample up to 10 rows to infer type
        let inferred = "TEXT";
        for (let i = 0; i < Math.min(rows.length, 10); i++) {
          const val = rows[i][header];
          if (val !== undefined && val !== null && val !== "") {
            const currentInfer = inferType(val);
            if (currentInfer !== "TEXT") {
              inferred = currentInfer;
            }
          }
        }
        typesMap[header] = inferred;
      });

      // Construct CREATE TABLE statement
      const colDefinitions = headers.map(header => {
        const type = typesMap[header];
        return `"${header}" ${type}`;
      }).join(", ");

      const createTableSql = `CREATE TABLE "${sanitizedTableName}" (${colDefinitions})`;

      sqliteDb.exec(createTableSql);

      // Insert CSV rows
      const placeholders = headers.map(() => "?").join(", ");
      const insertSql = `INSERT INTO "${sanitizedTableName}" (${headers.map(h => `"${h}"`).join(", ")}) VALUES (${placeholders})`;

      sqliteDb.exec("BEGIN TRANSACTION");
      try {
        const stmt = sqliteDb.prepare(insertSql);
        for (const row of rows) {
          const values = headers.map(h => {
            const val = row[h];
            if (val === "" || val === undefined || val === null) {
              return null;
            }
            // Type conversion
            const type = typesMap[h];
            if (type === "INTEGER" || type === "REAL") {
              const num = Number(val);
              return isNaN(num) ? null : num;
            }
            return val;
          });
          stmt.run(...values);
        }
        sqliteDb.exec("COMMIT");
      } catch (insertErr) {
        sqliteDb.exec("ROLLBACK");
        throw insertErr;
      }

      // Clean up temp file
      fs.unlinkSync(tempFilePath);

      // Extract new schema
      currentSchema = extractSchema(sqliteDb);
      res.json({
        success: true,
        databaseName: activeDatabaseName,
        schema: currentSchema
      });

    } else if (ext === ".sqlite" || ext === ".db") {
      activeDatabaseName = originalname;
      
      // Close current db and replace with uploaded file
      closeDb();
      if (fs.existsSync(DB_PATH)) {
        fs.unlinkSync(DB_PATH);
      }
      fs.renameSync(tempFilePath, DB_PATH);

      const sqliteDb = getDbConnection(false);
      currentSchema = extractSchema(sqliteDb);
      
      res.json({
        success: true,
        databaseName: activeDatabaseName,
        schema: currentSchema
      });

    } else {
      fs.unlinkSync(tempFilePath);
      res.status(400).json({ success: false, error: "Unsupported file extension. Please upload a .csv, .sqlite, or .db file." });
    }

  } catch (error: any) {
    console.error("Error uploading/processing file:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Natural Language to SQL generation endpoint
app.post("/api/query", async (req, res) => {
  try {
    const { question, history, schema } = req.body;

    if (!question) {
      return res.status(400).json({ success: false, error: "Missing required parameter 'question'." });
    }

    const currentDbSchema = schema || currentSchema;
    if (!currentDbSchema) {
      return res.status(400).json({ success: false, error: "Database schema is empty. Please load sample database or upload a file first." });
    }

    // Format the schema nicely for LLM input
    let schemaDescription = "Available Database Tables and Schemas:\n";
    Object.keys(currentDbSchema).forEach(tableName => {
      const info = currentDbSchema[tableName];
      schemaDescription += `\nTable: "${tableName}"\nColumns:\n`;
      info.columns.forEach((col: any) => {
        schemaDescription += `  - "${col.name}" (${col.type})\n`;
      });
      if (info.sampleRows && info.sampleRows.length > 0) {
        schemaDescription += `Sample Rows:\n`;
        info.sampleRows.forEach((row: any) => {
          schemaDescription += `  ${JSON.stringify(row)}\n`;
        });
      }
    });

    // Format conversation history
    let historyContext = "";
    if (history && history.length > 0) {
      historyContext = "Previous Conversation History (use this to resolve relative references like 'that', 'this year', or refinement questions):\n";
      history.slice(-5).forEach((turn: any) => {
        historyContext += `User Asked: "${turn.question}"\nGenerated SQL: \`${turn.sql}\`\nExplanation: "${turn.explanation}"\n\n`;
      });
    }

    const systemInstruction = `You are a world-class Natural Language to SQLite agent called QueryTalk AI.
Your goal is to accurately translate plain-English queries into clean, correct, and executable SQLite queries based ONLY on the provided schema.

Instructions:
1. Return ONLY valid SELECT statements. Do NOT write statements with INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, etc.
2. Ensure you understand table names and column names perfectly. Escape them in double quotes if there are spaces or special symbols, e.g., SELECT "total amount" FROM orders.
3. Apply standard sqlite functions (e.g., strftime('%Y', column) for years, SUM, AVG, COUNT, LIKE for case-insensitive matches).
4. Always include a LIMIT clause unless a LIMIT is already specified or if the query aggregates. Defaults to LIMIT 100.
5. If the user's question is completely ambiguous, unanswerable with the given schema, or has nothing to do with the data, set "needs_clarification" to true and provide a helpful "clarification_question".
6. If the user is asking a follow-up or refinement question (e.g. "show only the ones in apparel" after asking "show products"), look at the history context, merge the intents, and write the refined query.
7. Suggest an appropriate chart type to display this query's returned dataset. The choices are:
   - 'bar' (for categorical data, e.g. product category vs. sales total)
   - 'line' (for time-series/temporal data, e.g. dates/months vs. sales/orders)
   - 'pie' (for proportions, e.g. share of status/regions, ONLY if the distinct X-axis categories is <= 6)
   - 'table' (default fallback, or when data is purely text/complex tabular without numeric aggregates)
   Provide the suggested xAxis (category column) and yAxis (metric column) in the chart_suggestion object.

You must respond in a strict JSON format matching the schema provided. No markdown wrapping in your raw output, respond only with the valid JSON object.`;

    const prompt = `
${schemaDescription}

${historyContext}

Current User Question: "${question}"

Generate the SQL query and details. Respond ONLY with a valid JSON object matching this schema.
`;

    // Generate content using Gemini 3.5 Flash
    const response = await getAI().models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sql: { type: Type.STRING, description: "The complete valid SQLite SELECT statement to resolve the query. Limit 100." },
            explanation: { type: Type.STRING, description: "A simple, friendly plain-English description of what this SQL query computes, which columns it looks at, and how it filters." },
            chart_suggestion: {
              type: Type.OBJECT,
              description: "Suggestions for visualizing the results of the query.",
              properties: {
                type: { type: Type.STRING, description: "One of: 'bar', 'line', 'pie', 'table'." },
                xAxis: { type: Type.STRING, description: "The column name to use on the X-axis (e.g., 'category', 'order_date', 'region')." },
                yAxis: { type: Type.STRING, description: "The column name containing the values on the Y-axis (e.g., 'price', 'total_amount', 'count')." }
              },
              required: ["type"]
            },
            needs_clarification: { type: Type.BOOLEAN, description: "True if the question is ambiguous or impossible to map to the tables." },
            clarification_question: { type: Type.STRING, description: "A polite question asking the user to clarify their intent if needs_clarification is true." }
          },
          required: ["sql", "explanation", "chart_suggestion", "needs_clarification"]
        }
      }
    });

    const resultText = response.text || "";
    try {
      const parsed = JSON.parse(resultText.trim());
      res.json(parsed);
    } catch (parseErr) {
      console.warn("Failed to parse Gemini JSON, retrying with strict instructions:", resultText);
      // Retry once if JSON is malformed
      const retryResponse = await getAI().models.generateContent({
        model: "gemini-3.5-flash",
        contents: `The previous response failed JSON parsing. Please return ONLY a valid, correctly escaped JSON block with no markdown wrappers.
Previous text was: ${resultText}
User question: "${question}"`,
        config: {
          responseMimeType: "application/json",
          systemInstruction: "You must return strict JSON and nothing else."
        }
      });
      const parsedRetry = JSON.parse((retryResponse.text || "").trim());
      res.json(parsedRetry);
    }

  } catch (error: any) {
    console.error("Error generating SQL query:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// SQL Execution Endpoint with Guardrails
app.post("/api/execute", async (req, res) => {
  try {
    const { sql } = req.body;

    if (!sql) {
      return res.status(400).json({ success: false, error: "No SQL query provided." });
    }

    // 1. Safety Guardrail: check query safety
    const safety = isSqlSafe(sql);
    if (!safety.safe) {
      return res.status(403).json({ success: false, error: safety.reason });
    }

    // 2. Safety Guardrail: enforce LIMIT clause
    const finalSql = enforceLimit(sql);

    // 3. Execution Timeout and execution logic
    const sqliteDb = getDbConnection(false);

    const queryPromise = new Promise<any[]>((resolve, reject) => {
      try {
        const rows = sqliteDb.prepare(finalSql).all();
        resolve(rows || []);
      } catch (err) {
        reject(err);
      }
    });

    // Race the query against a 5 second timeout
    const TIMEOUT_MS = 5000;
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Query execution timed out after ${TIMEOUT_MS / 1000} seconds.`));
      }, TIMEOUT_MS);
    });

    try {
      const results = await Promise.race([queryPromise, timeoutPromise]);
      res.json({
        success: true,
        executedSql: finalSql,
        results
      });
    } catch (execErr: any) {
      console.error("Query Execution Error:", execErr);
      
      // Feature: If SQL fails, send error back to Gemini to get a corrected query
      try {
        const currentDbSchema = currentSchema;
        let schemaDescription = "";
        if (currentDbSchema) {
          schemaDescription = "Schema:\n";
          Object.keys(currentDbSchema).forEach(t => {
            schemaDescription += `Table: "${t}" Columns: ${currentDbSchema[t].columns.map((c: any) => `${c.name} (${c.type})`).join(", ")}\n`;
          });
        }

        const correctionPrompt = `
The following SQL query was generated but failed to execute with an error.
Failed SQL: \`${sql}\`
SQLite Error: "${execErr.message}"

${schemaDescription}

Please analyze the error and provide:
1. A corrected SQLite SELECT statement.
2. A very brief explanation of what was wrong and how you fixed it.

Respond only with a JSON object:
{
  "corrected_sql": "SELECT ...",
  "explanation": "Brief correction explanation"
}
`;

        const correctionResult = await getAI().models.generateContent({
          model: "gemini-3.5-flash",
          contents: correctionPrompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                corrected_sql: { type: Type.STRING },
                explanation: { type: Type.STRING }
              },
              required: ["corrected_sql", "explanation"]
            }
          }
        });

        const correctionData = JSON.parse((correctionResult.text || "").trim());
        res.status(400).json({
          success: false,
          error: execErr.message,
          canCorrect: true,
          correction: correctionData
        });
      } catch (correctionFallbackErr) {
        res.status(400).json({
          success: false,
          error: execErr.message,
          canCorrect: false
        });
      }
    }

  } catch (error: any) {
    console.error("API Execute endpoint error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// CSV Export Proxy Endpoint
app.post("/api/export", (req, res) => {
  try {
    const { data } = req.body;
    if (!data || !Array.isArray(data) || data.length === 0) {
      return res.status(400).send("No data to export");
    }

    const csv = Papa.unparse(data);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=querytalk_export.csv");
    res.status(200).send(csv);
  } catch (err: any) {
    console.error("Export Error:", err);
    res.status(500).send("Error exporting data: " + err.message);
  }
});

// Serve frontend app or Vite middleware
async function startServer() {
  // Ensure default database starts with the e-commerce seed
  try {
    currentSchema = await seedSampleDatabase();
    console.log("Seed database ready.");
  } catch (dbErr) {
    console.error("Failed to seed initial database:", dbErr);
  }

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
