"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";

interface Solicitud {
  id: number;
  nombre: string;
  ci: string;
  telefono: string | null;
  manzano: string;
  lote: string;
  estado: "Pendiente" | "Aprobada" | "Rechazada";
  motivo_rechazo: string | null;
  vecino_id: number | null;
  revisado_por_nombre?: string | null;
  revisado_en?: string | null;
  creado_en: string;
}

const ESTADOS = ["Pendiente", "Aprobada", "Rechazada", "Todas"] as const;

export default function SolicitudesPage() {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [estadoFiltro, setEstadoFiltro] = useState<string>("Pendiente");
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal de rechazo
  const [rejectTarget, setRejectTarget] = useState<Solicitud | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchSolicitudes = async (estado: string) => {
    try {
      setLoading(true);
      const query = estado && estado !== "Todas" ? `?estado=${encodeURIComponent(estado)}` : "";
      const res = await apiFetch(`/solicitudes${query}`);
      if (res.ok) {
        const data = await res.json();
        setSolicitudes(data.data || []);
      }
    } catch (err) {
      console.error("Error al cargar solicitudes:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSolicitudes(estadoFiltro);
  }, [estadoFiltro]);

  const handleAprobar = async (sol: Solicitud) => {
    setProcessingId(sol.id);
    try {
      const res = await apiFetch(`/solicitudes/${sol.id}/aprobar`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || `Solicitud de ${sol.nombre} aprobada.`);
        window.dispatchEvent(new Event("solicitudes-updated"));
        await fetchSolicitudes(estadoFiltro);
      } else {
        alert(data.message || "No se pudo aprobar la solicitud.");
      }
    } catch {
      alert("Error de conexión al aprobar solicitud.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleRechazar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    try {
      const res = await apiFetch(`/solicitudes/${rejectTarget.id}/rechazar`, {
        method: "PATCH",
        body: JSON.stringify({ motivo_rechazo: motivoRechazo }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Solicitud de ${rejectTarget.nombre} rechazada.`);
        setRejectTarget(null);
        setMotivoRechazo("");
        window.dispatchEvent(new Event("solicitudes-updated"));
        await fetchSolicitudes(estadoFiltro);
      } else {
        alert(data.message || "No se pudo rechazar la solicitud.");
      }
    } catch {
      alert("Error de conexión al rechazar solicitud.");
    } finally {
      setProcessingId(null);
    }
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleDateString("es-BO", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#006c49] text-white px-5 py-3 rounded-xl shadow-lg flex items-center gap-2 text-sm font-semibold">
          <span className="material-symbols-outlined text-[20px]">check_circle</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#191c1e] tracking-tight">
            Solicitudes de Registro
          </h1>
          <p className="text-sm text-[#444653] mt-1">
            Revisa y valida las cuentas solicitadas por vecinos de la OTB antes de darles acceso al portal.
          </p>
        </div>
      </header>

      {/* Filtros por estado */}
      <div className="flex flex-wrap items-center gap-2">
        {ESTADOS.map((estado) => (
          <button
            key={estado}
            type="button"
            onClick={() => setEstadoFiltro(estado)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              estadoFiltro === estado
                ? "bg-[#1e40af] text-white shadow-xs"
                : "bg-white border border-[#c4c5d5] text-[#444653] hover:bg-[#f2f4f6]"
            }`}
          >
            {estado}
          </button>
        ))}
      </div>

      {/* Tabla / Lista */}
      <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#444653]">
            Cargando solicitudes...
          </div>
        ) : solicitudes.length === 0 ? (
          <div className="p-12 text-center">
            <span className="material-symbols-outlined text-4xl text-[#757684] mb-2">
              mark_email_read
            </span>
            <p className="text-base font-semibold text-[#191c1e]">
              No hay solicitudes en estado &quot;{estadoFiltro}&quot;
            </p>
            <p className="text-xs text-[#444653] mt-1">
              Cuando un vecino envíe una solicitud desde el formulario de registro, aparecerá aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f2f4f6] border-b border-[#c4c5d5] text-[11px] font-bold uppercase tracking-wider text-[#444653]">
                  <th className="py-3.5 px-5">Vecino</th>
                  <th className="py-3.5 px-4">CI</th>
                  <th className="py-3.5 px-4">Ubicación</th>
                  <th className="py-3.5 px-4">Teléfono</th>
                  <th className="py-3.5 px-4">Fecha</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e0e3e5] text-sm">
                {solicitudes.map((sol) => (
                  <tr key={sol.id} className="hover:bg-[#f7f9fb] transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#191c1e]">
                      {sol.nombre}
                      {sol.motivo_rechazo && (
                        <p className="text-xs font-normal text-[#ba1a1a] mt-0.5">
                          Motivo: {sol.motivo_rechazo}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#444653]">{sol.ci}</td>
                    <td className="py-3.5 px-4 text-[#444653]">
                      Mz. {sol.manzano} · Lote {sol.lote}
                    </td>
                    <td className="py-3.5 px-4 text-[#444653]">{sol.telefono || "-"}</td>
                    <td className="py-3.5 px-4 text-[#444653]">{formatDate(sol.creado_en)}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          sol.estado === "Pendiente"
                            ? "bg-amber-100 text-amber-800"
                            : sol.estado === "Aprobada"
                            ? "bg-[#6cf8bb]/50 text-[#005236]"
                            : "bg-[#ffdad6] text-[#93000a]"
                        }`}
                      >
                        {sol.estado}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      {sol.estado === "Pendiente" ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={processingId === sol.id}
                            onClick={() => handleAprobar(sol)}
                            className="px-3 py-1.5 bg-[#006c49] hover:bg-[#005236] text-white rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Aprobar
                          </button>
                          <button
                            type="button"
                            disabled={processingId === sol.id}
                            onClick={() => {
                              setRejectTarget(sol);
                              setMotivoRechazo("");
                            }}
                            className="px-3 py-1.5 bg-white border border-[#ba1a1a] text-[#ba1a1a] hover:bg-red-50 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Rechazar
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#757684]">
                          {sol.revisado_por_nombre ? `Por ${sol.revisado_por_nombre}` : "Revisada"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Rechazar Solicitud */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#191c1e]">
                Rechazar solicitud
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleRechazar} className="p-6 space-y-4">
              <p className="text-sm text-[#444653]">
                Vas a rechazar la solicitud de{" "}
                <strong className="text-[#191c1e]">{rejectTarget.nombre}</strong> (CI{" "}
                {rejectTarget.ci}).
              </p>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Motivo del rechazo
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Ej: Los datos de manzano/lote no coinciden con el padrón de la OTB."
                  value={motivoRechazo}
                  onChange={(e) => setMotivoRechazo(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#c4c5d5] rounded-xl text-sm bg-white focus:border-[#00288e] outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 border border-[#c4c5d5] text-[#444653] rounded-xl text-sm font-semibold hover:bg-[#f2f4f6] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={processingId === rejectTarget.id}
                  className="px-5 py-2 bg-[#ba1a1a] hover:bg-[#93000a] text-white rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {processingId === rejectTarget.id ? "Rechazando..." : "Confirmar rechazo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
