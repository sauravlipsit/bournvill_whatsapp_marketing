import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Send, MessageCircle } from "lucide-react";

export default function Settings() {
  const [cfg, setCfg] = useState(null);
  const [form, setForm] = useState({});
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await api.get("/settings/whatsapp");
    setCfg(data);
    setForm({
      access_token: "",
      phone_number_id: data.phone_number_id || "",
      waba_id: data.waba_id || "",
      live_mode: data.live_mode || false,
      default_template: data.default_template || "hello_world",
    });
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    setSaving(true);
    try {
      await api.put("/settings/whatsapp", form);
      toast.success("Settings saved");
      await load();
    } catch { toast.error("Save failed"); }
    finally { setSaving(false); }
  };

  const testSend = async () => {
    if (!testTo) { toast.error("Enter a WhatsApp number"); return; }
    setTesting(true);
    try {
      const { data } = await api.post("/settings/whatsapp/test", {
        mobile: testTo,
        template_name: form.default_template || "hello_world",
      });
      if (data.ok) {
        toast.success(`Message sent! Check your WhatsApp. ID: ${data.message_id?.slice(-12) || "sent"}`);
      } else {
        toast.error(`Failed: ${data.error?.slice(0, 200)}`);
      }
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Test send failed");
    } finally { setTesting(false); }
  };

  if (!cfg) return <div className="text-[#795548]">Loading...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-semibold" style={{ fontFamily: "Outfit" }}>Settings</h1>
        <p className="text-sm text-[#795548] mt-1">WhatsApp Business Cloud API configuration</p>
      </div>

      {/* Status banner */}
      <div className={`bv-card p-6 flex items-center gap-4 ${cfg.configured ? "border-[#689F38]" : "border-[#D2691E]"}`} data-testid="config-status">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
          cfg.configured ? "bg-[#689F38]/10 text-[#689F38]" : "bg-[#D2691E]/10 text-[#D2691E]"
        }`}>
          {cfg.configured ? <CheckCircle2 size={22} /> : <XCircle size={22} />}
        </div>
        <div className="flex-1">
          <div className="font-semibold" style={{ fontFamily: "Outfit" }}>
            {cfg.configured ? "WhatsApp Cloud API Connected" : "WhatsApp Not Configured"}
          </div>
          <div className="text-sm text-[#795548]">
            {cfg.configured
              ? (cfg.live_mode ? "Live mode ON — messages go to real WhatsApp." : "Test mode — messages are simulated.")
              : "Add your Meta credentials below to send real WhatsApp messages."}
          </div>
        </div>
        <div className={`text-xs px-3 py-1.5 rounded-full ${cfg.live_mode ? "bg-[#689F38]/10 text-[#689F38]" : "bg-[#8B5A2B]/10 text-[#8B5A2B]"}`}>
          {cfg.live_mode ? "LIVE" : "MOCK"}
        </div>
      </div>

      {/* Config form */}
      <div className="bv-card p-6 space-y-4">
        <h3 className="font-semibold text-lg" style={{ fontFamily: "Outfit" }}>Meta credentials</h3>

        <div>
          <label className="text-xs uppercase tracking-wider text-[#795548]">Access Token</label>
          <input
            data-testid="settings-access-token"
            type="password"
            value={form.access_token || ""}
            onChange={(e) => setForm({ ...form, access_token: e.target.value })}
            placeholder={cfg.access_token_masked || "Paste new token to update"}
            className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20"
          />
          <p className="text-[11px] text-[#795548] mt-1">
            Current: <span className="font-mono">{cfg.access_token_masked || "—"}</span> · Leave blank to keep the existing token.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs uppercase tracking-wider text-[#795548]">Phone Number ID</label>
            <input
              data-testid="settings-phone-id"
              value={form.phone_number_id || ""}
              onChange={(e) => setForm({ ...form, phone_number_id: e.target.value })}
              className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20"
            />
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-[#795548]">WhatsApp Business Account ID</label>
            <input
              data-testid="settings-waba-id"
              value={form.waba_id || ""}
              onChange={(e) => setForm({ ...form, waba_id: e.target.value })}
              className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs uppercase tracking-wider text-[#795548]">Default template for test sends</label>
            <input
              data-testid="settings-default-template"
              value={form.default_template || ""}
              onChange={(e) => setForm({ ...form, default_template: e.target.value })}
              placeholder="hello_world"
              className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20"
            />
            <p className="text-[11px] text-[#795548] mt-1">Meta-approved template name (e.g., hello_world).</p>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                data-testid="settings-live-mode"
                type="checkbox"
                checked={form.live_mode || false}
                onChange={(e) => setForm({ ...form, live_mode: e.target.checked })}
                className="w-5 h-5 accent-[#8B5A2B]"
              />
              <div>
                <div className="text-sm font-medium text-[#3E2723]">Live mode</div>
                <div className="text-xs text-[#795548]">Send messages via real Meta Cloud API. Turn off to simulate.</div>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button data-testid="settings-save-button" onClick={save} disabled={saving} className="bv-btn-primary">
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </div>

      {/* Test send */}
      <div className="bv-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#8B5A2B]/10 flex items-center justify-center text-[#8B5A2B]">
            <MessageCircle size={20} />
          </div>
          <div>
            <h3 className="font-semibold" style={{ fontFamily: "Outfit" }}>Send a test message</h3>
            <p className="text-xs text-[#795548]">Sends the default template to any verified WhatsApp number.</p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <input
            data-testid="test-mobile-input"
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            placeholder="+919812345601"
            className="flex-1 bg-white border border-[#EFEBE9] rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#8B5A2B]/20"
          />
          <button data-testid="test-send-button" onClick={testSend} disabled={testing}
            className="bv-btn-primary flex items-center gap-2">
            <Send size={16} /> {testing ? "Sending..." : "Send test"}
          </button>
        </div>

        <p className="text-xs text-[#795548]">
          ⚠️ In test mode, the recipient number must be verified in your Meta WhatsApp Manager
          (Meta only allows sending to verified test numbers until business verification is complete).
        </p>
      </div>
    </div>
  );
}
