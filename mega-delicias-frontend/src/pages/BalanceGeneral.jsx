import React, { useEffect, useMemo, useState } from "react";
import AppLayout from "../components/AppLayout";
import { FiSearch } from "react-icons/fi";

const API = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")||""}` });
const fmt = (n)=> Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2, maximumFractionDigits:2});

export default function BalanceGeneral() {
  const [desde, setDesde] = useState("2025-01-01");
  const [hasta, setHasta] = useState(new Date().toISOString().slice(0,10));
  const [detalle, setDetalle] = useState([]);
  const [totales, setTotales] = useState({ activos:0, pasivos:0, patrimonio:0 });

  const fetchData = async () => {
    const q = `?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}`;
    const r = await fetch(`${API}/api/contabilidad/balance-general${q}`, { headers: { ...authHeaders() }});
    const data = await r.json();
    setDetalle(Array.isArray(data?.detalle)? data.detalle : []);
    setTotales(data?.totales || {activos:0,pasivos:0,patrimonio:0});
  };

  useEffect(()=>{ fetchData(); }, [desde, hasta]);

  const activos = useMemo(()=> detalle.filter(d=> (d.tipo||"").toLowerCase()==='activo'), [detalle]);
  const pasivos = useMemo(()=> detalle.filter(d=> (d.tipo||"").toLowerCase()==='pasivo'), [detalle]);
  const patrimonio = useMemo(()=> detalle.filter(d=> ['patrimonio','capital'].includes((d.tipo||"").toLowerCase())), [detalle]);

  return (
    <AppLayout title="Balance General">
      <div className="-mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b sticky top-16 z-10">
        <div className="flex items-center gap-2">
          <div className="bg-gray-100 rounded-xl px-3 py-2">
            <input type="date" value={desde} onChange={(e)=>setDesde(e.target.value)} className="bg-transparent outline-none text-sm"/>
          </div>
          <div className="bg-gray-100 rounded-xl px-3 py-2">
            <input type="date" value={hasta} onChange={(e)=>setHasta(e.target.value)} className="bg-transparent outline-none text-sm"/>
          </div>
          <button onClick={fetchData} className="inline-flex items-center gap-2 border rounded-xl px-3 py-2 text-sm hover:bg-gray-50">
            <FiSearch/> Actualizar
          </button>
          <div className="ml-auto text-sm text-gray-600">
            Activos = Pasivos + Patrimonio: <b>{Math.abs((totales.activos - (totales.pasivos + totales.patrimonio))).toFixed(2) === "0.00" ? "OK" : "No cuadra"}</b>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b font-semibold">Activos</div>
          <div className="p-4 space-y-2">
            {activos.map(a=> (
              <div key={a.id} className="flex justify-between text-sm">
                <span>{a.codigo} — {a.nombre}</span>
                <span>L {fmt((a.saldo_inicial||0) + (Number(a.debe||0)-Number(a.haber||0)))}</span>
              </div>
            ))}
          </div>
          <div className="px-5 py-3 border-t bg-gray-50 font-semibold flex justify-between">
            <span>Total Activos</span>
            <span>L {fmt(totales.activos)}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b font-semibold">Pasivos</div>
          <div className="p-4 space-y-2">
            {pasivos.map(a=> (
              <div key={a.id} className="flex justify-between text-sm">
                <span>{a.codigo} — {a.nombre}</span>
                <span>L {fmt((a.saldo_inicial||0) + (Number(a.debe||0)-Number(a.haber||0)))}</span>
              </div>
            ))}
          </div>
          <div className="px-5 py-3 border-t bg-gray-50 font-semibold flex justify-between">
            <span>Total Pasivos</span>
            <span>L {fmt(totales.pasivos)}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b font-semibold">Patrimonio</div>
          <div className="p-4 space-y-2">
            {patrimonio.map(a=> (
              <div key={a.id} className="flex justify-between text-sm">
                <span>{a.codigo} — {a.nombre}</span>
                <span>L {fmt((a.saldo_inicial||0) + (Number(a.debe||0)-Number(a.haber||0)))}</span>
              </div>
            ))}
          </div>
          <div className="px-5 py-3 border-t bg-gray-50 font-semibold flex justify-between">
            <span>Total Patrimonio</span>
            <span>L {fmt(totales.patrimonio)}</span>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
