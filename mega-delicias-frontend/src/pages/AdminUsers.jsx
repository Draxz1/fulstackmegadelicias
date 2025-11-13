import React, { useEffect, useMemo, useState, useContext } from "react";
import AppLayout from "../components/AppLayout";
import { UserContext } from "../context/UserContext";
import { FiPlus, FiSearch, FiEdit2, FiTrash2, FiX, FiCheck } from "react-icons/fi";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const ROLES = ["admin", "mesero", "cocinero", "cajero", "contable"];

// Validaciones
const reNombre = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]{2,40}$/;
const reEmail  = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const rePass   = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%_+\-.,:;]{6,32}$/;

function genPass(len = 10) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@$%_+";
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

const Badge = ({ children }) => (
  <span className="inline-flex items-center rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 text-xs font-medium">
    {children}
  </span>
);

const PillBtn = ({ className = "", ...props }) => (
  <button
    {...props}
    className={`px-3 py-1.5 rounded-full text-sm transition border ${className}`}
  />
);

export default function AdminUsers() {
  const { logout } = useContext(UserContext);
  const [usuarios, setUsuarios] = useState([]);
  const [filtro, setFiltro] = useState("");
  const [cargando, setCargando] = useState(false);
  const [msg, setMsg] = useState("");

  // Modal
  const [show, setShow] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({
    nombre: "",
    correo: "",
    rol: "admin",
    contrasena: "",
    auto: true,
    showPass: false
  });

  const filtrados = useMemo(() => {
    const f = filtro.trim().toLowerCase();
    if (!f) return usuarios;
    return usuarios.filter(
      (u) =>
        u.nombre?.toLowerCase().includes(f) ||
        u.correo?.toLowerCase().includes(f) ||
        u.rol?.toLowerCase().includes(f)
    );
  }, [usuarios, filtro]);

  const fetchUsers = async () => {
    try {
      setCargando(true);
      const res = await fetch(`${API_BASE}/api/usuarios`);
      if (res.status === 401) { logout(); return; }
      const data = await res.json();
      setUsuarios(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
      setMsg("❌ No se pudo cargar usuarios");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  // ---- modal helpers
  const openCreate = () => {
    setIsEdit(false);
    setEditId(null);
    setForm({
      nombre: "",
      correo: "",
      rol: "admin",
      contrasena: genPass(),
      auto: true,
      showPass: false
    });
    setMsg("");
    setShow(true);
  };

  const openEdit = (u) => {
    setIsEdit(true);
    setEditId(u.id);
    setForm({
      nombre: u.nombre || "",
      correo: u.correo || "",
      rol: (u.rol || "admin").toLowerCase(),
      contrasena: "",
      auto: false,
      showPass: false
    });
    setMsg("");
    setShow(true);
  };

  const close = () => setShow(false);

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((p) => {
      const next = { ...p, [name]: type === "checkbox" ? checked : value };
      if (name === "auto" && checked) next.contrasena = genPass();
      return next;
    });
  };

  const validar = () => {
    if (!reNombre.test(form.nombre)) return "Nombre inválido (solo letras/espacios, 2–40).";
    if (!reEmail.test(form.correo)) return "Correo inválido.";
    if (!ROLES.includes(form.rol)) return "Rol inválido.";
    if (!isEdit && !form.auto && !rePass.test(form.contrasena))
      return "La contraseña debe incluir letras y números (6–32).";
    return "";
  };

  const guardar = async () => {
    const err = validar();
    if (err) { setMsg("⚠️ " + err); return; }

    try {
      setCargando(true);
      setMsg("");

      if (isEdit) {
        // PUT sin contraseña
        const res = await fetch(`${API_BASE}/api/usuarios/${editId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: form.nombre.trim(),
            correo: form.correo.trim(),
            rol: form.rol
          })
        });
        if (!res.ok) throw new Error("No se pudo actualizar");
        setMsg("✅ Usuario actualizado");
      } else {
        // POST con contraseña
        const payload = {
          nombre: form.nombre.trim(),
          correo: form.correo.trim(),
          contraseña: form.contrasena,
          rol: form.rol
        };
        const res = await fetch(`${API_BASE}/api/usuarios`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.message || "No se pudo crear");
        setMsg("✅ Usuario creado" + (form.auto ? ` (Contraseña: ${form.contrasena})` : ""));
      }

      close();
      await fetchUsers();
    } catch (e) {
      setMsg("❌ " + e.message);
    } finally {
      setCargando(false);
      setTimeout(() => setMsg(""), 3500);
    }
  };

  const eliminar = async (id) => {
    if (!window.confirm("¿Eliminar este usuario?")) return;
    try {
      setCargando(true);
      const res = await fetch(`${API_BASE}/api/usuarios/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("No se pudo eliminar");
      setMsg("✅ Usuario eliminado");
      await fetchUsers();
    } catch (e) {
      setMsg("❌ " + e.message);
    } finally {
      setCargando(false);
      setTimeout(() => setMsg(""), 3000);
    }
  };

  return (
    <AppLayout title="Gestión de Usuarios">
      {/* Header sticky con acciones */}
      <div className="sticky top-16 z-10 -mx-6 px-6 py-3 bg-white/70 backdrop-blur border-b">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="text-sm text-gray-600">
            Visualiza, filtra y administra los usuarios registrados.
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center gap-2 bg-gray-100 rounded-xl px-3 py-1.5">
              <FiSearch className="text-gray-500" />
              <input
                placeholder="Buscar por nombre, correo o rol"
                className="bg-transparent outline-none text-sm w-64"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
              />
            </div>
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-4 py-2 text-sm"
            >
              <FiPlus /> Agregar usuario
            </button>
          </div>
        </div>
      </div>

      {/* Feedback */}
      {msg && (
        <div className={`mt-4 mb-4 text-sm ${msg.startsWith("✅") ? "text-green-700" : "text-red-700"}`}>
          {msg}
        </div>
      )}

      {/* ✅ Tabla con header fijo arriba */}
      <div className="bg-white rounded-2xl border shadow-sm">
        <div className="overflow-auto max-h-[calc(100vh-280px)]">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr>
                <th className="text-left p-3">Usuario</th>
                <th className="text-left p-3">Correo</th>
                <th className="text-left p-3">Rol</th>
                <th className="text-left p-3 w-40">Acciones</th>
              </tr>
            </thead>

            <tbody>
              {cargando && (
                <tr><td colSpan="4" className="p-6 text-center">Cargando…</td></tr>
              )}

              {!cargando && filtrados.map((u, idx) => (
                <tr key={u.id} className={`${idx % 2 ? "bg-white" : "bg-gray-50/40"} border-t`}>
                  <td className="p-3 font-medium text-gray-800">{u.nombre}</td>
                  <td className="p-3 text-gray-700">{u.correo}</td>
                  <td className="p-3 capitalize">
                    <Badge>{u.rol}</Badge>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <PillBtn
                        onClick={() => openEdit(u)}
                        className="border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                        title="Editar"
                      >
                        <span className="inline-flex items-center gap-1"><FiEdit2 /> Editar</span>
                      </PillBtn>
                      <PillBtn
                        onClick={() => eliminar(u.id)}
                        className="border-rose-200 text-rose-700 hover:bg-rose-50"
                        title="Eliminar"
                      >
                        <span className="inline-flex items-center gap-1"><FiTrash2 /> Eliminar</span>
                      </PillBtn>
                    </div>
                  </td>
                </tr>
              ))}

              {!cargando && filtrados.length === 0 && (
                <tr><td colSpan="4" className="p-6 text-center text-gray-500">Sin resultados</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Crear/Editar */}
      {show && (
        <div className="fixed inset-0 bg-black/40 grid place-items-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold">{isEdit ? "Editar usuario" : "Agregar usuario"}</h2>
              <button onClick={close} className="p-2 rounded-lg hover:bg-gray-100">
                <FiX />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1">Nombre</label>
                <input
                  name="nombre"
                  value={form.nombre}
                  onChange={onChange}
                  className="w-full border rounded-lg px-3 py-2"
                  placeholder="Ej: Juan Pérez"
                />
                {!reNombre.test(form.nombre) && form.nombre !== "" && (
                  <p className="text-xs text-rose-600 mt-1">Solo letras y espacios (2–40).</p>
                )}
              </div>

              <div>
                <label className="block text-sm mb-1">Correo</label>
                <input
                  name="correo"
                  type="email"
                  value={form.correo}
                  onChange={onChange}
                  className="w-full border rounded-lg px-3 py-2"
                  placeholder="correo@ejemplo.com"
                />
                {!reEmail.test(form.correo) && form.correo !== "" && (
                  <p className="text-xs text-rose-600 mt-1">Correo inválido.</p>
                )}
              </div>

              <div>
                <label className="block text-sm mb-1">Rol</label>
                <select
                  name="rol"
                  value={form.rol}
                  onChange={onChange}
                  className="w-full border rounded-lg px-3 py-2 capitalize"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              {/* Contraseña solo en CREAR */}
              {!isEdit && (
                <>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="auto" checked={form.auto} onChange={onChange} />
                      Generar contraseña automática
                    </label>
                    {form.auto && (
                      <span className="text-xs text-gray-600">
                        {form.contrasena ? `Contraseña: ${form.contrasena}` : ""}
                      </span>
                    )}
                  </div>

                  {!form.auto && (
                    <div>
                      <label className="block text-sm mb-1">Contraseña</label>
                      <div className="flex gap-2">
                        <input
                          name="contrasena"
                          type={form.showPass ? "text" : "password"}
                          value={form.contrasena}
                          onChange={onChange}
                          className="w-full border rounded-lg px-3 py-2"
                          placeholder="Mín. 6 caracteres, letras y números"
                        />
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, showPass: !p.showPass }))}
                          className="px-3 border rounded-lg"
                        >
                          {form.showPass ? "Ocultar" : "Ver"}
                        </button>
                      </div>
                      {!rePass.test(form.contrasena) && form.contrasena !== "" && (
                        <p className="text-xs text-rose-600 mt-1">Debe incluir letras y números (6–32).</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-4 border-t flex justify-end gap-2">
              <button onClick={close} className="px-4 py-2 border rounded-lg flex items-center gap-2">
                <FiX /> Cancelar
              </button>
              <button
                onClick={guardar}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
              >
                <FiCheck /> {isEdit ? "Guardar cambios" : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
