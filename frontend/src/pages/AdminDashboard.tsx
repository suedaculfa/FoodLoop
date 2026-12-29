import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../api/client";
import type { OrganizationItem } from "../types/api";
import { Alert, EmptyState } from "../components/ui";

type OrgAction = "approve" | "reject" | "suspend" | "reinstate";

export function AdminDashboard() {
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [targetUserId, setTargetUserId] = useState<string>("");
  const [moderationReason, setModerationReason] = useState<string>("");
  const [moderatingUser, setModeratingUser] = useState(false);

  const loadOrganizations = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<
        OrganizationItem[] | { data: OrganizationItem[] }
      >("/api/v1/admin/organizations");
      setOrganizations(Array.isArray(res) ? res : res.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load organizations"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrganizations();
  }, []);

  const handleOrganizationAction = async (
    orgId: number,
    action: OrgAction
  ) => {
    setError(null);
    setInfoMessage(null);
    try {
      await apiRequest(`/api/v1/admin/organizations/${orgId}/${action}`, {
        method: "PATCH",
      });
      setInfoMessage(`Organization #${orgId} action '${action}' succeeded.`);
      await loadOrganizations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to ${action} organization`
      );
    }
  };

  const handleUserModeration = async (
    e: FormEvent,
    action: "block" | "unblock"
  ) => {
    e.preventDefault();
    const numericId = Number(targetUserId);
    if (!targetUserId.trim() || Number.isNaN(numericId) || numericId <= 0) {
      setError("Please enter a valid numeric User ID.");
      return;
    }

    setError(null);
    setInfoMessage(null);
    setModeratingUser(true);
    try {
      const bodyPayload = moderationReason.trim()
        ? JSON.stringify({ reason: moderationReason.trim() })
        : undefined;

      await apiRequest(`/api/v1/admin/users/${numericId}/${action}`, {
        method: "PATCH",
        ...(bodyPayload ? { body: bodyPayload } : {}),
      });

      setInfoMessage(
        `User #${numericId} has been ${
          action === "block" ? "blocked" : "unblocked"
        }.`
      );
      setTargetUserId("");
      setModerationReason("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to ${action} user`
      );
    } finally {
      setModeratingUser(false);
    }
  };

  const handleManualSweep = async () => {
    setError(null);
    setInfoMessage(null);
    try {
      const stats = await apiRequest<{
        expired_listings: number;
        no_show_reservations: number;
      }>("/api/v1/admin/maintenance/sweep", { method: "POST" });
      setInfoMessage(
        `Sweep completed: ${stats.expired_listings} expired listing(s), ${stats.no_show_reservations} no-show reservation(s).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sweep failed");
    }
  };

  const filteredOrganizations =
    statusFilter === "ALL"
      ? organizations
      : organizations.filter((o) => o.verification_status === statusFilter);

  return (
    <div className="container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h2 style={{ margin: 0 }}>Admin Governance Panel</h2>
        <button id="lifecycle-sweep" className="btn btn-outline" onClick={handleManualSweep}>
          Run Lifecycle Sweep
        </button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {infoMessage && (
        <Alert variant="success">{infoMessage}</Alert>
      )}

      <div id="user-moderation" className="card" style={{ marginBottom: 24 }}>
        <h3 style={{ marginTop: 0 }}>User Account Moderation</h3>
        <form
          className="moderation-form"
          onSubmit={(e) => handleUserModeration(e, "block")}
        >
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="moderation-user-id">User ID</label>
            <input
              id="moderation-user-id"
              type="number"
              min={1}
              required
              placeholder="e.g. 5"
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="moderation-reason">Reason (Optional)</label>
            <input
              id="moderation-reason"
              type="text"
              placeholder="Policy violation or appeal review note"
              value={moderationReason}
              onChange={(e) => setModerationReason(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-danger"
            disabled={moderatingUser}
          >
            Block User
          </button>

          <button
            type="button"
            className="btn btn-outline"
            disabled={moderatingUser}
            onClick={(e) => handleUserModeration(e, "unblock")}
          >
            Unblock User
          </button>
        </form>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <h3 id="organizations" style={{ margin: 0 }}>Organizations</h3>
        <label htmlFor="organization-filter">Filter by status</label>
        <select
          id="organization-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid var(--border)",
          }}
        >
          <option value="ALL">ALL</option>
          <option value="PENDING">PENDING</option>
          <option value="APPROVED">APPROVED</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      {loading ? (
        <p style={{ color: "var(--muted)" }}>Loading organizations...</p>
      ) : filteredOrganizations.length === 0 ? (
        <EmptyState title="No organizations found for this filter." />
      ) : (
        <div className="grid">
          {filteredOrganizations.map((org) => (
            <div key={org.organization_id} className="card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                  #{org.organization_id} · {org.organization_type}
                </span>
                <span
                  className={`badge ${
                    org.verification_status === "APPROVED"
                      ? "badge-OPEN"
                      : org.verification_status === "PENDING"
                      ? "badge-RESERVED"
                      : "badge-CANCELLED"
                  }`}
                >
                  {org.verification_status}
                </span>
              </div>

              <h4 style={{ margin: "4px 0 8px" }}>{org.name}</h4>
              {org.contact_email && (
                <div style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                  {org.contact_email}
                </div>
              )}
              {org.address && (
                <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                  {org.address}
                </p>
              )}

              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                {org.verification_status === "PENDING" && (
                  <>
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        handleOrganizationAction(org.organization_id, "approve")
                      }
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() =>
                        handleOrganizationAction(org.organization_id, "reject")
                      }
                    >
                      Reject
                    </button>
                  </>
                )}

                {org.verification_status === "APPROVED" && (
                  <button
                    type="button"
                    className="btn btn-soft-danger"
                    onClick={() =>
                      handleOrganizationAction(org.organization_id, "suspend")
                    }
                  >
                    Suspend
                  </button>
                )}

                {org.verification_status === "SUSPENDED" && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      handleOrganizationAction(org.organization_id, "reinstate")
                    }
                  >
                    Reinstate
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}