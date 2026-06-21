import { readSheetRows } from "./sheets";

export interface FormResponse {
  timestamp: string;
  respondentEmail?: string;
  brandName: string;
  answers: Record<string, string>;
}

/**
 * Fetch and structure form responses from a linked Google Sheet.
 * In Google Forms, responses are written as rows where the first row contains the questions (headers)
 * and subsequent rows contain timestamps and answers.
 */
export async function fetchFormResponsesFromSheet(sheetId: string, range: string = "Form Responses 1!A:Z"): Promise<FormResponse[]> {
  try {
    const rows = await readSheetRows(sheetId, range);
    if (rows.length < 2) {
      return [];
    }

    const headers = rows[0].map(h => String(h).trim());
    const dataRows = rows.slice(1);

    // Find email and brand name columns
    const timestampIdx = headers.findIndex(h => h.toLowerCase().includes("timestamp"));
    const emailIdx = headers.findIndex(h => h.toLowerCase().includes("email"));
    const brandNameIdx = headers.findIndex(h => 
      h.toLowerCase().includes("brand name") || 
      h.toLowerCase().includes("company name") ||
      h.toLowerCase() === "name"
    );

    return dataRows.map(row => {
      const answers: Record<string, string> = {};
      
      headers.forEach((header, index) => {
        if (index === timestampIdx || index === emailIdx || index === brandNameIdx) {
          return;
        }
        answers[header] = String(row[index] || "").trim();
      });

      return {
        timestamp: timestampIdx !== -1 ? String(row[timestampIdx] || "") : new Date().toISOString(),
        respondentEmail: emailIdx !== -1 ? String(row[emailIdx] || "") : undefined,
        brandName: brandNameIdx !== -1 ? String(row[brandNameIdx] || "") : "Unnamed Brand",
        answers,
      };
    });
  } catch (error) {
    console.error("Failed to fetch form responses from Google Sheet:", error);
    throw new Error(`Google Sheets fetch failed. Check that sheet ID is correct and shared with the service account. Error: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}
