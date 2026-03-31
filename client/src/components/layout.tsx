import React from "react";
import { Link, useLocation } from "wouter";
import { Rocket, Menu, LayoutDashboard, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout, loading } = useAuth();
  const [, setLocation] = useLocation();

  const handleLogout = async () => {
    await logout();
    setLocation("/");
  };

  const navItems = [
    { name: "Start a Business", href: "/guide" },
    { name: "Resources", href: "/resources" },
    { name: "Funding", href: "/funding" },
    { name: "Compliance", href: "/compliance" },
    { name: "Documents", href: "/documents" },
    { name: "Pricing", href: "/pricing" },
    ...(user ? [{ name: "Dashboard", href: "/dashboard" }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col font-sans bg-slate-50/50">
      <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-4 px-4">
        <header className="w-full max-w-5xl glass rounded-2xl border border-white/50 shadow-sm/5 transition-all duration-300">
          <div className="px-6 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="bg-gradient-to-br from-brand-500 to-brand-700 text-white p-1.5 rounded-lg shadow-lg shadow-brand-500/20 group-hover:shadow-brand-500/30 transition-all">
                <Rocket className="h-5 w-5" />
              </div>
              <span className="font-heading font-bold text-lg tracking-tight text-slate-900">
                VentureGuide
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <Link 
                  key={item.name} 
                  href={item.href}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                    location === item.href 
                      ? "bg-slate-100 text-slate-900" 
                      : "text-slate-600 hover:text-brand-600 hover:bg-slate-50"
                  }`}
                >
                  {item.name === "Dashboard" && <LayoutDashboard className="h-3.5 w-3.5 inline mr-1.5" />}
                  {item.name}
                </Link>
              ))}
            </nav>

            <div className="hidden md:flex items-center gap-3">
              {!loading && user ? (
                <>
                  <Link href="/dashboard">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-xl cursor-pointer hover:bg-slate-200 transition-colors">
                      <User className="h-4 w-4 text-slate-500" />
                      <span className="text-sm font-medium text-slate-700">{user.username}</span>
                    </div>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleLogout}
                    className="text-slate-600 hover:text-red-600 hover:bg-transparent px-3"
                  >
                    <LogOut className="h-4 w-4 mr-1" />
                    Log out
                  </Button>
                </>
              ) : !loading ? (
                <>
                  <Link href="/login">
                    <Button variant="ghost" className="text-slate-600 hover:text-brand-600 hover:bg-transparent px-4">
                      Log in
                    </Button>
                  </Link>
                  <Link href="/register">
                    <Button className="bg-slate-900 hover:bg-slate-800 text-white shadow-lg shadow-slate-900/20 rounded-xl px-5 transition-all hover:scale-105">
                      Get Started
                    </Button>
                  </Link>
                </>
              ) : null}
            </div>

            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent>
                <div className="flex flex-col gap-6 mt-6">
                  <Link href="/guide" className="text-lg font-medium">Start a Business</Link>
                  <Link href="/resources" className="text-lg font-medium">Resources</Link>
                  <Link href="/funding" className="text-lg font-medium">Funding</Link>
                  <Link href="/compliance" className="text-lg font-medium">Compliance</Link>
                  <Link href="/documents" className="text-lg font-medium">Documents</Link>
                  <Link href="/pricing" className="text-lg font-medium">Pricing</Link>
                  {user && (
                    <>
                      <div className="h-px bg-slate-100 my-2" />
                      <Link href="/dashboard" className="text-lg font-medium flex items-center gap-2">
                        <LayoutDashboard className="h-5 w-5" /> Dashboard
                      </Link>
                    </>
                  )}
                  <div className="h-px bg-slate-100 my-2" />
                  {!loading && user ? (
                    <>
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <User className="h-4 w-4" />
                        <span className="font-medium">{user.username}</span>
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
                        <Button className="w-full bg-slate-900 text-white">Get Started</Button>
                      </Link>
                    </>
                  ) : null}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </header>
      </div>

      <main className="flex-1 pt-24">
        {children}
      </main>

      <footer className="bg-white border-t border-slate-100 py-16 mt-20">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="bg-brand-600 text-white p-1 rounded-md">
                  <Rocket className="h-4 w-4" />
                </div>
                <span className="font-heading font-bold text-lg text-slate-900">
                  VentureGuide
                </span>
              </div>
              <p className="text-sm text-slate-500 max-w-xs leading-relaxed">
                Free business formation guidance to help you launch with confidence. No fees, no hidden costs.
              </p>
            </div>
            
            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-wider">Platform</h4>
              <ul className="space-y-3 text-sm text-slate-500">
                <li><Link href="/guide" className="hover:text-brand-600 transition-colors">Formation Wizard</Link></li>
                <li><Link href="/#compare" className="hover:text-brand-600 transition-colors">Compare Services</Link></li>
                <li><Link href="/funding" className="hover:text-brand-600 transition-colors">Banking & Funding</Link></li>
                <li><Link href="/compliance" className="hover:text-brand-600 transition-colors">Compliance & Fees</Link></li>
                <li><Link href="/documents" className="hover:text-brand-600 transition-colors">Document Generator</Link></li>
                <li><Link href="/tools/name-generator" className="hover:text-brand-600 transition-colors">Name Generator</Link></li>
                <li><Link href="/checklist" className="hover:text-brand-600 transition-colors">Post-Formation Checklist</Link></li>
                <li><Link href="/partners" className="hover:text-brand-600 transition-colors">Recommended Partners</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-wider">Resources</h4>
              <ul className="space-y-3 text-sm text-slate-500">
                <li><Link href="/resources" className="hover:text-brand-600 transition-colors">Forms & Templates</Link></li>
                <li><a href="https://www.sba.gov" target="_blank" rel="noopener noreferrer" className="hover:text-brand-600 transition-colors">SBA.gov</a></li>
                <li><a href="https://www.irs.gov/businesses" target="_blank" rel="noopener noreferrer" className="hover:text-brand-600 transition-colors">IRS Business Center</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-wider">Legal</h4>
              <ul className="space-y-3 text-sm text-slate-500">
                <li><Link href="/privacy" className="hover:text-brand-600 transition-colors">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-brand-600 transition-colors">Terms of Service</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-16 pt-8 border-t border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-slate-400">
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
