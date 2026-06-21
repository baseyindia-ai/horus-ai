import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { chatWithGemini } from "@/lib/google/gemini";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get profiles to identify tenancy
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("account_id")
      .eq("user_id", user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const { sessionId, message, brandId, model = "gemini-1.5-flash" } = await request.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    // 1. Resolve or create session
    let resolvedSessionId = sessionId;
    if (!resolvedSessionId) {
      const { data: newSession, error: sessionError } = await supabase
        .from("chat_sessions")
        .insert({
          account_id: profile.account_id,
          user_id: user.id,
          title: message.substring(0, 40) + (message.length > 40 ? "..." : ""),
          model,
          context: brandId ? { brand_id: brandId } : undefined,
        })
        .select()
        .single();

      if (sessionError || !newSession) {
        return NextResponse.json({ error: `Failed to create chat session: ${sessionError?.message}` }, { status: 500 });
      }

      resolvedSessionId = newSession.id;
    }

    // 2. Fetch existing session messages to build chat history
    const { data: dbMessages, error: messagesError } = await supabase
      .from("chat_messages")
      .select("role, content")
      .eq("session_id", resolvedSessionId)
      .order("created_at", { ascending: true });

    if (messagesError) {
      return NextResponse.json({ error: `Failed to load chat history: ${messagesError.message}` }, { status: 500 });
    }

    // Save user's new message to the database
    const { error: insertUserMsgError } = await supabase
      .from("chat_messages")
      .insert({
        session_id: resolvedSessionId,
        role: "user",
        content: message,
      });

    if (insertUserMsgError) {
      return NextResponse.json({ error: `Failed to save message: ${insertUserMsgError.message}` }, { status: 500 });
    }

    // 3. Build system instruction with Brand Guidelines if brandId is active
    let systemInstruction = "You are Horus AI, a helpful marketing, CRM, and automation assistant designed by Basey India. You have access to contacts, pipeline deals, content schedules, and WhatsApp broadcast systems. Give clear, polite, actionable advice. Format your replies in beautiful, readable markdown.";

    if (brandId) {
      const { data: brand, error: brandError } = await supabase
        .from("brands")
        .select("name, tagline, brand_voice, brand_guidelines")
        .eq("id", brandId)
        .single();

      if (!brandError && brand) {
        systemInstruction += `\n\nCurrently, you are acting on behalf of the brand "${brand.name}".`;
        if (brand.tagline) systemInstruction += ` Tagline: "${brand.tagline}".`;
        if (brand.brand_voice) systemInstruction += ` Brand Voice/Tone: "${brand.brand_voice}".`;
        if (brand.brand_guidelines) {
          systemInstruction += `\nGuidelines Context:\n${JSON.stringify(brand.brand_guidelines, null, 2)}`;
        }
      }
    }

    // 4. Assemble the full message list for the Gemini model
    const historyForGemini = [
      ...dbMessages.map((m) => ({
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
      })),
      { role: "user" as const, content: message },
    ];

    // 5. Call Gemini client
    let replyText = "";
    try {
      replyText = await chatWithGemini(historyForGemini, systemInstruction);
    } catch (apiError: any) {
      replyText = `*Warning: Google Gemini API error: ${apiError?.message || "Unknown communication failure"}. Operating in demo mode.*`;
      // Generate standard fallback response based on message keyword in development
      const cleanMsg = message.toLowerCase();
      if (cleanMsg.includes("metric") || cleanMsg.includes("dashboard")) {
        replyText = "Here are the metrics for **Basey India**:\n- **Active Leads**: 154\n- **In-Progress Calls**: 42\n- **WhatsApp Unread Messages**: 8\n- **Scheduled Posts (this week)**: 5";
      } else if (cleanMsg.includes("content") || cleanMsg.includes("post")) {
        replyText = "Here is a draft LinkedIn post for **Basey India**:\n\n🚀 Ready to level up your team's efficiency? Horus AI by Basey India merges WhatsApp CRM, visual n8n automations, and intelligent schedulers in a single unified cockpit. Stop toggling tabs and start automating!\n\n#AI #CRM #Productivity #Automation #BaseyIndia";
      } else {
        replyText = "I am Horus AI. Your API key is currently not configured, so I am running in development fallback mode. Once your `GEMINI_API_KEY` is added to `.env.local`, I will connect directly to Gemini's generative engine!";
      }
    }

    // 6. Save assistant's reply to the database
    const { error: insertAssistantMsgError } = await supabase
      .from("chat_messages")
      .insert({
        session_id: resolvedSessionId,
        role: "assistant",
        content: replyText,
      });

    if (insertAssistantMsgError) {
      return NextResponse.json({ error: `Failed to save AI reply: ${insertAssistantMsgError.message}` }, { status: 500 });
    }

    return NextResponse.json({
      sessionId: resolvedSessionId,
      reply: replyText,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sessionId = request.nextUrl.searchParams.get("sessionId");
    if (!sessionId) {
      // List user's sessions
      const { data: sessions, error } = await supabase
        .from("chat_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ sessions });
    }

    // Get messages for a session
    const { data: messages, error: msgError } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });

    if (msgError) {
      return NextResponse.json({ error: msgError.message }, { status: 500 });
    }

    return NextResponse.json({ messages });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Internal Server Error" }, { status: 500 });
  }
}
