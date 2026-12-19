"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useModal } from "@/components/ModalProvider";

interface TipoCuota {
  id: number;
  tipo: string;
  descripcion: string;
  monto: number | string;
  periodicidad: string;
  estado: "Activa" | "Inactiva";
  creado_en?: string;
}

interface TipoMulta {
  id: number;
  causal: string;
  codigo?: string | null;
  monto: number | string;
  descripcion: string;
  estado: "Activa" | "Inactiva";
  creado_en?: string;
}

export default function EstatutoPage() {
  const { showConfirm } = useModal();
  const [activeTab, setActiveTab] = useState<"cuotas" | "multas">("cuotas");
  const [searchTerm, setSearchTerm] = useState("");
  const [cuotas, setCuotas] = useState<TipoCuota[]>([]);
  const [multas, setMultas] = useState<TipoMulta[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal Cuota
  const [cuotaModalOpen, setCuotaModalOpen] = useState(false);
  const [editingCuota, setEditingCuota] = useState<TipoCuota | null>(null);
  const [cuotaForm, setCuotaForm] = useState({
    tipo: "Cuota ordinaria",
    descripcion: "",
    monto: "",
    periodicidad: "Mensual",
    estado: "Activa" as "Activa" | "Inactiva",
  });
  const [cuotaError, setCuotaError] = useState<string | null>(null);
  const [savingCuota, setSavingCuota] = useState(false);

  // Modal Multa
  const [multaModalOpen, setMultaModalOpen] = useState(false);
  const [editingMulta, setEditingMulta] = useState<TipoMulta | null>(null);
  const [multaForm, setMultaForm] = useState({
    causal: "",
    codigo: "",
    monto: "",
    descripcion: "",
    estado: "Activa" as "Activa" | "Inactiva",
  });
  const [multaError, setMultaError] = useState<string | null>(null);
  const [savingMulta, setSavingMulta] = useState(false);

  const fetchEstatuto = async () => {
    try {
      setLoading(true);
      const [resCuotas, resMultas] = await Promise.all([
        apiFetch("/estatuto/cuotas"),
        apiFetch("/estatuto/multas"),
      ]);
      if (resCuotas.ok) setCuotas(await resCuotas.json());
      if (resMultas.ok) setMultas(await resMultas.json());
    } catch (err) {
      console.error("Error al cargar estatuto:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEstatuto();
  }, []);

  // ── Handlers Cuotas ──
  const openCreateCuota = () => {
    setEditingCuota(null);
    setCuotaForm({
      tipo: "Cuota ordinaria",
      descripcion: "",
      monto: "",
      periodicidad: "Mensual",
      estado: "Activa",
    });
    setCuotaError(null);
    setCuotaModalOpen(true);
  };

  const openEditCuota = (c: TipoCuota) => {
    setEditingCuota(c);
    setCuotaForm({
      tipo: c.tipo,
      descripcion: c.descripcion || "",
      monto: String(c.monto),
      periodicidad: c.periodicidad || "Mensual",
      estado: c.estado === "Inactiva" ? "Inactiva" : "Activa",
    });
    setCuotaError(null);
    setCuotaModalOpen(true);
  };

  const handleSubmitCuota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cuotaForm.monto.trim() || Number(cuotaForm.monto) <= 0) {
      setCuotaError("El monto en Bs. es requerido y debe ser mayor a 0.");
      return;
    }
    setSavingCuota(true);
    try {
      const endpoint = editingCuota
        ? `/estatuto/cuotas/${editingCuota.id}`
        : "/estatuto/cuotas";
      const method = editingCuota ? "PUT" : "POST";

      const res = await apiFetch(endpoint, {
        method,
        body: JSON.stringify({
          ...cuotaForm,
          monto: Number(cuotaForm.monto),
        }),
      });
      if (res.ok) {
        await fetchEstatuto();
        setCuotaModalOpen(false);
      } else {
        const err = await res.json().catch(() => ({}));
        setCuotaError(err.error || "Error al guardar la cuota.");
      }
    } catch {
      setCuotaError("Error de conexión con el servidor.");
    } finally {
      setSavingCuota(false);
    }
  };

  const handleDeleteCuota = async (c: TipoCuota) => {
    const ok = await showConfirm({
      title: "Eliminar tipo de cuota",
      message: `¿Eliminar el tipo de cuota "${c.tipo}" (Bs. ${Number(c.monto).toFixed(2)})?`,
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/estatuto/cuotas/${c.id}`, { method: "DELETE" });
      if (res.ok) {
        setCuotas((prev) => prev.filter((item) => item.id !== c.id));
      }
    } catch (err) {
      console.error("Error al eliminar cuota:", err);
    }
  };

  // ── Handlers Multas ──
  const openCreateMulta = () => {
    setEditingMulta(null);
    setMultaForm({
      causal: "",
      codigo: "",
      monto: "",
      descripcion: "",
      estado: "Activa",
    });
    setMultaError(null);
    setMultaModalOpen(true);
  };

  const openEditMulta = (m: TipoMulta) => {
    setEditingMulta(m);
    setMultaForm({
      causal: m.causal,
      codigo: m.codigo || "",
      monto: String(m.monto),
      descripcion: m.descripcion || "",
      estado: m.estado === "Inactiva" ? "Inactiva" : "Activa",
    });
    setMultaError(null);
    setMultaModalOpen(true);
  };

  const handleSubmitMulta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!multaForm.causal.trim()) {
      setMultaError("La causal de la multa es requerida.");
      return;
    }
    if (!multaForm.monto.trim() || Number(multaForm.monto) <= 0) {
      setMultaError("El monto en Bs. es requerido y debe ser mayor a 0.");
      return;
    }
    setSavingMulta(true);
    try {
      const endpoint = editingMulta
        ? `/estatuto/multas/${editingMulta.id}`
        : "/estatuto/multas";
      const method = editingMulta ? "PUT" : "POST";

      const res = await apiFetch(endpoint, {
        method,
        body: JSON.stringify({
          ...multaForm,
          codigo: multaForm.codigo.trim() || null,
          monto: Number(multaForm.monto),
        }),
      });
      if (res.ok) {
        await fetchEstatuto();
        setMultaModalOpen(false);
      } else {
        const err = await res.json().catch(() => ({}));
        setMultaError(err.error || "Error al guardar la multa.");
      }
    } catch {
      setMultaError("Error de conexión con el servidor.");
    } finally {
      setSavingMulta(false);
    }
  };

  const handleDeleteMulta = async (m: TipoMulta) => {
    const ok = await showConfirm({
      title: "Eliminar multa",
      message: `¿Eliminar la multa "${m.causal}"?`,
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/estatuto/multas/${m.id}`, { method: "DELETE" });
      if (res.ok) {
        setMultas((prev) => prev.filter((item) => item.id !== m.id));
      }
    } catch (err) {
      console.error("Error al eliminar multa:", err);
    }
  };

  const cuotasFiltradas = cuotas.filter(
    (c) =>
      c.tipo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.descripcion || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  const multasFiltradas = multas.filter(
    (m) =>
      m.causal.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.descripcion || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <main className="max-w-[1280px] mx-auto p-4 md:p-8 space-y-6">
      {/* Header & Breadcrumb */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#444653] mb-1">
            <span>Pagos</span>
            <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            <span className="text-[#00288e] font-semibold">Estatuto: cuotas y multas</span>
          </div>
          <h1 className="text-3xl font-bold text-[#191c1e] tracking-tight">
            Estatuto: cuotas y multas
          </h1>
          <p className="text-sm md:text-base text-[#444653] mt-1">
            Configuración oficial de aportes vecinales y sanciones vigentes según asamblea de la OTB.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-full md:w-64">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#444653] text-[20px]">
              search
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar en estatuto..."
              className="w-full pl-10 pr-4 py-2 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
            />
          </div>

          <div className="hidden sm:flex items-center gap-2.5 bg-white border border-[#c4c5d5] rounded-xl px-4 py-2 shadow-xs shrink-0">
            <span className="material-symbols-outlined text-[#006c49]">verified</span>
            <div>
              <p className="text-[11px] text-[#444653]">Última actualización</p>
              <p className="text-xs font-bold text-[#191c1e]">Estatuto OTB Vigente</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Cuotas / Multas */}
      <div className="border-b border-[#c4c5d5] flex items-center gap-6">
        <button
          type="button"
          onClick={() => setActiveTab("cuotas")}
          className={`px-3 py-2.5 text-sm flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === "cuotas"
              ? "text-[#00288e] font-bold border-[#00288e]"
              : "text-[#444653] font-medium border-transparent hover:text-[#00288e]"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">payments</span>
          <span>Cuotas ({cuotas.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("multas")}
          className={`px-3 py-2.5 text-sm flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === "multas"
              ? "text-[#00288e] font-bold border-[#00288e]"
              : "text-[#444653] font-medium border-transparent hover:text-[#00288e]"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">gavel</span>
          <span>Multas ({multas.length})</span>
        </button>
      </div>

      {/* Panel Cuotas */}
      {activeTab === "cuotas" && (
        <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
          <div className="p-6 border-b border-[#c4c5d5] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#191c1e]">Tipos de cuotas vecinales</h2>
              <p className="text-sm text-[#444653]">
                Aportes ordinarios y extraordinarios aprobados para los socios.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateCuota}
              className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
            >
              <span className="material-symbols-outlined text-[20px]">add</span>
              <span>Nuevo tipo</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-10 text-center text-sm text-[#444653]">Cargando catálogo...</div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5]">
                  <tr>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                      Tipo de cuota
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                      Monto en Bs.
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                      Periodicidad
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                      Estado
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider text-right">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c4c5d5]/60">
                  {cuotasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-sm text-[#444653]">
                        No hay tipos de cuota registrados.
                      </td>
                    </tr>
                  ) : (
                    cuotasFiltradas.map((c) => (
                      <tr key={c.id} className="hover:bg-[#f2f4f6]/70 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-sm text-[#191c1e]">{c.tipo}</div>
                          <div className="text-xs text-[#444653]">{c.descripcion}</div>
                        </td>
                        <td className="px-6 py-4 font-bold text-sm text-[#191c1e]">
                          Bs. {Number(c.monto).toFixed(2)}
                        </td>
                        <td className="px-6 py-4 text-sm text-[#444653]">{c.periodicidad}</td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                              c.estado === "Activa"
                                ? "bg-[#6cf8bb] text-[#005236]"
                                : "bg-[#e0e3e5] text-[#444653]"
                            }`}
                          >
                            {c.estado}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditCuota(c)}
                              title="Editar cuota"
                              className="p-2 rounded-lg text-[#00288e] hover:bg-[#dde1ff] transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[20px]">edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCuota(c)}
                              title="Eliminar cuota"
                              className="p-2 rounded-lg text-[#ba1a1a] hover:bg-[#ffdad6] transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[20px]">delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* Panel Multas */}
      {activeTab === "multas" && (
        <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
          <div className="p-6 border-b border-[#c4c5d5] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#191c1e]">Sanciones y multas vigentes</h2>
              <p className="text-sm text-[#444653]">
                Multas aplicables automáticamente en asambleas y tareas comunitarias.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateMulta}
              className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
            >
              <span className="material-symbols-outlined text-[20px]">add</span>
              <span>Nueva multa</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-10 text-center text-sm text-[#444653]">Cargando sanciones...</div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5]">
                  <tr>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                      Causal
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                      Monto en Bs.
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                      Descripción
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider">
                      Estado
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase tracking-wider text-right">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c4c5d5]/60">
                  {multasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-sm text-[#444653]">
                        No hay tipos de multa registrados.
                      </td>
                    </tr>
                  ) : (
                    multasFiltradas.map((m) => (
                      <tr key={m.id} className="hover:bg-[#f2f4f6]/70 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-sm text-[#191c1e]">{m.causal}</div>
                          {m.codigo && (
                            <span className="text-[11px] font-mono text-[#757684]">{m.codigo}</span>
                          )}
                        </td>
                        <td className="px-6 py-4 font-bold text-sm text-[#ba1a1a]">
                          Bs. {Number(m.monto).toFixed(2)}
                        </td>
                        <td className="px-6 py-4 text-sm text-[#444653] max-w-md">
                          {m.descripcion}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                              m.estado === "Activa"
                                ? "bg-[#6cf8bb] text-[#005236]"
                                : "bg-[#e0e3e5] text-[#444653]"
                            }`}
                          >
                            {m.estado}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditMulta(m)}
                              title="Editar multa"
                              className="p-2 rounded-lg text-[#00288e] hover:bg-[#dde1ff] transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[20px]">edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMulta(m)}
                              title="Eliminar multa"
                              className="p-2 rounded-lg text-[#ba1a1a] hover:bg-[#ffdad6] transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[20px]">delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* Modal Cuota */}
      {cuotaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[#00288e]">edit_document</span>
                <h3 className="text-lg font-bold text-[#191c1e]">
                  {editingCuota ? "Editar tipo de cuota" : "Nuevo tipo de cuota"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCuotaModalOpen(false)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmitCuota} className="p-6 space-y-4" noValidate>
              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Tipo de cuota
                </label>
                <select
                  value={cuotaForm.tipo}
                  onChange={(e) => setCuotaForm({ ...cuotaForm, tipo: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
                >
                  <option value="Cuota ordinaria">Cuota ordinaria</option>
                  <option value="Cuota extraordinaria">Cuota extraordinaria</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Descripción
                </label>
                <input
                  type="text"
                  value={cuotaForm.descripcion}
                  onChange={(e) => setCuotaForm({ ...cuotaForm, descripcion: e.target.value })}
                  placeholder="Ej. Mantenimiento de áreas verdes y sede social"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Monto en Bs. <span className="text-[#ba1a1a]">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={cuotaForm.monto}
                  onChange={(e) => {
                    setCuotaForm({ ...cuotaForm, monto: e.target.value });
                    if (Number(e.target.value) > 0) setCuotaError(null);
                  }}
                  placeholder="Ej. 20.00"
                  className={`w-full px-3.5 py-2.5 bg-white rounded-xl text-sm outline-none ${
                    cuotaError
                      ? "border-2 border-[#ba1a1a]"
                      : "border border-[#c4c5d5] focus:border-[#00288e]"
                  }`}
                />
                {cuotaError && (
                  <p className="mt-1 text-xs text-[#ba1a1a] flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px]">error</span>
                    <span>{cuotaError}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Periodicidad
                  </label>
                  <select
                    value={cuotaForm.periodicidad}
                    onChange={(e) => setCuotaForm({ ...cuotaForm, periodicidad: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
                  >
                    <option value="Mensual">Mensual</option>
                    <option value="Anual">Anual</option>
                    <option value="Única vez">Única vez</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Estado
                  </label>
                  <select
                    value={cuotaForm.estado}
                    onChange={(e) =>
                      setCuotaForm({
                        ...cuotaForm,
                        estado: e.target.value as "Activa" | "Inactiva",
                      })
                    }
                    className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
                  >
                    <option value="Activa">Activa</option>
                    <option value="Inactiva">Inactiva</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-[#c4c5d5] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCuotaModalOpen(false)}
                  className="px-5 py-2.5 border border-[#1e40af] text-[#1e40af] font-semibold text-sm rounded-xl hover:bg-[#dde1ff]/40 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCuota}
                  className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {savingCuota ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Multa */}
      {multaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[#00288e]">gavel</span>
                <h3 className="text-lg font-bold text-[#191c1e]">
                  {editingMulta ? "Editar sanción / multa" : "Nueva multa del estatuto"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMultaModalOpen(false)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmitMulta} className="p-6 space-y-4" noValidate>
              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Causal <span className="text-[#ba1a1a]">*</span>
                </label>
                <input
                  type="text"
                  value={multaForm.causal}
                  onChange={(e) => {
                    setMultaForm({ ...multaForm, causal: e.target.value });
                    if (e.target.value.trim()) setMultaError(null);
                  }}
                  placeholder="Ej. Inasistencia sin licencia"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Monto en Bs. <span className="text-[#ba1a1a]">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={multaForm.monto}
                    onChange={(e) => {
                      setMultaForm({ ...multaForm, monto: e.target.value });
                      if (Number(e.target.value) > 0) setMultaError(null);
                    }}
                    placeholder="Ej. 30.00"
                    className={`w-full px-3.5 py-2.5 bg-white rounded-xl text-sm outline-none ${
                      multaError
                        ? "border-2 border-[#ba1a1a]"
                        : "border border-[#c4c5d5] focus:border-[#00288e]"
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Estado
                  </label>
                  <select
                    value={multaForm.estado}
                    onChange={(e) =>
                      setMultaForm({
                        ...multaForm,
                        estado: e.target.value as "Activa" | "Inactiva",
                      })
                    }
                    className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
                  >
                    <option value="Activa">Activa</option>
                    <option value="Inactiva">Inactiva</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Descripción
                </label>
                <textarea
                  rows={3}
                  value={multaForm.descripcion}
                  onChange={(e) => setMultaForm({ ...multaForm, descripcion: e.target.value })}
                  placeholder="Detalle reglamentario de la sanción..."
                  className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none resize-none"
                />
              </div>

              {multaError && (
                <p className="text-xs text-[#ba1a1a] flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]">error</span>
                  <span>{multaError}</span>
                </p>
              )}

              <div className="pt-4 border-t border-[#c4c5d5] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMultaModalOpen(false)}
                  className="px-5 py-2.5 border border-[#1e40af] text-[#1e40af] font-semibold text-sm rounded-xl hover:bg-[#dde1ff]/40 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingMulta}
                  className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {savingMulta ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
