"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";
import { UnreadBadge } from "./UnreadBadges";

const LINKS = [
  { href: "/", label: "Hoy", icon: "☀️" },
  { href: "/tablero", label: "Tablero", icon: "🗂️" },
  { href: "/pedidos/nuevo", label: "Nuevo", icon: "➕", primary: true },
  { href: "/clientes", label: "Clientes", icon: "👥" },
  { href: "/tareas", label: "Tareas", icon: "✅" },
];

export function Nav({ name, isAdmin, shared }: { name: string; isAdmin: boolean; shared: boolean }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <>
      {/* Arriba (compu) */}
      <header className="force-light sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3">
          <Link href="/" className="text-lg font-black tracking-tight">
            WAYFARER
          </Link>
          <nav className="hidden flex-1 items-center gap-1 md:flex [&>a]:whitespace-nowrap">
            {LINKS.map((l) =>
              l.primary ? (
                <Link key={l.href} href={l.href} className="btn-primary ml-2 py-2">
                  + Nuevo pedido
                </Link>
              ) : (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${active(l.href) ? "bg-stone-900 text-white" : "hover:bg-stone-100"}`}
                >
                  {l.label}
                </Link>
              ),
            )}
            <Link
              href="/telefonos/carritos"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${active("/telefonos") ? "bg-stone-900 text-white" : "hover:bg-stone-100"}`}
            >
              📱 Teléfonos
              <UnreadBadge total />
            </Link>
            <Link
              href="/carritos"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${active("/carritos") ? "bg-stone-900 text-white" : "hover:bg-stone-100"}`}
            >
              🛒 Carritos
            </Link>
            <Link
              href="/locales"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${active("/locales") ? "bg-stone-900 text-white" : "hover:bg-stone-100"}`}
            >
              🏬 Locales
            </Link>
            <Link
              href="/transferencias"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${active("/transferencias") ? "bg-stone-900 text-white" : "hover:bg-stone-100"}`}
            >
              🏦 Transferencias
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link href="/transferencias" className="text-lg md:hidden" aria-label="Transferencias sin confirmar" title="Transferencias sin confirmar">
              🏦
            </Link>
            <Link href="/locales" className="text-lg md:hidden" aria-label="Locales" title="Locales">
              🏬
            </Link>
            <Link href="/carritos" className="text-lg md:hidden" aria-label="Carritos abandonados" title="Carritos abandonados">
              🛒
            </Link>
            <Link href="/telefonos/carritos" className="relative text-lg md:hidden" aria-label="Teléfonos" title="Teléfonos">
              📱
              <span className="absolute -right-3 -top-2 scale-90">
                <UnreadBadge total />
              </span>
            </Link>
            <ThemeToggle />
            {isAdmin && (
              <Link href="/armar-objetivo" className="text-stone-500 hover:text-stone-900" title="Armar el objetivo del mes">
                📐<span className="hidden md:inline"> Armar objetivo</span>
              </Link>
            )}
            {isAdmin && (
              <Link href="/equipo" className="text-stone-500 hover:text-stone-900">
                Equipo
              </Link>
            )}
            <Link href="/archivo" className="text-stone-500 hover:text-stone-900">
              Archivo
            </Link>
            {shared ? (
              <Link href="/quien-soy" className="rounded-lg bg-stone-100 px-2.5 py-1 font-semibold hover:bg-stone-200" title="Cambiar de persona">
                {name} <span className="font-normal text-stone-500">· cambiar</span>
              </Link>
            ) : (
              <span className="hidden font-medium sm:inline">{name}</span>
            )}
            <form action="/auth/logout" method="post">
              <button className="text-stone-500 hover:text-stone-900">Salir</button>
            </form>
          </div>
        </div>
      </header>

      {/* Abajo (celu) */}
      <nav className="force-light fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-200 bg-white md:hidden">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`flex flex-col items-center gap-0.5 py-2 text-xs ${active(l.href) ? "font-bold text-stone-900" : "text-stone-500"}`}
          >
            <span className={`text-xl ${l.primary ? "flex h-9 w-9 items-center justify-center rounded-full bg-stone-900 text-white" : ""}`}>
              {l.primary ? "+" : l.icon}
            </span>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
