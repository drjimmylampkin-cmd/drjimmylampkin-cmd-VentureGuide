import React from "react";
import { Link, useLocation } from "wouter";
import { Rocket, Menu, LayoutDashboard, LogOut, User, Sun, Moon, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { TrackedLink } from "@/components/tracked-link";
import { trackAction } from "@/lib/actions";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout, loading } = useAuth();
  const [, setLocation] = useLocation();
  const { theme, toggleTheme } = useTheme();

  const handleLogout = async () => {
    await logout();
    setLocation("/");
  };

  /** Emits a fire-and-forget link_click event for a navigation link. */
  const trackNav = (href: string, label: string, placement: string) =>
    void trackAction({
      actionType: "link_click",
      targetType: "route",
      targetId: href,
      source: "nav",
      placement,
      metadata: { label },
    });

  const isPro = user ? ["admin", "developer", "pro"].includes(user.role ?? "") : false;

  const navItems = [
    { name: "Start a Business", href: "/guide", pro: true },
    { name: "Features", href: "/features", pro: false },
    { name: "Resources", href: "/resources", pro: false },
    { name: "Funding", href: "/funding", pro: true },
    { name: "Compliance", href: "/compliance", pro: false },
    { name: "Documents", href: "/documents", pro: false },
    ...(user ? [{ name: "Dashboard", href: "/dashboard", pro: false }] : []),
    ...(!isPro ? [{ name: "Pricing", href: "/pricing", pro: false }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col font-sans bg-background">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-4 px-4">
        <header className="w-full max-w-7xl glass rounded-2xl shadow-sm/5 transition-all duration-300">
          <div className="px-6 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="bg-linear-to-br from-brand-500 to-brand-700 text-white p-1.5 rounded-lg shadow-lg shadow-brand-500/20 group-hover:shadow-brand-500/30 transition-all">
                <Rocket className="h-5 w-5" />
              </div>
              <span className="font-heading font-bold text-lg tracking-tight text-foreground">
                VentureGuide
              </span>
            </Link>

            <nav className="hidden xl:flex items-center gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => trackNav(item.href, item.name, "header_nav")}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                    location === item.href 
                      ? "bg-slate-100 dark:bg-slate-800 text-foreground" 
                      : "text-muted-foreground hover:text-brand-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {item.name === "Dashboard" && <LayoutDashboard className="h-3.5 w-3.5 inline mr-1.5" />}
                  {item.name}
                  {item.pro && !isPro && <Crown className="h-3 w-3 inline ml-1 text-brand-500" />}
                </Link>
              ))}
            </nav>

            <div className="hidden xl:flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                className="text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
              {!loading && user ? (
                <>
                  <Link href="/dashboard">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium text-foreground">{user.username}</span>
                    </div>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleLogout}
                    className="text-muted-foreground hover:text-red-600 hover:bg-transparent px-3"
                  >
                    <LogOut className="h-4 w-4 mr-1" />
                    Log out
                  </Button>
                </>
              ) : !loading ? (
                <>
                  <Link href="/login">
                    <Button variant="ghost" className="text-muted-foreground hover:text-brand-600 hover:bg-transparent px-4">
                      Log in
                    </Button>
                  </Link>
                  <Link href="/register">
                    <Button className="bg-foreground hover:bg-foreground/90 text-background shadow-lg rounded-xl px-5 transition-all hover:scale-105">
                      Get Started
                    </Button>
                  </Link>
                </>
              ) : null}
            </div>

            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open navigation menu" className="xl:hidden">
                  <Menu className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent>
                <div className="flex flex-col gap-6 mt-6">
                  <Link href="/guide" onClick={() => trackNav("/guide", "Start a Business", "mobile_nav")} className="text-lg font-medium text-foreground flex items-center gap-2">Start a Business{!isPro && <Crown className="h-4 w-4 text-brand-500" />}</Link>
                  <Link href="/features" onClick={() => trackNav("/features", "Features", "mobile_nav")} className="text-lg font-medium text-foreground">Features</Link>
                  <Link href="/resources" onClick={() => trackNav("/resources", "Resources", "mobile_nav")} className="text-lg font-medium text-foreground">Resources</Link>
                  <Link href="/funding" onClick={() => trackNav("/funding", "Funding", "mobile_nav")} className="text-lg font-medium text-foreground flex items-center gap-2">Funding{!isPro && <Crown className="h-4 w-4 text-brand-500" />}</Link>
                  <Link href="/compliance" onClick={() => trackNav("/compliance", "Compliance", "mobile_nav")} className="text-lg font-medium text-foreground">Compliance</Link>
                  <Link href="/documents" onClick={() => trackNav("/documents", "Documents", "mobile_nav")} className="text-lg font-medium text-foreground">Documents</Link>
                  {(!user || !["admin", "developer", "pro"].includes(user.role ?? "")) && (
                    <Link href="/pricing" onClick={() => trackNav("/pricing", "Pricing", "mobile_nav")} className="text-lg font-medium text-brand-600 dark:text-brand-400 flex items-center gap-2">
                      <Crown className="h-5 w-5" /> Pricing
                    </Link>
                  )}
                  {user && (
                    <>
                      <div className="h-px bg-border my-2" />
                      <Link href="/dashboard" onClick={() => trackNav("/dashboard", "Dashboard", "mobile_nav")} className="text-lg font-medium text-foreground flex items-center gap-2">
                        <LayoutDashboard className="h-5 w-5" /> Dashboard
                      </Link>
                    </>
                  )}
                  <div className="h-px bg-border my-2" />
                  <Button
                    variant="outline"
                    onClick={toggleTheme}
                    className="w-full justify-start gap-2"
                  >
                    {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    {theme === "dark" ? "Light Mode" : "Dark Mode"}
                  </Button>
                  {!loading && user ? (
                    <>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <User className="h-4 w-4" />
                        <span className="font-medium text-foreground">{user.username}</span>
                      </div>
                      <Button variant="outline" className="w-full" onClick={handleLogout}>
                        <LogOut className="h-4 w-4 mr-2" />
                        Log out
                      </Button>
                    </>
                  ) : !loading ? (
                    <>
                      <Link href="/login">
                        <Button variant="outline" className="w-full">Log in</Button>
                      </Link>
                      <Link href="/register">
                        <Button className="w-full bg-foreground text-background">Get Started</Button>
                      </Link>
                    </>
                  ) : null}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </header>
      </div>

      <main id="main-content" className="flex-1 pt-24" tabIndex={-1}>
        {children}
      </main>

      <footer className="bg-card border-t border-border py-16 mt-20">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="bg-brand-600 text-white p-1 rounded-md">
                  <Rocket className="h-4 w-4" />
                </div>
                <span className="font-heading font-bold text-lg text-foreground">
                  VentureGuide
                </span>
              </div>
              <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
                Free business formation guidance to help you launch with confidence. No fees, no hidden costs.
              </p>
            </div>
            
            <div>
              <h4 className="font-bold text-foreground mb-4 text-sm uppercase tracking-wider">Platform</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><Link href="/features" className="hover:text-brand-600 transition-colors">Features</Link></li>
                <li><Link href="/guide" className="hover:text-brand-600 transition-colors">Formation Wizard</Link></li>
                <li><Link href="/#compare" className="hover:text-brand-600 transition-colors">Compare Services</Link></li>
                <li><Link href="/funding" className="hover:text-brand-600 transition-colors">Banking & Funding</Link></li>
                <li><Link href="/compliance" className="hover:text-brand-600 transition-colors">Compliance & Fees</Link></li>
                <li><Link href="/documents" className="hover:text-brand-600 transition-colors">Document Generator</Link></li>
                <li><Link href="/tools/name-generator" className="hover:text-brand-600 transition-colors">Name Generator</Link></li>
                <li><Link href="/checklist" className="hover:text-brand-600 transition-colors">Post-Formation Checklist</Link></li>
                <li><Link href="/partners" className="hover:text-brand-600 transition-colors">Recommended Partners</Link></li>
                <li><Link href="/pricing" className="hover:text-brand-600 transition-colors font-semibold text-brand-600 dark:text-brand-400">Pricing</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-foreground mb-4 text-sm uppercase tracking-wider">Resources</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><Link href="/resources" className="hover:text-brand-600 transition-colors">Forms & Templates</Link></li>
                <li>
                  <TrackedLink
                    href="https://www.sba.gov"
                    external
                    targetType="link"
                    source="footer"
                    placement="footer_resources"
                    metadata={{ label: "SBA.gov" }}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-brand-600 transition-colors"
                  >
                    SBA.gov
                  </TrackedLink>
                </li>
                <li>
                  <TrackedLink
                    href="https://www.irs.gov/businesses"
                    external
                    targetType="link"
                    source="footer"
                    placement="footer_resources"
                    metadata={{ label: "IRS Business Center" }}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-brand-600 transition-colors"
                  >
                    IRS Business Center
                  </TrackedLink>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-foreground mb-4 text-sm uppercase tracking-wider">Legal</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li><Link href="/privacy" className="hover:text-brand-600 transition-colors">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-brand-600 transition-colors">Terms of Service</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-16 pt-8 border-t border-border flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
            <div>&copy; 2025 VentureGuide. Free business formation guidance.</div>
            <div className="flex gap-4">
              <Link href="/privacy" className="hover:text-brand-600 transition-colors">Privacy</Link>
              <Link href="/terms" className="hover:text-brand-600 transition-colors">Terms</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
