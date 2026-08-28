"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Truck, ShieldCheck, Zap } from "lucide-react";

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
      const response = await api.post("/auth/login", { email, password });
      const { token, user } = response.data;
      
      sessionStorage.setItem("token", token);
      sessionStorage.setItem("user", JSON.stringify(user));

      if (user.role === "CUSTOMER") router.push("/customer/dashboard");
      else if (user.role === "DRIVER") router.push("/driver/dashboard");
      else if (user.role === "ADMIN") router.push("/admin/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to login. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left panel - Branding */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-indigo-600 text-white p-12 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-indigo-500 to-indigo-900 opacity-90 z-0"></div>
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-white opacity-10 rounded-full blur-3xl"></div>
        <div className="absolute top-1/4 right-10 w-72 h-72 bg-blue-400 opacity-20 rounded-full blur-3xl"></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-12">
            <div className="bg-white/20 p-2 rounded-xl backdrop-blur-md">
              <Truck className="h-8 w-8 text-white" />
            </div>
            <span className="text-2xl font-bold tracking-tight">FleetFlow</span>
          </div>
          
          <h1 className="text-5xl font-extrabold tracking-tight leading-tight mb-6 mt-20">
            The modern way to manage your fleet operations.
          </h1>
          <p className="text-indigo-100 text-xl max-w-md font-medium">
            Seamlessly connect drivers, customers, and operations in one unified platform.
          </p>
        </div>

        <div className="relative z-10 flex gap-6 mt-20">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-200" />
            <span className="text-sm font-medium text-indigo-100">Secure & Encrypted</span>
          </div>
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-indigo-200" />
            <span className="text-sm font-medium text-indigo-100">Real-time Sync</span>
          </div>
        </div>
      </div>

      {/* Right panel - Login */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 relative">
        <div className="w-full max-w-md space-y-8 relative z-10">
          <div className="text-center lg:text-left space-y-2">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">Welcome back</h2>
            <p className="text-slate-500 font-medium">Please enter your details to sign in.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6 mt-8">
            {error && (
              <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm font-medium border border-red-100 flex items-center gap-3 shadow-sm animate-in fade-in slide-in-from-top-2">
                <div className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0"></div>
                {error}
              </div>
            )}
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700">Email Address</label>
                <Input
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="bg-white/50 backdrop-blur-sm border-slate-200 focus:border-indigo-500 focus:ring-indigo-500 h-12 transition-all shadow-sm rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-slate-700">Password</label>
                </div>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="bg-white/50 backdrop-blur-sm border-slate-200 focus:border-indigo-500 focus:ring-indigo-500 h-12 transition-all shadow-sm rounded-xl"
                />
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md hover:shadow-lg transition-all" 
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in to Dashboard"}
            </Button>
          </form>

          <div className="pt-8 mt-8 border-t border-slate-200">
            <p className="text-sm font-medium text-slate-500 mb-4 text-center lg:text-left">Demo credentials available:</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-100 p-3 rounded-lg text-xs font-mono text-slate-600 border border-slate-200">
                <span className="font-bold text-slate-800">Customer:</span><br/>customer@test.com
              </div>
              <div className="bg-slate-100 p-3 rounded-lg text-xs font-mono text-slate-600 border border-slate-200">
                <span className="font-bold text-slate-800">Driver 1-10:</span><br/>driver1@test.com
              </div>
              <div className="bg-slate-100 p-3 rounded-lg text-xs font-mono text-slate-600 border border-slate-200 col-span-2">
                <span className="font-bold text-slate-800">Admin:</span> admin@test.com
              </div>
            </div>
            <p className="text-xs text-center font-medium text-slate-400 mt-4">Password for all accounts is <span className="font-bold">password123</span></p>
          </div>
        </div>
      </div>
    </div>
  );
}
