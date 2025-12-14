import React from "react";
import { Link, useLocation } from "wouter";
import { Rocket, BookOpen, Menu, X, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const isHome = location === "/";

  return (
    <div className="min-h-screen flex flex-col font-sans bg-background">
      <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/">
            <a className="flex items-center gap-2 group">
              <div className="bg-brand-600 text-white p-1.5 rounded-lg group-hover:bg-brand-700 transition-colors">
                <Rocket className="h-5 w-5" />
              </div>
              <span className="font-heading font-bold text-xl tracking-tight text-slate-900">
                VentureGuide
              </span>
            </a>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8">
            <Link href="/guide">
              <a className="text-sm font-medium text-slate-600 hover:text-brand-600 transition-colors">
                Start a Business
              </a>
            </Link>
            <Link href="/resources">
              <a className="text-sm font-medium text-slate-600 hover:text-brand-600 transition-colors">
                Resource Library
              </a>
            </Link>
            <Link href="/funding">
              <a className="text-sm font-medium text-slate-600 hover:text-brand-600 transition-colors">
                Funding
              </a>
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-4">
            <Button variant="ghost" className="text-slate-600 hover:text-brand-600">
              Log in
            </Button>
            <Button className="bg-brand-600 hover:bg-brand-700 text-white shadow-sm hover:shadow-md transition-all">
              Get Started <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>

          {/* Mobile Nav */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <div className="flex flex-col gap-6 mt-6">
                <Link href="/guide">
                  <a className="text-lg font-medium text-slate-900">Start a Business</a>
                </Link>
                <Link href="/resources">
                  <a className="text-lg font-medium text-slate-900">Resource Library</a>
                </Link>
                <Link href="/funding">
                  <a className="text-lg font-medium text-slate-900">Funding</a>
                </Link>
                <div className="h-px bg-slate-100 my-2" />
                <Button className="w-full justify-start" variant="ghost">Log in</Button>
                <Button className="w-full bg-brand-600 text-white">Get Started</Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="bg-slate-50 border-t border-slate-200 py-12">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="bg-brand-600 text-white p-1 rounded-md">
                  <Rocket className="h-4 w-4" />
                </div>
                <span className="font-heading font-bold text-lg text-slate-900">
                  VentureGuide
                </span>
              </div>
              <p className="text-sm text-slate-500 max-w-xs">
                Empowering entrepreneurs with the tools, guidance, and resources to build successful businesses across America.
              </p>
            </div>
            
            <div>
              <h4 className="font-bold text-slate-900 mb-4">Platform</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#" className="hover:text-brand-600">Entity Formation</a></li>
                <li><a href="#" className="hover:text-brand-600">Compliance</a></li>
                <li><a href="#" className="hover:text-brand-600">Banking & Credit</a></li>
                <li><a href="#" className="hover:text-brand-600">Virtual Addresses</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 mb-4">Resources</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#" className="hover:text-brand-600">State Guides</a></li>
                <li><a href="#" className="hover:text-brand-600">Forms Library</a></li>
                <li><a href="#" className="hover:text-brand-600">Startup Checklist</a></li>
                <li><a href="#" className="hover:text-brand-600">Blog</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#" className="hover:text-brand-600">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-brand-600">Terms of Service</a></li>
                <li><a href="#" className="hover:text-brand-600">Disclaimer</a></li>
              </ul>
            </div>
          </div>
          <div className="mt-12 pt-8 border-t border-slate-200 text-center text-sm text-slate-400">
            © 2024 VentureGuide Inc. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
