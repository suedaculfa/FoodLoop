import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import type { Reservation } from "../types/api";
import { formatEuropeanDateTime } from "../utils/dateFormat";
import { StatusBadge } from "./ui";

type Disputable = Reservation & { dispute_status?: string | null };

const DAY_MS = 24 * 60 * 60 * 1000;
const message = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong";

export function PenaltyBanner({ refresh }: { refresh: unknown }) {
  const [until, setUntil] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ blocked_until: string | null }>("/api/v1/reservations/me/penalty")
      .then((res) => setUntil(res.blocked_until))
      .catch(() => setUntil(null));
  }, [refresh]);

  if (!until) return null;
  return (
    <div className="alert-error" role="alert">
      3 no-shows in 30 days. You can reserve again after{" "}
      {formatEuropeanDateTime(until)}.
    </div>
  );
}

export function DisputeButton({ r, onDone }: { r: Disputable; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (r.dispute_status === "PENDING") return <p><StatusBadge status="DISPUTE_PENDING" /> Waiting for the donor’s answer.</p>;
  if (r.dispute_status === "REJECTED") return <p>The donor rejected your dispute.</p>;

  const expired =
    !r.no_show_at || Date.now() - new Date(r.no_show_at).getTime() > DAY_MS;
  if (r.status !== "NO_SHOW" || expired) return null;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/reservations/${r.reservation_id}/dispute`, {
        method: "POST",
      });
      onDone();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ marginTop: 12 }}>
      {error && <div className="alert-error">{error}</div>}
      <button type="button" className="btn btn-outline" disabled={busy} onClick={send}>
        I received this food
      </button>
    </div>
  );
}

export function DonorDisputes({ refresh, onDone }: { refresh: unknown; onDone: () => void }) {
  const [items, setItems] = useState<Disputable[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiRequest<Disputable[]>("/api/v1/reservations/disputes")
      .then(setItems)
      .catch((err) => setError(message(err)));
  }, [refresh]);

  const answer = async (id: number, received: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/reservations/${id}/dispute/resolve`, {
        method: "POST",
        body: JSON.stringify({ received }),
      });
      setItems((list) => list.filter((x) => x.reservation_id !== id));
      onDone();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  if (!items.length && !error) return null;
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h4>Pickup disputes</h4>
      {error && <div className="alert-error">{error}</div>}
      {items.map((r) => (
        <div key={r.reservation_id} style={{ marginTop: 8 }}>
          <p>
            Reservation #{r.reservation_id} · Listing #{r.listing_id} ·{" "}
            {r.reserved_portions} portion(s): did the recipient pick this up?
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn" disabled={busy}
              onClick={() => answer(r.reservation_id, true)}>
              Yes, handed over
            </button>
            <button type="button" className="btn btn-outline" disabled={busy}
              onClick={() => answer(r.reservation_id, false)}>
              No, did not come
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
