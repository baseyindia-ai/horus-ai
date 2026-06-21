"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Printer, Loader2 } from "lucide-react";

export default function BrandPrintPage() {
  const params = useParams();
  const id = params.id as string;
  const supabase = createClient();

  const [brand, setBrand] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadBrand() {
      try {
        const { data, error } = await supabase
          .from("brands")
          .select("*")
          .eq("id", id)
          .single();

        if (!error && data) {
          setBrand(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      loadBrand();
    }
  }, [id, supabase]);

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-white text-slate-800">
        <Loader2 className="size-8 animate-spin text-red-700" />
        <p className="text-sm font-medium text-slate-500">Preparing brand document preview...</p>
      </div>
    );
  }

  if (!brand || !brand.brand_guidelines) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-white text-slate-800">
        <h1 className="text-xl font-bold text-slate-900">Brand Guidelines Not Found</h1>
        <p className="text-sm text-slate-500 mt-2">
          Make sure the brand onboarding questionnaire is completed first.
        </p>
      </div>
    );
  }

  const guidelines = brand.brand_guidelines;

  return (
    <div className="min-h-screen bg-white text-slate-800 p-8 sm:p-16 max-w-4xl mx-auto border border-slate-200 shadow-lg my-8 print:border-none print:shadow-none print:my-0 print:p-0">
      {/* Print Control Bar (Hidden when printing) */}
      <div className="mb-8 p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between print:hidden">
        <div>
          <h2 className="text-sm font-bold text-slate-900 font-heading">Print Preview Mode</h2>
          <p className="text-xs text-slate-500 mt-0.5">Press print to generate a clean, vector PDF document using your browser's PDF engine.</p>
        </div>
        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-lg bg-red-700 hover:bg-red-800 text-white px-4 py-2 text-xs font-semibold shadow-sm transition-colors"
        >
          <Printer className="size-4" />
          Print / Save PDF
        </button>
      </div>

      {/* Brand guidelines content header */}
      <div className="border-b-4 border-red-700 pb-6 mb-8 flex items-end justify-between">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-red-700">Official Brand Book</span>
          <h1 className="text-3xl font-extrabold text-slate-900 font-heading mt-1">{brand.name}</h1>
          {brand.industry && (
            <p className="text-xs text-slate-500 font-medium capitalize mt-0.5">{brand.industry} Industry</p>
          )}
        </div>
        <div className="text-right">
          <span className="text-2xl font-bold font-heading text-red-700">H</span>
          <p className="text-[8px] text-slate-400 font-semibold tracking-wider uppercase mt-1">Horus AI Platform</p>
        </div>
      </div>

      {/* Brand Identity */}
      <div className="space-y-6 mb-10">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-2">1. Brand Identity & Essence</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Mission Statement</h3>
            <p className="text-xs text-slate-700 leading-relaxed mt-1.5">{guidelines.brand_identity?.mission}</p>
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Vision</h3>
            <p className="text-xs text-slate-700 leading-relaxed mt-1.5">{guidelines.brand_identity?.vision}</p>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 pt-2">
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Tagline & USP</h3>
            <p className="text-sm font-bold text-red-700 leading-relaxed mt-1.5 italic">&ldquo;{guidelines.brand_identity?.tagline}&rdquo;</p>
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Core Values</h3>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(guidelines.brand_identity?.core_values || []).map((v: string) => (
                <span key={v} className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[10px] font-medium border border-slate-200">
                  {v}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Visual System */}
      <div className="space-y-6 mb-10">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-2">2. Visual Design System</h2>
        
        {/* Colors */}
        <div>
          <h3 className="text-xs font-bold text-slate-500 uppercase mb-3">Color Palette Specification</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {(guidelines.visual_identity?.color_palette || []).map((c: any, i: number) => (
              <div key={i} className="border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg shadow-sm border border-slate-300 shrink-0" style={{ backgroundColor: c.hex }} />
                <div>
                  <span className="text-[10px] font-bold text-slate-900 block">{c.name}</span>
                  <span className="text-[10px] font-mono font-semibold text-red-700 block">{c.hex}</span>
                  <p className="text-[9px] text-slate-500 leading-tight mt-0.5">{c.usage}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Typography */}
        <div className="pt-2">
          <h3 className="text-xs font-bold text-slate-500 uppercase mb-3">Typography Pairing & Hierarchy</h3>
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] text-slate-500 block">Primary Headings</span>
                <p className="font-extrabold text-slate-900 text-base mt-0.5">{guidelines.visual_identity?.typography?.heading_font || "Outfit"}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Body Copy Font</span>
                <p className="font-medium text-slate-800 text-sm mt-0.5">{guidelines.visual_identity?.typography?.body_font || "Inter"}</p>
              </div>
            </div>
            <p className="text-[10px] text-slate-500 mt-3 border-t border-slate-200 pt-3 leading-relaxed">
              <strong>Pairing Rules:</strong> {guidelines.visual_identity?.typography?.font_pairing_rules}
            </p>
          </div>
        </div>
      </div>

      {/* Verbal Identity */}
      <div className="space-y-6 mb-10">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-2">3. Brand Voice & Verbal Rules</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl">
            <span className="text-[10px] font-bold text-emerald-700 block">Things to Say (Do's)</span>
            <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1.5 mt-2.5">
              {(guidelines.verbal_identity?.voice_rules?.do || []).map((rule: string, idx: number) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </div>
          <div className="p-4 bg-red-50/50 border border-red-200 rounded-xl">
            <span className="text-[10px] font-bold text-red-700 block">Words/Topics to Avoid (Don'ts)</span>
            <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1.5 mt-2.5">
              {(guidelines.verbal_identity?.voice_rules?.dont || []).map((rule: string, idx: number) => (
                <li key={idx}>{rule}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Content Pillars */}
      <div className="space-y-6 page-break-before">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-2">4. Content Strategy & Publishing Pillars</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(guidelines.content_strategy?.content_pillars || []).map((p: any, idx: number) => (
            <div key={idx} className="border border-slate-200 rounded-xl p-4">
              <span className="text-[10px] font-bold text-red-700 block">Pillar {idx + 1}: {p.title}</span>
              <p className="text-xs text-slate-600 leading-normal mt-1.5">{p.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-16 border-t border-slate-200 pt-6 flex items-center justify-between text-[9px] text-slate-400 font-medium">
        <span>© {new Date().getFullYear()} {brand.name}. Brand Book created using Horus AI.</span>
        <span>Generated: {new Date(brand.created_at).toLocaleDateString()}</span>
      </div>
    </div>
  );
}
