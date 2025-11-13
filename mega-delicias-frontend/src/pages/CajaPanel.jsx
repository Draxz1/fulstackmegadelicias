// src/pages/CajaPanel.jsx
import React, { useEffect, useMemo, useState } from "react";
import AppLayout from "../components/AppLayout";
import {
  FiPlusCircle, FiCreditCard, FiDollarSign, FiTrash2, FiSearch
} from "react-icons/fi";
import { jwtDecode } from "jwt-decode";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

/* ===== Helpers de dinero ===== */
const fmtMoney = (n) =>
  Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/* Sólo enteros en inputs (bloquea letras, incluida e/E) */
const onlyIntKeydown = (e) => {
  const allowedNav = ["Backspace","Delete","ArrowLeft","ArrowRight","Tab","Home","End"];
  const cmd = (e.ctrlKey || e.metaKey) && ["a","c","v","x"].includes(e.key.toLowerCase());
  if (allowedNav.includes(e.key) || cmd) return;
  const isDigit = /^[0-9]$/.test(e.key);
  if (!isDigit) e.preventDefault();
};

/* ===== Métodos de pago ===== */
const METODOS = ["Efectivo", "Tarjeta", "Transferencia", "Yape/QR", "Otro"];

export default function CajaPanel() {
  const [msg, setMsg] = useState("");
  const [cargando, setCargando] = useState(false);

  /* --- Catálogo de platos --- */
  const [platos, setPlatos] = useState([]);
  const [buscar, setBuscar] = useState("");
  const [cat, setCat] = useState("Todas");
  const [platoSel, setPlatoSel] = useState(null);
  const [cant, setCant] = useState("1");

  /* --- Carrito / detalles --- */
  const [detalles, setDetalles] = useState([]);

  /* --- Venta --- */
  const [metodo, setMetodo] = useState(METODOS[0]);
  const [desc, setDesc] = useState("Venta registrada");

  /* --- Movimientos de caja --- */
  const [movs, setMovs] = useState([]);

  /* --- Cierre de caja (modal) --- */
  const [showCierre, setShowCierre] = useState(false);
  const [cPrev, setCPrev] = useState(null);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [efectivoContado, setEfectivoContado] = useState("");
  const [obs, setObs] = useState("");

  /* ===== Auth helpers ===== */
  const getToken = () => localStorage.getItem("token") || "";
  const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

  /* ===== Cargar platos y movimientos ===== */
  const fetchPlatos = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/platos`, { headers: { ...authHeaders() } });
      const data = await res.json();
      setPlatos(Array.isArray(data) ? data : []);
    } catch {
      setPlatos([]);
    }
  };

  const fetchMovs = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/caja/movimientos`, { headers: { ...authHeaders() } });
      const data = await res.json();
      setMovs(Array.isArray(data) ? data : []);
    } catch {
      setMovs([]);
    }
  };

  useEffect(() => {
    fetchPlatos();
    fetchMovs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ===== Categorías y filtro ===== */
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

  /* ===== Totales ===== */
  const subtotal = useMemo(
    () => detalles.reduce((acc, d) => acc + d.cantidad * d.precio, 0),
    [detalles]
  );
  const total = subtotal;

  /* ===== Carrito ===== */
  const addDetalle = () => {
    if (!platoSel) {
      setMsg("⚠️ Selecciona un plato.");
      return;
    }
    const qty = Math.max(1, parseInt(cant || "1", 10));
    const existe = detalles.find((d) => d.plato_id === platoSel.id);
    if (existe) {
      setDetalles((prev) =>
        prev.map((d) =>
          d.plato_id === platoSel.id ? { ...d, cantidad: d.cantidad + qty } : d
        )
      );
    } else {
      setDetalles((prev) => [
        ...prev,
        {
          plato_id: platoSel.id,
          nombre: platoSel.nombre,
          precio: Number(platoSel.precio) || 0,
          cantidad: qty,
        },
      ]);
    }
    setCant("1");
  };

  const updateCant = (plato_id, value) => {
    const n = Math.max(1, parseInt(value || "1", 10));
    setDetalles((prev) =>
      prev.map((d) => (d.plato_id === plato_id ? { ...d, cantidad: n } : d))
    );
  };

  const removeDetalle = (plato_id) => {
    setDetalles((prev) => prev.filter((d) => d.plato_id !== plato_id));
  };

  /* ===== Registrar venta ===== */
  const registrarVenta = async () => {
    if (detalles.length === 0) {
      setMsg("⚠️ Agrega al menos un plato.");
      return;
    }
    try {
      setCargando(true);
      setMsg("");

      let usuario_id = null;
      try {
        const decoded = jwtDecode(getToken());
        usuario_id = decoded?.id ?? null;
      } catch {}

      const payload = {
        total,
        metodo_pago: metodo,
        descripcion: desc || "Venta registrada",
        usuario_id,
        detalles: detalles.map((d) => ({
          plato_id: d.plato_id,
          cantidad: d.cantidad,
          // IMPORTANTE: el backend espera precio_unitario
          precio_unitario: d.precio,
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

      setMsg("✅ Venta registrada");
      setDetalles([]);
      setMetodo(METODOS[0]);
      setDesc("Venta registrada");
      await fetchMovs();
    } catch (e) {
      setMsg("❌ " + e.message);
    } finally {
      setCargando(false);
      setTimeout(() => setMsg(""), 3500);
    }
  };

  /* ===== Cierre de caja ===== */
  const onlyNumberKeydown = (e) => {
    const allowed = ["Backspace","Delete","ArrowLeft","ArrowRight","Tab","Home","End"];
    const cmd = (e.ctrlKey || e.metaKey) && ["a","c","v","x"].includes(e.key.toLowerCase());
    if (allowed.includes(e.key) || cmd) return;
    const isDigit = /^[0-9]$/.test(e.key);
    const isSep = e.key === "." || e.key === ",";
    if (!isDigit && !isSep) e.preventDefault();
    if (isSep && /[.,]/.test(e.currentTarget.value)) e.preventDefault();
  };
  const toNum = (s) => {
    if (!s) return 0;
    const n = Number(String(s).replace(",", "."));
    return isNaN(n) ? 0 : n;
  };

  async function cargarPreview() {
    try {
      setMsg("");
      const params = new URLSearchParams();
      if (desde) params.append("desde", `${desde} 00:00:00`);
      if (hasta) params.append("hasta", `${hasta} 23:59:59`);
      const res = await fetch(`${API_BASE}/api/caja/cierre/preview?` + params.toString(), {
        headers: { ...authHeaders() },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "No se pudo calcular preview");
      setCPrev(data);
      if (!efectivoContado) setEfectivoContado(String(data.efectivo_esperado || ""));
    } catch (e) {
      setMsg("❌ " + e.message);
    }
  }

  async function guardarCierre() {
    try {
      const body = {
        desde: cPrev?.desde || (desde ? `${desde} 00:00:00` : undefined),
        hasta: cPrev?.hasta || (hasta ? `${hasta} 23:59:59` : undefined),
        efectivo_contado: toNum(efectivoContado),
        observaciones: obs || undefined,
      };
      const res = await fetch(`${API_BASE}/api/caja/cierre`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "No se pudo guardar el cierre");
      setMsg("✅ Cierre guardado");
      setShowCierre(false);
      setCPrev(null);
      setObs("");
      setEfectivoContado("");
      await fetchMovs(); // refresca movimientos
    } catch (e) {
      setMsg("❌ " + e.message);
    }
  }

  return (
    <AppLayout title="Módulo de Caja">
      {/* Header con botón de Cierre */}
      <div className="-mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b sticky top-16 z-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <FiDollarSign className="text-indigo-600" />
            Registra ventas de platos y revisa el historial de movimientos.
          </div>
          <button
            onClick={() => setShowCierre(true)}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-4 py-2 text-sm"
          >
            Cierre de caja
          </button>
        </div>
      </div>

      {msg && (
        <div className={`mt-4 mb-4 text-sm ${msg.startsWith("✅") ? "text-green-700" : "text-red-700"}`}>
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Columna izquierda: armar venta */}
        <div className="lg:col-span-1 space-y-6">
          {/* buscador + categorías + selector */}
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700">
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
                  <span className="text-sm font-medium">${fmtMoney(p.precio)}</span>
                </button>
              ))}
              {platosFiltrados.length === 0 && (
                <div className="p-3 text-sm text-gray-500">No hay platos que coincidan.</div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs mb-1">Plato seleccionado</label>
                <input
                  readOnly
                  value={platoSel ? `${platoSel.nombre} — $${fmtMoney(platoSel.precio)}` : ""}
                  className="w-full border rounded-lg px-3 py-2 bg-gray-50"
                  placeholder="Selecciona un plato"
                />
              </div>
              <div>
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
            </div>

            <button
              type="button"
              onClick={addDetalle}
              disabled={!platoSel}
              className={`mt-3 w-full rounded-xl px-4 py-2 text-white font-medium transition ${
                !platoSel ? "bg-emerald-400/60 cursor-not-allowed" : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              Agregar
            </button>
          </div>

          {/* método + descripción + total */}
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <label className="block text-sm mb-1">Método de pago</label>
            <select
              className="w-full border rounded-lg px-3 py-2 mb-3"
              value={metodo}
              onChange={(e) => setMetodo(e.target.value)}
            >
              {METODOS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <label className="block text-sm mb-1">Descripción</label>
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Venta registrada"
              className="w-full border rounded-lg px-3 py-2 mb-4"
            />

            <div className="flex items-center justify-between text-sm mb-4">
              <span className="text-gray-600">Total</span>
              <span className="text-lg font-extrabold">${fmtMoney(total)}</span>
            </div>

            <button
              onClick={registrarVenta}
              disabled={detalles.length === 0 || cargando}
              className={`w-full rounded-xl px-4 py-2 text-white font-medium transition 
                ${detalles.length === 0 || cargando ? "bg-indigo-400/60 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"}`}
            >
              Registrar venta
            </button>
          </div>
        </div>

        {/* Columna derecha: carrito y movimientos */}
        <div className="lg:col-span-2 space-y-6">
          {/* Carrito / detalles */}
          <div className="bg-white rounded-2xl border shadow-sm">
            <div className="px-5 py-4 border-b">
              <h3 className="font-semibold">Detalle de la venta</h3>
            </div>
            <div className="overflow-auto max-h-[50vh]">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="text-left p-3">Plato</th>
                    <th className="text-left p-3 w-24">Cant.</th>
                    <th className="text-left p-3 w-28">Precio</th>
                    <th className="text-left p-3 w-28">Importe</th>
                    <th className="text-left p-3 w-24">—</th>
                  </tr>
                </thead>
                <tbody>
                  {detalles.map((d) => (
                    <tr key={d.plato_id} className="border-t">
                      <td className="p-3">{d.nombre}</td>
                      <td className="p-3">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={String(d.cantidad)}
                          onKeyDown={onlyIntKeydown}
                          onChange={(e) =>
                            updateCant(d.plato_id, e.target.value.replace(/[^0-9]/g, ""))
                          }
                          className="w-20 border rounded-lg px-2 py-1"
                        />
                      </td>
                      <td className="p-3">${fmtMoney(d.precio)}</td>
                      <td className="p-3 font-medium">${fmtMoney(d.cantidad * d.precio)}</td>
                      <td className="p-3">
                        <button
                          className="inline-flex items-center gap-1 border rounded-full px-3 py-1 text-rose-700 border-rose-200 hover:bg-rose-50"
                          onClick={() => removeDetalle(d.plato_id)}
                        >
                          <FiTrash2 /> Quitar
                        </button>
                      </td>
                    </tr>
                  ))}

                  {detalles.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-gray-500">
                        Aún no has agregado platos.
                      </td>
                    </tr>
                  )}
                </tbody>
                {detalles.length > 0 && (
                  <tfoot>
                    <tr className="border-t bg-gray-50">
                      <td className="p-3 font-semibold" colSpan={3}>
                        Subtotal
                      </td>
                      <td className="p-3 font-extrabold">${fmtMoney(subtotal)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Movimientos de caja */}
          <div className="bg-white rounded-2xl border shadow-sm">
            <div className="px-5 py-4 border-b flex items-center gap-2">
              <span className="text-lg">📒</span>
              <h3 className="font-semibold">Movimientos de Caja</h3>
            </div>

            <div className="overflow-auto max-h-[50vh]">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="text-left p-3">ID</th>
                    <th className="text-left p-3">Tipo</th>
                    <th className="text-left p-3">Monto</th>
                    <th className="text-left p-3">Descripción</th>
                    <th className="text-left p-3">Método</th>
                    <th className="text-left p-3">Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {movs.map((m, i) => (
                    <tr key={m.id || i} className={`${i % 2 ? "bg-white" : "bg-gray-50/40"} border-t`}>
                      <td className="p-3">{m.id}</td>
                      <td className="p-3">{m.tipo}</td>
                      <td className="p-3 font-medium">${fmtMoney(m.monto ?? m.total ?? 0)}</td>
                      <td className="p-3">{m.descripcion}</td>
                      <td className="p-3">{m.metodo_pago || m.metodo || "-"}</td>
                      <td className="p-3">
                        {m.fecha ? new Date(m.fecha).toLocaleString() : "-"}
                      </td>
                    </tr>
                  ))}
                  {movs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-500">
                        No hay movimientos registrados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* ===== Modal de Cierre de Caja ===== */}
      {showCierre && (
        <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold">Cierre de caja</h2>
              <button onClick={() => setShowCierre(false)} className="p-2 rounded-lg hover:bg-gray-100">
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Rango */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm mb-1">Desde</label>
                  <input
                    type="date"
                    value={desde}
                    onChange={(e) => setDesde(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-sm mb-1">Hasta</label>
                  <input
                    type="date"
                    value={hasta}
                    onChange={(e) => setHasta(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    onClick={cargarPreview}
                    className="w-full rounded-xl px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Calcular
                  </button>
                </div>
              </div>

              {/* Preview */}
              {cPrev && (
                <div className="border rounded-xl p-4">
                  <div className="text-sm text-gray-600 mb-2">
                    Rango: {new Date(cPrev.desde).toLocaleString()} —{" "}
                    {new Date(cPrev.hasta).toLocaleString()}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="border rounded-lg p-3">
                      <div className="font-semibold mb-2">Totales por método</div>
                      <ul className="text-sm space-y-1">
                        {cPrev.por_metodo.map((m) => (
                          <li key={m.metodo} className="flex justify-between">
                            <span>{m.metodo}</span>
                            <span className="font-medium">${fmtMoney(m.total)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="border rounded-lg p-3">
                      <div className="flex justify-between text-sm">
                        <span>Total general</span>
                        <span className="font-semibold">${fmtMoney(cPrev.total_general)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Efectivo esperado</span>
                        <span className="font-semibold">${fmtMoney(cPrev.efectivo_esperado)}</span>
                      </div>
                      <div className="mt-3">
                        <label className="block text-sm mb-1">Efectivo contado</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={efectivoContado}
                          onKeyDown={onlyNumberKeydown}
                          onChange={(e) =>
                            setEfectivoContado(e.target.value.replace(/[^0-9.,]/g, ""))
                          }
                          className="w-full border rounded-lg px-3 py-2"
                          placeholder="0.00"
                        />
                      </div>
                      <div className="flex justify-between text-sm mt-2">
                        <span>Diferencia</span>
                        <span
                          className={`font-extrabold ${
                            toNum(efectivoContado) - Number(cPrev.efectivo_esperado || 0) === 0
                              ? "text-green-700"
                              : "text-rose-700"
                          }`}
                        >
                          $
                          {fmtMoney(
                            toNum(efectivoContado) - Number(cPrev.efectivo_esperado || 0)
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3">
                    <label className="block text-sm mb-1">Observaciones</label>
                    <input
                      value={obs}
                      onChange={(e) => setObs(e.target.value)}
                      className="w-full border rounded-lg px-3 py-2"
                      placeholder="Notas del cierre (opcional)"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t flex justify-end gap-2">
              <button
                onClick={() => setShowCierre(false)}
                className="px-4 py-2 border rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={guardarCierre}
                disabled={!cPrev || !efectivoContado}
                className={`px-4 py-2 rounded-lg text-white ${
                  !cPrev || !efectivoContado
                    ? "bg-indigo-400/60 cursor-not-allowed"
                    : "bg-indigo-600 hover:bg-indigo-700"
                }`}
              >
                Guardar cierre
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
