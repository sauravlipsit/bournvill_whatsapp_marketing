import { Coffee } from "lucide-react";

export default function Settings() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>Settings</h1>
        <p className="text-sm text-[#795548] mt-1">WhatsApp API & workspace configuration</p>
      </div>

      <div className="bv-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-[#8B5A2B]/10 flex items-center justify-center text-[#8B5A2B]">
            <Coffee size={20} />
          </div>
          <div>
            <h3 className="font-semibold" style={{ fontFamily: "Outfit" }}>WhatsApp Business Cloud API</h3>
            <p className="text-xs text-[#795548]">Coming in Phase 2 — currently using mock sender</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 opacity-60">
          {["Access Token", "Phone Number ID", "Business Account ID", "Webhook URL"].map((f) => (
            <div key={f}>
              <label className="text-xs uppercase tracking-wider text-[#795548]">{f}</label>
              <input disabled placeholder="•••••••••••••" className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2" />
            </div>
          ))}
        </div>
      </div>

      <div className="bv-card p-6">
        <h3 className="font-semibold mb-2" style={{ fontFamily: "Outfit" }}>Automation Schedule</h3>
        <p className="text-sm text-[#795548]">
          Birthday & anniversary wishes are ready to send with one click on the Dashboard.
          Automatic 9:00 AM cron will be enabled in Phase 2.
        </p>
      </div>
    </div>
  );
}
