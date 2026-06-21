import { getZohoAccessToken } from "./auth";
import { createClient } from "@supabase/supabase-js";

const ZOHO_CRM_API_URL = process.env.ZOHO_CRM_API_URL || "https://www.zohoapis.in/crm/v2";

function isConfigured(): boolean {
  return (
    !!process.env.ZOHO_CLIENT_ID &&
    process.env.ZOHO_CLIENT_ID !== "your-zoho-client-id"
  );
}

/**
 * Creates a lead in Zoho CRM. Returns the Zoho CRM Lead ID.
 */
export async function createZohoLead(lead: {
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  source?: string;
  description?: string;
}): Promise<string> {
  if (!isConfigured()) {
    // Return dummy Zoho ID in demo mode
    return `zoho_lead_demo_${Math.random().toString(36).substring(7)}`;
  }

  try {
    const token = await getZohoAccessToken();
    
    // Split name into first and last name (Zoho CRM requires Last_Name)
    const nameParts = lead.name.trim().split(" ");
    const firstName = nameParts.slice(0, -1).join(" ") || "";
    const lastName = nameParts[nameParts.length - 1] || "Unknown";

    const response = await fetch(`${ZOHO_CRM_API_URL}/Leads`, {
      method: "POST",
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: [
          {
            First_Name: firstName || undefined,
            Last_Name: lastName,
            Email: lead.email || undefined,
            Phone: lead.phone || undefined,
            Company: lead.company || "Basey India Lead",
            Lead_Source: lead.source || "Horus Platform",
            Description: lead.description || undefined,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Zoho CRM Lead creation failed: ${response.status} - ${errText}`);
    }

    const resData = await response.json();
    if (resData.data && resData.data[0] && resData.data[0].details) {
      return resData.data[0].details.id;
    }
    
    throw new Error("Zoho CRM response did not contain Lead ID details");
  } catch (error) {
    console.error("Zoho CRM Lead creation failed, fallback to mock ID:", error);
    return `zoho_lead_fallback_${Date.now()}`;
  }
}

/**
 * Sync leads from Zoho CRM back into Supabase leads table
 */
export async function syncZohoLeadsToDatabase(
  accountId: string
): Promise<{ importedCount: number }> {
  if (!isConfigured()) {
    // Return zero in demo mode
    return { importedCount: 0 };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Supabase service key is not configured.");
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const token = await getZohoAccessToken();
    const response = await fetch(`${ZOHO_CRM_API_URL}/Leads?fields=id,First_Name,Last_Name,Email,Phone,Company,Lead_Source,Lead_Status`, {
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Zoho CRM fetch failed: ${response.status}`);
    }

    const resData = await response.json();
    const zohoLeads = resData.data || [];

    let importedCount = 0;

    for (const zl of zohoLeads) {
      const name = `${zl.First_Name || ""} ${zl.Last_Name || ""}`.trim();
      const zohoLeadId = zl.id;

      // Upsert lead in Supabase based on zoho_lead_id
      const { data, error } = await supabase
        .from("leads")
        .upsert(
          {
            account_id: accountId,
            name: name || "Zoho Sync Lead",
            email: zl.Email || null,
            phone: zl.Phone || null,
            company: zl.Company || null,
            source: "import",
            status: mapZohoStatus(zl.Lead_Status),
            zoho_lead_id: zohoLeadId,
          },
          { onConflict: "zoho_lead_id" }
        )
        .select();

      if (error) {
        console.error(`Error syncing Zoho lead ${zohoLeadId}:`, error.message);
      } else {
        importedCount++;
      }
    }

    return { importedCount };
  } catch (error) {
    console.error("Zoho CRM sync failed:", error);
    throw error;
  }
}

/**
 * Maps Zoho Lead_Status string to our database status constraint
 */
function mapZohoStatus(zohoStatus: string): "new" | "contacted" | "qualified" | "proposal" | "negotiation" | "won" | "lost" | "junk" {
  if (!zohoStatus) return "new";
  const status = zohoStatus.toLowerCase();
  if (status.includes("contacted")) return "contacted";
  if (status.includes("qualified")) return "qualified";
  if (status.includes("proposal") || status.includes("pre-proposal")) return "proposal";
  if (status.includes("negotiation")) return "negotiation";
  if (status.includes("won") || status.includes("acquired")) return "won";
  if (status.includes("lost")) return "lost";
  if (status.includes("junk") || status.includes("spam")) return "junk";
  return "new";
}
