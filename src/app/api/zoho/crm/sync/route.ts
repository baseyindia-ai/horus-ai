import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncZohoLeadsToDatabase, createZohoLead } from "@/lib/zoho/crm";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("account_id")
      .eq("user_id", user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const { action, leadId } = await request.json().catch(() => ({ action: "sync" }));

    if (action === "push" && leadId) {
      // Fetch lead from DB
      const { data: lead, error: fetchError } = await supabase
        .from("leads")
        .select("*")
        .eq("id", leadId)
        .single();

      if (fetchError || !lead) {
        return NextResponse.json({ error: "Lead not found" }, { status: 404 });
      }

      // Push to Zoho
      const zohoId = await createZohoLead({
        name: lead.name,
        email: lead.email || undefined,
        phone: lead.phone || undefined,
        company: lead.company || undefined,
        source: lead.source || undefined,
        description: lead.notes || undefined,
      });

      // Update lead in DB
      const { error: updateError } = await supabase
        .from("leads")
        .update({ zoho_lead_id: zohoId })
        .eq("id", leadId);

      if (updateError) {
        return NextResponse.json({ error: `Lead updated in Zoho but failed to update locally: ${updateError.message}` }, { status: 500 });
      }

      return NextResponse.json({ success: true, zohoLeadId: zohoId });
    }

    // Default action: Pull leads from Zoho CRM into local DB
    const { importedCount } = await syncZohoLeadsToDatabase(profile.account_id);
    return NextResponse.json({ success: true, importedCount });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
