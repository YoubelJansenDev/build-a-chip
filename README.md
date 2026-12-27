# SiliconForge — Simulasi Perancangan Chip, EUV & Benchmark

Platform simulasi web untuk merancang chip komputasi dari kode **SiliconHDL** atau **Verilog-2001 (Advance RTL)**, melihat **Timing Waveform (GTKWave)**, **STA & DRC/LVS Sign-Off**, menyaksikan animasi pencetakan wafer dengan mesin **Litografi EUV 13.5nm**, hingga menguji performa di **4 mode benchmark beranimasi** + **ATE Shmoo Plot**.

## Fitur Utama
- **Dual Mode Editor**: Guided (`SiliconHDL`) & Advance (`Verilog-2001`) dengan 9 preset siap pakai (termasuk `blackwell_ai_pe` 2nm & `raycore_shader` 3nm).
- **Pre-Silicon Verification**: Die Floorplan 2D, Timing Waveform GTKWave, STA (`Setup Slack`, `Hold Slack`, `Fmax`), DRC/LVS/ERC/IR-DROP Sign-Off, dan Tabel Kebenaran Biner.
- **EUV Lithography 5 Fase**: Wafer coating → EUV 13.5nm Exposure → Etching & Metallization → Yield Map & Laser Dicing → BGA Packaging & Engraving.
- **Benchmark & ATE Bring-Up**: AI Training, 3D Path-Tracing Render, Gaming 3D, Compute, plus **Shmoo Plot 7×8 (Vdd vs GHz)** & ATE Testbench Log.
- **Light & Soft Graphite Dark Mode**: Nyaman di mata, disimpan otomatis di browser.
- **Buku Tutorial & AI Prompt Kit**: Lab interaktif gerbang logika + tombol 1-klik salin spesifikasi SiliconHDL/Verilog ke AI.

## Deploy Gratis ke Vercel (Tanpa Server Eksternal & Tanpa Database!)
Secara default, seluruh engine simulasi (compiler, EUV, ATE, benchmark) berjalan langsung lewat **Next.js API Routes** di dalam `frontend/` dan koleksi Chip Vault disimpan di **`localStorage` browser**.

1. Push repository ini ke **GitHub**.
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repo `chip-maker`.
3. Pada **Root Directory**, isi: **`frontend`** → klik **Deploy** (tidak perlu isi environment variable apapun!).

## Menjalankan Lokal (Standalone Next.js)
```powershell
cd frontend
npm install
npm run dev
```
Buka `http://localhost:3000`.

## Opsi Lanjutan: Mode Backend Go + PostgreSQL
Folder `backend/` tetap dipertahankan jika suatu saat ingin mengaktifkan **Global Leaderboard** lintas pengguna. Cukup set env `NEXT_PUBLIC_API_URL=https://url-backend-go-anda` di Vercel dan `DATABASE_URL` PostgreSQL (misal Neon/Supabase) pada server Go.
