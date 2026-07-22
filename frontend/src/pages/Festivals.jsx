import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Sparkles, Sun, Moon, Flag, Heart, Gift, Send, Plus, Trash2, X } from "lucide-react";

const ICONS = { sparkles: Sparkles, sun: Sun, moon: Moon, flag: Flag, heart: Heart, gift: Gift };
const EMPTY = { name: "", date: "", message: "", enabled: true, icon: "sparkles" };

export default function Festivals() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [sending, setSending] = useState(null);

  const load = async () => {
    const { data } = await api.get("/festivals");
    setRows(data);
  };
  useEffect(() => { load(); }, []);

  const toggle = async (f) => {
    await api.put(`/festivals/${f.id}`, { ...f, enabled: !f.enabled });
    load();
  };

  const save = async () => {
    if (!form.name || !form.date || !form.message) { toast.error("Name, date & message required"); return; }
    try {
      if (editId) await api.put(`/festivals/${editId}`, form);
      else await api.post("/festivals", form);
      toast.success(editId ? "Festival updated" : "Festival added");
      setOpen(false); load();
    } catch { toast.error("Save failed"); }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this festival?")) return;
    await api.delete(`/festivals/${id}`);
    toast.success("Deleted"); load();
  };

  const sendNow = async (f) => {
    if (!window.confirm(`Send "${f.name}" wishes to ALL customers now?`)) return;
    setSending(f.id);
    try {
      const { data } = await api.post(`/festivals/${f.id}/send`);
      toast.success(`Sent ${data.sent} · Delivered ${data.delivered} · Failed ${data.failed}`);
      load();
    } catch { toast.error("Send failed"); }
    finally { setSending(null); }
  };

  const openEdit = (f) => { setForm(f); setEditId(f.id); setOpen(true); };
  const openAdd = () => { setForm(EMPTY); setEditId(null); setOpen(true); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>Festival Calendar</h1>
          <p className="text-sm text-[#795548] mt-1">Auto-send festive wishes with a click — {rows.filter(r => r.enabled).length} active</p>
        </div>
        <button data-testid="add-festival-button" onClick={openAdd} className="bv-btn-primary flex items-center gap-2">
          <Plus size={16} /> Add festival
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rows.map((f) => {
          const Icon = ICONS[f.icon] || Sparkles;
          return (
            <div key={f.id} className={`bv-card p-6 relative ${!f.enabled ? "opacity-60" : ""}`} data-testid={`festival-card-${f.id}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#D2691E]/10 flex items-center justify-center text-[#D2691E]">
                    <Icon size={20} strokeWidth={1.75} />
                  </div>
                  <div>
                    <h3 className="font-semibold" style={{ fontFamily: "Outfit" }}>{f.name}</h3>
                    <div className="text-xs text-[#795548]">{f.date}</div>
                  </div>
                </div>
                <label className="cursor-pointer inline-flex items-center">
                  <input
                    type="checkbox"
                    data-testid={`toggle-festival-${f.id}`}
                    checked={f.enabled}
                    onChange={() => toggle(f)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-[#EFEBE9] peer-checked:bg-[#8B5A2B] rounded-full relative transition-colors">
                    <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${f.enabled ? "translate-x-5" : ""}`}></div>
                  </div>
                </label>
              </div>
              <p className="text-sm text-[#795548] whitespace-pre-line line-clamp-4 min-h-[80px]">{f.message}</p>
              <div className="flex gap-2 mt-4">
                <button data-testid={`send-festival-${f.id}`} onClick={() => sendNow(f)} disabled={sending === f.id || !f.enabled}
                  className="flex-1 bv-btn-primary flex items-center justify-center gap-2 text-sm">
                  <Send size={14} /> {sending === f.id ? "Sending..." : "Send now"}
                </button>
                <button onClick={() => openEdit(f)} className="px-3 py-2 rounded-xl border border-[#EFEBE9] text-xs text-[#795548] hover:bg-[#FAFAF8]">Edit</button>
                <button data-testid={`delete-festival-${f.id}`} onClick={() => remove(f.id)}
                  className="p-2 rounded-xl border border-[#EFEBE9] text-[#795548] hover:text-[#D32F2F]">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {open && (
        <div className="fixed inset-0 bg-[#3E2723]/50 z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bv-card p-8 w-full max-w-lg" onClick={(e) => e.stopPropagation()} data-testid="festival-modal">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-semibold" style={{ fontFamily: "Outfit" }}>{editId ? "Edit" : "New"} Festival</h2>
              <button onClick={() => setOpen(false)}><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Name</label>
                <input data-testid="festival-name-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Date</label>
                <input data-testid="festival-date-input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Message</label>
                <textarea data-testid="festival-message-input" rows="5" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Icon</label>
                <select data-testid="festival-icon-select" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20">
                  {Object.keys(ICONS).map((k) => <option key={k}>{k}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-[#EFEBE9]">Cancel</button>
              <button data-testid="save-festival-button" onClick={save} className="bv-btn-primary">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
