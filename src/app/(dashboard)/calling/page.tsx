"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  Phone,
  CheckCircle2,
  Calendar,
  Award,
  Plus,
  Loader2,
  Filter,
  MessageSquare,
  Clock,
  ChevronRight,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface CallLog {
  id: string;
  lead_id: string | null;
  caller_id: string;
  brand_id: string | null;
  call_type: "inbound" | "outbound";
  duration_seconds: number | null;
  outcome: "connected" | "no_answer" | "busy" | "voicemail" | "callback" | "not_interested" | "converted" | "wrong_number" | null;
  kanban_stage: "to_call" | "in_progress" | "connected" | "follow_up" | "converted" | "dead";
  remarks: string | null;
  created_at: string;
  leads?: {
    name: string;
    phone: string | null;
    company: string | null;
  } | null;
}

interface Brand {
  id: string;
  name: string;
}

interface Lead {
  id: string;
  name: string;
  phone: string | null;
  company: string | null;
}

const CALL_STAGES = [
  { id: "to_call" as const, label: "To Call", color: "bg-muted text-muted-foreground border-l-muted-foreground" },
  { id: "in_progress" as const, label: "In Progress", color: "bg-amber-500/10 text-amber-500 border-l-amber-500" },
  { id: "connected" as const, label: "Connected", color: "bg-emerald-500/10 text-emerald-500 border-l-emerald-500" },
  { id: "follow_up" as const, label: "Follow Up", color: "bg-sky-500/10 text-sky-500 border-l-sky-500" },
  { id: "converted" as const, label: "Converted", color: "bg-primary/10 text-primary border-l-primary" },
  { id: "dead" as const, label: "Dead", color: "bg-red-500/10 text-red-500 border-l-red-500" },
];

