import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "../Context/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  User, Lock, Eye, EyeOff, AlertCircle,
  Loader, ArrowLeft, Droplets, ShieldCheck,
} from "lucide-react";

// Stable floating particle data — computed once, never on re-render
const FLOAT_PARTICLES = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  left: `${6 + i * 8}%`,
  size: 3 + (i % 3) * 2,
  duration: 5 + (i % 4),
  delay: i * 0.5,
  yRange: -(30 + (i % 3) * 20),
}));

const Login = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(null);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const isSubmitting = useRef(false);
  const videoRef = useRef(null);

  const { login } = useAuth();
  const searchParams = new URLSearchParams(location.search);
  const company = searchParams.get("company");

  const companyInfo = {
    "jain-impex": {
      name: "Jain Impex",
      logo: "/logo.jpeg",
      tagline: "Sanitary Ware & Plumbing Products",
      accent: "#3B82F6",
      accentHex2: "#2563EB",
      accentFrom: "from-blue-500",
      accentTo: "to-blue-700",
      glowColor: "rgba(59,130,246,0.45)",
      demoCredentials: [
        { role: "Super Admin", email: "superadmin@jainimpex.com", password: "superadmin123" },
      ],
    },
    ridhi: {
      name: "Ridhi Build Mart",
      logo: "/ridhi-logo.png",
      tagline: "Premium Plumbing Products",
      accent: "#EF7F1B",
      accentHex2: "#D97706",
      accentFrom: "from-orange-500",
      accentTo: "to-amber-600",
      glowColor: "rgba(239,127,27,0.45)",
      demoCredentials: [
        { role: "Super Admin", email: "superadmin@ridhi.com", password: "superadmin123" },
      ],
    },
    "shree-jain-impex": {
      name: "Shree Jain Impex",
      logo: "/shree-jain-impex-logo.png",
      tagline: "Complete Sanitary Solutions",
      accent: "#14B8A6",
      accentHex2: "#0D9488",
      accentFrom: "from-teal-500",
      accentTo: "to-teal-700",
      glowColor: "rgba(20,184,166,0.45)",
      demoCredentials: [
        { role: "Super Admin", email: "superadmin@shreejainimpex.com", password: "superadmin123" },
      ],
    },
  };

  const c = companyInfo[company] || companyInfo["jain-impex"];

  useEffect(() => { if (!company) navigate("/"); }, [company, navigate]);

  useEffect(() => {
    const img = new Image();
    img.src = c.logo;
  }, [c.logo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || isSubmitting.current) return;
    setLoading(true);
    isSubmitting.current = true;
    try {
      const result = await login(formData.email, formData.password, company);
      if (!result.success) {
        setError(result.error || "Login failed. Please try again.");
        setLoading(false);
        isSubmitting.current = false;
      } else {
        isSubmitting.current = false;
      }
    } catch {
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
      isSubmitting.current = false;
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (isSubmitting.current) return;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center px-4">

      {/* ── VIDEO BACKGROUND ── */}
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover scale-105"
        src="/I_want_for_login_page_backgrou.mp4"
        autoPlay loop muted playsInline
        onCanPlay={() => setVideoLoaded(true)}
      />

      {/* Layered overlays for depth */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/70" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-black/30" />

      {/* Company color wash */}
      <motion.div
        className="absolute inset-0"
        style={{ background: `radial-gradient(ellipse at 60% 40%, ${c.glowColor} 0%, transparent 65%)` }}
        initial={{ opacity: 0 }}
        animate={{ opacity: videoLoaded ? 1 : 0 }}
        transition={{ duration: 1.5 }}
      />

      {/* Floating water particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {FLOAT_PARTICLES.map((p) => (
          <motion.div
            key={p.id}
            className="absolute rounded-full bg-white/20"
            style={{ left: p.left, bottom: "5%", width: p.size, height: p.size }}
            animate={{ y: [0, p.yRange, 0], opacity: [0, 0.5, 0] }}
            transition={{ duration: p.duration, repeat: Infinity, delay: p.delay, ease: "easeInOut" }}
          />
        ))}

        {/* Water ripple rings */}
        {[0, 1, 2, 3].map((i) => (
          <motion.div
            key={`ripple-${i}`}
            className="absolute left-1/2 -translate-x-1/2 rounded-full"
            style={{
              bottom: -(120 + i * 90),
              width: 280 + i * 180,
              height: 280 + i * 180,
              border: `1px solid ${c.accent}30`,
            }}
            animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.05, 0.2] }}
            transition={{ duration: 4 + i * 0.8, repeat: Infinity, delay: i * 1, ease: "easeInOut" }}
          />
        ))}

        {/* Corner light flares */}
        <motion.div
          className="absolute top-0 left-0 w-96 h-96 rounded-full blur-3xl"
          style={{ background: `${c.accent}15`, transform: "translate(-40%, -40%)" }}
          animate={{ scale: [1, 1.15, 1], opacity: [0.4, 0.7, 0.4] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-0 right-0 w-96 h-96 rounded-full blur-3xl"
          style={{ background: `${c.accent}10`, transform: "translate(40%, 40%)" }}
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        />
      </div>

      {/* Back button */}
      <motion.button
        className="absolute top-5 left-5 z-30 flex items-center gap-2 text-white/70 hover:text-white text-sm font-medium backdrop-blur-md bg-white/8 px-4 py-2 rounded-xl border border-white/15 hover:border-white/30 transition-all"
        onClick={() => navigate("/")}
        initial={{ opacity: 0, x: -24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.4, duration: 0.5 }}
        whileHover={{ scale: 1.04, x: -2 }}
        whileTap={{ scale: 0.97 }}
      >
        <ArrowLeft size={15} />
        Back to Companies
      </motion.button>

      {/* ── MAIN CARD ── */}
      <motion.div
        className="relative z-20 w-full max-w-[520px]"
        initial={{ opacity: 0, y: 50, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Outer glow ring */}
        <motion.div
          className="absolute -inset-px rounded-3xl"
          style={{ background: `linear-gradient(135deg, ${c.accent}60, transparent 50%, ${c.accent}30)` }}
          animate={{ opacity: [0.5, 0.9, 0.5] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Glass card */}
        <div className="relative backdrop-blur-2xl bg-white/[0.08] border border-white/[0.15] rounded-3xl shadow-[0_32px_80px_rgba(0,0,0,0.5)] overflow-hidden">

          {/* Shimmer sweep */}
          <motion.div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.06) 50%, transparent 60%)",
              backgroundSize: "200% 100%",
            }}
            animate={{ backgroundPosition: ["-100% 0", "200% 0"] }}
            transition={{ duration: 3.5, repeat: Infinity, repeatDelay: 2, ease: "easeInOut" }}
          />

          {/* Top gradient bar */}
          <motion.div
            className={`h-[3px] w-full bg-gradient-to-r ${c.accentFrom} ${c.accentTo}`}
            initial={{ scaleX: 0, originX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.55, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />

          <div className="px-10 pt-7 pb-6">

            {/* ── LOGO SECTION ── */}
            <motion.div
              className="flex flex-col items-center mb-5"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.55 }}
            >
              {/* Logo with animated glow */}
              <motion.div className="relative mb-4" whileHover={{ scale: 1.06 }} transition={{ duration: 0.2 }}>
                {/* Pulsing glow */}
                <motion.div
                  className="absolute -inset-3 rounded-3xl blur-2xl"
                  style={{ background: `linear-gradient(135deg, ${c.accent}, ${c.accentHex2})` }}
                  animate={{ opacity: [0.25, 0.55, 0.25], scale: [0.95, 1.05, 0.95] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                />
                {/* Logo box */}
                <div className="relative bg-white rounded-2xl p-3.5 shadow-2xl ring-1 ring-white/20">
                  <img
                    src={c.logo}
                    alt={c.name}
                    className="w-20 h-20 object-contain"
                    loading="eager"
                    fetchPriority="high"
                  />
                </div>
                {/* Verified badge */}
                <motion.div
                  className="absolute -bottom-2 -right-2 rounded-full p-1 shadow-lg"
                  style={{ background: `linear-gradient(135deg, ${c.accent}, ${c.accentHex2})` }}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.8, type: "spring", stiffness: 300, damping: 18 }}
                >
                  <ShieldCheck size={14} className="text-white" />
                </motion.div>
              </motion.div>

              <motion.h1
                className="text-[1.65rem] font-bold text-white tracking-tight"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                {c.name}
              </motion.h1>
              <motion.p
                className="text-white/50 text-sm mt-1 flex items-center gap-1.5"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
              >
                <Droplets size={13} style={{ color: c.accent }} />
                {c.tagline}
              </motion.p>

              {/* Divider */}
              <motion.div
                className="mt-5 h-px w-full"
                style={{ background: `linear-gradient(to right, transparent, ${c.accent}50, transparent)` }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.65, duration: 0.6 }}
              />
            </motion.div>

            {/* ── FORM ── */}
            <motion.form
              onSubmit={handleSubmit}
              className="space-y-3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55, duration: 0.5 }}
            >
              {/* Error */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    className="bg-red-500/15 border border-red-400/35 text-red-200 px-4 py-3 rounded-xl flex items-center gap-2.5 text-sm"
                    initial={{ opacity: 0, y: -10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.96 }}
                    transition={{ duration: 0.22 }}
                  >
                    <AlertCircle size={15} className="shrink-0" />
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Email field */}
              <div>
                <label className="block text-xs font-semibold text-white/60 uppercase tracking-widest mb-2">
                  Email or Username
                </label>
                <motion.div
                  className="relative"
                  animate={{ scale: focused === "email" ? 1.015 : 1 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <User size={15} style={{ color: focused === "email" ? c.accent : "rgba(255,255,255,0.3)" }} />
                  </div>
                  <input
                    id="email" name="email" type="text" required
                    className="block w-full pl-10 pr-4 py-3.5 bg-white/[0.07] border rounded-xl text-white text-sm placeholder-white/25 focus:outline-none transition-all"
                    style={{
                      borderColor: focused === "email" ? `${c.accent}80` : "rgba(255,255,255,0.12)",
                      boxShadow: focused === "email" ? `0 0 0 3px ${c.accent}20` : "none",
                    }}
                    placeholder="Enter email or username"
                    value={formData.email}
                    onChange={handleInputChange}
                    onFocus={() => setFocused("email")}
                    onBlur={() => setFocused(null)}
                    disabled={loading}
                  />
                </motion.div>
              </div>

              {/* Password field */}
              <div>
                <label className="block text-xs font-semibold text-white/60 uppercase tracking-widest mb-2">
                  Password
                </label>
                <motion.div
                  className="relative"
                  animate={{ scale: focused === "password" ? 1.015 : 1 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Lock size={15} style={{ color: focused === "password" ? c.accent : "rgba(255,255,255,0.3)" }} />
                  </div>
                  <input
                    id="password" name="password"
                    type={showPassword ? "text" : "password"} required
                    className="block w-full pl-10 pr-12 py-3.5 bg-white/[0.07] border rounded-xl text-white text-sm placeholder-white/25 focus:outline-none transition-all"
                    style={{
                      borderColor: focused === "password" ? `${c.accent}80` : "rgba(255,255,255,0.12)",
                      boxShadow: focused === "password" ? `0 0 0 3px ${c.accent}20` : "none",
                    }}
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={handleInputChange}
                    onFocus={() => setFocused("password")}
                    onBlur={() => setFocused(null)}
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-white/30 hover:text-white/70 transition-colors"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={loading}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </motion.div>
              </div>

              {/* Sign in button */}
              <motion.button
                type="submit"
                disabled={loading || !formData.email || !formData.password}
                className="relative w-full flex justify-center items-center py-3.5 px-4 rounded-xl font-semibold text-white text-sm overflow-hidden disabled:opacity-40 disabled:cursor-not-allowed mt-2"
                style={{ background: `linear-gradient(135deg, ${c.accent}, ${c.accentHex2})` }}
                whileHover={{
                  scale: 1.02,
                  boxShadow: `0 10px 35px ${c.glowColor}`,
                }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.15 }}
              >
                {/* Button shimmer */}
                <motion.div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: "linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.2) 50%, transparent 65%)", backgroundSize: "200% 100%" }}
                  animate={{ backgroundPosition: ["-100% 0", "200% 0"] }}
                  transition={{ duration: 2, repeat: Infinity, repeatDelay: 1.5, ease: "easeInOut" }}
                />
                <span className="relative">
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <Loader size={15} className="animate-spin" />
                      Signing in...
                    </span>
                  ) : "Sign in to Portal"}
                </span>
              </motion.button>
            </motion.form>

            {/* Demo credentials */}
            <motion.div
              className="mt-4 pt-4 border-t border-white/[0.08]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.85 }}
            >
              <p className="text-[11px] text-white/30 mb-2.5 text-center uppercase tracking-widest">
                Quick Access
              </p>
              <div className="space-y-2">
                {c.demoCredentials.map((cred, i) => (
                  <motion.button
                    key={i}
                    onClick={() => { setFormData({ email: cred.email, password: cred.password }); setError(""); }}
                    className="w-full text-left px-4 py-3 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] hover:border-white/20 rounded-xl transition-all text-sm group"
                    disabled={loading}
                    whileHover={{ scale: 1.01, x: 2 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="font-semibold text-white/80 group-hover:text-white transition-colors text-sm">
                          {cred.role}
                        </span>
                        <div className="text-[11px] text-white/35 mt-0.5">{cred.email}</div>
                      </div>
                      <motion.span
                        className="text-[10px] font-medium px-2.5 py-1 rounded-lg border border-white/15 text-white/40 group-hover:text-white/70 group-hover:border-white/30 transition-all"
                        style={{ background: `${c.accent}15` }}
                      >
                        Fill
                      </motion.span>
                    </div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </div>
        </div>

        {/* Footer */}
        <motion.p
          className="text-center text-white/25 text-[11px] mt-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1 }}
        >
          © 2024 {c.name} · All rights reserved
        </motion.p>
      </motion.div>
    </div>
  );
};

export default Login;
