"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useModal } from "@/components/ModalProvider";

interface Asignacion {
  vecino_id: number;
  nombre: string;
  manzano?: string;
  lote?: string;
  estado: "Pendiente" | "Cumplida" | "Incumplida";
  cumplido_en?: string | null;
}

interface Tarea {
  id: number;
  titulo: string;
  descripcion: string;
  lugar: string;
  fecha_limite: string;
  asamblea_id?: number | null;
  asamblea_nombre?: string | null;
  estado: "Pendiente" | "Cumplida" | "Incumplida";
  asignaciones: Asignacion[];
}

interface VecinoOption {
  id: number;
  nombre: string;
  manzano?: string;
  lote?: string;
}

interface AsambleaOption {
  id: number;
  nombre: string;
  fecha: string;
}

export default function AdminTareasPage() {
  const { showConfirm } = useModal();
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [vecinos, setVecinos] = useState<VecinoOption[]>([]);
  const [asambleas, setAsambleas] = useState<AsambleaOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [filtroEstado, setFiltroEstado] = useState<string>("Todos");
  const [filtroFecha, setFiltroFecha] = useState<string>("");
  const [busqueda, setBusqueda] = useState<string>("");

  // Drawer lateral (+ Nueva tarea / Editar)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTarea, setEditingTarea] = useState<Tarea | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    titulo: "",
    descripcion: "",
    lugar: "",
    fecha_limite: new Date().toISOString().split("T")[0],
    asamblea_id: "",
    vecino_ids: [] as number[],
  });

  // Modal de detalle y seguimiento individual de responsables
  const [detailTarea, setDetailTarea] = useState<Tarea | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [resT, resV, resA] = await Promise.all([
        apiFetch("/tareas"),
        apiFetch("/vecinos"),
        apiFetch("/asambleas"),
      ]);
      if (resT.ok) {
        const dataT: Tarea[] = await resT.json();
        setTareas(dataT);
        if (detailTarea) {
          const updated = dataT.find((x) => x.id === detailTarea.id) || null;
          setDetailTarea(updated);
        }
      }
      if (resV.ok) setVecinos(await resV.json());
      if (resA.ok) setAsambleas(await resA.json());
    } catch (err) {
      console.error("Error al cargar trabajos comunitarios:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openCreateDrawer = () => {
    setEditingTarea(null);
    setFormData({
      titulo: "",
      descripcion: "",
      lugar: "",
      fecha_limite: new Date().toISOString().split("T")[0],
      asamblea_id: "",
      vecino_ids: [],
    });
    setDrawerOpen(true);
  };

  const toggleVecinoSelection = (id: number) => {
    setFormData((prev) => ({
      ...prev,
      vecino_ids: prev.vecino_ids.includes(id)
        ? prev.vecino_ids.filter((v) => v !== id)
        : [...prev.vecino_ids, id],
    }));
  };

  const handleSaveTarea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.titulo.trim() || !formData.fecha_limite) {
      alert("El título y la fecha límite son obligatorios.");
      return;
    }
    setSaving(true);
    try {
      const endpoint = editingTarea ? `/tareas/${editingTarea.id}` : "/tareas";
      const method = editingTarea ? "PUT" : "POST";

      const res = await apiFetch(endpoint, {
        method,
        body: JSON.stringify({
          ...formData,
          asamblea_id: formData.asamblea_id ? Number(formData.asamblea_id) : null,
        }),
      });
      if (res.ok) {
        setDrawerOpen(false);
        showToast(editingTarea ? "Tarea actualizada con éxito." : "Trabajo comunitario programado.");
        await fetchData();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Error al guardar la tarea.");
      }
    } catch {
      alert("Error de conexión con el servidor.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTarea = async (t: Tarea) => {
    const ok = await showConfirm({
      title: "Eliminar tarea",
      message: `¿Eliminar la tarea "${t.titulo}"?`,
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/tareas/${t.id}`, { method: "DELETE" });
      if (res.ok) {
        setTareas((prev) => prev.filter((item) => item.id !== t.id));
        if (detailTarea?.id === t.id) setDetailTarea(null);
        showToast("Tarea eliminada.");
      }
    } catch (err) {
      console.error("Error al eliminar tarea:", err);
    }
  };

  const handleCambiarEstadoAsignacion = async (
    tareaId: number,
    vecinoId: number,
    estado: "Pendiente" | "Cumplida" | "Incumplida"
  ) => {
    try {
      const res = await apiFetch(`/tareas/${tareaId}/asignaciones/${vecinoId}`, {
        method: "PATCH",
        body: JSON.stringify({ estado }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(data.message || `Estado actualizado a ${estado}`);
        await fetchData();
      } else {
        alert(data.error || "No se pudo actualizar el estado.");
      }
    } catch {
      alert("Error de conexión al actualizar estado.");
    }
  };

  // Marca todos los responsables pendientes como Cumplida
  const handleMarcarTareaCumplida = async (t: Tarea) => {
    if (t.asignaciones.length === 0) return;
    const ok = await showConfirm({
      title: "Confirmar cumplimiento",
      message: `¿Marcar como Cumplida para los ${t.asignaciones.length} responsables de "${t.titulo}"?`,
      confirmText: "Marcar cumplida",
    });
    if (!ok) return;
    for (const a of t.asignaciones) {
      if (a.estado !== "Cumplida") {
        await apiFetch(`/tareas/${t.id}/asignaciones/${a.vecino_id}`, {
          method: "PATCH",
          body: JSON.stringify({ estado: "Cumplida" }),
        });
      }
    }
    showToast("Tarea marcada como cumplida.");
    await fetchData();
  };

  const tareasFiltradas = tareas.filter((t) => {
    const matchEstado = filtroEstado === "Todos" || t.estado === filtroEstado;
    const matchFecha = !filtroFecha || t.fecha_limite === filtroFecha;
    const q = busqueda.toLowerCase();
    const matchSearch =
      !q ||
      t.titulo.toLowerCase().includes(q) ||
      (t.lugar || "").toLowerCase().includes(q) ||
      t.asignaciones.some((a) => a.nombre.toLowerCase().includes(q));
    return matchEstado && matchFecha && matchSearch;
  });

  const getInitials = (nombre: string) =>
    nombre
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  const getEstadoBadge = (estado: string) => {
    if (estado === "Cumplida") return "bg-[#6cf8bb] text-[#005236]";
    if (estado === "Incumplida") return "bg-[#ffdad6] text-[#93000a]";
    return "bg-[#ffdad7] text-[#930013]";
  };

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 space-y-6">
      {toastMsg && (
        <div className="fixed top-20 right-6 z-[150] bg-[#00288e] text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2 text-xs font-semibold">
          <span className="material-symbols-outlined text-base">check_circle</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#191c1e]">Trabajos comunitarios</h1>
          <p className="text-sm md:text-base text-[#444653] mt-1">
            Organización y seguimiento de labores vecinales de la OTB
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateDrawer}
          className="px-6 py-3 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Nueva tarea</span>
        </button>
      </div>

      {/* Filter Bar */}
      <section className="bg-white border border-[#c4c5d5] rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-[#444653] mr-1">Estado:</span>
          {["Todos", "Pendiente", "Cumplida", "Incumplida"].map((est) => (
            <button
              key={est}
              type="button"
              onClick={() => setFiltroEstado(est)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                filtroEstado === est
                  ? "bg-[#dde1ff] text-[#00288e]"
                  : "bg-[#f2f4f6] text-[#444653] hover:bg-[#eceef0]"
              }`}
            >
              {est}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#444653] text-[18px]">
              search
            </span>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar vecino, tarea o lugar..."
              className="pl-9 pr-3 py-1.5 bg-[#f2f4f6] border border-[#c4c5d5] rounded-lg text-sm outline-none focus:border-[#00288e] w-full sm:w-60"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-[#444653] shrink-0" htmlFor="date-filter">
              Fecha límite:
            </label>
            <input
              id="date-filter"
              type="date"
              value={filtroFecha}
              onChange={(e) => setFiltroFecha(e.target.value)}
              className="border border-[#c4c5d5] rounded-lg px-2.5 py-1.5 text-xs text-[#191c1e] bg-white focus:border-[#00288e] outline-none"
            />
            {filtroFecha && (
              <button
                type="button"
                onClick={() => setFiltroFecha("")}
                className="text-xs text-[#00288e] font-semibold hover:underline cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Table / Empty / Loading */}
      <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-[#444653]">
            Cargando trabajos comunitarios...
          </div>
        ) : tareasFiltradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-14 px-4 max-w-md mx-auto space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#dde1ff] flex items-center justify-center text-[#00288e]">
              <span className="material-symbols-outlined text-3xl">assignment_add</span>
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-[#191c1e]">No hay trabajos comunitarios</h3>
              <p className="text-sm text-[#444653]">
                Aún no se han programado tareas para este periodo o no existen coincidencias con los filtros aplicados.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateDrawer}
              className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl cursor-pointer"
            >
              + Nueva tarea
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5]">
                <tr>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                    Tarea
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                    Lugar
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                    Responsables
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                    Fecha límite
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                    Estado
                  </th>
                  <th className="py-3.5 px-5 text-xs font-semibold text-[#444653] uppercase tracking-wider text-right">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c4c5d5]/60">
                {tareasFiltradas.map((t) => (
                  <tr key={t.id} className="hover:bg-[#f2f4f6]/70 transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-semibold text-sm text-[#191c1e]">{t.titulo}</p>
                      {t.asamblea_nombre && (
                        <p className="text-[11px] text-[#00288e] font-medium mt-0.5">
                          Vinculada: {t.asamblea_nombre}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-5 text-sm text-[#444653]">{t.lugar || "-"}</td>
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex -space-x-2">
                          {t.asignaciones.slice(0, 2).map((a) => (
                            <span
                              key={a.vecino_id}
                              title={a.nombre}
                              className="w-8 h-8 rounded-full bg-[#dde1ff] text-[#00288e] text-[11px] font-bold flex items-center justify-center border-2 border-white"
                            >
                              {getInitials(a.nombre)}
                            </span>
                          ))}
                          {t.asignaciones.length > 2 && (
                            <span className="w-8 h-8 rounded-full bg-[#e6e8ea] text-[#444653] text-[11px] font-bold flex items-center justify-center border-2 border-white">
                              +{t.asignaciones.length - 2}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[#444653]">
                          {t.asignaciones.length} {t.asignaciones.length === 1 ? "vecino" : "vecinos"}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-5 text-sm text-[#444653] whitespace-nowrap">
                      {t.fecha_limite}
                    </td>
                    <td className="py-4 px-5">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getEstadoBadge(
                          t.estado
                        )}`}
                      >
                        {t.estado}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailTarea(t)}
                          title="Ver responsables y marcar cumplimiento"
                          className="p-2 rounded-lg text-[#444653] hover:bg-[#e6e8ea] hover:text-[#00288e] transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[20px]">visibility</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarcarTareaCumplida(t)}
                          title="Marcar toda la tarea como cumplida"
                          className={`p-2 rounded-lg transition-colors cursor-pointer ${
                            t.estado === "Cumplida"
                              ? "text-[#00714d] bg-[#6cf8bb]/50"
                              : "text-[#444653] hover:bg-[#6cf8bb] hover:text-[#005236]"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[20px]">check_circle</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTarea(t)}
                          title="Eliminar"
                          className="p-2 rounded-lg text-[#444653] hover:bg-[#ffdad6] hover:text-[#93000a] transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[20px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Drawer Lateral: + Nueva tarea */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <aside className="h-screen w-full sm:w-[420px] bg-white border-l border-[#c4c5d5] shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#191c1e]">
                {editingTarea ? "Editar tarea" : "+ Nueva tarea"}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form id="new-task-form" onSubmit={handleSaveTarea} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Título de la tarea *
                </label>
                <input
                  type="text"
                  required
                  value={formData.titulo}
                  onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
                  placeholder="Ej. Mantenimiento de áreas verdes"
                  className="w-full border border-[#c4c5d5] rounded-xl px-3.5 py-2 text-sm focus:border-[#00288e] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Descripción
                </label>
                <textarea
                  rows={3}
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  placeholder="Detalle de materiales, herramientas o instrucciones..."
                  className="w-full border border-[#c4c5d5] rounded-xl px-3.5 py-2 text-sm focus:border-[#00288e] outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">Lugar</label>
                <input
                  type="text"
                  value={formData.lugar}
                  onChange={(e) => setFormData({ ...formData, lugar: e.target.value })}
                  placeholder="Ej. Plaza Central OTB"
                  className="w-full border border-[#c4c5d5] rounded-xl px-3.5 py-2 text-sm focus:border-[#00288e] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Fecha límite *
                </label>
                <input
                  type="date"
                  required
                  value={formData.fecha_limite}
                  onChange={(e) => setFormData({ ...formData, fecha_limite: e.target.value })}
                  className="w-full border border-[#c4c5d5] rounded-xl px-3.5 py-2 text-sm focus:border-[#00288e] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Vecinos responsables ({formData.vecino_ids.length} seleccionados)
                </label>
                <div className="border border-[#c4c5d5] rounded-xl p-2 space-y-1 max-h-44 overflow-y-auto bg-[#f7f9fb]">
                  {vecinos.map((v) => (
                    <label
                      key={v.id}
                      className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white cursor-pointer text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={formData.vecino_ids.includes(v.id)}
                        onChange={() => toggleVecinoSelection(v.id)}
                        className="rounded border-[#c4c5d5] text-[#1e40af]"
                      />
                      <span className="text-[#191c1e] font-medium">
                        {v.nombre}{" "}
                        <span className="text-xs text-[#757684]">
                          (Mz. {v.manzano || "-"} Lote {v.lote || "-"})
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Vincular a una asamblea (opcional)
                </label>
                <select
                  value={formData.asamblea_id}
                  onChange={(e) => setFormData({ ...formData, asamblea_id: e.target.value })}
                  className="w-full border border-[#c4c5d5] rounded-xl px-3.5 py-2 text-sm focus:border-[#00288e] outline-none bg-white"
                >
                  <option value="">Sin vinculación</option>
                  {asambleas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre} ({a.fecha})
                    </option>
                  ))}
                </select>
              </div>
            </form>

            <div className="p-5 border-t border-[#c4c5d5] bg-[#f2f4f6] flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex-1 py-2.5 bg-white border border-[#1e40af] text-[#1e40af] font-semibold text-sm rounded-xl hover:bg-[#dde1ff]/40 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="new-task-form"
                disabled={saving}
                className="flex-1 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl cursor-pointer disabled:opacity-60"
              >
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Modal de Detalle y Control por Vecino */}
      {detailTarea && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#191c1e]">{detailTarea.titulo}</h3>
                <p className="text-xs text-[#444653]">
                  {detailTarea.lugar || "Sin lugar especificado"} • Límite: {detailTarea.fecha_limite}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarea(null)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {detailTarea.descripcion && (
                <p className="text-sm text-[#444653] bg-[#f7f9fb] p-3.5 rounded-xl border border-[#c4c5d5]/60">
                  {detailTarea.descripcion}
                </p>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-bold text-[#191c1e]">
                    Cumplimiento por Vecino Responsable
                  </h4>
                  <span className="text-[11px] text-[#757684]">
                    Marcar &quot;Incumplida&quot; genera multa automática del Estatuto
                  </span>
                </div>

                {detailTarea.asignaciones.length === 0 ? (
                  <p className="text-sm text-[#757684] italic">No hay vecinos asignados.</p>
                ) : (
                  <div className="divide-y divide-[#c4c5d5]/50 border border-[#c4c5d5] rounded-xl overflow-hidden">
                    {detailTarea.asignaciones.map((a) => (
                      <div
                        key={a.vecino_id}
                        className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-semibold text-sm text-[#191c1e]">{a.nombre}</p>
                          <p className="text-xs text-[#757684]">
                            Mz. {a.manzano || "-"} • Lote {a.lote || "-"}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {(["Pendiente", "Cumplida", "Incumplida"] as const).map((est) => (
                            <button
                              key={est}
                              type="button"
                              onClick={() =>
                                handleCambiarEstadoAsignacion(detailTarea.id, a.vecino_id, est)
                              }
                              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                a.estado === est
                                  ? est === "Cumplida"
                                    ? "bg-[#006c49] text-white"
                                    : est === "Incumplida"
                                    ? "bg-[#ba1a1a] text-white"
                                    : "bg-[#00288e] text-white"
                                  : "bg-[#f2f4f6] text-[#444653] hover:bg-[#e6e8ea]"
                              }`}
                            >
                              {est}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-[#f2f4f6] border-t border-[#c4c5d5] flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTarea(null)}
                className="px-5 py-2 bg-[#1e40af] text-white text-sm font-semibold rounded-xl cursor-pointer"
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
