"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { soundManager } from "@/lib/sound";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Navigation, ShieldCheck, Zap } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const userStr = sessionStorage.getItem("user");
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        if (user.role === "CUSTOMER") router.push("/customer/dashboard");
        else if (user.role === "DRIVER") router.push("/driver/dashboard");
        else if (user.role === "ADMIN") router.push("/admin/dashboard");
        else setCheckingAuth(false);
      } catch {
        setCheckingAuth(false);
      }
    } else {
      setCheckingAuth(false);
    }
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      soundManager.unlockAudio();
      const response = await api.post("/auth/login", { email, password });
      const { token, user } = response.data;
      
      sessionStorage.setItem("token", token);
      sessionStorage.setItem("user", JSON.stringify(user));

      if (user.role === "CUSTOMER") router.push("/customer/dashboard");
      else if (user.role === "DRIVER") router.push("/driver/dashboard");
      else if (user.role === "ADMIN") router.push("/admin/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to sign in. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex font-sans selection:bg-indigo-500/30">
      {/* Left panel - Branding Hero */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 p-16 relative overflow-hidden border-r border-slate-800">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-10 left-10 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-16">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-600/30 ring-1 ring-white/20">
              <Navigation className="h-6 w-6 text-white transform -rotate-45" />
            </div>
            <div>
              <span className="text-2xl font-black tracking-tight text-white">FleetFlow</span>
              <p className="text-xs text-indigo-400 font-bold uppercase tracking-wider">Enterprise Fleet OS</p>
            </div>
          </div>

          <h1 className="text-5xl font-black tracking-tight leading-tight text-white mb-6">
            Unified Intelligent Fleet Booking & Telematics
          </h1>
          <p className="text-slate-300 text-lg max-w-lg font-normal leading-relaxed">
            Experience lightning-fast ride dispatching, seamless driver audio alerts, and real-time live route telematics across all devices.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-4 pt-12 border-t border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">End-to-End Encrypted</p>
              <p className="text-[10px] text-slate-400">Role-based JWT security</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">Sub-second Socket Sync</p>
              <p className="text-[10px] text-slate-400">Real-time driver ringing</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative">
        <div className="w-full max-w-md space-y-8 relative z-10">
          <div>
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Access Portal</span>
            <h2 className="text-3xl font-black tracking-tight text-white mt-1">Sign in to your account</h2>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <div className="bg-rose-950/40 border border-rose-500/30 text-rose-300 p-3.5 rounded-2xl text-xs font-medium flex items-center gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                {error}
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">Email Address</label>
                <Input
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="bg-slate-900 border-slate-800 focus:border-indigo-500 text-slate-100 h-12 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">Password</label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="bg-slate-900 border-slate-800 focus:border-indigo-500 text-slate-100 h-12 rounded-xl text-xs"
                />
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full h-12 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-indigo-600/25 transition-all mt-2" 
              disabled={loading}
            >
              {loading ? "Authenticating..." : "Sign In"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
