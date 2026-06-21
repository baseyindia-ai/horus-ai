"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import {
  Sparkles,
  Plus,
  Copy,
  CheckCircle,
  ExternalLink,
  Loader2,
  FileText,
  Paintbrush,
  MessageCircle,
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

interface Brand {
  id: string;
  name: string;
  industry: string | null;
  logo_url: string | null;
  questionnaire_status: "not_started" | "in_progress" | "completed";
  color_primary: string;
  color_secondary: string;
  brand_voice: string | null;
  brand_guidelines: any | null;
  created_at: string;
}

export default function BrandsPage() {
  const supabase = createClient();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialogs
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [creating, setCreating] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");

  // Guidelines Viewer
  const [viewerOpen, setViewerOpen] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(null);

  const loadBrands = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/brands");
      if (res.ok) {
        const data = await res.json();
        setBrands(data.brands || []);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load brands list");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrands();
  }, []);

  const handleCreateBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setCreating(true);
    try {
      const res = await fetch("/api/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, industry }),
      });

      if (!res.ok) throw new Error("Creation failed");
      const data = await res.json();
      
      const questionnaireUrl = `${window.location.origin}/questionnaire/${data.questionnaireId}`;
      setGeneratedLink(questionnaireUrl);
      setCreateOpen(false);
      setLinkOpen(true);
      
      // Reset form
      setName("");
      setIndustry("");
      loadBrands();
    } catch (err) {
      toast.error("Failed to onboarding brand");
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(generatedLink);
    toast.success("Questionnaire link copied to clipboard!");
  };

  const openGuidelinesViewer = (brand: Brand) => {
    setSelectedBrand(brand);
    setViewerOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">
            Brand Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage multi-tenant branding identities, send questionnaire links, and view AI-generated style guides
          </p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
        >
          <Plus className="size-4 mr-1.5" />
          Onboard Brand
        </Button>
      </div>

      {/* Brand onboarding CTA Banner */}
      <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card p-6">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-xl">
              📋
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Automated Questionnaire Onboarding
              </h3>
              <p className="text-xs text-muted-foreground">
                Generate a unique link to gather styling preferences and run automated Gemini analysis to render guidelines PDF.
              </p>
            </div>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="shrink-0 bg-primary/10 hover:bg-primary/20 text-primary text-xs"
          >
            Start Questionnaire System
          </Button>
        </div>
        <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/10 blur-2xl animate-pulse" />
      </div>

      {/* Brands Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-2">
          <Loader2 className="size-6 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground font-medium">Loading brands...</p>
        </div>
      ) : brands.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 p-12 text-center max-w-sm mx-auto">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted text-3xl">
            🎨
          </div>
          <h3 className="mt-4 text-sm font-semibold text-foreground">
            No brands onboarded yet
          </h3>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            Create a brand container and send the styling questionnaire to get started.
          </p>
          <Button onClick={() => setCreateOpen(true)} className="mt-4 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs">
            Add Brand Now
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {brands.map((brand) => (
            <div
              key={brand.id}
              className="flex flex-col rounded-xl border border-border bg-card overflow-hidden shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Brand card header */}
              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">{brand.name}</h3>
                    <p className="text-[10px] text-muted-foreground mt-0.5 capitalize">
                      {brand.industry || "General Industry"}
                    </p>
                  </div>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${
                    brand.questionnaire_status === "completed"
                      ? "bg-emerald-500/10 text-emerald-500"
                      : "bg-amber-500/10 text-amber-500"
                  }`}>
                    {brand.questionnaire_status === "completed" ? "Complete" : "In Progress"}
                  </span>
                </div>

                {/* Guidelines summary preview if completed */}
                {brand.questionnaire_status === "completed" && brand.brand_guidelines ? (
                  <div className="space-y-2 mt-2">
                    <p className="text-[11px] italic text-muted-foreground leading-normal line-clamp-2">
                      &ldquo;{brand.brand_guidelines.brand_identity?.tagline || brand.brand_guidelines.brand_identity?.mission}&rdquo;
                    </p>
                    {/* Swatches preview */}
                    <div className="flex gap-1.5 items-center mt-2.5">
                      {(brand.brand_guidelines.visual_identity?.color_palette || []).map((col: any, idx: number) => (
                        <div
                          key={idx}
                          className="h-5 w-5 rounded-md border border-border/80 shadow-sm"
                          style={{ backgroundColor: col.hex }}
                          title={`${col.name}: ${col.hex}`}
                        />
                      ))}
                      <span className="text-[9px] text-muted-foreground ml-1">
                        Tone: {brand.brand_voice || "Standard"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-border rounded-lg bg-muted/20 p-4 text-center mt-2">
                    <MessageCircle className="size-5 text-muted-foreground" />
                    <p className="text-[10px] text-muted-foreground leading-normal mt-1 max-w-[150px]">
                      Awaiting styling survey submission.
                    </p>
                  </div>
                )}
              </div>

              {/* Action buttons footer */}
              <div className="border-t border-border bg-muted/10 p-3 flex gap-2">
                {brand.questionnaire_status === "completed" ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openGuidelinesViewer(brand)}
                      className="flex-1 border-border text-[11px] h-8 flex items-center gap-1 hover:bg-muted"
                    >
                      <FileText className="size-3.5" />
                      View Guide
                    </Button>
                    <a
                      href={`/brands/print/${brand.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center rounded-lg border border-border bg-card px-3 text-[11px] font-semibold text-primary hover:bg-muted h-8"
                    >
                      <ExternalLink className="size-3.5 mr-1" />
                      Export/Print
                    </a>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const link = `${window.location.origin}/questionnaire/${brand.id}`; // Falls back to questionnaire response route mapping
                      setGeneratedLink(link);
                      setLinkOpen(true);
                    }}
                    className="flex-1 border-border text-[11px] h-8 text-primary hover:bg-muted"
                  >
                    Get Questionnaire Link
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Onboard Brand Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground max-w-sm">
          <form onSubmit={handleCreateBrand}>
            <DialogHeader>
              <DialogTitle className="text-popover-foreground">Onboard New Brand</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Brand/Company Name *</label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Basey India"
                  className="bg-card border-border"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Industry</label>
                <Input
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. E-Commerce, Logistics"
                  className="bg-card border-border"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="border-border text-muted-foreground hover:bg-muted"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creating}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              >
                {creating && <Loader2 className="size-4 animate-spin mr-1.5" />}
                Generate Link
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Questionnaire Link Display Dialog */}
      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground max-w-md">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground">Styling Survey Link</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <p className="text-xs text-muted-foreground leading-normal">
              Copy and send this unique questionnaire link to the brand representative (via WhatsApp broadcast or email).
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-border p-2 bg-muted/40 font-mono text-[10px] break-all select-all">
              {generatedLink}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLinkOpen(false)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              Close
            </Button>
            <Button
              type="button"
              onClick={handleCopyLink}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold flex items-center gap-1"
            >
              <Copy className="size-3.5 mr-1" />
              Copy Link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Guidelines Viewer Dialog */}
      <Dialog open={viewerOpen} onOpenChange={setViewerOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground capitalize flex items-center gap-1.5">
              <Paintbrush className="size-5 text-primary" />
              {selectedBrand?.name} Brand Guidelines
            </DialogTitle>
          </DialogHeader>

          {selectedBrand?.brand_guidelines && (
            <div className="space-y-6 py-4 text-sm leading-relaxed text-muted-foreground">
              {/* Mission & core values */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">Brand DNA</h3>
                <div className="p-4 bg-muted/40 border border-border rounded-xl space-y-3">
                  <div>
                    <span className="text-[10px] font-bold text-foreground block">Mission</span>
                    <p className="text-xs leading-normal mt-0.5 text-foreground">{selectedBrand.brand_guidelines.brand_identity?.mission}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-foreground block">Tagline / USP</span>
                    <p className="text-xs leading-normal mt-0.5 font-semibold text-primary">{selectedBrand.brand_guidelines.brand_identity?.tagline}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-foreground block">Core Values</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(selectedBrand.brand_guidelines.brand_identity?.core_values || []).map((v: string) => (
                        <span key={v} className="bg-card text-foreground px-2 py-0.5 rounded text-[10px] border border-border">
                          {v}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Palette */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">Visual System</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  {(selectedBrand.brand_guidelines.visual_identity?.color_palette || []).map((c: any, i: number) => (
                    <div key={i} className="border border-border rounded-xl p-3 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg shadow-sm shrink-0 border border-border" style={{ backgroundColor: c.hex }} />
                      <div>
                        <span className="text-[10px] font-bold text-foreground block">{c.name}</span>
                        <span className="text-[10px] font-mono text-muted-foreground">{c.hex}</span>
                        <p className="text-[9px] text-muted-foreground mt-0.5 leading-tight">{c.usage}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Typography */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">Typography & Font Pairing</h3>
                <div className="p-4 border border-border rounded-xl space-y-2">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Headings Font</span>
                      <p className="font-semibold text-foreground text-sm font-heading mt-0.5">{selectedBrand.brand_guidelines.visual_identity?.typography?.heading_font || "Outfit"}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Body Font</span>
                      <p className="font-semibold text-foreground text-sm mt-0.5">{selectedBrand.brand_guidelines.visual_identity?.typography?.body_font || "Inter"}</p>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 border-t border-border pt-2 leading-normal">
                    {selectedBrand.brand_guidelines.visual_identity?.typography?.font_pairing_rules}
                  </p>
                </div>
              </div>

              {/* Voice tone rules */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">Verbal System ({selectedBrand.brand_voice})</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
                    <span className="text-[10px] font-bold text-emerald-600 block">Do say</span>
                    <ul className="list-disc pl-4 text-xs text-foreground space-y-1 mt-1.5">
                      {(selectedBrand.brand_guidelines.verbal_identity?.voice_rules?.do || []).map((rule: string, idx: number) => (
                        <li key={idx}>{rule}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl">
                    <span className="text-[10px] font-bold text-red-600 block">Avoid saying</span>
                    <ul className="list-disc pl-4 text-xs text-foreground space-y-1 mt-1.5">
                      {(selectedBrand.brand_guidelines.verbal_identity?.voice_rules?.dont || []).map((rule: string, idx: number) => (
                        <li key={idx}>{rule}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewerOpen(false)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              Close
            </Button>
            <a
              href={`/brands/print/${selectedBrand?.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-lg bg-primary hover:bg-primary/90 px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors"
            >
              <ExternalLink className="size-4 mr-1.5" />
              Print/Export Guide
            </a>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
