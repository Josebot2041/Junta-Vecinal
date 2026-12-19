"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";

interface CargoDirectiva {
  id: number;
  cargo: string;
  descripcion_rol?: string;
  vecino_id?: number | null;
  vecino_nombre?: string | null;
  vecino_ci?: string | null;
  fecha_inicio?: string | null;
}

interface PermisoRow {
  id?: number;
  rol_cargo: string;
  modulo: string;
  ver: boolean;
  crear: boolean;
  editar: boolean;
  eliminar: boolean;
}

interface VecinoOption {
  id: number;
  nombre: string;
  ci?: string;
  manzano?: string;
  lote?: string;
  tiene_cuenta_activa?: boolean;
}

const MODULOS = [
  { name: "Vecinos", icon: "group" },
  { name: "Asambleas", icon: "event_note" },
  { name: "Asistencia", icon: "how_to_reg" },
  { name: "Pagos", icon: "payments" },
  { name: "Egresos", icon: "receipt_long" },
  { name: "Tareas", icon: "task_alt" },
  { name: "Comunicados", icon: "campaign" },
  { name: "Reportes", icon: "assessment" },
];

const CARGOS = ["Presidente", "Secretario de actas", "Tesorero", "Vocales"];
const ACCIONES: { key: "ver" | "crear" | "editar" | "eliminar"; label: string }[] = [
  { key: "ver", label: "Ver" },
  { key: "crear", label: "Crear" },
  { key: "editar", label: "Editar" },
  { key: "eliminar", label: "Eliminar" },
];

const getCargoIcon = (cargo: string) => {
  if (cargo === "Presidente") return "gavel";
  if (cargo === "Secretario de actas") return "description";
  if (cargo === "Tesorero") return "account_balance_wallet";
  return "groups";
};

