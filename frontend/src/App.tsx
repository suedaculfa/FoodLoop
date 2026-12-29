import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AppShell } from "./components/AppShell";
import { AdminDashboard } from "./pages/AdminDashboard";
import { DonorDashboard } from "./pages/DonorDashboard";
import { LoginPage } from "./pages/LoginPage";
import { RecipientDashboard } from "./pages/RecipientDashboard";
import { RegisterPage } from "./pages/RegisterPage";

function RoleHome() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="container">
        <p style={{ color: "var(--muted)" }}>Loading session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AppShell>
      {user.role === "DONOR" ? <DonorDashboard /> :
        user.role === "RECIPIENT" ? <RecipientDashboard /> : <AdminDashboard />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RoleHome />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}