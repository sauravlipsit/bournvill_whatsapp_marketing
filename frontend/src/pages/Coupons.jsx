import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Ticket, Plus, Trash2, Copy, X, CheckCircle2 } from "lucide-react";

const EMPTY = { label: "Weekend Special", discount: "20% OFF", expiry: "", prefix: "BV", usage_limit: 100 };

export default function Coupons() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const load = async () => {
    const { data } = await api.get("/coupons");
    setRows(data);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.label || !form.expiry) { toast.error("Label & expiry required"); return; }
    try {
      await api.post("/coupons", form);
      toast.success("Coupon generated");
      setOpen(false); load();
    } catch { toast.error("Failed"); }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete coupon?")) return;
    await api.delete(`/coupons/${id}`);
    toast.success("Deleted"); load();
  };

  const redeem = async (c) => {
    try {
      await api.post(`/coupons/${c.id}/redeem`);
      toast.success("Redeemed");
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Redeem failed");
    }
  };

  const copy = (code) => {
    navigator.clipboard.writeText(code);
    toast.success(`Copied ${code}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>Coupons</h1>
          <p className="text-sm text-[#795548] mt-1">{rows.length} generated · {rows.filter(r => r.active).length} active</p>
        </div>
        <button data-testid="new-coupon-button" onClick={() => { setForm(EMPTY); setOpen(true); }} className="bv-btn-primary flex items-center gap-2">
          <Plus size={16} /> Generate coupon
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rows.map((c) => {
          const exhausted = c.used >= c.usage_limit;
          return (
            <div key={c.id} className="bv-card p-6" data-testid={`coupon-card-${c.id}`}>
              <div className="flex items-start justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#D2691E]/10 flex items-center justify-center text-[#D2691E]">
                  <Ticket size={20} />
                </div>
                {exhausted && <span className="text-xs px-2 py-1 rounded-full bg-[#D32F2F]/10 text-[#D32F2F]">Exhausted</span>}
              </div>
              <div className="text-xs uppercase tracking-wider text-[#795548]">{c.label}</div>
              <div className="text-2xl font-mono mt-1 tracking-widest text-[#3E2723]" data-testid={`coupon-code-${c.id}`}>{c.code}</div>
              <div className="mt-2 text-lg font-semibold text-[#D2691E]" style={{ fontFamily: "Outfit" }}>{c.discount}</div>
              <div className="mt-3 text-xs text-[#795548]">
                Expires <span className="text-[#3E2723] font-medium">{c.expiry}</span> · Used {c.used}/{c.usage_limit}
              </div>
              <div className="w-full bg-[#EFEBE9] rounded-full h-1.5 mt-2">
                <div className="bg-[#8B5A2B] h-1.5 rounded-full transition-all"
                  style={{ width: `${Math.min(100, (c.used / c.usage_limit) * 100)}%` }}></div>
              </div>
              <div className="flex gap-2 mt-4">
                <button data-testid={`copy-coupon-${c.id}`} onClick={() => copy(c.code)}
                  className="flex-1 flex items-center justify-center gap-1 text-sm px-3 py-2 rounded-xl border border-[#EFEBE9] hover:bg-[#FAFAF8]">
                  <Copy size={14} /> Copy
                </button>
                <button data-testid={`redeem-coupon-${c.id}`} onClick={() => redeem(c)} disabled={exhausted}
                  className="flex-1 flex items-center justify-center gap-1 text-sm px-3 py-2 rounded-xl bg-[#8B5A2B] text-white hover:bg-[#6B4423] disabled:opacity-50">
                  <CheckCircle2 size={14} /> Redeem
                </button>
                <button data-testid={`delete-coupon-${c.id}`} onClick={() => remove(c.id)}
                  className="p-2 rounded-xl border border-[#EFEBE9] text-[#795548] hover:text-[#D32F2F]">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && <div className="text-[#795548] col-span-full text-center py-10">No coupons yet. Generate your first one!</div>}
      </div>

      {open && (
        <div className="fixed inset-0 bg-[#3E2723]/50 z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bv-card p-8 w-full max-w-md" onClick={(e) => e.stopPropagation()} data-testid="coupon-modal">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-semibold" style={{ fontFamily: "Outfit" }}>Generate coupon</h2>
              <button onClick={() => setOpen(false)}><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Label</label>
                <input data-testid="coupon-label-input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase tracking-wider text-[#795548]">Discount</label>
                  <input data-testid="coupon-discount-input" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })}
                    placeholder="20% OFF"
                    className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-wider text-[#795548]">Prefix</label>
                  <input data-testid="coupon-prefix-input" value={form.prefix} onChange={(e) => setForm({ ...form, prefix: e.target.value.toUpperCase().slice(0, 6) })}
                    placeholder="BV"
                    className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase tracking-wider text-[#795548]">Expiry</label>
                  <input data-testid="coupon-expiry-input" type="date" value={form.expiry} onChange={(e) => setForm({ ...form, expiry: e.target.value })}
                    className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-wider text-[#795548]">Usage limit</label>
                  <input data-testid="coupon-limit-input" type="number" value={form.usage_limit} onChange={(e) => setForm({ ...form, usage_limit: parseInt(e.target.value) || 1 })}
                    className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-[#EFEBE9]">Cancel</button>
              <button data-testid="save-coupon-button" onClick={save} className="bv-btn-primary">Generate</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
