import { google } from "googleapis";
import { createClient } from "@supabase/supabase-js";

const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "";
const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
  ? process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.replace(/\\n/g, "\n")
  : "";

export function getGoogleAuth() {
  if (!clientEmail || !privateKey || clientEmail === "your-service-account-email@your-project.iam.gserviceaccount.com") {
    return null;
  }
  return new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/drive"
    ]
  });
}

export async function checkSheetsStatus(): Promise<boolean> {
  const auth = getGoogleAuth();
  return !!auth;
}

/**
 * Creates a brand new Google Spreadsheet, returns its ID
 */
export async function createSpreadsheet(title: string): Promise<string> {
  const auth = getGoogleAuth();
  if (!auth) {
    throw new Error("Google Service Account credentials are not configured.");
  }

  const sheets = google.sheets({ version: "v4", auth });
  const response = await sheets.spreadsheets.create({
    requestBody: {
      properties: {
        title,
      },
    },
  });

  const spreadsheetId = response.data.spreadsheetId;
  if (!spreadsheetId) {
    throw new Error("Failed to retrieve new Spreadsheet ID");
  }

  // Grant read/write permission to the service account and make sure it's shareable
  // Note: For a user to see it, they can manually grant access or share by domain.
  return spreadsheetId;
}

/**
 * Reads all rows from a spreadsheet range
 */
export async function readSheetRows(sheetId: string, range: string): Promise<any[][]> {
  const auth = getGoogleAuth();
  if (!auth) {
    throw new Error("Google Service Account credentials are not configured.");
  }

  const sheets = google.sheets({ version: "v4", auth });
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range,
  });

  return response.data.values || [];
}

/**
 * Appends a row of values to a Google Sheet
 */
export async function appendSheetRow(sheetId: string, range: string, values: any[]): Promise<void> {
  const auth = getGoogleAuth();
  if (!auth) {
    throw new Error("Google Service Account credentials are not configured.");
  }

  const sheets = google.sheets({ version: "v4", auth });
  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range,
    valueInputOption: "RAW",
    requestBody: {
      values: [values],
    },
  });
}

/**
 * Syncs a database table's records (e.g. leads, contacts, call_logs) to a Google Spreadsheet
 */
export async function syncTableToSheet(
  accountId: string,
  tableName: string,
  sheetId: string,
  sheetName: string = "Sheet1"
): Promise<{ rowCount: number }> {
  const auth = getGoogleAuth();
  if (!auth) {
    throw new Error("Google Service Account credentials are not configured.");
  }

  // We need to fetch rows from the Supabase table using the service role client
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Supabase service key is not configured.");
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const { data: rows, error } = await supabase
    .from(tableName)
    .select("*")
    .eq("account_id", accountId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch data from table ${tableName}: ${error.message}`);
  }

  if (!rows || rows.length === 0) {
    return { rowCount: 0 };
  }

  const sheets = google.sheets({ version: "v4", auth });

  // Get keys for table headers
  const headers = Object.keys(rows[0]);
  const sheetValues = [
    headers, // header row
    ...rows.map((row: any) =>
      headers.map((header) => {
        const val = row[header];
        if (val === null || val === undefined) return "";
        if (typeof val === "object") return JSON.stringify(val);
        return String(val);
      })
    ),
  ];

  // Overwrite the sheet entirely by clearing and updating
  await sheets.spreadsheets.values.clear({
    spreadsheetId: sheetId,
    range: `${sheetName}!A:Z`,
  });

  await sheets.spreadsheets.values.update({
    spreadsheetId: sheetId,
    range: `${sheetName}!A1`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: sheetValues,
    },
  });

  return { rowCount: rows.length };
}
