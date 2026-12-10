import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMesActual } from "../../../../features/contabilidad/hooks/useMesActual";

afterEach(() => {
  vi.useRealTimers();
});

describe("useMesActual", () => {
  it("actualiza el mes cuando la página cruza al mes siguiente", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 30, 23, 59, 0));
    const { result } = renderHook(() => useMesActual());

    expect(result.current).toBe("2026-11");
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current).toBe("2026-12");
  });

  it("actualiza el mes al volver a una pestaña suspendida", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 30, 23, 59, 0));
    const { result } = renderHook(() => useMesActual());
    vi.setSystemTime(new Date(2026, 11, 1, 0, 1, 0));

    act(() => document.dispatchEvent(new Event("visibilitychange")));

    expect(result.current).toBe("2026-12");
  });
});
