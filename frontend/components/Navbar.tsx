"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

const mobileNavItems = [
  { href: "/dashboard",   label: "Inicio",       icon: "home" },
  { href: "/vecinos",     label: "Vecinos",      icon: "person" },
  { href: "/solicitudes", label: "Solicitudes",  icon: "person_add" },
  { href: "/pagos",       label: "Pagos",        icon: "receipt_long" },
  { href: "/egresos",     label: "Egresos",      icon: "trending_down" },
  { href: "/estatuto",    label: "Estatuto",     icon: "gavel" },
  { href: "/comunicados", label: "Avisos",       icon: "campaign" },
  { href: "/asambleas",   label: "Asambleas",    icon: "event" },
  { href: "/asistencias", label: "Asistencias",  icon: "how_to_reg" },
  { href: "/tareas",               label: "Trabajos",     icon: "construction" },
  { href: "/reportes",             label: "Reportes",     icon: "assessment" },
  { href: "/configuracion/cargos", label: "Cargos",       icon: "admin_panel_settings" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const loadPending = async () => {
      try {
        const res = await apiFetch("/solicitudes?estado=Pendiente");
        if (res.ok) {
          const data = await res.json();
          setPendingCount(Array.isArray(data.data) ? data.data.length : 0);
        }
      } catch {
        // Silenciar si no aplica
      }
    };
    loadPending();
    window.addEventListener("solicitudes-updated", loadPending);
    return () => window.removeEventListener("solicitudes-updated", loadPending);
  }, [pathname]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/login");
  };

  return (
    <>
      {/* Top Bar (all screen sizes) */}
      <header className="bg-white w-full sticky top-0 z-50 shadow-sm border-b border-[#c4c5d5]">
        <div className="flex justify-between items-center px-6 py-3 max-w-[1280px] mx-auto">
          <div className="flex items-center gap-4">
            <span className="text-xl font-bold text-[#00288e]">
              Comunidad Gestión
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/solicitudes"
              className="relative p-2 rounded-full hover:bg-slate-100 transition-colors"
              title="Solicitudes de registro pendientes"
            >
              <span className="material-symbols-outlined text-[#444653]">
                notifications
              </span>
              {pendingCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#ba1a1a] text-white text-[10px] font-bold flex items-center justify-center">
                  {pendingCount}
                </span>
              )}
            </Link>
            <button
              onClick={handleLogout}
              className="p-2 rounded-full hover:bg-red-50 transition-colors"
              title="Cerrar sesión"
            >
              <span className="material-symbols-outlined text-[#444653]">
                account_circle
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Bottom Navigation Bar (mobile only) */}
      <nav className="fixed bottom-0 w-full lg:hidden z-50 bg-white border-t border-[#c4c5d5] shadow-lg flex justify-around items-center h-16 px-1">
        {mobileNavItems.map(({ href, label, icon }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center justify-center transition-transform active:scale-90 px-1 ${
                isActive
                  ? "text-[#00288e]"
                  : "text-[#444653]"
              }`}
            >
              <span
                className={`material-symbols-outlined ${isActive ? "bg-[#dde1ff] rounded-full px-3 py-0.5" : ""}`}
                style={isActive ? { fontVariationSettings: '"FILL" 1' } : {}}
              >
                {icon}
              </span>
              <span className="text-[9px] font-medium">{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
