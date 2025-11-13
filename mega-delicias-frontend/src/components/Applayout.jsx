// src/components/AppLayout.jsx
import { useContext } from "react";
import { UserContext } from "../context/UserContext";
import Sidebar from "./Sidebar";
import { FiBell, FiSearch } from "react-icons/fi";

export default function AppLayout({ children, title = "Dashboard" }) {
  const { logout } = useContext(UserContext);

  return (
    <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] 
      from-rose-100 via-fuchsia-100 to-indigo-100">
      <div className="flex">
        <Sidebar onLogout={logout} />

        <main className="flex-1 min-w-0">
          {/* Topbar */}
          <div className="h-16 px-6 flex items-center justify-between bg-white/70 backdrop-blur sticky top-0 z-10 border-b">
            <h1 className="text-lg md:text-xl font-bold text-gray-800">{title}</h1>
            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-2 bg-gray-100 rounded-xl px-3 py-1.5">
                <FiSearch className="text-gray-500" />
                <input
                  placeholder="Buscar…"
                  className="bg-transparent outline-none text-sm w-56"
                />
              </div>
              <button className="p-2 rounded-xl hover:bg-gray-100">
                <FiBell />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
