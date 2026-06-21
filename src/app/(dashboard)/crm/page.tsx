"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  Users,
  Flame,
  LineChart,
  DollarSign,
  Plus,
  RefreshCw,
  Search,
  Loader2,
  Building,
  Mail,
  Phone,
  ExternalLink,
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

interface Lead {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  source: string;
  score: number;
  status: "new" | "contacted" | "qualified" | "proposal" | "negotiation" | "won" | "lost" | "junk";
  zoho_lead_id: string | null;
  notes: string | null;
  created_at: string;
}

export default function CrmDashboardPage() {
  const supabase = createClient();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("All Sources");
  const [syncing, setSyncing] = useState(false);

  // Dialog State
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formCompany, setFormCompany] = useState("");
  const [formSource, setFormSource] = useState("manual");
  const [formStatus, setFormStatus] = useState<"new" | "contacted" | "qualified" | "proposal" | "negotiation" | "won" | "lost" | "junk">("new");
  const [formNotes, setFormNotes] = useState("");
  const [formScore, setFormScore] = useState(50);
  const [savingLead, setSavingLead] = useState(false);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("leads").select("*").order("created_at", { ascending: false });

      if (search.trim()) {
        query = query.ilike("name", `%${search.trim()}%`);
      }

      if (sourceFilter !== "All Sources") {
        query = query.eq("source", sourceFilter.toLowerCase());
      }

      const { data, error } = await query;
      if (error) throw error;
      setLeads(data || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load leads");
    } finally {
      setLoading(false);
    }
  }, [supabase, search, sourceFilter]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // Handle Save Lead
  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error("Lead name is required");
      return;
    }

    setSavingLead(true);
    try {
      // Get current profile for account_id
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not logged in");

      const { data: profile } = await supabase
        .from("profiles")
        .select("account_id")
        .eq("user_id", user.id)
        .single();

      if (!profile) throw new Error("No account profile found");

      const newLead = {
        account_id: profile.account_id,
        name: formName,
        phone: formPhone || null,
        email: formEmail || null,
        company: formCompany || null,
        source: formSource,
        status: formStatus,
        notes: formNotes || null,
        score: formScore,
      };

      const { error } = await supabase.from("leads").insert(newLead);
      if (error) throw error;

      toast.success("Lead created successfully");
      setNewLeadOpen(false);
      // Reset form
      setFormName("");
      setFormPhone("");
      setFormEmail("");
      setFormCompany("");
      setFormSource("manual");
      setFormStatus("new");
      setFormNotes("");
      setFormScore(50);
      fetchLeads();
    } catch (err) {
      toast.error("Failed to create lead");
      console.error(err);
    } finally {
      setSavingLead(false);
    }
  };

  // Zoho CRM leads sync
  const handleZohoSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/zoho/crm/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) throw new Error("Sync failed");
      const data = await res.json();
      toast.success(`Leads sync complete. Imported ${data.importedCount || 0} leads from Zoho CRM!`);
      fetchLeads();
    } catch (err) {
      toast.error("Zoho CRM sync failed. Running in offline demo mode.");
      console.error(err);
    } finally {
      setSyncing(false);
    }
  };

  // Push single lead to Zoho
  const handlePushToZoho = async (leadId: string) => {
    try {
      const res = await fetch("/api/zoho/crm/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "push", leadId }),
      });

      if (!res.ok) throw new Error("Push failed");
      toast.success("Lead successfully exported to Zoho CRM!");
      fetchLeads();
    } catch (err) {
      toast.error("Failed to push to Zoho CRM. Ensure credentials are valid.");
      console.error(err);
    }
  };

  // Compute Metrics
  const totalLeads = leads.length;
  const hotLeads = leads.filter((l) => l.score >= 80).length;
  const wonLeads = leads.filter((l) => l.status === "won").length;
  const conversionRate = totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 100) : 0;
  // Estimate pipeline revenue (let's assume 10000 INR per lead Proposal/Negotiation/Won)
  const pipelineValue = leads
    .filter((l) => ["proposal", "negotiation", "won"].includes(l.status))
    .length * 15000;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">
            CRM Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor incoming leads, qualify deals, and sync pipelines with Zoho CRM
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            disabled={syncing}
            onClick={handleZohoSync}
            className="border-border text-muted-foreground hover:bg-muted"
          >
            {syncing ? (
              <Loader2 className="size-4 animate-spin mr-1.5" />
            ) : (
              <RefreshCw className="size-4 mr-1.5" />
            )}
            Sync Zoho CRM
          </Button>
          <Button
            onClick={() => setNewLeadOpen(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
          >
            <Plus className="size-4 mr-1.5" />
            New Lead
          </Button>
        </div>
      </div>

      {/* CRM Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Leads", value: totalLeads, icon: <Users className="size-5 text-blue-500" />, sub: "All time records" },
          { label: "Hot Leads (Score ≥ 80)", value: hotLeads, icon: <Flame className="size-5 text-amber-500" />, sub: "Highly engaged" },
          { label: "Conversion Rate", value: `${conversionRate}%`, icon: <LineChart className="size-5 text-emerald-500" />, sub: "Won / Total leads" },
          { label: "Revenue Pipeline", value: `₹${pipelineValue.toLocaleString()}`, icon: <DollarSign className="size-5 text-violet-500" />, sub: "Potential contract values" },
        ].map((metric) => (
          <div
            key={metric.label}
            className="flex items-start gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/20"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted/60">
              {metric.icon}
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground">{metric.label}</p>
              <p className="text-xl font-bold text-foreground mt-1">{metric.value}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{metric.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Leads Table Card */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Table Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border p-4 bg-muted/10">
          <h2 className="text-sm font-semibold text-foreground">Recent Leads</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48 sm:w-60">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search leads..."
                className="pl-8 text-xs h-8 bg-card border-border placeholder:text-muted-foreground"
              />
            </div>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/20 h-8"
            >
              <option>All Sources</option>
              <option>Manual</option>
              <option>WhatsApp</option>
              <option>Social</option>
              <option>Website</option>
              <option>Referral</option>
              <option>Cold_Call</option>
            </select>
          </div>
        </div>

        {/* Table / List */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2">
            <Loader2 className="size-6 animate-spin text-primary" />
            <p className="text-xs text-muted-foreground font-medium">Fetching CRM leads...</p>
          </div>
        ) : leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center max-w-sm mx-auto">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-xl">
              👥
            </div>
            <p className="mt-3 text-sm font-semibold text-foreground">No leads found</p>
            <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
              Start adding leads manually or import from Zoho CRM to run WhatsApp broadcast campaigns.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/20 text-muted-foreground font-semibold">
                  <th className="p-3">Name</th>
                  <th className="p-3">Details</th>
                  <th className="p-3">Source</th>
                  <th className="p-3">Score</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Zoho ID</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-muted/20 transition-colors">
                    <td className="p-3 font-semibold text-foreground">
                      {lead.name}
                      {lead.company && (
                        <div className="text-[10px] text-muted-foreground flex items-center gap-1 font-normal mt-0.5">
                          <Building className="size-3" /> {lead.company}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="space-y-0.5 text-muted-foreground">
                        {lead.email && (
                          <div className="flex items-center gap-1 font-mono text-[10px]">
                            <Mail className="size-3" /> {lead.email}
                          </div>
                        )}
                        {lead.phone && (
                          <div className="flex items-center gap-1 font-mono text-[10px]">
                            <Phone className="size-3" /> {lead.phone}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <span className="capitalize px-2 py-0.5 rounded-full bg-muted border border-border font-medium text-muted-foreground">
                        {lead.source}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${
                          lead.score >= 80 ? "bg-amber-500" : lead.score >= 40 ? "bg-blue-500" : "bg-muted-foreground"
                        }`} />
                        <span className="font-semibold text-foreground font-mono">{lead.score}</span>
                      </div>
                    </td>
                    <td className="p-3">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        lead.status === "won"
                          ? "bg-emerald-500/15 text-emerald-500"
                          : lead.status === "lost"
                          ? "bg-red-500/15 text-red-500"
                          : "bg-primary/10 text-primary"
                      }`}>
                        {lead.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-[10px] text-muted-foreground">
                      {lead.zoho_lead_id ? (
                        <span className="flex items-center gap-1 text-primary">
                          Synced <ExternalLink className="size-3" />
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Local Only</span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      {!lead.zoho_lead_id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handlePushToZoho(lead.id)}
                          className="h-7 text-[10px] border border-border hover:bg-muted text-primary"
                        >
                          Export to Zoho
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Lead Dialog */}
      <Dialog open={newLeadOpen} onOpenChange={setNewLeadOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground max-w-md">
          <form onSubmit={handleSaveLead}>
            <DialogHeader>
              <DialogTitle className="text-popover-foreground">Add New Lead</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Full Name *</label>
                <Input
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="bg-card border-border"
                />
              </div>

              <div className="grid gap-3 grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Phone Number</label>
                  <Input
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+91..."
                    className="bg-card border-border"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Email Address</label>
                  <Input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="john@example.com"
                    className="bg-card border-border"
                  />
                </div>
              </div>

              <div className="grid gap-3 grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Company Name</label>
                  <Input
                    value={formCompany}
                    onChange={(e) => setFormCompany(e.target.value)}
                    placeholder="e.g. Acme Corp"
                    className="bg-card border-border"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Lead Source</label>
                  <select
                    value={formSource}
                    onChange={(e) => setFormSource(e.target.value)}
                    className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                  >
                    <option value="manual">Manual Entry</option>
                    <option value="whatsapp">WhatsApp Inbox</option>
                    <option value="social">Social Media</option>
                    <option value="website">Website Form</option>
                    <option value="referral">Referral Partner</option>
                    <option value="cold_call">Cold Outbound</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Initial Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="qualified">Qualified</option>
                    <option value="proposal">Proposal</option>
                    <option value="negotiation">Negotiation</option>
                    <option value="won">Closed Won</option>
                    <option value="lost">Closed Lost</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Engagement Score (0-100)</label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={formScore}
                    onChange={(e) => setFormScore(parseInt(e.target.value))}
                    className="bg-card border-border"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Internal Notes / Requirements</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none"
                  placeholder="Requirements detail..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewLeadOpen(false)}
                className="border-border text-muted-foreground hover:bg-muted"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingLead}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              >
                {savingLead ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
                Save Lead
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
