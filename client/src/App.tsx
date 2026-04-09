import { Switch, Route, useLocation } from "wouter";
import React, { useState, useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Formation from "@/pages/formation";
import Resources from "@/pages/resources";
import Funding from "@/pages/funding";
import Compliance from "@/pages/compliance";
import Documents from "@/pages/documents";
import Login from "@/pages/login";
import Register from "@/pages/register";
import NameGenerator from "@/pages/name-generator";
import Checklist from "@/pages/checklist";
import Partners from "@/pages/partners";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import Dashboard from "@/pages/dashboard";
import Pricing from "@/pages/pricing";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import Admin from "@/pages/admin";
import { motion, AnimatePresence } from "framer-motion";
import { NetworkStatus } from "@/components/ui-custom/network-status";
import { ChatWidget } from "@/components/ui-custom/chat-widget";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import faviconLogo from "/favicon.png";

function SplashScreen({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onComplete, 2500);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-linear-to-br from-brand-600 via-brand-700 to-brand-800"
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="text-center"
      >
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          className="mb-6"
        >
          <div className="w-24 h-24 mx-auto bg-white/15 backdrop-blur-sm rounded-3xl flex items-center justify-center shadow-2xl border border-white/20">
            <img 
              src={faviconLogo} 
              alt="VentureGuide Logo" 
              className="w-16 h-16 object-contain"
            />
          </div>
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-4xl font-heading font-bold text-white mb-3 tracking-tight"
        >
          VentureGuide
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="text-brand-200 text-base font-medium"
        >
          Launch your business with confidence
        </motion.p>
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.7, duration: 1.5 }}
          className="mt-10 h-1.5 w-40 mx-auto bg-white/20 rounded-full overflow-hidden origin-left"
        >
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            className="h-full w-1/2 bg-linear-to-r from-white/30 via-white/80 to-white/30 rounded-full"
          />
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="mt-6 text-brand-300 text-xs"
        >
          Free business formation guidance
        </motion.p>
      </motion.div>
    </motion.div>
  );
}

/**
 * ProtectedRoute — redirects unauthenticated visitors to /login.
 * Must be rendered inside AuthProvider.
 */
function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login");
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return null;
  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/guide" component={Formation} />
      <Route path="/formation" component={Formation} />
      <Route path="/resources" component={Resources} />
      <Route path="/funding" component={Funding} />
      <Route path="/compliance" component={Compliance} />
      <Route path="/documents" component={Documents} />
      <Route path="/tools/name-generator" component={NameGenerator} />
      <Route path="/checklist" component={Checklist} />
      <Route path="/partners" component={Partners} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/dashboard">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/admin">
        <ProtectedRoute component={Admin} />
      </Route>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/terms" component={Terms} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window !== "undefined") {
      return !sessionStorage.getItem("splashShown");
    }
    return true;
  });

  const [contentReady, setContentReady] = useState(() => {
    if (typeof window !== "undefined") {
      return !!sessionStorage.getItem("splashShown");
    }
    return false;
  });

  const handleSplashComplete = () => {
    sessionStorage.setItem("splashShown", "true");
    setShowSplash(false);
  };

  const handleSplashExitComplete = () => {
    setContentReady(true);
  };

  return (
    <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <NetworkStatus />
          <AnimatePresence onExitComplete={handleSplashExitComplete}>
            {showSplash && (
              <SplashScreen onComplete={handleSplashComplete} />
            )}
          </AnimatePresence>
          {contentReady && (
            <>
              <Toaster />
              <Router />
              <ChatWidget />
            </>
          )}
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
