"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const input =
  "w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

export default function RegistroPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    dni: "",
    nombre: "",
    apellido: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function set(campo: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [campo]: e.target.value });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "No se pudo crear la cuenta.");
      return;
    }
    router.push("/reservar");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-bold text-stone-900">Crear cuenta</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label className="mb-1 block text-sm text-stone-600">DNI</label>
          <input
            className={input}
            inputMode="numeric"
            placeholder="30123456"
            value={form.dni}
            onChange={set("dni")}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm text-stone-600">Nombre</label>
            <input className={input} value={form.nombre} onChange={set("nombre")} required />
          </div>
          <div>
            <label className="mb-1 block text-sm text-stone-600">Apellido</label>
            <input className={input} value={form.apellido} onChange={set("apellido")} required />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm text-stone-600">Email</label>
          <input type="email" className={input} value={form.email} onChange={set("email")} required />
        </div>
        <div>
          <label className="mb-1 block text-sm text-stone-600">Contrasena</label>
          <input type="password" className={input} value={form.password} onChange={set("password")} required />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {loading ? "Creando..." : "Crear cuenta"}
        </button>
      </form>
      <p className="mt-4 text-sm text-stone-600">
        Ya tenes cuenta?{" "}
        <Link href="/login" className="text-brand-600 hover:underline">
          Ingresa
        </Link>
      </p>
    </div>
  );
}
