"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Me = { nombre: string; role: string } | null;

export function SiteHeader() {
  const [user, setUser] = useState<Me>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .catch(() => {});
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="font-semibold text-brand-700">
          Serenata de Cafayate
        </Link>
        <nav className="flex items-center gap-4 text-sm text-stone-600">
          <Link href="/reservar" className="hover:text-brand-600">
            Entradas
          </Link>
          {user && (
            <Link href="/mis-entradas" className="hover:text-brand-600">
              Mis entradas
            </Link>
          )}
          <Link href="/validar" className="hover:text-brand-600">
            Validar
          </Link>
          {user?.role === "admin" && (
            <Link href="/admin" className="hover:text-brand-600">
              Admin
            </Link>
          )}
          {user ? (
            <button
              onClick={logout}
              className="text-stone-500 hover:text-brand-600"
            >
              Salir ({user.nombre})
            </button>
          ) : (
            <Link
              href="/login"
              className="rounded-md bg-brand-600 px-3 py-1.5 text-white hover:bg-brand-700"
            >
              Ingresar
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
