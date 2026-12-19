"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";

interface EgresoPublico {
  id: number;
  concepto: string;
  categoria: string;
  monto: number | string;
  fecha: string;
  tiene_respaldo: boolean;
}

interface ComparativoMes {
  mes: string;
  ingresos: number;
  egresos: number;
}

export default function VecinoRendicionPage() {
  const [periodo, setPeriodo] = useState("todos");
  const [ingresosPeriodo, setIngresosPeriodo] = useState(0);
  const [egresosPeriodo, setEgresosPeriodo] = useState(0);
  const [saldoActualJunta, setSaldoActualJunta] = useState(0);
  const [comparativo, setComparativo] = useState<ComparativoMes[]>([]);
  const [egresosDetalle, setEgresosDetalle] = useState<EgresoPublico[]>([]);
  const [loading, setLoading] = useState(true);

  const ahora = new Date();
  const mesesOpciones = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    return { val, label: label.charAt(0).toUpperCase() + label.slice(1) };
  });

  const fetchRendicion = async () => {
    try {
      setLoading(true);
      const q = periodo !== "todos" ? `?periodo=${periodo}` : "";
      const res = await apiFetch(`/egresos/rendicion${q}`);
      if (res.ok) {
        const data = await res.json();
        setIngresosPeriodo(Number(data.ingresosPeriodo || 0));
        setEgresosPeriodo(Number(data.egresosPeriodo || 0));
        setSaldoActualJunta(Number(data.saldoActualJunta || 0));
        setComparativo(data.comparativoMensual || []);
        setEgresosDetalle(data.egresosDetalle || []);
      }
    } catch (err) {
      console.error("Error al cargar rendición de cuentas:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRendicion();
  }, [periodo]);

  const maxValorGrafico = Math.max(
    1,
    ...comparativo.flatMap((c) => [c.ingresos, c.egresos])
  );

  const porcentajeEjecutado =
    ingresosPeriodo > 0 ? Math.round((egresosPeriodo / ingresosPeriodo) * 100) : 0;

  const formatMesCorto = (ym: string) => {
    const [y, m] = ym.split("-").map(Number);
    const d = new Date(y, (m || 1) - 1, 1);
    const txt = d.toLocaleDateString("es-ES", { month: "long" });
    return txt.charAt(0).toUpperCase() + txt.slice(1);
  };

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 space-y-8">
      {/* Header & Controls */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-[#191c1e]">Rendición de cuentas</h1>
          <p className="text-sm md:text-base text-[#444653] max-w-2xl">
            Resumen claro y transparente de los ingresos recaudados y gastos ejecutados por nuestra junta vecinal.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-[#444653]" htmlFor="period-select">
              Periodo
            </label>
            <select
              id="period-select"
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
              className="px-4 py-2.5 bg-white border border-[#c4c5d5] rounded-xl text-sm font-semibold text-[#191c1e] focus:border-[#00288e] outline-none cursor-pointer"
            >
              <option value="todos">Todo el historial</option>
              <option value={String(ahora.getFullYear())}>
                Gestión {ahora.getFullYear()}
              </option>
              {mesesOpciones.map((m) => (
                <option key={m.val} value={m.val}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-5 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white font-semibold text-sm rounded-xl flex items-center gap-2 transition-colors shadow-sm cursor-pointer print:hidden"
          >
            <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
            <span>Descargar informe PDF</span>
          </button>
        </div>
      </section>

      {/* 3 Tarjetas Resumen */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#444653]">Ingresos recaudados</p>
              <p className="text-3xl font-bold text-[#191c1e] mt-1">
                Bs {ingresosPeriodo.toFixed(2)}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#6cf8bb] text-[#005236] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined">trending_up</span>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-3 border-t border-[#e6e8ea]">
            <span className="px-2.5 py-0.5 rounded-full bg-[#6cf8bb] text-[#005236] text-xs font-semibold">
              Transparente
            </span>
            <span className="text-xs text-[#444653]">Aportes y cuotas del periodo</span>
          </div>
        </div>

        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#444653]">Egresos ejecutados</p>
              <p className="text-3xl font-bold text-[#191c1e] mt-1">
                Bs {egresosPeriodo.toFixed(2)}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#ffdad6] text-[#93000a] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined">receipt_long</span>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-3 border-t border-[#e6e8ea]">
            <span className="px-2.5 py-0.5 rounded-full bg-[#e6e8ea] text-[#444653] text-xs font-semibold">
              {porcentajeEjecutado}% del ingreso
            </span>
            <span className="text-xs text-[#444653]">Gastos con respaldo</span>
          </div>
        </div>

        <div className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#444653]">Saldo actual de la junta</p>
              <p
                className={`text-3xl font-bold mt-1 ${
                  saldoActualJunta >= 0 ? "text-[#00288e]" : "text-[#ba1a1a]"
                }`}
              >
                Bs {saldoActualJunta.toFixed(2)}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#dde1ff] text-[#173bab] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined">account_balance_wallet</span>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-3 border-t border-[#e6e8ea]">
            <span className="px-2.5 py-0.5 rounded-full bg-[#dde1ff] text-[#173bab] text-xs font-semibold">
              Fondo disponible
            </span>
            <span className="text-xs text-[#444653]">En caja y cuenta bancaria</span>
          </div>
        </div>
      </section>

      {/* Gráfico de barras Ingresos vs Egresos por mes */}
      <section className="bg-white border border-[#c4c5d5] rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#191c1e]">
              Comparativo mensual: Ingresos contra Egresos
            </h2>
            <p className="text-sm text-[#444653]">
              Evolución de los últimos meses registrados en Bolivianos (Bs.)
            </p>
          </div>
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#191c1e]">
              <span className="w-3 h-3 rounded-xs bg-[#006c49] inline-block"></span>
              <span>Ingresos</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#191c1e]">
              <span className="w-3 h-3 rounded-xs bg-[#b8c4ff] inline-block"></span>
              <span>Egresos</span>
            </div>
          </div>
        </div>

        {comparativo.length === 0 ? (
          <p className="text-sm text-[#757684] py-8 text-center">
            Aún no hay suficientes movimientos mensuales para graficar.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 items-end h-60 border-b border-[#c4c5d5] pb-3 px-2">
            {comparativo.map((c) => {
              const hIng = Math.max(8, Math.round((c.ingresos / maxValorGrafico) * 100));
              const hEgr = Math.max(8, Math.round((c.egresos / maxValorGrafico) * 100));
              return (
                <div key={c.mes} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="flex items-end gap-2 w-full justify-center h-44">
                    <div
                      className="w-7 bg-[#006c49] rounded-t-md transition-all"
                      style={{ height: `${hIng}%` }}
                      title={`Ingresos ${c.mes}: Bs. ${c.ingresos.toFixed(2)}`}
                    />
                    <div
                      className="w-7 bg-[#b8c4ff] rounded-t-md transition-all"
                      style={{ height: `${hEgr}%` }}
                      title={`Egresos ${c.mes}: Bs. ${c.egresos.toFixed(2)}`}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#444653]">
                    {formatMesCorto(c.mes)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Tabla de Egresos del Periodo (sin datos personales) */}
      <section className="bg-white border border-[#c4c5d5] rounded-2xl shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#c4c5d5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#191c1e]">Detalle de egresos del periodo</h2>
            <p className="text-sm text-[#444653]">
              Gastos ejecutados para el mantenimiento y mejora del barrio (sin datos personales).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f2f4f6] text-xs font-semibold text-[#444653]">
            <span className="material-symbols-outlined text-base text-[#006c49]">verified</span>
            Respaldado por la directiva
          </span>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#444653]">
              Cargando detalle de rendición...
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5]">
                <tr>
                  <th className="py-3.5 px-6 text-xs font-semibold text-[#191c1e] uppercase">
                    Fecha
                  </th>
                  <th className="py-3.5 px-6 text-xs font-semibold text-[#191c1e] uppercase">
                    Concepto
                  </th>
                  <th className="py-3.5 px-6 text-xs font-semibold text-[#191c1e] uppercase">
                    Categoría
                  </th>
                  <th className="py-3.5 px-6 text-xs font-semibold text-[#191c1e] uppercase text-right">
                    Monto en Bs.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6e8ea]">
                {egresosDetalle.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-6 text-center text-sm text-[#444653]">
                      No se registraron egresos en este periodo.
                    </td>
                  </tr>
                ) : (
                  egresosDetalle.map((eg) => (
                    <tr key={eg.id} className="hover:bg-[#f2f4f6]/70 transition-colors">
                      <td className="py-4 px-6 text-sm text-[#444653] whitespace-nowrap">
                        {eg.fecha}
                      </td>
                      <td className="py-4 px-6 text-sm text-[#191c1e] font-medium">
                        {eg.concepto}
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#dde1ff] text-[#173bab] text-xs font-semibold">
                          {eg.categoria}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-sm font-bold text-[#191c1e] text-right whitespace-nowrap">
                        Bs {Number(eg.monto).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-[#f2f4f6] border-t border-[#c4c5d5]">
                <tr>
                  <td className="py-4 px-6 text-sm font-bold text-[#191c1e]" colSpan={3}>
                    Total egresos ejecutados en el periodo
                  </td>
                  <td className="py-4 px-6 text-base font-bold text-[#191c1e] text-right">
                    Bs {egresosPeriodo.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </section>
    </main>
  );
}
