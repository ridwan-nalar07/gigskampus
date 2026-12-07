import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const PORT = 3105;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TEST_DB_FILE = path.join(process.cwd(), "prisma", "test-e2e.db");
const TEST_DB_URL = "file:./test-e2e.db";
const WEBHOOK_SECRET = "gigskampus-test-webhook-secret-32-chars-min";

const uploadedFilesToCleanup = [];

function createClient() {
  const cookies = new Map();

  function parseSetCookies(res) {
    const rawList =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : res.headers.get("set-cookie")
          ? [res.headers.get("set-cookie")]
          : [];

    for (const line of rawList) {
      const firstPart = line.split(";")[0];
      const eqIdx = firstPart.indexOf("=");
      if (eqIdx === -1) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const value = firstPart.slice(eqIdx + 1).trim();
      if (!value || /max-age=0/i.test(line)) {
        cookies.delete(name);
      } else {
        cookies.set(name, value);
      }
    }
  }

  async function req(urlPath, options = {}) {
    const headers = new Headers(options.headers || {});
    if (cookies.size > 0) {
      const cookieHeader = [...cookies.entries()]
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
      headers.set("cookie", cookieHeader);
    }

    let body = options.body;
    if (body && !(body instanceof FormData) && typeof body === "object") {
      headers.set("content-type", "application/json");
      body = JSON.stringify(body);
    }

    const res = await fetch(`${BASE_URL}${urlPath}`, {
      ...options,
      headers,
      body,
      redirect: options.redirect ?? "manual"
    });
    parseSetCookies(res);

    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await res.json().catch(() => null)
      : await res.text();

    return { status: res.status, headers: res.headers, data };
  }

  return { req, cookies };
}

function runShell(commandLine, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(commandLine, {
      cwd: process.cwd(),
      env,
      shell: true,
      stdio: "pipe"
    });
    let stderr = "";
    child.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Command "${commandLine}" failed (${code}): ${stderr}`));
    });
  });
}

async function waitForServerReady(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/categories`);
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("Next.js test server did not become ready in time.");
}

