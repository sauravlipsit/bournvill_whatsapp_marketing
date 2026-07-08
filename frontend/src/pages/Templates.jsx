import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, X, FileText } from "lucide-react";

const CATS = ["Birthday", "Anniversary", "Festival", "Discount", "ThankYou", "Feedback"];
const EMPTY = { name: "", category: "Discount", body: "" };

export default function Templates() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);

  const load = async () => {
    const { data } = await api.get("/templates");
    setRows(data);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.name || !form.body) { toast.error("Name and body required"); return; }
    try {
      if (editId) await api.put(`/templates/${editId}`, form);
      else await api.post(`/templates`, form);
      toast.success(editId ? "Template updated" : "Template added");
      setOpen(false); load();
    } catch { toast.error("Save failed"); }
  };

  const openEdit = (t) => { setForm(t); setEditId(t.id); setOpen(true); };
  const openAdd = () => { setForm(EMPTY); setEditId(null); setOpen(true); };

  const remove = async (id) => {
    if (!window.confirm("Delete template?")) return;
    await api.delete(`/templates/${id}`);
    toast.success("Deleted"); load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>Templates</h1>
          <p className="text-sm text-[#795548] mt-1">{rows.length} reusable message templates</p>
        </div>
        <button data-testid="new-template-button" onClick={openAdd} className="bv-btn-primary flex items-center gap-2">
          <Plus size={16} /> New Template
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rows.map((t) => (
          <div key={t.id} className="bv-card p-6" data-testid={`template-card-${t.id}`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#8B5A2B]/10 flex items-center justify-center text-[#8B5A2B]">
                  <FileText size={16} />
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-[#795548]">{t.category}</div>
                  <h3 className="font-semibold" style={{ fontFamily: "Outfit" }}>{t.name}</h3>
                </div>
              </div>
            </div>
            <p className="text-sm text-[#795548] mt-4 whitespace-pre-line line-clamp-6">{t.body}</p>
            <div className="flex gap-2 mt-4">
              <button data-testid={`edit-template-${t.id}`} onClick={() => openEdit(t)}
                className="flex-1 px-3 py-2 rounded-xl border border-[#EFEBE9] text-sm flex items-center justify-center gap-1 hover:bg-[#FAFAF8]">
                <Pencil size={14} /> Edit
              </button>
              <button data-testid={`delete-template-${t.id}`} onClick={() => remove(t.id)}
                className="p-2 rounded-xl border border-[#EFEBE9] text-[#795548] hover:text-[#D32F2F]">
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 bg-[#3E2723]/50 z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bv-card p-8 w-full max-w-lg" onClick={(e) => e.stopPropagation()} data-testid="template-modal">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-semibold" style={{ fontFamily: "Outfit" }}>{editId ? "Edit" : "New"} Template</h2>
              <button onClick={() => setOpen(false)}><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Name</label>
                <input data-testid="template-name-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Category</label>
                <select data-testid="template-category-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20">
                  {CATS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Body</label>
                <textarea data-testid="template-body-input" rows="6" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20" />
                <p className="text-[11px] text-[#795548] mt-1">Placeholders: {"{Name}"}, {"{FavoriteItem}"}, {"{Offer}"}, {"{Coupon}"}, {"{LastVisit}"}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-[#EFEBE9]">Cancel</button>
              <button data-testid="save-template-button" onClick={save} className="bv-btn-primary">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
