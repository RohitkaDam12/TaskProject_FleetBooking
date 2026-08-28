"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { LogOut, Navigation, CheckCircle2, ChevronRight, Car, MapPin, MapPinOff, Clock, CreditCard, ShieldCheck } from "lucide-react";

export default function DriverDashboard() {
  const router = useRouter();
  const [availableRides, setAvailableRides] = useState<any[]>([]);
  const [myRides, setMyRides] = useState<any[]>([]);
  const [rideHistory, setRideHistory] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [driverName, setDriverName] = useState("");

  const fetchRides = async () => {
    try {
      const [available, mine] = await Promise.all([
        api.get("/rides"), // status: 'REQUESTED' is filtered by backend for drivers
        api.get("/rides?myRides=true"), // My accepted rides
      ]);
      setAvailableRides(available.data);
      const activeRides = mine.data.filter((r: any) => !['COMPLETED', 'CANCELLED'].includes(r.status));
      const historyRides = mine.data.filter((r: any) => ['COMPLETED', 'CANCELLED'].includes(r.status));
      
      setMyRides(activeRides);
      setRideHistory(historyRides);
    } catch (err) {
      console.error("Failed to fetch rides", err);
    }
  };

  useEffect(() => {
    const userStr = sessionStorage.getItem("user");
    if (!userStr) {
      router.push("/login");
      return;
    }
    const user = JSON.parse(userStr);
    if (user.role !== "DRIVER") {
      router.push("/login");
      return;
    }
    setDriverName(user.name || "Driver");
    fetchRides();
    const interval = setInterval(fetchRides, 5000);
    return () => clearInterval(interval);
  }, [router]);

  const acceptRide = async (id: string) => {
    try {
      await api.post(`/rides/${id}/accept`);
      fetchRides();
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to accept ride");
      setTimeout(() => setError(""), 3000);
    }
  };

  const rejectRide = async (id: string) => {
    try {
      await api.post(`/rides/${id}/reject`);
      fetchRides();
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to reject ride");
      setTimeout(() => setError(""), 3000);
    }
  };

  const updateStatus = async (id: string, currentStatus: string) => {
    const nextStatusMap: Record<string, string> = {
      'ACCEPTED': 'DRIVER_ARRIVING',
      'DRIVER_ARRIVING': 'STARTED',
      'STARTED': 'COMPLETED'
    };
    
    const nextStatus = nextStatusMap[currentStatus];
    if (!nextStatus) return;

    try {
      await api.patch(`/rides/${id}/status`, { status: nextStatus });
      fetchRides();
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to update status");
      setTimeout(() => setError(""), 3000);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.push("/login");
  };

  const activeRide = myRides.length > 0 ? myRides[0] : null;

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 font-sans selection:bg-indigo-500/30">
      {/* Premium Header */}
      <header className="bg-slate-900/50 backdrop-blur-xl border-b border-white/10 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-xl text-white tracking-tight leading-none">FleetFlow</h1>
              <p className="text-xs text-indigo-300 font-medium mt-1 uppercase tracking-wider">Driver Terminal</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="hidden sm:flex items-center gap-2 text-sm">
              <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse" />
              <span className="text-slate-300 font-medium">Online as {driverName}</span>
            </div>
            <Button variant="ghost" onClick={handleLogout} className="text-slate-400 hover:text-white hover:bg-white/10 rounded-full px-4 h-10 transition-all">
              <LogOut className="w-4 h-4 mr-2" /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex items-center gap-3 animate-in slide-in-from-top-4">
            <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
            <span className="font-medium text-sm">{error}</span>
          </div>
        )}

        {/* Active Ride Section - Massive Glassmorphism Card */}
        {activeRide && (
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-3xl blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200"></div>
            <Card className="relative border-0 shadow-2xl bg-slate-900/80 backdrop-blur-2xl rounded-3xl overflow-hidden ring-1 ring-white/10">
              <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
                <Car className="w-64 h-64 text-white" />
              </div>
              
              <CardHeader className="border-b border-white/5 pb-6">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-500/20 rounded-lg">
                      <Navigation className="w-5 h-5 text-indigo-400" />
                    </div>
                    <CardTitle className="text-2xl font-bold text-white tracking-tight">Active Assignment</CardTitle>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-xs text-slate-400 uppercase tracking-widest font-semibold mb-1">Est. Revenue</span>
                    <span className="font-black text-3xl text-emerald-400 font-mono tracking-tighter">₹{activeRide.estimatedFare}</span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-8 space-y-8 relative z-10">
                <div className="flex items-center gap-4">
                  <div className="px-4 py-1.5 bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 rounded-full text-sm font-bold tracking-widest uppercase shadow-inner shadow-indigo-500/10">
                    {activeRide.status.replace('_', ' ')}
                  </div>
                  <div className="flex-1 h-px bg-gradient-to-r from-white/10 to-transparent"></div>
                  <div className="text-sm font-medium text-slate-400">
                    Client: <span className="text-white">{activeRide.customerId?.name}</span>
                  </div>
                </div>
                
                <div className="bg-black/20 rounded-2xl p-6 border border-white/5 space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="mt-1 p-1.5 bg-emerald-500/20 rounded-full">
                      <div className="w-3 h-3 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]" />
                    </div>
                    <div>
                      <p className="text-slate-500 text-xs uppercase tracking-widest font-bold mb-1">Pickup Location</p>
                      <p className="font-semibold text-xl text-white">{activeRide.pickup}</p>
                    </div>
                  </div>
                  
                  <div className="w-px h-8 bg-gradient-to-b from-emerald-500/30 to-rose-500/30 ml-[11px]" />
                  
                  <div className="flex items-start gap-4">
                    <div className="mt-1 p-1.5 bg-rose-500/20 rounded-full">
                      <div className="w-3 h-3 rounded-full bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.5)]" />
                    </div>
                    <div>
                      <p className="text-slate-500 text-xs uppercase tracking-widest font-bold mb-1">Drop-off Destination</p>
                      <p className="font-semibold text-xl text-white">{activeRide.destination}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-4">
                  {activeRide.status === 'REQUESTED' ? (
                    <div className="grid grid-cols-2 gap-4">
                      <Button 
                        size="lg" 
                        className="h-16 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white text-lg font-bold rounded-2xl shadow-lg shadow-indigo-500/25 transition-all hover:scale-[1.02]"
                        onClick={() => acceptRide(activeRide._id)}
                      >
                        Accept Assignment
                      </Button>
                      <Button 
                        size="lg" 
                        variant="outline"
                        className="h-16 bg-white/5 hover:bg-white/10 border-white/10 text-white text-lg font-bold rounded-2xl transition-all hover:scale-[1.02]"
                        onClick={() => rejectRide(activeRide._id)}
                      >
                        Decline
                      </Button>
                    </div>
                  ) : (
                    <Button 
                      size="lg" 
                      className="w-full h-16 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white text-xl font-bold rounded-2xl shadow-lg shadow-indigo-500/25 transition-all hover:scale-[1.01] group flex items-center justify-center gap-2"
                      onClick={() => updateStatus(activeRide._id, activeRide.status)}
                    >
                      {activeRide.status === 'ACCEPTED' && 'Mark as Arrived at Pickup'}
                      {activeRide.status === 'DRIVER_ARRIVING' && 'Start Trip'}
                      {activeRide.status === 'STARTED' && 'Complete Trip'}
                      <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Available Rides Section */}
        {!activeRide && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-3">
                <div className="w-2 h-8 bg-indigo-500 rounded-full"></div>
                Broadcast Requests
              </h2>
              <div className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-medium text-slate-400">
                Auto-refreshing
              </div>
            </div>
            
            {availableRides.length === 0 ? (
              <div className="h-64 border-2 border-dashed border-white/10 rounded-3xl flex flex-col items-center justify-center text-slate-500 bg-white/5 backdrop-blur-sm">
                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-6 shadow-inner border border-white/5">
                  <ShieldCheck className="w-8 h-8 text-slate-400" />
                </div>
                <p className="font-semibold text-lg text-slate-300">Area is quiet</p>
                <p className="text-sm mt-1">New broadcast requests will appear here instantly.</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {availableRides.map((ride) => (
                  <Card key={ride._id} className="bg-slate-800/50 backdrop-blur-md border-white/5 shadow-xl hover:bg-slate-800 transition-colors flex flex-col rounded-2xl overflow-hidden group">
                    <div className="p-6 flex-1 space-y-6">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-2 text-indigo-400 bg-indigo-500/10 px-3 py-1 rounded-full text-sm font-semibold border border-indigo-500/20">
                          <MapPin className="w-4 h-4" />
                          {ride.estimatedDistance} km
                        </div>
                        <span className="font-black text-2xl text-emerald-400 font-mono tracking-tighter">
                          ₹{ride.estimatedFare}
                        </span>
                      </div>
                      
                      <div className="space-y-4 relative">
                        <div className="absolute left-[9px] top-3 bottom-3 w-px bg-white/10" />
                        <div className="flex items-center gap-4 relative z-10">
                          <div className="w-5 h-5 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center shrink-0">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          </div>
                          <span className="font-medium text-white truncate text-lg">{ride.pickup}</span>
                        </div>
                        <div className="flex items-center gap-4 relative z-10">
                          <div className="w-5 h-5 rounded-full bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center shrink-0">
                            <div className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                          </div>
                          <span className="font-medium text-white truncate text-lg">{ride.destination}</span>
                        </div>
                      </div>
                      
                      <div className="text-sm text-slate-400 bg-black/20 p-3 rounded-xl border border-white/5 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-300 font-bold text-xs uppercase">
                          {ride.customerId?.name?.charAt(0)}
                        </div>
                        <span className="font-medium text-slate-300">{ride.customerId?.name}</span>
                      </div>
                    </div>
                    
                    <div className="p-4 bg-black/20 border-t border-white/5 flex gap-3">
                      <Button 
                        onClick={() => acceptRide(ride._id)}
                        className="flex-1 h-12 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition-transform hover:scale-[1.02]"
                      >
                        Accept
                      </Button>
                      <Button 
                        onClick={() => rejectRide(ride._id)}
                        variant="ghost"
                        className="flex-1 h-12 text-slate-400 hover:text-white hover:bg-white/10 font-bold rounded-xl transition-colors"
                      >
                        Ignore
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Ride History */}
        <div className="pt-8">
          <h2 className="text-xl font-bold tracking-tight text-white mb-6 flex items-center gap-2">
            <Clock className="w-5 h-5 text-slate-400" />
            Your Ride History
          </h2>
          <div className="bg-slate-900/50 backdrop-blur-md border border-white/5 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-800/50 text-slate-400 uppercase text-xs font-semibold">
                  <tr>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Client</th>
                    <th className="px-6 py-4">Route</th>
                    <th className="px-6 py-4 text-right">Fare</th>
                    <th className="px-6 py-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {rideHistory.map((ride: any) => (
                    <tr key={ride._id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">{new Date(ride.createdAt).toLocaleDateString()}</td>
                      <td className="px-6 py-4 font-medium text-white">{ride.customerId?.name || 'Unknown'}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="truncate max-w-[120px]">{ride.pickup}</span>
                          <span className="text-slate-500">&rarr;</span>
                          <span className="truncate max-w-[120px]">{ride.destination}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-medium text-emerald-400 text-right">₹{ride.estimatedFare}</td>
                      <td className="px-6 py-4 text-right">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider
                          ${ride.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}
                        `}>
                          {ride.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {rideHistory.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                        You haven't completed any rides yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
