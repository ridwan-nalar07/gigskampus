import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const categories = [
    {
      name: "Desain Grafis",
      slug: "desain-grafis",
      description: "Desain poster, feed Instagram, logo UKM, dan kebutuhan visual kampus."
    },
    {
      name: "Akademik & Penulisan",
      slug: "akademik-penulisan",
      description: "Bimbingan belajar, proofreading, translasi abstrak, dan formatting karya ilmiah."
    },
    {
      name: "Teknologi & Coding",
      slug: "teknologi-coding",
      description: "Pembuatan website, landing page event, debugging tugas pemrograman, dan UI/UX."
    },
    {
      name: "Fotografi & Video",
      slug: "fotografi-video",
      description: "Dokumentasi wisuda, foto produk mahasiswa, dan editing video reels/acara."
    },
    {
      name: "Presentasi & Dokumen",
      slug: "presentasi-dokumen",
      description: "Desain slide presentasi seminar, proposal kegiatan, dan layout laporan."
    }
  ];

  const categoryMap = new Map();
  for (const cat of categories) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description },
      create: cat
    });
    categoryMap.set(cat.slug, saved);
  }

  const demoPasswordHash = await bcrypt.hash("Demo123!", 10);

  const demoUsers = [
    {
      name: "Rafi Pratama",
      email: "rafi@mhs.uinsgd.ac.id",
      passwordHash: demoPasswordHash,
      studentId: "1227050101",
      university: "UIN Sunan Gunung Djati Bandung",
      faculty: "Sains dan Teknologi",
      major: "Teknik Informatika",
      bio: "Mahasiswa Teknik Informatika yang fokus di pengembangan web Next.js dan UI/UX.",
      phone: "081234567890",
      role: "STUDENT",
      verificationStatus: "UNVERIFIED"
    },
    {
      name: "Nadia Putri",
      email: "nadia@student.gigskampus.test",
      passwordHash: demoPasswordHash,
      studentId: "1224010042",
      university: "UIN Sunan Gunung Djati Bandung",
      faculty: "Dakwah dan Komunikasi",
      major: "Ilmu Komunikasi",
      bio: "Desainer grafis dan penyusun materi presentasi untuk acara organisasi dan tugas akhir.",
      phone: "081298765432",
      role: "STUDENT",
      verificationStatus: "VERIFIED"
    },
    {
      name: "Admin GigsKampus",
      email: "admin@student.gigskampus.test",
      passwordHash: demoPasswordHash,
      studentId: "ADM-001",
      university: "UIN Sunan Gunung Djati Bandung",
      faculty: "Pengelola Platform",
      major: "Administrasi Internal",
      bio: "Akun pemeriksa internal untuk meninjau pengajuan verifikasi mahasiswa.",
      role: "ADMIN",
      verificationStatus: "VERIFIED"
    }
  ];

  const userMap = new Map();
  for (const user of demoUsers) {
    const saved = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        studentId: user.studentId,
        university: user.university,
        faculty: user.faculty,
        major: user.major,
        bio: user.bio,
        phone: user.phone,
        role: user.role
      },
      create: user
    });
    userMap.set(user.email, saved);
  }

  const rafi = userMap.get("rafi@mhs.uinsgd.ac.id");
  const nadia = userMap.get("nadia@student.gigskampus.test");
  const techCat = categoryMap.get("teknologi-coding");
  const designCat = categoryMap.get("desain-grafis");
  const docCat = categoryMap.get("presentasi-dokumen");

  if (rafi && nadia && techCat && designCat && docCat) {
    const sampleGigs = [
      {
        title: "Pembuatan Website & Landing Page Event Kampus",
        slug: "pembuatan-website-landing-page-event-kampus",
        description:
          "Membantu pembuatan website informatif dan responsif untuk kepanitiaan, UKM, atau portofolio mahasiswa menggunakan Next.js dan Tailwind CSS.",
        price: 150000,
        deliveryDays: 4,
        revisions: 2,
        status: "PUBLISHED",
        isActive: true,
        sellerId: rafi.id,
        categoryId: techCat.id
      },
      {
        title: "Desain Poster, Banner & Feed Instagram Organisasi",
        slug: "desain-poster-banner-feed-instagram-organisasi",
        description:
          "Paket desain publikasi acara kampus (poster, pamflet digital, dan 3 template feed Instagram) dengan revisi hingga 2 kali.",
        price: 65000,
        deliveryDays: 2,
        revisions: 2,
        status: "PUBLISHED",
        isActive: true,
        sellerId: nadia.id,
        categoryId: designCat.id
      },
      {
        title: "Desain Slide Presentasi Sidang & Seminar Proposal",
        slug: "desain-slide-presentasi-sidang-seminar-proposal",
        description:
          "Merapikan materi presentasi skripsi, sempro, atau tugas kuliah menjadi slide yang bersih, terstruktur, dan mudah dibaca dosen penguji.",
        price: 45000,
        deliveryDays: 2,
        revisions: 2,
        status: "PUBLISHED",
        isActive: true,
        sellerId: nadia.id,
        categoryId: docCat.id
      }
    ];

    const gigMap = new Map();
    for (const gig of sampleGigs) {
      const savedGig = await prisma.gig.upsert({
        where: { slug: gig.slug },
        update: {
          title: gig.title,
          description: gig.description,
          price: gig.price,
          deliveryDays: gig.deliveryDays,
          revisions: gig.revisions,
          status: gig.status,
          isActive: gig.isActive,
          categoryId: gig.categoryId
        },
        create: gig
      });
      gigMap.set(gig.slug, savedGig);
    }

    const posterGig = gigMap.get("desain-poster-banner-feed-instagram-organisasi");
    const webGig = gigMap.get("pembuatan-website-landing-page-event-kampus");

    const existingOrders = await prisma.order.count();
    if (existingOrders === 0 && posterGig && webGig) {
      const activeOrder = await prisma.order.create({
        data: {
          orderCode: "GK-2026-001",
          gigId: posterGig.id,
          buyerId: rafi.id,
          sellerId: nadia.id,
          gigTitleSnapshot: posterGig.title,
          amount: posterGig.price,
          deliveryDaysSnapshot: posterGig.deliveryDays,
          maxRevisionsSnapshot: posterGig.revisions,
          revisionsUsed: 0,
          brief: "Poster kegiatan Seminar Nasional Informatika UIN SGD dengan warna biru navy dan oranye.",
          notes: "Mohon sertakan ruang logo himpunan di bagian atas.",
          paymentMethod: "VIRTUAL_ACCOUNT",
          paymentStatus: "PENDING",
          status: "PENDING_PAYMENT",
          payment: {
            create: {
              paymentReference: "PAY-GK-2026-001",
              amount: posterGig.price,
              paymentMethod: "VIRTUAL_ACCOUNT",
              paymentStatus: "PENDING",
              provider: "UNCONFIGURED"
            }
          },
          statusHistory: {
            create: [
              {
                actorId: rafi.id,
                fromStatus: null,
                toStatus: "PENDING_PAYMENT",
                note: "Pesanan dibuat oleh pembeli dan menunggu pembayaran."
              }
            ]
          }
        }
      });

      const completedOrder = await prisma.order.create({
        data: {
          orderCode: "GK-2026-002",
          gigId: webGig.id,
          buyerId: nadia.id,
          sellerId: rafi.id,
          gigTitleSnapshot: webGig.title,
          amount: webGig.price,
          deliveryDaysSnapshot: webGig.deliveryDays,
          maxRevisionsSnapshot: webGig.revisions,
          revisionsUsed: 0,
          brief: "Landing page pendaftaran Festival Komunikasi Kampus 2026 dengan jadwal acara dan form pendaftaran.",
          notes: "Responsif untuk tampilan HP panitia dan peserta.",
          deliveryNote: "Landing page selesai dibuat dan sudah diuji pada desktop serta mobile.",
          deliveryUrl: "https://example.com/preview-festkom-2026",
          paymentMethod: "VIRTUAL_ACCOUNT",
          paymentStatus: "PAID",
          status: "COMPLETED",
          payment: {
            create: {
              paymentReference: "PAY-GK-2026-002",
              amount: webGig.price,
              paymentMethod: "VIRTUAL_ACCOUNT",
              paymentStatus: "PAID",
              provider: "DEMO_SEED",
              paidAt: new Date()
            }
          },
          statusHistory: {
            create: [
              {
                actorId: nadia.id,
                fromStatus: null,
                toStatus: "PENDING_PAYMENT",
                note: "Pesanan dibuat oleh pembeli."
              },
              {
                actorId: nadia.id,
                fromStatus: "PENDING_PAYMENT",
                toStatus: "WAITING_SELLER",
                note: "Pembayaran terverifikasi."
              },
              {
                actorId: rafi.id,
                fromStatus: "WAITING_SELLER",
                toStatus: "ACCEPTED",
                note: "Pesanan diterima oleh penyedia jasa."
              },
              {
                actorId: rafi.id,
                fromStatus: "ACCEPTED",
                toStatus: "IN_PROGRESS",
                note: "Pengerjaan landing page dimulai."
              },
              {
                actorId: rafi.id,
                fromStatus: "IN_PROGRESS",
                toStatus: "WAITING_RESULT",
                note: "Hasil pekerjaan dikirim: Landing page selesai dibuat dan sudah diuji."
              },
              {
                actorId: nadia.id,
                fromStatus: "WAITING_RESULT",
                toStatus: "COMPLETED",
                note: "Hasil pekerjaan disetujui dan pesanan selesai."
              }
            ]
          }
        }
      });

      await prisma.review.create({
        data: {
          rating: 5,
          comment:
            "Pengerjaan cepat, desain landing page rapi dan responsif di HP. Sangat membantu acara UKM kami!",
          orderId: completedOrder.id,
          gigId: webGig.id,
          reviewerId: nadia.id
        }
      });

      await prisma.notification.createMany({
        data: [
          {
            userId: rafi.id,
            title: "Menunggu Pembayaran Pesanan",
            message: `Pesanan ${activeOrder.orderCode} (${posterGig.title}) menunggu pemilihan metode & pembayaran.`,
            type: "ORDER_CREATED",
            link: `/dashboard/orders/${activeOrder.id}/payment`
          },
          {
            userId: rafi.id,
            title: "Ulasan Baru Diterima",
            message: `Nadia Putri memberikan rating 5/5 untuk pesanan ${completedOrder.orderCode}.`,
            type: "REVIEW_RECEIVED",
            link: `/dashboard/orders/${completedOrder.id}`
          },
          {
            userId: nadia.id,
            title: "Pesanan Baru Masuk",
            message: `Rafi Pratama membuat pesanan ${activeOrder.orderCode} (${posterGig.title}).`,
            type: "ORDER_NEW",
            link: `/dashboard/orders/${activeOrder.id}`
          }
        ]
      });

      await prisma.activityLog.createMany({
        data: [
          {
            userId: rafi.id,
            type: "ACCOUNT_CREATED",
            description: "Akun berhasil dibuat di GigsKampus.",
            link: "/dashboard/profile"
          },
          {
            userId: rafi.id,
            type: "GIG_CREATED",
            description: "Membuat jasa \"Pembuatan Website & Landing Page Event Kampus\".",
            link: "/dashboard/gigs"
          },
          {
            userId: rafi.id,
            type: "REVIEW_RECEIVED",
            description: `Menerima ulasan 5/5 pada jasa "${webGig.title}".`,
            link: `/gigs/${webGig.id}`
          },
          {
            userId: nadia.id,
            type: "ORDER_CREATED",
            description: `Menyelesaikan pesanan ${completedOrder.orderCode} (${webGig.title}).`,
            link: `/dashboard/orders/${completedOrder.id}`
          }
        ]
      });
    }

    const existingConversations = await prisma.conversation.count();
    if (existingConversations === 0 && posterGig) {
      await prisma.conversation.create({
        data: {
          gigId: posterGig.id,
          buyerId: rafi.id,
          sellerId: nadia.id,
          messages: {
            create: [
              {
                senderId: rafi.id,
                content:
                  "Halo Nadia, apakah ukuran poster bisa dibuat sekaligus rasio 4:5 untuk feed Instagram himpunan?",
                isRead: true
              },
              {
                senderId: nadia.id,
                content:
                  "Halo Rafi! Bisa banget, paket ini sudah termasuk poster A3 dan 3 slide feed Instagram 4:5 ya.",
                isRead: false
              }
            ]
          }
        }
      });
    }
  }

  console.log("Seed GigsKampus selesai.");
}

main()
  .catch((err) => {
    console.error("Gagal menjalankan seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
