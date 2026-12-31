import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
}

beforeEach(() => {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { load: vi.fn().mockResolvedValue([{ status: "loaded" }]) },
  });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
