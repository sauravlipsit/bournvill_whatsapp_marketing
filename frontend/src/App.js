import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import Login from "@/pages/Login";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Customers from "@/pages/Customers";
import Campaigns from "@/pages/Campaigns";
import Templates from "@/pages/Templates";
import AIWriter from "@/pages/AIWriter";
import Logs from "@/pages/Logs";
import Settings from "@/pages/Settings";
import Festivals from "@/pages/Festivals";
import Coupons from "@/pages/Coupons";
import "@/App.css";

const RequireAuth = ({ children }) => {
  const token = localStorage.getItem("bv_token");
  return token ? children : <Navigate to="/login" replace />;
};

export default function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Toaster position="top-right" richColors />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="customers" element={<Customers />} />
            <Route path="campaigns" element={<Campaigns />} />
            <Route path="festivals" element={<Festivals />} />
            <Route path="coupons" element={<Coupons />} />
            <Route path="templates" element={<Templates />} />
            <Route path="ai-writer" element={<AIWriter />} />
            <Route path="logs" element={<Logs />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </div>
  );
}
