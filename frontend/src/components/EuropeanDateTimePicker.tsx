import { useEffect, useRef, useState } from "react";

interface EuropeanDateTimePickerProps {
  id?: string;
  value: string;
  onChange: (newValue: string) => void;
  required?: boolean;
  placeholder?: string;
}

function extractDatePart(value: string): string {
  const match = /^(\d{2}\/\d{2}\/\d{4})/.exec(value.trim());
  return match ? match[1] : "";
}

function extractIsoDate(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(value.trim());

  if (!match) return "";

  return `${match[3]}-${match[2]}-${match[1]}`;
}

function getTimeParts(value: string, datePart: string) {
  const rest = datePart
    ? value.trim().slice(datePart.length).trim()
    : value.trim();

  if (!rest || rest === ":") {
    return { hours: "", minutes: "" };
  }

  // Supports an existing complete or partially entered HH:MM value.
  const match = /^(\d{0,2}):(\d{0,2})$/.exec(rest);

  if (match) {
    return {
      hours: match[1],
      minutes: match[2],
    };
  }

  // Also supports an existing four-digit time.
  if (/^\d{1,4}$/.test(rest)) {
    return {
      hours: rest.slice(0, 2),
      minutes: rest.slice(2, 4),
    };
  }

  // Ignore malformed old values.
  return { hours: "", minutes: "" };
}

