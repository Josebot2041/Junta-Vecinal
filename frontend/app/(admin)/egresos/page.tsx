"use client";

import React, { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api";
import { useModal } from "@/components/ModalProvider";

interface Egreso {
  id: number;
  concepto: string;
  monto: number | string;
  fecha: string;
  categoria: string;
  descripcion?: string;
  comprobante_url?: string | null;
  registrado_por?: string;
}

interface ResumenEgresos {
  totalIngresos: number;
  totalEgresos: number;
  saldoDisponible: number;
  totalComprobantes: number;
}

export default function AdminEgresosPage() {
  const { showConfirm } = useModal();
  const [egresos, setEgresos] = useState<Egreso[]>([]);
  const [resumen, setResumen] = useState<ResumenEgresos>({
    totalIngresos: 0,
    totalEgresos: 0,
    saldoDisponible: 0,
    totalComprobantes: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filtros
  const [filtroPeriodo, setFiltroPeriodo] = useState("todos");
  const [filtroCategoria, setFiltroCategoria] = useState("Todas");
  const [busqueda, setBusqueda] = useState("");

  // Modal Crear / Editar
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEgreso, setEditingEgreso] = useState<Egreso | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    concepto: "",
    monto: "",
    fecha: new Date().toISOString().split("T")[0],
    categoria: "Servicios",
    registrado_por: "",
    descripcion: "",
    comprobante_url: "" as string | null,
    archivoNombre: "",
  });

  // Modal Ver Comprobante
  const [comprobanteModal, setComprobanteModal] = useState<Egreso | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchEgresos = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filtroPeriodo !== "todos") params.set("periodo", filtroPeriodo);
      if (filtroCategoria !== "Todas") params.set("categoria", filtroCategoria);

      const res = await apiFetch(`/egresos?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setEgresos(data.egresos || []);
        if (data.resumen) setResumen(data.resumen);
      }
    } catch (err) {
      console.error("Error al cargar egresos:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEgresos();
  }, [filtroPeriodo, filtroCategoria]);

  const openCreateModal = () => {
    let defaultResponsable = "Tesorero OTB";
    try {
      const u = localStorage.getItem("user");
      if (u) {
        const parsed = JSON.parse(u);
        if (parsed?.nombre) defaultResponsable = parsed.nombre;
      }
    } catch {
      // ignore
    }
    setEditingEgreso(null);
    setFormData({
      concepto: "",
      monto: "",
      fecha: new Date().toISOString().split("T")[0],
      categoria: "Servicios",
      registrado_por: defaultResponsable,
      descripcion: "",
      comprobante_url: null,
      archivoNombre: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (eg: Egreso) => {
    setEditingEgreso(eg);
    setFormData({
      concepto: eg.concepto,
      monto: String(eg.monto),
      fecha: eg.fecha,
      categoria: eg.categoria || "Otros",
      registrado_por: eg.registrado_por || "",
      descripcion: eg.descripcion || "",
      comprobante_url: eg.comprobante_url || null,
      archivoNombre: eg.comprobante_url ? "Comprobante adjunto" : "",
    });
    setModalOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setFormData((prev) => ({
        ...prev,
        comprobante_url: reader.result as string,
        archivoNombre: file.name,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.concepto.trim() || !formData.monto || Number(formData.monto) <= 0) {
      alert("Ingrese un concepto y un monto válido mayor a 0.");
      return;
    }
    setSaving(true);
    try {
      const endpoint = editingEgreso ? `/egresos/${editingEgreso.id}` : "/egresos";
      const method = editingEgreso ? "PUT" : "POST";

      const res = await apiFetch(endpoint, {
        method,
        body: JSON.stringify({
          concepto: formData.concepto,
          monto: Number(formData.monto),
          fecha: formData.fecha,
          categoria: formData.categoria,
          registrado_por: formData.registrado_por,
          descripcion: formData.descripcion,
          comprobante_url: formData.comprobante_url,
        }),
      });
      if (res.ok) {
        setModalOpen(false);
        await fetchEgresos();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "No se pudo guardar el egreso.");
      }
    } catch {
      alert("Error de conexión con el servidor.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (eg: Egreso) => {
    const ok = await showConfirm({
      title: "Eliminar egreso",
      message: `¿Eliminar el egreso "${eg.concepto}" (Bs. ${Number(eg.monto).toFixed(2)})?`,
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/egresos/${eg.id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchEgresos();
      }
    } catch (err) {
      console.error("Error al eliminar egreso:", err);
    }
  };

  const egresosFiltrados = egresos.filter((eg) => {
    const q = busqueda.toLowerCase();
    return (
      !q ||
      eg.concepto.toLowerCase().includes(q) ||
      (eg.categoria || "").toLowerCase().includes(q) ||
      (eg.registrado_por || "").toLowerCase().includes(q)
    );
  });

  // Opciones dinámicas de periodo (últimos 6 meses + año actual)
  const ahora = new Date();
  const anioActual = ahora.getFullYear();
  const mesesOpciones = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    return { val, label: label.charAt(0).toUpperCase() + label.slice(1) };
  });

  const getCategoriaStyle = (cat: string) => {
    if (cat === "Servicios") return "bg-[#dde1ff] text-[#173bab]";
    if (cat === "Mantenimiento") return "bg-[#6cf8bb] text-[#005236]";
    if (cat === "Materiales") return "bg-[#e6e8ea] text-[#191c1e]";
    return "bg-[#ffdad7] text-[#930013]";
  };

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#444653] mb-1">
            <span>Módulo Financiero</span>
            <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            <span className="text-[#00288e] font-semibold">Egresos</span>
          </div>
          <h1 className="text-3xl font-bold text-[#191c1e]">Egresos de la OTB</h1>
          <p className="text-sm md:text-base text-[#444653] mt-1">
            Control y registro de gastos operativos, mantenimiento y servicios comunitarios.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-6 py-3 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Registrar egreso</span>
        </button>
      </div>

      {/* 3 Tarjetas Resumen */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Total de ingresos</span>
            <div className="w-10 h-10 rounded-xl bg-[#6cf8bb] text-[#005236] flex items-center justify-center">
              <span className="material-symbols-outlined">trending_up</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-[#191c1e]">
              Bs. {resumen.totalIngresos.toFixed(2)}
            </div>
            <div className="text-xs text-[#006c49] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              <span>Cuotas y aportes cobrados</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Total de egresos</span>
            <div className="w-10 h-10 rounded-xl bg-[#ffdad6] text-[#93000a] flex items-center justify-center">
              <span className="material-symbols-outlined">trending_down</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-[#191c1e]">
              Bs. {resumen.totalEgresos.toFixed(2)}
            </div>
            <div className="text-xs text-[#444653] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">receipt_long</span>
              <span>{resumen.totalComprobantes} comprobantes registrados</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Saldo disponible</span>
            <div className="w-10 h-10 rounded-xl bg-[#dde1ff] text-[#173bab] flex items-center justify-center">
              <span className="material-symbols-outlined">account_balance_wallet</span>
            </div>
          </div>
          <div className="mt-4">
            <div
              className={`text-3xl font-bold ${
                resumen.saldoDisponible >= 0 ? "text-[#00288e]" : "text-[#ba1a1a]"
              }`}
            >
              Bs. {resumen.saldoDisponible.toFixed(2)}
            </div>
            <div className="text-xs text-[#444653] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">verified</span>
              <span>Caja chica y cuenta bancaria</span>
            </div>
          </div>
        </div>
      </section>

      {/* Filtros y Tabla */}
      <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#c4c5d5] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="flex flex-col gap-1 min-w-[200px]">
              <label className="text-xs font-semibold text-[#191c1e]">Periodo</label>
              <select
                value={filtroPeriodo}
                onChange={(e) => setFiltroPeriodo(e.target.value)}
                className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
              >
                <option value="todos">Todos los periodos</option>
                <option value={String(anioActual)}>Gestión {anioActual}</option>
                {mesesOpciones.map((m) => (
                  <option key={m.val} value={m.val}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1 min-w-[200px]">
              <label className="text-xs font-semibold text-[#191c1e]">Categoría</label>
              <select
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
              >
                <option value="Todas">Todas las categorías</option>
                <option value="Servicios">Servicios</option>
                <option value="Materiales">Materiales</option>
                <option value="Mantenimiento">Mantenimiento</option>
                <option value="Otros">Otros</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 flex-1 max-w-xs">
              <label className="text-xs font-semibold text-[#191c1e]">Buscar</label>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar movimiento..."
                className="rounded-xl border border-[#c4c5d5] bg-[#f7f9fb] px-3 py-2 text-sm outline-none focus:border-[#00288e]"
              />
            </div>
          </div>

          <div className="text-xs text-[#444653]">
            Mostrando <span className="font-bold text-[#191c1e]">{egresosFiltrados.length}</span> registros
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#444653]">Cargando egresos...</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5]">
                <tr>
                  <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase">Fecha</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase">Concepto</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase">Categoría</th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase text-right">
                    Monto (en Bs.)
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase">
                    Registrado por
                  </th>
                  <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase text-center">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c4c5d5]/60">
                {egresosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-sm text-[#444653]">
                      No hay egresos registrados para los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  egresosFiltrados.map((eg) => (
                    <tr key={eg.id} className="hover:bg-[#f2f4f6]/70 transition-colors">
                      <td className="px-6 py-4 text-sm text-[#191c1e] whitespace-nowrap">{eg.fecha}</td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-medium text-[#191c1e]">{eg.concepto}</p>
                        {eg.descripcion && (
                          <p className="text-xs text-[#757684] line-clamp-1">{eg.descripcion}</p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getCategoriaStyle(
                            eg.categoria
                          )}`}
                        >
                          {eg.categoria}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm font-semibold text-[#191c1e] text-right whitespace-nowrap">
                        Bs. {Number(eg.monto).toFixed(2)}
                      </td>
                      <td className="px-6 py-4 text-sm text-[#444653] whitespace-nowrap">
                        {eg.registrado_por || "-"}
                      </td>
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setComprobanteModal(eg)}
                            title="Ver comprobante"
                            className="p-2 text-[#444653] hover:text-[#00288e] rounded-lg hover:bg-[#eceef0] transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[20px]">visibility</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(eg)}
                            title="Editar"
                            className="p-2 text-[#444653] hover:text-[#00288e] rounded-lg hover:bg-[#eceef0] transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[20px]">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(eg)}
                            title="Eliminar"
                            className="p-2 text-[#444653] hover:text-[#ba1a1a] rounded-lg hover:bg-[#ffdad6] transition-colors cursor-pointer"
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

      {/* Modal Registrar / Editar Egreso */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2d3133]/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#dde1ff] text-[#173bab] flex items-center justify-center">
                  <span className="material-symbols-outlined">receipt_long</span>
                </div>
                <h2 className="text-lg font-bold text-[#191c1e]">
                  {editingEgreso ? "Editar egreso" : "Registrar egreso"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Concepto *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.concepto}
                    onChange={(e) => setFormData({ ...formData, concepto: e.target.value })}
                    placeholder="Ej. Reparación de luminaria Av. Principal"
                    className="w-full rounded-xl border border-[#c4c5d5] px-3.5 py-2.5 text-sm focus:border-[#00288e] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Monto (Bs.) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={formData.monto}
                    onChange={(e) => setFormData({ ...formData, monto: e.target.value })}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-[#c4c5d5] px-3.5 py-2.5 text-sm focus:border-[#00288e] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">Fecha *</label>
                  <input
                    type="date"
                    required
                    value={formData.fecha}
                    onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                    className="w-full rounded-xl border border-[#c4c5d5] px-3.5 py-2.5 text-sm focus:border-[#00288e] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Categoría *
                  </label>
                  <select
                    value={formData.categoria}
                    onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
                    className="w-full rounded-xl border border-[#c4c5d5] px-3.5 py-2.5 text-sm focus:border-[#00288e] outline-none bg-white"
                  >
                    <option value="Servicios">Servicios</option>
                    <option value="Materiales">Materiales</option>
                    <option value="Mantenimiento">Mantenimiento</option>
                    <option value="Otros">Otros</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Responsable que registra *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.registrado_por}
                    onChange={(e) => setFormData({ ...formData, registrado_por: e.target.value })}
                    className="w-full rounded-xl border border-[#c4c5d5] px-3.5 py-2.5 text-sm focus:border-[#00288e] outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Descripción
                  </label>
                  <textarea
                    rows={3}
                    value={formData.descripcion}
                    onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                    placeholder="Detalles adicionales del gasto o proveedor..."
                    className="w-full rounded-xl border border-[#c4c5d5] px-3.5 py-2.5 text-sm focus:border-[#00288e] outline-none resize-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                    Comprobante adjunto
                  </label>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border border-dashed border-[#c4c5d5] rounded-xl p-4 bg-[#f2f4f6] hover:bg-[#eceef0] transition-colors cursor-pointer flex items-center justify-center gap-2 text-sm text-[#444653]"
                  >
                    <span className="material-symbols-outlined text-[#00288e]">upload_file</span>
                    <span>
                      {formData.archivoNombre ||
                        "Adjuntar factura, recibo o fotografía (JPG, PNG, PDF)"}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#c4c5d5] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 bg-white border border-[#1e40af] text-[#1e40af] font-semibold text-sm rounded-xl hover:bg-[#f2f4f6] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ver Comprobante */}
      {comprobanteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#191c1e]">Detalle del Egreso</h3>
              <button
                type="button"
                onClick={() => setComprobanteModal(null)}
                className="p-1 text-[#444653] hover:bg-[#f2f4f6] rounded-lg cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="bg-[#f2f4f6] rounded-xl p-4 space-y-1.5 text-sm">
              <p>
                <strong>Concepto:</strong> {comprobanteModal.concepto}
              </p>
              <p>
                <strong>Monto:</strong> Bs. {Number(comprobanteModal.monto).toFixed(2)}
              </p>
              <p>
                <strong>Fecha:</strong> {comprobanteModal.fecha} •{" "}
                <strong>Categoría:</strong> {comprobanteModal.categoria}
              </p>
              {comprobanteModal.descripcion && (
                <p>
                  <strong>Descripción:</strong> {comprobanteModal.descripcion}
                </p>
              )}
            </div>

            <div className="border border-[#c4c5d5] rounded-xl p-3 bg-[#f7f9fb] flex items-center justify-center max-h-80 overflow-auto">
              {comprobanteModal.comprobante_url ? (
                <img
                  src={comprobanteModal.comprobante_url}
                  alt="Comprobante de egreso"
                  className="max-h-72 w-auto object-contain rounded-lg"
                />
              ) : (
                <p className="text-xs text-[#757684] py-8">
                  No se adjuntó imagen de comprobante en este egreso.
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setComprobanteModal(null)}
                className="px-5 py-2 bg-[#1e40af] text-white rounded-xl text-sm font-semibold cursor-pointer"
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
