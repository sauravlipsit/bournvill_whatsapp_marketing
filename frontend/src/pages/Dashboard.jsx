import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import {
  Users, Send, CheckCircle2, XCircle, Cake, Heart, TrendingUp, Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar,
} from "recharts";

const Stat = ({ icon: Icon, label, value, tone = "primary", testid }) => (
  <div className="bv-card p-6" data-testid={testid}>
    <div className="flex items-start justify-between">
      <div>
        <div className="text-xs uppercase tracking-wider text-[#795548]">{label}</div>
        <div className="text-3xl mt-2 font-semibold text-[#3E2723]" style={{ fontFamily: "Outfit" }}>
          {value}
        </div>
      </div>
      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
        tone === "success" ? "bg-[#689F38]/10 text-[#689F38]"
        : tone === "danger" ? "bg-[#D32F2F]/10 text-[#D32F2F]"
        : tone === "accent" ? "bg-[#D2691E]/10 text-[#D2691E]"
        : "bg-[#8B5A2B]/10 text-[#8B5A2B]"
      }`}>
        <Icon size={20} strokeWidth={1.75} />
      </div>
    </div>
  </div>
);

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [upcoming, setUpcoming] = useState({ birthdays: [], anniversaries: [] });
  const [today, setToday] = useState({ birthdays: [], anniversaries: [] });
  const [running, setRunning] = useState(false);

  const load = async () => {
    const [a, u, t] = await Promise.all([
      api.get("/analytics"),
      api.get("/automation/upcoming?days=14"),
      api.get("/automation/today"),
    ]);
    setData(a.data); setUpcoming(u.data); setToday(t.data);
  };
  useEffect(() => { load(); }, []);

  const runAutomation = async () => {
    setRunning(true);
    try {
      const { data } = await api.post("/automation/run");
      toast.success(`Sent ${data.birthday_sent} birthday + ${data.anniversary_sent} anniversary wishes`);
      await load();
    } catch (e) {
      toast.error("Automation run failed");
    } finally {
      setRunning(false);
    }
  };

  if (!data) return <div className="text-[#795548]">Loading dashboard...</div>;

  const segData = Object.entries(data.segments).map(([k, v]) => ({ name: k, value: v }));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-sm text-[#795548]">Good day at Bournvill</div>
          <h1 className="text-4xl font-semibold mt-1" style={{ fontFamily: "Outfit" }}>
            Marketing Overview
          </h1>
        </div>
        <button
          data-testid="run-automation-button"
          onClick={runAutomation}
          disabled={running}
          className="bv-btn-primary flex items-center gap-2"
        >
          <Sparkles size={16} /> {running ? "Sending..." : "Run today's wishes"}
        </button>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Stat icon={Users} label="Total Customers" value={data.total_customers} testid="stat-customers" />
        <Stat icon={Send} label="Messages Sent" value={data.messages_sent} testid="stat-sent" tone="accent" />
        <Stat icon={CheckCircle2} label="Delivered" value={data.delivered} testid="stat-delivered" tone="success" />
        <Stat icon={XCircle} label="Failed" value={data.failed} testid="stat-failed" tone="danger" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bv-card p-6 lg:col-span-2" data-testid="chart-trend">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-lg" style={{ fontFamily: "Outfit" }}>Last 7 days</h3>
              <p className="text-xs text-[#795548]">Messages sent trend</p>
            </div>
            <TrendingUp className="text-[#8B5A2B]" size={18} />
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data.trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFEBE9" />
              <XAxis dataKey="day" stroke="#795548" fontSize={12} />
              <YAxis stroke="#795548" fontSize={12} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #EFEBE9" }} />
              <Line type="monotone" dataKey="count" stroke="#8B5A2B" strokeWidth={2.5} dot={{ fill: "#D2691E" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="bv-card p-6" data-testid="chart-segments">
          <h3 className="font-semibold text-lg mb-4" style={{ fontFamily: "Outfit" }}>Customer Segments</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={segData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFEBE9" />
              <XAxis dataKey="name" stroke="#795548" fontSize={12} />
              <YAxis stroke="#795548" fontSize={12} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #EFEBE9" }} />
              <Bar dataKey="value" fill="#D2691E" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Upcoming events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bv-card p-6" data-testid="upcoming-birthdays">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-[#D2691E]/10 flex items-center justify-center text-[#D2691E]">
              <Cake size={20} />
            </div>
            <div>
              <h3 className="font-semibold" style={{ fontFamily: "Outfit" }}>Upcoming Birthdays</h3>
              <p className="text-xs text-[#795548]">Next 14 days · {today.birthdays.length} today</p>
            </div>
          </div>
          <div className="space-y-2">
            {upcoming.birthdays.length === 0 && <div className="text-sm text-[#795548]">No birthdays coming up.</div>}
            {upcoming.birthdays.slice(0, 6).map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2 border-b border-[#EFEBE9] last:border-0">
                <div>
                  <div className="text-sm font-medium text-[#3E2723]">{c.name}</div>
                  <div className="text-xs text-[#795548]">{c.mobile}</div>
                </div>
                <div className="text-xs text-[#795548]">{c.birthday}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="bv-card p-6" data-testid="upcoming-anniversaries">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-[#8B5A2B]/10 flex items-center justify-center text-[#8B5A2B]">
              <Heart size={20} />
            </div>
            <div>
              <h3 className="font-semibold" style={{ fontFamily: "Outfit" }}>Upcoming Anniversaries</h3>
              <p className="text-xs text-[#795548]">Next 14 days · {today.anniversaries.length} today</p>
            </div>
          </div>
          <div className="space-y-2">
            {upcoming.anniversaries.length === 0 && <div className="text-sm text-[#795548]">No anniversaries coming up.</div>}
            {upcoming.anniversaries.slice(0, 6).map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2 border-b border-[#EFEBE9] last:border-0">
                <div>
                  <div className="text-sm font-medium text-[#3E2723]">{c.name}</div>
                  <div className="text-xs text-[#795548]">{c.mobile}</div>
                </div>
                <div className="text-xs text-[#795548]">{c.anniversary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Delivery banner */}
      <div
        className="rounded-2xl overflow-hidden relative p-8 text-white"
        data-testid="delivery-banner"
        style={{
          backgroundImage: "linear-gradient(rgba(62,39,35,0.75), rgba(62,39,35,0.75)), url('https://images.pexels.com/photos/31672060/pexels-photo-31672060.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940')",
          backgroundSize: "cover", backgroundPosition: "center",
        }}
      >
        <div className="text-xs uppercase tracking-widest opacity-80">Delivery rate</div>
        <div className="text-5xl font-semibold mt-2" style={{ fontFamily: "Outfit" }}>
          {data.delivery_rate}%
        </div>
        <p className="text-sm opacity-90 mt-2 max-w-lg">
          Across {data.messages_sent} total WhatsApp messages sent from Bournvill. Retry & delivery tracking is on.
        </p>
      </div>
    </div>
  );
}
