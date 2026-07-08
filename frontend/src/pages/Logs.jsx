import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { CheckCircle2, XCircle, Send } from "lucide-react";

const badgeCls = (s) =>
  s === "Delivered" ? "bg-[#689F38]/10 text-[#689F38]"
  : s === "Failed" ? "bg-[#D32F2F]/10 text-[#D32F2F]"
  : "bg-[#8B5A2B]/10 text-[#8B5A2B]";

const Icon = ({ s }) =>
  s === "Delivered" ? <CheckCircle2 size={14} />
  : s === "Failed" ? <XCircle size={14} />
  : <Send size={14} />;

export default function Logs() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    api.get("/logs?limit=500").then(({ data }) => setRows(data));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>WhatsApp Logs</h1>
        <p className="text-sm text-[#795548] mt-1">Every message sent from Bournvill</p>
      </div>

      <div className="bv-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-[#795548]">
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Mobile</th>
              <th className="px-4 py-3">Kind</th>
              <th className="px-4 py-3">Message</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} className="border-t border-[#EFEBE9] hover:bg-[#FAFAF8]" data-testid={`log-row-${l.id}`}>
                <td className="px-4 py-3 font-medium text-[#3E2723]">{l.customer_name}</td>
                <td className="px-4 py-3 text-[#795548]">{l.mobile}</td>
                <td className="px-4 py-3 text-[#795548]">{l.kind}</td>
                <td className="px-4 py-3 text-[#795548] max-w-md truncate">{l.message}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${badgeCls(l.status)}`}>
                    <Icon s={l.status} /> {l.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-[#795548] text-xs">{new Date(l.created_at).toLocaleString()}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan="6" className="px-4 py-10 text-center text-[#795548]">No messages sent yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
