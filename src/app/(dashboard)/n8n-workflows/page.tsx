"use client";

import { useState, useEffect } from "react";
import { Bot, Workflow, LayoutGrid, CheckCircle2, AlertTriangle, ExternalLink, Loader2 } from "lucide-react";
import { AiAgentBuilder } from "@/components/n8n/ai-agent-builder";
import { Button } from "@/components/ui/button";

interface WorkflowItem {
  id: string;
  name: string;
  active: boolean;
  updatedAt: string;
}

export default function N8nWorkflowsPage() {
  const [activeTab, setActiveTab] = useState<"workflows" | "agent-builder" | "templates">("workflows");
  const [n8nConnected, setN8nConnected] = useState(false);
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Compute n8n external URL dynamically
  const [n8nExternalUrl, setN8nExternalUrl] = useState("http://localhost:5678");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const hostname = window.location.hostname;
      const protocol = window.location.protocol;
      setN8nExternalUrl(`${protocol}//${hostname}:5678`);
    }
  }, []);

  // Check health & fetch workflows
  useEffect(() => {
    async function initN8n() {
      setLoading(true);
      try {
        const healthRes = await fetch("/api/n8n?action=health");
        if (healthRes.ok) {
          const healthData = await healthRes.json();
          setN8nConnected(healthData.healthy);

          if (healthData.healthy) {
            const listRes = await fetch("/api/n8n?action=workflows");
            if (listRes.ok) {
              const listData = await listRes.json();
              setWorkflows(listData.data || []);
            }
          } else {
            // Fallback mock workflows in demo mode
            setWorkflows([
              { id: "wf_1", name: "WhatsApp Lead Autoresponder", active: true, updatedAt: new Date().toISOString() },
              { id: "wf_2", name: "Google Sheets Sync Automator", active: true, updatedAt: new Date().toISOString() },
              { id: "wf_3", name: "Zoho CRM Deal Alerts", active: false, updatedAt: new Date().toISOString() },
            ]);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    initN8n();
  }, []);

  const TEMPLATES = [
    {
      title: "Brand Questionnaire",
      description: "Collect brand guidelines via WhatsApp and generate brand documents",
      icon: "📋",
    },
    {
      title: "AI Content Generator",
      description: "Generate social media content using Gemini AI based on brand identity",
      icon: "🧠",
    },
    {
      title: "Lead Scoring",
      description: "Automatically score and tag leads based on engagement",
      icon: "⭐",
    },
    {
      title: "Auto-Responder",
      description: "AI-powered WhatsApp responses with context-aware replies",
      icon: "🤖",
    },
    {
      title: "CRM Sync",
      description: "Sync contacts and deals between Supabase and Zoho CRM",
      icon: "🔄",
    },
    {
      title: "Social Media Scheduler",
      description: "Schedule and publish content across multiple platforms",
      icon: "📅",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">
            n8n Automations
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure visual workflows, build custom AI agents, and manage integrations
          </p>
        </div>
        <a
          href={n8nExternalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
        >
          Take me to n8n Canvas <ExternalLink className="size-4" />
        </a>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setActiveTab("workflows")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
            activeTab === "workflows"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Workflow className="size-4" />
          n8n Canvas Manager
        </button>
        <button
          onClick={() => setActiveTab("agent-builder")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
            activeTab === "agent-builder"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Bot className="size-4" />
          AI Agent Builder
        </button>
        <button
          onClick={() => setActiveTab("templates")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
            activeTab === "templates"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <LayoutGrid className="size-4" />
          Templates
        </button>
      </div>

      {/* Tab Panel contents */}
      {activeTab === "workflows" && (
        <div className="space-y-4">
          {/* Status banner */}
          <div className={`rounded-xl border p-4 flex items-center justify-between ${
            n8nConnected ? "bg-emerald-500/10 border-emerald-500/30" : "bg-amber-500/10 border-amber-500/30"
          }`}>
            <div className="flex items-center gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                n8nConnected ? "bg-emerald-500/20 text-emerald-500" : "bg-amber-500/20 text-amber-500"
              }`}>
                {n8nConnected ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}
              </div>
              <div>
                <h3 className={`text-sm font-semibold ${n8nConnected ? "text-emerald-500" : "text-amber-500"}`}>
                  {n8nConnected ? "n8n Connected" : "n8n Running in Demo Mode"}
                </h3>
                <p className="text-xs text-muted-foreground leading-normal">
                  {n8nConnected
                    ? "Next.js successfully communicating with your local self-hosted docker n8n server."
                    : "No local n8n server detected at localhost:5678. Showing mock flows for development."}
                </p>
              </div>
            </div>
            {!n8nConnected && (
              <span className="text-[10px] uppercase font-semibold tracking-wider text-amber-500 px-2 py-1 bg-amber-500/10 rounded-lg">
                Demo
              </span>
            )}
          </div>

          {/* List Workflows */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="p-4 border-b border-border bg-muted/10">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Current n8n Canvas Configurations
              </h3>
            </div>
            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-2">
                <Loader2 className="size-6 animate-spin text-primary" />
                <p className="text-xs text-muted-foreground font-medium">Fetching active workflows...</p>
              </div>
            ) : workflows.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center max-w-sm mx-auto">
                <span className="text-xl">⚡</span>
                <p className="mt-2 text-xs text-muted-foreground">
                  No active workflows yet. Click "Take me to n8n Canvas" to start building.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {workflows.map((wf) => (
                  <div key={wf.id} className="flex items-center justify-between p-4 hover:bg-muted/30 transition-colors">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">⚡</span>
                      <div>
                        <h4 className="text-sm font-semibold text-foreground">{wf.name}</h4>
                        <p className="text-[10px] text-muted-foreground">
                          Last edited: {new Date(wf.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        wf.active ? "bg-emerald-500/15 text-emerald-500" : "bg-muted text-muted-foreground"
                      }`}>
                        {wf.active ? "Active" : "Inactive"}
                      </span>
                      <a
                        href={`${n8nExternalUrl}/workflow/${wf.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                      >
                        Edit in Tab <ExternalLink className="size-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "agent-builder" && (
        <div>
          <AiAgentBuilder />
        </div>
      )}

      {activeTab === "templates" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TEMPLATES.map((workflow) => (
            <div
              key={workflow.title}
              className="group relative flex flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">{workflow.icon}</span>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-foreground">
                    {workflow.title}
                  </h3>
                  <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-medium uppercase text-amber-400">
                    Template
                  </span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {workflow.description}
              </p>
              <a
                href={n8nExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-auto w-full rounded-lg bg-primary/10 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/20 text-center flex items-center justify-center gap-1.5"
              >
                Use Template <ExternalLink className="size-3" />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
