"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Sparkles, ArrowRight, ArrowLeft, CheckCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const QUESTIONS = [
  // Section 1: General Info
  { id: "brandName", label: "Brand Name", desc: "What is your official brand/company name?", section: "General", type: "text" },
  { id: "tagline", label: "Tagline", desc: "Do you have an existing tagline or slogan?", section: "General", type: "text" },
  { id: "industry", label: "Industry/Niche", desc: "E.g. Logistics, E-commerce, SaaS, Real Estate", section: "General", type: "text" },
  { id: "products", label: "Core Products/Services", desc: "Describe what you sell or provide in 1-2 sentences", section: "General", type: "textarea" },
  { id: "website", label: "Website URL", desc: "If you have an active website, enter it here", section: "General", type: "text" },

  // Section 2: Brand Essence
  { id: "mission", label: "Mission Statement", desc: "Why does your brand exist beyond making money?", section: "Essence", type: "textarea" },
  { id: "vision", label: "Vision", desc: "Where do you see the brand in 5 or 10 years?", section: "Essence", type: "textarea" },
  { id: "values", label: "Core Values", desc: "E.g., Transparency, Customer First, Innovation (Comma-separated)", section: "Essence", type: "text" },
  { id: "personality", label: "Brand Personality", desc: "Choose 3 adjectives (e.g., Bold, Playful, Trustworthy)", section: "Essence", type: "text" },

  // Section 3: Verbal Identity
  { id: "voiceTone", label: "Tone of Voice", desc: "How should your brand talk? (e.g. Formal, Casual, Authoritative)", section: "Voice", type: "text" },
  { id: "doSay", label: "Things to Say (Do's)", desc: "Words or phrases that represent your brand well", section: "Voice", type: "textarea" },
  { id: "dontSay", label: "Things to Avoid (Don'ts)", desc: "Words, phrases, or topics your brand should never mention", section: "Voice", type: "textarea" },
  { id: "greeting", label: "Target Reader Greeting", desc: "How would you greet a customer? (e.g. Hey, Dear, Respected Sir)", section: "Voice", type: "text" },

  // Section 4: Content Strategy
  { id: "channels", label: "Social Media Channels", desc: "Which platforms do you want to target? (e.g. Instagram, LinkedIn)", section: "Content", type: "text" },
  { id: "frequency", label: "Posting Frequency", desc: "How often do you want to publish content?", section: "Content", type: "text" },
  { id: "pillars", label: "Key Content Pillars", desc: "What main topics should we write about? (e.g. Educational, Promotional)", section: "Content", type: "textarea" },
  { id: "hashtags", label: "Default Hashtags", desc: "List hashtags you'd like appended to your posts", section: "Content", type: "text" },

  // Section 5: Design Preferences
  { id: "colorPrimary", label: "Preferred Primary Color", desc: "Enter a Hex code or name (e.g. #B22222 or Dark Red)", section: "Design", type: "text" },
  { id: "colorSecondary", label: "Preferred Secondary Color", desc: "Enter a Hex code or name (e.g. #FFF2DF or Cream)", section: "Design", type: "text" },
  { id: "fonts", label: "Typography Style", desc: "E.g. Modern Sans-serif, Classic Serif, Playful Handdrawn", section: "Design", type: "text" },
  { id: "competitors", label: "Competitor Benchmarks", desc: "Names of brands whose style you admire", section: "Design", type: "textarea" },
];

const SECTIONS = ["General", "Essence", "Voice", "Content", "Design"];

