// src/App.jsx
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/dashboard";
import PrivateRoute from "./components/PrivateRoute";
import RoleRoute from "./components/RoleRoute";
import Register from "./pages/Register";
import AdminUsers from "./pages/AdminUsers";
import Contabilidad from "./pages/Contabilidad";

// 🔹 Módulos de Contabilidad
import LibroDiario from "./pages/LibroDiario";
import Mayores from "./pages/Mayores";
import BalanceComprobracion from "./pages/BalanceComprobracion";
import BalanceGeneral from "./pages/BalanceGeneral";

// 🔹 Otros módulos ya operativos
import CajaPanel from "./pages/CajaPanel";
import MeseroPanel from "./pages/MeseroPanel";
import InventarioPanel from "./pages/InventarioPanel";
import CocinaPanel from "./pages/CocinaPanel";

function App() {
  return (
    <Router>
      <Routes>
        {/* Público */}
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Dashboard */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          }
        />

        {/* Admin: Gestión de usuarios */}
        <Route
          path="/admin"
          element={
            <RoleRoute rol="admin">
              <AdminUsers />
            </RoleRoute>
          }
        />

        {/* Contabilidad: Menú principal */}
        <Route
          path="/contabilidad"
          element={
            <RoleRoute rol="admin">
              <Contabilidad />
            </RoleRoute>
          }
        />

        {/* Contabilidad: Submódulos */}
        <Route
          path="/contabilidad/libro-diario"
          element={
            <RoleRoute rol="admin">
              <LibroDiario />
            </RoleRoute>
          }
        />
        <Route
          path="/contabilidad/mayores"
          element={
            <RoleRoute rol="admin">
              <Mayores />
            </RoleRoute>
          }
        />
        <Route
          path="/contabilidad/balanza"
          element={
            <RoleRoute rol="admin">
              <BalanceComprobracion />
            </RoleRoute>
          }
        />
        <Route
          path="/contabilidad/balance-general"
          element={
            <RoleRoute rol="admin">
              <BalanceGeneral />
            </RoleRoute>
          }
        />

        {/* Caja / Mesero / Inventario / Cocina */}
        <Route
          path="/caja"
          element={
            <RoleRoute rol={["admin", "caja"]}>
              <CajaPanel />
            </RoleRoute>
          }
        />
        <Route
          path="/mesero"
          element={
            <RoleRoute rol={["mesero", "admin"]}>
              <MeseroPanel />
            </RoleRoute>
          }
        />
        <Route
          path="/inventario"
          element={
            <RoleRoute rol={["admin"]}>
              <InventarioPanel />
            </RoleRoute>
          }
        />
        <Route
          path="/cocina"
          element={
            <RoleRoute rol={["admin", "cocinero"]}>
              <CocinaPanel />
            </RoleRoute>
          }
        />

        {/* (Opcional) 404 simple */}
        {/* <Route path="*" element={<div style={{ padding: 24 }}>404 - Página no encontrada</div>} /> */}
      </Routes>
    </Router>
  );
}

export default App;