function signWebhookBody(rawBody) {
  return crypto
    .createHmac("sha256", WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");
}

async function runTests() {
  const env = {
    ...process.env,
    DATABASE_URL: TEST_DB_URL,
    AUTH_SECRET: "gigskampus-e2e-test-secret-key-at-least-32-chars",
    PAYMENT_GATEWAY_PROVIDER: "MOCK_HMAC",
    PAYMENT_GATEWAY_SERVER_KEY: "test-server-key",
    PAYMENT_WEBHOOK_SECRET: WEBHOOK_SECRET
  };

  // Fresh isolated SQLite DB
  await fs.rm(TEST_DB_FILE, { force: true });
  await fs.rm(`${TEST_DB_FILE}-journal`, { force: true });

  console.log("Setting up isolated test database...");
  await runShell("npx prisma migrate deploy", env);
  await runShell("node prisma/seed.mjs", env);

  console.log(`Starting Next.js production server on port ${PORT}...`);
  const server = spawn(`npx next start -p ${PORT} -H 127.0.0.1`, {
    cwd: process.cwd(),
    env,
    shell: true,
    stdio: "pipe"
  });

  try {
    await waitForServerReady();
    let passed = 0;

    async function test(name, fn) {
      await fn();
      passed++;
      console.log(`  PASS  ${name}`);
    }

    const guest = createClient();
    const rafi = createClient();
    const nadia = createClient();
    const admin = createClient();

    await test("Unauthenticated checks & middleware redirect", async () => {
      const dash = await guest.req("/dashboard/orders");
      assert.equal(dash.status, 307);
      const loc = dash.headers.get("location") || "";
      assert.ok(loc.includes("/login?next=%2Fdashboard%2Forders"), `Unexpected redirect: ${loc}`);

      assert.equal((await guest.req("/api/auth/me")).status, 401);
      assert.equal((await guest.req("/api/orders")).status, 401);
      assert.equal((await guest.req("/api/payments", { method: "POST", body: {} })).status, 401);
      assert.equal((await guest.req("/api/conversations")).status, 401);
      assert.equal((await guest.req("/api/notifications")).status, 401);
      assert.equal((await guest.req("/api/verification")).status, 401);

      const reg = await guest.req("/api/auth/register", { method: "POST" });
      assert.equal(reg.status, 403);
    });

    await test("Public pages & categories endpoint return 200 with security headers", async () => {
      const home = await guest.req("/");
      assert.equal(home.status, 200);
      assert.equal(home.headers.get("x-content-type-options"), "nosniff");
      assert.equal(home.headers.get("x-frame-options"), "DENY");

      const catalog = await guest.req("/gigs");
      assert.equal(catalog.status, 200);

      const cats = await guest.req("/api/categories");
      assert.equal(cats.status, 200);
      assert.equal(cats.data.categories.length, 5);
    });

    await test("Authentication flow (invalid credentials, login for 3 roles, /api/auth/me)", async () => {
      const bad = await guest.req("/api/auth/login", {
        method: "POST",
        body: { email: "rafi@mhs.uinsgd.ac.id", password: "WrongPassword!" }
      });
      assert.equal(bad.status, 401);

      assert.equal(
        (
          await rafi.req("/api/auth/login", {
            method: "POST",
            body: { email: "rafi@mhs.uinsgd.ac.id", password: "Demo123!" }
          })
        ).status,
        200
      );
      assert.equal(
        (
          await nadia.req("/api/auth/login", {
            method: "POST",
            body: { email: "nadia@student.gigskampus.test", password: "Demo123!" }
          })
        ).status,
        200
      );
      assert.equal(
        (
          await admin.req("/api/auth/login", {
            method: "POST",
            body: { email: "admin@student.gigskampus.test", password: "Demo123!" }
          })
        ).status,
        200
      );

      const me = await rafi.req("/api/auth/me");
      assert.equal(me.status, 200);
      assert.equal(me.data.user.email, "rafi@mhs.uinsgd.ac.id");
    });

    await test("Profile update & password change", async () => {
      const badDomain = await rafi.req("/api/auth/me", {
        method: "PATCH",
        body: { name: "Rafi Pratama", email: "rafi@gmail.com" }
      });
      assert.equal(badDomain.status, 400);

      const okProfile = await rafi.req("/api/auth/me", {
        method: "PATCH",
        body: {
          name: "Rafi Pratama",
          email: "rafi@mhs.uinsgd.ac.id",
          studentId: "1227050101",
          faculty: "Sains dan Teknologi",
          major: "Teknik Informatika",
          bio: "Bio terupdate via test API."
        }
      });
      assert.equal(okProfile.status, 200);
      assert.equal(okProfile.data.user.bio, "Bio terupdate via test API.");

      const badPw = await rafi.req("/api/auth/password", {
        method: "PATCH",
        body: { currentPassword: "Wrong!", newPassword: "NewDemo456!" }
      });
      assert.equal(badPw.status, 400);

      const okPw = await rafi.req("/api/auth/password", {
        method: "PATCH",
        body: { currentPassword: "Demo123!", newPassword: "NewDemo456!" }
      });
      assert.equal(okPw.status, 200);

      const revertPw = await rafi.req("/api/auth/password", {
        method: "PATCH",
        body: { currentPassword: "NewDemo456!", newPassword: "Demo123!" }
      });
      assert.equal(revertPw.status, 200);
    });

    await test("File upload validation (reject spoofed PNG, accept valid PNG, serve safely)", async () => {
      const fakeForm = new FormData();
      fakeForm.append(
        "file",
        new Blob(["not-a-real-png-header-at-all"], { type: "image/png" }),
        "fake.png"
      );
      fakeForm.append("folder", "gigs");
      const fakeRes = await rafi.req("/api/upload", { method: "POST", body: fakeForm });
      assert.equal(fakeRes.status, 400);

      const pngBase64 =
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0lQAAAAASUVORK5CYII=";
      const pngBytes = Buffer.from(pngBase64, "base64");
      const validForm = new FormData();
      validForm.append("file", new Blob([pngBytes], { type: "image/png" }), "thumb.png");
      validForm.append("folder", "gigs");

      const okUpload = await rafi.req("/api/upload", { method: "POST", body: validForm });
      assert.equal(okUpload.status, 201);
      assert.ok(okUpload.data.url.startsWith("/api/uploads/gigs/"));
      uploadedFilesToCleanup.push(
        path.join(
          process.cwd(),
          "storage",
          "uploads",
          "gigs",
          path.basename(okUpload.data.url)
        )
      );

      const served = await guest.req(okUpload.data.url);
      assert.equal(served.status, 200);
      assert.equal(served.headers.get("x-content-type-options"), "nosniff");

      const invalidPath = await guest.req("/api/uploads/gigs/..%2F..%2Fpackage.json");
      assert.equal(invalidPath.status, 404);
    });

    let createdGigId = "";
    const categoriesRes = await guest.req("/api/categories");
    const firstCatId = categoriesRes.data.categories[0].id;

    await test("Gigs CRUD, additionalInfo, quick status toggle, ownership 403, and delete vs archive", async () => {
      const draftRes = await rafi.req("/api/gigs", {
        method: "POST",
        body: {
          title: "Jasa Uji Coba Otomatis Draft",
          description: "Deskripsi lengkap layanan uji coba untuk verifikasi CRUD GigsKampus.",
          additionalInfo: "Sertakan referensi warna dan ukuran file.",
          categoryId: firstCatId,
          price: 75000,
          deliveryDays: 2,
          revisions: 2,
          status: "DRAFT"
        }
      });
      assert.equal(draftRes.status, 201);
      createdGigId = draftRes.data.gig.id;

      assert.equal((await nadia.req(`/api/gigs/${createdGigId}`)).status, 404);
      assert.equal((await rafi.req(`/api/gigs/${createdGigId}`)).status, 200);

      const badStatus = await rafi.req(`/api/gigs/${createdGigId}`, {
        method: "PATCH",
        body: { status: "NOT_A_STATUS" }
      });
      assert.equal(badStatus.status, 400);

      const crossEdit = await nadia.req(`/api/gigs/${createdGigId}`, {
        method: "PATCH",
        body: { status: "PUBLISHED" }
      });
      assert.equal(crossEdit.status, 403);

      const pubRes = await rafi.req(`/api/gigs/${createdGigId}`, {
        method: "PATCH",
        body: { status: "PUBLISHED" }
      });
      assert.equal(pubRes.status, 200);
      assert.equal(pubRes.data.gig.status, "PUBLISHED");
      assert.equal(pubRes.data.gig.isActive, true);

      const searchRes = await guest.req("/api/gigs?q=Otomatis&maxPrice=100000&sort=price_asc");
      assert.equal(searchRes.status, 200);
      assert.ok(searchRes.data.gigs.some((g) => g.id === createdGigId));

      const tempGig = await rafi.req("/api/gigs", {
        method: "POST",
        body: {
          title: "Jasa Sementara Untuk Dihapus",
          description: "Layanan sementara tanpa pesanan agar dapat dihapus permanen.",
          categoryId: firstCatId,
          price: 25000,
          deliveryDays: 1,
          revisions: 1,
          status: "DRAFT"
        }
      });
      assert.equal(tempGig.status, 201);
      const delRes = await rafi.req(`/api/gigs/${tempGig.data.gig.id}`, {
        method: "DELETE"
      });
      assert.equal(delRes.status, 200);
      assert.equal(delRes.data.archived, false);
    });

    let mainOrderId = "";

    await test("Full Order & Payment Lifecycle: checkout, HMAC webhook, idempotency, XSS deliveryUrl block, revision, complete & review", async () => {
      // Self-order blocked
      const selfOrder = await rafi.req("/api/orders", {
        method: "POST",
        body: {
          gigId: createdGigId,
          brief: "Mencoba memesan jasa sendiri seharusnya gagal."
        }
      });
      assert.equal(selfOrder.status, 400);

      // Cancel unpaid order -> CANCELLED & EXPIRED payment
      const cancelOrder = await nadia.req("/api/orders", {
        method: "POST",
        body: {
          gigId: createdGigId,
          brief: "Pesanan uji coba untuk langsung dibatalkan sebelum dibayar."
        }
      });
      assert.equal(cancelOrder.status, 201);
      assert.equal(cancelOrder.data.order.status, "PENDING_PAYMENT");
      const cancelled = await nadia.req(`/api/orders/${cancelOrder.data.order.id}`, {
        method: "PATCH",
        body: { action: "CANCEL", note: "Berubah pikiran." }
      });
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.data.order.status, "CANCELLED");
      assert.equal(cancelled.data.order.paymentStatus, "EXPIRED");

      // Main order lifecycle
      const orderRes = await nadia.req("/api/orders", {
        method: "POST",
        body: {
          gigId: createdGigId,
          brief: "Tolong kerjakan landing page acara seminar kampus responsif."
        }
      });
      assert.equal(orderRes.status, 201);
      mainOrderId = orderRes.data.order.id;
      const paymentReference = orderRes.data.order.payment.paymentReference;

      // Admin (non-participant) cannot access order
      assert.equal((await admin.req(`/api/orders/${mainOrderId}`)).status, 404);

      // Seller cannot ACCEPT before payment is verified
      const earlyAccept = await rafi.req(`/api/orders/${mainOrderId}`, {
        method: "PATCH",
        body: { action: "ACCEPT" }
      });
      assert.equal(earlyAccept.status, 400);

      // Buyer selects payment method QRIS via /api/payments
      const paySelect = await nadia.req("/api/payments", {
        method: "POST",
        body: { orderId: mainOrderId, paymentMethod: "QRIS" }
      });
      assert.equal(paySelect.status, 200);
      assert.equal(paySelect.data.payment.paymentMethod, "QRIS");
      assert.equal(paySelect.data.payment.paymentStatus, "WAITING_FOR_PAYMENT");

      // Payment checkout page renders for buyer
      const payPage = await nadia.req(`/dashboard/orders/${mainOrderId}/payment`);
      assert.equal(payPage.status, 200);
      assert.ok(payPage.data.includes(paymentReference));

      // Webhook rejects invalid signature (401)
      const webhookPayload = JSON.stringify({
        paymentReference,
        amount: 75000,
        status: "PAID",
        providerTransactionId: "TXN-TEST-001"
      });
      const badSig = await guest.req("/api/payments/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-payment-signature": "invalid-signature"
        },
        body: webhookPayload
      });
      assert.equal(badSig.status, 401);

      // Webhook rejects amount mismatch (400)
      const wrongAmtBody = JSON.stringify({
        paymentReference,
        amount: 1000,
        status: "PAID"
      });
      const wrongAmt = await guest.req("/api/payments/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-payment-signature": signWebhookBody(wrongAmtBody)
        },
        body: wrongAmtBody
      });
      assert.equal(wrongAmt.status, 400);

      // Valid signed PAID webhook transitions order -> WAITING_SELLER
      const okWebhook = await guest.req("/api/payments/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-payment-signature": signWebhookBody(webhookPayload)
        },
        body: webhookPayload
      });
      assert.equal(okWebhook.status, 200);

      // Duplicate PAID webhook is idempotent
      const dupWebhook = await guest.req("/api/payments/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-payment-signature": signWebhookBody(webhookPayload)
        },
        body: webhookPayload
      });
      assert.equal(dupWebhook.status, 200);
      assert.equal(dupWebhook.data.idempotent, true);

      // Seller accepts & starts work
      assert.equal(
        (
          await rafi.req(`/api/orders/${mainOrderId}`, {
            method: "PATCH",
            body: { action: "ACCEPT" }
          })
        ).status,
        200
      );
      assert.equal(
        (
          await rafi.req(`/api/orders/${mainOrderId}`, {
            method: "PATCH",
            body: { action: "START_WORK" }
          })
        ).status,
        200
      );

      // XSS deliveryUrl rejected!
      const xssDeliver = await rafi.req(`/api/orders/${mainOrderId}`, {
        method: "PATCH",
        body: {
          action: "DELIVER_RESULT",
          note: "Hasil sudah jadi, silakan cek link berikut.",
          deliveryUrl: "javascript:alert(document.cookie)"
        }
      });
      assert.equal(xssDeliver.status, 400);

      // Valid deliveryUrl accepted
      const okDeliver = await rafi.req(`/api/orders/${mainOrderId}`, {
        method: "PATCH",
        body: {
          action: "DELIVER_RESULT",
          note: "Hasil versi 1 selesai dikerjakan.",
          deliveryUrl: "https://example.com/hasil-v1"
        }
      });
      assert.equal(okDeliver.status, 200);
      assert.equal(okDeliver.data.order.status, "WAITING_RESULT");

      // Buyer requests revision
      const revReq = await nadia.req(`/api/orders/${mainOrderId}`, {
        method: "PATCH",
        body: {
          action: "REQUEST_REVISION",
          note: "Mohon sesuaikan warna header menjadi biru navy."
        }
      });
      assert.equal(revReq.status, 200);
      assert.equal(revReq.data.order.status, "REVISION_REQUESTED");
      assert.equal(revReq.data.order.revisionsUsed, 1);

      // Seller delivers revision
      const redeliver = await rafi.req(`/api/orders/${mainOrderId}`, {
        method: "PATCH",
        body: {
          action: "DELIVER_RESULT",
          note: "Warna header sudah diperbarui sesuai permintaan.",
          deliveryUrl: "https://example.com/hasil-v2"
        }
      });
      assert.equal(redeliver.status, 200);

      // Buyer completes
      const complete = await nadia.req(`/api/orders/${mainOrderId}`, {
        method: "PATCH",
        body: { action: "COMPLETE" }
      });
      assert.equal(complete.status, 200);
      assert.equal(complete.data.order.status, "COMPLETED");

      // Buyer posts review
      const reviewRes = await nadia.req(`/api/orders/${mainOrderId}/review`, {
        method: "POST",
        body: { rating: 5, comment: "Sangat rapi, responsif, dan tepat waktu!" }
      });
      assert.equal(reviewRes.status, 201);

      // Duplicate review returns 409
      const dupReview = await nadia.req(`/api/orders/${mainOrderId}/review`, {
        method: "POST",
        body: { rating: 4, comment: "Coba kirim ulasan ganda." }
      });
      assert.equal(dupReview.status, 409);

      // Deleting gig with orders archives it instead of deleting
      const archiveRes = await rafi.req(`/api/gigs/${createdGigId}`, {
        method: "DELETE"
      });
      assert.equal(archiveRes.status, 200);
      assert.equal(archiveRes.data.archived, true);
    });

    await test("Student Messaging API (start chat, send, read receipts, isolation)", async () => {
      const convRes = await nadia.req("/api/conversations", {
        method: "POST",
        body: {
          orderId: mainOrderId,
          initialMessage: "Halo Rafi, terima kasih atas hasil pekerjaannya!"
        }
      });
      assert.ok(convRes.status === 200 || convRes.status === 201);
      const convId = convRes.data.conversation.id;

      assert.equal(
        (await admin.req(`/api/conversations/${convId}/messages`)).status,
        404
      );

      const rafiInbox = await rafi.req("/api/conversations");
      assert.equal(rafiInbox.status, 200);
      const targetConv = rafiInbox.data.conversations.find((c) => c.id === convId);
      assert.ok(targetConv);
      assert.ok(targetConv.unreadCount >= 1);

      const thread = await rafi.req(`/api/conversations/${convId}/messages`);
      assert.equal(thread.status, 200);
      assert.ok(thread.data.messages.length >= 1);

      const rafiInboxAfter = await rafi.req("/api/conversations");
      const targetAfter = rafiInboxAfter.data.conversations.find((c) => c.id === convId);
      assert.equal(targetAfter.unreadCount, 0);

      const reply = await rafi.req(`/api/conversations/${convId}/messages`, {
        method: "POST",
        body: { content: "Sama-sama Nadia, senang bisa membantu!" }
      });
      assert.equal(reply.status, 201);
    });

    await test("Verification Workflow (submit -> admin notified -> reject -> resubmit -> approve)", async () => {
      const sub1 = await rafi.req("/api/verification", {
        method: "POST",
        body: {
          studentId: "1227050101",
          faculty: "Sains dan Teknologi",
          major: "Teknik Informatika",
          documentNote: "KTM UIN SGD angkatan 2022 aktif."
        }
      });
      assert.equal(sub1.status, 201);
      const reqId1 = sub1.data.request.id;

      const dupSub = await rafi.req("/api/verification", {
        method: "POST",
        body: {
          studentId: "1227050101",
          faculty: "Sains dan Teknologi",
          major: "Teknik Informatika",
          documentNote: "Pengajuan ganda seharusnya ditolak."
        }
      });
      assert.equal(dupSub.status, 400);

      const nonAdminReview = await nadia.req(`/api/verification/${reqId1}`, {
        method: "PATCH",
        body: { decision: "VERIFIED" }
      });
      assert.equal(nonAdminReview.status, 403);

      const adminNotifs = await admin.req("/api/notifications");
      assert.ok(
        adminNotifs.data.notifications.some((n) => n.type === "VERIFICATION_PENDING")
      );

      const rejectRes = await admin.req(`/api/verification/${reqId1}`, {
        method: "PATCH",
        body: { decision: "REJECTED", rejectionReason: "Nomor KTM kurang jelas." }
      });
      assert.equal(rejectRes.status, 200);

      const sub2 = await rafi.req("/api/verification", {
        method: "POST",
        body: {
          studentId: "1227050101",
          faculty: "Sains dan Teknologi",
          major: "Teknik Informatika",
          documentNote: "KTM jelas #UIN-2022-1227050101."
        }
      });
      assert.equal(sub2.status, 201);

      const approveRes = await admin.req(`/api/verification/${sub2.data.request.id}`, {
        method: "PATCH",
        body: { decision: "VERIFIED" }
      });
      assert.equal(approveRes.status, 200);

      const meVerified = await rafi.req("/api/auth/me");
      assert.equal(meVerified.data.user.verificationStatus, "VERIFIED");
    });

    await test("SSR page rendering: public pages, authenticated dashboard pages, admin view & custom 404", async () => {
      const home = await guest.req("/");
      assert.equal(home.status, 200);
      assert.ok(home.data.includes("Skill Kamu"));
      assert.ok(home.data.includes("Cara Kerja GigsKampus"));
      assert.ok(home.data.includes("Jasa Mahasiswa Pilihan"));

      const catalogSearch = await guest.req("/gigs?q=Poster");
      assert.equal(catalogSearch.status, 200);
      assert.ok(catalogSearch.data.includes("Desain Poster"));
      assert.ok(catalogSearch.data.includes("Reset Filter"));

      const regPage = await guest.req("/register");
      assert.equal(regPage.status, 307);

      const loginPage = await guest.req("/login?next=%2Fgigs");
      assert.equal(loginPage.status, 200);
      assert.ok(loginPage.data.includes("Akun Demo Simulasi"));

      const notFound = await guest.req("/halaman-tidak-ada-xyz");
      assert.equal(notFound.status, 404);
      assert.ok(notFound.data.includes("Halaman Tidak Ditemukan"));

      const dashPages = [
        { path: "/dashboard", expect: "Pendapatan Selesai" },
        { path: "/dashboard/orders", expect: "Manajemen Pesanan" },
        { path: `/dashboard/orders/${mainOrderId}`, expect: "Pembayaran" },
        { path: "/dashboard/messages", expect: "Obrolan" },
        { path: "/dashboard/gigs", expect: "Kelola Jasa Mahasiswa" },
        { path: "/dashboard/gigs/new", expect: "Buat Jasa Baru" },
        { path: `/dashboard/gigs/${createdGigId}/edit`, expect: "Perbarui Informasi Jasa" },
        { path: "/dashboard/notifications", expect: "Pusat Notifikasi" },
        { path: "/dashboard/verification", expect: "Status Akun Mahasiswa" },
        { path: "/dashboard/profile", expect: "Profil Mahasiswa" }
      ];

      for (const page of dashPages) {
        const res = await rafi.req(page.path);
        assert.equal(res.status, 200, `Expected 200 for ${page.path}, got ${res.status}`);
        assert.ok(
          typeof res.data === "string" && res.data.includes(page.expect),
          `Expected "${page.expect}" in ${page.path}`
        );
      }

      const adminVerif = await admin.req("/dashboard/verification");
      assert.equal(adminVerif.status, 200);
      assert.ok(adminVerif.data.includes("Panel Pemeriksa Admin"));
    });

    await test("Notifications mark-read, delete & logout clears session", async () => {
      const notifs = await rafi.req("/api/notifications");
      assert.equal(notifs.status, 200);
      assert.ok(notifs.data.notifications.length > 0);
      const firstId = notifs.data.notifications[0].id;

      assert.equal(
        (
          await rafi.req("/api/notifications", {
            method: "PATCH",
            body: { id: firstId }
          })
        ).status,
        200
      );
      assert.equal(
        (
          await rafi.req("/api/notifications", {
            method: "PATCH",
            body: {}
          })
        ).status,
        200
      );
      assert.equal(
        (await rafi.req(`/api/notifications/${firstId}`, { method: "DELETE" })).status,
        200
      );

      const logout = await rafi.req("/api/auth/logout", { method: "POST" });
      assert.equal(logout.status, 200);
      assert.equal((await rafi.req("/api/auth/me")).status, 401);
    });

    console.log(`\nAll ${passed} API & SSR E2E test suites passed!`);
  } finally {
    if (server.pid) {
      if (process.platform === "win32") {
        await runShell(`taskkill /pid ${server.pid} /t /f`, process.env).catch(() => {});
      } else {
        server.kill("SIGTERM");
      }
    }

    await new Promise((r) => setTimeout(r, 500));
    await fs.rm(TEST_DB_FILE, { force: true }).catch(() => {});
    await fs.rm(`${TEST_DB_FILE}-journal`, { force: true }).catch(() => {});
    for (const filePath of uploadedFilesToCleanup) {
      await fs.rm(filePath, { force: true }).catch(() => {});
    }
  }
}

runTests().catch((err) => {
  console.error("\nAPI E2E test failed:", err);
  process.exit(1);
});