export default function CargosYPermisosPage() {
  const [directiva, setDirectiva] = useState<CargoDirectiva[]>([]);
  const [permisos, setPermisos] = useState<PermisoRow[]>([]);
  const [originalPermisos, setOriginalPermisos] = useState<PermisoRow[]>([]);
  const [vecinos, setVecinos] = useState<VecinoOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal editar asignación de cargo
  const [editingCargo, setEditingCargo] = useState<CargoDirectiva | null>(null);
  const [cargoForm, setCargoForm] = useState({
    vecino_id: "",
    fecha_inicio: new Date().toISOString().split("T")[0],
  });
  const [savingCargo, setSavingCargo] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [resCargos, resVecinos] = await Promise.all([
        apiFetch("/cargos"),
        apiFetch("/vecinos"),
      ]);
      if (resCargos.ok) {
        const data = await resCargos.json();
        setDirectiva(data.directiva || []);
        setPermisos(data.permisos || []);
        setOriginalPermisos(JSON.parse(JSON.stringify(data.permisos || [])));
      }
      if (resVecinos.ok) {
        setVecinos(await resVecinos.json());
      }
    } catch (err) {
      console.error("Error al cargar cargos y permisos:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openEditCargo = (c: CargoDirectiva) => {
    setEditingCargo(c);
    setCargoForm({
      vecino_id: c.vecino_id ? String(c.vecino_id) : "",
      fecha_inicio: c.fecha_inicio || new Date().toISOString().split("T")[0],
    });
  };

  const handleSaveCargo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCargo) return;
    setSavingCargo(true);
    try {
      const res = await apiFetch(`/cargos/${editingCargo.id}`, {
        method: "PUT",
        body: JSON.stringify({
          vecino_id: cargoForm.vecino_id ? Number(cargoForm.vecino_id) : null,
          fecha_inicio: cargoForm.fecha_inicio,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setEditingCargo(null);
        showToast(
          data.message ||
            "Cargo de directiva actualizado. El cambio aplica al siguiente inicio de sesión de la persona."
        );
        await fetchData();
      } else {
        alert(data.error || data.message || "No se pudo actualizar el cargo.");
      }
    } catch {
      alert("Error de conexión al guardar cargo.");
    } finally {
      setSavingCargo(false);
    }
  };

  const getPermiso = (cargo: string, modulo: string): PermisoRow => {
    return (
      permisos.find((p) => p.rol_cargo === cargo && p.modulo === modulo) || {
        rol_cargo: cargo,
        modulo,
        ver: false,
        crear: false,
        editar: false,
        eliminar: false,
      }
    );
  };

  const togglePermiso = (
    cargo: string,
    modulo: string,
    accion: "ver" | "crear" | "editar" | "eliminar"
  ) => {
    setPermisos((prev) => {
      const exists = prev.some((p) => p.rol_cargo === cargo && p.modulo === modulo);
      if (exists) {
        return prev.map((p) =>
          p.rol_cargo === cargo && p.modulo === modulo
            ? { ...p, [accion]: !p[accion] }
            : p
        );
      }
      return [
        ...prev,
        {
          rol_cargo: cargo,
          modulo,
          ver: accion === "ver",
          crear: accion === "crear",
          editar: accion === "editar",
          eliminar: accion === "eliminar",
        },
      ];
    });
  };

  const handleSaveMatriz = async () => {
    setSaving(true);
    try {
      const res = await apiFetch("/cargos/permisos/matriz", {
        method: "PUT",
        body: JSON.stringify({ permisos }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.permisos) {
          setPermisos(data.permisos);
          setOriginalPermisos(JSON.parse(JSON.stringify(data.permisos)));
        }
        showToast("Cambios guardados. Aplicarán al siguiente inicio de sesión.");
      } else {
        alert("No se pudieron guardar los permisos.");
      }
    } catch {
      alert("Error de conexión al guardar permisos.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelMatriz = () => {
    setPermisos(JSON.parse(JSON.stringify(originalPermisos)));
    showToast("Cambios descartados.");
  };

  return (
    <main className="max-w-[1280px] mx-auto px-4 md:px-8 py-8 space-y-8">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#2d3133] text-[#eff1f3] px-5 py-3.5 rounded-xl shadow-xl flex items-center gap-2.5 text-sm font-semibold">
          <span className="material-symbols-outlined text-[#6ffbbe]">check_circle</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Breadcrumb & Header */}
      <div className="space-y-1">
        <nav className="flex items-center gap-1 text-xs text-[#444653]">
          <span>Configuración</span>
          <span className="material-symbols-outlined text-[16px]">chevron_right</span>
          <span className="text-[#00288e] font-semibold">Cargos y permisos</span>
        </nav>
        <h1 className="text-3xl font-bold text-[#191c1e]">Cargos y permisos</h1>
        <p className="text-sm md:text-base text-[#444653]">
          Administra los miembros de la directiva actual y define sus permisos de acceso por módulo.
        </p>
      </div>

      {/* Directiva Vigente */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#191c1e]">Directiva vigente</h2>
          <span className="text-xs px-3 py-1 rounded-full bg-[#6cf8bb] text-[#005236] font-semibold">
            Gestión 2025 – 2027
          </span>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#c4c5d5] p-8 text-center text-sm text-[#444653]">
            Cargando cargos de la directiva...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {directiva.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-[#c4c5d5] p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#dde1ff] text-[#00288e] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined">{getCargoIcon(c.cargo)}</span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#191c1e]">{c.cargo}</h3>
                      <span className="text-xs text-[#444653]">{c.descripcion_rol || "Directiva OTB"}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditCargo(c)}
                    title="Asignar vecino al cargo"
                    className="text-[#00288e] hover:bg-[#f2f4f6] p-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">edit</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-[#eceef0] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#191c1e]">
                    <span className="material-symbols-outlined text-[18px] text-[#444653]">person</span>
                    <span className="truncate">{c.vecino_nombre || "Sin asignar"}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#444653]">
                    <span className="material-symbols-outlined text-[16px]">calendar_today</span>
                    <span>Inicio: {c.fecha_inicio || "-"}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Matriz de Permisos */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[#191c1e]">Matriz de permisos</h2>
            <p className="text-xs text-[#444653]">
              Marca las acciones permitidas para cada cargo en los diferentes módulos del sistema.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#444653] bg-white px-4 py-2 rounded-xl border border-[#c4c5d5]">
            <span className="font-semibold text-[#191c1e]">Acciones:</span>
            <span>Ver</span>
            <span>•</span>
            <span>Crear</span>
            <span>•</span>
            <span>Editar</span>
            <span>•</span>
            <span>Eliminar</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#c4c5d5] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f2f4f6] border-b border-[#c4c5d5]">
                <tr>
                  <th className="py-4 px-5 text-sm font-semibold text-[#191c1e] min-w-[180px]">
                    Módulo
                  </th>
                  {CARGOS.map((cargo) => (
                    <th
                      key={cargo}
                      className="py-4 px-4 text-sm font-semibold text-[#191c1e] text-center min-w-[210px]"
                    >
                      {cargo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceef0]">
                {MODULOS.map((mod, idx) => (
                  <tr
                    key={mod.name}
                    className={idx % 2 === 1 ? "bg-[#f2f4f6]/40" : "bg-white"}
                  >
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-2.5">
                        <span className="material-symbols-outlined text-[20px] text-[#00288e]">
                          {mod.icon}
                        </span>
                        <span className="text-sm font-semibold text-[#191c1e]">{mod.name}</span>
                      </div>
                    </td>

                    {CARGOS.map((cargo) => {
                      const p = getPermiso(cargo, mod.name);
                      return (
                        <td key={cargo} className="py-4 px-3">
                          <div className="flex items-center justify-center gap-3">
                            {ACCIONES.map((acc) => (
                              <label
                                key={acc.key}
                                className="flex flex-col items-center gap-1 cursor-pointer select-none"
                              >
                                <input
                                  type="checkbox"
                                  checked={Boolean(p[acc.key])}
                                  onChange={() => togglePermiso(cargo, mod.name, acc.key)}
                                  className="w-4 h-4 rounded border-[#757684] text-[#1e40af] focus:ring-[#1e40af] cursor-pointer"
                                />
                                <span className="text-[11px] text-[#444653]">{acc.label}</span>
                              </label>
                            ))}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Nota informativa + Botones */}
      <section className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 bg-[#dde1ff]/50 border border-[#b8c4ff] rounded-xl px-4 py-3 text-[#001453] flex-1">
          <span className="material-symbols-outlined text-[#00288e] shrink-0">info</span>
          <p className="text-xs sm:text-sm font-medium">
            <strong className="font-bold">Nota importante:</strong> Los cambios realizados en los
            cargos y permisos se aplicarán al siguiente inicio de sesión de cada usuario.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={handleCancelMatriz}
            className="px-5 py-2.5 bg-white border border-[#1e40af] text-[#1e40af] rounded-xl text-sm font-semibold hover:bg-[#f2f4f6] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSaveMatriz}
            disabled={saving}
            className="px-6 py-2.5 bg-[#1e40af] hover:bg-[#00288e] text-white rounded-xl text-sm font-semibold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[20px]">save</span>
            <span>{saving ? "Guardando..." : "Guardar cambios"}</span>
          </button>
        </div>
      </section>

      {/* Modal Editar Asignación de Cargo */}
      {editingCargo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-[#c4c5d5] rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-[#c4c5d5] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#191c1e]">
                Asignar {editingCargo.cargo}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCargo(null)}
                className="p-1.5 rounded-lg text-[#444653] hover:bg-[#f2f4f6] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveCargo} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Vecino asignado
                </label>
                <select
                  value={cargoForm.vecino_id}
                  onChange={(e) => setCargoForm({ ...cargoForm, vecino_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#c4c5d5] rounded-xl text-sm bg-white focus:border-[#00288e] outline-none"
                >
                  <option value="">Sin asignar</option>
                  {vecinos
                    .filter((v) => v.tiene_cuenta_activa || String(v.id) === cargoForm.vecino_id)
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nombre} (Mz. {v.manzano || "-"} Lote {v.lote || "-"})
                      </option>
                    ))}
                </select>
                <p className="text-[11px] text-[#444653] mt-1.5">
                  Solo se listan vecinos con cuenta activa aprobada. El cambio aplica al siguiente inicio de sesión de la persona.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#191c1e] mb-1">
                  Fecha de inicio de gestión
                </label>
                <input
                  type="date"
                  required
                  value={cargoForm.fecha_inicio}
                  onChange={(e) => setCargoForm({ ...cargoForm, fecha_inicio: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#c4c5d5] rounded-xl text-sm focus:border-[#00288e] outline-none"
                />
              </div>

              <div className="pt-4 border-t border-[#c4c5d5] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingCargo(null)}
                  className="px-4 py-2 border border-[#1e40af] text-[#1e40af] rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCargo}
                  className="px-5 py-2 bg-[#1e40af] hover:bg-[#00288e] text-white rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingCargo ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
