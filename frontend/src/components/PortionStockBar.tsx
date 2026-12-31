interface PortionStockBarProps {
  total: number;
  available: number;
  reserved: number;
  completed: number;
  showZeroCounts?: boolean;
}

export function PortionStockBar({
  total,
  available,
  reserved,
  completed,
  showZeroCounts = false,
}: PortionStockBarProps) {
  const safeTotal = Math.max(1, total);
  const completedPct = Math.min(100, Math.max(0, (completed / safeTotal) * 100));
  const reservedPct = Math.min(
    100 - completedPct,
    Math.max(0, (reserved / safeTotal) * 100)
  );

  return (
    <div style={{ marginTop: 12, marginBottom: 4 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "0.8rem",
          marginBottom: 6,
          color: "var(--muted)",
        }}
      >
        <span>
          <strong style={{ color: "var(--text)" }}>{available}</strong> /{" "}
          {total} portions available
        </span>
        <span>
          {(showZeroCounts || completed > 0) && (
            <span style={{ color: "#354739", marginRight: 8 }}>
              ● {completed} picked up
            </span>
          )}
          {(showZeroCounts || reserved > 0) && (
            <span style={{ color: "#1558b0" }}>● {reserved} reserved</span>
          )}
        </span>
      </div>

      <div
        style={{
          width: "100%",
          height: 12,
          background: "#e6f4ea",
          borderRadius: 999,
          overflow: "hidden",
          display: "flex",
        }}
        title={`Picked up: ${completed} | Reserved: ${reserved} | Available: ${available}`}
      >
        {completedPct > 0 && (
          <div
            style={{
              width: `${completedPct}%`,
              background: "#354739",
            }}
          />
        )}
        {reservedPct > 0 && (
          <div
            style={{
              width: `${reservedPct}%`,
              background: "#1558b0",
            }}
          />
        )}
      </div>
    </div>
  );
}