import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("account_id")
      .eq("user_id", user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const { data: brands, error } = await supabase
      .from("brands")
      .select("*")
      .eq("account_id", profile.account_id)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json({ brands });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("account_id")
      .eq("user_id", user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const { name, industry } = await request.json();

    if (!name) {
      return NextResponse.json({ error: "Brand name is required" }, { status: 400 });
    }

    // 1. Create Brand record
    const { data: brand, error: brandError } = await supabase
      .from("brands")
      .insert({
        account_id: profile.account_id,
        name,
        industry: industry || null,
        questionnaire_status: "in_progress",
        created_by: user.id,
      })
      .select()
      .single();

    if (brandError || !brand) {
      return NextResponse.json({ error: `Failed to create brand: ${brandError?.message || "Unknown error"}` }, { status: 500 });
    }

    // 2. Create Questionnaire response record
    const { data: qResp, error: qError } = await supabase
      .from("brand_questionnaire_responses")
      .insert({
        account_id: profile.account_id,
        brand_id: brand.id,
        responses: { brandName: name, industry: industry || "" },
      })
      .select()
      .single();

    if (qError || !qResp) {
      return NextResponse.json({ error: `Failed to create questionnaire record: ${qError?.message || "Unknown error"}` }, { status: 500 });
    }

    // Return the response ID for link construction
    return NextResponse.json({
      brand,
      questionnaireId: qResp.id,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
