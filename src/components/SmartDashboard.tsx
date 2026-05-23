import { useState, useEffect } from "react";
import { Sparkles, Loader2, Play, Info, Lightbulb, ChevronRight, AlertCircle } from "lucide-react";

interface QuickAction {
  label: string;
  resource: string;
  method: string;
  description: string;
  params: Record<string, string>;
}

interface SmartGuide {
  title: string;
  description: string;
  quickActions: QuickAction[];
  tips: string[];
}

export default function SmartDashboard({ doc, service, onActionClick }: any) {
  const [guide, setGuide] = useState<SmartGuide | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/ai-guide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ discoveryDoc: doc, serviceName: service.name })
    })
      .then(async r => {
        if (!r.ok) {
          const text = await r.text();
          // Try to extract useful info from HTML or just show status
          if (text.includes("Payload Too Large")) throw new Error("API Discovery document is too large for current configuration.");
          throw new Error(text.slice(0, 200) || `Server error: ${r.status}`);
        }
        return r.json();
      })
      .then(data => {
        if (data.error) throw new Error(data.error);
        setGuide(data);
      })
      .catch(err => {
        console.error("Smart Guide Error:", err);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [doc, service.name]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-indigo-400 font-medium p-12 text-center">
        <Sparkles className="animate-pulse mb-4 text-indigo-400" size={48} />
        <p className="text-lg">Gemini is building your custom dashboard...</p>
        <p className="text-xs text-slate-500 mt-2">Analyzing API schema to generate user-friendly interface</p>
      </div>
    );
  }

  if (error || !guide) {
    return (
      <div className="p-8 text-center text-slate-400">
        <AlertCircle className="mx-auto mb-4 text-rose-500/50" size={48} />
        <h4 className="text-white font-semibold">AI Dashboard Generation Failed</h4>
        <p className="text-sm mt-2">{error || "Check your GEMINI_API_KEY settings."}</p>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 space-y-8 animate-in fade-in duration-500 overflow-y-auto">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-indigo-400 text-sm font-bold uppercase tracking-widest">
          <Sparkles size={16} />
          <span>AI Assisted Dashboard</span>
        </div>
        <h2 className="text-3xl font-bold text-white tracking-tight">{guide.title}</h2>
        <p className="text-slate-400 max-w-2xl leading-relaxed">{guide.description}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
            Suggested Actions
          </h3>
          <div className="space-y-3">
            {guide.quickActions.map((action, i) => (
              <button
                key={i}
                onClick={() => onActionClick(action)}
                className="w-full text-left bg-white/5 border border-white/10 hover:border-indigo-500/50 hover:bg-white/[0.08] p-4 rounded-xl transition-all group relative overflow-hidden"
              >
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <span className="text-white font-semibold flex items-center gap-2">
                      {action.label}
                      <ChevronRight size={14} className="text-indigo-500 opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                    </span>
                    <p className="text-xs text-slate-500 leading-relaxed">{action.description}</p>
                  </div>
                  <div className="bg-indigo-500/10 text-indigo-400 p-2 rounded-lg group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                    <Play size={16} fill="currentColor" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-indigo-500/5 border border-indigo-500/10 rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-indigo-300 uppercase tracking-wider flex items-center gap-2">
              <Lightbulb size={16} />
              Pro Tips
            </h3>
            <ul className="space-y-4">
              {guide.tips.map((tip, i) => (
                <li key={i} className="flex gap-3 text-sm text-slate-400 leading-relaxed">
                  <span className="text-indigo-400 flex-shrink-0 mt-1">•</span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
