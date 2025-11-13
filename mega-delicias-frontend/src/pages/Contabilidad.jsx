// src/pages/Contabilidad.jsx
import React from "react";
import { 
  FaCalculator,
  FaArrowLeft,
  FaPlus,
  FaBook,
  FaBalanceScale,
  FaColumns,
  FaBuilding
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import logo from "../assets/logo-megadelicias.png";

export default function Contabilidad() {
  const navigate = useNavigate();

  const volverAlDashboard = () => navigate("/dashboard");

  // 🔹 Solo módulos listos
  const opciones = [
    {
      id: "libro-diario",
      titulo: "Libro Diario",
      descripcion: "Registro cronológico de las transacciones",
      icono: <FaBook size={36} />,
      color: "from-emerald-400 to-emerald-600",
      path: "/contabilidad/libro-diario",
    },
    {
      id: "mayores-contables",
      titulo: "Mayores Contables",
      descripcion: "Cuentas T y saldos por cuenta",
      icono: <FaColumns size={36} />,
      color: "from-teal-400 to-teal-600",
      path: "/contabilidad/mayores",
    },
    {
      id: "balanza-comprobacion",
      titulo: "Balanza de Comprobación",
      descripcion: "Verificación de sumas y saldos",
      icono: <FaBalanceScale size={36} />,
      color: "from-cyan-400 to-cyan-600",
      path: "/contabilidad/balanza",
    },
    {
      id: "balance-general",
      titulo: "Balance General",
      descripcion: "Estado de situación financiera",
      icono: <FaBuilding size={36} />,
      color: "from-blue-400 to-blue-600",
      path: "/contabilidad/balance-general",
    },
  ];

  const manejarClickOpcion = (path) => {
    if (path) navigate(path);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100">
      {/* Header */}
      <div className="bg-white shadow-md">
        <div className="flex justify-between items-center px-6 py-4">
          <div className="flex items-center space-x-4">
            <button
              onClick={volverAlDashboard}
              className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 transition"
              title="Volver al Dashboard"
            >
              <FaArrowLeft />
              <span>Volver</span>
            </button>
            <div className="h-8 w-px bg-gray-300" />
            <img src={logo} alt="Logo Mega Delicias" className="w-28" />
          </div>

          <h1 className="text-2xl font-bold text-gray-800">
            <FaCalculator className="inline mr-2 text-blue-600" />
            Contabilidad
          </h1>
        </div>
      </div>

      {/* Contenido */}
      <div className="container mx-auto px-6 py-8">
        {/* Encabezado */}
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-800 mb-2">Módulos Contables</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Accede a los libros y reportes contables principales del sistema.
          </p>
        </div>

        {/* Tarjetas de módulos */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
          {opciones.map((opcion) => (
            <div
              key={opcion.id}
              onClick={() => manejarClickOpcion(opcion.path)}
              className={`
                bg-gradient-to-br ${opcion.color}
                p-6 rounded-xl shadow-lg hover:shadow-xl
                transform hover:scale-105 transition-all duration-300
                cursor-pointer border border-white/20
              `}
            >
              <div className="text-white">
                <div className="flex items-center justify-between mb-4">
                  <div className="text-white/90">{opcion.icono}</div>
                  <FaPlus className="text-white/60" />
                </div>

                <h3 className="text-lg font-bold mb-1">{opcion.titulo}</h3>
                <p className="text-white/90 text-sm leading-relaxed">
                  {opcion.descripcion}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Nota informativa */}
        <div className="mt-10 max-w-3xl mx-auto">
          <div className="bg-white rounded-xl shadow p-5 border">
            <p className="text-sm text-gray-600">
              Estamos enfocándonos en estos cuatro módulos para asegurar su estabilidad y flujo
              completo (captura ➜ consulta ➜ reporte). Cuando estén 100% sólidos, activamos los
              demás (Bancos, Ingresos, Gastos, Facturación, etc.) con sus asientos automáticos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