export default function QuestionnairePage() {
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [complete, setComplete] = useState(false);

  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [respondentName, setRespondentName] = useState("");
  const [respondentPhone, setRespondentPhone] = useState("");

  const activeSection = SECTIONS[activeSectionIdx];
  const sectionQuestions = QUESTIONS.filter((q) => q.section === activeSection);

  // Load progress
  useEffect(() => {
    async function loadQuestionnaire() {
      try {
        const res = await fetch(`/api/questionnaire?id=${id}`);
        if (!res.ok) throw new Error("Not found");
        const data = await res.json();
        setAnswers(data.responses || {});
        setRespondentName(data.respondent_name || "");
        setRespondentPhone(data.respondent_phone || "");
        if (data.is_complete) {
          setComplete(true);
        }
      } catch (err) {
        toast.error("Failed to load questionnaire configuration");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadQuestionnaire();
  }, [id]);

  const handleInputChange = (key: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveProgress = async (isComplete: boolean = false) => {
    setSaving(true);
    try {
      const res = await fetch("/api/questionnaire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          responses: answers,
          isComplete,
          respondentName,
          respondentPhone,
        }),
      });

      if (!res.ok) throw new Error("Failed to save progress");
      
      if (isComplete) {
        setComplete(true);
        toast.success("Questionnaire successfully submitted!");
      } else {
        toast.success("Progress saved successfully");
      }
    } catch (err) {
      toast.error("Failed to save progress");
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleNext = () => {
    handleSaveProgress(false);
    if (activeSectionIdx < SECTIONS.length - 1) {
      setActiveSectionIdx((prev) => prev + 1);
      window.scrollTo(0, 0);
    }
  };

  const handleBack = () => {
    if (activeSectionIdx > 0) {
      setActiveSectionIdx((prev) => prev - 1);
      window.scrollTo(0, 0);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[#FFF2DF]/30">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground font-medium">Loading questionnaire form...</p>
      </div>
    );
  }

  if (complete) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFF2DF]/20 px-4 py-16">
        <div className="flex max-w-md flex-col items-center text-center gap-6 rounded-2xl border border-border bg-card p-8 shadow-xl">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
            <CheckCircle className="size-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-foreground font-heading">Onboarding Completed!</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Thank you for filling out your brand guidelines questionnaire. Horus AI is now processing your answers and generating your custom brand design guidelines document.
            </p>
          </div>
          <div className="p-3 bg-muted/40 rounded-lg text-[10px] text-muted-foreground leading-normal border border-border">
            You can close this tab now. The platform operator has been notified and your brand guidelines PDF will be ready in your client channel shortly.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF2DF]/20 py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-2xl bg-card rounded-2xl border border-border p-6 sm:p-8 shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-4 mb-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-bold font-heading">
              H
            </div>
            <div>
              <h1 className="text-sm font-bold text-foreground font-heading">Horus Platform</h1>
              <p className="text-[10px] text-muted-foreground">Brand Identity Questionnaire</p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-primary px-2 py-0.5 bg-primary/10 rounded">
            Stage {activeSectionIdx + 1} of {SECTIONS.length}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden mb-8">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${((activeSectionIdx + 1) / SECTIONS.length) * 100}%` }}
          />
        </div>

        {/* Section title */}
        <div className="mb-6">
          <h2 className="text-lg font-bold text-foreground font-heading capitalize flex items-center gap-1.5">
            <Sparkles className="size-5 text-primary" />
            {activeSection} Questionnaire Section
          </h2>
          <p className="text-xs text-muted-foreground">
            Provide details about your brand's {activeSection.toLowerCase()} requirements.
          </p>
        </div>

        {/* Form Fields */}
        <div className="space-y-5 mb-8">
          {/* Respondent Info (Only on general section) */}
          {activeSection === "General" && (
            <div className="grid gap-3 grid-cols-2 p-4 bg-muted/30 rounded-xl border border-border mb-6">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">Your Name</label>
                <Input
                  value={respondentName}
                  onChange={(e) => setRespondentName(e.target.value)}
                  placeholder="e.g. Jane Smith"
                  className="bg-card border-border text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">Your Phone</label>
                <Input
                  value={respondentPhone}
                  onChange={(e) => setRespondentPhone(e.target.value)}
                  placeholder="+91..."
                  className="bg-card border-border text-xs"
                />
              </div>
            </div>
          )}

          {sectionQuestions.map((q) => (
            <div key={q.id} className="space-y-1.5">
              <label className="text-xs font-bold text-foreground flex items-center gap-1">
                {q.label}
              </label>
              <p className="text-[10px] text-muted-foreground leading-normal">
                {q.desc}
              </p>
              {q.type === "textarea" ? (
                <textarea
                  rows={3}
                  value={answers[q.id] || ""}
                  onChange={(e) => handleInputChange(q.id, e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/20"
                />
              ) : (
                <Input
                  value={answers[q.id] || ""}
                  onChange={(e) => handleInputChange(q.id, e.target.value)}
                  className="bg-card border-border text-xs"
                />
              )}
            </div>
          ))}
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-between border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={handleBack}
            disabled={activeSectionIdx === 0 || saving}
            className="text-xs border-border text-muted-foreground hover:bg-muted"
          >
            <ArrowLeft className="size-3.5 mr-1" /> Back
          </Button>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleSaveProgress(false)}
              disabled={saving}
              className="text-xs border-border text-muted-foreground"
            >
              {saving ? <Loader2 className="size-3 animate-spin mr-1" /> : null}
              Save Draft
            </Button>

            {activeSectionIdx < SECTIONS.length - 1 ? (
              <Button
                type="button"
                onClick={handleNext}
                disabled={saving}
                className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
              >
                Next Section <ArrowRight className="size-3.5 ml-1" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => handleSaveProgress(true)}
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {saving ? <Loader2 className="size-3 animate-spin mr-1" /> : null}
                Submit Answers
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
