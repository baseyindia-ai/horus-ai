/**
 * n8n REST API client.
 *
 * Communicates with the locally-hosted n8n instance via Docker
 * internal network (container-to-container) or localhost fallback.
 * All calls go through the Next.js API proxy routes to avoid
 * exposing n8n directly to the browser.
 */

// In Docker: n8n service is reachable at http://n8n:5678
// In local dev: n8n is at http://localhost:5678
const N8N_BASE_URL =
  process.env.N8N_INTERNAL_URL || "http://localhost:5678";

const N8N_API_KEY = process.env.N8N_API_KEY || "";

interface N8nRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
}

async function n8nFetch<T>(
  path: string,
  options: N8nRequestOptions = {},
): Promise<T> {
  const { method = "GET", body, headers = {} } = options;

  const res = await fetch(`${N8N_BASE_URL}/api/v1${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(N8N_API_KEY ? { "X-N8N-API-KEY": N8N_API_KEY } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => "Unknown error");
    throw new Error(`n8n API error ${res.status}: ${errorText}`);
  }

  return res.json() as Promise<T>;
}

// ============================================================
// Types
// ============================================================

export interface N8nWorkflow {
  id: string;
  name: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  tags?: { id: string; name: string }[];
  nodes?: N8nNode[];
  connections?: Record<string, unknown>;
}

export interface N8nNode {
  id: string;
  name: string;
  type: string;
  position: [number, number];
  parameters: Record<string, unknown>;
}

export interface N8nExecution {
  id: string;
  finished: boolean;
  mode: string;
  startedAt: string;
  stoppedAt?: string;
  workflowId: string;
  status: "success" | "error" | "waiting" | "running";
}

export interface N8nWorkflowList {
  data: N8nWorkflow[];
  nextCursor?: string;
}

export interface N8nExecutionList {
  data: N8nExecution[];
  nextCursor?: string;
}

// ============================================================
// Workflow CRUD
// ============================================================

export async function listWorkflows(): Promise<N8nWorkflowList> {
  return n8nFetch<N8nWorkflowList>("/workflows");
}

export async function getWorkflow(id: string): Promise<N8nWorkflow> {
  return n8nFetch<N8nWorkflow>(`/workflows/${id}`);
}

export async function createWorkflow(
  workflow: Partial<N8nWorkflow>,
): Promise<N8nWorkflow> {
  return n8nFetch<N8nWorkflow>("/workflows", {
    method: "POST",
    body: workflow,
  });
}

export async function updateWorkflow(
  id: string,
  workflow: Partial<N8nWorkflow>,
): Promise<N8nWorkflow> {
  return n8nFetch<N8nWorkflow>(`/workflows/${id}`, {
    method: "PATCH",
    body: workflow,
  });
}

export async function deleteWorkflow(id: string): Promise<void> {
  await n8nFetch(`/workflows/${id}`, { method: "DELETE" });
}

export async function activateWorkflow(id: string): Promise<N8nWorkflow> {
  return n8nFetch<N8nWorkflow>(`/workflows/${id}/activate`, {
    method: "POST",
  });
}

export async function deactivateWorkflow(id: string): Promise<N8nWorkflow> {
  return n8nFetch<N8nWorkflow>(`/workflows/${id}/deactivate`, {
    method: "POST",
  });
}

// ============================================================
// Executions
// ============================================================

export async function listExecutions(
  workflowId?: string,
): Promise<N8nExecutionList> {
  const query = workflowId ? `?workflowId=${workflowId}` : "";
  return n8nFetch<N8nExecutionList>(`/executions${query}`);
}

export async function getExecution(id: string): Promise<N8nExecution> {
  return n8nFetch<N8nExecution>(`/executions/${id}`);
}

// ============================================================
// Health check
// ============================================================

export async function checkN8nHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${N8N_BASE_URL}/healthz`, {
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
