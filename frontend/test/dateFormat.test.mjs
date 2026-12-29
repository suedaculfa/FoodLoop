import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEuropeanDateTime } from "../src/utils/dateFormat.ts";

test("formats a UTC timestamp with the local zone and offset", () => {
  const previous = process.env.TZ;
  process.env.TZ = "Europe/Istanbul";
  try {
    assert.equal(
      formatEuropeanDateTime("2026-01-02T10:15:00Z"),
      "02/01/2026 13:15 Europe/Istanbul (UTC+03:00)"
    );
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test("preserves invalid input", () => {
  assert.equal(formatEuropeanDateTime("not a date"), "not a date");
});

test("uses the offset for the displayed date across daylight saving time", () => {
  const previous = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    assert.match(formatEuropeanDateTime("2026-01-02T10:15:00Z"), /UTC-05:00/);
    assert.match(formatEuropeanDateTime("2026-07-02T10:15:00Z"), /UTC-04:00/);
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
