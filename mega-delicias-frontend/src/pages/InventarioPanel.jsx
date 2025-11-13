import React, { useEffect, useMemo, useRef, useState } from "react";
import AppLayout from "../components/AppLayout";
import {
  FiBox,
  FiPlusCircle,
  FiMinusCircle,
  FiSearch,
  FiClipboard,
  FiRefreshCw,
  FiSave,
} from "react-icons/fi";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const getToken = () => localStorage.getItem("token") || "";
const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

/* ===== Helpers ===== */
const cls = (...x) => x.filter(Boolean).join(" ");
const fmtMoney = (n) =>
  Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* Bloquea letras, 'e/E', signos y solo permite dígitos para enteros */
const onlyIntKeydown = (e) => {
  const allow = ["Backspace","Delete","ArrowLeft","ArrowRight","Tab","Home","End"];
  const cmd = (e.ctrlKey || e.metaKey) && ["a","c","v","x"].includes(e.key.toLowerCase());
  if (allow.includes(e.key) || cmd) return;
  if (!/^[0-9]$/.test(e.key)) e.preventDefault();
};

/* Decimales sin 'e/E', sin signos. Permite un punto o coma y lo normaliza luego */
const onlyDecimalKeydown = (e) => {
  const allow = ["Backspace","Delete","ArrowLeft","ArrowRight","Tab","Home","End"];
  const cmd = (e.ctrlKey || e.metaKey) && ["a","c","v","x"].includes(e.key.toLowerCase());
  if (allow.includes(e.key) || cmd) return;

  const k = e.key;
  if (k === "," || k === ".") {
    const v = e.currentTarget.value;
    if (v.includes(".") || v.includes(",")) e.preventDefault(); // solo un separador
    return;
  }
  if (!/^[0-9]$/.test(k)) e.preventDefault();
};

/* Normaliza coma a punto y recorta a 2 decimales */
const sanitizeMoney = (val) => {
  const v = (val || "").toString().replace(",", ".");
  // quitar todo excepto dígitos y un punto
  const clean = v.replace(/[^0-9.]/g, "");
  const parts = clean.split(".");
  if (parts.length > 2) {
    // si hay más de un punto, une los extras
    return parts[0] + "." + parts.slice(1).join("").slice(0, 2);
  }
  if (parts.length === 2) {
    return parts[0] + "." + parts[1].slice(0, 2);
  }
  return clean;
};

