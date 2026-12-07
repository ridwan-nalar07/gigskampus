import { describe, expect, it } from "vitest";
import {
  isAllowedStudentEmail,
  isSafeExternalUrl,
  isValidEmailFormat,
  isValidLocalUploadUrl,
  normalizeEmail,
  sanitizeRedirectPath,
  slugify,
  validateDeliveryUrl,
  validateGigInput,
  validateLoginInput,
  validateMessageInput,
  validateOrderCreateInput,
  validatePasswordChangeInput,
  validateProfileInput,
  validateReviewInput,
  validateVerificationInput
} from "@/lib/validation";

describe("email helpers", () => {
  it("normalizes and validates allowed student domains", () => {
    expect(normalizeEmail("  Rafi@MHS.UINSGD.AC.ID ")).toBe("rafi@mhs.uinsgd.ac.id");
    expect(isValidEmailFormat("rafi@mhs.uinsgd.ac.id")).toBe(true);
    expect(isValidEmailFormat("not-an-email")).toBe(false);
    expect(isAllowedStudentEmail("rafi@mhs.uinsgd.ac.id")).toBe(true);
    expect(isAllowedStudentEmail("nadia@student.gigskampus.test")).toBe(true);
    expect(isAllowedStudentEmail("user@gmail.com")).toBe(false);
  });
});

describe("URL & redirect sanitization", () => {
  it("validates local upload URLs strictly", () => {
    expect(isValidLocalUploadUrl("/api/uploads/gigs/abc-123_def.png")).toBe(true);
    expect(isValidLocalUploadUrl("/api/uploads/avatars/photo.webp")).toBe(true);
    expect(isValidLocalUploadUrl("/api/uploads/gigs/../secret.png")).toBe(false);
    expect(isValidLocalUploadUrl("/api/uploads/other/file.png")).toBe(false);
    expect(isValidLocalUploadUrl("/api/uploads/gigs/xss.svg")).toBe(false);
  });

  it("allows only http/https external URLs and blocks dangerous schemes", () => {
    expect(isSafeExternalUrl("https://drive.google.com/file/d/123")).toBe(true);
    expect(isSafeExternalUrl("http://localhost:3000/demo")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeExternalUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeExternalUrl("ftp://example.com/file")).toBe(false);
    expect(isSafeExternalUrl("not a url")).toBe(false);
  });

  it("prevents open redirects in sanitizeRedirectPath", () => {
    expect(sanitizeRedirectPath("/dashboard/orders")).toBe("/dashboard/orders");
    expect(sanitizeRedirectPath("/gigs/abc123?tab=1")).toBe("/gigs/abc123?tab=1");
    expect(sanitizeRedirectPath("//evil.com/phish")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/dashboard\r\nX-Injected: 1")).toBe("/dashboard");
    expect(sanitizeRedirectPath(undefined)).toBe("/dashboard");
  });
});

describe("input validators", () => {
  it("validates login input", () => {
    expect(validateLoginInput({ email: "rafi@mhs.uinsgd.ac.id", password: "Demo123!" }).ok).toBe(
      true
    );
    expect(validateLoginInput({ email: "bad", password: "Demo123!" }).ok).toBe(false);
    expect(validateLoginInput({ email: "rafi@mhs.uinsgd.ac.id", password: "" }).ok).toBe(false);
  });

  it("validates gig input including price bounds and thumbnail URLs", () => {
    const valid = validateGigInput({
      title: "Desain Poster Event Kampus",
      description: "Layanan desain poster acara himpunan dan organisasi mahasiswa.",
      categoryId: "cat-1",
      price: 50000,
      deliveryDays: 3,
      revisions: 2,
      status: "PUBLISHED",
      thumbnailUrl: "/api/uploads/gigs/abc-123.jpg"
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.isActive).toBe(true);
    }

    expect(
      validateGigInput({
        title: "Desain Poster Event Kampus",
        description: "Layanan desain poster acara himpunan dan organisasi mahasiswa.",
        categoryId: "cat-1",
        price: 1000,
        deliveryDays: 3,
        revisions: 2
      }).ok
    ).toBe(false);

    expect(
      validateGigInput({
        title: "Desain Poster Event Kampus",
        description: "Layanan desain poster acara himpunan dan organisasi mahasiswa.",
        categoryId: "cat-1",
        price: 50000,
        deliveryDays: 3,
        revisions: 2,
        thumbnailUrl: "javascript:alert(1)"
      }).ok
    ).toBe(false);
  });

  it("validates profile input", () => {
    const okRes = validateProfileInput({
      name: "Rafi Pratama",
      email: "rafi@mhs.uinsgd.ac.id",
      studentId: "1227050101",
      faculty: "Sains dan Teknologi",
      major: "Teknik Informatika",
      phone: "081234567890",
      avatar: "/api/uploads/avatars/a1.png"
    });
    expect(okRes.ok).toBe(true);

    expect(
      validateProfileInput({
        name: "Rafi Pratama",
        email: "rafi@gmail.com"
      }).ok
    ).toBe(false);

    expect(
      validateProfileInput({
        name: "Rafi Pratama",
        email: "rafi@mhs.uinsgd.ac.id",
        avatar: "https://evil.example/avatar.png"
      }).ok
    ).toBe(false);
  });

  it("validates password change input", () => {
    expect(
      validatePasswordChangeInput({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2!"
      }).ok
    ).toBe(true);
    expect(
      validatePasswordChangeInput({
        currentPassword: "SamePassword1!",
        newPassword: "SamePassword1!"
      }).ok
    ).toBe(false);
    expect(
      validatePasswordChangeInput({
        currentPassword: "OldPassword1!",
        newPassword: "123"
      }).ok
    ).toBe(false);
  });

  it("validates order create, delivery URL, review, verification, and message inputs", () => {
    expect(
      validateOrderCreateInput({
        gigId: "gig-1",
        brief: "Tolong buatkan poster seminar nasional berukuran A3."
      }).ok
    ).toBe(true);
    expect(validateOrderCreateInput({ gigId: "gig-1", brief: "pendek" }).ok).toBe(false);

    expect(validateDeliveryUrl("")).toEqual({ ok: true, url: null });
    expect(validateDeliveryUrl("https://figma.com/file/demo")).toEqual({
      ok: true,
      url: "https://figma.com/file/demo"
    });
    expect(validateDeliveryUrl("javascript:alert(1)").ok).toBe(false);

    expect(validateReviewInput({ rating: 5, comment: "Hasil sangat memuaskan!" }).ok).toBe(true);
    expect(validateReviewInput({ rating: 6, comment: "Hasil sangat memuaskan!" }).ok).toBe(false);
    expect(validateReviewInput({ rating: 4.5, comment: "Hasil sangat memuaskan!" }).ok).toBe(false);

    expect(
      validateVerificationInput({
        studentId: "1227050101",
        faculty: "Sains dan Teknologi",
        major: "Teknik Informatika",
        documentNote: "KTM simulasi angkatan 2022 aktif."
      }).ok
    ).toBe(true);

    expect(validateMessageInput({ content: "Halo, apakah jasa ini tersedia?" }).ok).toBe(true);
    expect(validateMessageInput({ content: "   " }).ok).toBe(false);
  });

  it("slugifies titles cleanly", () => {
    expect(slugify("Desain Poster & Feed IG 2026!")).toBe("desain-poster-feed-ig-2026");
    expect(slugify("!!!")).toBe("jasa-mahasiswa");
  });
});
