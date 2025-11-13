import React, { useEffect, useMemo, useState } from "react";
import AppLayout from "../components/AppLayout";
import { FiSearch } from "react-icons/fi";

const API = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")||""}` });

const fmt = (n)=> Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2, maximumFractionDigits:2});

export default function Mayores() {
  const [cuentas, setCuentas] = useState([]);
  const [cuentaId, setCuentaId] = useState("");
  const [desde, setDesde] = useState("2025-01-01");
  const [hasta, setHasta] = useState(new Date().toISOString().slice(0,10));
  const [rows, setRows] = useState([]);

  const fetchCuentas = async () => {
    try {
      const r = await fetch(`${API}/api/contabilidad/cuentas`, { headers: { ...authHeaders() }});
      const data = await r.json();
      setCuentas(Array.isArray(data)? data : []);
    } catch { setCuentas([]); }
  };

  const fetchMayores = async () => {
    const q = new URLSearchParams();
    q.set("desde", desde); q.set("hasta", hasta);
    if (cuentaId) q.set("cuenta_id", cuentaId);
    const r = await fetch(`${API}/api/contabilidad/mayores?${q.toString()}`, { headers: { ...authHeaders() }});
    const data = await r.json();
    setRows(Array.isArray(data)? data : []);
  };

  useEffect(()=>{ fetchCuentas(); },[]);
  useEffect(()=>{ fetchMayores(); },[desde, hasta, cuentaId]);

  const selected = useMemo(()=> rows.find(r => String(r.id) === String(cuentaId)) || null, [rows, cuentaId]);

  return (
    <AppLayout title="Mayores contables (Cuenta T)">
      <div className="-mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b sticky top-16 z-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="bg-gray-100 rounded-xl px-3 py-2">
              <input type="date" value={desde} onChange={(e)=>setDesde(e.target.value)} className="bg-transparent outline-none text-sm"/>
            </div>
            <div className="bg-gray-100 rounded-xl px-3 py-2">
              <input type="date" value={hasta} onChange={(e)=>setHasta(e.target.value)} className="bg-transparent outline-none text-sm"/>
            </div>
            <select value={cuentaId} onChange={(e)=>setCuentaId(e.target.value)} className="border rounded-xl px-3 py-2 text-sm">
              <option value="">Todas las cuentas</option>
              {cuentas.map(c=> <option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>)}
            </select>
            <button onClick={fetchMayores} className="inline-flex items-center gap-2 border rounded-xl px-3 py-2 text-sm hover:bg-gray-50">
              <FiSearch/> Buscar
            </button>
          </div>
        </div>
      </div>

      {/* Si hay una cuenta elegida, mostramos su T; si no, tabla resumen */}
      {selected ? (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border shadow-sm p-5">
            <div className="font-semibold mb-2">{selected.codigo} — {selected.nombre}</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="border rounded-xl p-4">
                <div className="font-semibold mb-2">Debe</div>
                <div className="text-2xl">L {fmt(selected.debe)}</div>
              </div>
              <div className="border rounded-xl p-4">
                <div className="font-semibold mb-2">Haber</div>
                <div className="text-2xl">L {fmt(selected.haber)}</div>
              </div>
            </div>
            <div className="mt-3 border rounded-xl p-4 bg-gray-50">
              <div className="font-semibold">Saldo</div>
              <div className="text-2xl">L {fmt(selected.saldo)}</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 bg-white rounded-2xl border shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b font-semibold">Saldos por cuenta</div>
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 sticky top-0 z-10">
                <tr>
                  <th className="p-3 text-left">Código</th>
                  <th className="p-3 text-left">Nombre</th>
                  <th className="p-3 text-right">Debe</th>
                  <th className="p-3 text-right">Haber</th>
                  <th className="p-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r=> (
                  <tr key={r.id} className="border-t">
                    <td className="p-3">{r.codigo}</td>
                    <td className="p-3">{r.nombre}</td>
                    <td className="p-3 text-right">{fmt(r.debe)}</td>
                    <td className="p-3 text-right">{fmt(r.haber)}</td>
                    <td className="p-3 text-right">{fmt(r.saldo)}</td>
                  </tr>
                ))}
                {rows.length===0 && <tr><td colSpan={5} className="p-6 text-center text-gray-500">Sin datos</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
