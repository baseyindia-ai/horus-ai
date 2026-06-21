import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateSocialMediaContent } from "@/lib/google/gemini";
import { publishSocialPost } from "@/lib/zoho/social";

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

    const brandId = request.nextUrl.searchParams.get("brandId");

    let query = supabase
      .from("content_items")
      .select("*")
      .eq("account_id", profile.account_id);

    if (brandId && brandId !== "all") {
      query = query.eq("brand_id", brandId);
    }

    const { data: items, error } = await query.order("created_at", { ascending: false });
    if (error) throw error;

    return NextResponse.json({ items });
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

    const body = await request.json();
    const { action } = body;

    // A. Generate AI social media post content
    if (action === "generate") {
      const { brandId, topic, platform } = body;
      if (!brandId || !topic || !platform) {
        return NextResponse.json({ error: "brandId, topic, and platform are required" }, { status: 400 });
      }

      const { data: brand, error: brandError } = await supabase
        .from("brands")
        .select("name, brand_guidelines")
        .eq("id", brandId)
        .single();

      if (brandError || !brand) {
        return NextResponse.json({ error: "Brand guidelines not found" }, { status: 404 });
      }

      const aiResponse = await generateSocialMediaContent(
        brand.name,
        brand.brand_guidelines || {},
        topic,
        platform
      );

      return NextResponse.json(aiResponse);
    }

    // B. Publish post via Zoho Social
    if (action === "publish") {
      const { id } = body;
      if (!id) {
        return NextResponse.json({ error: "Post ID is required" }, { status: 400 });
      }

      const { data: post, error: postError } = await supabase
        .from("content_items")
        .select("*")
        .eq("id", id)
        .single();

      if (postError || !post) {
        return NextResponse.json({ error: "Content item not found" }, { status: 404 });
      }

      // Publish post via Zoho client
      const platforms = Array.isArray(post.platforms) ? post.platforms : [post.platforms];
      const result = await publishSocialPost(platforms, post.body, post.media_urls || []);

      // Update post status to published
      await supabase
        .from("content_items")
        .update({
          status: "published",
          published_at: new Date().toISOString(),
          publish_results: result,
        })
        .eq("id", id);

      return NextResponse.json({ success: true, result });
    }

    // C. Create content item
    const { title, contentBody, brandId, platforms, scheduledAt, hashtags } = body;
    const { data: newItem, error: createError } = await supabase
      .from("content_items")
      .insert({
        account_id: profile.account_id,
        brand_id: brandId || null,
        title: title || "Untitled Social Post",
        body: contentBody,
        platforms: platforms || [],
        hashtags: hashtags || [],
        scheduled_at: scheduledAt || null,
        status: scheduledAt ? "scheduled" : "draft",
        created_by: user.id,
      })
      .select()
      .single();

    if (createError || !newItem) {
      return NextResponse.json({ error: `Failed to create item: ${createError?.message || "Unknown error"}` }, { status: 500 });
    }

    return NextResponse.json({ item: newItem });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
