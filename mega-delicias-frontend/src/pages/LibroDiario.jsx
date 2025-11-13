import React, { useEffect, useMemo, useState } from "react";
import AppLayout from "../components/AppLayout";
import { FiDownload, FiPlus, FiRefreshCw } from "react-icons/fi";
import { utils as XLSXUtils, writeFile as XLSXWriteFile } from "xlsx";
import jsPDF from "jspdf";
import "jspdf-autotable";

const API = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token") || ""}` });

export default function LibroDiario() {
  const [msg, setMsg] = useState("");
  const [cuentas, setCuentas] = useState([]);
  const [defaultCuentaId, setDefaultCuentaId] = useState(""); // ← aquí guardamos la cuenta base
  const [asientos, setAsientos] = useState([]);
  const [fechaInicio, setFechaInicio] = useState("2025-01-01");
  const [fechaFin, setFechaFin] = useState(new Date().toISOString().slice(0,10));

  // Formulario “Nuevo asiento”
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0,10));
  const [descripcion, setDescripcion] = useState("");
  const [lineas, setLineas] = useState([
    { cuenta_id: "", debe: "", haber: "" }
  ]);

  const fmt = (n) => Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2, maximumFractionDigits:2});

  const asignarCuentaBase = (arr, cuentaId) =>
    arr.map(ln => ({ ...ln, cuenta_id: ln.cuenta_id || cuentaId || "" }));

  const cargarCuentas = async () => {
    try {
      const r = await fetch(`${API}/api/contabilidad/cuentas`, { headers: { ...authHeaders() } });
      let data = await r.json();

      if (!Array.isArray(data) || data.length === 0) {
        // No hay cuentas → seed automático
        const s = await fetch(`${API}/api/contabilidad/seed-cuentas`, {
          method: "POST",
          headers: { ...authHeaders() }
        });
        if (!s.ok) {
          const d = await s.json().catch(()=> ({}));
          throw new Error(d?.message || "No se pudo sembrar el plan de cuentas");
        }
        const r2 = await fetch(`${API}/api/contabilidad/cuentas`, { headers: { ...authHeaders() } });
        data = await r2.json();
        setMsg("✅ Plan de cuentas creado");
      }

      // Guardamos cuentas
      setCuentas(data);

      // Buscamos la cuenta Caja (1.1.1). Si no, tomamos la primera.
      const caja = data.find(c => c.codigo === "1.1.1") || data[0];
      const baseId = String(caja?.id || "");
      setDefaultCuentaId(baseId);

      // Asegurarnos de que las líneas tengan cuenta base
      setLineas(prev => asignarCuentaBase(prev, baseId));
    } catch (e) {
      setMsg("❌ " + e.message);
    } finally {
      setTimeout(()=>setMsg(""), 2500);
    }
  };

  const cargarAsientos = async () => {
    try {
      const q = new URLSearchParams({ fechaInicio, fechaFin });
      const r = await fetch(`${API}/api/contabilidad/libro-diario?${q.toString()}`, { headers: { ...authHeaders() } });
      const data = await r.json();
      setAsientos(Array.isArray(data) ? data : []);
    } catch (e) {
      setMsg("❌ Error obteniendo asientos");
    } finally {
      setTimeout(()=>setMsg(""), 2500);
    }
  };

  useEffect(()=> { cargarCuentas(); }, []);
  useEffect(()=> { cargarAsientos(); }, [fechaInicio, fechaFin]);

  const agregarLinea = () => {
    // Cada línea nueva ya viene con la cuenta base
    setLineas(prev => [...prev, { cuenta_id: defaultCuentaId, debe:"", haber:"" }]);
  };

  const actualizarLinea = (i, campo, valor) => {
    setLineas((prev)=>{
      const cp = [...prev];
      cp[i] = { ...cp[i], [campo]: valor };
      return cp;
    });
  };

  const eliminarLinea = (i) => setLineas((prev)=> prev.filter((_,idx)=> idx!==i));

  const onlyMoneyKeydown = (e) => {
    const nav = ["Backspace","Delete","ArrowLeft","ArrowRight","Tab","Home","End"];
    const cmd = (e.ctrlKey || e.metaKey) && ["a","c","v","x"].includes(e.key.toLowerCase());
    if (nav.includes(e.key) || cmd) return;
    if (!/^[0-9.]$/.test(e.key)) e.preventDefault(); // sin letras ni 'e'
  };

  const crearAsiento = async () => {
    try {
      if (!descripcion.trim()) return setMsg("⚠️ Ingresa una descripción");

      // Validación: montos y sumas, usando cuenta base por defecto
      let sumDebe = 0, sumHaber = 0;
      const det = [];
      for (const ln of lineas) {
        const cuentaId = ln.cuenta_id || defaultCuentaId; // ← fuerza base
        if (!cuentaId) return setMsg("⚠️ No hay cuenta base disponible");

        const d = Number(ln.debe || 0);
        const h = Number(ln.haber || 0);
        if (!isFinite(d) || !isFinite(h)) return setMsg("⚠️ Montos inválidos");
        if (d === 0 && h === 0) return setMsg("⚠️ Debe/Haber no pueden ser ambos 0");

        sumDebe += d;
        sumHaber += h;
        det.push({ cuenta_id: cuentaId, debe: d, haber: h });
      }
      if (Number(sumDebe.toFixed(2)) !== Number(sumHaber.toFixed(2))) {
        return setMsg("⚠️ Debe y Haber deben ser iguales");
      }

      const r = await fetch(`${API}/api/contabilidad/asientos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          fecha,
          descripcion: descripcion.trim(),
          referencia: null,
          detalles: det
        })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.message || "No se pudo crear el asiento");

      setMsg("✅ Asiento creado");
      // Limpia (dejamos 1 línea ya con cuenta base)
      setDescripcion("");
      setLineas([{ cuenta_id: defaultCuentaId, debe:"", haber:"" }]);
      await cargarAsientos();
    } catch (e) {
      setMsg("❌ " + e.message);
    } finally {
      setTimeout(()=>setMsg(""), 2500);
    }
  };

  // ---- Exportar Excel ----
  const exportarExcel = () => {
    const rows = [];
    rows.push(["Fecha", "Descripción", "Cuenta", "Código", "Debe", "Haber"]);
    asientos.forEach(a=>{
      (a.movimientos || []).forEach(m => {
        rows.push([
          a.fecha ? new Date(a.fecha).toLocaleDateString(): "",
          a.descripcion || "",
          m.cuenta_nombre || "",
          m.cuenta_codigo || "",
          Number(m.debe || 0),
          Number(m.haber || 0)
        ]);
      });
    });
    const wb = XLSXUtils.book_new();
    const ws = XLSXUtils.aoa_to_sheet(rows);
    XLSXUtils.book_append_sheet(wb, ws, "Libro Diario");
    XLSXWriteFile(wb, `LibroDiario_${fechaInicio}_a_${fechaFin}.xlsx`);
  };

  // ---- Exportar PDF ----
  const exportarPDF = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(12);
    doc.text(`Libro Diario (${fechaInicio} a ${fechaFin})`, 14, 14);

    const body = [];
    asientos.forEach(a=>{
      (a.movimientos || []).forEach(m=>{
        body.push([
          a.fecha ? new Date(a.fecha).toLocaleDateString() : "",
          a.descripcion || "",
          m.cuenta_nombre || "",
          m.cuenta_codigo || "",
          fmt(m.debe || 0),
          fmt(m.haber || 0),
        ]);
      });
    });

    doc.autoTable({
      head: [["Fecha", "Descripción", "Cuenta", "Código", "Debe", "Haber"]],
      body,
      startY: 20,
      styles: { fontSize: 9 },
      theme: "grid",
    });

    doc.save(`LibroDiario_${fechaInicio}_a_${fechaFin}.pdf`);
  };

  // Totales rápidos
  const totales = useMemo(()=>{
    let d=0,h=0;
    asientos.forEach(a => {
      (a.movimientos||[]).forEach(m=> {
        d += Number(m.debe||0);
        h += Number(m.haber||0);
      });
    });
    return { d, h };
  }, [asientos]);

  return (
    <AppLayout title="Libro Diario">
      <div className="-mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b sticky top-16 z-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="bg-gray-100 rounded-xl px-3 py-2">
              <input type="date" value={fechaInicio} onChange={(e)=>setFechaInicio(e.target.value)} className="bg-transparent outline-none text-sm"/>
            </div>
            <div className="bg-gray-100 rounded-xl px-3 py-2">
              <input type="date" value={fechaFin} onChange={(e)=>setFechaFin(e.target.value)} className="bg-transparent outline-none text-sm"/>
            </div>

            <button onClick={cargarAsientos} className="inline-flex items-center gap-2 border rounded-xl px-3 py-2 text-sm hover:bg-gray-50">
              <FiRefreshCw/> Actualizar
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={exportarExcel} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-white bg-emerald-600 hover:bg-emerald-700">
              <FiDownload/> Excel
            </button>
            <button onClick={exportarPDF} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border hover:bg-gray-50">
              <FiDownload/> PDF
            </button>
          </div>
        </div>
        {msg && <div className="mt-2 text-sm">{msg}</div>}
      </div>

      {/* Formulario nuevo asiento */}
      <div className="mt-6 bg-white rounded-2xl border shadow-sm p-5">
        <div className="font-semibold mb-3">Nuevo asiento</div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3">
          <div>
            <label className="text-xs text-gray-600">Fecha</label>
            <input type="date" value={fecha} onChange={(e)=>setFecha(e.target.value)} className="w-full border rounded-xl px-3 py-2"/>
          </div>
          <div className="md:col-span-3">
            <label className="text-xs text-gray-600">Descripción</label>
            <input value={descripcion} onChange={(e)=>setDescripcion(e.target.value)} className="w-full border rounded-xl px-3 py-2" placeholder="Ej. Venta del día"/>
          </div>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-2 text-left">Cuenta</th>
                <th className="p-2 text-left w-32">Debe</th>
                <th className="p-2 text-left w-32">Haber</th>
                <th className="p-2 text-left w-20">—</th>
              </tr>
            </thead>
            <tbody>
              {lineas.map((ln, i)=> (
                <tr key={i} className="border-t">
                  <td className="p-2">
                    <select
                      value={ln.cuenta_id || defaultCuentaId}
                      onChange={(e)=> actualizarLinea(i,'cuenta_id', e.target.value)}
                      className="w-full border rounded-xl px-3 py-2"
                    >
                      {/* ya viene seleccionada la base */}
                      {cuentas.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} — {c.nombre}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      onKeyDown={onlyMoneyKeydown}
                      value={ln.debe}
                      onChange={(e)=> actualizarLinea(i,'debe', e.target.value.replace(/[^0-9.]/g,''))}
                      className="w-full border rounded-xl px-3 py-2 text-right"
                      placeholder="0.00"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      onKeyDown={onlyMoneyKeydown}
                      value={ln.haber}
                      onChange={(e)=> actualizarLinea(i,'haber', e.target.value.replace(/[^0-9.]/g,''))}
                      className="w-full border rounded-xl px-3 py-2 text-right"
                      placeholder="0.00"
                    />
                  </td>
                  <td className="p-2">
                    <button onClick={()=> eliminarLinea(i)} className="border rounded-full px-3 py-1 hover:bg-gray-50">Quitar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <button onClick={agregarLinea} className="inline-flex items-center gap-2 border rounded-xl px-3 py-2 text-sm hover:bg-gray-50">
            <FiPlus/> Agregar línea
          </button>
          <button onClick={crearAsiento} className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-white bg-indigo-600 hover:bg-indigo-700">
            Guardar asiento
          </button>
        </div>
      </div>

      {/* Tabla de asientos */}
      <div className="mt-6 bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b font-semibold">Asientos</div>
        <div className="overflow-auto max-h-[60vh]">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                <th className="p-3 text-left">Fecha</th>
                <th className="p-3 text-left">Descripción</th>
                <th className="p-3 text-left">Movimientos</th>
                <th className="p-3 text-right">Debe</th>
                <th className="p-3 text-right">Haber</th>
              </tr>
            </thead>
            <tbody>
              {asientos.map((a,idx)=>{
                let d=0,h=0;
                (a.movimientos||[]).forEach(m => { d+=Number(m.debe||0); h+=Number(m.haber||0); });
                return (
                  <tr key={idx} className="border-t">
                    <td className="p-3">{a.fecha ? new Date(a.fecha).toLocaleDateString() : "-"}</td>
                    <td className="p-3">{a.descripcion || "-"}</td>
                    <td className="p-3">
                      {(a.movimientos||[]).map((m,i)=>(
                        <div key={i} className="text-gray-700">
                          {m.cuenta_codigo} {m.cuenta_nombre} — D:{fmt(m.debe||0)} H:{fmt(m.haber||0)}
                        </div>
                      ))}
                    </td>
                    <td className="p-3 text-right">{fmt(d)}</td>
                    <td className="p-3 text-right">{fmt(h)}</td>
                  </tr>
                );
              })}
              {asientos.length===0 && (
                <tr><td colSpan={5} className="p-6 text-center text-gray-500">Sin asientos</td></tr>
              )}
            </tbody>
            {asientos.length>0 && (
              <tfoot>
                <tr className="border-t bg-gray-50">
                  <td className="p-3 font-semibold" colSpan={3}>Totales</td>
                  <td className="p-3 text-right font-bold">{fmt(totales.d)}</td>
                  <td className="p-3 text-right font-bold">{fmt(totales.h)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
