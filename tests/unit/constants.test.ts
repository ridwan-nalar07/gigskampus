import { describe, expect, it } from "vitest";
import {
  formatRupiah,
  getInitials,
  GIG_STATUSES,
  GIG_STATUS_META,
  ORDER_STATUSES,
  ORDER_STATUS_META,
  PAYMENT_METHODS,
  PAYMENT_METHOD_META,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_META
} from "@/lib/constants";

describe("constants and formatting helpers", () => {
  it("formats IDR amounts cleanly", () => {
    expect(formatRupiah(150000)).toContain("150.000");
    expect(formatRupiah(0)).toContain("0");
  });

  it("extracts user initials gracefully", () => {
    expect(getInitials("Rafi Pratama")).toBe("RP");
    expect(getInitials("Nadia")).toBe("N");
    expect(getInitials("   ")).toBe("?");
  });

  it("defines metadata for every gig, order, payment status, and payment method", () => {
    for (const status of GIG_STATUSES) {
      expect(GIG_STATUS_META[status]?.label).toBeTruthy();
    }
    for (const status of ORDER_STATUSES) {
      expect(ORDER_STATUS_META[status]?.label).toBeTruthy();
    }
    for (const status of PAYMENT_STATUSES) {
      expect(PAYMENT_STATUS_META[status]?.label).toBeTruthy();
    }
    for (const method of PAYMENT_METHODS) {
      expect(PAYMENT_METHOD_META[method]?.label).toBeTruthy();
    }
  });
});
