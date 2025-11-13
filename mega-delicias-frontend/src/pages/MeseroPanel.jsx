import React, { useEffect, useMemo, useState } from "react";
import AppLayout from "../components/AppLayout";
import {
  FiPlusCircle, FiTrash2, FiSearch, FiSend, FiList, FiEdit3, FiCreditCard
} from "react-icons/fi";
import { jwtDecode } from "jwt-decode";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

/* ===== Helpers ===== */
const getToken = () => localStorage.getItem("token") || "";
const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

/* Sólo enteros (bloquea letras y 'e'/'E') */
const onlyIntKeydown = (e) => {
  const allowedNav = ["Backspace","Delete","ArrowLeft","ArrowRight","Tab","Home","End"];
  const cmd = (e.ctrlKey || e.metaKey) && ["a","c","v","x"].includes(e.key.toLowerCase());
  if (allowedNav.includes(e.key) || cmd) return;
  const isDigit = /^[0-9]$/.test(e.key);
  if (!isDigit) e.preventDefault();
};

const fmtMoney = (n) =>
  Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const METODOS = ["Efectivo", "Tarjeta", "Transferencia", "Yape/QR", "Otro"];

export default function MeseroPanel() {
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  /* Catálogo */
  const [platos, setPlatos] = useState([]);
  const [buscar, setBuscar] = useState("");
  const [cat, setCat] = useState("Todas");
  const [platoSel, setPlatoSel] = useState(null);
  const [cant, setCant] = useState("1");
  const [nota, setNota] = useState("");

  /* Pedido en curso */
  const [items, setItems] = useState([]);
  const total = useMemo(
    () => items.reduce((acc, it) => acc + it.cantidad * (it.precio || 0), 0),
    [items]
  );

  /* Órdenes recientes */
  const [ordenes, setOrdenes] = useState([]);

  /* Editar cantidades inline */
  const [editMode, setEditMode] = useState(false);

  /* Para “Enviar a Caja” */
  const [metodoPagoCaja, setMetodoPagoCaja] = useState(METODOS[0]);
  const [descCaja, setDescCaja] = useState("Venta por orden del mesero");

  /* ===== Fetch ===== */
  // 👉 Tomamos catálogo del mismo endpoint que usa Caja
  const fetchPlatos = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/platos`, { headers: { ...authHeaders() } });
      const data = await res.json();
      setPlatos(Array.isArray(data) ? data : []);
    } catch {
      setPlatos([]);
    }
  };

  const fetchOrdenes = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/mesero/ordenes`, { headers: { ...authHeaders() } });
      const data = await res.json();
      setOrdenes(Array.isArray(data) ? data : []);
    } catch {
      setOrdenes([]);
    }
  };

  useEffect(() => {
    fetchPlatos();
    fetchOrdenes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ===== Filtro por categoría + búsqueda ===== */
  const categorias = useMemo(
    () => ["Todas", ...new Set(platos.map((p) => p.categoria).filter(Boolean))],
    [platos]
  );

  const platosFiltrados = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return platos
      .filter((p) => (cat === "Todas" ? true : p.categoria === cat))
      .filter((p) =>
        !q
          ? true
          : (p.nombre || "").toLowerCase().includes(q) ||
            String(p.precio || "").includes(q)
      )
      .slice(0, 50);
  }, [platos, buscar, cat]);

  /* ===== Agregar/Quitar/Editar items ===== */
  const addItem = () => {
    if (!platoSel) {
      setMsg("⚠️ Selecciona un plato.");
      return;
    }
    const qty = Math.max(1, parseInt(cant || "1", 10));
    const existe = items.find((it) => it.plato_id === platoSel.id && (it.nota || "") === (nota || ""));
    if (existe) {
      setItems((prev) =>
        prev.map((it) =>
          it.plato_id === platoSel.id && (it.nota || "") === (nota || "")
            ? { ...it, cantidad: it.cantidad + qty }
            : it
        )
      );
    } else {
      setItems((prev) => [
        ...prev,
        {
          plato_id: platoSel.id,
          nombre: platoSel.nombre,
          precio: Number(platoSel.precio) || 0,
          cantidad: qty,
          nota: nota || "",
        },
      ]);
    }
    setCant("1");
    setNota("");
  };

  const removeItem = (plato_id, notaMatch) => {
    setItems((prev) => prev.filter((it) => !(it.plato_id === plato_id && (it.nota || "") === (notaMatch || ""))));
  };

  const updateQty = (plato_id, notaMatch, value) => {
    const n = Math.max(1, parseInt(value || "1", 10));
    setItems((prev) =>
      prev.map((it) =>
        it.plato_id === plato_id && (it.nota || "") === (notaMatch || "") ? { ...it, cantidad: n } : it
      )
    );
  };

  /* ===== Enviar a cocina ===== */
  const enviarOrden = async () => {
    if (items.length === 0) {
      setMsg("⚠️ Agrega al menos un plato al pedido.");
      return;
    }
    try {
      setLoading(true);
      setMsg("");

      const payload = {
        detalles: items.map((it) => ({
          plato_id: it.plato_id,
          cantidad: it.cantidad,
          notas: it.nota || null,
        })),
      };

      const res = await fetch(`${API_BASE}/api/mesero/ordenes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403) throw new Error("Sesión caducada o sin permisos (403).");
        if (res.status === 404) throw new Error("Endpoint /api/mesero/ordenes no encontrado (404).");
        throw new Error(data?.message || "No se pudo crear la orden");
      }

      setMsg("✅ Orden enviada a cocina");
      setItems([]);
      await fetchOrdenes();
    } catch (e) {
      setMsg("❌ " + e.message);
    } finally {
      setLoading(false);
      setTimeout(() => setMsg(""), 3500);
    }
  };

  /* ===== Enviar directamente a CAJA (crear venta) ===== */
  const enviarACaja = async () => {
    if (items.length === 0) {
      setMsg("⚠️ Agrega al menos un plato al pedido.");
      return;
    }
    try {
      setLoading(true);
      setMsg("");

      let usuario_id = null;
      try {
        const decoded = jwtDecode(getToken());
        usuario_id = decoded?.id ?? null;
      } catch {}

      const payload = {
        total,
        metodo_pago: metodoPagoCaja,
        descripcion: descCaja || "Venta por orden del mesero",
        usuario_id,
        detalles: items.map((it) => ({
          plato_id: it.plato_id,
          cantidad: it.cantidad,
          // el backend espera precio_unitario
          precio_unitario: it.precio,
        })),
      };

      const res = await fetch(`${API_BASE}/api/caja/venta`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403) throw new Error("Sesión caducada o sin permisos (403).");
        if (res.status === 404) throw new Error("Endpoint /api/caja/venta no encontrado (404).");
        throw new Error(data?.message || "No se pudo registrar la venta");
      }

      setMsg("✅ Venta creada en Caja");
      setItems([]);
    } catch (e) {
      setMsg("❌ " + e.message);
    } finally {
      setLoading(false);
      setTimeout(() => setMsg(""), 3500);
    }
  };

  return (
    <AppLayout title="Panel de Mesero">
      {/* Header */}
      <div className="-mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b sticky top-16 z-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <FiList className="text-indigo-600" />
            Toma pedidos, agrega notas y envía a cocina o directo a Caja. (Cantidades solo números, sin letras)
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setEditMode((v) => !v)}
              className="inline-flex items-center gap-2 border rounded-xl px-4 py-2 text-sm hover:bg-gray-50"
            >
              <FiEdit3 /> {editMode ? "Terminar edición" : "Editar cantidades"}
            </button>

            {/* Enviar a Caja - selector método + botón */}
            <select
              value={metodoPagoCaja}
              onChange={(e) => setMetodoPagoCaja(e.target.value)}
              className="border rounded-xl px-3 py-2 text-sm"
              title="Método de pago para Caja"
            >
              {METODOS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <button
              onClick={enviarACaja}
              disabled={items.length === 0 || loading}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-white text-sm transition
                ${items.length === 0 || loading ? "bg-indigo-400/60 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"}`}
              title="Crear venta en Caja"
            >
              <FiCreditCard /> Enviar a Caja
            </button>

            <button
              onClick={enviarOrden}
              disabled={items.length === 0 || loading}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-white text-sm transition
                ${items.length === 0 || loading ? "bg-emerald-400/60 cursor-not-allowed" : "bg-emerald-600 hover:bg-emerald-700"}`}
              title="Enviar a cocina"
            >
              <FiSend /> Enviar a cocina
            </button>
          </div>
        </div>

        {/* Descripción para Caja */}
        <div className="mt-2 flex items-center gap-2">
          <input
            value={descCaja}
            onChange={(e) => setDescCaja(e.target.value)}
            className="w-full md:w-1/2 border rounded-xl px-3 py-2 text-sm"
            placeholder="Descripción para la venta en Caja (opcional)"
          />
        </div>
      </div>

      {msg && (
        <div className={`mt-4 mb-4 text-sm ${msg.startsWith("✅") ? "text-green-700" : "text-red-700"}`}>
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna izquierda: selector de platos */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 rounded-lg bg-indigo-50 text-indigo-700">
                <FiPlusCircle />
              </div>
              <h3 className="font-semibold">Agregar platos</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
              <div className="sm:col-span-2">
                <div className="flex items-center gap-2 bg-gray-100 rounded-xl px-3 py-2">
                  <FiSearch className="text-gray-500" />
                  <input
                    placeholder="Buscar plato por nombre o precio…"
                    className="bg-transparent outline-none text-sm w-full"
                    value={buscar}
                    onChange={(e) => setBuscar(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <select
                  className="w-full border rounded-lg px-3 py-2"
                  value={cat}
                  onChange={(e) => setCat(e.target.value)}
                >
                  {categorias.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-56 overflow-auto border rounded-lg">
              {platosFiltrados.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlatoSel(p)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left border-b hover:bg-gray-50 ${
                    platoSel?.id === p.id ? "bg-indigo-50" : ""
                  }`}
                >
                  <span className="text-sm">{p.nombre}</span>
                  <span className="text-sm font-medium">L {fmtMoney(p.precio)}</span>
                </button>
              ))}
              {platosFiltrados.length === 0 && (
                <div className="p-3 text-sm text-gray-500">No hay platos que coincidan.</div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block text-xs mb-1">Cant.</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cant}
                  onKeyDown={onlyIntKeydown}
                  onChange={(e) => setCant(e.target.value.replace(/[^0-9]/g, ""))}
                  className="w-full border rounded-lg px-3 py-2"
                  placeholder="1"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs mb-1">Nota (opcional)</label>
                <input
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2"
                  placeholder="Sin cebolla, poco picante…"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={addItem}
              disabled={!platoSel}
              className={`mt-3 w-full rounded-xl px-4 py-2 text-white font-medium transition ${
                !platoSel ? "bg-indigo-400/60 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"
              }`}
            >
              Agregar
            </button>
          </div>
        </div>

        {/* Columna derecha: pedido + órdenes recientes */}
        <div className="lg:col-span-2 space-y-6">
          {/* Pedido en curso */}
          <div className="bg-white rounded-2xl border shadow-sm">
            <div className="px-5 py-4 border-b flex items-center gap-2">
              <h3 className="font-semibold">Pedido en curso</h3>
            </div>
            <div className="overflow-auto max-h-[50vh]">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="text-left p-3">Plato</th>
                    <th className="text-left p-3 w-28">Precio</th>
                    <th className="text-left p-3 w-20">Cant.</th>
                    <th className="text-left p-3">Nota</th>
                    <th className="text-left p-3 w-28">Importe</th>
                    <th className="text-left p-3 w-24">—</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={`${it.plato_id}-${it.nota}`} className="border-t">
                      <td className="p-3">{it.nombre}</td>
                      <td className="p-3">L {fmtMoney(it.precio)}</td>
                      <td className="p-3">
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={!editMode}
                          value={String(it.cantidad)}
                          onKeyDown={onlyIntKeydown}
                          onChange={(e) =>
                            updateQty(it.plato_id, it.nota, e.target.value.replace(/[^0-9]/g, ""))
                          }
                          className={`w-16 border rounded-lg px-2 py-1 ${!editMode ? "bg-gray-100" : ""}`}
                        />
                      </td>
                      <td className="p-3">{it.nota || "-"}</td>
                      <td className="p-3 font-medium">L {fmtMoney(it.cantidad * it.precio)}</td>
                      <td className="p-3">
                        <button
                          onClick={() => removeItem(it.plato_id, it.nota)}
                          className="inline-flex items-center gap-1 border rounded-full px-3 py-1 text-rose-700 border-rose-200 hover:bg-rose-50"
                        >
                          <FiTrash2 /> Quitar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-gray-500">
                        Aún no agregas platos al pedido.
                      </td>
                    </tr>
                  )}
                </tbody>
                {items.length > 0 && (
                  <tfoot>
                    <tr className="border-t bg-gray-50">
                      <td className="p-3 font-semibold" colSpan={4}>
                        Total
                      </td>
                      <td className="p-3 font-extrabold">L {fmtMoney(total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <div className="px-5 py-4 border-t flex flex-col gap-2 md:flex-row md:items-center md:justify-end">
              <button
                onClick={enviarACaja}
                disabled={items.length === 0 || loading}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-white font-medium transition 
                  ${items.length === 0 || loading ? "bg-indigo-400/60 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"}`}
                title="Crear venta en Caja"
              >
                <FiCreditCard /> Enviar a Caja
              </button>
              <button
                onClick={enviarOrden}
                disabled={items.length === 0 || loading}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-white font-medium transition 
                  ${items.length === 0 || loading ? "bg-emerald-400/60 cursor-not-allowed" : "bg-emerald-600 hover:bg-emerald-700"}`}
                title="Enviar a cocina"
              >
                <FiSend /> Enviar a cocina
              </button>
            </div>
          </div>

          {/* Órdenes recientes */}
          <div className="bg-white rounded-2xl border shadow-sm">
            <div className="px-5 py-4 border-b flex items-center gap-2">
              <h3 className="font-semibold">Órdenes recientes</h3>
            </div>
            <div className="overflow-auto max-h-[40vh]">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="text-left p-3">#</th>
                    <th className="text-left p-3">Fecha</th>
                    <th className="text-left p-3">Resumen</th>
                    <th className="text-left p-3 w-28">Total est.</th>
                  </tr>
                </thead>
                <tbody>
                  {ordenes.map((o, i) => (
                    <tr key={o.id || i} className={`${i % 2 ? "bg-white" : "bg-gray-50/40"} border-t`}>
                      <td className="p-3">{o.id}</td>
                      <td className="p-3">{o.fecha ? new Date(o.fecha).toLocaleString() : "-"}</td>
                      <td className="p-3">{o.resumen || o.platos || "-"}</td>
                      <td className="p-3">L {fmtMoney(o.total || o.total_estimado || 0)}</td>
                    </tr>
                  ))}
                  {ordenes.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-gray-500">
                        Aún no hay órdenes registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
