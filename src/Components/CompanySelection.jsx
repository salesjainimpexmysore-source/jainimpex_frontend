import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkles, Droplets, Wrench, TrendingUp } from "lucide-react";

// Fixed random data — computed ONCE outside component, never on re-render
const PARTICLES = Array.from({ length: 8 }, (_, i) => ({
  id: i,
  left: `${10 + i * 11}%`,
  top: `${15 + (i % 4) * 20}%`,
  duration: 3 + (i % 3),
  delay: i * 0.3,
  xOffset: (i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 3),
}));

const DROPS = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  left: `${5 + i * 9}%`,
  duration: 4 + (i % 3),
  delay: i * 0.6,
}));

const RIPPLES = Array.from({ length: 4 }, (_, i) => ({
  id: i,
  left: `${15 + i * 20}%`,
  bottom: `${8 + i * 7}%`,
  delay: i * 0.8,
}));

const CompanySelection = () => {
  const navigate = useNavigate();
  const [hoveredCard, setHoveredCard] = useState(null);
  const [currentLogoIndex, setCurrentLogoIndex] = useState(0);

  // Preload all logo images immediately so they're ready before hover
  useEffect(() => {
    const srcs = ["/logo.jpeg", "/ridhi-logo.png", "/shree-jain-impex-logo.png"];
    srcs.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const companies = [
    {
      id: 1,
      name: "Jain Impex",
      logo: "/logo.jpeg",
      description: "Sanitary Ware & Plumbing Solutions",
      color: "from-blue-500 to-blue-600",
      hoverColor: "hover:shadow-blue-200",
      route: "/login?company=jain-impex",
      icon: Droplets,
      gradient: "bg-gradient-to-br from-blue-400/20 to-blue-600/20",
    },
    {
      id: 2,
      name: "Ridhi Build Mart",
      logo: "/ridhi-logo.png",
      description: "Premium Plumbing Products",
      color: "from-orange-500 to-orange-600",
      hoverColor: "hover:shadow-orange-200",
      route: "/login?company=ridhi",
      icon: Wrench,
      gradient: "bg-gradient-to-br from-orange-400/20 to-orange-600/20",
    },
    {
      id: 3,
      name: "Shree Jain Impex",
      logo: "/shree-jain-impex-logo.png",
      description: "Complete Sanitary Solutions",
      color: "from-teal-500 to-teal-600",
      hoverColor: "hover:shadow-teal-200",
      route: "/login?company=shree-jain-impex",
      icon: TrendingUp,
      gradient: "bg-gradient-to-br from-teal-400/20 to-teal-600/20",
    },
  ];

  const handleCompanySelect = (route) => {
    // Extract company ID from route
    const companyMatch = route.match(/company=([^&]+)/);
    const companyId = companyMatch ? companyMatch[1] : null;
    
    if (companyId) {
      localStorage.setItem('selectedCompany', companyId);
      window.dispatchEvent(new Event('company-changed'));
      console.log('🏢 Company selected:', companyId);
    }
    
    navigate(route);
  };

  // Cycle through logos infinitely
  const logos = [
    { src: "/logo.jpeg", name: "Jain Impex", color: "from-blue-500 to-blue-600" },
    { src: "/ridhi-logo.png", name: "Ridhi Build Mart", color: "from-orange-500 to-orange-600" },
    { src: "/shree-jain-impex-logo.png", name: "Shree Jain Impex", color: "from-teal-500 to-teal-600" },
  ];

  // Auto-cycle through logos
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentLogoIndex((prev) => (prev + 1) % logos.length);
    }, 3500); // Each logo animation takes ~3.5 seconds

    return () => clearInterval(interval);
  }, []);

  // Optimized Animation variants with smooth easing
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.2,
        ease: [0.25, 0.1, 0.25, 1],
      },
    },
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-orange-50 relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">

        {/* Single shared SVG defs — gradient IDs defined ONCE, reused by all drops */}
        <svg width="0" height="0" className="absolute">
          <defs>
            <linearGradient id="dropGradBlue" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#3B82F6" />
              <stop offset="1" stopColor="#06B6D4" />
            </linearGradient>
            <linearGradient id="dropGradCyan" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#0EA5E9" />
              <stop offset="1" stopColor="#06B6D4" />
            </linearGradient>
            <linearGradient id="dropGradTeal" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#14B8A6" />
              <stop offset="1" stopColor="#06B6D4" />
            </linearGradient>
          </defs>
        </svg>

        {/* 3 Floating Gradient Orbs — slow, GPU-composited (opacity/transform only) */}
        <motion.div
          className="absolute top-20 left-10 w-72 h-72 bg-gradient-to-br from-blue-400/25 to-purple-400/25 rounded-full blur-3xl"
          animate={{ x: [0, 80, 0], y: [0, -40, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute top-40 right-20 w-96 h-96 bg-gradient-to-br from-orange-400/25 to-pink-400/25 rounded-full blur-3xl"
          animate={{ x: [0, -60, 0], y: [0, 80, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-20 left-1/3 w-80 h-80 bg-gradient-to-br from-teal-400/25 to-blue-400/25 rounded-full blur-3xl"
          animate={{ x: [0, 50, 0], y: [0, -60, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* 8 Particles — positions from memoized constant, no Math.random() in render */}
        {PARTICLES.map((p) => (
          <motion.div
            key={p.id}
            className="absolute w-2 h-2 bg-gradient-to-br from-blue-500 to-orange-500 rounded-full"
            style={{ left: p.left, top: p.top }}
            animate={{ y: [0, -28, 0], x: [0, p.xOffset, 0], opacity: [0.2, 0.55, 0.2] }}
            transition={{ duration: p.duration, repeat: Infinity, delay: p.delay, ease: "easeInOut" }}
          />
        ))}

        {/* 10 Falling Water Drops — positions from constant, y uses "110vh" not window.innerHeight */}
        {DROPS.map((d) => (
          <motion.div
            key={`drop-${d.id}`}
            className="absolute"
            style={{ left: d.left, top: -20 }}
            animate={{ y: [0, "110vh"], opacity: [0, 0.55, 0.55, 0] }}
            transition={{ duration: d.duration, repeat: Infinity, delay: d.delay, ease: "linear" }}
          >
            <svg width="18" height="25" viewBox="0 0 20 28" fill="none">
              <path
                d="M10 0C10 0 0 12 0 18C0 23.5228 4.47715 28 10 28C15.5228 28 20 23.5228 20 18C20 12 10 0 10 0Z"
                fill="url(#dropGradBlue)"
                opacity="0.7"
              />
              <ellipse cx="7" cy="12" rx="3" ry="4" fill="white" opacity="0.35" />
            </svg>
          </motion.div>
        ))}

        {/* 4 Ripple Effects — positions from constant */}
        {RIPPLES.map((r) => (
          <motion.div
            key={`ripple-${r.id}`}
            className="absolute w-16 h-16 border-2 border-blue-400/30 rounded-full"
            style={{ left: r.left, bottom: r.bottom }}
            animate={{ scale: [1, 2.2], opacity: [0.45, 0] }}
            transition={{ duration: 3, repeat: Infinity, delay: r.delay, ease: "easeOut" }}
          />
        ))}
      </div>

      {/* Main Content */}
      <motion.div
        className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Header Section - YouTube Style Animation */}
        <div className="text-center mb-12">
          {/* YouTube-style Logo Reveal Animation - Cycles through all 3 logos */}
          <div className="flex justify-center items-center mb-6 h-32">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentLogoIndex}
                className="relative flex items-center gap-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                {/* Pulsing glow background */}
                <motion.div
                  className={`absolute inset-0 bg-gradient-to-r ${logos[currentLogoIndex].color} rounded-full blur-3xl`}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ 
                    scale: [0, 1.8, 1.3],
                    opacity: [0, 0.5, 0.3],
                  }}
                  transition={{
                    duration: 1,
                    times: [0, 0.5, 1],
                    ease: [0.34, 1.56, 0.64, 1],
                  }}
                />
                
                {/* Logo - Zooms in, overshoots, pulls back (YouTube style) */}
                <motion.div
                  className="relative bg-white p-3 rounded-2xl shadow-2xl"
                  initial={{ scale: 0 }}
                  animate={{ 
                    scale: [0, 1.3, 0.95, 1],
                  }}
                  transition={{
                    duration: 1,
                    times: [0, 0.5, 0.75, 1],
                    ease: [0.34, 1.56, 0.64, 1],
                  }}
                >
                  <img
                    src={logos[currentLogoIndex].src}
                    alt={logos[currentLogoIndex].name}
                    className="w-20 h-20 object-contain"
                    loading="eager"
                    fetchPriority="high"
                  />
                </motion.div>

                {/* Company Name - Slides in from right after logo fully settles */}
                <motion.div
                  className={`text-4xl font-bold bg-gradient-to-r ${logos[currentLogoIndex].color} bg-clip-text text-transparent`}
                  initial={{ x: 100, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ 
                    delay: 1,
                    duration: 0.5,
                    type: "spring",
                    stiffness: 100,
                    damping: 15,
                  }}
                >
                  {logos[currentLogoIndex].name}
                </motion.div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Title slides in from right after icon settles */}
          <motion.h1
            className="text-5xl md:text-6xl font-bold text-gray-900 mb-4 tracking-tight"
            initial={{ x: 150, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ 
              delay: 0.5,
              duration: 0.7,
              ease: [0.25, 0.1, 0.25, 1],
            }}
          >
            Welcome to{" "}
            <span className="bg-gradient-to-r from-blue-600 to-orange-600 bg-clip-text text-transparent">
              CRM Portal
            </span>
          </motion.h1>

          {/* Subtitle fades in with slight upward motion */}
          <motion.p
            className="text-xl text-gray-600 mb-2 flex items-center justify-center gap-2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          >
            <Sparkles size={20} className="text-orange-500" />
            Plumbing & Sanitary Solutions
            <Sparkles size={20} className="text-blue-500" />
          </motion.p>

          {/* Description appears last */}
          <motion.p
            className="text-sm text-gray-500 mt-4 max-w-md mx-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 0.5 }}
          >
            Select your company to access the dashboard and manage your business operations
          </motion.p>
        </div>

        {/* Company Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl w-full px-4">
          {companies.map((company, index) => {
            const IconComponent = company.icon;
            // Sequential delay: each card completes before next starts
            const cardDelay = index * 0.15;
            
            return (
              <motion.div
                key={company.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: cardDelay, duration: 0.3 }}
                whileHover={{ y: -8, scale: 1.02 }}
                onHoverStart={() => setHoveredCard(company.id)}
                onHoverEnd={() => setHoveredCard(null)}
                onClick={() => handleCompanySelect(company.route)}
                style={{ willChange: "transform" }}
              >
                <motion.div
                  className={`group relative bg-white rounded-2xl shadow-xl ${company.hoverColor} hover:shadow-2xl transition-shadow duration-300 cursor-pointer overflow-hidden`}
                  whileTap={{ scale: 0.98 }}
                  style={{ willChange: "transform" }}
                >
                  {/* Gradient Overlay */}
                  <motion.div
                    className={`absolute inset-0 ${company.gradient}`}
                    initial={{ opacity: 0 }}
                    animate={{
                      opacity: hoveredCard === company.id ? 1 : 0,
                    }}
                    transition={{ duration: 0.2 }}
                    style={{ willChange: "opacity" }}
                  />

                  {/* Card Content */}
                  <div className="relative p-8">
                    {/* Icon Badge - Appears with rotation */}
                    <motion.div
                      className="absolute top-4 right-4"
                      initial={{ scale: 0, rotate: -180 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{
                        delay: cardDelay + 0.3,
                        type: "spring",
                        stiffness: 260,
                        damping: 20,
                      }}
                    >
                      <motion.div
                        className={`p-2 rounded-lg bg-gradient-to-br ${company.color} shadow-lg`}
                        animate={{
                          rotate: hoveredCard === company.id ? 180 : 0,
                        }}
                        transition={{ duration: 0.4 }}
                        style={{ willChange: "transform" }}
                      >
                        <IconComponent size={20} className="text-white" />
                      </motion.div>
                    </motion.div>

                    {/* Logo Container - YouTube style: zoom in, overshoot, settle */}
                    <div className="flex justify-center mb-6">
                      <div className="relative w-32 h-32 flex items-center justify-center">
                        <motion.div
                          className={`absolute inset-0 bg-gradient-to-br ${company.color} rounded-2xl opacity-10`}
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 0.1 }}
                          transition={{
                            delay: cardDelay,
                            duration: 0.8,
                            ease: [0.34, 1.56, 0.64, 1],
                          }}
                        />
                        <motion.img
                          src={company.logo}
                          alt={`${company.name} Logo`}
                          className="relative w-28 h-28 object-contain"
                          loading="eager"
                          fetchPriority="high"
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{
                            delay: cardDelay,
                            duration: 0.6,
                            ease: [0.34, 1.56, 0.64, 1],
                          }}
                          whileHover={{ scale: 1.08 }}
                          whileTap={{ scale: 0.97 }}
                          style={{ willChange: "transform", transformOrigin: "center" }}
                        />
                      </div>
                    </div>

                    {/* Company Info */}
                    <div className="text-center space-y-3">
                      {/* Company Name - Slides in from right after logo settles */}
                      <motion.h3
                        className="text-2xl font-bold text-gray-900 group-hover:text-[#EF7F1B] transition-colors duration-300"
                        initial={{ x: 100, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        transition={{
                          delay: cardDelay + 0.6,
                          duration: 0.5,
                          ease: [0.25, 0.1, 0.25, 1],
                        }}
                      >
                        {company.name}
                      </motion.h3>

                      {/* Description - Fades in */}
                      <motion.p
                        className="text-sm text-gray-600 leading-relaxed"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: cardDelay + 0.9,
                          duration: 0.4,
                        }}
                      >
                        {company.description}
                      </motion.p>

                      {/* Action Button - Bounces in last */}
                      <motion.div
                        className="pt-4"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          delay: cardDelay + 1.1,
                          duration: 0.4,
                          ease: [0.34, 1.56, 0.64, 1],
                        }}
                      >
                        <motion.div
                          className={`inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r ${company.color} text-white rounded-xl font-medium shadow-lg`}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.96 }}
                          transition={{ duration: 0.2 }}
                          style={{ willChange: "transform" }}
                        >
                          <span>Access Portal</span>
                          <motion.div
                            animate={{
                              x: hoveredCard === company.id ? 4 : 0,
                            }}
                            transition={{ duration: 0.2 }}
                            style={{ willChange: "transform" }}
                          >
                            <ArrowRight size={18} />
                          </motion.div>
                        </motion.div>
                      </motion.div>
                    </div>
                  </div>

                  {/* Decorative Corner Element */}
                  <motion.div
                    className="absolute top-0 right-0 w-20 h-20 overflow-hidden"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: cardDelay + 1.3 }}
                  >
                    <motion.div
                      className={`absolute top-0 right-0 w-full h-full bg-gradient-to-br ${company.color} opacity-10 transform rotate-45 translate-x-10 -translate-y-10`}
                      animate={{
                        translateX: hoveredCard === company.id ? 8 : 10,
                        translateY: hoveredCard === company.id ? -8 : -10,
                      }}
                      transition={{ duration: 0.2 }}
                      style={{ willChange: "transform" }}
                    />
                  </motion.div>
                </motion.div>
              </motion.div>
            );
          })}
        </div>

        {/* Footer */}
        <motion.div
          className="mt-16 text-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2 }}
        >
          <p className="text-sm text-gray-500">
            © 2024 Jain Impex Group. All rights reserved.
          </p>
          <p className="text-xs text-gray-400 mt-2">
            Trusted partner for plumbing and sanitary solutions
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default CompanySelection;
