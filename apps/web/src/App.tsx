import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth";
import Home from "./pages/Home";
import Login from "./pages/Login";
import UrnaPagina from "./pages/Urna";
import MesarioPagina from "./pages/Mesario";
import Demo from "./pages/Demo";

const AdminLayout = lazy(() => import("./pages/admin/Layout"));

export default function App() {
  return (
    <Suspense fallback={<div className="vazio">Carregando…</div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/urna" element={<UrnaPagina />} />
        <Route path="/mesario" element={<RequireAuth perfil="mesario"><MesarioPagina /></RequireAuth>} />
        <Route path="/demo" element={<RequireAuth perfil="mesario"><Demo /></RequireAuth>} />
        <Route path="/admin/*" element={<RequireAuth perfil="admin"><AdminLayout /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
