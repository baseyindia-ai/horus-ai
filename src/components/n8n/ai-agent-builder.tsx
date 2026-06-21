"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Sparkles,
  Settings2,
  Wrench,
  Play,
  FileCode,
  CheckCircle,
  Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Tool {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

export function AiAgentBuilder() {
  const [agentName, setAgentName] = useState("Marketing Copilot");
  const [model, setModel] = useState("gemini-1.5-flash");
  const [temperature, setTemperature] = useState(0.7);
  const [systemPrompt, setSystemPrompt] = useState(
    "You are an assistant for Basey India. Help draft social posts, manage contacts, and synchronize leads."
  );

  const [tools, setTools] = useState<Tool[]>([
    { id: "whatsapp", name: "Send WhatsApp Broadcast", description: "Allows the agent to send automated WhatsApp messages", enabled: true },
    { id: "sheets", name: "Write Google Sheets", description: "Append rows and sync CRM tables", enabled: true },
    { id: "drive", name: "Google Drive Upload", description: "Upload guidelines documents or media assets", enabled: false },
    { id: "crm", name: "Zoho CRM Sync", description: "Create leads and update deal status", enabled: false },
  ]);

  const [generatedJson, setGeneratedJson] = useState<string | null>(null);

  const toggleTool = (id: string) => {
    setTools((prev) =>
      prev.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t))
    );
  };

  const handleGenerateWorkflow = () => {
    // Construct a simulated n8n workflow JSON representation based on selections
    const n8nWorkflow = {
      meta: {
        templateId: "horus-ai-agent-v1",
      },
      nodes: [
        {
          parameters: {},
          id: "trigger-node-id",
          name: "On WhatsApp Message",
          type: "n8n-nodes-base.webhook",
          typeVersion: 1,
          position: [100, 300],
        },
        {
          parameters: {
            modelName: model,
            options: {
              temperature,
            },
          },
          id: "model-node-id",
          name: "Gemini Model",
          type: "n8n-nodes-base.googleGemini",
          typeVersion: 1,
          position: [300, 450],
        },
        {
          parameters: {
            systemMessage: systemPrompt,
          },
          id: "agent-node-id",
          name: agentName,
          type: "n8n-nodes-base.advancedAgent",
          typeVersion: 1,
          position: [300, 300],
        },
        ...tools
          .filter((t) => t.enabled)
          .map((t, idx) => ({
            parameters: {},
            id: `tool-${t.id}-id`,
            name: t.name,
            type: `n8n-nodes-base.${t.id}Tool`,
            typeVersion: 1,
            position: [500, 200 + idx * 100],
          })),
      ],
      connections: {
        "On WhatsApp Message": {
          main: [[{ node: agentName, type: "main", index: 0 }]],
        },
        "Gemini Model": {
          ai_languageModel: [[{ node: agentName, type: "ai_languageModel", index: 0 }]],
        },
      },
    };

    // Store generated JSON
    setGeneratedJson(JSON.stringify(n8nWorkflow, null, 2));
    toast.success("n8n Agent Workflow JSON successfully generated!");
  };

  const handleCopyJson = () => {
    if (generatedJson) {
      navigator.clipboard.writeText(generatedJson);
      toast.success("Workflow JSON copied to clipboard!");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Configuration Panel */}
      <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Settings2 className="size-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">
            Configure AI Agent
          </h3>
        </div>

        <div className="space-y-4">
          {/* Agent Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              Agent Name
            </label>
            <Input
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              className="bg-card border-border text-foreground placeholder:text-muted-foreground"
            />
          </div>

          {/* Model Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              Cognitive Model
            </label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/20"
            >
              <option value="gemini-1.5-flash">Gemini 1.5 Flash (Fast)</option>
              <option value="gemini-1.5-pro">Gemini 1.5 Pro (Deep)</option>
              <option value="gpt-4o">OpenAI GPT-4o</option>
            </select>
          </div>

          {/* Temperature Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-muted-foreground">
                Temperature (Creativity)
              </label>
              <span className="text-xs font-mono text-primary font-semibold">
                {temperature}
              </span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full h-1.5 rounded-lg bg-muted appearance-none cursor-pointer accent-primary"
            />
          </div>

          {/* System Instruction */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              System Instruction / Character
            </label>
            <textarea
              rows={4}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>

        {/* Tools Selector */}
        <div className="space-y-3">
          <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
            <Wrench className="size-3.5" />
            Agent Tools & Permissions
          </label>
          <div className="grid gap-2">
            {tools.map((t) => (
              <div
                key={t.id}
                onClick={() => toggleTool(t.id)}
                className={`flex items-start justify-between rounded-lg border p-3 cursor-pointer transition-colors ${
                  t.enabled
                    ? "border-primary/30 bg-primary/5 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                }`}
              >
                <div>
                  <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    {t.name}
                    {t.enabled && (
                      <CheckCircle className="size-3 text-emerald-500 fill-emerald-500/10" />
                    )}
                  </h4>
                  <p className="text-[10px] text-muted-foreground leading-normal mt-0.5">
                    {t.description}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={t.enabled}
                  readOnly
                  className="rounded border-border text-primary focus:ring-primary/20 cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>

        <Button
          onClick={handleGenerateWorkflow}
          className="mt-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold flex items-center gap-2"
        >
          <Play className="size-4" />
          Export to n8n Agent Workflow
        </Button>
      </div>

      {/* Output Panel */}
      <div className="flex flex-col rounded-xl border border-border bg-card overflow-hidden">
        <div className="p-5 border-b border-border bg-muted/20 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <FileCode className="size-3.5" />
            Generated n8n JSON
          </span>
          {generatedJson && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyJson}
              className="border-border text-muted-foreground hover:bg-muted text-xs h-8 px-2.5 flex items-center gap-1.5"
            >
              <Copy className="size-3.5" />
              Copy
            </Button>
          )}
        </div>

        <div className="flex-1 min-h-[300px] bg-muted/50 p-4 font-mono text-[11px] leading-relaxed text-muted-foreground overflow-auto">
          {generatedJson ? (
            <pre className="text-foreground">{generatedJson}</pre>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center max-w-xs mx-auto gap-3 py-16">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary text-lg">
                <Sparkles className="size-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">
                  No Export Generated Yet
                </p>
                <p className="text-[10px] text-muted-foreground mt-1 leading-normal">
                  Configure your model and tool bindings on the left, then click
                  Export to generate a valid n8n workflow canvas representation.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
