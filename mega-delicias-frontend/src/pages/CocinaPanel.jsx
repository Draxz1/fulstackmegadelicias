import React, { useEffect, useMemo, useRef, useState } from "react";
import AppLayout from "../components/AppLayout";
import {
  FiRefreshCw,
  FiSearch,
  FiClock,
  FiPlayCircle,
  FiCheckCircle,
  FiPackage,
  FiXCircle,
  FiRotateCw,
  FiList,
} from "react-icons/fi";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const getToken = () => localStorage.getItem("token") || "";
const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

/* ====== helpers de estilo ====== */
const cls = (...xs) => xs.filter(Boolean).join(" ");

const estadoConfig = {
  PENDIENTE: { text: "Pendiente",   dot: "bg-amber-500",   pill: "bg-amber-50 text-amber-700 ring-amber-200" },
  EN_PROCESO:{ text: "En proceso",  dot: "bg-indigo-500",  pill: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  LISTO:     { text: "Listo",       dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  ENTREGADO: { text: "Entregado",   dot: "bg-slate-500",   pill: "bg-slate-50 text-slate-700 ring-slate-200" },
  CANCELADO: { text: "Cancelado",   dot: "bg-rose-500",    pill: "bg-rose-50 text-rose-700 ring-rose-200" },
};

const TABS = [
  { key: "TODOS", label: "Todos" },
  { key: "PENDIENTE", label: "Pendiente" },
  { key: "EN_PROCESO", label: "En proceso" },
  { key: "LISTO", label: "Listo" },
  { key: "ENTREGADO", label: "Entregado" },
  { key: "CANCELADO", label: "Cancelado" },
];

export default function CocinaPanel() {
  const [data, setData] = useState([]);
  const [tab, setTab] = useState("PENDIENTE");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState({}); // { [id]: true } para bloquear botones por pedido
  const [toast, setToast] = useState(null);

  const timer = useRef(null);

  const fetchPedidos = async (showToast = false) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/cocina`, { headers: { ...authHeaders() } });
      const json = await res.json();
      if (Array.isArray(json)) setData(json);
      else setData([]);
      if (showToast) show("Actualizado");
    } catch (e) {
      show("Error al cargar cocina", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPedidos();
    // auto refresh cada 12s
    timer.current = setInterval(() => fetchPedidos(false), 12000);
    return () => clearInterval(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const show = (msg, type = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2200);
  };

  const cambiarEstado = async (id, estado) => {
    setBusy((b) => ({ ...b, [id]: true }));
    try {
      const res = await fetch(`${API_BASE}/api/cocina/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ estado }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "No se pudo actualizar");

      // Optimistic: actualizamos local sin recargar todo
      setData((prev) =>
        prev.map((p) => (p.id === id ? { ...p, estado } : p))
      );
      show("Estado actualizado");
    } catch (e) {
      show(e.message || "Error al actualizar", "error");
    } finally {
      setBusy((b) => ({ ...b, [id]: false }));
    }
  };

  const avanzar = (p) => {
    if (p.estado === "PENDIENTE") return cambiarEstado(p.id, "EN_PROCESO");
    if (p.estado === "EN_PROCESO") return cambiarEstado(p.id, "LISTO");
    if (p.estado === "LISTO") return cambiarEstado(p.id, "ENTREGADO");
  };
  const reabrir = (p) => {
    if (p.estado === "CANCELADO" || p.estado === "ENTREGADO") {
      return cambiarEstado(p.id, "EN_PROCESO");
    }
    // desde LISTO → EN_PROCESO, desde EN_PROCESO → PENDIENTE
    if (p.estado === "LISTO") return cambiarEstado(p.id, "EN_PROCESO");
    if (p.estado === "EN_PROCESO") return cambiarEstado(p.id, "PENDIENTE");
  };

  const filtrados = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data
      .filter((p) => (tab === "TODOS" ? true : p.estado === tab))
      .filter((p) =>
        !needle
          ? true
          : (p.platos || "")
              .toLowerCase()
              .includes(needle) || String(p.id).includes(needle)
      )
      .sort((a, b) => {
        // más recientes primero por fecha (backend ya manda "fecha")
        const da = new Date(a.fecha || 0).getTime();
        const db = new Date(b.fecha || 0).getTime();
        return db - da;
      });
  }, [data, tab, q]);

  const counters = useMemo(() => {
    const m = { TODOS: data.length };
    for (const t of TABS) if (t.key !== "TODOS") m[t.key] = data.filter((x) => x.estado === t.key).length;
    return m;
  }, [data]);

  return (
    <AppLayout title="Cocina">
      {/* Top bar */}
      <div className="-mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b sticky top-16 z-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <FiList className="text-indigo-600" />
            Gestiona órdenes en la cocina: avanzar estados, reabrir o cancelar. Se actualiza automáticamente.
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-gray-100 rounded-xl px-3 py-2">
              <FiSearch className="text-gray-500" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar por # o plato…"
                className="bg-transparent outline-none text-sm w-48 md:w-64"
              />
            </div>
            <button
              onClick={() => fetchPedidos(true)}
              className={cls(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm text-white transition",
                loading ? "bg-indigo-400/70 cursor-wait" : "bg-indigo-600 hover:bg-indigo-700"
              )}
            >
              <FiRefreshCw /> Actualizar
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-3 flex flex-wrap gap-2">
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={cls(
                  "rounded-2xl px-3 py-1.5 text-sm border transition",
                  active
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white hover:bg-gray-50 border-gray-200 text-gray-700"
                )}
              >
                {t.label}
                <span
                  className={cls(
                    "ml-2 inline-flex items-center justify-center text-xs rounded-full min-w-5 h-5 px-1",
                    active ? "bg-white/20" : "bg-gray-100 text-gray-700"
                  )}
                >
                  {counters[t.key] || 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid de pedidos */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mt-6">
        {filtrados.map((p) => {
          const cfg = estadoConfig[p.estado] || estadoConfig.PENDIENTE;
          const locked = !!busy[p.id];

          return (
            <div
              key={p.id}
              className="bg-white rounded-2xl border shadow-sm p-5 relative overflow-hidden"
            >
              <div className="absolute -top-12 -right-12 w-28 h-28 rounded-full bg-gradient-to-br from-indigo-50 to-white" />
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className={cls("w-2.5 h-2.5 rounded-full", cfg.dot)} />
                  <h3 className="font-semibold">Pedido #{p.id}</h3>
                </div>

                <span
                  className={cls(
                    "inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ring-1",
                    cfg.pill
                  )}
                >
                  {p.estado === "PENDIENTE" && <FiClock />}
                  {p.estado === "EN_PROCESO" && <FiPlayCircle />}
                  {p.estado === "LISTO" && <FiCheckCircle />}
                  {p.estado === "ENTREGADO" && <FiPackage />}
                  {p.estado === "CANCELADO" && <FiXCircle />}
                  {cfg.text}
                </span>
              </div>

              <div className="mt-2 text-xs text-gray-500">
                {p.fecha ? new Date(p.fecha).toLocaleString() : "—"}
              </div>

              <div className="mt-4 bg-gray-50 rounded-xl p-3 text-sm leading-6">
                <div className="text-gray-700">{p.platos || "-"}</div>
              </div>

              {/* Acciones */}
              <div className="mt-4 flex flex-wrap gap-2">
                {/* Avanzar */}
                {(p.estado === "PENDIENTE" || p.estado === "EN_PROCESO" || p.estado === "LISTO") && (
                  <button
                    onClick={() => avanzar(p)}
                    disabled={locked}
                    className={cls(
                      "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-white transition",
                      locked
                        ? "bg-emerald-400/60 cursor-wait"
                        : "bg-emerald-600 hover:bg-emerald-700"
                    )}
                    title="Avanzar estado"
                  >
                    <FiCheckCircle /> {p.estado === "LISTO" ? "Entregar" : "Avanzar"}
                  </button>
                )}

                {/* Reabrir */}
                {(p.estado === "ENTREGADO" ||
                  p.estado === "CANCELADO" ||
                  p.estado === "LISTO" ||
                  p.estado === "EN_PROCESO") && (
                  <button
                    onClick={() => reabrir(p)}
                    disabled={locked}
                    className={cls(
                      "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm border transition",
                      locked
                        ? "border-gray-300 text-gray-400 cursor-wait"
                        : "border-gray-300 text-gray-700 hover:bg-gray-50"
                    )}
                    title="Reabrir / retroceder"
                  >
                    <FiRotateCw /> Reabrir
                  </button>
                )}

                {/* Cancelar */}
                {p.estado !== "ENTREGADO" && p.estado !== "CANCELADO" && (
                  <button
                    onClick={() => cambiarEstado(p.id, "CANCELADO")}
                    disabled={locked}
                    className={cls(
                      "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-white transition",
                      locked ? "bg-rose-400/60 cursor-wait" : "bg-rose-600 hover:bg-rose-700"
                    )}
                    title="Cancelar pedido"
                  >
                    <FiXCircle /> Cancelar
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filtrados.length === 0 && (
          <div className="col-span-full">
            <div className="bg-white rounded-2xl border shadow-sm p-12 text-center text-gray-600">
              {loading ? "Cargando…" : "No hay pedidos para mostrar"}
            </div>
          </div>
        )}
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
