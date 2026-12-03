import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    organization_type: "DONOR" as "DONOR" | "RECIPIENT",
    organization_name: "",
    address: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isDonor = form.organization_type === "DONOR";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const trimmedFullName = form.full_name.trim();
      const trimmedEmail = form.email.trim();
      const trimmedOrgName = form.organization_name.trim();
      const trimmedAddress = form.address.trim();

      const resolvedFullName = isDonor
        ? trimmedFullName || trimmedOrgName
        : trimmedFullName;

      const payload = {
        full_name: resolvedFullName,
        email: trimmedEmail,
        password: form.password,
        organization_type: form.organization_type,
        organization_name: isDonor ? trimmedOrgName : resolvedFullName,
        contact_email: trimmedEmail,
        address: isDonor ? trimmedAddress : null,
      };

      await apiRequest("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      navigate("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 460, marginTop: 32 }}>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Organization Registration</h2>
        {error && <div className="alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Account / Organization Type</label>
            <select
              value={form.organization_type}
              onChange={(e) =>
                setForm({
                  ...form,
                  organization_type: e.target.value as "DONOR" | "RECIPIENT",
                })
              }
            >
              <option value="DONOR">Food Donor</option>
              <option value="RECIPIENT">Recipient Organization</option>
            </select>
          </div>

          {isDonor ? (
            <>
              <div className="field">
                <label>Organization Name</label>
                <input
                  required
                  value={form.organization_name}
                  onChange={(e) =>
                    setForm({ ...form, organization_name: e.target.value })
                  }
                  placeholder="e.g. Golden Oven Bakery"
                />
              </div>

              <div className="field">
                <label>Contact / Full Name (Optional)</label>
                <input
                  value={form.full_name}
                  onChange={(e) =>
                    setForm({ ...form, full_name: e.target.value })
                  }
                  placeholder="Optional (defaults to organization name)"
                />
              </div>

              <div className="field">
                <label>Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="donor@organization.com"
                />
              </div>

              <div className="field">
                <label>Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </div>

              <div className="field">
                <label>Address</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  placeholder="Street, district, city"
                />
              </div>
            </>
          ) : (
            <>
              <div className="field">
                <label>Full Name</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) =>
                    setForm({ ...form, full_name: e.target.value })
                  }
                  placeholder="Your full name"
                />
              </div>

              <div className="field">
                <label>Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@example.com"
                />
              </div>

              <div className="field">
                <label>Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </div>
            </>
          )}

          <button
            className="btn"
            style={{ width: "100%", justifyContent: "center" }}
            disabled={submitting}
          >
            {submitting ? "Submitting..." : "Create Account"}
          </button>
        </form>
        <p style={{ marginTop: 16, fontSize: "0.9rem", color: "var(--muted)" }}>
          Already have an account? <Link to="/login">Sign In</Link>
        </p>
      </div>
    </div>
  );
}