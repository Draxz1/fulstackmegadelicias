// src/components/Sidebar.jsx
import { NavLink } from "react-router-dom";
import { useContext, useState } from "react";
import { UserContext } from "../context/UserContext";
import {
  FiUsers, FiDollarSign, FiCoffee, FiArchive, FiList, FiClipboard,
  FiLogOut, FiMenu
} from "react-icons/fi";

const linkBase =
  "flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition";

export default function Sidebar({ onLogout }) {
  const { usuario } = useContext(UserContext);
  const role = (usuario?.rol || usuario?.role || "").toLowerCase();
  const [open, setOpen] = useState(true);

  const can = (roles) => role === "admin" || roles.includes(role);

  // ⬇️ SOLO ESTOS ÍTEMS
  const items = [
    { to: "/admin",        label: "Administrador", icon: <FiUsers />,     show: can(["admin"]) },
    { to: "/caja",         label: "Caja",          icon: <FiDollarSign />, show: can(["admin","cajero","mesero"]) },
    { to: "/mesero",       label: "Mesero",        icon: <FiCoffee />,     show: can(["mesero"]) },
    { to: "/inventario",   label: "Inventario",    icon: <FiArchive />,    show: can(["admin"]) },
    { to: "/cocina",       label: "Cocina",        icon: <FiList />,       show: can(["admin","cocinero"]) },
    { to: "/contabilidad", label: "Contabilidad",  icon: <FiClipboard />,  show: can(["admin","contable"]) },
  ].filter(i => i.show);

  return (
    <aside
      className={`${open ? "w-64" : "w-[4.25rem]"} shrink-0 h-screen sticky top-0
      bg-gradient-to-b from-indigo-700 via-indigo-600 to-purple-600
      text-white p-3 transition-all duration-300`}
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between px-2">
        <div className={`${open ? "block" : "hidden"} leading-tight`}>
          <div className="text-[11px] uppercase opacity-80">MEGADELICIAS</div>
          <div className="text-lg font-extrabold">Panel</div>
          {usuario && (
            <div className="text-[11px] opacity-80">
              {usuario.nombre} · {(role || "usuario")}
            </div>
          )}
        </div>

        {/* Botón menú (blanco) */}
        <button
          className="p-2 rounded-lg bg-white text-indigo-700 shadow-sm hover:shadow
                     hover:bg-white/90 ring-1 ring-white/40 transition"
          onClick={() => setOpen(!open)}
          title="Colapsar"
        >
          <FiMenu />
        </button>
      </div>

      {/* Navegación */}
      <nav className="space-y-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `${linkBase} ${isActive ? "bg-white/25" : "hover:bg-white/10"}`
            }
            title={!open ? item.label : undefined}
          >
            <span className="text-base">{item.icon}</span>
            {open && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Cerrar sesión */}
      <button
        onClick={onLogout}
        className="mt-6 flex items-center gap-2 bg-red-500/90 hover:bg-red-600
                   text-white font-medium text-sm px-3 py-2 rounded-lg transition"
        title="Cerrar sesión"
      >
        <FiLogOut /> {open && "Cerrar sesión"}
      </button>
    </aside>
  );
}
