import React, { useEffect, useMemo, useState } from "react";
import AppLayout from "../components/AppLayout";
import { FiSearch } from "react-icons/fi";

const API = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")||""}` });
const fmt = (n)=> Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2, maximumFractionDigits:2});

export default function BalanceComprobracion() {
  const [desde, setDesde] = useState("2025-01-01");
  const [hasta, setHasta] = useState(new Date().toISOString().slice(0,10));
  const [rows, setRows] = useState([]);

  const fetchData = async () => {
    const url = `${API}/api/contabilidad/balanza?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}`;
    const r = await fetch(url, { headers: { ...authHeaders() }});
    const data = await r.json();
    setRows(Array.isArray(data)? data : []);
  };

  useEffect(()=>{ fetchData(); }, [desde, hasta]);

  const sumDebe = useMemo(()=> rows.reduce((s,r)=>s+Number(r.debe||0),0),[rows]);
  const sumHaber= useMemo(()=> rows.reduce((s,r)=>s+Number(r.haber||0),0),[rows]);
  const sumSD   = useMemo(()=> rows.reduce((s,r)=>s+Number(r.saldo_deudor||0),0),[rows]);
  const sumSA   = useMemo(()=> rows.reduce((s,r)=>s+Number(r.saldo_acreedor||0),0),[rows]);
  const ok = Math.abs(sumDebe - sumHaber) < 0.005 && Math.abs(sumSD - sumSA) < 0.005;

  return (
    <AppLayout title="Balanza de Comprobación">
      <div className="-mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b sticky top-16 z-10">
        <div className="flex items-center gap-2">
          <div className="bg-gray-100 rounded-xl px-3 py-2">
            <input type="date" value={desde} onChange={(e)=>setDesde(e.target.value)} className="bg-transparent outline-none text-sm"/>
          </div>
          <div className="bg-gray-100 rounded-xl px-3 py-2">
            <input type="date" value={hasta} onChange={(e)=>setHasta(e.target.value)} className="bg-transparent outline-none text-sm"/>
          </div>
          <button onClick={fetchData} className="inline-flex items-center gap-2 border rounded-xl px-3 py-2 text-sm hover:bg-gray-50">
            <FiSearch/> Buscar
          </button>
          <div className={`ml-auto text-sm ${ok? 'text-emerald-700':'text-rose-700'}`}>
            {ok ? "Balanza correcta ✓" : "Diferencias detectadas"}
          </div>
        </div>
      </div>

      <div className="mt-6 bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b font-semibold">Sumas y Saldos</div>
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-3 text-left">Código</th>
                <th className="p-3 text-left">Nombre</th>
                <th className="p-3 text-right">Debe</th>
                <th className="p-3 text-right">Haber</th>
                <th className="p-3 text-right">Saldo Deudor</th>
                <th className="p-3 text-right">Saldo Acreedor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r=> (
                <tr key={r.id} className="border-t">
                  <td className="p-3">{r.codigo}</td>
                  <td className="p-3">{r.nombre}</td>
                  <td className="p-3 text-right">{fmt(r.debe)}</td>
                  <td className="p-3 text-right">{fmt(r.haber)}</td>
                  <td className="p-3 text-right">{fmt(r.saldo_deudor)}</td>
                  <td className="p-3 text-right">{fmt(r.saldo_acreedor)}</td>
                </tr>
              ))}
              {rows.length===0 && <tr><td colSpan={6} className="p-6 text-center text-gray-500">Sin datos</td></tr>}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50 border-t font-semibold">
                <td className="p-3" colSpan={2}>Totales</td>
                <td className="p-3 text-right">L {fmt(sumDebe)}</td>
                <td className="p-3 text-right">L {fmt(sumHaber)}</td>
                <td className="p-3 text-right">L {fmt(sumSD)}</td>
                <td className="p-3 text-right">L {fmt(sumSA)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
