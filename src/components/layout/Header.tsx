'use client';

import Link from 'next/link';
import { MapPin, Menu, X } from 'lucide-react';
import { useState } from 'react';

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 glass-card border-t-0 border-x-0 rounded-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center transform group-hover:scale-105 transition-transform">
              <MapPin className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl hidden sm:block">
              Meet<span className="gradient-text">Middle</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6">
            <Link 
              href="/" 
              className="text-gray-400 hover:text-white transition-colors"
            >
              Home
            </Link>
            <Link 
              href="/session/new" 
              className="btn-primary text-sm"
            >
              Create Session
            </Link>
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-gray-400 hover:text-white"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden pb-4 animate-slide-up">
            <nav className="flex flex-col gap-3">
              <Link 
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-400 hover:text-white transition-colors py-2"
              >
                Home
              </Link>
              <Link 
                href="/session/new"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-primary text-center"
              >
                Create Session
              </Link>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
