import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Plus, Send, Trash2, X, Eye } from "lucide-react";

const EMPTY = { name: "", message: "", audience: "All", scheduled_at: "", template_id: "" };

export default function Campaigns() {
  const [rows, setRows] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(null);
  const [preview, setPreview] = useState(null);

  const load = async () => {
    const [c, t] = await Promise.all([api.get("/campaigns"), api.get("/templates")]);
    setRows(c.data); setTemplates(t.data);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.name || !form.message) { toast.error("Name & message required"); return; }
    try {
      const payload = {
        name: form.name, message: form.message, audience: form.audience,
        template_id: form.template_id || null, scheduled_at: form.scheduled_at || null,
      };
      await api.post("/campaigns", payload);
      toast.success("Campaign created");
      setOpen(false); setForm(EMPTY); load();
    } catch { toast.error("Failed"); }
  };

  const sendNow = async (c) => {
    // Fetch preview first
    try {
      const { data } = await api.get(`/campaigns/${c.id}/preview`);
      setPreview({ ...data, campaign: c });
    } catch {
      toast.error("Failed to load preview");
    }
  };

  const confirmSend = async () => {
    const c = preview.campaign;
    setPreview(null);
    setSending(c.id);
    try {
      const { data } = await api.post(`/campaigns/${c.id}/send`);
      toast.success(`Sent ${data.sent} · Delivered ${data.delivered} · Failed ${data.failed}`);
      load();
    } catch { toast.error("Send failed"); }
    finally { setSending(null); }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete campaign?")) return;
    await api.delete(`/campaigns/${id}`);
    toast.success("Deleted"); load();
  };

  const applyTemplate = (id) => {
    const t = templates.find((x) => x.id === id);
    if (t) setForm({ ...form, template_id: id, message: t.body, name: form.name || t.name });
    else setForm({ ...form, template_id: "" });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>Campaigns</h1>
          <p className="text-sm text-[#795548] mt-1">{rows.length} campaign(s)</p>
        </div>
        <button data-testid="new-campaign-button" onClick={() => { setForm(EMPTY); setOpen(true); }} className="bv-btn-primary flex items-center gap-2">
          <Plus size={16} /> New Campaign
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rows.map((c) => (
          <div key={c.id} className="bv-card p-6" data-testid={`campaign-card-${c.id}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs uppercase tracking-wider text-[#795548]">{c.audience}</div>
                <h3 className="font-semibold text-lg mt-1" style={{ fontFamily: "Outfit" }}>{c.name}</h3>
              </div>
              <span className={`text-xs px-2 py-1 rounded-full ${
                c.status === "Sent" ? "bg-[#689F38]/10 text-[#689F38]"
                : c.status === "Scheduled" ? "bg-[#D2691E]/10 text-[#D2691E]"
                : "bg-[#EFEBE9] text-[#795548]"
              }`}>{c.status}</span>
            </div>
            <p className="text-sm text-[#795548] mt-3 whitespace-pre-line line-clamp-4">{c.message}</p>
            {c.status === "Sent" && (
              <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                <div><div className="text-lg font-semibold text-[#3E2723]">{c.sent_count}</div><div className="text-[10px] uppercase text-[#795548]">Sent</div></div>
                <div><div className="text-lg font-semibold text-[#689F38]">{c.delivered_count}</div><div className="text-[10px] uppercase text-[#795548]">Delivered</div></div>
                <div><div className="text-lg font-semibold text-[#D32F2F]">{c.failed_count}</div><div className="text-[10px] uppercase text-[#795548]">Failed</div></div>
              </div>
            )}
            <div className="flex gap-2 mt-4">
              <button data-testid={`send-campaign-${c.id}`} onClick={() => sendNow(c)} disabled={sending === c.id}
                className="flex-1 bv-btn-primary flex items-center justify-center gap-2 text-sm">
                <Send size={14} /> {sending === c.id ? "Sending..." : c.status === "Sent" ? "Resend" : "Send now"}
              </button>
              <button data-testid={`delete-campaign-${c.id}`} onClick={() => remove(c.id)}
                className="p-2 rounded-xl border border-[#EFEBE9] text-[#795548] hover:text-[#D32F2F]">
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
        {rows.length === 0 && <div className="text-[#795548] col-span-full text-center py-10">No campaigns yet. Create one!</div>}
      </div>

      {open && (
        <div className="fixed inset-0 bg-[#3E2723]/50 z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bv-card p-8 w-full max-w-2xl" onClick={(e) => e.stopPropagation()} data-testid="campaign-modal">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-semibold" style={{ fontFamily: "Outfit" }}>New Campaign</h2>
              <button onClick={() => setOpen(false)}><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Campaign name</label>
                <input data-testid="campaign-name-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase tracking-wider text-[#795548]">Audience</label>
                  <select data-testid="campaign-audience-select" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}
                    className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20">
                    <option>All</option><option>VIP</option><option>Regular</option><option>New</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase tracking-wider text-[#795548]">Use template</label>
                  <select data-testid="campaign-template-select" value={form.template_id} onChange={(e) => applyTemplate(e.target.value)}
                    className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20">
                    <option value="">— None —</option>
                    {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Message (use {"{Name}"} for personalization)</label>
                <textarea data-testid="campaign-message-input" rows="6" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Schedule at (optional)</label>
                <input data-testid="campaign-schedule-input" type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-[#EFEBE9]">Cancel</button>
              <button data-testid="save-campaign-button" onClick={save} className="bv-btn-primary">Create</button>
            </div>
          </div>
        </div>
      )}

      {/* Broadcast approval preview */}
      {preview && (
        <div className="fixed inset-0 bg-[#3E2723]/50 z-50 flex items-center justify-center p-4" onClick={() => setPreview(null)}>
          <div className="bv-card p-8 w-full max-w-lg" onClick={(e) => e.stopPropagation()} data-testid="broadcast-preview-modal">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-2xl bg-[#D2691E]/10 flex items-center justify-center text-[#D2691E]">
                <Eye size={20} />
              </div>
              <div>
                <h2 className="text-xl font-semibold" style={{ fontFamily: "Outfit" }}>Broadcast approval</h2>
                <p className="text-xs text-[#795548]">Review before sending</p>
              </div>
            </div>

            <div className="bg-[#FAFAF8] border border-[#EFEBE9] rounded-2xl p-6 mb-4">
              <div className="text-4xl font-semibold text-[#8B5A2B]" style={{ fontFamily: "Outfit" }} data-testid="broadcast-recipient-count">
                {preview.recipient_count}
              </div>
              <div className="text-xs uppercase tracking-wider text-[#795548] mt-1">
                {preview.audience} recipients will receive this
              </div>
            </div>

            <div className="mb-4">
              <div className="text-xs uppercase tracking-wider text-[#795548] mb-2">
                Sample preview (as {preview.sample_recipient} will see it)
              </div>
              <div className="bg-[#DCF8C6] rounded-2xl rounded-tl-sm p-4 text-sm text-[#3E2723] whitespace-pre-line" data-testid="broadcast-sample">
                {preview.sample_preview}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button data-testid="broadcast-cancel" onClick={() => setPreview(null)} className="px-4 py-2 rounded-xl border border-[#EFEBE9]">Cancel</button>
              <button data-testid="broadcast-confirm-send" onClick={confirmSend}
                disabled={preview.recipient_count === 0}
                className="bv-btn-primary flex items-center gap-2">
                <Send size={16} /> Send to {preview.recipient_count}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
