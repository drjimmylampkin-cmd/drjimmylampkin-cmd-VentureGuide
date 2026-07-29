import { Switch, Route, useLocation } from "wouter";
import React, { Suspense, lazy, useEffect, useState } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { motion, AnimatePresence } from "framer-motion";
import { NetworkStatus } from "@/components/ui-custom/network-status";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { ErrorBoundary } from "@/components/error-boundary";
import faviconLogo from "/favicon.png";

const NotFound = lazy(() => import("@/pages/not-found"));
const Home = lazy(() => import("@/pages/home"));
const Formation = lazy(() => import("@/pages/formation"));
const Resources = lazy(() => import("@/pages/resources"));
const Funding = lazy(() => import("@/pages/funding"));
const Compliance = lazy(() => import("@/pages/compliance"));
const Documents = lazy(() => import("@/pages/documents"));
const Login = lazy(() => import("@/pages/login"));
const Register = lazy(() => import("@/pages/register"));
const NameGenerator = lazy(() => import("@/pages/name-generator"));
const Checklist = lazy(() => import("@/pages/checklist"));
const Partners = lazy(() => import("@/pages/partners"));
const Privacy = lazy(() => import("@/pages/privacy"));
const Terms = lazy(() => import("@/pages/terms"));
const AcceptableUse = lazy(() => import("@/pages/acceptable-use"));
const Dashboard = lazy(() => import("@/pages/dashboard"));
const Pricing = lazy(() => import("@/pages/pricing"));
const Features = lazy(() => import("@/pages/features"));
const ForgotPassword = lazy(() => import("@/pages/forgot-password"));
const ResetPassword = lazy(() => import("@/pages/reset-password"));
const VerifyEmail = lazy(() => import("@/pages/verify-email"));
const AdminInvitation = lazy(() => import("@/pages/admin-invitation"));
const MfaSetup = lazy(() => import("@/pages/mfa-setup"));
const Admin = lazy(() => import("@/pages/admin"));
const UiKit = lazy(() => import("@/pages/ui-kit"));
const ChatWidget = lazy(() =>
  import("@/components/ui-custom/chat-widget").then((module) => ({
    default: module.ChatWidget,
  })),
);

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
function RouteSkeleton() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function ProtectedRoute({
  component: Component,
}: {
  component:
    | React.ComponentType
    | React.LazyExoticComponent<React.ComponentType<any>>;
}) {
  const { user, loading } = useAuth();
  const [location, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) {
      navigate(`/login?next=${encodeURIComponent(location)}`);
    } else if (!loading && user && !user.emailVerified) {
      navigate("/verify-email");
    } else if (!loading && user?.mfaEnrollmentRequired) {
      navigate(`/mfa-setup?next=${encodeURIComponent(location)}`);
    }
  }, [user, loading, navigate, location]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!user || !user.emailVerified || user.mfaEnrollmentRequired) return null;
  return <Component />;
}

function ProRoute({
  component: Component,
}: {
  component:
    | React.ComponentType
    | React.LazyExoticComponent<React.ComponentType<any>>;
}) {
  const { user, loading } = useAuth();
  const [location, navigate] = useLocation();
  const isPro = user ? ["admin", "developer", "pro"].includes(user.role) : false;
  const isStaff = user
    ? user.role === "admin" || user.role === "developer"
    : false;

  useEffect(() => {
    if (!loading && !user) {
      navigate(`/login?next=${encodeURIComponent(location)}`);
    } else if (!loading && user && !user.emailVerified) {
      navigate("/verify-email");
    } else if (!loading && user?.mfaEnrollmentRequired) {
      navigate(`/mfa-setup?next=${encodeURIComponent(location)}`);
    } else if (!loading && isStaff && !user?.mfaVerified) {
      navigate(`/login?next=${encodeURIComponent(location)}`);
    } else if (!loading && user && !isPro) {
      navigate("/pricing");
    }
  }, [user, loading, isPro, isStaff, navigate, location]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (
    !user ||
    !user.emailVerified ||
    user.mfaEnrollmentRequired ||
    (isStaff && !user.mfaVerified) ||
    !isPro
  ) {
    return null;
  }
  return <Component />;
}

function SetupRoute({
  component: Component,
}: {
  component:
    | React.ComponentType
    | React.LazyExoticComponent<React.ComponentType<any>>;
}) {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [user, loading, navigate]);

  if (loading) return <RouteSkeleton />;
  if (!user) return null;
  return <Component />;
}

function AdminRoute({
  component: Component,
}: {
  component:
    | React.ComponentType
    | React.LazyExoticComponent<React.ComponentType<any>>;
}) {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();
  const isStaff = user
    ? user.role === "admin" || user.role === "developer"
    : false;

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login?next=%2Fadmin");
    } else if (!loading && user && !user.emailVerified) {
      navigate("/verify-email");
    } else if (!loading && user?.mfaEnrollmentRequired) {
      navigate("/mfa-setup?next=%2Fadmin");
    } else if (!loading && isStaff && !user?.mfaVerified) {
      navigate("/login?next=%2Fadmin");
    } else if (!loading && user && !isStaff) {
      navigate("/dashboard");
    }
  }, [user, loading, isStaff, navigate]);

  if (loading) return <RouteSkeleton />;
  if (
    !user ||
    !user.emailVerified ||
    user.mfaEnrollmentRequired ||
    !user.mfaVerified ||
    !isStaff
  ) {
    return null;
  }
  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/guide">
        <ProRoute component={Formation} />
      </Route>
      <Route path="/formation">
        <ProRoute component={Formation} />
      </Route>
      <Route path="/resources" component={Resources} />
      <Route path="/funding">
        <ProRoute component={Funding} />
      </Route>
      <Route path="/compliance" component={Compliance} />
      <Route path="/documents" component={Documents} />
      <Route path="/tools/name-generator" component={NameGenerator} />
      <Route path="/checklist" component={Checklist} />
      <Route path="/partners" component={Partners} />
      <Route path="/features" component={Features} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/dashboard">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/admin">
        <AdminRoute component={Admin} />
      </Route>
      <Route path="/ui-kit" component={UiKit} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/verify-email" component={VerifyEmail} />
      <Route path="/admin-invitation" component={AdminInvitation} />
      <Route path="/mfa-setup">
        <SetupRoute component={MfaSetup} />
      </Route>
      <Route path="/privacy" component={Privacy} />
      <Route path="/terms" component={Terms} />
      <Route path="/acceptable-use" component={AcceptableUse} />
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
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <TooltipProvider>
              <NetworkStatus />
              <AnimatePresence onExitComplete={handleSplashExitComplete}>
                {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
              </AnimatePresence>
              {contentReady && (
                <>
                  <Toaster />
                  <ErrorBoundary>
                    <Suspense fallback={<RouteSkeleton />}>
                      <Router />
                      <ChatWidget />
                    </Suspense>
                  </ErrorBoundary>
                </>
              )}
            </TooltipProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
