"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useModal } from "@/components/ModalProvider";

interface NeighborAttendance {
  id: string;
  name: string;
  property: string;
  initials: string;
  status: "present" | "absent" | "justified";
}

interface EventItem {
  id: string;
  title: string;
}

interface Justificacion {
  id: number;
  asamblea_id: number;
  vecino_id: number;
  vecino_nombre?: string;
  manzano?: string;
  lote?: string;
  asamblea_nombre?: string;
  asamblea_fecha?: string;
  motivo: string;
  descripcion: string;
  documento_url?: string;
  estado: string;
  creado_en: string;
}

export default function AttendancePage() {
  const { showAlert, showConfirm } = useModal();
  const [selectedEvent, setSelectedEvent] = useState<string>("");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"all" | "present" | "absent" | "justified">("all");
  const [isFinesModalOpen, setIsFinesModalOpen] = useState<boolean>(false);
  const [isJustificacionesModalOpen, setIsJustificacionesModalOpen] = useState<boolean>(false);
  const [previewDocModal, setPreviewDocModal] = useState<string | null>(null);
  const [attendanceList, setAttendanceList] = useState<NeighborAttendance[]>([]);
  const [justificaciones, setJustificaciones] = useState<Justificacion[]>([]);
  const [preQuorum, setPreQuorum] = useState<{
    confirmados: number;
    totalVecinos: number;
    porcentaje: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingEvents, setIsLoadingEvents] = useState<boolean>(true);
  const [isBulkSaving, setIsBulkSaving] = useState<boolean>(false);
  const [montoMultaEstatuto, setMontoMultaEstatuto] = useState<number | null>(null);

  const fetchJustificaciones = async () => {
    try {
      const res = await apiFetch("/asistencias/justificaciones");
      if (res.ok) {
        setJustificaciones(await res.json());
      }
    } catch (error) {
      console.error("Error al cargar justificaciones:", error);
    }
  };

  const fetchPreQuorum = async (asambleaId: string) => {
    if (!asambleaId) return;
    try {
      const res = await apiFetch(`/asambleas/${asambleaId}/pre-quorum`);
      if (res.ok) {
        setPreQuorum(await res.json());
      }
    } catch (error) {
      console.error("Error al cargar pre-quórum:", error);
    }
  };

  useEffect(() => {
    const fetchAsambleas = async () => {
      setIsLoadingEvents(true);
      try {
        const response = await apiFetch("/asambleas");
        if (!response.ok) throw new Error("Error al obtener las asambleas");
        const data = await response.json();

        const mappedEvents: EventItem[] = data.map((item: any) => ({
          id: String(item.id),
          title: item.nombre || `${item.tipo} - ${item.fecha}`,
        }));

        setEvents(mappedEvents);
        if (mappedEvents.length > 0) {
          setSelectedEvent(mappedEvents[0].id);
        }
      } catch (error) {
        console.error("Error al cargar las asambleas:", error);
      } finally {
        setIsLoadingEvents(false);
      }
    };

    fetchAsambleas();
    fetchJustificaciones();
    apiFetch("/estatuto/multas")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: any[]) => {
        const multa = data.find(
          (m) =>
            m.estado === "Activa" &&
            (m.codigo === "inasistencia_asamblea" ||
              String(m.causal || "").toLowerCase().includes("inasistencia"))
        );
        if (multa && Number(multa.monto) > 0) {
          setMontoMultaEstatuto(Number(multa.monto));
        }
      })
      .catch(() => null);
  }, []);

  const loadAttendanceForEvent = async (eventId: string) => {
    if (!eventId) return;
    setIsLoading(true);
    try {
      const response = await apiFetch(`/asistencias/${eventId}`);
      if (!response.ok) throw new Error("Error al obtener las asistencias");
      const data = await response.json();

      const mappedList: NeighborAttendance[] = data.map((item: any) => ({
        id: String(item.id),
        name: item.nombre,
        property: item.property,
        initials: item.nombre
          .split(" ")
          .filter(Boolean)
          .map((n: string) => n[0])
          .join("")
          .slice(0, 2)
          .toUpperCase(),
        status: item.status,
      }));
      setAttendanceList(mappedList);
    } catch (error) {
      console.error("Error al cargar la lista de asistencia:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAttendanceForEvent(selectedEvent);
    fetchPreQuorum(selectedEvent);
  }, [selectedEvent]);

  const handleResolverJustificacion = async (id: number, nuevoEstado: "Aprobada" | "Rechazada") => {
    try {
      const res = await apiFetch(`/asistencias/justificaciones/${id}/resolver`, {
        method: "PATCH",
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      if (res.ok) {
        await fetchJustificaciones();
        await loadAttendanceForEvent(selectedEvent);
      } else if (res.status !== 403) {
        await showAlert({
          type: "error",
          message: "Error al resolver la solicitud de licencia.",
        });
      }
    } catch (err) {
      console.error("Error al resolver justificación:", err);
    }
  };

  const totalRegistered = attendanceList.length;
  const presentCount = attendanceList.filter((item) => item.status === "present").length;
  const absentCount = attendanceList.filter((item) => item.status === "absent").length;
  const justifiedCount = attendanceList.filter((item) => item.status === "justified").length;
  const quorumPercentage =
    totalRegistered > 0 ? Math.round((presentCount / totalRegistered) * 100) : 0;
  const hasLegalQuorum = totalRegistered > 0 && presentCount > totalRegistered / 2;

  const handleStatusChange = async (
    id: string,
    status: "present" | "absent" | "justified"
  ) => {
    const previousList = [...attendanceList];

    setAttendanceList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );

    try {
      const response = await apiFetch("/asistencias/attendance", {
        method: "POST",
        body: JSON.stringify({
          eventId: selectedEvent,
          neighborId: id,
          status,
        }),
      });

      if (!response.ok) {
        setAttendanceList(previousList);
        if (response.status !== 403) {
          await showAlert({
            type: "error",
            message: "No se pudo actualizar el estado de asistencia. Inténtelo de nuevo.",
          });
        }
      }
    } catch (error) {
      console.error("Error al actualizar la asistencia:", error);
      setAttendanceList(previousList);
      await showAlert({
        type: "error",
        message: "Error de conexión al guardar asistencia.",
      });
    }
  };

  const handleBulkAction = async (targetStatus: "present" | "absent") => {
    if (!selectedEvent || attendanceList.length === 0) return;

    const targets =
      targetStatus === "present"
        ? attendanceList.filter((n) => n.status !== "present")
        : attendanceList.filter((n) => n.status !== "present" && n.status !== "justified");

    if (targets.length === 0) {
      await showAlert({
        type: "info",
        message:
          targetStatus === "present"
            ? "Todos los vecinos ya están marcados como Presentes."
            : "No quedan vecinos pendientes por marcar como Ausentes.",
      });
      return;
    }

    const ok = await showConfirm({
      title: targetStatus === "present" ? "Marcar todos presentes" : "Marcar restantes ausentes",
      message:
        targetStatus === "present"
          ? `¿Marcar como Presente a los ${targets.length} vecinos que aún no están presentes?`
          : `¿Marcar como Ausente a los ${targets.length} vecinos sin asistencia ni licencia?`,
      confirmText: "Confirmar",
      danger: targetStatus === "absent",
    });
    if (!ok) return;

    setIsBulkSaving(true);
    try {
      for (const n of targets) {
        const res = await apiFetch("/asistencias/attendance", {
          method: "POST",
          body: JSON.stringify({
            eventId: selectedEvent,
            neighborId: n.id,
            status: targetStatus,
          }),
        });
        if (res.status === 403) {
          await loadAttendanceForEvent(selectedEvent);
          return;
        }
      }
      await loadAttendanceForEvent(selectedEvent);
      await showAlert({
        type: "success",
        message: `Se actualizó la asistencia de ${targets.length} vecinos.`,
      });
    } finally {
      setIsBulkSaving(false);
    }
  };

  const handleGenerateFines = async () => {
    try {
      const response = await apiFetch("/asistencias/fines/generate", {
        method: "POST",
        body: JSON.stringify({ eventId: selectedEvent }),
      });

      const data = await response.json();

      if (response.ok) {
        setIsFinesModalOpen(false);
        await showAlert({
          type: "success",
          title: "Multas generadas",
          message: data.message || "Multas generadas exitosamente.",
        });
      } else if (response.status !== 403) {
        await showAlert({
          type: "error",
          message: data.error || "Hubo un error al generar las multas.",
        });
      } else {
        setIsFinesModalOpen(false);
      }
    } catch (error) {
      console.error("Error al generar multas:", error);
      await showAlert({
        type: "error",
        message: "Error de conexión al generar las multas.",
      });
    }
  };

  const filteredNeighbors = attendanceList.filter((neighbor) => {
    if (statusFilter !== "all" && neighbor.status !== statusFilter) return false;
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      neighbor.name.toLowerCase().includes(q) ||
      neighbor.property.toLowerCase().includes(q)
    );
  });

  const pendingLicenciasCount = justificaciones.filter((j) => j.estado === "Pendiente").length;

  return (
    <>
      <main className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#444653] mb-1">
              <span>Control de Eventos</span>
              <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              <span className="text-[#00288e] font-semibold">Asistencias</span>
            </div>
            <h1 className="text-3xl font-bold text-[#191c1e]">Registro de Asistencia</h1>
            <p className="text-sm md:text-base text-[#444653] mt-1">
              Toma de lista rápida por asamblea, control de quórum legal y gestión de licencias.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsJustificacionesModalOpen(true)}
              className="flex items-center gap-2 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm px-5 py-3 rounded-xl shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">medical_information</span>
              <span>Bandeja de Licencias</span>
              {pendingLicenciasCount > 0 && (
                <span className="bg-amber-400 text-amber-950 text-xs font-black px-2 py-0.5 rounded-full">
                  {pendingLicenciasCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsFinesModalOpen(true)}
              className="flex items-center gap-2 bg-[#ba1a1a] hover:bg-[#93000a] text-white font-semibold text-sm px-5 py-3 rounded-xl shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">gavel</span>
              <span>Generar Multas</span>
            </button>
          </div>
        </div>

        {/* 3 Tarjetas Resumen */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#444653]">Quórum en sala</span>
              <div className="w-10 h-10 rounded-xl bg-[#6cf8bb] text-[#005236] flex items-center justify-center">
                <span className="material-symbols-outlined">groups</span>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-bold text-[#191c1e]">
                  {presentCount} <span className="text-base font-medium text-[#444653]">/ {totalRegistered}</span>
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    hasLegalQuorum
                      ? "bg-[#DCFCE7] text-[#166534]"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {quorumPercentage}% {hasLegalQuorum ? "· Quórum legal" : "· Falta quórum"}
                </span>
              </div>
              <div className="w-full bg-[#e0e3e5] rounded-full h-2 mt-3 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    hasLegalQuorum ? "bg-[#006c49]" : "bg-[#1e40af]"
                  }`}
                  style={{ width: `${quorumPercentage}%` }}
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#444653]">Ausentes (sin licencia)</span>
              <div className="w-10 h-10 rounded-xl bg-[#ffdad6] text-[#93000a] flex items-center justify-center">
                <span className="material-symbols-outlined">person_off</span>
              </div>
            </div>
            <div className="mt-4">
              <div className="text-3xl font-bold text-[#ba1a1a]">{absentCount}</div>
              <div className="text-xs text-[#444653] mt-1 flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">gavel</span>
                <span>
                  {montoMultaEstatuto !== null
                    ? `Multa estatutaria activa: Bs. ${montoMultaEstatuto.toFixed(2)}`
                    : "Multa por inasistencia inactiva en Estatuto"}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#444653]">Licencias y Pre-Quórum</span>
              <div className="w-10 h-10 rounded-xl bg-[#dde1ff] text-[#173bab] flex items-center justify-center">
                <span className="material-symbols-outlined">how_to_reg</span>
              </div>
            </div>
            <div className="mt-4">
              <div className="text-3xl font-bold text-[#00288e]">{justifiedCount}</div>
              <div className="text-xs text-[#006c49] mt-1 flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">verified</span>
                <span>
                  {preQuorum
                    ? `Pre-Quórum Web: ${preQuorum.confirmados} confirmados (${preQuorum.porcentaje}%)`
                    : "Licencias justificadas"}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Controles + Lista de Asistencia */}
        <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-[#c4c5d5] space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex flex-col sm:flex-row gap-4 flex-1">
                <div className="flex flex-col gap-1 min-w-[240px] flex-1 max-w-md">
                  <label className="text-xs font-semibold text-[#191c1e]">
                    Asamblea seleccionada
                  </label>
                  {isLoadingEvents ? (
                    <div className="px-3 py-2 text-sm text-[#444653]">Cargando asambleas...</div>
                  ) : events.length === 0 ? (
                    <div className="px-3 py-2 text-sm text-[#ba1a1a]">
                      No hay asambleas registradas.
                    </div>
                  ) : (
                    <select
                      value={selectedEvent}
                      onChange={(e) => setSelectedEvent(e.target.value)}
                      className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none cursor-pointer"
                    >
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-col gap-1 flex-1 max-w-sm">
                  <label className="text-xs font-semibold text-[#191c1e]">Buscar vecino</label>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nombre, manzano o lote..."
                    className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
                  />
                </div>
              </div>

              {/* Acciones rápidas de pase de lista */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isBulkSaving || isLoading || attendanceList.length === 0}
                  onClick={() => handleBulkAction("present")}
                  className="px-3.5 py-2 rounded-xl border border-[#006c49] text-[#006c49] hover:bg-[#006c49] hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]">done_all</span>
                  Todos presentes
                </button>
                <button
                  type="button"
                  disabled={isBulkSaving || isLoading || attendanceList.length === 0}
                  onClick={() => handleBulkAction("absent")}
                  className="px-3.5 py-2 rounded-xl border border-[#ba1a1a]/60 text-[#ba1a1a] hover:bg-[#ba1a1a] hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]">person_off</span>
                  Restantes ausentes
                </button>
              </div>
            </div>

            {/* Pestañas de filtro rápido por estado */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: "all", label: `Todos (${totalRegistered})` },
                    { key: "present", label: `Presentes (${presentCount})` },
                    { key: "absent", label: `Ausentes (${absentCount})` },
                    { key: "justified", label: `Licencias (${justifiedCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      statusFilter === tab.key
                        ? "bg-[#1e40af] text-white shadow-xs"
                        : "bg-[#f2f4f6] text-[#444653] hover:bg-[#e6e8ea]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-medium text-[#444653]">
                Mostrando <strong className="text-[#191c1e]">{filteredNeighbors.length}</strong> de {totalRegistered} vecinos
              </span>
            </div>
          </div>

          {/* Tabla con botones segmentados de asistencia */}
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-10 text-center text-sm text-[#444653]">
                Cargando registros de asistencia...
              </div>
            ) : filteredNeighbors.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#444653]">
                No se encontraron vecinos para los filtros seleccionados.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f2f4f6] border-b border-[#c4c5d5] text-[11px] font-bold uppercase tracking-wider text-[#444653]">
                    <th className="px-5 py-3.5">Vecino / Propiedad</th>
                    <th className="px-5 py-3.5 text-right">Registrar Asistencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e0e3e5]">
                  {filteredNeighbors.map((neighbor) => (
                    <tr
                      key={neighbor.id}
                      className="hover:bg-[#f7f9fb] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                              neighbor.status === "present"
                                ? "bg-[#DCFCE7] text-[#166534]"
                                : neighbor.status === "justified"
                                ? "bg-[#dde1ff] text-[#00288e]"
                                : "bg-[#FEE2E2] text-[#ba1a1a]"
                            }`}
                          >
                            {neighbor.initials}
                          </div>
                          <div>
                            <p className="font-semibold text-sm text-[#191c1e]">
                              {neighbor.name}
                            </p>
                            <p className="text-xs text-[#444653]">
                              {neighbor.property}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center bg-[#f2f4f6] p-1 rounded-xl border border-[#c4c5d5]/70 gap-1">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(neighbor.id, "present")}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                              neighbor.status === "present"
                                ? "bg-[#006c49] text-white shadow-xs"
                                : "text-[#444653] hover:bg-white"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              check_circle
                            </span>
                            Presente
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(neighbor.id, "absent")}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                              neighbor.status === "absent"
                                ? "bg-[#ba1a1a] text-white shadow-xs"
                                : "text-[#444653] hover:bg-white"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              cancel
                            </span>
                            Ausente
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(neighbor.id, "justified")}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                              neighbor.status === "justified"
                                ? "bg-[#1e40af] text-white shadow-xs"
                                : "text-[#444653] hover:bg-white"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              medical_information
                            </span>
                            Licencia
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </main>

      {/* Modal Multas */}
      {isFinesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-8 shadow-xl">
            <div className="flex items-center gap-2 text-[#ba1a1a] mb-4">
              <span className="material-symbols-outlined text-4xl">warning</span>
              <h3 className="text-xl font-semibold">¿Generar Multas?</h3>
            </div>
            {montoMultaEstatuto !== null ? (
              <p className="text-[#444653] text-sm mb-6">
                Esta acción aplicará una multa automática de{" "}
                <strong className="text-[#ba1a1a]">
                  Bs. {montoMultaEstatuto.toFixed(2)}
                </strong>{" "}
                (según el Estatuto vigente) a todos los vecinos marcados como
                &quot;Ausente&quot; sin licencia en esta asamblea. ¿Desea continuar?
              </p>
            ) : (
              <p className="text-[#93000a] bg-[#ffdad6]/50 border border-[#ba1a1a]/30 rounded-xl p-3 text-sm mb-6">
                La multa por inasistencia a asamblea está <strong>Inactiva</strong> en el módulo{" "}
                <strong>Estatuto</strong>. Actívala primero en <em>Estatuto → Multas</em> para poder
                aplicar sanciones automáticas.
              </p>
            )}
            <div className="flex flex-col gap-2">
              <button
                onClick={handleGenerateFines}
                disabled={montoMultaEstatuto === null}
                className="w-full bg-[#ba1a1a] text-white font-semibold text-sm py-3 rounded-lg shadow-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Confirmar y Aplicar Multas
              </button>
              <button
                onClick={() => setIsFinesModalOpen(false)}
                className="w-full bg-[#e6e8ea] text-[#444653] font-semibold text-sm py-3 rounded-lg hover:bg-[#e0e3e5] transition-all cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Bandeja de Licencias / Justificaciones */}
      {isJustificacionesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#dde1ff] text-[#00288e] flex items-center justify-center font-bold">
                  <span className="material-symbols-outlined">medical_information</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">Bandeja de Licencias e Inasistencias</h3>
                  <p className="text-xs text-slate-500">Solicitudes de justificación enviadas por los vecinos</p>
                </div>
              </div>
              <button
                onClick={() => setIsJustificacionesModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {justificaciones.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <span className="material-symbols-outlined text-4xl mb-2 text-slate-300">event_available</span>
                <p className="text-sm font-medium">No hay solicitudes de justificación registradas.</p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                {justificaciones.map((j) => (
                  <div
                    key={j.id}
                    className="p-4 rounded-xl border border-slate-200 bg-[#f7f9fb] hover:border-slate-300 transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{j.vecino_nombre}</span>
                          <span className="text-xs text-slate-500 font-medium">
                            (Mz. {j.manzano || "-"} - Lote {j.lote || "-"})
                          </span>
                        </div>
                        <p className="text-xs text-[#00288e] font-semibold mt-0.5">
                          Asamblea: {j.asamblea_nombre} {j.asamblea_fecha ? `• ${j.asamblea_fecha}` : ""}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full w-fit ${
                          j.estado === "Aprobada"
                            ? "bg-[#DCFCE7] text-[#166534]"
                            : j.estado === "Rechazada"
                            ? "bg-[#FEE2E2] text-[#ba1a1a]"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {j.estado}
                      </span>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-slate-200 text-xs text-slate-700 space-y-1">
                      <p>
                        <strong className="text-slate-900">Motivo:</strong> {j.motivo}
                      </p>
                      <p>
                        <strong className="text-slate-900">Explicación:</strong> {j.descripcion || "Sin descripción adicional"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {j.documento_url ? (
                        <button
                          type="button"
                          onClick={() => setPreviewDocModal(j.documento_url || null)}
                          className="flex items-center gap-1.5 text-xs font-semibold text-[#00288e] hover:underline cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-sm">attachment</span>
                          Ver Documento de Respaldo
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Sin archivo adjunto</span>
                      )}

                      {j.estado === "Pendiente" && (
                        <div className="flex items-center gap-2 ml-auto">
                          <button
                            onClick={() => handleResolverJustificacion(j.id, "Rechazada")}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#ba1a1a] border border-[#ba1a1a]/40 hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                          >
                            Rechazar
                          </button>
                          <button
                            onClick={() => handleResolverJustificacion(j.id, "Aprobada")}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#006c49] hover:brightness-110 shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-xs">check</span>
                            Aprobar Licencia
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setIsJustificacionesModalOpen(false)}
                className="px-5 py-2 rounded-xl text-sm font-semibold text-slate-600 border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Preview Documento */}
      {previewDocModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
            <div className="flex justify-between items-center mb-4">
              <h4 className="font-bold text-sm text-slate-900">Respaldo de Justificación</h4>
              <button
                onClick={() => setPreviewDocModal(null)}
                className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="border border-slate-200 rounded-xl p-2 bg-slate-50 flex items-center justify-center max-h-96 overflow-auto">
              <img
                src={previewDocModal}
                alt="Documento de justificación"
                className="max-h-80 w-auto object-contain rounded-lg shadow-sm"
              />
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setPreviewDocModal(null)}
                className="px-4 py-1.5 bg-[#00288e] text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Cerrar Vista Previa
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
