"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";

interface Vecino {
  id: number;
  nombre: string;
  manzano?: string;
  lote?: string;
  estado_cuenta?: string;
  saldo?: string;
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
}

interface Evento {
  id: number;
  tipo: string;
  nombre: string;
  fecha: string;
  hora: string;
  lugar: string;
}

interface ReporteAsistenciaTareas {
  asistencia: {
    totalRegistros: number;
    presentes: number;
    justificadas: number;
    sinJustificar: number;
    porcentajeAsistencia: number;
    porAsamblea: {
      asamblea_id: number;
      nombre: string;
      fecha: string;
      presentes: number;
      justificadas: number;
      ausentes: number;
      total: number;
      porcentaje: number;
    }[];
  };
  tareas: {
    totalAsignaciones: number;
    cumplidas: number;
    incumplidas: number;
    pendientes: number;
    porcentajeCumplidas: number;
    porVecino: {
      vecino_id: number;
      nombre: string;
      manzano?: string;
      lote?: string;
      asignadas: number;
      cumplidas: number;
      incumplidas: number;
      pendientes: number;
    }[];
  };
}

interface ReporteFinanciero {
  resumen: {
    ingresos: number;
    egresos: number;
    saldo: number;
    morosidad: number;
    vecinosConMora: number;
    totalVecinos: number;
  };
  evolucionMensual: {
    mes: string;
    ingresos: number;
    egresos: number;
  }[];
  movimientos: {
    uid: string;
    fecha: string;
    tipo: "Ingreso" | "Egreso";
    concepto: string;
    monto: number;
    saldoAcumulado: number;
  }[];
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvContent =
    "\uFEFF" +
    [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function ReportesPage() {
  const [activeTab, setActiveTab] = useState<"general" | "financiero" | "asistencia">("general");

  // Datos generales
  const [vecinos, setVecinos] = useState<Vecino[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [asambleas, setAsambleas] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"todos" | "pagados" | "pendientes">("todos");

  // Datos Reporte Financiero (Mockup #5)
  const [finModo, setFinModo] = useState<"todos" | "month" | "range">("todos");
  const [finMes, setFinMes] = useState(new Date().toISOString().slice(0, 7));
  const [finDesde, setFinDesde] = useState("");
  const [finHasta, setFinHasta] = useState("");
  const [finData, setFinData] = useState<ReporteFinanciero | null>(null);
  const [loadingFin, setLoadingFin] = useState(false);

  // Datos Asistencia y Tareas (Mockup #4)
  const [atDesde, setAtDesde] = useState("");
  const [atHasta, setAtHasta] = useState("");
  const [atAsambleaId, setAtAsambleaId] = useState("");
  const [atVecinoId, setAtVecinoId] = useState("");
  const [atData, setAtData] = useState<ReporteAsistenciaTareas | null>(null);
  const [loadingAt, setLoadingAt] = useState(false);

  useEffect(() => {
    const fetchReportData = async () => {
      try {
        setLoading(true);
        const [resVecinos, resPagos, resAsambleas] = await Promise.all([
          apiFetch("/vecinos").catch(() => null),
          apiFetch("/pagos").catch(() => null),
          apiFetch("/asambleas").catch(() => null),
        ]);

        if (resVecinos && resVecinos.ok) setVecinos(await resVecinos.json());
        if (resPagos && resPagos.ok) setPagos(await resPagos.json());
        if (resAsambleas && resAsambleas.ok) setAsambleas(await resAsambleas.json());
      } catch (error) {
        console.error("Error al cargar reportes:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchReportData();
  }, []);

  const fetchFinanciero = async () => {
    try {
      setLoadingFin(true);
      const params = new URLSearchParams();
      if (finModo === "month" && finMes) params.set("mes", finMes);
      if (finModo === "range") {
        if (finDesde) params.set("desde", finDesde);
        if (finHasta) params.set("hasta", finHasta);
      }
      const res = await apiFetch(`/reportes/financiero?${params.toString()}`);
      if (res.ok) setFinData(await res.json());
    } catch (err) {
      console.error("Error al cargar reporte financiero:", err);
    } finally {
      setLoadingFin(false);
    }
  };

  const fetchAsistenciaTareas = async () => {
    try {
      setLoadingAt(true);
      const params = new URLSearchParams();
      if (atDesde) params.set("desde", atDesde);
      if (atHasta) params.set("hasta", atHasta);
      if (atAsambleaId) params.set("asambleaId", atAsambleaId);
      if (atVecinoId) params.set("vecinoId", atVecinoId);
      const res = await apiFetch(`/reportes/asistencia-tareas?${params.toString()}`);
      if (res.ok) setAtData(await res.json());
    } catch (err) {
      console.error("Error al cargar reporte de asistencia y tareas:", err);
    } finally {
      setLoadingAt(false);
    }
  };

  useEffect(() => {
    if (activeTab === "financiero" && !finData) fetchFinanciero();
    if (activeTab === "asistencia" && !atData) fetchAsistenciaTareas();
  }, [activeTab]);

  // Exportar Excel (BOM UTF-8) según pestaña activa
  const handleExportExcel = () => {
    const fechaArchivo = new Date().toISOString().split("T")[0];
    if (activeTab === "financiero" && finData) {
      const headers = ["Fecha", "Tipo", "Concepto", "Monto (BOB)", "Saldo Acumulado (BOB)"];
      const rows = finData.movimientos.map((m) => [
        m.fecha,
        m.tipo,
        `"${(m.concepto || "").replace(/"/g, '""')}"`,
        m.tipo === "Ingreso" ? Number(m.monto).toFixed(2) : `-${Number(m.monto).toFixed(2)}`,
        Number(m.saldoAcumulado).toFixed(2),
      ]);
      downloadCsv(`Reporte_Financiero_OTB_${fechaArchivo}.csv`, headers, rows);
      return;
    }

    if (activeTab === "asistencia" && atData) {
      const headers = ["Vecino", "Manzano", "Lote", "Tareas Asignadas", "Cumplidas", "Incumplidas", "Pendientes"];
      const rows = atData.tareas.porVecino.map((v) => [
        `"${(v.nombre || "").replace(/"/g, '""')}"`,
        `"${v.manzano || "-"}"`,
        `"${v.lote || "-"}"`,
        v.asignadas,
        v.cumplidas,
        v.incumplidas,
        v.pendientes,
      ]);
      downloadCsv(`Reporte_Asistencia_Tareas_OTB_${fechaArchivo}.csv`, headers, rows);
      return;
    }

    const headers = ["ID", "Fecha", "Vecino", "Manzano", "Lote", "Concepto", "Monto (BOB)", "Estado"];
    const rows = pagos.map((p) => [
      p.id,
      new Date(p.fecha).toLocaleDateString(),
      `"${(p.vecino_nombre || "").replace(/"/g, '""')}"`,
      `"${p.manzano || ""}"`,
      `"${p.lote || ""}"`,
      `"${(p.concepto || "").replace(/"/g, '""')}"`,
      Number(p.monto).toFixed(2),
      p.estado,
    ]);
    downloadCsv(`Reporte_General_OTB_${fechaArchivo}.csv`, headers, rows);
  };

  // Cálculos generales existentes
  const pagosPagados = pagos.filter((p) => p.estado?.toLowerCase() === "pagado");
  const pagosPendientes = pagos.filter((p) => p.estado?.toLowerCase() === "pendiente");
  const totalRecaudado = pagosPagados.reduce((acc, curr) => acc + Number(curr.monto || 0), 0);
  const totalPendiente = pagosPendientes.reduce((acc, curr) => acc + Number(curr.monto || 0), 0);
  const totalFacturado = totalRecaudado + totalPendiente;
  const tasaCumplimiento =
    totalFacturado > 0 ? Math.round((totalRecaudado / totalFacturado) * 100) : 0;
  const tasaMorosidad =
    totalFacturado > 0 ? Math.round((totalPendiente / totalFacturado) * 100) : 0;

  const conceptosMap: { [key: string]: { total: number; count: number } } = {};
  pagos.forEach((p) => {
    const c = p.concepto || "Otro";
    if (!conceptosMap[c]) conceptosMap[c] = { total: 0, count: 0 };
    conceptosMap[c].total += Number(p.monto || 0);
    conceptosMap[c].count += 1;
  });

  const pagosFiltrados = pagos.filter((p) => {
    if (filterStatus === "pagados") return p.estado?.toLowerCase() === "pagado";
    if (filterStatus === "pendientes") return p.estado?.toLowerCase() === "pendiente";
    return true;
  });

  // Opciones meses para filtro financiero
  const ahora = new Date();
  const mesesOpciones = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    return { val, label: label.charAt(0).toUpperCase() + label.slice(1) };
  });

  // Helpers gráfico de línea SVG financiero
  const evo = finData?.evolucionMensual || [];
  const maxEvo = Math.max(100, ...evo.flatMap((e) => [e.ingresos, e.egresos]));
  const getSvgPoint = (idx: number, val: number, total: number) => {
    const x = total <= 1 ? 400 : 80 + (idx * 650) / (total - 1);
    const y = 230 - (val / maxEvo) * 190;
    return { x, y };
  };

  return (
    <main className="flex-1 p-4 lg:p-8 max-w-[1280px] mx-auto space-y-6">
      {/* Header + Botones Exportar arriba a la derecha */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[#00288e] font-semibold text-xs uppercase tracking-wider">
            Auditoría y Estadísticas
          </span>
          <h1 className="text-3xl font-bold text-[#191c1e] mt-1">Panel de Reportes</h1>
          <p className="text-[#444653] text-base">
            Información financiera, asistencia y cumplimiento de tareas de la Junta Vecinal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2.5 bg-white border border-[#1e40af] text-[#1e40af] rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-[#dde1ff]/30 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">table_view</span>
            <span>Exportar Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
            <span>Imprimir PDF</span>
          </button>
        </div>
      </div>

      {/* Pestañas de Reportes */}
      <div className="border-b border-[#c4c5d5] flex flex-wrap items-center gap-4 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab("general")}
          className={`px-4 py-2.5 text-sm flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === "general"
              ? "text-[#00288e] font-bold border-[#00288e]"
              : "text-[#444653] font-medium border-transparent hover:text-[#00288e]"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">assessment</span>
          <span>Resumen General</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("financiero")}
          className={`px-4 py-2.5 text-sm flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === "financiero"
              ? "text-[#00288e] font-bold border-[#00288e]"
              : "text-[#444653] font-medium border-transparent hover:text-[#00288e]"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">account_balance</span>
          <span>Reporte Financiero (Ingresos vs. Egresos)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("asistencia")}
          className={`px-4 py-2.5 text-sm flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === "asistencia"
              ? "text-[#00288e] font-bold border-[#00288e]"
              : "text-[#444653] font-medium border-transparent hover:text-[#00288e]"
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">fact_check</span>
          <span>Asistencia y Tareas</span>
        </button>
      </div>

      {/* ══════════════ PESTAÑA 1: RESUMEN GENERAL ══════════════ */}
      {activeTab === "general" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-[#c4c5d5] shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <span className="material-symbols-outlined text-[#00288e] p-2 bg-[#dde1ff] rounded-lg">
                  payments
                </span>
                <span className="text-[#006c49] text-xs font-bold bg-[#6cf8bb]/30 px-2.5 py-0.5 rounded-full">
                  {tasaCumplimiento}% Recaudado
                </span>
              </div>
              <div className="text-xs font-medium text-[#444653]">Recaudación Cobrada</div>
              <div className="text-2xl font-bold text-[#00288e] mt-1">
                {loading ? "..." : `Bs. ${totalRecaudado.toFixed(2)}`}
              </div>
              <p className="text-[11px] text-[#444653] mt-1">
                {pagosPagados.length} recibos cobrados
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-[#c4c5d5] shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <span className="material-symbols-outlined text-[#ba1a1a] p-2 bg-[#ffdad6] rounded-lg">
                  warning
                </span>
                <span className="text-[#ba1a1a] text-xs font-bold bg-[#ffdad6] px-2.5 py-0.5 rounded-full">
                  {tasaMorosidad}% Mora
                </span>
              </div>
              <div className="text-xs font-medium text-[#444653]">Deuda Pendiente / Multas</div>
              <div className="text-2xl font-bold text-[#ba1a1a] mt-1">
                {loading ? "..." : `Bs. ${totalPendiente.toFixed(2)}`}
              </div>
              <p className="text-[11px] text-[#444653] mt-1">
                {pagosPendientes.length} cobros pendientes
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-[#c4c5d5] shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <span className="material-symbols-outlined text-[#006c49] p-2 bg-[#6cf8bb]/30 rounded-lg">
                  group
                </span>
              </div>
              <div className="text-xs font-medium text-[#444653]">Padrón de Vecinos</div>
              <div className="text-2xl font-bold text-[#191c1e] mt-1">
                {loading ? "..." : `${vecinos.length} Familias`}
              </div>
              <p className="text-[11px] text-[#444653] mt-1">Registrados en el sistema</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-[#c4c5d5] shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <span className="material-symbols-outlined text-[#00288e] p-2 bg-[#dde1ff] rounded-lg">
                  how_to_reg
                </span>
              </div>
              <div className="text-xs font-medium text-[#444653]">Asambleas Registradas</div>
              <div className="text-2xl font-bold text-[#191c1e] mt-1">
                {loading ? "..." : `${asambleas.length} Eventos`}
              </div>
              <p className="text-[11px] text-[#444653] mt-1">Reuniones convocadas</p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-[#c4c5d5] shadow-sm">
            <h3 className="text-lg font-bold text-[#191c1e] mb-1">
              Distribución de Ingresos por Concepto
            </h3>
            <p className="text-xs text-[#444653] mb-4">
              Montos totales emitidos según el tipo de aporte
            </p>
            <div className="space-y-4">
              {Object.keys(conceptosMap).length === 0 ? (
                <p className="text-sm text-[#444653] py-4">No hay conceptos registrados aún.</p>
              ) : (
                Object.entries(conceptosMap).map(([concepto, data]) => {
                  const pct =
                    totalFacturado > 0 ? Math.round((data.total / totalFacturado) * 100) : 0;
                  return (
                    <div key={concepto} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold text-[#191c1e]">
                          {concepto}{" "}
                          <span className="text-xs text-[#444653] font-normal">
                            ({data.count} pagos)
                          </span>
                        </span>
                        <span className="font-bold text-[#00288e]">
                          Bs. {data.total.toFixed(2)}{" "}
                          <span className="text-xs text-[#444653] font-normal">({pct}%)</span>
                        </span>
                      </div>
                      <div className="w-full bg-[#f2f4f6] rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-[#00288e] h-full rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#c4c5d5] shadow-sm overflow-hidden">
            <div className="p-6 border-b border-[#c4c5d5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[#191c1e]">Listado Detallado de Pagos</h3>
                <p className="text-xs text-[#444653]">
                  Mostrando {pagosFiltrados.length} de {pagos.length} movimientos
                </p>
              </div>
              <div className="flex gap-2">
                {(["todos", "pagados", "pendientes"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setFilterStatus(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                      filterStatus === st
                        ? "bg-[#00288e] text-white"
                        : "bg-[#f2f4f6] text-[#444653] hover:bg-[#e6e8ea]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5] sticky top-0">
                  <tr>
                    <th className="px-6 py-3 text-xs font-semibold text-[#444653] uppercase">
                      Vecino
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold text-[#444653] uppercase">
                      Concepto
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold text-[#444653] uppercase">
                      Fecha
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold text-[#444653] uppercase text-right">
                      Monto
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold text-[#444653] uppercase text-center">
                      Estado
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c4c5d5]/40 text-sm">
                  {pagosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-[#444653]">
                        No hay registros en esta categoría.
                      </td>
                    </tr>
                  ) : (
                    pagosFiltrados.map((p) => (
                      <tr key={p.id} className="hover:bg-[#f2f4f6]/50">
                        <td className="px-6 py-3.5 font-semibold text-[#191c1e]">
                          {p.vecino_nombre || "Sin nombre"}
                          <span className="block text-[11px] font-normal text-[#444653]">
                            Mz: {p.manzano || "-"} | Lote: {p.lote || "-"}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-[#444653]">{p.concepto}</td>
                        <td className="px-6 py-3.5 text-xs text-[#444653]">
                          {new Date(p.fecha).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-3.5 text-right font-bold text-[#191c1e]">
                          Bs. {Number(p.monto).toFixed(2)}
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <span
                            className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                              p.estado?.toLowerCase() === "pagado"
                                ? "bg-[#DCFCE7] text-[#166534]"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {p.estado}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ══════════════ PESTAÑA 2: REPORTE FINANCIERO (MOCKUP #5) ══════════════ */}
      {activeTab === "financiero" && (
        <div className="space-y-6">
          {/* Filtros de periodo */}
          <section className="bg-white border border-[#c4c5d5] rounded-2xl p-5 shadow-sm print:hidden">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#191c1e] mb-1">
                  Tipo de periodo
                </label>
                <select
                  value={finModo}
                  onChange={(e) => setFinModo(e.target.value as any)}
                  className="w-full px-3 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                >
                  <option value="todos">Todo el historial</option>
                  <option value="month">Por mes</option>
                  <option value="range">Rango de fechas</option>
                </select>
              </div>

              {finModo === "month" && (
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-[#191c1e] mb-1">Mes</label>
                  <select
                    value={finMes}
                    onChange={(e) => setFinMes(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                  >
                    {mesesOpciones.map((m) => (
                      <option key={m.val} value={m.val}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {finModo === "range" && (
                <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#191c1e] mb-1">
                      Desde
                    </label>
                    <input
                      type="date"
                      value={finDesde}
                      onChange={(e) => setFinDesde(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#191c1e] mb-1">
                      Hasta
                    </label>
                    <input
                      type="date"
                      value={finHasta}
                      onChange={(e) => setFinHasta(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                    />
                  </div>
                </div>
              )}

              <div className="md:col-span-3">
                <button
                  type="button"
                  onClick={fetchFinanciero}
                  className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">filter_alt</span>
                  <span>Aplicar</span>
                </button>
              </div>
            </div>
          </section>

          {loadingFin || !finData ? (
            <div className="bg-white rounded-2xl p-10 border border-[#c4c5d5] text-center text-sm text-[#444653]">
              Calculando reporte financiero...
            </div>
          ) : (
            <>
              {/* 4 Indicadores */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white border border-[#c4c5d5] rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#444653]">Ingresos</span>
                    <span className="w-10 h-10 rounded-xl bg-[#6cf8bb]/40 text-[#005236] flex items-center justify-center">
                      <span className="material-symbols-outlined">trending_up</span>
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#191c1e] mt-3">
                    Bs. {finData.resumen.ingresos.toFixed(2)}
                  </p>
                  <p className="text-xs text-[#00714d] mt-1">Recaudación cobrada en el periodo</p>
                </div>

                <div className="bg-white border border-[#c4c5d5] rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#444653]">Egresos</span>
                    <span className="w-10 h-10 rounded-xl bg-[#ffdad6] text-[#93000a] flex items-center justify-center">
                      <span className="material-symbols-outlined">trending_down</span>
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#191c1e] mt-3">
                    Bs. {finData.resumen.egresos.toFixed(2)}
                  </p>
                  <p className="text-xs text-[#93000a] mt-1">Gastos ejecutados con respaldo</p>
                </div>

                <div className="bg-white border border-[#c4c5d5] rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#444653]">Saldo</span>
                    <span className="w-10 h-10 rounded-xl bg-[#dde1ff] text-[#00288e] flex items-center justify-center">
                      <span className="material-symbols-outlined">account_balance_wallet</span>
                    </span>
                  </div>
                  <p
                    className={`text-3xl font-bold mt-3 ${
                      finData.resumen.saldo >= 0 ? "text-[#00288e]" : "text-[#ba1a1a]"
                    }`}
                  >
                    Bs. {finData.resumen.saldo.toFixed(2)}
                  </p>
                  <p className="text-xs text-[#444653] mt-1">Balance neto del periodo</p>
                </div>

                <div className="bg-white border border-[#c4c5d5] rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#444653]">Morosidad</span>
                    <span className="w-10 h-10 rounded-xl bg-[#ffdad7] text-[#930013] flex items-center justify-center">
                      <span className="material-symbols-outlined">warning</span>
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#93000a] mt-3">
                    {finData.resumen.morosidad}%
                  </p>
                  <p className="text-xs text-[#444653] mt-1">
                    {finData.resumen.vecinosConMora} de {finData.resumen.totalVecinos} vecinos con deuda
                  </p>
                </div>
              </section>

              {/* Gráfico de línea mensual Ingresos vs Egresos */}
              <section className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#191c1e]">
                      Evolución mensual: Ingresos vs. Egresos
                    </h2>
                    <p className="text-xs text-[#444653]">
                      Comparativa de los últimos meses (en Bolivianos)
                    </p>
                  </div>
                  <div className="flex items-center gap-5 text-xs font-semibold">
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-[#006c49]" /> Ingresos
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-[#ba1a1a]" /> Egresos
                    </span>
                  </div>
                </div>

                {evo.length === 0 ? (
                  <p className="text-sm text-[#757684] py-8 text-center">
                    Sin movimientos mensuales suficientes para graficar.
                  </p>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <svg className="w-full min-w-[540px] h-64" viewBox="0 0 800 265">
                      {[30, 80, 130, 180].map((y) => (
                        <line
                          key={y}
                          x1="60"
                          x2="760"
                          y1={y}
                          y2={y}
                          stroke="#e0e3e5"
                          strokeDasharray="4 4"
                        />
                      ))}
                      <line x1="60" x2="760" y1="230" y2="230" stroke="#c4c5d5" strokeWidth="1.5" />

                      <polyline
                        fill="none"
                        stroke="#006c49"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={evo
                          .map((e, i) => {
                            const p = getSvgPoint(i, e.ingresos, evo.length);
                            return `${p.x},${p.y}`;
                          })
                          .join(" ")}
                      />
                      <polyline
                        fill="none"
                        stroke="#ba1a1a"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={evo
                          .map((e, i) => {
                            const p = getSvgPoint(i, e.egresos, evo.length);
                            return `${p.x},${p.y}`;
                          })
                          .join(" ")}
                      />
                      {evo.map((e, i) => {
                        const pIng = getSvgPoint(i, e.ingresos, evo.length);
                        const pEgr = getSvgPoint(i, e.egresos, evo.length);
                        return (
                          <g key={e.mes}>
                            <circle cx={pIng.x} cy={pIng.y} r="5" fill="#006c49" stroke="#fff" strokeWidth="2" />
                            <circle cx={pEgr.x} cy={pEgr.y} r="5" fill="#ba1a1a" stroke="#fff" strokeWidth="2" />
                            <text
                              x={pIng.x}
                              y="252"
                              textAnchor="middle"
                              className="fill-[#444653] text-[12px] font-semibold"
                            >
                              {e.mes}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                )}
              </section>

              {/* Tabla de movimientos con saldo acumulado */}
              <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
                <div className="p-5 border-b border-[#c4c5d5] flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#191c1e]">Detalle de movimientos</h2>
                    <p className="text-xs text-[#444653]">
                      Registro cronológico de ingresos y egresos con saldo acumulado
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#444653] bg-[#f2f4f6] px-3 py-1 rounded-lg">
                    {finData.movimientos.length} movimientos
                  </span>
                </div>

                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5] sticky top-0">
                      <tr>
                        <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase">
                          Fecha
                        </th>
                        <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase">
                          Tipo
                        </th>
                        <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase">
                          Concepto
                        </th>
                        <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase text-right">
                          Monto
                        </th>
                        <th className="px-6 py-3.5 text-xs font-semibold text-[#444653] uppercase text-right">
                          Saldo acumulado
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#c4c5d5]/50 text-sm">
                      {finData.movimientos.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-8 text-center text-[#444653]">
                            No hay movimientos en el periodo seleccionado.
                          </td>
                        </tr>
                      ) : (
                        finData.movimientos.map((m) => (
                          <tr key={m.uid} className="hover:bg-[#f2f4f6]/70">
                            <td className="px-6 py-3.5 whitespace-nowrap">{m.fecha}</td>
                            <td className="px-6 py-3.5 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                  m.tipo === "Ingreso"
                                    ? "bg-[#6cf8bb] text-[#005236]"
                                    : "bg-[#ffdad6] text-[#93000a]"
                                }`}
                              >
                                {m.tipo}
                              </span>
                            </td>
                            <td className="px-6 py-3.5 text-[#191c1e]">{m.concepto}</td>
                            <td
                              className={`px-6 py-3.5 font-semibold text-right whitespace-nowrap ${
                                m.tipo === "Ingreso" ? "text-[#00714d]" : "text-[#93000a]"
                              }`}
                            >
                              {m.tipo === "Ingreso" ? "+" : "-"} Bs. {Number(m.monto).toFixed(2)}
                            </td>
                            <td className="px-6 py-3.5 font-semibold text-right whitespace-nowrap text-[#191c1e]">
                              Bs. {Number(m.saldoAcumulado).toFixed(2)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* ══════════════ PESTAÑA 3: ASISTENCIA Y TAREAS (MOCKUP #4) ══════════════ */}
      {activeTab === "asistencia" && (
        <div className="space-y-6">
          {/* Filtros */}
          <section className="bg-white border border-[#c4c5d5] rounded-2xl p-5 shadow-sm print:hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-[#191c1e] mb-1">Desde</label>
                <input
                  type="date"
                  value={atDesde}
                  onChange={(e) => setAtDesde(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#191c1e] mb-1">Hasta</label>
                <input
                  type="date"
                  value={atHasta}
                  onChange={(e) => setAtHasta(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#191c1e] mb-1">Asamblea</label>
                <select
                  value={atAsambleaId}
                  onChange={(e) => setAtAsambleaId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                >
                  <option value="">Todas las asambleas</option>
                  {asambleas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre} ({a.fecha})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#191c1e] mb-1">Vecino</label>
                <select
                  value={atVecinoId}
                  onChange={(e) => setAtVecinoId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#c4c5d5] rounded-xl text-sm outline-none focus:border-[#00288e]"
                >
                  <option value="">Todos los vecinos</option>
                  {vecinos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <button
                  type="button"
                  onClick={fetchAsistenciaTareas}
                  className="w-full px-4 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">filter_alt</span>
                  <span>Aplicar</span>
                </button>
              </div>
            </div>
          </section>

          {loadingAt || !atData ? (
            <div className="bg-white rounded-2xl p-10 border border-[#c4c5d5] text-center text-sm text-[#444653]">
              Cargando reporte de asistencia y tareas...
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Bloque (a) Asistencia */}
              <section className="lg:col-span-6 bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#191c1e]">
                      (a) Asistencia a Asambleas
                    </h2>
                    <p className="text-xs text-[#444653]">
                      {atData.asistencia.totalRegistros} registros evaluados
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#dde1ff] text-[#00288e] text-sm font-bold">
                    {atData.asistencia.porcentajeAsistencia}% asistencia
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-[#f2f4f6] p-3.5 rounded-xl">
                    <p className="text-[11px] font-semibold text-[#444653]">Presentes</p>
                    <p className="text-xl font-bold text-[#006c49] mt-1">
                      {atData.asistencia.presentes}
                    </p>
                  </div>
                  <div className="bg-[#f2f4f6] p-3.5 rounded-xl">
                    <p className="text-[11px] font-semibold text-[#444653]">Justificadas</p>
                    <p className="text-xl font-bold text-[#00288e] mt-1">
                      {atData.asistencia.justificadas}
                    </p>
                  </div>
                  <div className="bg-[#f2f4f6] p-3.5 rounded-xl">
                    <p className="text-[11px] font-semibold text-[#444653]">Sin justificar</p>
                    <p className="text-xl font-bold text-[#ba1a1a] mt-1">
                      {atData.asistencia.sinJustificar}
                    </p>
                  </div>
                </div>

                {/* Gráfico de barras por asamblea */}
                <div className="pt-2">
                  <p className="text-xs font-semibold text-[#444653] mb-3">
                    Porcentaje de asistencia por asamblea
                  </p>
                  {atData.asistencia.porAsamblea.length === 0 ? (
                    <p className="text-xs text-[#757684] py-6 text-center">
                      No hay registros de asistencia para los filtros elegidos.
                    </p>
                  ) : (
                    <div className="flex items-end justify-around gap-3 h-44 border-b border-[#c4c5d5] pb-2 px-2">
                      {atData.asistencia.porAsamblea.map((a) => (
                        <div
                          key={a.asamblea_id}
                          className="flex flex-col items-center gap-1.5 h-full justify-end flex-1 max-w-[72px]"
                        >
                          <span className="text-[11px] font-bold text-[#00288e]">
                            {a.porcentaje}%
                          </span>
                          <div className="w-full flex justify-center items-end h-28">
                            <div
                              className="w-8 bg-[#1e40af] rounded-t-md transition-all"
                              style={{ height: `${Math.max(8, a.porcentaje)}%` }}
                              title={`${a.nombre}: ${a.presentes}/${a.total}`}
                            />
                          </div>
                          <span className="text-[10px] text-[#444653] truncate w-full text-center">
                            {a.fecha}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* Bloque (b) Cumplimiento de Tareas */}
              <section className="lg:col-span-6 bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#191c1e]">
                      (b) Cumplimiento de Tareas
                    </h2>
                    <p className="text-xs text-[#444653]">
                      {atData.tareas.totalAsignaciones} asignaciones registradas
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#6cf8bb] text-[#005236] text-sm font-bold">
                    {atData.tareas.porcentajeCumplidas}% cumplidas
                  </span>
                </div>

                <div className="overflow-x-auto max-h-72 border border-[#c4c5d5] rounded-xl">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5] sticky top-0">
                      <tr>
                        <th className="px-4 py-2.5 text-xs font-semibold text-[#444653] uppercase">
                          Vecino
                        </th>
                        <th className="px-4 py-2.5 text-xs font-semibold text-[#444653] uppercase text-center">
                          Asignadas
                        </th>
                        <th className="px-4 py-2.5 text-xs font-semibold text-[#444653] uppercase text-center">
                          Cumplidas
                        </th>
                        <th className="px-4 py-2.5 text-xs font-semibold text-[#444653] uppercase text-center">
                          Incumplidas
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#c4c5d5]/50">
                      {atData.tareas.porVecino.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-xs text-[#444653]">
                            No hay tareas asignadas para los filtros seleccionados.
                          </td>
                        </tr>
                      ) : (
                        atData.tareas.porVecino.map((v) => (
                          <tr key={v.vecino_id} className="hover:bg-[#f2f4f6]/60">
                            <td className="px-4 py-2.5 font-medium text-[#191c1e]">
                              {v.nombre}
                              <span className="block text-[11px] text-[#757684]">
                                Mz. {v.manzano || "-"} • Lote {v.lote || "-"}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-center font-semibold">
                              {v.asignadas}
                            </td>
                            <td className="px-4 py-2.5 text-center font-bold text-[#006c49]">
                              {v.cumplidas}
                            </td>
                            <td className="px-4 py-2.5 text-center font-bold text-[#ba1a1a]">
                              {v.incumplidas}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
