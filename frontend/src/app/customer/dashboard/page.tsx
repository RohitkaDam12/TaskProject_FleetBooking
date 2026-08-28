"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { LogOut, MapPin, Navigation, Car, AlertCircle, Clock, MapIcon } from "lucide-react";

export default function CustomerDashboard() {
  const router = useRouter();
  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [activeRide, setActiveRide] = useState<any>(null);
  const [rideHistory, setRideHistory] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [customerName, setCustomerName] = useState("");

  const fetchActiveRide = async () => {
    try {
      const res = await api.get("/rides?myRides=true");
      const active = res.data.filter((r: any) => !['COMPLETED', 'CANCELLED'].includes(r.status));
      const history = res.data.filter((r: any) => ['COMPLETED', 'CANCELLED'].includes(r.status));
      setActiveRide(active.length > 0 ? active[0] : null);
      setRideHistory(history);
    } catch (err) {
      console.error("Failed to fetch ride", err);
    }
  };

  useEffect(() => {
    const userStr = sessionStorage.getItem("user");
    if (!userStr) {
      router.push("/login");
      return;
    }
    const user = JSON.parse(userStr);
    if (user.role !== "CUSTOMER") {
      router.push("/login");
      return;
    }
    setCustomerName(user.name || "Customer");
    fetchActiveRide();
    const interval = setInterval(fetchActiveRide, 5000);
    return () => clearInterval(interval);
  }, [router]);

  const requestRide = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await api.post("/rides", { pickup, destination });
      setPickup("");
      setDestination("");
      fetchActiveRide();
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to request ride");
    } finally {
      setLoading(false);
    }
  };

  const cancelRide = async () => {
    if (!activeRide) return;
    try {
      await api.post(`/rides/${activeRide._id}/cancel`);
      fetchActiveRide();
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to cancel ride");
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-indigo-500/30">
      {/* Premium Header */}
      <header className="bg-white/80 backdrop-blur-xl border-b border-slate-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-5xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Navigation className="w-5 h-5 text-white transform -rotate-45" />
            </div>
            <div>
              <h1 className="font-bold text-xl text-slate-900 tracking-tight leading-none">FleetFlow</h1>
              <p className="text-xs text-blue-600 font-bold mt-1 uppercase tracking-wider">Customer Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="hidden sm:flex items-center gap-2 text-sm">
              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-xs uppercase border border-slate-200">
                {customerName.charAt(0)}
              </div>
              <span className="text-slate-600 font-medium">{customerName}</span>
            </div>
            <Button variant="ghost" onClick={handleLogout} className="text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-full px-4 h-10 transition-all">
              <LogOut className="w-4 h-4 mr-2" /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl font-medium border border-red-100 flex items-center gap-3 mb-8 shadow-sm">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <div className="grid lg:grid-cols-5 gap-8">
          {/* Main Content Area */}
          <div className="lg:col-span-3 space-y-8">
            {activeRide ? (
              <Card className="border-0 shadow-2xl rounded-3xl overflow-hidden bg-white relative ring-1 ring-slate-100">
                <div className="h-48 bg-slate-100 relative w-full overflow-hidden">
                  <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-full max-w-sm mx-auto flex items-center justify-between px-8 relative">
                      <div className="absolute top-1/2 left-12 right-12 h-1 -translate-y-1/2 bg-blue-200 border-t border-dashed border-blue-400"></div>
                      <div className="w-12 h-12 bg-white rounded-full shadow-lg flex items-center justify-center relative z-10 border-2 border-emerald-500 animate-bounce">
                        <MapPin className="w-5 h-5 text-emerald-500" />
                      </div>
                      <div className="w-12 h-12 bg-white rounded-full shadow-lg flex items-center justify-center relative z-10 border-2 border-rose-500">
                        <MapPin className="w-5 h-5 text-rose-500" />
                      </div>
                    </div>
                  </div>
                  <div className="absolute top-4 left-4">
                    <span className="px-4 py-1.5 bg-white/90 backdrop-blur-md rounded-full text-xs font-black uppercase tracking-widest text-slate-800 shadow-sm border border-slate-200 flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                      {activeRide.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                <CardContent className="p-8">
                  <div className="flex justify-between items-end mb-8">
                    <div>
                      <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Total Fare</p>
                      <h2 className="text-4xl font-black text-slate-900 tracking-tighter">₹{activeRide.estimatedFare}</h2>
                    </div>
                    {activeRide.driverId ? (
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Your Driver</p>
                        <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                          <Car className="w-4 h-4 text-slate-500" />
                          <span className="font-bold text-slate-700">{activeRide.driverId.name || "Assigned"}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Looking for drivers</p>
                        <div className="flex items-center justify-end gap-1">
                          <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                    <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-slate-100 group-[.is-active]:bg-emerald-500 text-slate-500 group-[.is-active]:text-emerald-50 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                        <div className="w-2 h-2 rounded-full bg-white" />
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                        <div className="flex items-center justify-between space-x-2 mb-1">
                          <div className="font-bold text-slate-900">Pickup</div>
                        </div>
                        <div className="text-slate-500 font-medium">{activeRide.pickup}</div>
                      </div>
                    </div>
                    
                    <div className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-slate-100 group-[.is-active]:bg-rose-500 text-slate-500 group-[.is-active]:text-rose-50 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                        <MapPin className="w-4 h-4 text-white" />
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                        <div className="flex items-center justify-between space-x-2 mb-1">
                          <div className="font-bold text-slate-900">Destination</div>
                        </div>
                        <div className="text-slate-500 font-medium">{activeRide.destination}</div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-slate-100">
                    <Button 
                      variant="destructive" 
                      onClick={cancelRide}
                      className="w-full h-14 text-lg font-bold rounded-xl shadow-sm hover:shadow-md transition-all bg-rose-500 hover:bg-rose-600"
                    >
                      Cancel Ride Request
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-0 shadow-xl rounded-3xl overflow-hidden bg-white ring-1 ring-slate-100">
                <div className="bg-slate-900 p-8 text-white">
                  <h2 className="text-2xl font-bold tracking-tight mb-2">Where to?</h2>
                  <p className="text-slate-400 font-medium">Book a ride in seconds with our new premium fleet.</p>
                </div>
                
                <CardContent className="p-8">
                  <form onSubmit={requestRide} className="space-y-6">
                    <div className="relative">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2">
                        <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                      </div>
                      <Input
                        placeholder="Enter pickup location"
                        value={pickup}
                        onChange={(e) => setPickup(e.target.value)}
                        required
                        className="pl-12 h-14 bg-slate-50 border-slate-200 focus:border-blue-500 focus:ring-blue-500 rounded-xl font-medium text-lg shadow-sm"
                      />
                    </div>
                    
                    <div className="relative">
                      <div className="absolute left-[21px] -top-6 bottom-full w-0.5 bg-slate-200" />
                      <div className="absolute left-4 top-1/2 -translate-y-1/2">
                        <div className="w-3 h-3 rounded-sm bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]" />
                      </div>
                      <Input
                        placeholder="Enter destination"
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        required
                        className="pl-12 h-14 bg-slate-50 border-slate-200 focus:border-blue-500 focus:ring-blue-500 rounded-xl font-medium text-lg shadow-sm"
                      />
                    </div>
                    
                    <Button 
                      type="submit" 
                      disabled={loading}
                      className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-white text-lg font-bold rounded-xl shadow-lg shadow-blue-600/20 transition-all hover:scale-[1.01]"
                    >
                      {loading ? "Calculating Route..." : "Request Ride Now"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar Area */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-0 shadow-lg rounded-3xl bg-gradient-to-br from-indigo-600 to-blue-700 text-white overflow-hidden relative">
              <div className="absolute -right-10 -top-10 opacity-10">
                <MapIcon className="w-64 h-64" />
              </div>
              <CardContent className="p-8 relative z-10">
                <div className="bg-white/20 w-12 h-12 rounded-2xl flex items-center justify-center mb-6 backdrop-blur-sm border border-white/10">
                  <Clock className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-2xl font-bold tracking-tight mb-2">Fastest pickups</h3>
                <p className="text-blue-100 font-medium mb-6">Our average pickup time is under 3 minutes.</p>
                <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-indigo-200">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Fleet is active
                </div>
              </CardContent>
            </Card>
            
            {!activeRide && (
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                <h4 className="font-bold text-slate-800 mb-4">Recent Places</h4>
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-4 p-3 hover:bg-slate-50 rounded-xl cursor-pointer transition-colors border border-transparent hover:border-slate-100">
                      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div className="overflow-hidden">
                        <p className="font-bold text-slate-700 truncate">Saved Location {i}</p>
                        <p className="text-sm text-slate-400 truncate">Tap to set as destination</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Ride History */}
        <div className="mt-12">
          <h3 className="text-xl font-bold text-slate-800 tracking-tight mb-6">Your Ride History</h3>
          <Card className="border-0 shadow-sm rounded-3xl overflow-hidden bg-white ring-1 ring-slate-100">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase text-xs font-bold">
                  <tr>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Route</th>
                    <th className="px-6 py-4">Fare</th>
                    <th className="px-6 py-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rideHistory.map((ride: any) => (
                    <tr key={ride._id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-medium">{new Date(ride.createdAt).toLocaleDateString()}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="truncate max-w-[150px]">{ride.pickup}</span>
                          <span className="text-slate-400">&rarr;</span>
                          <span className="truncate max-w-[150px]">{ride.destination}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-800">₹{ride.estimatedFare}</td>
                      <td className="px-6 py-4 text-right">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider
                          ${ride.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}
                        `}>
                          {ride.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {rideHistory.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-10 text-center text-slate-400 font-medium">
                        You haven't taken any rides yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
