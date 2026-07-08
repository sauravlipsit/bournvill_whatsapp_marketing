import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Coffee } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("bournvillcafe@gmail.com");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      localStorage.setItem("bv_token", data.token);
      localStorage.setItem("bv_email", data.email);
      toast.success("Welcome back!");
      nav("/");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 bg-cover bg-center relative"
      style={{
        backgroundImage:
          "url('https://images.pexels.com/photos/37174129/pexels-photo-37174129.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940')",
      }}
    >
      <div className="absolute inset-0 bg-[#3E2723]/40" />
      <div
        data-testid="login-card"
        className="relative z-10 w-full max-w-md backdrop-blur-xl bg-white/85 border border-white/60 rounded-3xl p-10 shadow-2xl"
      >
        <div className="flex items-center gap-3 mb-8">
          <div className="w-11 h-11 rounded-2xl bg-[#8B5A2B] text-white flex items-center justify-center">
            <Coffee size={22} strokeWidth={1.75} />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-[#795548]">Bournvill</div>
            <div className="font-semibold text-lg text-[#3E2723]" style={{ fontFamily: "Outfit" }}>
              Cafe & Bakery
            </div>
          </div>
        </div>

        <h1 className="text-3xl font-semibold text-[#3E2723] mb-2" style={{ fontFamily: "Outfit" }}>
          Welcome back
        </h1>
        <p className="text-sm text-[#795548] mb-8">
          Sign in to manage your WhatsApp marketing.
        </p>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-[#795548] uppercase tracking-wider">Email</label>
            <input
              data-testid="login-email-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-4 py-3 text-[#3E2723] focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B] outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#795548] uppercase tracking-wider">Password</label>
            <input
              data-testid="login-password-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="mt-1 w-full bg-white border border-[#EFEBE9] rounded-xl px-4 py-3 text-[#3E2723] focus:ring-2 focus:ring-[#8B5A2B]/20 focus:border-[#8B5A2B] outline-none"
            />
          </div>
          <button
            data-testid="login-submit-button"
            disabled={loading}
            className="w-full bv-btn-primary py-3 mt-2"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="text-xs text-[#795548] mt-6 text-center">
          Default admin seeded on first launch.
        </p>
      </div>
    </div>
  );
}
