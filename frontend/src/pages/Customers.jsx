import { useEffect, useState, useRef } from "react";
import { api, API } from "@/lib/api";
import { toast } from "sonner";
import { Plus, Search, Upload, Download, Pencil, Trash2, X } from "lucide-react";

const EMPTY = {
  name: "", mobile: "", birthday: "", anniversary: "", gender: "",
  favorite_items: "", last_visit: "", total_orders: 0, customer_type: "New", notes: "",
};

export default function Customers() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const fileRef = useRef(null);

  const load = async () => {
    const { data } = await api.get(`/customers?q=${encodeURIComponent(q)}`);
    setRows(data);
  };
  useEffect(() => { load(); }, [q]);

  const openAdd = () => { setForm(EMPTY); setEditId(null); setOpen(true); };
  const openEdit = (c) => {
    setForm({ ...EMPTY, ...c });
    setEditId(c.id);
    setOpen(true);
  };

  const save = async () => {
    if (!form.name || !form.mobile) { toast.error("Name and mobile required"); return; }
    try {
      const payload = { ...form, total_orders: Number(form.total_orders) || 0 };
      Object.keys(payload).forEach((k) => { if (payload[k] === "") payload[k] = null; });
      payload.name = form.name; payload.mobile = form.mobile;
      payload.total_orders = Number(form.total_orders) || 0;
      payload.favorite_items = form.favorite_items || "";
      payload.notes = form.notes || "";
      payload.customer_type = form.customer_type || "New";
      if (editId) await api.put(`/customers/${editId}`, payload);
      else await api.post(`/customers`, payload);
      toast.success(editId ? "Customer updated" : "Customer added");
      setOpen(false); load();
    } catch (e) {
      toast.error("Save failed");
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this customer?")) return;
    await api.delete(`/customers/${id}`);
    toast.success("Deleted"); load();
  };

  const onImport = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const fd = new FormData(); fd.append("file", f);
    try {
      const { data } = await api.post("/customers/import", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success(`Imported ${data.inserted} customers`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Import failed");
    } finally {
      e.target.value = "";
    }
  };

  const onExport = () => {
    const token = localStorage.getItem("bv_token");
    fetch(`${API}/customers/export`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = "bournvill_customers.csv"; a.click();
      });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>Customers</h1>
          <p className="text-sm text-[#795548] mt-1">{rows.length} customer(s)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button data-testid="import-csv-button" onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[#EFEBE9] text-[#3E2723] hover:bg-white transition-colors">
            <Upload size={16} /> Import CSV/Excel
          </button>
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" hidden onChange={onImport} />
          <button data-testid="export-csv-button" onClick={onExport}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[#EFEBE9] text-[#3E2723] hover:bg-white transition-colors">
            <Download size={16} /> Export
          </button>
          <button data-testid="add-customer-button" onClick={openAdd} className="bv-btn-primary flex items-center gap-2">
            <Plus size={16} /> Add Customer
          </button>
        </div>
      </div>

      <div className="bv-card p-2">
        <div className="flex items-center gap-2 px-4 py-2 border-b border-[#EFEBE9]">
          <Search size={16} className="text-[#795548]" />
          <input
            data-testid="customers-search-input"
            value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or mobile..."
            className="flex-1 bg-transparent outline-none text-sm text-[#3E2723] placeholder:text-[#A1887F]"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-[#795548]">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Birthday</th>
                <th className="px-4 py-3">Anniversary</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t border-[#EFEBE9] hover:bg-[#FAFAF8]" data-testid={`customer-row-${c.id}`}>
                  <td className="px-4 py-3 font-medium text-[#3E2723]">{c.name}</td>
                  <td className="px-4 py-3 text-[#795548]">{c.mobile}</td>
                  <td className="px-4 py-3 text-[#795548]">{c.birthday || "—"}</td>
                  <td className="px-4 py-3 text-[#795548]">{c.anniversary || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      c.customer_type === "VIP" ? "bg-[#D2691E]/10 text-[#D2691E]"
                      : c.customer_type === "Regular" ? "bg-[#8B5A2B]/10 text-[#8B5A2B]"
                      : "bg-[#689F38]/10 text-[#689F38]"
                    }`}>{c.customer_type}</span>
                  </td>
                  <td className="px-4 py-3 text-[#795548]">{c.total_orders}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button data-testid={`edit-customer-${c.id}`} onClick={() => openEdit(c)}
                        className="p-2 rounded-lg hover:bg-white text-[#795548] hover:text-[#8B5A2B]">
                        <Pencil size={15} />
                      </button>
                      <button data-testid={`delete-customer-${c.id}`} onClick={() => remove(c.id)}
                        className="p-2 rounded-lg hover:bg-white text-[#795548] hover:text-[#D32F2F]">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan="7" className="px-4 py-10 text-center text-[#795548]">No customers found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 bg-[#3E2723]/50 z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bv-card p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} data-testid="customer-modal">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-semibold" style={{ fontFamily: "Outfit" }}>{editId ? "Edit" : "Add"} Customer</h2>
              <button onClick={() => setOpen(false)} className="text-[#795548]"><X size={20} /></button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                ["name", "Name *", "text"], ["mobile", "Mobile *", "text"],
                ["birthday", "Birthday", "date"], ["anniversary", "Anniversary", "date"],
                ["gender", "Gender", "text"], ["favorite_items", "Favorite items", "text"],
                ["last_visit", "Last visit", "date"], ["total_orders", "Total orders", "number"],
              ].map(([k, label, type]) => (
                <div key={k}>
                  <label className="text-xs uppercase tracking-wider text-[#795548]">{label}</label>
                  <input
                    data-testid={`customer-${k.replace(/_/g, '-')}-input`}
                    type={type}
                    value={form[k] ?? ""}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                    className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 text-[#3E2723] focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B] outline-none"
                  />
                </div>
              ))}
              <div>
                <label className="text-xs uppercase tracking-wider text-[#795548]">Customer type</label>
                <select
                  data-testid="customer-type-select"
                  value={form.customer_type}
                  onChange={(e) => setForm({ ...form, customer_type: e.target.value })}
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 text-[#3E2723] focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B] outline-none"
                >
                  <option>New</option><option>Regular</option><option>VIP</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="text-xs uppercase tracking-wider text-[#795548]">Notes</label>
                <textarea
                  data-testid="field-notes"
                  value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows="3"
                  className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 text-[#3E2723] focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B] outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-[#EFEBE9]">Cancel</button>
              <button data-testid="save-customer-button" onClick={save} className="bv-btn-primary">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