function getTodayIsoDate(): string {
  const today = new Date();

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

function clampHours(digits: string): string {
  if (digits.length === 1 && Number(digits) > 2) return `0${digits}`;
  if (digits.length === 2 && Number(digits) > 23) return "23";
  return digits;
}

function clampMinutes(digits: string): string {
  if (digits.length === 1 && Number(digits) > 5) return `0${digits}`;
  if (digits.length === 2 && Number(digits) > 59) return "59";
  return digits;
}

export function EuropeanDateTimePicker({
  id,
  value,
  onChange,
  required,
}: EuropeanDateTimePickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hiddenDateRef = useRef<HTMLInputElement | null>(null);
  const hoursRef = useRef<HTMLInputElement | null>(null);
  const minutesRef = useRef<HTMLInputElement | null>(null);

  // The last value this component sent to the parent.
  const lastEmitted = useRef(value);

  const datePart = extractDatePart(value);

  // Local draft: what the user is typing right now.
  // The parent only receives complete HH:MM values.
  const [hours, setHours] = useState(
    () => getTimeParts(value, extractDatePart(value)).hours
  );
  const [minutes, setMinutes] = useState(
    () => getTimeParts(value, extractDatePart(value)).minutes
  );

  // Sync from the parent only when the change came from outside
  // (form reset, loading existing data, etc.).
  useEffect(() => {
    if (value === lastEmitted.current) return;

    lastEmitted.current = value;

    const parts = getTimeParts(value, extractDatePart(value));
    setHours(parts.hours);
    setMinutes(parts.minutes);
  }, [value]);

  const emit = (next: string) => {
    lastEmitted.current = next;
    onChange(next);
  };

  // Sends the value to the parent only if both hours and minutes are complete.
  const commitIfComplete = (h: string, m: string, date: string = datePart) => {
    if (h.length === 2 && m.length === 2) {
      emit(date ? `${date} ${h}:${m}` : `${h}:${m}`);
    }
  };

  // Completes the draft: "5" -> "05", empty minutes -> "00".
  // Returns null if there is no usable time.
  const normalizeDraft = (): { h: string; m: string } | null => {
    if (!hours) return null;

    const h = hours.length === 1 ? `0${hours}` : hours;
    const m = !minutes ? "00" : minutes.length === 1 ? `0${minutes}` : minutes;

    return { h, m };
  };

  const handleHoursChange = (raw: string) => {
    // Up to 4 digits are accepted so that typing/pasting "1430"
    // fills both hours and minutes.
    const digits = raw.replace(/\D/g, "").slice(0, 4);

    if (digits.length > 2) {
      const h = clampHours(digits.slice(0, 2));
      const m = clampMinutes(digits.slice(2));

      setHours(h);
      setMinutes(m);
      commitIfComplete(h, m);
      minutesRef.current?.focus();
      return;
    }

    const h = clampHours(digits);

    setHours(h);

    if (h.length === 2) {
      commitIfComplete(h, minutes);
      minutesRef.current?.focus();
    }
  };

  const handleMinutesChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 2);
    const m = clampMinutes(digits);

    setMinutes(m);

    if (m.length === 2) {
      commitIfComplete(hours, m);
    }
  };

  const handleMinutesKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !minutes) {
      e.preventDefault();
      hoursRef.current?.focus();
    }
  };

  // Runs when focus leaves the whole component (not when moving hh <-> mm).
  const handleContainerBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const next = e.relatedTarget as Node | null;

    if (next && containerRef.current?.contains(next)) return;

    // Both empty: clear the time, keep only the date.
    if (!hours && !minutes) {
      if (value !== datePart) emit(datePart);
      return;
    }

    const normalized = normalizeDraft();

    // Only minutes typed, no hours: go back to the parent's value.
    if (!normalized) {
      const parts = getTimeParts(value, datePart);
      setHours(parts.hours);
      setMinutes(parts.minutes);
      return;
    }

    setHours(normalized.h);
    setMinutes(normalized.m);
    commitIfComplete(normalized.h, normalized.m);
  };

  const selectAll = (e: React.FocusEvent<HTMLInputElement>) => {
    const el = e.currentTarget;

    // setTimeout prevents the browser from clearing the selection on click.
    setTimeout(() => el.select(), 0);
  };

  const handleCalendarPick = (isoDate: string) => {
    if (!isoDate) return;

    const [year, month, day] = isoDate.split("-");
    const pickedDate = `${day}/${month}/${year}`;
    const normalized = normalizeDraft();

    if (normalized) {
      setHours(normalized.h);
      setMinutes(normalized.m);
      emit(`${pickedDate} ${normalized.h}:${normalized.m}`);
    } else {
      emit(pickedDate);
    }

    // After picking a date, jump straight to the hour field.
    setTimeout(() => {
      hoursRef.current?.focus();
    }, 0);
  };

  const openCalendar = () => {
    const el = hiddenDateRef.current;
    if (!el) return;

    if (typeof el.showPicker === "function") {
      el.showPicker();
    } else {
      el.click();
    }
  };

  const inputStyle: React.CSSProperties = {
    width: 25,
    flex: "0 0 25px",
    border: "none",
    outline: "none",
    background: "transparent",
    padding: 0,
    font: "inherit",
    color: "inherit",
    textAlign: "center",
  };

  return (
    <div
      ref={containerRef}
      onBlur={handleContainerBlur}
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        width: "100%",
        height: 48,
        boxSizing: "border-box",
        border: "1px solid #d1d5db",
        borderRadius: 12,
        background: "#fff",
        padding: "0 42px 0 14px",
        gap: 8,
      }}
    >
      {/* Date selected from calendar */}
      <input
        id={id}
        type="text"
        value={datePart}
        placeholder="dd/mm/yyyy"
        readOnly
        aria-label="Pickup date"
        style={{
          width: 106,
          flex: "0 0 106px",
          border: "none",
          outline: "none",
          background: "transparent",
          padding: 0,
          font: "inherit",
          color: "inherit",
        }}
      />

      {/* Hours */}
      <input
        ref={hoursRef}
        type="text"
        value={hours}
        placeholder="hh"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        pattern="([01][0-9]|2[0-3])"
        aria-label="Hours"
        onFocus={selectAll}
        onChange={(e) => handleHoursChange(e.currentTarget.value)}
        style={inputStyle}
      />

      <span style={{ font: "inherit" }}>:</span>

      {/* Minutes */}
      <input
        ref={minutesRef}
        type="text"
        value={minutes}
        placeholder="mm"
        maxLength={2}
        inputMode="numeric"
        autoComplete="off"
        required={required}
        pattern="[0-5][0-9]"
        aria-label="Minutes"
        onFocus={selectAll}
        onChange={(e) => handleMinutesChange(e.currentTarget.value)}
        onKeyDown={handleMinutesKeyDown}
        style={inputStyle}
      />

      {/* Hidden calendar */}
      <input
        ref={hiddenDateRef}
        type="date"
        tabIndex={-1}
        min={getTodayIsoDate()}
        value={extractIsoDate(value)}
        onChange={(e) => handleCalendarPick(e.currentTarget.value)}
        style={{
          position: "absolute",
          right: 8,
          width: 24,
          height: 24,
          opacity: 0,
          pointerEvents: "none",
        }}
      />

      {/* Calendar button */}
      <button
        type="button"
        onClick={openCalendar}
        title="Pick date from calendar"
        aria-label="Open calendar"
        style={{
          position: "absolute",
          right: 8,
          background: "transparent",
          border: "none",
          cursor: "pointer",
          padding: 4,
          display: "flex",
          alignItems: "center",
          color: "var(--muted)",
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>
    </div>
  );
}