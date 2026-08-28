"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { LogOut, Activity, Users, Car, Map, BarChart3, TrendingUp, RefreshCw, Zap } from "lucide-react";

export default function AdminDashboard() {
  const router = useRouter();
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchMetrics = async () => {
    try {
      const res = await api.get("/admin/metrics");
      setMetrics(res.data);
    } catch (err: any) {
      setError("Failed to load metrics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const userStr = sessionStorage.getItem("user");
    if (!userStr) {
      router.push("/login");
      return;
    }
    const user = JSON.parse(userStr);
    if (user.role !== "ADMIN") {
      router.push("/login");
      return;
    }
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 10000);
    return () => clearInterval(interval);
  }, [router]);

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.push("/login");
  };

  if (loading) return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 font-sans selection:bg-indigo-500/30">
      {/* Premium Header */}
      <header className="bg-slate-900/80 backdrop-blur-xl border-b border-white/5 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-xl text-white tracking-tight leading-none">FleetFlow</h1>
              <p className="text-xs text-indigo-400 font-bold mt-1 uppercase tracking-wider">Command Center</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="hidden md:flex items-center gap-2 text-sm text-slate-400 bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
              <RefreshCw className="w-4 h-4 animate-spin-slow" />
              Live Sync
            </div>
            <Button variant="ghost" onClick={handleLogout} className="text-slate-400 hover:text-white hover:bg-white/10 rounded-full px-4 h-10 transition-all">
              <LogOut className="w-4 h-4 mr-2" /> End Session
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-white tracking-tight">System Overview</h2>
            <p className="text-slate-400 mt-2">Real-time telemetry and financial metrics across your fleet.</p>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400 bg-emerald-400/10 px-4 py-2 rounded-xl border border-emerald-400/20">
            <Zap className="w-4 h-4" /> Systems Operational
          </div>
        </div>

        {error ? (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
            {error}
          </div>
        ) : (
          <>
            {/* Top Metrics Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="bg-slate-900/50 backdrop-blur-md border-white/5 overflow-hidden group">
                <CardContent className="p-6 relative">
                  <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
                    <Users className="w-24 h-24 text-white" />
                  </div>
                  <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center mb-4 border border-blue-500/30">
                    <Users className="w-6 h-6 text-blue-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Total Users</p>
                  <h3 className="text-4xl font-black text-white tracking-tighter">{metrics.totalUsers}</h3>
                </CardContent>
              </Card>

              <Card className="bg-slate-900/50 backdrop-blur-md border-white/5 overflow-hidden group">
                <CardContent className="p-6 relative">
                  <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
                    <Car className="w-24 h-24 text-white" />
                  </div>
                  <div className="w-12 h-12 bg-indigo-500/20 rounded-xl flex items-center justify-center mb-4 border border-indigo-500/30">
                    <Car className="w-6 h-6 text-indigo-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Total Rides</p>
                  <h3 className="text-4xl font-black text-white tracking-tighter">{metrics.totalRides}</h3>
                </CardContent>
              </Card>

              <Card className="bg-slate-900/50 backdrop-blur-md border-white/5 overflow-hidden group">
                <CardContent className="p-6 relative">
                  <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform duration-500">
                    <BarChart3 className="w-24 h-24 text-white" />
                  </div>
                  <div className="w-12 h-12 bg-emerald-500/20 rounded-xl flex items-center justify-center mb-4 border border-emerald-500/30">
                    <TrendingUp className="w-6 h-6 text-emerald-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Gross Revenue</p>
                  <h3 className="text-4xl font-black text-emerald-400 tracking-tighter">₹{metrics.totalRevenue}</h3>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-indigo-600 to-purple-700 border-0 overflow-hidden relative shadow-lg shadow-indigo-500/20">
                <div className="absolute -right-6 -bottom-6 opacity-20">
                  <Map className="w-32 h-32 text-white" />
                </div>
                <CardContent className="p-6 relative z-10 text-white flex flex-col h-full justify-between">
                  <div>
                    <p className="text-sm font-semibold text-indigo-200 uppercase tracking-widest mb-1">Fleet Health</p>
                    <h3 className="text-4xl font-black tracking-tighter">98.4%</h3>
                  </div>
                  <div className="mt-4">
                    <div className="w-full bg-black/20 rounded-full h-2 mb-2 border border-white/10">
                      <div className="bg-emerald-400 h-2 rounded-full w-[98.4%] shadow-[0_0_10px_rgba(52,211,153,0.5)]"></div>
                    </div>
                    <p className="text-xs text-indigo-200 font-medium">Optimal operational capacity</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Ride Status Distribution */}
            <h3 className="text-xl font-bold text-white tracking-tight pt-4">Ride Status Distribution</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {metrics.ridesByStatus.map((status: any) => {
                let colorClass = "bg-slate-800 text-slate-300 border-slate-700";
                let dotClass = "bg-slate-500";
                
                if (status._id === 'COMPLETED') { colorClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"; dotClass = "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"; }
                if (status._id === 'REQUESTED') { colorClass = "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"; dotClass = "bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.5)]"; }
                if (status._id === 'ACCEPTED') { colorClass = "bg-blue-500/10 text-blue-400 border-blue-500/20"; dotClass = "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]"; }
                if (status._id === 'STARTED' || status._id === 'DRIVER_ARRIVING') { colorClass = "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"; dotClass = "bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]"; }
                if (status._id === 'CANCELLED') { colorClass = "bg-rose-500/10 text-rose-400 border-rose-500/20"; dotClass = "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]"; }

                return (
                  <div key={status._id} className={`p-4 rounded-2xl border ${colorClass} flex flex-col justify-between h-24`}>
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-bold uppercase tracking-widest opacity-80">{status._id.replace('_', ' ')}</span>
                      <div className={`w-2 h-2 rounded-full ${dotClass}`} />
                    </div>
                    <span className="text-3xl font-black tracking-tighter">{status.count}</span>
                  </div>
                );
              })}
            </div>

            {/* Ride History */}
            <h3 className="text-xl font-bold text-white tracking-tight pt-8">Full Ride History</h3>
            <div className="bg-slate-900/50 backdrop-blur-md border border-white/5 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs font-semibold">
                    <tr>
                      <th className="px-6 py-4">ID</th>
                      <th className="px-6 py-4">Customer</th>
                      <th className="px-6 py-4">Driver</th>
                      <th className="px-6 py-4">Route</th>
                      <th className="px-6 py-4">Fare</th>
                      <th className="px-6 py-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {metrics.allRides?.map((ride: any) => (
                      <tr key={ride._id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-6 py-4 font-mono text-xs opacity-70">{ride._id.substring(0, 8)}</td>
                        <td className="px-6 py-4 font-medium text-white">{ride.customerId?.name || 'Unknown'}</td>
                        <td className="px-6 py-4">{ride.driverId?.name || <span className="text-slate-500 italic">Unassigned</span>}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="truncate max-w-[120px]" title={ride.pickup}>{ride.pickup}</span>
                            <span className="text-slate-500">&rarr;</span>
                            <span className="truncate max-w-[120px]" title={ride.destination}>{ride.destination}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-medium text-emerald-400">₹{ride.estimatedFare}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider
                            ${ride.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400' : ''}
                            ${ride.status === 'CANCELLED' ? 'bg-rose-500/10 text-rose-400' : ''}
                            ${!['COMPLETED', 'CANCELLED'].includes(ride.status) ? 'bg-blue-500/10 text-blue-400' : ''}
                          `}>
                            {ride.status.replace('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {(!metrics.allRides || metrics.allRides.length === 0) && (
                      <tr>
                        <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                          No rides found in the system.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
