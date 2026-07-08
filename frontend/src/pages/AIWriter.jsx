import { useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Sparkles, Copy, Wand2 } from "lucide-react";

const TONES = ["Warm & Friendly", "Playful", "Elegant", "Urgent Offer", "Grateful"];
const IDEAS = [
  "Weekend cake offer — Buy 1 Get 1 on cheesecakes",
  "Monsoon coffee combo: cappuccino + croissant",
  "New menu launch: French pastries",
  "Diwali sweets pre-order reminder",
];

export default function AIWriter() {
  const [prompt, setPrompt] = useState(IDEAS[0]);
  const [tone, setTone] = useState(TONES[0]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const generate = async () => {
    if (!prompt.trim()) { toast.error("Enter a brief"); return; }
    setLoading(true); setMessage("");
    try {
      const { data } = await api.post("/ai/write", { prompt, tone });
      setMessage(data.message);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "AI generation failed");
    } finally { setLoading(false); }
  };

  const copy = () => {
    navigator.clipboard.writeText(message);
    toast.success("Copied to clipboard");
  };

  return (
    <div className="space-y-8">
      <div
        className="rounded-2xl overflow-hidden relative p-10 text-white"
        style={{
          backgroundImage: "linear-gradient(rgba(62,39,35,0.7), rgba(62,39,35,0.7)), url('https://images.unsplash.com/photo-1517427294546-5aa121f68e8a?crop=entropy&cs=srgb&fm=jpg&w=1400&q=85')",
          backgroundSize: "cover", backgroundPosition: "center",
        }}
      >
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest opacity-80">
          <Sparkles size={14} /> AI Writer
        </div>
        <h1 className="text-4xl font-semibold mt-2" style={{ fontFamily: "Outfit" }}>
          Craft promotional messages in seconds
        </h1>
        <p className="text-sm opacity-90 mt-2 max-w-2xl">
          Claude Sonnet 4.5 writes on-brand WhatsApp messages for Bournvill Cafe & Bakery.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: input */}
        <div className="bv-card p-6" data-testid="ai-input-panel">
          <h3 className="font-semibold text-lg" style={{ fontFamily: "Outfit" }}>Brief</h3>
          <p className="text-xs text-[#795548] mb-4">Describe the offer, product or occasion.</p>

          <label className="text-xs uppercase tracking-wider text-[#795548]">Brief</label>
          <textarea data-testid="ai-prompt-input" rows="5" value={prompt} onChange={(e) => setPrompt(e.target.value)}
            className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20 mb-3" />

          <div className="flex flex-wrap gap-2 mb-4">
            {IDEAS.map((i) => (
              <button key={i} onClick={() => setPrompt(i)}
                className="text-xs px-3 py-1.5 rounded-full bg-[#FAFAF8] border border-[#EFEBE9] text-[#795548] hover:bg-white">
                {i}
              </button>
            ))}
          </div>

          <label className="text-xs uppercase tracking-wider text-[#795548]">Tone</label>
          <div className="flex flex-wrap gap-2 mt-2 mb-6">
            {TONES.map((t) => (
              <button
                key={t}
                data-testid={`tone-${t.replace(/\s+/g, '-').toLowerCase()}`}
                onClick={() => setTone(t)}
                className={`text-sm px-3 py-1.5 rounded-full border transition-colors ${
                  tone === t ? "bg-[#8B5A2B] text-white border-[#8B5A2B]" : "border-[#EFEBE9] text-[#795548] hover:bg-[#FAFAF8]"
                }`}
              >{t}</button>
            ))}
          </div>

          <button data-testid="ai-generate-button" onClick={generate} disabled={loading}
            className="w-full bv-btn-primary flex items-center justify-center gap-2 py-3">
            <Wand2 size={16} /> {loading ? "Writing..." : "Generate message"}
          </button>
        </div>

        {/* Right: output */}
        <div className="bv-card p-6" data-testid="ai-output-panel">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-lg" style={{ fontFamily: "Outfit" }}>Preview</h3>
              <p className="text-xs text-[#795548]">Ready to paste into a campaign</p>
            </div>
            {message && (
              <button data-testid="ai-copy-button" onClick={copy}
                className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-full border border-[#EFEBE9] text-[#795548] hover:bg-[#FAFAF8]">
                <Copy size={12} /> Copy
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-[#FAFAF8] border border-[#EFEBE9] p-6 min-h-[280px] whitespace-pre-line text-[#3E2723]" data-testid="ai-message-output">
            {loading && <div className="text-[#795548] text-sm">Claude is drafting your message...</div>}
            {!loading && !message && <div className="text-[#795548] text-sm">Your generated message will appear here.</div>}
            {message}
          </div>
        </div>
      </div>
    </div>
  );
}
