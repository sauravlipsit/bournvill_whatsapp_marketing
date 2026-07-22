import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, Send, FileText, Sparkles, ScrollText, Settings as SettingsIcon,
  LogOut, Coffee, PartyPopper, Ticket,
} from "lucide-react";

const links = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/customers", label: "Customers", icon: Users, testid: "nav-customers" },
  { to: "/campaigns", label: "Campaigns", icon: Send, testid: "nav-campaigns" },
  { to: "/festivals", label: "Festivals", icon: PartyPopper, testid: "nav-festivals" },
  { to: "/coupons", label: "Coupons", icon: Ticket, testid: "nav-coupons" },
  { to: "/templates", label: "Templates", icon: FileText, testid: "nav-templates" },
  { to: "/ai-writer", label: "AI Writer", icon: Sparkles, testid: "nav-ai-writer" },
  { to: "/logs", label: "WhatsApp Logs", icon: ScrollText, testid: "nav-logs" },
  { to: "/settings", label: "Settings", icon: SettingsIcon, testid: "nav-settings" },
];

export default function Layout() {
  const nav = useNavigate();
  const email = localStorage.getItem("bv_email") || "";
  const logout = () => {
    localStorage.removeItem("bv_token");
    localStorage.removeItem("bv_email");
    nav("/login");
  };
  return (
    <div className="min-h-screen bg-[#FAFAF8] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-[#EFEBE9] flex flex-col sticky top-0 h-screen">
        <div className="p-6 flex items-center gap-3 border-b border-[#EFEBE9]">
          <div className="w-10 h-10 rounded-2xl bg-[#8B5A2B] text-white flex items-center justify-center">
            <Coffee size={20} strokeWidth={1.75} />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#795548]">Bournvill</div>
            <div className="font-semibold text-[#3E2723]" style={{ fontFamily: "Outfit" }}>
              Cafe & Bakery
            </div>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {links.map(({ to, label, icon: Icon, testid }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              data-testid={testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-colors ${
                  isActive
                    ? "bg-[#8B5A2B] text-white"
                    : "text-[#795548] hover:bg-[#FAFAF8] hover:text-[#3E2723]"
                }`
              }
            >
              <Icon size={18} strokeWidth={1.75} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-[#EFEBE9]">
          <div className="text-xs text-[#795548] mb-2 truncate">{email}</div>
          <button
            data-testid="logout-button"
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-[#795548] hover:bg-[#FAFAF8] hover:text-[#D32F2F] transition-colors"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-x-hidden">
        <div className="max-w-7xl mx-auto p-6 md:p-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