export default function CallTrackerPage() {
  const supabase = createClient();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>("all");
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog states
  const [addCallOpen, setAddCallOpen] = useState(false);
  const [logCallOpen, setLogCallOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<CallLog | null>(null);

  // New call log form state
  const [newLeadId, setNewLeadId] = useState("");
  const [newBrandId, setNewBrandId] = useState("");
  const [newStage, setNewStage] = useState<"to_call" | "in_progress" | "connected" | "follow_up" | "converted" | "dead">("to_call");
  const [savingCall, setSavingCall] = useState(false);

  // Log outcome form state
  const [logOutcome, setLogOutcome] = useState<"connected" | "no_answer" | "busy" | "voicemail" | "callback" | "not_interested" | "converted" | "wrong_number">("connected");
  const [logDuration, setLogDuration] = useState(60);
  const [logRemarks, setLogRemarks] = useState("");
  const [logNextStage, setLogNextStage] = useState<"to_call" | "in_progress" | "connected" | "follow_up" | "converted" | "dead">("connected");
  const [updatingLog, setUpdatingLog] = useState(false);

  // Fetch Brands
  useEffect(() => {
    async function loadBrands() {
      const { data } = await supabase.from("brands").select("id, name").order("name", { ascending: true });
      if (data) setBrands(data);
    }
    loadBrands();
  }, [supabase]);

  // Fetch Leads for selection
  useEffect(() => {
    async function loadLeads() {
      const { data } = await supabase.from("leads").select("id, name, phone, company").order("name", { ascending: true });
      if (data) setLeads(data);
    }
    loadLeads();
  }, [supabase]);

  // Fetch call logs
  const fetchCallLogs = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("call_logs")
        .select(`
          *,
          leads:lead_id (
            name,
            phone,
            company
          )
        `)
        .order("created_at", { ascending: false });

      if (selectedBrandId !== "all") {
        query = query.eq("brand_id", selectedBrandId);
      }

      const { data, error } = await query;
      if (error) throw error;
      setCallLogs((data as any) || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load call list");
    } finally {
      setLoading(false);
    }
  }, [supabase, selectedBrandId]);

  useEffect(() => {
    fetchCallLogs();
  }, [fetchCallLogs]);

  // Add to call list (Insert placeholder log)
  const handleAddToCallList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadId) {
      toast.error("Please select a lead");
      return;
    }

    setSavingCall(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase.from("profiles").select("account_id").eq("user_id", user.id).single();
      if (!profile) throw new Error("Profile not found");

      const { error } = await supabase.from("call_logs").insert({
        account_id: profile.account_id,
        lead_id: newLeadId,
        caller_id: user.id,
        brand_id: newBrandId || null,
        kanban_stage: newStage,
        call_type: "outbound",
      });

      if (error) throw error;
      toast.success("Added to call list");
      setAddCallOpen(false);
      fetchCallLogs();
    } catch (err) {
      console.error(err);
      toast.error("Failed to add call track record");
    } finally {
      setSavingCall(false);
    }
  };

  // Open Log Call dialog
  const openLogCall = (log: CallLog) => {
    setSelectedLog(log);
    setLogOutcome(log.outcome || "connected");
    setLogDuration(log.duration_seconds || 60);
    setLogRemarks(log.remarks || "");
    setLogNextStage(log.kanban_stage);
    setLogCallOpen(true);
  };

  // Update Call outcome and stage
  const handleUpdateCallLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLog) return;

    setUpdatingLog(true);
    try {
      const { error } = await supabase
        .from("call_logs")
        .update({
          outcome: logOutcome,
          duration_seconds: logDuration,
          remarks: logRemarks || null,
          kanban_stage: logNextStage,
        })
        .eq("id", selectedLog.id);

      if (error) throw error;

      // Also update lead status if converted
      if (logNextStage === "converted" && selectedLog.lead_id) {
        await supabase
          .from("leads")
          .update({ status: "won", score: 100 })
          .eq("id", selectedLog.lead_id);
      } else if (logNextStage === "dead" && selectedLog.lead_id) {
        await supabase
          .from("leads")
          .update({ status: "lost" })
          .eq("id", selectedLog.lead_id);
      }

      toast.success("Call outcome logged successfully");
      setLogCallOpen(false);
      fetchCallLogs();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update call log");
    } finally {
      setUpdatingLog(false);
    }
  };

  // Compute metrics
  const callsToday = callLogs.length;
  const connectedCalls = callLogs.filter((l) => l.outcome === "connected" || l.outcome === "converted").length;
  const followUps = callLogs.filter((l) => l.kanban_stage === "follow_up").length;
  const convertedCalls = callLogs.filter((l) => l.kanban_stage === "converted").length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">
            Call Tracker
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track dial lists, record phone call durations, log comments, and manage CRM tags
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-muted px-2.5 py-1.5 rounded-lg border border-border">
            <Filter className="size-3.5 text-muted-foreground" />
            <select
              value={selectedBrandId}
              onChange={(e) => setSelectedBrandId(e.target.value)}
              className="bg-transparent border-none text-xs text-foreground focus:outline-none pr-6 cursor-pointer"
            >
              <option value="all">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <Button
            onClick={() => setAddCallOpen(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
          >
            <Plus className="size-4 mr-1.5" />
            Add to Call List
          </Button>
        </div>
      </div>

      {/* Call metrics */}
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: "Target List Volume", value: callsToday, icon: <Phone className="size-4 text-blue-500" /> },
          { label: "Connected Calls", value: connectedCalls, icon: <CheckCircle2 className="size-4 text-emerald-500" /> },
          { label: "Follow Ups Due", value: followUps, icon: <Calendar className="size-4 text-amber-500" /> },
          { label: "Converted Contacts", value: convertedCalls, icon: <Award className="size-4 text-primary" /> },
        ].map((metric) => (
          <div
            key={metric.label}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/20"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
              {metric.icon}
            </div>
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground">{metric.label}</p>
              <p className="text-lg font-bold text-foreground mt-0.5">{metric.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Kanban Board */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-2">
          <Loader2 className="size-6 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground font-medium">Loading kanban board...</p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-4">
          <div className="flex min-w-[1100px] gap-3">
            {CALL_STAGES.map((stage) => {
              const stageLogs = callLogs.filter((l) => l.kanban_stage === stage.id);
              return (
                <div key={stage.id} className="flex w-[180px] shrink-0 flex-col gap-3">
                  {/* Column Header */}
                  <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 border border-border">
                    <span className="text-xs font-bold text-foreground">
                      {stage.label}
                    </span>
                    <span className="rounded-full bg-card border border-border px-1.5 py-0.5 text-[9px] font-semibold text-foreground">
                      {stageLogs.length}
                    </span>
                  </div>

                  {/* Cards container */}
                  <div className="flex flex-col gap-2 min-h-[350px] rounded-xl border border-dashed border-border bg-muted/20 p-2">
                    {stageLogs.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center p-4 text-center">
                        <p className="text-[9px] text-muted-foreground leading-normal">
                          No leads in this stage
                        </p>
                      </div>
                    ) : (
                      stageLogs.map((log) => (
                        <div
                          key={log.id}
                          onClick={() => openLogCall(log)}
                          className={`group rounded-lg border border-border bg-card p-3 shadow-sm hover:border-primary/40 hover:shadow-md cursor-pointer transition-all border-l-4 ${stage.color.split(" ")[2]}`}
                        >
                          <h4 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                            {log.leads?.name || "Unknown Lead"}
                          </h4>
                          {log.leads?.company && (
                            <p className="text-[9px] text-muted-foreground mt-0.5 font-medium truncate">
                              {log.leads.company}
                            </p>
                          )}
                          {log.leads?.phone && (
                            <p className="text-[9px] text-muted-foreground font-mono mt-1">
                              {log.leads.phone}
                            </p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-[9px] text-muted-foreground">
                            <span className="flex items-center gap-1 font-medium">
                              <Clock className="size-2.5" />
                              {log.duration_seconds ? `${log.duration_seconds}s` : "Pending"}
                            </span>
                            <span className="text-primary font-semibold flex items-center gap-0.5">
                              Log <ChevronRight className="size-2.5" />
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Call logs list */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/10 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Outbound Call History Logs
          </h3>
        </div>
        {callLogs.filter((l) => l.outcome).length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center max-w-sm mx-auto">
            <span className="text-xl">📞</span>
            <p className="mt-2 text-xs text-muted-foreground">
              No calling activity logged yet. Click on any card above to dial and log details.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/20 text-muted-foreground font-semibold">
                  <th className="p-3">Lead Contact</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Call Outcome</th>
                  <th className="p-3">Remarks</th>
                  <th className="p-3">Logged Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {callLogs
                  .filter((l) => l.outcome)
                  .map((log) => (
                    <tr key={log.id} className="hover:bg-muted/10 transition-colors">
                      <td className="p-3 font-semibold text-foreground">
                        {log.leads?.name || "Unknown Lead"}
                        {log.leads?.phone && (
                          <div className="text-[10px] text-muted-foreground font-mono font-normal mt-0.5">
                            {log.leads.phone}
                          </div>
                        )}
                      </td>
                      <td className="p-3 font-mono text-muted-foreground">{log.duration_seconds || 0}s</td>
                      <td className="p-3">
                        <span className={`capitalize px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          log.outcome === "connected" || log.outcome === "converted"
                            ? "bg-emerald-500/10 text-emerald-500"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {log.outcome?.replace("_", " ")}
                        </span>
                      </td>
                      <td className="p-3 text-muted-foreground max-w-xs truncate">{log.remarks || "-"}</td>
                      <td className="p-3 text-muted-foreground">
                        {new Date(log.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Call to List Dialog */}
      <Dialog open={addCallOpen} onOpenChange={setAddCallOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground max-w-md">
          <form onSubmit={handleAddToCallList}>
            <DialogHeader>
              <DialogTitle className="text-popover-foreground">Add Contact to Call List</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Select Lead Contact *</label>
                <select
                  required
                  value={newLeadId}
                  onChange={(e) => setNewLeadId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                >
                  <option value="">-- Select Contact --</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} {l.company ? `(${l.company})` : ""} - {l.phone}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Assign Brand tag</label>
                <select
                  value={newBrandId}
                  onChange={(e) => setNewBrandId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                >
                  <option value="">No Brand Tag</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Calling Stage</label>
                <select
                  value={newStage}
                  onChange={(e) => setNewStage(e.target.value as any)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                >
                  <option value="to_call">To Call</option>
                  <option value="in_progress">In Progress</option>
                  <option value="follow_up">Follow Up</option>
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddCallOpen(false)}
                className="border-border text-muted-foreground hover:bg-muted"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingCall}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              >
                {savingCall && <Loader2 className="size-4 animate-spin mr-1.5" />}
                Add Record
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Log Call Detail Outcome Dialog */}
      <Dialog open={logCallOpen} onOpenChange={setLogCallOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground max-w-md">
          <form onSubmit={handleUpdateCallLog}>
            <DialogHeader>
              <DialogTitle className="text-popover-foreground">Log Call Outcome</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="p-3 bg-muted/40 rounded-lg border border-border">
                <p className="text-xs font-bold text-foreground">
                  Contact: {selectedLog?.leads?.name}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Phone: {selectedLog?.leads?.phone || "No phone logged"}
                </p>
              </div>

              <div className="grid gap-3 grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Call Outcome *</label>
                  <select
                    value={logOutcome}
                    onChange={(e) => setLogOutcome(e.target.value as any)}
                    className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                  >
                    <option value="connected">Connected / Talked</option>
                    <option value="no_answer">No Answer</option>
                    <option value="busy">Line Busy</option>
                    <option value="voicemail">Left Voicemail</option>
                    <option value="callback">Callback Scheduled</option>
                    <option value="not_interested">Not Interested</option>
                    <option value="converted">Converted Lead</option>
                    <option value="wrong_number">Wrong Number</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Duration (seconds)</label>
                  <Input
                    type="number"
                    value={logDuration}
                    onChange={(e) => setLogDuration(parseInt(e.target.value) || 0)}
                    className="bg-card border-border"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Set Next Kanban Stage</label>
                <select
                  value={logNextStage}
                  onChange={(e) => setLogNextStage(e.target.value as any)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                >
                  <option value="to_call">To Call</option>
                  <option value="in_progress">In Progress</option>
                  <option value="connected">Connected</option>
                  <option value="follow_up">Follow Up</option>
                  <option value="converted">Converted (Close Lead)</option>
                  <option value="dead">Dead (Archive Lost)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">remarks / Call Notes</label>
                <textarea
                  rows={3}
                  required
                  value={logRemarks}
                  onChange={(e) => setLogRemarks(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                  placeholder="Summarize the response, objections, or next actions..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLogCallOpen(false)}
                className="border-border text-muted-foreground hover:bg-muted"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updatingLog}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              >
                {updatingLog && <Loader2 className="size-4 animate-spin mr-1.5" />}
                Log Outcome
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
