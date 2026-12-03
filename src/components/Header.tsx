import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { UserProfile } from '../types';

interface HeaderProps {
  user: UserProfile | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

const ZARAVIA_LOGO_SRC = `${import.meta.env.BASE_URL}src/assets/images/zaravia_logo_mark_1796236367841.jpg`;

export function Header({ user, onOpenAuth, onLogout }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: '#ruleta', label: 'Ruleta' },
    { href: '#explorar', label: 'Explorar' },
    { href: '#mejorar', label: 'Mejorar' },
    { href: '#comunidad', label: 'Comunidad' },
    { href: '#juegos', label: 'Juegos' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E6F0]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Zaravia's own emblem + wordmark */}
        <a
          href="#inicio"
          className="flex items-center gap-2.5 text-[#121629] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84E3C] rounded"
        >
          <img
            src={ZARAVIA_LOGO_SRC}
            alt="Logotipo oficial de Zaravia"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-xl object-cover border border-[#E2E6F0]"
          />
          <span className="font-display text-xl font-extrabold tracking-tight">Zaravia</span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475069]" aria-label="Navegación principal">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="hover:text-[#121629] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#121629] bg-[#F1F3F9] border border-[#E2E6F0] rounded-xl hover:bg-[#E5E9F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Ver o editar tu perfil"
            >
              {user.username}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#E84E3C] rounded-xl hover:bg-[#D13B29] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Entrar o registrarse
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-xl text-[#121629] hover:bg-[#F1F3F9] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2E6F0] bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2.5 px-3 rounded-xl text-sm font-medium text-[#121629] hover:bg-[#F1F3F9]"
            >
              {item.label}
            </a>
          ))}
          {user && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onLogout();
              }}
              className="w-full text-left py-2.5 px-3 rounded-xl text-sm font-medium text-[#E84E3C] hover:bg-rose-50 cursor-pointer"
            >
              Cerrar sesión
            </button>
          )}
        </div>
      )}
    </header>
  );
}
