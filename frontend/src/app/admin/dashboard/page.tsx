"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { getSocket, disconnectSocket } from "@/lib/socket";
import { soundManager } from "@/lib/sound";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { 
  LogOut, Activity, Users, Car, Map, BarChart3, TrendingUp, 
  RefreshCw, Zap, Shield, ShieldCheck, CheckCircle2, Clock, 
  Search, Eye, ArrowUpRight, Volume2, VolumeX, AlertTriangle
} from "lucide-react";

export default function AdminDashboard() {
  const router = useRouter();
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedRideDetails, setSelectedRideDetails] = useState<any>(null);
  const [liveEvents, setLiveEvents] = useState<Array<{ id: string; event: string; time: string; type: string }>>([]);
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMetrics = async () => {
    try {
      setRefreshing(true);
      const res = await api.get("/admin/metrics");
      setMetrics(res.data);
    } catch (err: any) {
      setError("Failed to load command metrics");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const addLiveEvent = (eventText: string, type: "create" | "accept" | "update" | "cancel") => {
    const timeStr = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setLiveEvents((prev) => [
      { id: Math.random().toString(), event: eventText, time: timeStr, type },
      ...prev.slice(0, 19)
    ]);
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
    setIsSoundMuted(soundManager.getIsMuted());
    fetchMetrics();

    const socket = getSocket();

    const handleRideCreated = (ride: any) => {
      fetchMetrics();
      addLiveEvent(`New ride requested: ${ride.pickup} → ${ride.destination}`, "create");
      soundManager.playNotificationChime();
    };

    const handleRideAccepted = (ride: any) => {
      fetchMetrics();
      addLiveEvent(`Driver ${ride.driverId?.name || "assigned"} accepted ride #${ride._id.substring(ride._id.length - 6).toUpperCase()}`, "accept");
      soundManager.playNotificationChime();
    };

    const handleRideUpdated = (ride: any) => {
      fetchMetrics();
      addLiveEvent(`Ride #${ride._id.substring(ride._id.length - 6).toUpperCase()} transitioned to ${ride.status}`, "update");
      if (ride.status === 'COMPLETED') {
        soundManager.playSuccessChime();
      }
    };

    const handleRideCancelled = (ride: any) => {
      fetchMetrics();
      addLiveEvent(`Ride #${ride._id.substring(ride._id.length - 6).toUpperCase()} was cancelled`, "cancel");
      soundManager.playAlertSound();
    };

    socket.on('ride:created', handleRideCreated);
    socket.on('ride:accepted', handleRideAccepted);
    socket.on('ride:updated', handleRideUpdated);
    socket.on('ride:cancelled', handleRideCancelled);

    return () => {
      socket.off('ride:created', handleRideCreated);
      socket.off('ride:accepted', handleRideAccepted);
      socket.off('ride:updated', handleRideUpdated);
      socket.off('ride:cancelled', handleRideCancelled);
    };
  }, [router]);

  const handleToggleMute = () => {
    const newMute = soundManager.toggleMute();
    setIsSoundMuted(newMute);
    if (!newMute) soundManager.playNotificationChime();
  };

  const handleLogout = () => {
    disconnectSocket();
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-bold text-slate-400">Connecting to FleetFlow Command Center...</p>
      </div>
    );
  }

  const allRides = metrics?.allRides || [];
  const filteredRides = allRides.filter((ride: any) => {
    const matchesStatus = statusFilter === "ALL" || ride.status === statusFilter;
    const query = searchQuery.toLowerCase();
    const matchesSearch = !query || 
      ride._id.toLowerCase().includes(query) ||
      (ride.customerId?.name && ride.customerId.name.toLowerCase().includes(query)) ||
      (ride.driverId?.name && ride.driverId.name.toLowerCase().includes(query)) ||
      (ride.pickup && ride.pickup.toLowerCase().includes(query)) ||
      (ride.destination && ride.destination.toLowerCase().includes(query));
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30">
      {/* Executive Header */}
      <header className="bg-slate-900/80 backdrop-blur-2xl border-b border-slate-800/80 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-600/30 ring-1 ring-white/20">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xl text-white tracking-tight leading-none">FleetFlow</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold uppercase tracking-wider">
                  Command Ops
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">Central Fleet Intelligence</p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Live Sync Status */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/80 text-xs font-semibold text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>Telemetry Active</span>
            </div>

            {/* Refresh Button */}
            <button
              onClick={fetchMetrics}
              disabled={refreshing}
              className="p-2.5 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-all text-xs font-semibold"
              title="Refresh telemetry"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-indigo-400' : ''}`} />
            </button>

            {/* Audio Toggle */}
            <button
              onClick={handleToggleMute}
              className={`p-2.5 rounded-xl border transition-all text-xs font-semibold ${
                isSoundMuted 
                  ? 'bg-slate-800/50 border-slate-700 text-slate-400' 
                  : 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400'
              }`}
              title={isSoundMuted ? "Sound alerts muted" : "Sound alerts enabled"}
            >
              {isSoundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-indigo-400 animate-pulse" />}
            </button>

            {/* Sign Out */}
            <Button 
              variant="ghost" 
              onClick={handleLogout} 
              className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl px-3.5 h-10 border border-transparent hover:border-rose-500/20 transition-all text-xs font-semibold"
            >
              <LogOut className="w-4 h-4 mr-1.5" /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Top KPI Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Revenue */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:scale-110 transition-transform">
              <TrendingUp className="w-24 h-24 text-emerald-400" />
            </div>
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-4">
              <TrendingUp className="w-5 h-5" />
            </div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Gross Fleet Revenue</p>
            <h3 className="text-3xl font-black text-emerald-400 font-mono tracking-tight mt-1">₹{metrics?.totalRevenue || 0}</h3>
            <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
              <span className="text-emerald-400 font-bold">100%</span> settled revenue
            </p>
          </div>

          {/* Total Rides */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:scale-110 transition-transform">
              <Car className="w-24 h-24 text-indigo-400" />
            </div>
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4">
              <Car className="w-5 h-5" />
            </div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Dispatches</p>
            <h3 className="text-3xl font-black text-white font-mono tracking-tight mt-1">{metrics?.totalRides || 0}</h3>
            <p className="text-[11px] text-slate-500 mt-2">All-time trip bookings</p>
          </div>

          {/* Active Users */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:scale-110 transition-transform">
              <Users className="w-24 h-24 text-blue-400" />
            </div>
            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
              <Users className="w-5 h-5" />
            </div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Registered Accounts</p>
            <h3 className="text-3xl font-black text-white font-mono tracking-tight mt-1">{metrics?.totalUsers || 0}</h3>
            <p className="text-[11px] text-slate-500 mt-2">Drivers, Customers & Staff</p>
          </div>

          {/* Fleet Health Gauge */}
          <div className="bg-gradient-to-br from-indigo-900/60 to-purple-900/60 border border-indigo-500/30 rounded-3xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase font-bold text-indigo-200 tracking-wider">Operational Health</span>
                <span className="px-2 py-0.5 rounded bg-emerald-400/20 text-emerald-300 text-[10px] font-bold">Optimal</span>
              </div>
              <h3 className="text-3xl font-black text-white font-mono tracking-tight">99.2%</h3>
            </div>
            <div className="mt-4">
              <div className="w-full bg-slate-950/60 rounded-full h-2 overflow-hidden border border-white/10">
                <div className="h-full bg-emerald-400 w-[99.2%] rounded-full shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
              </div>
              <p className="text-[10px] text-indigo-200/70 font-semibold mt-1.5">Socket streaming & DB synchronized</p>
            </div>
          </div>
        </div>

        {/* Live Dispatch Stream & Status Breakdown Grid */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left 8 Cols: Status Matrix */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black text-white tracking-tight">Fleet Status Breakdown</h3>
              <span className="text-xs text-slate-400 font-medium">Real-time status counters</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {(metrics?.ridesByStatus || []).map((st: any) => {
                let badgeStyle = "bg-slate-900/80 border-slate-800 text-slate-300";
                let dotStyle = "bg-slate-400";
                if (st._id === 'REQUESTED') { badgeStyle = "bg-amber-950/40 border-amber-500/30 text-amber-300"; dotStyle = "bg-amber-400"; }
                if (st._id === 'ACCEPTED') { badgeStyle = "bg-blue-950/40 border-blue-500/30 text-blue-300"; dotStyle = "bg-blue-400"; }
                if (st._id === 'DRIVER_ARRIVING' || st._id === 'STARTED') { badgeStyle = "bg-indigo-950/40 border-indigo-500/30 text-indigo-300"; dotStyle = "bg-indigo-400"; }
                if (st._id === 'COMPLETED') { badgeStyle = "bg-emerald-950/40 border-emerald-500/30 text-emerald-300"; dotStyle = "bg-emerald-400"; }
                if (st._id === 'CANCELLED') { badgeStyle = "bg-rose-950/40 border-rose-500/30 text-rose-300"; dotStyle = "bg-rose-400"; }

                return (
                  <div 
                    key={st._id}
                    onClick={() => setStatusFilter(statusFilter === st._id ? "ALL" : st._id)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all hover:scale-[1.02] flex flex-col justify-between h-24 ${badgeStyle} ${
                      statusFilter === st._id ? 'ring-2 ring-indigo-400' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider">{st._id.replace('_', ' ')}</span>
                      <span className={`w-2 h-2 rounded-full ${dotStyle} animate-pulse`} />
                    </div>
                    <p className="text-2xl font-black font-mono">{st.count}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 4 Cols: Real-time Event Feed */}
          <div className="lg:col-span-4 bg-slate-900/80 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-3">
                <span className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" /> Live Dispatch Stream
                </span>
                <span className="text-[10px] font-bold text-slate-500 font-mono">Real-time</span>
              </div>

              <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                {liveEvents.map((ev) => (
                  <div key={ev.id} className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 text-xs flex items-start justify-between gap-2">
                    <span className="text-slate-300 font-medium leading-snug">{ev.event}</span>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0">{ev.time}</span>
                  </div>
                ))}
                {liveEvents.length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-8">Listening for incoming socket events...</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Master Rides Table */}
        <div className="space-y-4 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-2xl font-black text-white tracking-tight">Fleet Master Log</h3>
              <p className="text-xs text-slate-400 mt-0.5">Comprehensive audit ledger of all ride bookings</p>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search by ID, Driver, Customer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-10 w-64 bg-slate-900 border-slate-800 text-xs rounded-xl"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-900 text-xs font-bold text-slate-300 border border-slate-800 rounded-xl px-3 h-10 outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="REQUESTED">Requested</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="DRIVER_ARRIVING">Driver Arriving</option>
                <option value="STARTED">Started</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[11px] font-bold tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Ride ID</th>
                    <th className="px-6 py-4">Passenger</th>
                    <th className="px-6 py-4">Chauffeur</th>
                    <th className="px-6 py-4">Route Traveled</th>
                    <th className="px-6 py-4">Fare</th>
                    <th className="px-6 py-4 text-right">Status</th>
                    <th className="px-6 py-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredRides.map((ride: any) => (
                    <tr key={ride._id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-xs text-indigo-400 font-bold">
                        #{ride._id.substring(ride._id.length - 6).toUpperCase()}
                      </td>
                      <td className="px-6 py-4 text-xs font-bold text-white">
                        {ride.customerId?.name || "Client"}
                      </td>
                      <td className="px-6 py-4 text-xs font-semibold text-slate-300">
                        {ride.driverId?.name || <span className="text-slate-500 italic">Unassigned</span>}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <div className="space-y-0.5">
                          <span className="text-slate-200 truncate max-w-[150px] inline-block">{ride.pickup}</span>
                          <span className="text-slate-500 mx-1">&rarr;</span>
                          <span className="text-slate-400 truncate max-w-[150px] inline-block">{ride.destination}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-black font-mono text-emerald-400 text-sm">
                        ₹{ride.estimatedFare}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                          ride.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                          ride.status === 'CANCELLED' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                          'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                        }`}>
                          {ride.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setSelectedRideDetails(ride)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white text-xs font-bold transition-all border border-slate-700"
                        >
                          Audit
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredRides.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-500 text-sm">
                        No matching ride dispatches found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      {/* Ride Audit Details Modal */}
      {selectedRideDetails && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xl flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-8 shadow-2xl space-y-6 relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">Telemetry Audit</span>
                <h3 className="text-xl font-black text-white">Ride #{selectedRideDetails._id.substring(selectedRideDetails._id.length - 6).toUpperCase()}</h3>
              </div>
              <button 
                onClick={() => setSelectedRideDetails(null)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Current Status:</span>
                  <span className="font-bold text-emerald-400">{selectedRideDetails.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Fare:</span>
                  <span className="font-mono font-bold text-white">₹{selectedRideDetails.estimatedFare}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Distance:</span>
                  <span className="font-bold text-white">{selectedRideDetails.estimatedDistance} km</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Passenger:</span>
                  <span className="font-bold text-white">{selectedRideDetails.customerId?.name} ({selectedRideDetails.customerId?.email})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Driver:</span>
                  <span className="font-bold text-white">{selectedRideDetails.driverId?.name || "Unassigned"}</span>
                </div>
              </div>

              {/* Status History Timeline */}
              <div>
                <p className="font-bold text-slate-400 uppercase tracking-wider mb-2">State Transition Timeline</p>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {(selectedRideDetails.statusHistory || []).map((h: any, i: number) => (
                    <div key={i} className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center">
                      <span className="font-semibold text-slate-200">
                        {h.previousStatus ? `${h.previousStatus} → ` : ''}{h.newStatus}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {new Date(h.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                  {(!selectedRideDetails.statusHistory || selectedRideDetails.statusHistory.length === 0) && (
                    <p className="text-slate-500 italic">Initial creation logged.</p>
                  )}
                </div>
              </div>
            </div>

            <Button 
              onClick={() => setSelectedRideDetails(null)}
              className="w-full h-12 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold"
            >
              Close Audit
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
