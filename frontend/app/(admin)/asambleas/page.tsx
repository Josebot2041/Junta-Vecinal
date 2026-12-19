"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useModal } from "@/components/ModalProvider";

interface Evento {
  id: number;
  tipo: string;
  nombre: string;
  fecha: string;
  hora: string;
  lugar: string;
}

export default function AsambleasPage() {
  const { showConfirm } = useModal();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [busqueda, setBusqueda] = useState<string>("");
  const [filtroTipo, setFiltroTipo] = useState<string>("Todos");
  const [filtroEstado, setFiltroEstado] = useState<string>("Todos");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    tipo: "Asamblea General Ordinaria",
    nombre: "Asamblea General Ordinaria",
    fecha: new Date().toISOString().split("T")[0],
    hora: "19:00",
    lugar: "Sede Social OTB",
  });

  // 1. Cargar Eventos (GET)
  const fetchEventos = async () => {
    try {
      setLoading(true);
      const response = await apiFetch("/asambleas");
      if (response.ok) {
        const data = await response.json();
        setEventos(data);
      } else {
        console.error("Error al obtener las asambleas");
      }
    } catch (error) {
      console.error("Error en la petición GET:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEventos();
  }, []);

  const openCreateModal = () => {
    resetForm();
    setModalOpen(true);
  };

  // 2. Crear o Editar Evento (POST / PUT)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const isEditing = editingId !== null;
      const endpoint = "/asambleas";
      const method = isEditing ? "PUT" : "POST";
      const payload = isEditing ? { id: editingId, ...formData } : formData;

      let response = await apiFetch(endpoint, {
        method,
        body: JSON.stringify(payload),
      });

      if (!response.ok && isEditing && response.status === 404) {
        response = await apiFetch(`/asambleas/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(formData),
        });
      }

      if (response.ok) {
        alert(
          isEditing
            ? "Asamblea actualizada con éxito"
            : "Asamblea programada con éxito",
        );
        resetForm();
        setModalOpen(false);
        fetchEventos();
      } else {
        const errData = await response.json().catch(() => ({}));
        alert(
          `Error: ${errData.message || errData.error || "No se pudo guardar la asamblea"}`,
        );
      }
    } catch (error) {
      console.error("Error al enviar el formulario:", error);
      alert("Ocurrió un error al conectar con el servidor Express");
    } finally {
      setSaving(false);
    }
  };

  // Preparar edición
  const handleEdit = (evento: Evento) => {
    setEditingId(evento.id);
    setFormData({
      tipo: evento.tipo,
      nombre: evento.nombre,
      fecha: evento.fecha,
      hora: evento.hora,
      lugar: evento.lugar,
    });
    setModalOpen(true);
  };

  // Resetear formulario
  const resetForm = () => {
    setEditingId(null);
    setFormData({
      tipo: "Asamblea General Ordinaria",
      nombre: "Asamblea General Ordinaria",
      fecha: new Date().toISOString().split("T")[0],
      hora: "19:00",
      lugar: "Sede Social OTB",
    });
  };

  // 3. Eliminar Evento (DELETE)
  const handleDelete = async (id: number) => {
    const ok = await showConfirm({
      title: "Eliminar asamblea",
      message: "¿Estás seguro de eliminar este evento?",
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    try {
      const response = await apiFetch(`/asambleas/${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setEventos((prev) => prev.filter((ev) => ev.id !== id));
      } else {
        alert("No se pudo eliminar el evento");
      }
    } catch (error) {
      console.error("Error en la petición DELETE:", error);
    }
  };

  const hoyStr = new Date().toISOString().split("T")[0];
  const proximasCount = eventos.filter((ev) => (ev.fecha || "") >= hoyStr).length;
  const pasadasCount = eventos.filter((ev) => (ev.fecha || "") < hoyStr).length;

  // Filtrar eventos
  const eventosFiltrados = eventos.filter((ev) => {
    if (filtroTipo !== "Todos" && ev.tipo !== filtroTipo) return false;
    const esProxima = (ev.fecha || "") >= hoyStr;
    if (filtroEstado === "Próximas" && !esProxima) return false;
    if (filtroEstado === "Pasadas" && esProxima) return false;
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      if (
        !ev.nombre.toLowerCase().includes(q) &&
        !ev.lugar.toLowerCase().includes(q) &&
        !ev.tipo.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#444653] mb-1">
            <span>Control de Eventos</span>
            <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            <span className="text-[#00288e] font-semibold">Asambleas</span>
          </div>
          <h1 className="text-3xl font-bold text-[#191c1e]">Asambleas de la OTB</h1>
          <p className="text-sm md:text-base text-[#444653] mt-1">
            Gestione las reuniones de la OTB y verifique la presencia de los vecinos en tiempo real.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-6 py-3 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Programar asamblea</span>
        </button>
      </div>

      {/* 3 Tarjetas Resumen */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Total de asambleas</span>
            <div className="w-10 h-10 rounded-xl bg-[#dde1ff] text-[#173bab] flex items-center justify-center">
              <span className="material-symbols-outlined">event</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-[#00288e]">{eventos.length}</div>
            <div className="text-xs text-[#444653] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">calendar_month</span>
              <span>Eventos registrados en el sistema</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Próximas reuniones</span>
            <div className="w-10 h-10 rounded-xl bg-[#6cf8bb] text-[#005236] flex items-center justify-center">
              <span className="material-symbols-outlined">event_upcoming</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-[#191c1e]">{proximasCount}</div>
            <div className="text-xs text-[#006c49] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              <span>Convocatorias vigentes o futuras</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Reuniones realizadas</span>
            <div className="w-10 h-10 rounded-xl bg-[#e6e8ea] text-[#444653] flex items-center justify-center">
              <span className="material-symbols-outlined">event_available</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-[#191c1e]">{pasadasCount}</div>
            <div className="text-xs text-[#444653] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">history</span>
              <span>Historial de asambleas pasadas</span>
            </div>
          </div>
        </div>
      </section>

      {/* Filtros y Tabla */}
      <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#c4c5d5] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="flex flex-col gap-1 min-w-[210px]">
              <label className="text-xs font-semibold text-[#191c1e]">Tipo de reunión</label>
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
              >
                <option value="Todos">Todos los tipos</option>
                <option value="Asamblea General Ordinaria">Asamblea General Ordinaria</option>
                <option value="Asamblea Extraordinaria">Asamblea Extraordinaria</option>
                <option value="Reunión de Directorio">Reunión de Directorio</option>
                <option value="Mesa de Trabajo Proyectos">Mesa de Trabajo Proyectos</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 min-w-[170px]">
              <label className="text-xs font-semibold text-[#191c1e]">Estado</label>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
              >
                <option value="Todos">Todas</option>
                <option value="Próximas">Próximas</option>
                <option value="Pasadas">Pasadas</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 flex-1 max-w-sm">
              <label className="text-xs font-semibold text-[#191c1e]">Buscar</label>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por evento o lugar..."
                className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
              />
            </div>
          </div>

          <div className="text-xs font-medium text-[#444653] shrink-0">
            Mostrando <span className="font-bold text-[#191c1e]">{eventosFiltrados.length}</span> de {eventos.length} eventos
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f2f4f6] border-b border-[#c4c5d5] text-[11px] font-bold uppercase tracking-wider text-[#444653]">
                <th className="px-5 py-3.5">Evento / Tipo</th>
                <th className="px-4 py-3.5">Fecha y Hora</th>
                <th className="px-4 py-3.5">Lugar</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-5 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e0e3e5] text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-[#444653]">
                    Cargando asambleas...
                  </td>
                </tr>
              ) : eventosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-[#444653]">
                    No hay asambleas registradas para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                eventosFiltrados.map((evento) => {
                  const esProxima = (evento.fecha || "") >= hoyStr;
                  return (
                    <tr key={evento.id} className="hover:bg-[#f7f9fb] transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#191c1e]">{evento.nombre}</p>
                        <p className="text-xs text-[#00288e]">{evento.tipo}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#191c1e]">{evento.fecha}</p>
                        <p className="text-xs text-[#444653]">{evento.hora}</p>
                      </td>
                      <td className="px-4 py-3.5 text-[#444653]">
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[16px] text-[#757684]">
                            location_on
                          </span>
                          {evento.lugar}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`px-3 py-1 text-xs font-bold rounded-full ${
                            esProxima
                              ? "bg-[#DCFCE7] text-[#166534]"
                              : "bg-[#e6e8ea] text-[#444653]"
                          }`}
                        >
                          {esProxima ? "Próxima" : "Realizada"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(evento)}
                            title="Editar asamblea"
                            className="p-1.5 rounded-lg text-[#444653] hover:text-[#00288e] hover:bg-[#dde1ff]/60 transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(evento.id)}
                            title="Eliminar asamblea"
                            className="p-1.5 rounded-lg text-[#444653] hover:text-[#ba1a1a] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Programar / Editar Asamblea */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#dde1ff] text-[#00288e] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">event</span>
                </div>
                <h2 className="text-lg font-bold text-[#191c1e]">
                  {editingId ? "Editar asamblea" : "Programar asamblea"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  resetForm();
                }}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form className="p-6 space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Tipo de Reunión
                </label>
                <select
                  className="w-full border border-[#c4c5d5] rounded-xl px-3.5 py-2.5 bg-white text-sm focus:border-[#00288e] focus:ring-1 focus:ring-[#00288e] outline-none"
                  value={formData.tipo}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      tipo: e.target.value,
                      nombre: e.target.value,
                    })
                  }
                >
                  <option value="Asamblea General Ordinaria">
                    Asamblea General Ordinaria
                  </option>
                  <option value="Asamblea Extraordinaria">
                    Asamblea Extraordinaria
                  </option>
                  <option value="Reunión de Directorio">
                    Reunión de Directorio
                  </option>
                  <option value="Mesa de Trabajo Proyectos">
                    Mesa de Trabajo Proyectos
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Fecha
                  </label>
                  <input
                    className="w-full border border-[#c4c5d5] rounded-xl px-3.5 py-2.5 bg-white text-sm focus:border-[#00288e] focus:ring-1 focus:ring-[#00288e] outline-none"
                    type="date"
                    value={formData.fecha}
                    onChange={(e) =>
                      setFormData({ ...formData, fecha: e.target.value })
                    }
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Hora
                  </label>
                  <input
                    className="w-full border border-[#c4c5d5] rounded-xl px-3.5 py-2.5 bg-white text-sm focus:border-[#00288e] focus:ring-1 focus:ring-[#00288e] outline-none"
                    type="time"
                    value={formData.hora}
                    onChange={(e) =>
                      setFormData({ ...formData, hora: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Lugar
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#757684] text-[20px]">
                    location_on
                  </span>
                  <input
                    className="w-full border border-[#c4c5d5] rounded-xl pl-10 pr-3.5 py-2.5 bg-white text-sm focus:border-[#00288e] focus:ring-1 focus:ring-[#00288e] outline-none"
                    placeholder="Sede Social OTB"
                    type="text"
                    value={formData.lugar}
                    onChange={(e) =>
                      setFormData({ ...formData, lugar: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-[#e0e3e5]">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    resetForm();
                  }}
                  className="px-4 py-2.5 border border-[#c4c5d5] text-[#444653] rounded-xl text-sm font-semibold hover:bg-[#f2f4f6] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  disabled={saving}
                  className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                  type="submit"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {saving ? "sync" : "save"}
                  </span>
                  {saving
                    ? "Guardando..."
                    : editingId
                      ? "Actualizar Asamblea"
                      : "Guardar y Empezar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
