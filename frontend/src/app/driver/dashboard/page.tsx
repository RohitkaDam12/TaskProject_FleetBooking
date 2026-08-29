"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { getSocket, disconnectSocket } from "@/lib/socket";
import { soundManager } from "@/lib/sound";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { 
  LogOut, Navigation, CheckCircle2, ChevronRight, Car, MapPin, 
  MapPinOff, Clock, CreditCard, ShieldCheck, Bell, Volume2, VolumeX, 
  Phone, MessageSquare, AlertCircle, Sparkles, Zap, ArrowRight, X, Play
} from "lucide-react";

export default function DriverDashboard() {
  const router = useRouter();
  const [availableRides, setAvailableRides] = useState<any[]>([]);
  const [myRides, setMyRides] = useState<any[]>([]);
  const [rideHistory, setRideHistory] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [driverName, setDriverName] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");
  const [isOnline, setIsOnline] = useState(true);
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [incomingRide, setIncomingRide] = useState<any>(null);
  const [statusToast, setStatusToast] = useState<{ message: string; type: string } | null>(null);

  const showToast = (message: string, type: "info" | "success" | "warning" = "info") => {
    setStatusToast({ message, type });
    setTimeout(() => {
      setStatusToast(null);
    }, 4000);
  };

  const fetchRides = async () => {
    try {
      const [available, mine] = await Promise.all([
        api.get("/rides"), // status: 'REQUESTED'
        api.get("/rides?myRides=true"), // My accepted rides
      ]);
      setAvailableRides(available.data);
      const activeRides = mine.data.filter((r: any) => !['COMPLETED', 'CANCELLED'].includes(r.status));
      const historyRides = mine.data.filter((r: any) => ['COMPLETED', 'CANCELLED'].includes(r.status));
      
      setMyRides(activeRides);
      setRideHistory(historyRides);

      // If there are available requested rides and driver has no active ride, trigger incoming request alert
      if (activeRides.length === 0 && available.data.length > 0 && isOnline) {
        triggerIncomingRideAlert(available.data[0]);
      }
    } catch (err) {
      console.error("Failed to fetch rides", err);
    }
  };

  // Trigger Incoming Ride Alert with Sound Ringing (no countdown timer)
  const triggerIncomingRideAlert = (ride: any) => {
    setIncomingRide(ride);
    soundManager.startRinging();
  };

  const dismissIncomingRide = () => {
    soundManager.stopRinging();
    setIncomingRide(null);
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
    setCurrentUserId(user.id || user._id);
    setIsSoundMuted(soundManager.getIsMuted());
    fetchRides();

    const socket = getSocket();

    const handleRideCreated = (newRide: any) => {
      if (newRide.status === 'REQUESTED') {
        setAvailableRides((prev) => {
          if (prev.some((r) => r._id === newRide._id)) return prev;
          return [newRide, ...prev];
        });

        // If driver is online and has no active assignment, Ring continuously!
        setMyRides((currentMyRides) => {
          if (currentMyRides.length === 0) {
            triggerIncomingRideAlert(newRide);
            showToast("Incoming Ride Request!", "info");
          }
          return currentMyRides;
        });
      }
    };

    const handleRideAccepted = (acceptedRide: any) => {
      const myId = user.id || user._id;
      const driverId = acceptedRide.driverId?._id ? acceptedRide.driverId._id.toString() : acceptedRide.driverId?.toString();

      // Remove from available broadcasts
      setAvailableRides((prev) => prev.filter((r) => r._id !== acceptedRide._id));

      if (driverId === myId) {
        dismissIncomingRide();
        setMyRides([acceptedRide]);
        showToast("Ride accepted successfully! Head to pickup.", "success");
        soundManager.playNotificationChime();
      } else {
        // If this was the incoming ride being shown, dismiss it
        setIncomingRide((current: any) => {
          if (current && current._id === acceptedRide._id) {
            dismissIncomingRide();
            return null;
          }
          return current;
        });
      }
    };

    const handleRideUpdated = (updatedRide: any) => {
      const myId = user.id || user._id;
      const driverId = updatedRide.driverId?._id ? updatedRide.driverId._id.toString() : updatedRide.driverId?.toString();

      if (driverId === myId) {
        if (['COMPLETED', 'CANCELLED'].includes(updatedRide.status)) {
          setMyRides([]);
          setRideHistory((prev) => [updatedRide, ...prev.filter((r) => r._id !== updatedRide._id)]);
          if (updatedRide.status === 'COMPLETED') {
            showToast("Trip completed! ₹" + updatedRide.estimatedFare + " added to your earnings.", "success");
            soundManager.playSuccessChime();
          } else {
            showToast("Trip was cancelled.", "warning");
            soundManager.playAlertSound();
          }
        } else {
          setMyRides([updatedRide]);
          soundManager.playNotificationChime();
        }
      }
    };

    const handleRideCancelled = (cancelledRide: any) => {
      setAvailableRides((prev) => prev.filter((r) => r._id !== cancelledRide._id));
      setIncomingRide((current: any) => {
        if (current && current._id === cancelledRide._id) {
          dismissIncomingRide();
          return null;
        }
        return current;
      });

      setMyRides((prev) => {
        const wasMyRide = prev.some((r) => r._id === cancelledRide._id);
        if (wasMyRide) {
          setRideHistory((h) => [cancelledRide, ...h.filter((r) => r._id !== cancelledRide._id)]);
          showToast("Passenger cancelled the ride.", "warning");
          soundManager.playAlertSound();
          return [];
        }
        return prev;
      });
    };

    socket.on('ride:created', handleRideCreated);
    socket.on('ride:accepted', handleRideAccepted);
    socket.on('ride:updated', handleRideUpdated);
    socket.on('ride:cancelled', handleRideCancelled);

    return () => {
      dismissIncomingRide();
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
      showToast("Driver Ringtone Sound Enabled", "info");
    } else {
      showToast("Driver Ringtone Sound Muted", "info");
    }
  };

  const acceptRide = async (id: string) => {
    dismissIncomingRide();
    try {
      soundManager.unlockAudio();
      const res = await api.post(`/rides/${id}/accept`);
      if (res.data) {
        setAvailableRides((prev) => prev.filter((r) => r._id !== id));
        setMyRides([res.data]);
        showToast("Ride Accepted! Navigating to Pickup Point...", "success");
        soundManager.playNotificationChime();
      }
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to accept ride");
      setTimeout(() => setError(""), 4000);
    }
  };

  const rejectRide = async (id: string) => {
    dismissIncomingRide();
    try {
      await api.post(`/rides/${id}/reject`);
      setAvailableRides((prev) => prev.filter((r) => r._id !== id));
      showToast("Ride request declined", "info");
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to reject ride");
      setTimeout(() => setError(""), 4000);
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
      soundManager.unlockAudio();
      const res = await api.patch(`/rides/${id}/status`, { status: nextStatus });
      if (res.data) {
        if (nextStatus === 'COMPLETED') {
          setMyRides([]);
          setRideHistory((prev) => [res.data, ...prev.filter((r) => r._id !== res.data._id)]);
          showToast(`Trip Completed! You earned ₹${res.data.estimatedFare}`, "success");
          soundManager.playSuccessChime();
        } else {
          setMyRides([res.data]);
          if (nextStatus === 'DRIVER_ARRIVING') {
            showToast("Marked as Arrived at Pickup location", "info");
          } else if (nextStatus === 'STARTED') {
            showToast("Trip started with passenger!", "success");
          }
          soundManager.playNotificationChime();
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to update status");
      setTimeout(() => setError(""), 4000);
    }
  };

  const handleLogout = () => {
    dismissIncomingRide();
    disconnectSocket();
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    router.push("/login");
  };

  const activeRide = myRides.length > 0 ? myRides[0] : null;
  const todayEarnings = rideHistory
    .filter(r => r.status === 'COMPLETED')
    .reduce((sum, r) => sum + (r.estimatedFare || 0), 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500/30">
      {/* Floating Status Toast */}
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

      {/* ================= INCOMING RIDE RINGING MODAL OVERLAY ================= */}
      {incomingRide && isOnline && !activeRide && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-2xl flex items-center justify-center p-4 animate-in fade-in zoom-in-95">
          <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 border-2 border-indigo-500/50 rounded-3xl max-w-lg w-full p-8 shadow-[0_0_50px_rgba(99,102,241,0.3)] relative overflow-hidden space-y-6">
            {/* Top Ringing Bell Indicator */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shadow-lg shadow-indigo-500/20 animate-bell">
                  <Bell className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-black uppercase tracking-widest text-indigo-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-400 animate-ping" /> INCOMING ASSIGNMENT
                  </span>
                  <h3 className="text-xl font-black text-white">New Ride Request</h3>
                </div>
              </div>
            </div>

            {/* Fare & Distance Highlight Banner */}
            <div className="bg-slate-950/90 rounded-2xl p-5 border border-indigo-500/30 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-400">Guaranteed Fare</p>
                <p className="text-3xl font-black text-emerald-400 font-mono tracking-tight">₹{incomingRide.estimatedFare}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase font-bold text-slate-400">Est. Distance</p>
                <p className="text-xl font-bold text-white font-mono">{incomingRide.estimatedDistance || 6} km</p>
              </div>
            </div>

            {/* Route Addresses */}
            <div className="bg-slate-950/60 rounded-2xl p-5 border border-slate-800 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-3.5 h-3.5 rounded-full bg-emerald-400 mt-1 shadow-[0_0_8px_rgba(52,211,153,0.6)] shrink-0" />
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-500">Pickup Location</p>
                  <p className="text-sm font-bold text-slate-100">{incomingRide.pickup}</p>
                </div>
              </div>
              <div className="w-0.5 h-4 bg-slate-800 ml-1.5" />
              <div className="flex items-start gap-3">
                <div className="w-3.5 h-3.5 rounded-md bg-rose-400 mt-1 shadow-[0_0_8px_rgba(251,113,133,0.6)] shrink-0" />
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-500">Drop-off Destination</p>
                  <p className="text-sm font-bold text-slate-100">{incomingRide.destination}</p>
                </div>
              </div>
            </div>

            {/* Passenger Info */}
            <div className="flex items-center justify-between text-xs bg-slate-950/40 px-4 py-2.5 rounded-xl border border-slate-800/60">
              <span className="text-slate-400">Passenger: <strong className="text-white">{incomingRide.customerId?.name || "Client"}</strong></span>
              <span className="text-indigo-300 font-semibold">⚡ Instant Pickup</span>
            </div>

            {/* Big Action Buttons */}
            <div className="grid grid-cols-2 gap-4 pt-2">
              <Button
                onClick={() => acceptRide(incomingRide._id)}
                className="h-14 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-base rounded-2xl shadow-xl shadow-emerald-500/25 transition-all hover:scale-[1.02]"
              >
                ACCEPT (₹{incomingRide.estimatedFare})
              </Button>
              <Button
                variant="outline"
                onClick={() => rejectRide(incomingRide._id)}
                className="h-14 bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300 hover:text-white font-bold text-base rounded-2xl transition-all"
              >
                Decline
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Tactical Top Navigation Header */}
      <header className="bg-slate-900/80 backdrop-blur-2xl border-b border-slate-800/80 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-600/30 ring-1 ring-white/20">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xl text-white tracking-tight leading-none">FleetFlow</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold uppercase tracking-wider">
                  Driver Terminal
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">Chauffeur Dispatch System</p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Audio Mute Toggle */}
            <button
              onClick={handleToggleMute}
              className={`p-2.5 rounded-xl border transition-all flex items-center gap-2 text-xs font-semibold ${
                isSoundMuted 
                  ? 'bg-slate-800/50 border-slate-700 text-slate-400 hover:text-white' 
                  : 'bg-emerald-600/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/20'
              }`}
              title={isSoundMuted ? "Unmute ringing" : "Mute ringing"}
            >
              {isSoundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-emerald-400 animate-pulse" />}
              <span className="hidden sm:inline">{isSoundMuted ? "Muted" : "Ringtone On"}</span>
            </button>

            {/* Online / Offline Toggle */}
            <button
              onClick={() => {
                setIsOnline(!isOnline);
                showToast(isOnline ? "Shift Paused (Offline)" : "Shift Resumed (Online)", "info");
              }}
              className={`px-3.5 py-2 rounded-xl border font-bold text-xs flex items-center gap-2 transition-all ${
                isOnline 
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' 
                  : 'bg-slate-800/60 border-slate-700 text-slate-400'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
              <span>{isOnline ? "Online" : "Offline"}</span>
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

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Shift Metrics Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-md">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Today's Earnings</span>
            <p className="text-2xl font-black text-emerald-400 font-mono mt-1">₹{todayEarnings}</p>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-md">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Completed Trips</span>
            <p className="text-2xl font-black text-white font-mono mt-1">{rideHistory.filter(r => r.status === 'COMPLETED').length}</p>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-md">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Driver Rating</span>
            <p className="text-2xl font-black text-amber-400 font-mono mt-1">4.95 ★</p>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-md">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Acceptance Rate</span>
            <p className="text-2xl font-black text-indigo-400 font-mono mt-1">98.5%</p>
          </div>
        </div>

        {error && (
          <div className="bg-rose-950/40 border border-rose-500/30 text-rose-300 p-4 rounded-2xl flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
              <span className="text-sm font-medium">{error}</span>
            </div>
            <button onClick={() => setError("")} className="text-rose-400 hover:text-white text-xs font-bold">Dismiss</button>
          </div>
        )}

        {/* ACTIVE TRIP TACTICAL HUD */}
        {activeRide ? (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-950 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6 mb-6">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      STATUS: {activeRide.status.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Active Mission
                    </span>
                  </div>
                  <h2 className="text-2xl font-black text-white tracking-tight mt-2">
                    {activeRide.status === 'ACCEPTED' && "Head to Passenger Pickup Point"}
                    {activeRide.status === 'DRIVER_ARRIVING' && "Arrived at Pickup — Awaiting Passenger"}
                    {activeRide.status === 'STARTED' && "Trip in Progress — Heading to Destination"}
                  </h2>
                </div>

                <div className="text-right bg-slate-950/80 p-4 rounded-2xl border border-slate-800">
                  <p className="text-[10px] uppercase font-bold text-slate-400">Total Fare Value</p>
                  <p className="text-3xl font-black text-emerald-400 font-mono">₹{activeRide.estimatedFare}</p>
                </div>
              </div>

              {/* Turn-by-Turn Guidance Simulation HUD */}
              <div className="grid md:grid-cols-3 gap-6 mb-6">
                <div className="md:col-span-2 bg-slate-950/80 rounded-2xl p-6 border border-slate-800 space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
                      <Navigation className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Next Waypoint</p>
                      <p className="text-lg font-extrabold text-white mt-0.5">
                        {activeRide.status === 'STARTED' ? `Dropoff at: ${activeRide.destination}` : `Pickup at: ${activeRide.pickup}`}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4 pt-2">
                    <div className="flex items-start gap-3">
                      <div className="w-3 h-3 rounded-full bg-emerald-400 mt-1 shrink-0" />
                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-500">Pickup</p>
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

                {/* Passenger Info & Security Card */}
                <div className="bg-slate-950/80 rounded-2xl p-6 border border-slate-800 space-y-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Passenger Info</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-bold">Verified</span>
                    </div>
                    <h4 className="font-bold text-lg text-white">{activeRide.customerId?.name || "Client"}</h4>
                    <p className="text-xs text-slate-400">{activeRide.customerId?.email || "passenger@test.com"}</p>
                  </div>

                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
                    <span className="text-slate-400">Passenger PIN:</span>
                    <span className="font-mono font-black text-emerald-400 px-2 py-0.5 bg-slate-950 rounded border border-emerald-500/30">4829</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button 
                      variant="outline" 
                      onClick={() => showToast("Calling Passenger...", "info")}
                      className="h-10 text-xs font-bold bg-slate-900 border-slate-700 text-white rounded-xl"
                    >
                      <Phone className="w-3.5 h-3.5 mr-1.5 text-emerald-400" /> Call
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => showToast("Opening passenger chat...", "info")}
                      className="h-10 text-xs font-bold bg-slate-900 border-slate-700 text-white rounded-xl"
                    >
                      <MessageSquare className="w-3.5 h-3.5 mr-1.5 text-blue-400" /> Message
                    </Button>
                  </div>
                </div>
              </div>

              {/* Single Tap Status Stepper Action Button */}
              <div className="pt-2">
                <Button 
                  size="lg"
                  onClick={() => updateStatus(activeRide._id, activeRide.status)}
                  className="w-full h-16 bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-600 hover:from-indigo-400 hover:to-purple-500 text-white text-lg font-black rounded-2xl shadow-xl shadow-indigo-600/30 transition-all hover:scale-[1.01] flex items-center justify-center gap-3 border border-white/10"
                >
                  {activeRide.status === 'ACCEPTED' && "📍 I Have Arrived at Pickup Location"}
                  {activeRide.status === 'DRIVER_ARRIVING' && "🚀 Passenger Boarded — Start Trip"}
                  {activeRide.status === 'STARTED' && `🏁 Complete Trip & Collect ₹${activeRide.estimatedFare}`}
                  <ChevronRight className="w-6 h-6" />
                </Button>
              </div>
            </div>
          </div>
        ) : (
          /* BROADCAST REQUESTS FEED */
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-indigo-500 animate-pulse" />
                  Live Dispatch Broadcasts
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Real-time ride requests in your operating radius</p>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300">
                {availableRides.length} available
              </div>
            </div>

            {availableRides.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center flex flex-col items-center justify-center space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 animate-pulse">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-lg font-bold text-white">Radar is Active</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                    You are in high-priority dispatch mode. Incoming rides will ring with sound automatically.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {availableRides.map((ride) => (
                  <div 
                    key={ride._id}
                    className="bg-slate-900/90 border border-slate-800 hover:border-indigo-500/50 rounded-3xl p-6 shadow-xl space-y-5 transition-all relative overflow-hidden group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs font-bold">
                        {ride.estimatedDistance || 6} km Trip
                      </span>
                      <span className="text-2xl font-black text-emerald-400 font-mono">₹{ride.estimatedFare}</span>
                    </div>

                    <div className="space-y-3 bg-slate-950/60 p-4 rounded-2xl border border-slate-800/80">
                      <div className="flex items-start gap-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 mt-1 shrink-0" />
                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-500">Pickup</p>
                          <p className="text-xs font-semibold text-slate-200 truncate max-w-[240px]">{ride.pickup}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-rose-400 mt-1 shrink-0" />
                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-500">Destination</p>
                          <p className="text-xs font-semibold text-slate-200 truncate max-w-[240px]">{ride.destination}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <Button
                        onClick={() => acceptRide(ride._id)}
                        className="flex-1 h-12 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition-all"
                      >
                        Accept (₹{ride.estimatedFare})
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => rejectRide(ride._id)}
                        className="h-12 text-slate-400 hover:text-white rounded-xl text-xs"
                      >
                        Ignore
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TRIP HISTORY */}
        <div className="pt-4">
          <h3 className="text-2xl font-black text-white tracking-tight mb-4">Completed Shifts & Rides</h3>
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase text-[11px] font-bold tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Passenger</th>
                    <th className="px-6 py-4">Route</th>
                    <th className="px-6 py-4">Fare Earned</th>
                    <th className="px-6 py-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {rideHistory.map((ride: any) => (
                    <tr key={ride._id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4 text-xs font-medium text-slate-400 whitespace-nowrap">
                        {new Date(ride.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </td>
                      <td className="px-6 py-4 text-xs font-bold text-white">
                        {ride.customerId?.name || "Client"}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <span className="text-slate-300">{ride.pickup}</span> &rarr; <span className="text-slate-400">{ride.destination}</span>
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
                    </tr>
                  ))}
                  {rideHistory.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-500 text-sm">
                        No completed trips yet.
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
