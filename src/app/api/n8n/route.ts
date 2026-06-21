import { NextRequest, NextResponse } from "next/server";
import {
  listWorkflows,
  checkN8nHealth,
  type N8nWorkflowList,
} from "@/lib/n8n/client";

/**
 * GET /api/n8n
 *
 * Proxy to the n8n API. Returns workflow list and health status.
 * This route authenticates via Supabase middleware, so only
 * logged-in users can call it.
 */
export async function GET(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action") || "health";

  try {
    switch (action) {
      case "health": {
        const healthy = await checkN8nHealth();
        return NextResponse.json({ healthy });
      }

      case "workflows": {
        const workflows: N8nWorkflowList = await listWorkflows();
        return NextResponse.json(workflows);
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 },
        );
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "n8n connection failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
