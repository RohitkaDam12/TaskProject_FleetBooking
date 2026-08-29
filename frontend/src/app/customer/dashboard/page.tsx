"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { getSocket, disconnectSocket } from "@/lib/socket";
import { soundManager } from "@/lib/sound";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { 
  LogOut, MapPin, Navigation, Car, AlertCircle, Clock, MapIcon, 
  Phone, MessageSquare, Shield, ShieldCheck, Star, CheckCircle, 
  Sparkles, Volume2, VolumeX, ArrowRight, Zap, RefreshCw, 
  CheckCircle2, ChevronRight, X, ThumbsUp
} from "lucide-react";

const PRESET_DESTINATIONS = [
  { name: "Railway Station", dist: 8 },
  { name: "Vanaz", dist: 12 },
  { name: "Wakad", dist: 15 },
  { name: "EON Free Park", dist: 14 },
  { name: "Phoenix Mall of Viman Nagar", dist: 10 }
];

export default function CustomerDashboard() {
  const router = useRouter();
  const [pickup, setPickup] = useState("MG Road Metro Station, City Center");
  const [destination, setDestination] = useState("");
  const [estimatedDistance, setEstimatedDistance] = useState<number>(8);
  const [activeRide, setActiveRide] = useState<any>(null);
  const [rideHistory, setRideHistory] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [statusToast, setStatusToast] = useState<{ message: string; type: string } | null>(null);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [completedTripDetails, setCompletedTripDetails] = useState<any>(null);
  const [rating, setRating] = useState<number>(5);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<string>("ALL");

  const calculatedFare = Math.round(50 + estimatedDistance * 15);

  const showToast = (message: string, type: "info" | "success" | "warning" = "info") => {
    setStatusToast({ message, type });
    setTimeout(() => {
      setStatusToast(null);
    }, 5000);
  };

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
    setIsSoundMuted(soundManager.getIsMuted());
    fetchActiveRide();

    const socket = getSocket();

    const handleRideCreated = (newRide: any) => {
      setActiveRide(newRide);
      showToast("Ride requested! Searching for top-rated drivers nearby...", "info");
      soundManager.playNotificationChime();
    };

    const handleRideAccepted = (acceptedRide: any) => {
      setActiveRide(acceptedRide);
      showToast(`Driver ${acceptedRide.driverId?.name || "assigned"} accepted your ride!`, "success");
      soundManager.playNotificationChime();
    };

    const handleRideUpdated = (updatedRide: any) => {
      if (updatedRide.status === 'COMPLETED') {
        setActiveRide(null);
        setCompletedTripDetails(updatedRide);
        setShowCompletionModal(true);
        setRideHistory((prev) => [updatedRide, ...prev.filter((r) => r._id !== updatedRide._id)]);
        showToast("Trip completed! Hope you enjoyed the journey.", "success");
        soundManager.playSuccessChime();
      } else if (updatedRide.status === 'CANCELLED') {
        setActiveRide(null);
        setRideHistory((prev) => [updatedRide, ...prev.filter((r) => r._id !== updatedRide._id)]);
        showToast("Ride was cancelled.", "warning");
        soundManager.playAlertSound();
      } else {
        setActiveRide(updatedRide);
        if (updatedRide.status === 'DRIVER_ARRIVING') {
          showToast("Driver is arriving at your pickup location now!", "info");
        } else if (updatedRide.status === 'STARTED') {
          showToast("Trip started! Relax and enjoy your ride.", "success");
        }
        soundManager.playNotificationChime();
      }
    };

    const handleRideCancelled = (cancelledRide: any) => {
      setActiveRide(null);
      setRideHistory((prev) => [cancelledRide, ...prev.filter((r) => r._id !== cancelledRide._id)]);
      showToast("Ride was cancelled.", "warning");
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
    const newMuteState = soundManager.toggleMute();
    setIsSoundMuted(newMuteState);
    if (!newMuteState) {
      soundManager.playNotificationChime();
      showToast("Sound notifications enabled", "info");
    } else {
      showToast("Sound notifications muted", "info");
    }
  };

  const requestRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup.trim() || !destination.trim()) {
      setError("Please specify both pickup and destination locations");
      return;
    }
    setLoading(true);
    setError("");

    try {
      soundManager.unlockAudio();
      const res = await api.post("/rides", { 
        pickup, 
        destination,
        estimatedDistance: estimatedDistance
      });
      if (res.data) {
        setActiveRide(res.data);
        showToast("Ride requested! Broadcasting to nearby fleet...", "info");
        soundManager.playNotificationChime();
      }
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
      showToast("Ride cancelled successfully", "info");
      setActiveRide(null);
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to cancel ride");
    }
  };

  const handleLogout = () => {
    disconnectSocket();
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.push("/login");
  };

  const getStatusStepIndex = (status: string) => {
    switch (status) {
      case 'REQUESTED': return 0;
      case 'ACCEPTED': return 1;
      case 'DRIVER_ARRIVING': return 2;
      case 'STARTED': return 3;
      case 'COMPLETED': return 4;
      default: return 0;
    }
  };

  const filteredHistory = rideHistory.filter(ride => {
    if (historyFilter === "ALL") return true;
    return ride.status === historyFilter;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-blue-600/30">
      {/* Dynamic Real-time Status Toast */}
      {statusToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className={`px-6 py-3.5 rounded-2xl shadow-2xl backdrop-blur-xl border flex items-center gap-3 text-sm font-semibold tracking-wide ${
            statusToast.type === 'success' 
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200 shadow-emerald-950/50' 
              : statusToast.type === 'warning'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200 shadow-rose-950/50'
              : 'bg-indigo-950/90 border-indigo-500/40 text-indigo-200 shadow-indigo-950/50'
          }`}>
            <div className="w-2.5 h-2.5 rounded-full bg-current animate-ping shrink-0" />
            <span>{statusToast.message}</span>
          </div>
        </div>
      )}

      {/* Luxury Navigation Header */}
      <header className="bg-slate-900/80 backdrop-blur-2xl border-b border-slate-800/80 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-600/30 ring-1 ring-white/20">
              <Navigation className="w-5 h-5 text-white transform -rotate-45" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xl text-white tracking-tight leading-none">FleetFlow</span>
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-bold uppercase tracking-wider">
                  Passenger
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">Premium Smart Mobility</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Audio Toggle */}
            <button
              onClick={handleToggleMute}
              className={`p-2.5 rounded-xl border transition-all flex items-center gap-2 text-xs font-semibold ${
                isSoundMuted 
                  ? 'bg-slate-800/50 border-slate-700 text-slate-400 hover:text-white' 
                  : 'bg-blue-600/10 border-blue-500/30 text-blue-400 hover:bg-blue-600/20'
              }`}
              title={isSoundMuted ? "Unmute sound notifications" : "Mute sound notifications"}
            >
              {isSoundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-blue-400 animate-pulse" />}
              <span className="hidden sm:inline">{isSoundMuted ? "Sound Off" : "Sound On"}</span>
            </button>

            {/* Profile Pill */}
            <div className="hidden md:flex items-center gap-3 bg-slate-800/60 border border-slate-700/60 rounded-2xl px-4 py-2">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs shadow">
                {customerName.charAt(0)}
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-200 leading-tight">{customerName}</p>
                <p className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Verified Member
                </p>
              </div>
            </div>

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

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {error && (
          <div className="bg-rose-950/40 border border-rose-500/30 text-rose-300 p-4 rounded-2xl flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <span className="text-sm font-medium">{error}</span>
            </div>
            <button onClick={() => setError("")} className="text-rose-400 hover:text-white text-xs font-bold">Dismiss</button>
          </div>
        )}

        {/* Dynamic Main View */}
        {activeRide ? (
          /* ================= ACTIVE RIDE LIVE TRACKING HUD ================= */
          <div className="space-y-6">
            {/* Top Interactive Journey Timeline */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-2xl backdrop-blur-xl relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 animate-pulse"></div>
              
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      LIVE RIDE #{activeRide._id.substring(activeRide._id.length - 6).toUpperCase()}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" /> Real-time GPS Connected
                    </span>
                  </div>
                  <h2 className="text-2xl font-black text-white tracking-tight mt-2">
                    {activeRide.status === 'REQUESTED' && "Looking for nearby fleet vehicles..."}
                    {activeRide.status === 'ACCEPTED' && "Driver confirmed & heading to your pickup!"}
                    {activeRide.status === 'DRIVER_ARRIVING' && "Driver has arrived! Meet your ride."}
                    {activeRide.status === 'STARTED' && "Trip in progress — Heading to destination"}
                  </h2>
                </div>

                <div className="flex items-center gap-3 bg-slate-800/80 p-3 rounded-2xl border border-slate-700/60">
                  <div className="text-right">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Trip Fare</p>
                    <p className="text-2xl font-black text-emerald-400 font-mono">₹{activeRide.estimatedFare}</p>
                  </div>
                </div>
              </div>

              {/* Progress Stepper Bar */}
              <div className="relative pt-4 pb-2">
                <div className="grid grid-cols-4 gap-2 relative z-10">
                  {[
                    { label: "Requested", desc: "Broadcasted" },
                    { label: "Accepted", desc: "Driver Assigned" },
                    { label: "Arrived", desc: "At Pickup" },
                    { label: "On Route", desc: "In Transit" }
                  ].map((step, idx) => {
                    const currentIdx = getStatusStepIndex(activeRide.status);
                    const isDone = currentIdx > idx;
                    const isCurrent = currentIdx === idx;

                    return (
                      <div key={idx} className="flex flex-col items-center text-center">
                        <div className={`w-9 h-9 rounded-2xl flex items-center justify-center font-bold text-xs transition-all shadow-md ${
                          isDone 
                            ? 'bg-emerald-500 text-slate-950 font-black ring-4 ring-emerald-500/20' 
                            : isCurrent 
                            ? 'bg-blue-600 text-white animate-sonar ring-4 ring-blue-500/30' 
                            : 'bg-slate-800 text-slate-500 border border-slate-700'
                        }`}>
                          {isDone ? <CheckCircle2 className="w-5 h-5" /> : idx + 1}
                        </div>
                        <span className={`text-xs font-bold mt-2 ${isCurrent ? 'text-blue-400' : isDone ? 'text-emerald-400' : 'text-slate-500'}`}>
                          {step.label}
                        </span>
                        <span className="text-[10px] text-slate-500 hidden sm:inline">{step.desc}</span>
                      </div>
                    );
                  })}
                </div>
                {/* Connecting Track Line */}
                <div className="absolute top-[28px] left-[12%] right-[12%] h-1 bg-slate-800 -z-0">
                  <div 
                    className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-700 rounded-full"
                    style={{ width: `${Math.min(100, (getStatusStepIndex(activeRide.status) / 3) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Split Route & Driver Layout */}
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Left 2 Cols: Interactive Simulated Map & Route Info */}
              <div className="lg:col-span-2 space-y-6">
                {/* Simulated Interactive Route Map */}
                <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl relative min-h-[300px] flex flex-col justify-between p-6">
                  {/* Grid background simulation */}
                  <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px] opacity-30"></div>
                  
                  {/* Top Map HUD Overlay */}
                  <div className="relative z-10 flex justify-between items-start">
                    <div className="bg-slate-950/80 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-slate-800 flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-xs font-bold text-slate-300">Live Fleet Radar</span>
                    </div>

                    <div className="bg-slate-950/80 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-800 text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Est. Distance</span>
                      <p className="text-sm font-bold text-white font-mono">{activeRide.estimatedDistance || 8} km</p>
                    </div>
                  </div>

                  {/* Visual Route Representation */}
                  <div className="relative z-10 py-12 px-6">
                    <div className="max-w-md mx-auto relative flex items-center justify-between">
                      {/* Pickup Point */}
                      <div className="flex flex-col items-center">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/20 animate-pulse">
                          <MapPin className="w-6 h-6" />
                        </div>
                        <span className="text-xs font-bold text-emerald-400 mt-2">Pickup Point</span>
                        <span className="text-[11px] text-slate-400 max-w-[120px] text-center truncate">{activeRide.pickup}</span>
                      </div>

                      {/* Moving Car Along Dashed Track */}
                      <div className="flex-1 mx-4 relative">
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-emerald-500 via-blue-500 to-indigo-500 transition-all duration-1000"
                            style={{ 
                              width: activeRide.status === 'REQUESTED' ? '15%' : activeRide.status === 'ACCEPTED' ? '40%' : activeRide.status === 'DRIVER_ARRIVING' ? '70%' : '90%' 
                            }}
                          />
                        </div>
                        <div 
                          className="absolute -top-3.5 transition-all duration-1000 -translate-x-1/2"
                          style={{ 
                            left: activeRide.status === 'REQUESTED' ? '15%' : activeRide.status === 'ACCEPTED' ? '40%' : activeRide.status === 'DRIVER_ARRIVING' ? '70%' : '90%' 
                          }}
                        >
                          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/50 border border-white/30">
                            <Car className="w-4 h-4" />
                          </div>
                        </div>
                      </div>

                      {/* Destination Point */}
                      <div className="flex flex-col items-center">
                        <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border-2 border-rose-400 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-500/20">
                          <MapPin className="w-6 h-6" />
                        </div>
                        <span className="text-xs font-bold text-rose-400 mt-2">Destination</span>
                        <span className="text-[11px] text-slate-400 max-w-[120px] text-center truncate">{activeRide.destination}</span>
                      </div>
                    </div>
                  </div>

                  {/* Route Summary Box */}
                  <div className="relative z-10 bg-slate-950/90 backdrop-blur-md rounded-2xl p-4 border border-slate-800 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-3 h-3 rounded-full bg-emerald-400 mt-1 shrink-0" />
                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-500">Pickup Location</p>
                        <p className="text-sm font-semibold text-slate-200">{activeRide.pickup}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-3 h-3 rounded-full bg-rose-400 mt-1 shrink-0" />
                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-500">Destination</p>
                        <p className="text-sm font-semibold text-slate-200">{activeRide.destination}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Col: Driver Details & Quick Safety Actions */}
              <div className="space-y-6">
                {activeRide.driverId ? (
                  /* Driver Assigned Card */
                  <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                      <h3 className="font-bold text-white text-base">Your Assigned Chauffeur</h3>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
                        Online
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-600 to-purple-600 flex items-center justify-center text-white text-2xl font-black shadow-lg shadow-indigo-600/30 ring-2 ring-white/10 shrink-0">
                        {activeRide.driverId.name ? activeRide.driverId.name.charAt(0) : "D"}
                      </div>
                      <div>
                        <h4 className="font-bold text-lg text-white">{activeRide.driverId.name || "Executive Driver"}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="flex items-center gap-1 text-xs font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> 4.9
                          </span>
                          <span className="text-xs text-slate-400 font-medium">1,420+ trips</span>
                        </div>
                      </div>
                    </div>

                    {/* Vehicle Details */}
                    <div className="bg-slate-950/60 rounded-2xl p-4 border border-slate-800/80 space-y-3">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400 font-medium">Vehicle</span>
                        <span className="text-white font-bold">Silver Sedan / EV Fleet</span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400 font-medium">License Plate</span>
                        <span className="px-2.5 py-1 rounded-md bg-slate-800 font-mono font-bold text-indigo-300 border border-indigo-500/30">
                          MH 12 AB 4821
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400 font-medium">Start Ride PIN</span>
                        <span className="px-2.5 py-1 rounded-md bg-emerald-950 font-mono font-black text-emerald-400 border border-emerald-500/30">
                          4829
                        </span>
                      </div>
                    </div>

                    {/* Quick Call & Message */}
                    <div className="grid grid-cols-2 gap-3">
                      <Button 
                        variant="outline" 
                        onClick={() => showToast("Calling Driver...", "info")}
                        className="bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-white rounded-xl h-11 text-xs font-bold"
                      >
                        <Phone className="w-4 h-4 mr-2 text-emerald-400" /> Call Driver
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => showToast("Opening chat with Driver...", "info")}
                        className="bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-white rounded-xl h-11 text-xs font-bold"
                      >
                        <MessageSquare className="w-4 h-4 mr-2 text-blue-400" /> Message
                      </Button>
                    </div>

                    {/* Safety Guarantee */}
                    <div className="bg-blue-950/30 border border-blue-500/20 rounded-2xl p-3.5 flex items-center gap-3">
                      <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0" />
                      <p className="text-[11px] text-blue-200/80 leading-snug">
                        Ride protected with GPS fleet telematics and 24/7 incident assistance.
                      </p>
                    </div>
                  </div>
                ) : (
                  /* Searching For Drivers Card */
                  <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-8 shadow-xl text-center space-y-6 flex flex-col items-center justify-center">
                    <div className="relative">
                      <div className="w-20 h-20 rounded-3xl bg-blue-600/20 border-2 border-blue-500 flex items-center justify-center text-blue-400 animate-pulse">
                        <Car className="w-10 h-10" />
                      </div>
                      <div className="absolute inset-0 rounded-3xl border-2 border-blue-400 animate-ping opacity-25"></div>
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-white">Connecting to Fleet...</h3>
                      <p className="text-xs text-slate-400 mt-1 max-w-[200px] mx-auto">
                        Broadcast sent to nearby verified chauffeurs. Matching in progress.
                      </p>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div className="h-full bg-blue-500 animate-pulse w-2/3 mx-auto rounded-full"></div>
                    </div>
                  </div>
                )}

                {/* Cancel Ride Option */}
                {['REQUESTED', 'ACCEPTED', 'DRIVER_ARRIVING'].includes(activeRide.status) && (
                  <Button 
                    variant="destructive" 
                    onClick={cancelRide}
                    className="w-full h-12 rounded-2xl font-bold text-xs uppercase tracking-wider bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 transition-all"
                  >
                    Cancel Booking Request
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ================= BOOKING WORKFLOW INTERFACE ================= */
          <div className="grid lg:grid-cols-12 gap-8">
            {/* Left 7 Cols: Interactive Ride Booking Card */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-8 backdrop-blur-xl relative overflow-hidden">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <span className="text-xs font-bold text-blue-400 uppercase tracking-widest flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Quick Booking Engine
                    </span>
                    <h2 className="text-3xl font-black text-white tracking-tight mt-1">Book Your Ride</h2>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" /> Avg. ETA 3m
                  </div>
                </div>

                <form onSubmit={requestRide} className="space-y-6">
                  {/* Locations Inputs */}
                  <div className="space-y-3 relative">
                    {/* Pickup */}
                    <div className="relative">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center justify-center">
                        <div className="w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.6)]" />
                      </div>
                      <Input
                        placeholder="Enter pickup address or landmark"
                        value={pickup}
                        onChange={(e) => setPickup(e.target.value)}
                        required
                        className="pl-12 h-14 bg-slate-950/80 border-slate-800 focus:border-blue-500 focus:ring-blue-500 rounded-2xl font-medium text-slate-100 text-sm shadow-inner"
                      />
                    </div>

                    {/* Destination */}
                    <div className="relative">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center justify-center">
                        <div className="w-3.5 h-3.5 rounded-md bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.6)]" />
                      </div>
                      <Input
                        placeholder="Where do you want to go?"
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        required
                        className="pl-12 h-14 bg-slate-950/80 border-slate-800 focus:border-blue-500 focus:ring-blue-500 rounded-2xl font-medium text-slate-100 text-sm shadow-inner"
                      />
                    </div>
                  </div>

                  {/* Preset Destination Quick Chips */}
                  <div>
                    <p className="text-xs font-bold text-slate-400 mb-2.5 uppercase tracking-wider">Popular Destinations</p>
                    <div className="flex flex-wrap gap-2">
                      {PRESET_DESTINATIONS.map((preset, i) => (
                        <button
                          type="button"
                          key={i}
                          onClick={() => {
                            setDestination(preset.name);
                            setEstimatedDistance(preset.dist);
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all border ${
                            destination === preset.name
                              ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/30'
                              : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 border-slate-700/60'
                          }`}
                        >
                          📍 {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Estimated Fare Box */}
                  <div className="bg-slate-950/80 p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Estimated Trip Fare</p>
                      <p className="text-3xl font-black text-emerald-400 font-mono mt-0.5">₹{calculatedFare}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-400">Distance: <strong className="text-white font-mono">{estimatedDistance} km</strong></span>
                      <p className="text-[11px] text-slate-500 mt-0.5">Base ₹50 + ₹15/km</p>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <Button 
                    type="submit" 
                    disabled={loading}
                    className="w-full h-14 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:to-indigo-600 text-white font-extrabold text-base rounded-2xl shadow-xl shadow-blue-600/30 transition-all hover:scale-[1.01] active:scale-[0.99] border border-white/10"
                  >
                    {loading ? (
                      <div className="flex items-center gap-2">
                        <RefreshCw className="w-5 h-5 animate-spin" /> Dispatching Route...
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <span>Request Ride • ₹{calculatedFare}</span>
                        <ArrowRight className="w-5 h-5" />
                      </div>
                    )}
                  </Button>
                </form>
              </div>
            </div>

            {/* Right 5 Cols: Fleet Perks & Shortcuts */}
            <div className="lg:col-span-5 space-y-6">
              {/* Premium Fleet Status Card */}
              <div className="bg-gradient-to-br from-indigo-900/60 via-slate-900 to-slate-950 border border-indigo-500/20 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
                <div className="absolute -right-8 -top-8 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>
                
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
                    <Shield className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Verified Fleet
                  </span>
                </div>

                <h3 className="text-xl font-bold text-white tracking-tight">Fastest City Pickups</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Transparent upfront fares with zero surge surprises. Professional drivers nearby ready for pickup.
                </p>

                <div className="grid grid-cols-2 gap-3 mt-6 pt-4 border-t border-slate-800">
                  <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
                    <p className="text-[10px] uppercase font-bold text-slate-400">Avg. Pickup Time</p>
                    <p className="text-lg font-black text-white mt-0.5">2.8 Mins</p>
                  </div>
                  <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
                    <p className="text-[10px] uppercase font-bold text-slate-400">Safety Rating</p>
                    <p className="text-lg font-black text-emerald-400 mt-0.5">4.95 / 5.0</p>
                  </div>
                </div>
              </div>

              {/* Saved Locations Shortcuts */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
                <h4 className="font-bold text-white text-sm">Quick Saved Locations</h4>
                <div className="space-y-2.5">
                  {[
                    { label: "Railway Station", addr: "Railway Station", dist: 8, icon: "🚆" },
                    { label: "Vanaz", addr: "Vanaz", dist: 12, icon: "🏢" },
                    { label: "Wakad", addr: "Wakad", dist: 15, icon: "📍" },
                    { label: "EON Free Park", addr: "EON Free Park", dist: 14, icon: "🏢" },
                    { label: "Phoenix Mall of Viman Nagar", addr: "Phoenix Mall of Viman Nagar", dist: 10, icon: "🛍️" }
                  ].map((loc, i) => (
                    <div 
                      key={i}
                      onClick={() => {
                        setDestination(loc.addr);
                        setEstimatedDistance(loc.dist);
                      }}
                      className="p-3 bg-slate-950/60 hover:bg-slate-800/60 border border-slate-800/80 hover:border-slate-700 rounded-2xl cursor-pointer transition-all flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{loc.icon}</span>
                        <div>
                          <p className="text-xs font-bold text-slate-200 group-hover:text-blue-400 transition-colors">{loc.label}</p>
                          <p className="text-[10px] text-slate-400">{loc.dist} km estimated</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-blue-400 transition-colors" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= RIDE HISTORY SECTION ================= */}
        <div className="pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-2xl font-black text-white tracking-tight">Your Ride History</h3>
              <p className="text-xs text-slate-400 mt-0.5">Past completed and archived journeys</p>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-2xl border border-slate-800">
              {["ALL", "COMPLETED", "CANCELLED"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setHistoryFilter(tab)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    historyFilter === tab 
                      ? 'bg-blue-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab === "ALL" ? "All Rides" : tab.charAt(0) + tab.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[11px] font-bold tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Date & Time</th>
                    <th className="px-6 py-4">Route Traveled</th>
                    <th className="px-6 py-4">Chauffeur</th>
                    <th className="px-6 py-4">Fare Paid</th>
                    <th className="px-6 py-4 text-right">Status</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredHistory.map((ride: any) => (
                    <tr key={ride._id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4 text-xs font-medium text-slate-400 whitespace-nowrap">
                        {new Date(ride.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs text-slate-200">
                            <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                            <span className="truncate max-w-[180px]">{ride.pickup}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <div className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
                            <span className="truncate max-w-[180px]">{ride.destination}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs font-semibold text-slate-300">
                        {ride.driverId?.name || "Assigned Driver"}
                      </td>
                      <td className="px-6 py-4 font-black font-mono text-emerald-400 text-sm">
                        ₹{ride.estimatedFare}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                          ride.status === 'COMPLETED' 
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        }`}>
                          {ride.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => {
                            setPickup(ride.pickup);
                            setDestination(ride.destination);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                            showToast("Route copied to booking form!", "info");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-blue-600 text-slate-300 hover:text-white text-xs font-bold transition-all border border-slate-700"
                        >
                          Rebook
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredHistory.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-500 text-sm">
                        No ride records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      {/* ================= TRIP COMPLETED MODAL RECEIPT ================= */}
      {showCompletionModal && completedTripDetails && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xl flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-8 shadow-2xl space-y-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-400 to-blue-500" />
            
            <div className="text-center space-y-2">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                <CheckCircle className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-black text-white">Trip Completed!</h3>
              <p className="text-xs text-slate-400">Thanks for traveling with FleetFlow.</p>
            </div>

            {/* Receipt Summary */}
            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800/80 space-y-3">
              <div className="flex justify-between items-center text-xs text-slate-400">
                <span>Total Fare Paid</span>
                <span className="text-2xl font-black text-emerald-400 font-mono">₹{completedTripDetails.estimatedFare}</span>
              </div>
              <div className="h-px bg-slate-800 my-2" />
              <div className="text-xs text-slate-400 space-y-1">
                <p><span className="text-slate-500 font-semibold">From:</span> {completedTripDetails.pickup}</p>
                <p><span className="text-slate-500 font-semibold">To:</span> {completedTripDetails.destination}</p>
                <p><span className="text-slate-500 font-semibold">Driver:</span> {completedTripDetails.driverId?.name || "Fleet Chauffeur"}</p>
              </div>
            </div>

            {/* Star Rating Review */}
            {!feedbackSubmitted ? (
              <div className="space-y-4">
                <p className="text-xs font-bold text-center text-slate-300 uppercase tracking-wider">Rate your chauffeur</p>
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 text-2xl transition-transform hover:scale-125"
                    >
                      <Star className={`w-7 h-7 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`} />
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {["Polite Chauffeur", "Smooth Driving", "Clean Vehicle", "On Time"].map((tag, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-full bg-slate-800 text-[10px] font-semibold text-slate-300 border border-slate-700">
                      {tag}
                    </span>
                  ))}
                </div>

                <Button 
                  onClick={() => setFeedbackSubmitted(true)}
                  className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm"
                >
                  Submit Rating
                </Button>
              </div>
            ) : (
              <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-2xl p-4 text-center">
                <p className="text-xs font-bold text-emerald-300">Thank you for your feedback!</p>
              </div>
            )}

            <Button 
              variant="outline"
              onClick={() => {
                setShowCompletionModal(false);
                setFeedbackSubmitted(false);
              }}
              className="w-full h-12 rounded-xl border-slate-700 text-slate-300 hover:text-white"
            >
              Close & Book Another Ride
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