export default function InventarioPanel() {
  /* Catálogo de items */
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todas");

  /* Movimientos recientes */
  const [movs, setMovs] = useState([]);

  /* Form de ajuste */
  const [itemSel, setItemSel] = useState(null);
  const [tipo, setTipo] = useState("ENTRADA"); // ENTRADA | SALIDA
  const [cantidad, setCantidad] = useState("1"); // entero
  const [costoUnit, setCostoUnit] = useState(""); // decimal (solo para ENTRADA)
  const [motivo, setMotivo] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const show = (msg, type = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2200);
  };

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/inventario/items`, {
        headers: { ...authHeaders() },
      });
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchMovs = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/inventario/movimientos`, {
        headers: { ...authHeaders() },
      });
      const data = await res.json();
      setMovs(Array.isArray(data) ? data : []);
    } catch {
      setMovs([]);
    }
  };

  useEffect(() => {
    fetchItems();
    fetchMovs();
    // refresco suave cada 20s
    timer.current = setInterval(() => {
      fetchItems();
      fetchMovs();
    }, 20000);
    return () => clearInterval(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categorias = useMemo(
    () => ["Todas", ...new Set(items.map((i) => i.categoria).filter(Boolean))],
    [items]
  );

  const itemsFiltrados = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items
      .filter((i) => (cat === "Todas" ? true : i.categoria === cat))
      .filter((i) =>
        !needle
          ? true
          : (i.nombre || "").toLowerCase().includes(needle) ||
            String(i.codigo || "").toLowerCase().includes(needle)
      )
      .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));
  }, [items, q, cat]);

  const totalValorizado = useMemo(
    () =>
      items.reduce(
        (acc, it) => acc + Number(it.stock || 0) * Number(it.costo_unitario || it.costo || 0),
        0
      ),
    [items]
  );

  /* ===== Registrar movimiento ===== */
  const canSave = useMemo(() => {
    const qty = parseInt(cantidad || "0", 10);
    if (!itemSel || !qty || qty <= 0) return false;

    if (tipo === "ENTRADA") {
      const cu = parseFloat((sanitizeMoney(costoUnit) || "0"));
      if (isNaN(cu) || cu <= 0) return false;
    }
    return true;
  }, [itemSel, cantidad, tipo, costoUnit]);

  const saveMovimiento = async () => {
    if (!canSave) return;

    try {
      setSaving(true);
      const payload = {
        item_id: itemSel.id,
        tipo,
        cantidad: parseInt(cantidad, 10),
        motivo: motivo || null,
        ...(tipo === "ENTRADA"
          ? { costo_unitario: parseFloat(sanitizeMoney(costoUnit)) }
          : {}),
      };

      const res = await fetch(`${API_BASE}/api/inventario/ajuste`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || "No se pudo registrar el movimiento");
      }

      show("✅ Movimiento registrado");
      // limpiar form
      setCantidad("1");
      setCostoUnit("");
      setMotivo("");
      // refrescar
      await Promise.all([fetchItems(), fetchMovs()]);
    } catch (e) {
      show("❌ " + (e.message || "Error al registrar"), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout title="Inventario">
      {/* Topbar */}
      <div className="-mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b sticky top-16 z-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <FiClipboard className="text-indigo-600" />
            Controla existencias, registra entradas/salidas y valida montos y cantidades.
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-gray-100 rounded-xl px-3 py-2">
              <FiSearch className="text-gray-500" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar por nombre o código…"
                className="bg-transparent outline-none text-sm w-56 md:w-72"
              />
            </div>
            <select
              className="border rounded-xl px-3 py-2 text-sm"
              value={cat}
              onChange={(e) => setCat(e.target.value)}
            >
              {categorias.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                fetchItems();
                fetchMovs();
              }}
              className={cls(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm text-white transition",
                loading ? "bg-indigo-400/70 cursor-wait" : "bg-indigo-600 hover:bg-indigo-700"
              )}
            >
              <FiRefreshCw /> Actualizar
            </button>
          </div>
        </div>
      </div>

      {/* Contenido */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Columna izquierda: Form de movimiento */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 rounded-lg bg-indigo-50 text-indigo-700">
                <FiBox />
              </div>
              <h3 className="font-semibold">Registrar movimiento</h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-600">Item</label>
                <select
                  value={itemSel?.id || ""}
                  onChange={(e) => {
                    const id = Number(e.target.value || 0);
                    setItemSel(items.find((x) => x.id === id) || null);
                  }}
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                >
                  <option value="">— Selecciona —</option>
                  {itemsFiltrados.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre} {i.codigo ? `(${i.codigo})` : ""} — Stock: {i.stock ?? 0}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-600">Tipo</label>
                  <select
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2 mt-1"
                  >
                    <option value="ENTRADA">Entrada</option>
                    <option value="SALIDA">Salida</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-gray-600">Cantidad</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cantidad}
                    onKeyDown={onlyIntKeydown}
                    onChange={(e) => setCantidad(e.target.value.replace(/[^0-9]/g, ""))}
                    className="w-full border rounded-xl px-3 py-2 mt-1"
                    placeholder="0"
                  />
                </div>
              </div>

              {tipo === "ENTRADA" && (
                <div>
                  <label className="text-xs text-gray-600">Costo unitario</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={costoUnit}
                    onKeyDown={onlyDecimalKeydown}
                    onChange={(e) => setCostoUnit(sanitizeMoney(e.target.value))}
                    className="w-full border rounded-xl px-3 py-2 mt-1"
                    placeholder="0.00"
                  />
                  <div className="text-xs text-gray-500 mt-1">
                    * No se permiten letras ni “e”. Solo números y un separador decimal.
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-gray-600">Motivo (opcional)</label>
                <input
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                  placeholder={tipo === "SALIDA" ? "Consumo de cocina, merma…" : "Compra, ajuste…"}
                />
              </div>

              <button
                onClick={saveMovimiento}
                disabled={!canSave || saving}
                className={cls(
                  "w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-white font-medium transition",
                  !canSave || saving
                    ? "bg-emerald-400/60 cursor-not-allowed"
                    : "bg-emerald-600 hover:bg-emerald-700"
                )}
              >
                <FiSave /> Guardar movimiento
              </button>
            </div>
          </div>
        </div>

        {/* Columna derecha: Items + Movimientos */}
        <div className="lg:col-span-2 space-y-6">
          {/* Items */}
          <div className="bg-white rounded-2xl border shadow-sm">
            <div className="px-5 py-4 border-b flex items-center gap-2">
              <h3 className="font-semibold">Items de inventario</h3>
              <div className="ml-auto text-sm text-gray-600">
                Valor total: <span className="font-bold">L {fmtMoney(totalValorizado)}</span>
              </div>
            </div>
            <div className="overflow-auto max-h-[50vh]">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="text-left p-3">Código</th>
                    <th className="text-left p-3">Nombre</th>
                    <th className="text-left p-3">Categoría</th>
                    <th className="text-left p-3">Stock</th>
                    <th className="text-left p-3">Costo U.</th>
                    <th className="text-left p-3">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {itemsFiltrados.map((i) => {
                    const costoU = Number(i.costo_unitario ?? i.costo ?? 0);
                    const valor = Number(i.stock || 0) * costoU;
                    return (
                      <tr key={i.id} className="border-t">
                        <td className="p-3">{i.codigo || "-"}</td>
                        <td className="p-3">{i.nombre}</td>
                        <td className="p-3">{i.categoria || "-"}</td>
                        <td className="p-3">{i.stock ?? 0}</td>
                        <td className="p-3">L {fmtMoney(costoU)}</td>
                        <td className="p-3 font-medium">L {fmtMoney(valor)}</td>
                      </tr>
                    );
                  })}
                  {itemsFiltrados.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-gray-500">
                        No hay items que coincidan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Movimientos */}
          <div className="bg-white rounded-2xl border shadow-sm">
            <div className="px-5 py-4 border-b flex items-center gap-2">
              <h3 className="font-semibold">Movimientos recientes</h3>
            </div>
            <div className="overflow-auto max-h-[40vh]">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="text-left p-3">#</th>
                    <th className="text-left p-3">Fecha</th>
                    <th className="text-left p-3">Item</th>
                    <th className="text-left p-3">Tipo</th>
                    <th className="text-left p-3">Cant.</th>
                    <th className="text-left p-3">Costo U.</th>
                    <th className="text-left p-3">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {movs.map((m, idx) => (
                    <tr key={m.id || idx} className={`${idx % 2 ? "bg-white" : "bg-gray-50/40"} border-t`}>
                      <td className="p-3">{m.id || "-"}</td>
                      <td className="p-3">
                        {m.fecha ? new Date(m.fecha).toLocaleString() : (m.fecha_hora ? new Date(m.fecha_hora).toLocaleString() : "-")}
                      </td>
                      <td className="p-3">{m.item_nombre || m.nombre || "-"}</td>
                      <td className="p-3">
                        {m.tipo}
                        {m.tipo === "ENTRADA" ? (
                          <span className="inline-flex items-center gap-1 text-xs ml-2 text-emerald-700">
                            <FiPlusCircle /> Entrada
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs ml-2 text-rose-700">
                            <FiMinusCircle /> Salida
                          </span>
                        )}
                      </td>
                      <td className="p-3">{m.cantidad}</td>
                      <td className="p-3">{
                        m.costo_unitario != null ? `L ${fmtMoney(m.costo_unitario)}`
                          : m.costo != null ? `L ${fmtMoney(m.costo)}`
                          : "-"
                      }</td>
                      <td className="p-3">{m.motivo || "-"}</td>
                    </tr>
                  ))}
                  {movs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-gray-500">
                        Aún no hay movimientos.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={cls(
            "fixed bottom-6 right-6 z-50 rounded-xl px-4 py-3 text-sm shadow-lg border",
            toast.type === "error"
              ? "bg-rose-50 text-rose-700 border-rose-200"
              : "bg-emerald-50 text-emerald-700 border-emerald-200"
          )}
        >
          {toast.msg}
        </div>
      )}
    </AppLayout>
  );
}
