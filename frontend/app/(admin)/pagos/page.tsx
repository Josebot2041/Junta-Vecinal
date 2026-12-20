"use client";

import React, { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api";
import { useModal } from "@/components/ModalProvider";

interface Vecino {
  id: number;
  nombre: string;
  manzano?: string;
  lote?: string;
}

interface Pago {
  id: number;
  vecino_id: number;
  vecino_nombre?: string;
  manzano?: string;
  lote?: string;
  concepto: string;
  monto: number;
  estado: string;
  fecha: string;
  comprobante_url?: string;
  motivo_rechazo?: string | null;
}

interface ConfigQr {
  banco: string;
  numero_cuenta: string;
  titular: string;
  nit: string;
  qr_imagen_url: string | null;
  instrucciones: string;
}

export default function PagosPage() {
  const { showAlert, showConfirm } = useModal();
  const [selectedStatus, setSelectedStatus] = useState<"Pagado" | "Pendiente">("Pagado");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState(false);
  const [vecinos, setVecinos] = useState<Vecino[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const [vecinoId, setVecinoId] = useState("");
  const [concepto, setConcepto] = useState("Cuota Mensual");
  const [monto, setMonto] = useState("");

  // Filtros de tabla
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [filtroConcepto, setFiltroConcepto] = useState("Todos");
  const [busqueda, setBusqueda] = useState("");

  // Modales
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [reciboModal, setReciboModal] = useState<{ open: boolean; pago: Pago | null }>({ open: false, pago: null });
  const [voucherModal, setVoucherModal] = useState<{ open: boolean; pago: Pago | null }>({ open: false, pago: null });
  const [rejectMode, setRejectMode] = useState(false);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [rejecting, setRejecting] = useState(false);

  // Modal Configurar QR OTB
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [savingQr, setSavingQr] = useState(false);
  const [qrConfig, setQrConfig] = useState<ConfigQr>({
    banco: "Banco Unión S.A.",
    numero_cuenta: "10000034892144",
    titular: "OTB Villa Calama",
    nit: "349182029",
    qr_imagen_url: null,
    instrucciones: "Indicar Manzano, Lote y Nombre del vecino en la glosa.",
  });
  const qrFileInputRef = useRef<HTMLInputElement>(null);
  const reciboRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchVecinos();
    fetchPagos();
    fetchConfigQr();
  }, []);

  const fetchConfigQr = async () => {
    try {
      const res = await apiFetch("/pagos/config-qr");
      if (res.ok) {
        const json = await res.json();
        if (json?.data) {
          setQrConfig({
            banco: json.data.banco || "",
            numero_cuenta: json.data.numero_cuenta || "",
            titular: json.data.titular || "",
            nit: json.data.nit || "",
            qr_imagen_url: json.data.qr_imagen_url || null,
            instrucciones: json.data.instrucciones || "",
          });
        }
      }
    } catch (error) {
      console.error("Error al cargar config QR:", error);
    }
  };

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setQrConfig((prev) => ({ ...prev, qr_imagen_url: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveConfigQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQr(true);
    try {
      const res = await apiFetch("/pagos/config-qr", {
        method: "PUT",
        body: JSON.stringify(qrConfig),
      });
      if (res.ok) {
        setQrModalOpen(false);
        await showAlert({
          type: "success",
          title: "QR y cuenta actualizados",
          message: "Los vecinos ya pueden ver el nuevo código QR y los datos bancarios en su portal.",
        });
      } else if (res.status !== 403) {
        await showAlert({ type: "error", message: "No se pudo guardar la configuración QR." });
      }
    } catch {
      await showAlert({ type: "error", message: "Error de conexión al guardar QR." });
    } finally {
      setSavingQr(false);
    }
  };

  const handleRechazarVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherModal.pago) return;
    setRejecting(true);
    try {
      const res = await apiFetch(`/pagos/${voucherModal.pago.id}/rechazar`, {
        method: "PATCH",
        body: JSON.stringify({ motivo_rechazo: motivoRechazo }),
      });
      if (res.ok) {
        setVoucherModal({ open: false, pago: null });
        setRejectMode(false);
        setMotivoRechazo("");
        await fetchPagos();
        await showAlert({
          type: "info",
          title: "Comprobante rechazado",
          message: "El pago fue marcado como Rechazado y el vecino verá el motivo en su portal.",
        });
      } else if (res.status !== 403) {
        await showAlert({ type: "error", message: "No se pudo rechazar el comprobante." });
      }
    } catch {
      await showAlert({ type: "error", message: "Error de conexión al rechazar el comprobante." });
    } finally {
      setRejecting(false);
    }
  };

  const fetchVecinos = async () => {
    try {
      const res = await apiFetch("/vecinos");
      if (res.ok) setVecinos(await res.json());
    } catch (error) {
      console.error("Error al cargar vecinos:", error);
    }
  };

  const fetchPagos = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/pagos");
      if (res.ok) setPagos(await res.json());
    } catch (error) {
      console.error("Error al cargar pagos:", error);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setVecinoId("");
    setConcepto("Cuota Mensual");
    setMonto("");
    setSelectedStatus("Pagado");
    setSuccessMessage(false);
    setCreateModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vecinoId || !monto || Number(monto) <= 0) {
      alert("Por favor seleccione un vecino y escriba un monto válido mayor a 0.");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await apiFetch("/pagos", {
        method: "POST",
        body: JSON.stringify({
          vecino_id: Number(vecinoId),
          concepto,
          monto: Number(monto),
          estado: selectedStatus,
        }),
      });
      if (res.ok) {
        setSuccessMessage(true);
        setMonto("");
        setVecinoId("");
        await fetchPagos();
        setTimeout(() => {
          setSuccessMessage(false);
          setCreateModalOpen(false);
        }, 700);
      } else {
        alert("Error al registrar el pago");
      }
    } catch (error) {
      console.error("Error de red:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCobrarPago = async (id: number) => {
    const ok = await showConfirm({
      title: "Confirmar cobro",
      message: "¿Marcar este pago como cobrado?",
      confirmText: "Marcar como cobrado",
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/pagos/${id}/cobrar`, { method: "PATCH" });
      if (res.ok) {
        fetchPagos();
      } else {
        alert("Error al actualizar el pago.");
      }
    } catch (error) {
      console.error("Error al cobrar pago:", error);
    }
  };

  const handleEliminarPago = async (id: number) => {
    const ok = await showConfirm({
      title: "Eliminar pago",
      message: "¿Seguro que desea eliminar este registro de pago? Esta acción no se puede deshacer.",
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/pagos/${id}`, { method: "DELETE" });
      if (res.ok) {
        setPagos((prev) => prev.filter((p) => p.id !== id));
      } else {
        alert("Error al eliminar el pago.");
      }
    } catch (error) {
      console.error("Error al eliminar pago:", error);
    }
  };

  const handleImprimirRecibo = (pago: Pago) => {
    setReciboModal({ open: true, pago });
  };

  const handlePrintWindow = () => {
    const printContents = reciboRef.current?.innerHTML;
    if (!printContents) return;
    const win = window.open("", "_blank", "width=500,height=700");
    if (!win) return;
    win.document.write(`
      <html><head><title>Recibo de Pago</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 32px; color: #111; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        p { margin: 4px 0; font-size: 13px; }
        .label { color: #555; }
        .divider { border-top: 1px dashed #999; margin: 16px 0; }
        .badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 12px; font-weight: bold; background: #DCFCE7; color: #166534; }
        .amount { font-size: 28px; font-weight: bold; color: #00288e; margin: 8px 0; }
        .footer { font-size: 11px; color: #aaa; margin-top: 24px; text-align: center; }
      </style>
      </head><body>${printContents}</body></html>
    `);
    win.document.close();
    win.focus();
    win.print();
    win.close();
  };

  const hoyStr = new Date().toISOString().split("T")[0];
  const cobradoHoy = pagos
    .filter((p) => p.fecha?.startsWith(hoyStr) && p.estado === "Pagado")
    .reduce((acc, curr) => acc + Number(curr.monto), 0);
  const pendientesList = pagos.filter((p) => p.estado === "Pendiente");
  const totalPendiente = pendientesList.reduce((acc, curr) => acc + Number(curr.monto), 0);
  const pagadosList = pagos.filter((p) => p.estado === "Pagado");
  const cajaGeneral = pagadosList.reduce((acc, curr) => acc + Number(curr.monto), 0);

  const filteredPagos = pagos.filter((p) => {
    if (filtroEstado !== "Todos" && p.estado !== filtroEstado) return false;
    if (filtroConcepto !== "Todos" && !p.concepto.toLowerCase().includes(filtroConcepto.toLowerCase())) {
      return false;
    }
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      const matchNombre = (p.vecino_nombre || "").toLowerCase().includes(q);
      const matchConcepto = (p.concepto || "").toLowerCase().includes(q);
      if (!matchNombre && !matchConcepto) return false;
    }
    return true;
  });

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#444653] mb-1">
            <span>Módulo Financiero</span>
            <span className="material-symbols-outlined text-[16px]">chevron_right</span>
            <span className="text-[#00288e] font-semibold">Pagos</span>
          </div>
          <h1 className="text-3xl font-bold text-[#191c1e]">Pagos e Ingresos de la OTB</h1>
          <p className="text-sm md:text-base text-[#444653] mt-1">
            Registro manual de cobros, verificación de comprobantes y control de tesorería.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="px-5 py-3 bg-white border border-[#1e40af] text-[#1e40af] hover:bg-[#f2f4f6] font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">qr_code_2</span>
            <span>Configurar QR / Cuenta</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-6 py-3 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            <span>Registrar cobro</span>
          </button>
        </div>
      </div>

      {/* 3 Tarjetas Resumen */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Cobrado hoy</span>
            <div className="w-10 h-10 rounded-xl bg-[#6cf8bb] text-[#005236] flex items-center justify-center">
              <span className="material-symbols-outlined">trending_up</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-[#191c1e]">
              Bs. {cobradoHoy.toFixed(2)}
            </div>
            <div className="text-xs text-[#006c49] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              <span>Cuotas cobradas en la fecha</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Por cobrar (pendiente)</span>
            <div className="w-10 h-10 rounded-xl bg-[#ffdad6] text-[#93000a] flex items-center justify-center">
              <span className="material-symbols-outlined">pending_actions</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-[#191c1e]">
              Bs. {totalPendiente.toFixed(2)}
            </div>
            <div className="text-xs text-[#444653] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">receipt_long</span>
              <span>{pendientesList.length} cobros pendientes de pago</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#444653]">Caja general (recaudado)</span>
            <div className="w-10 h-10 rounded-xl bg-[#dde1ff] text-[#173bab] flex items-center justify-center">
              <span className="material-symbols-outlined">account_balance_wallet</span>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-[#00288e]">
              Bs. {cajaGeneral.toFixed(2)}
            </div>
            <div className="text-xs text-[#444653] mt-1 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">verified</span>
              <span>{pagadosList.length} ingresos confirmados</span>
            </div>
          </div>
        </div>
      </section>

      {/* Filtros y Tabla */}
      <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#c4c5d5] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="flex flex-col gap-1 min-w-[180px]">
              <label className="text-xs font-semibold text-[#191c1e]">Estado</label>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
              >
                <option value="Todos">Todos los estados</option>
                <option value="Pagado">Pagado</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Rechazado">Rechazado</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 min-w-[200px]">
              <label className="text-xs font-semibold text-[#191c1e]">Concepto</label>
              <select
                value={filtroConcepto}
                onChange={(e) => setFiltroConcepto(e.target.value)}
                className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
              >
                <option value="Todos">Todos los conceptos</option>
                <option value="Cuota Mensual">Cuota Mensual</option>
                <option value="Multa">Multa</option>
                <option value="Aporte Extraordinario">Aporte Extraordinario</option>
                <option value="Alquiler de Salón">Alquiler de Salón</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 flex-1 max-w-sm">
              <label className="text-xs font-semibold text-[#191c1e]">Buscar</label>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por vecino o concepto..."
                className="rounded-xl border border-[#c4c5d5] bg-white px-3 py-2 text-sm text-[#191c1e] focus:border-[#00288e] outline-none"
              />
            </div>
          </div>

          <div className="text-xs font-medium text-[#444653] shrink-0">
            Mostrando <span className="font-bold text-[#191c1e]">{filteredPagos.length}</span> registros
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f2f4f6] border-b border-[#c4c5d5] text-[11px] font-bold uppercase tracking-wider text-[#444653]">
                <th className="px-5 py-3.5">Vecino</th>
                <th className="px-4 py-3.5">Concepto</th>
                <th className="px-4 py-3.5 text-right">Monto (en Bs.)</th>
                <th className="px-4 py-3.5 text-center">Estado</th>
                <th className="px-4 py-3.5">Fecha</th>
                <th className="px-5 py-3.5 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e0e3e5] text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-[#444653]">
                    Cargando historial de pagos...
                  </td>
                </tr>
              ) : filteredPagos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-[#444653]">
                    No hay pagos registrados para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredPagos.map((p) => (
                  <tr key={p.id} className="hover:bg-[#f7f9fb] transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#191c1e]">{p.vecino_nombre || "Desconocido"}</p>
                      <p className="text-xs text-[#444653]">Mz: {p.manzano || "-"} | Lote: {p.lote || "-"}</p>
                    </td>
                    <td className="px-4 py-3.5 text-[#444653]">
                      {p.concepto}
                      {p.estado === "Rechazado" && p.motivo_rechazo && (
                        <p className="text-xs text-[#ba1a1a] mt-0.5">
                          Motivo: {p.motivo_rechazo}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#191c1e]">
                      Bs. {Number(p.monto).toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`px-3 py-1 text-xs font-bold rounded-full ${
                          p.estado === "Pagado"
                            ? "bg-[#DCFCE7] text-[#166534]"
                            : p.estado === "Rechazado"
                            ? "bg-[#FEE2E2] text-[#ba1a1a]"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {p.estado}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#444653]">
                      {new Date(p.fecha).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-center gap-1">
                        {p.comprobante_url && (
                          <button
                            onClick={() => {
                              setRejectMode(false);
                              setMotivoRechazo("");
                              setVoucherModal({ open: true, pago: p });
                            }}
                            title="Ver voucher / comprobante de pago subido"
                            className="p-1.5 rounded-lg text-[#00288e] bg-[#dde1ff]/60 hover:bg-[#00288e] hover:text-white transition-all relative cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">image</span>
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"></span>
                          </button>
                        )}
                        {p.estado === "Pendiente" && (
                          <button
                            onClick={() => handleCobrarPago(p.id)}
                            title="Marcar como cobrado"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#166534] hover:bg-[#DCFCE7] transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">check_circle</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleImprimirRecibo(p)}
                          title="Ver recibo"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#1d4ed8] hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                        </button>
                        <button
                          onClick={() => handleEliminarPago(p.id)}
                          title="Eliminar pago"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#ba1a1a] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Modal Registrar Cobro ── */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#dde1ff] text-[#00288e] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">payments</span>
                </div>
                <h2 className="text-lg font-bold text-[#191c1e]">Registrar cobro</h2>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Vecino / Propietario
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#757684] text-[20px]">
                    person
                  </span>
                  <select
                    value={vecinoId}
                    onChange={(e) => setVecinoId(e.target.value)}
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#c4c5d5] rounded-xl focus:border-[#00288e] focus:ring-1 focus:ring-[#00288e] outline-none text-sm cursor-pointer"
                  >
                    <option value="">Seleccionar vecino...</option>
                    {vecinos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nombre} {v.manzano ? `- Mz: ${v.manzano}` : ""}{" "}
                        {v.lote ? `Lote: ${v.lote}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">Concepto</label>
                  <select
                    value={concepto}
                    onChange={(e) => setConcepto(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl focus:border-[#00288e] focus:ring-1 focus:ring-[#00288e] outline-none text-sm cursor-pointer"
                  >
                    <option value="Cuota Mensual">Cuota Mensual</option>
                    <option value="Multa">Multa</option>
                    <option value="Aporte Extraordinario">Aporte Extraordinario</option>
                    <option value="Alquiler de Salón">Alquiler de Salón</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#191c1e] mb-1">Monto (Bs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#c4c5d5] rounded-xl focus:border-[#00288e] focus:ring-1 focus:ring-[#00288e] outline-none text-sm"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1.5">Estado inicial</label>
                <div className="flex gap-4">
                  <label
                    className={`flex-1 flex items-center justify-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                      selectedStatus === "Pagado"
                        ? "border-[#6cf8bb] bg-[#6cf8bb]/10"
                        : "border-[#c4c5d5]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="status"
                      checked={selectedStatus === "Pagado"}
                      onChange={() => setSelectedStatus("Pagado")}
                    />
                    <span className="text-sm font-semibold text-[#002113]">Pagado</span>
                  </label>
                  <label
                    className={`flex-1 flex items-center justify-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                      selectedStatus === "Pendiente"
                        ? "border-[#00288e] bg-[#dde1ff]/30"
                        : "border-[#c4c5d5]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="status"
                      checked={selectedStatus === "Pendiente"}
                      onChange={() => setSelectedStatus("Pendiente")}
                    />
                    <span className="text-sm font-semibold text-[#444653]">Pendiente</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-[#e0e3e5]">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2.5 border border-[#c4c5d5] text-[#444653] rounded-xl text-sm font-semibold hover:bg-[#f2f4f6] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white rounded-xl text-sm font-semibold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <span className="material-symbols-outlined animate-spin text-[18px]">sync</span>
                      Procesando...
                    </>
                  ) : successMessage ? (
                    <>
                      <span className="material-symbols-outlined text-[18px]">check_circle</span>
                      ¡Registrado!
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-[18px]">save</span>
                      Confirmar Registro
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Recibo de Pago ── */}
      {reciboModal.open && reciboModal.pago && (
        <div className="fixed inset-0 z-[100] overflow-y-auto" role="dialog">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 sm:block sm:p-0">
            <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm" onClick={() => setReciboModal({ open: false, pago: null })}></div>
            <span className="hidden sm:inline-block sm:align-middle sm:h-screen">&#8203;</span>
            <div className="inline-block align-bottom bg-white rounded-xl shadow-xl sm:my-8 sm:align-middle sm:max-w-md sm:w-full border border-slate-200 relative z-10 overflow-hidden">
              <div ref={reciboRef} className="p-8">
                <div className="text-center mb-6">
                  <div className="w-14 h-14 rounded-full bg-[#dde1ff] text-[#00288e] font-bold flex items-center justify-center text-2xl mx-auto mb-2">OTB</div>
                  <h1 className="text-lg font-bold text-[#00288e]">Organización Territorial de Base</h1>
                  <p className="text-xs text-slate-500">Junta Vecinal — Cochabamba, Bolivia</p>
                  <div className="mt-2 inline-block px-3 py-0.5 rounded-full text-xs font-bold bg-[#dde1ff] text-[#00288e]">
                    RECIBO DE PAGO #{String(reciboModal.pago.id).padStart(4, "0")}
                  </div>
                </div>

                <div className="border-t border-dashed border-slate-300 my-4"></div>

                <div className="space-y-1 mb-4">
                  <p className="text-xs text-slate-500 font-medium">VECINO / PROPIETARIO</p>
                  <p className="font-bold text-slate-900">{reciboModal.pago.vecino_nombre || "-"}</p>
                  <p className="text-sm text-slate-500">Mz. {reciboModal.pago.manzano || "-"} — Lote {reciboModal.pago.lote || "-"}</p>
                </div>

                <div className="bg-[#f2f4f6] rounded-xl p-4 space-y-2 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Concepto</span>
                    <span className="font-semibold text-slate-900">{reciboModal.pago.concepto}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Fecha</span>
                    <span className="font-semibold text-slate-900">{new Date(reciboModal.pago.fecha).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Estado</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${reciboModal.pago.estado === "Pagado" ? "bg-[#DCFCE7] text-[#166534]" : "bg-amber-100 text-amber-900"}`}>
                      {reciboModal.pago.estado}
                    </span>
                  </div>
                </div>

                <div className="text-center py-4 border-t border-dashed border-slate-300">
                  <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Total</p>
                  <p className="text-4xl font-extrabold text-[#00288e]">Bs. {Number(reciboModal.pago.monto).toFixed(2)}</p>
                </div>

                <p className="text-center text-xs text-slate-400 mt-4">Documento generado por el sistema de gestión vecinal.</p>
              </div>

              <div className="border-t border-slate-200 px-6 py-4 flex justify-end gap-3 bg-slate-50">
                <button
                  onClick={() => setReciboModal({ open: false, pago: null })}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  onClick={handlePrintWindow}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-[#00288e] hover:brightness-110 flex items-center gap-2 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">print</span>
                  Imprimir Recibo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Comprobante / Voucher de Pago ── */}
      {voucherModal.open && voucherModal.pago && (
        <div className="fixed inset-0 z-[110] overflow-y-auto" role="dialog">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 sm:block sm:p-0">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
              onClick={() => setVoucherModal({ open: false, pago: null })}
            ></div>
            <span className="hidden sm:inline-block sm:align-middle sm:h-screen">&#8203;</span>
            <div className="inline-block align-bottom bg-white rounded-2xl shadow-2xl sm:my-8 sm:align-middle sm:max-w-lg sm:w-full border border-slate-200 relative z-10 overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#dde1ff] text-[#00288e] flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined">receipt</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">Voucher de Pago</h3>
                    <p className="text-xs text-slate-500">Comprobante enviado por el vecino</p>
                  </div>
                </div>
                <button
                  onClick={() => setVoucherModal({ open: false, pago: null })}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="bg-[#f2f4f6] p-4 rounded-xl space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Vecino:</span>
                    <span className="font-bold text-slate-800">{voucherModal.pago.vecino_nombre}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Inmueble:</span>
                    <span className="font-medium text-slate-700">Mz. {voucherModal.pago.manzano || "-"} - Lote {voucherModal.pago.lote || "-"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Concepto:</span>
                    <span className="font-medium text-slate-700">{voucherModal.pago.concepto}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Monto Reportado:</span>
                    <span className="font-extrabold text-[#00288e]">Bs. {Number(voucherModal.pago.monto).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Estado actual:</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${voucherModal.pago.estado === "Pagado" ? "bg-[#DCFCE7] text-[#166534]" : "bg-amber-100 text-amber-900"}`}>
                      {voucherModal.pago.estado}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 tracking-wider mb-2">
                    Foto o Captura de Transferencia / QR
                  </label>
                  <div className="border-2 border-dashed border-slate-200 rounded-xl p-2 bg-slate-50 flex items-center justify-center max-h-80 overflow-auto">
                    {voucherModal.pago.comprobante_url ? (
                      <img
                        src={voucherModal.pago.comprobante_url}
                        alt="Comprobante de pago"
                        className="max-h-72 w-auto object-contain rounded-lg shadow-sm"
                      />
                    ) : (
                      <div className="py-8 text-center text-slate-400">
                        <span className="material-symbols-outlined text-4xl mb-1">image_not_supported</span>
                        <p className="text-xs">No se adjuntó archivo de comprobante.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
                {rejectMode && voucherModal.pago.estado !== "Pagado" && (
                  <form onSubmit={handleRechazarVoucher} className="space-y-3 bg-white p-3.5 rounded-xl border border-[#ba1a1a]/30">
                    <label className="block text-xs font-bold text-[#ba1a1a]">
                      Motivo del rechazo (lo verá el vecino)
                    </label>
                    <input
                      type="text"
                      required
                      value={motivoRechazo}
                      onChange={(e) => setMotivoRechazo(e.target.value)}
                      placeholder="Ej: Captura borrosa, monto incorrecto o transferencia no reflejada"
                      className="w-full px-3 py-2 border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#ba1a1a]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRejectMode(false)}
                        className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={rejecting}
                        className="px-4 py-1.5 bg-[#ba1a1a] hover:bg-[#93000a] text-white rounded-lg text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {rejecting ? "Rechazando..." : "Confirmar rechazo"}
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectMode(false);
                      setVoucherModal({ open: false, pago: null });
                    }}
                    className="px-4 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cerrar
                  </button>
                  {voucherModal.pago.estado === "Pendiente" && !rejectMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => setRejectMode(true)}
                        className="px-4 py-2 bg-white border border-[#ba1a1a] text-[#ba1a1a] hover:bg-red-50 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">cancel</span>
                        Rechazar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (voucherModal.pago) {
                            handleCobrarPago(voucherModal.pago.id);
                            setVoucherModal({ open: false, pago: null });
                          }
                        }}
                        className="px-5 py-2 bg-[#00288e] hover:bg-[#1e40af] text-white rounded-xl text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">verified</span>
                        Aprobar y Marcar como Cobrado
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Configurar QR y Cuenta Bancaria OTB ── */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xl w-full max-w-lg overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#dde1ff] text-[#00288e] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">qr_code_2</span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#191c1e]">Configurar QR y Cuenta de Cobro</h2>
                  <p className="text-xs text-[#444653]">Se mostrará a todos los vecinos en su portal</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveConfigQr} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1.5">
                  Imagen del Código QR del Barrio / OTB
                </label>
                <input
                  ref={qrFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQrFileChange}
                  className="hidden"
                />
                <div
                  onClick={() => qrFileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#c4c5d5] hover:border-[#00288e] rounded-2xl p-4 bg-[#f7f9fb] flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {qrConfig.qr_imagen_url ? (
                    <>
                      <img
                        src={qrConfig.qr_imagen_url}
                        alt="QR de la OTB"
                        className="max-h-48 w-auto object-contain rounded-xl border border-[#c4c5d5] bg-white p-2"
                      />
                      <span className="text-xs font-semibold text-[#00288e]">
                        Clic para cambiar imagen del QR
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-4xl text-[#757684]">add_photo_alternate</span>
                      <span className="text-sm font-semibold text-[#191c1e]">Subir imagen del QR (PNG / JPG)</span>
                      <span className="text-xs text-[#444653]">Genera el QR desde la app de tu banco y súbelo aquí</span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#191c1e] mb-1">Banco</label>
                  <input
                    type="text"
                    required
                    value={qrConfig.banco}
                    onChange={(e) => setQrConfig({ ...qrConfig, banco: e.target.value })}
                    className="w-full px-3.5 py-2 border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#191c1e] mb-1">Número de Cuenta</label>
                  <input
                    type="text"
                    required
                    value={qrConfig.numero_cuenta}
                    onChange={(e) => setQrConfig({ ...qrConfig, numero_cuenta: e.target.value })}
                    className="w-full px-3.5 py-2 border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#191c1e] mb-1">Titular</label>
                  <input
                    type="text"
                    required
                    value={qrConfig.titular}
                    onChange={(e) => setQrConfig({ ...qrConfig, titular: e.target.value })}
                    className="w-full px-3.5 py-2 border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#191c1e] mb-1">NIT / CI</label>
                  <input
                    type="text"
                    value={qrConfig.nit}
                    onChange={(e) => setQrConfig({ ...qrConfig, nit: e.target.value })}
                    className="w-full px-3.5 py-2 border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#191c1e] mb-1">Instrucciones para el vecino</label>
                <input
                  type="text"
                  value={qrConfig.instrucciones}
                  onChange={(e) => setQrConfig({ ...qrConfig, instrucciones: e.target.value })}
                  className="w-full px-3.5 py-2 border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-[#e0e3e5]">
                <button
                  type="button"
                  onClick={() => setQrModalOpen(false)}
                  className="px-4 py-2 border border-[#c4c5d5] text-[#444653] rounded-xl text-sm font-semibold hover:bg-[#f2f4f6] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingQr}
                  className="px-5 py-2 bg-[#1e40af] hover:bg-[#00288e] text-white rounded-xl text-sm font-semibold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]">save</span>
                  {savingQr ? "Guardando..." : "Guardar QR y Cuenta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
