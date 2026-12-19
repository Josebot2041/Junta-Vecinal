"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";

interface TareaVecino {
  id: number;
  titulo: string;
  descripcion: string;
  lugar: string;
  fecha_limite: string;
  asamblea_nombre?: string | null;
  estado: "Pendiente" | "Cumplida" | "Incumplida";
  cumplido_en?: string | null;
}

export default function VecinoTareasPage() {
  const [nombreVecino, setNombreVecino] = useState("Vecino");
  const [tareas, setTareas] = useState<TareaVecino[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [selectedTask, setSelectedTask] = useState<TareaVecino | null>(null);

  const fetchTareas = async () => {
    try {
      setLoading(true);
      const userStr = localStorage.getItem("user");
      if (userStr) {
        try {
          const parsed = JSON.parse(userStr);
          if (parsed?.nombre) setNombreVecino(parsed.nombre);
        } catch {
          // ignore
        }
      }

      const res = await apiFetch("/tareas");
      if (res.ok) {
        setTareas(await res.json());
      }
    } catch (err) {
      console.error("Error al cargar mis tareas:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTareas();
  }, []);

  const tareasFiltradas = tareas.filter((t) => {
    const q = busqueda.toLowerCase();
    return (
      !q ||
      t.titulo.toLowerCase().includes(q) ||
      (t.lugar || "").toLowerCase().includes(q) ||
      (t.descripcion || "").toLowerCase().includes(q)
    );
  });

  const pendientes = tareasFiltradas.filter((t) => t.estado === "Pendiente");
  const historial = tareasFiltradas.filter((t) => t.estado !== "Pendiente");

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 space-y-8">
      {/* Page Header: Saludo y Contador */}
      <section className="bg-white rounded-2xl p-6 border border-[#c4c5d5] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#00288e] font-semibold text-sm">
            <span className="material-symbols-outlined">waving_hand</span>
            <span>Portal del Vecino · OTB Cochabamba</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#191c1e]">
            Hola, {nombreVecino}
          </h1>
          <p className="text-sm md:text-base text-[#444653]">
            Consulta tus tareas comunitarias asignadas, fechas límite y el historial de participación en tu barrio.
          </p>
        </div>

        <div className="bg-[#dde1ff] rounded-2xl px-5 py-4 flex items-center gap-4 shrink-0 border border-[#c4c5d5]">
          <div className="w-12 h-12 rounded-full bg-[#1e40af] text-white flex items-center justify-center font-bold text-xl">
            {pendientes.length}
          </div>
          <div>
            <p className="text-base font-bold text-[#001453]">
              {pendientes.length} {pendientes.length === 1 ? "tarea pendiente" : "tareas pendientes"}
            </p>
            <p className="text-xs text-[#173bab]">
              {pendientes[0] ? `Próxima entrega: ${pendientes[0].fecha_limite}` : "Estás al día"}
            </p>
          </div>
        </div>
      </section>

      {/* Buscador */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#444653] text-[20px]">
            search
          </span>
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar tarea o lugar..."
            className="w-full pl-10 pr-4 py-2 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-10 border border-[#c4c5d5] text-center text-sm text-[#444653]">
          Cargando tus tareas comunitarias...
        </div>
      ) : tareasFiltradas.length === 0 ? (
        <section className="bg-white rounded-2xl p-12 border border-[#c4c5d5] shadow-sm flex flex-col items-center text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#dde1ff] flex items-center justify-center text-[#00288e]">
            <span className="material-symbols-outlined text-3xl">task_alt</span>
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="text-lg font-bold text-[#191c1e]">No tienes tareas asignadas</h3>
            <p className="text-sm text-[#444653]">
              ¡Excelente! Estás al día con tus responsabilidades comunitarias. Cuando la directiva de tu OTB programe una nueva actividad, aparecerá aquí.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchTareas}
            className="px-5 py-2.5 bg-[#1e40af] text-white rounded-xl font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#00288e] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">refresh</span>
            <span>Actualizar lista</span>
          </button>
        </section>
      ) : (
        <>
          {/* Sección Pendientes */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#00288e]">pending_actions</span>
                <h2 className="text-xl font-bold text-[#191c1e]">Pendientes</h2>
              </div>
              <span className="text-sm font-semibold text-[#444653]">
                {pendientes.length} {pendientes.length === 1 ? "activa" : "activas"}
              </span>
            </div>

            {pendientes.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 border border-[#c4c5d5] text-sm text-[#444653]">
                No tienes tareas pendientes en este momento.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {pendientes.map((t) => (
                  <article
                    key={t.id}
                    className="bg-white rounded-2xl p-6 border border-[#c4c5d5] shadow-sm flex flex-col justify-between gap-4 hover:border-[#1e40af] transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-bold text-[#191c1e]">{t.titulo}</h3>
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ffdad7] text-[#930013] text-xs font-semibold shrink-0">
                          <span className="material-symbols-outlined text-sm">schedule</span>
                          Pendiente
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#444653]">
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[#00288e] text-base">
                            location_on
                          </span>
                          {t.lugar || "Por definir"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[#00288e] text-base">
                            calendar_today
                          </span>
                          Límite: {t.fecha_limite}
                        </span>
                      </div>

                      <p className="text-sm text-[#444653] line-clamp-3">
                        {t.descripcion || "Sin descripción adicional."}
                      </p>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setSelectedTask(t)}
                        className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <span>Ver detalle</span>
                        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Sección Historial */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#00288e]">history</span>
                <h2 className="text-xl font-bold text-[#191c1e]">Historial</h2>
              </div>
              <span className="text-sm font-semibold text-[#444653]">
                {historial.length} registradas
              </span>
            </div>

            {historial.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 border border-[#c4c5d5] text-sm text-[#444653]">
                Aún no tienes tareas completadas o vencidas en tu historial.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {historial.map((t) => (
                  <article
                    key={t.id}
                    className="bg-white rounded-2xl p-6 border border-[#c4c5d5] shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-bold text-[#191c1e]">{t.titulo}</h3>
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
                            t.estado === "Cumplida"
                              ? "bg-[#6cf8bb] text-[#005236]"
                              : "bg-[#ffdad6] text-[#93000a]"
                          }`}
                        >
                          <span className="material-symbols-outlined text-sm">
                            {t.estado === "Cumplida" ? "check_circle" : "cancel"}
                          </span>
                          {t.estado}
                        </span>
                      </div>
                      <p className="text-sm text-[#444653] line-clamp-3">
                        {t.descripcion || "Sin descripción adicional."}
                      </p>
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-xs text-[#444653]">Fecha límite: {t.fecha_limite}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedTask(t)}
                        className="px-4 py-2 bg-white border border-[#1e40af] text-[#1e40af] rounded-xl font-semibold text-sm hover:bg-[#dde1ff]/40 transition-colors cursor-pointer"
                      >
                        Ver detalle
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Modal Detalle de Tarea */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2d3133]/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-[#c4c5d5] space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-lg font-bold text-[#191c1e]">{selectedTask.titulo}</h3>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="p-1 rounded-full text-[#444653] hover:bg-[#eceef0] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    selectedTask.estado === "Cumplida"
                      ? "bg-[#6cf8bb] text-[#005236]"
                      : selectedTask.estado === "Incumplida"
                      ? "bg-[#ffdad6] text-[#93000a]"
                      : "bg-[#ffdad7] text-[#930013]"
                  }`}
                >
                  {selectedTask.estado}
                </span>
                <span className="text-sm font-semibold text-[#444653]">
                  Fecha límite: {selectedTask.fecha_limite}
                </span>
              </div>

              <p className="text-sm font-semibold text-[#00288e] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">location_on</span>
                <span>{selectedTask.lugar || "Por definir"}</span>
              </p>

              {selectedTask.asamblea_nombre && (
                <p className="text-xs text-[#444653]">
                  Asamblea vinculada: <strong>{selectedTask.asamblea_nombre}</strong>
                </p>
              )}

              <p className="text-sm text-[#444653] leading-relaxed">
                {selectedTask.descripcion || "Sin descripción adicional."}
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="px-5 py-2.5 bg-[#1e40af] text-white rounded-xl font-semibold text-sm hover:bg-[#00288e] transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
