import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { generateBrandGuidelines } from "@/lib/google/gemini";

// Helper to get service client bypassing RLS for external submissions
function getSupabaseService() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Supabase service key is not configured.");
  }
  return createClient(supabaseUrl, supabaseServiceKey);
}

export async function GET(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Questionnaire ID is required" }, { status: 400 });
    }

    const supabase = getSupabaseService();
    const { data: response, error } = await supabase
      .from("brand_questionnaire_responses")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !response) {
      return NextResponse.json({ error: "Questionnaire not found" }, { status: 404 });
    }

    return NextResponse.json(response);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { id, responses, isComplete, respondentName, respondentPhone } = await request.json();
    if (!id) {
      return NextResponse.json({ error: "Questionnaire ID is required" }, { status: 400 });
    }

    const supabase = getSupabaseService();

    // 1. Fetch current status
    const { data: current, error: fetchError } = await supabase
      .from("brand_questionnaire_responses")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !current) {
      return NextResponse.json({ error: "Questionnaire not found" }, { status: 404 });
    }

    // Merge answers into current responses
    const mergedResponses = { ...current.responses, ...responses };

    // 2. Update responses table
    const { error: updateError } = await supabase
      .from("brand_questionnaire_responses")
      .update({
        responses: mergedResponses,
        is_complete: isComplete || false,
        respondent_name: respondentName || current.respondent_name,
        respondent_phone: respondentPhone || current.respondent_phone,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: `Update failed: ${updateError.message}` }, { status: 500 });
    }

    // 3. If marked complete, trigger brand creation and guidelines generation
    if (isComplete && current.brand_id) {
      // Update brand questionnaire status
      await supabase
        .from("brands")
        .update({ questionnaire_status: "completed" })
        .eq("id", current.brand_id);

      // Trigger AI guidelines generation asynchronously
      // We run this inside a try-catch so the API returns success even if AI generation fails/takes too long
      try {
        const brandName = mergedResponses.brandName || "My Brand";
        const guidelines = await generateBrandGuidelines(brandName, mergedResponses);

        // Save generated guidelines in DB
        await supabase.from("brand_guidelines").insert({
          brand_id: current.brand_id,
          version: 1,
          content: guidelines,
          document_format: "pdf",
          generated_by: "questionnaire",
        });

        // Update brand record with guidelines context
        await supabase
          .from("brands")
          .update({
            tagline: guidelines.brand_identity?.tagline || null,
            brand_voice: guidelines.verbal_identity?.tone_of_voice || null,
            brand_guidelines: guidelines,
          })
          .eq("id", current.brand_id);
      } catch (aiError) {
        console.error("AI Guidelines Generation failed during questionnaire complete:", aiError);
        // We still let the user complete questionnaire: we can let them retry guidelines generation in the brand dashboard
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
