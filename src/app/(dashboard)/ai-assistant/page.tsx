"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  Brain,
  Plus,
  Trash2,
  Send,
  Sparkles,
  History,
  User,
  Loader2,
  Building2,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ChatSession {
  id: string;
  title: string;
  model: string;
  created_at: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
}

interface Brand {
  id: string;
  name: string;
}

export default function AiAssistantPage() {
  const supabase = createClient();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>("");
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [model, setModel] = useState("gemini-1.5-flash");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load brands
  useEffect(() => {
    async function loadBrands() {
      const { data, error } = await supabase
        .from("brands")
        .select("id, name")
        .order("name", { ascending: true });
      if (!error && data) {
        setBrands(data);
      }
    }
    loadBrands();
  }, [supabase]);

  // Load all chat sessions
  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const res = await fetch("/api/ai/chat");
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
        if (data.sessions?.length > 0 && !activeSessionId) {
          setActiveSessionId(data.sessions[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  // Load messages when active session changes
  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }

    async function loadMessages() {
      setLoadingHistory(true);
      try {
        const res = await fetch(`/api/ai/chat?sessionId=${activeSessionId}`);
        if (res.ok) {
          const data = await res.json();
          setMessages(data.messages || []);
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to load conversation history");
      } finally {
        setLoadingHistory(false);
      }
    }

    loadMessages();
  }, [activeSessionId]);

  // Handle sending a message
  const handleSend = async (textToSend: string) => {
    const messageText = textToSend.trim();
    if (!messageText) return;

    setInputText("");
    setLoading(true);

    // Optimistically add user message to list
    const tempUserMsg: ChatMessage = {
      id: `temp-user-${Date.now()}`,
      role: "user",
      content: messageText,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: messageText,
          brandId: selectedBrandId || undefined,
          model,
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      const data = await res.json();
      
      // If it was a new session, reload sessions list and select it
      if (!activeSessionId) {
        setActiveSessionId(data.sessionId);
        await loadSessions();
      } else {
        // Just append the new assistant reply
        const tempAssistantMsg: ChatMessage = {
          id: `temp-assistant-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          created_at: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, tempAssistantMsg]);
      }
    } catch (err) {
      toast.error("Error communicating with AI assistant");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleStartNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    toast.success("Started a new chat session");
  };

  const handleDeleteSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this chat session?")) return;

    try {
      const { error } = await supabase.from("chat_sessions").delete().eq("id", id);
      if (error) throw error;

      toast.success("Chat deleted");
      if (activeSessionId === id) {
        setActiveSessionId(null);
      }
      loadSessions();
    } catch (err) {
      toast.error("Failed to delete chat");
      console.error(err);
    }
  };

  const SUGGESTIONS = [
    { text: "Show my brand dashboard metrics", icon: "📊" },
    { text: "Draft a LinkedIn announcement post", icon: "✍️" },
    { text: "Give me brand strategy recommendations", icon: "🧠" },
  ];

  return (
    <div className="flex h-[calc(100vh-7rem)] overflow-hidden rounded-xl border border-border bg-card">
      {/* Sessions Sidebar */}
      <div className="hidden w-64 flex-col border-r border-border bg-muted/20 md:flex">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <History className="size-3.5" />
            Chat History
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleStartNewChat}
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            title="Start new chat"
          >
            <Plus className="size-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingSessions ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">
              No chats yet. Start one!
            </div>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                onClick={() => setActiveSessionId(session.id)}
                className={`group flex items-center justify-between rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors ${
                  activeSessionId === session.id
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <MessageSquare className="size-3.5 shrink-0" />
                  <span className="truncate">{session.title}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => handleDeleteSession(session.id, e)}
                  className="h-6 w-6 opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity"
                >
                  <Trash2 className="size-3" />
                </Button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Workspace */}
      <div className="flex flex-1 flex-col bg-card overflow-hidden">
        {/* Chat Control Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Brain className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Horus AI Workspace
              </h2>
              <p className="text-[10px] text-muted-foreground">
                Context-aware brand agent
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Brand Context Injector */}
            <div className="flex items-center gap-1.5">
              <Building2 className="size-3.5 text-muted-foreground" />
              <select
                value={selectedBrandId}
                onChange={(e) => setSelectedBrandId(e.target.value)}
                className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/20"
              >
                <option value="">No Brand Context</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    Context: {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Model Selector */}
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/20"
            >
              <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
              <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
            </select>

            <Button
              variant="outline"
              size="sm"
              onClick={handleStartNewChat}
              className="md:hidden border-border text-muted-foreground hover:bg-muted"
            >
              <Plus className="size-3.5 mr-1" />
              New
            </Button>
          </div>
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loadingHistory ? (
            <div className="flex flex-col items-center justify-center h-full gap-2">
              <Loader2 className="size-6 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground">Retrieving chat log...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full max-w-lg mx-auto text-center gap-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary text-2xl animate-pulse">
                <Sparkles className="size-7" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-foreground">
                  How can Horus assist you today?
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  I can design high-performing copy, fetch CRM analytics, suggest workflow structures, or parse guidelines documents using Basey India's Gemini backend.
                </p>
              </div>

              {/* Suggestions Grid */}
              <div className="grid gap-2 w-full">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.text}
                    onClick={() => {
                      setInputText(s.text);
                      handleSend(s.text);
                    }}
                    className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3 text-left text-xs text-muted-foreground transition-all hover:border-primary/20 hover:bg-primary/5 hover:text-foreground"
                  >
                    <span>{s.icon}</span>
                    <span className="flex-1 font-medium">{s.text}</span>
                    <span className="text-[10px] text-primary">Ask →</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 max-w-[85%] ${
                    msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {msg.role === "user" ? <User className="size-4" /> : <Brain className="size-4" />}
                  </div>

                  <div
                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-tr-none"
                        : "bg-muted/40 text-foreground border border-border rounded-tl-none"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              ))}

              {/* Typing indicator */}
              {loading && (
                <div className="flex gap-3 max-w-[85%] mr-auto">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Brain className="size-4" />
                  </div>
                  <div className="rounded-2xl rounded-tl-none bg-muted/40 border border-border px-4 py-3 flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    <span className="text-xs text-muted-foreground">Horus is thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Composer */}
        <div className="border-t border-border p-4 bg-muted/10">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(inputText);
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                selectedBrandId
                  ? "Ask Horus AI with brand context..."
                  : "Ask Horus AI anything..."
              }
              disabled={loading}
              className="flex-1 bg-card border-border text-foreground placeholder:text-muted-foreground"
            />
            <Button
              type="submit"
              disabled={loading || !inputText.trim()}
              className="bg-primary hover:bg-primary/90 text-primary-foreground shrink-0"
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
