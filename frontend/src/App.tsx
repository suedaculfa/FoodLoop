import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AdminDashboard } from "./pages/AdminDashboard";
import { DonorDashboard } from "./pages/DonorDashboard";
import { LoginPage } from "./pages/LoginPage";
import { RecipientDashboard } from "./pages/RecipientDashboard";
import { RegisterPage } from "./pages/RegisterPage";

function Navbar() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <header className="navbar">
      <span className="brand">FoodLoop</span>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ fontSize: "0.9rem", color: "var(--muted)" }}>
          {user.full_name} ({user.role})
        </span>
        <button className="btn btn-outline" onClick={logout}>
          Sign Out
        </button>
      </div>
    </header>
  );
}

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

  if (user.role === "DONOR") return <DonorDashboard />;
  if (user.role === "RECIPIENT") return <RecipientDashboard />;
  return <AdminDashboard />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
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