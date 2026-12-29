import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "../src/api/client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client", () => {
  it("includes the session cookie on requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/api/v1/reservations/me");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/reservations/me",
      expect.objectContaining({ credentials: "include" }),
    );
  });
});
