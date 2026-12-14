import type { StudyDeck } from './quiz-data';

export const SAMPLE_DECKS: StudyDeck[] = [
  {
    id: 'sample-stem-terpadu',
    title: 'Contoh: Matematika & Sains Terapan (STEM)',
    subtitle: '3 Kategori · 9 Soal · Contoh Rumus & Analisis HOTS',
    description:
      'Paket contoh interaktif lintas Matematika, Fisika, dan Kimia untuk mencoba fitur rumus matematika, Mode Ujian, acak opsi, serta pembahasan bertahap.',
    sourceLabel: 'Paket Contoh Bawaan myQuis',
    referenceLabel: 'Rumus & Prinsip Ilmiah',
    isBuiltIn: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    categories: [
      {
        id: 'aljabar-kuadrat',
        code: 'Topik 1',
        title: 'Aljabar & Persamaan Kuadrat',
        subtitle: 'Akar persamaan, diskriminan, dan fungsi kuadrat',
        chapterRef: 'Matematika Dasar',
        description:
          'Latihan menentukan akar, sifat diskriminan, serta penerapan persamaan kuadrat pada kasus nyata.',
        accentColor: 'emerald',
      },
      {
        id: 'fisika-energi',
        code: 'Topik 2',
        title: 'Fisika: Gerak, Gaya & Listrik',
        subtitle: 'Hukum Newton, energi mekanik, dan Hukum Ohm',
        chapterRef: 'Fisika Terapan',
        description:
          'Penerapan konsep energi kinetik, usaha, serta hubungan tegangan, arus, dan hambatan listrik.',
        accentColor: 'sky',
      },
      {
        id: 'kimia-larutan',
        code: 'Topik 3',
        title: 'Kimia: Stoikiometri & Asam Basa',
        subtitle: 'Konsentrasi molar, pH larutan, dan reaksi kimia',
        chapterRef: 'Kimia Dasar',
        description:
          'Perhitungan jumlah mol, konsentrasi larutan, dan penentuan pH asam kuat secara tepat.',
        accentColor: 'amber',
      },
    ],
    questions: [
      {
        id: 'sample-stem-q1',
        categoryId: 'aljabar-kuadrat',
        isOfficialHots: false,
        cognitiveLabel: 'Pemahaman Konsep · C2',
        difficulty: 'Dasar',
        prompt:
          'Diketahui persamaan kuadrat $x^2 - 5x + 6 = 0$. Himpunan penyelesaian dari persamaan tersebut adalah...',
        options: [
          '$x = 2$ atau $x = 3$',
          '$x = -2$ atau $x = -3$',
          '$x = 1$ atau $x = 6$',
          '$x = -1$ atau $x = 6$',
          '$x = 2$ atau $x = -3$',
        ],
        correctIndex: 0,
        dalilRef: 'Pemfaktoran Kuadrat',
        dalilText:
          'Bentuk $x^2 + bx + c = 0$ dapat difaktorkan menjadi $(x + p)(x + q) = 0$ dengan $p + q = b$ dan $p \\cdot q = c$.',
        explanation:
          'Karena $(-2) + (-3) = -5$ dan $(-2)(-3) = 6$, maka $(x - 2)(x - 3) = 0$, sehingga akarnya $x = 2$ atau $x = 3$.',
        analysisSteps: [
          'Identifikasi koefisien $b = -5$ dan konstanta $c = 6$.',
          'Cari dua bilangan yang jumlahnya $-5$ dan hasil kalinya $6$, yaitu $-2$ dan $-3$.',
          'Selesaikan $(x - 2)(x - 3) = 0$ untuk memperoleh $x = 2$ atau $x = 3$.',
        ],
      },
      {
        id: 'sample-stem-q2',
        categoryId: 'aljabar-kuadrat',
        isOfficialHots: true,
        cognitiveLabel: 'Analisis Konsep · C4',
        difficulty: 'HOTS C4-C6',
        prompt:
          'Agar persamaan kuadrat $x^2 + 4x + (k - 1) = 0$ memiliki **dua akar real yang berbeda**, batas nilai $k$ yang memenuhi adalah...',
        options: [
          '$k < 5$',
          '$k > 5$',
          '$k \\le 5$',
          '$k < 3$',
          '$k > 3$',
        ],
        correctIndex: 0,
        dalilRef: 'Syarat Diskriminan',
        dalilText:
          'Persamaan kuadrat $ax^2 + bx + c = 0$ mempunyai dua akar real berbeda jika dan hanya jika nilai diskriminan $D = b^2 - 4ac > 0$.',
        explanation:
          'Substitusikan $a = 1$, $b = 4$, $c = k - 1$ ke $D > 0$: $4^2 - 4(1)(k - 1) > 0 \\Rightarrow 16 - 4k + 4 > 0 \\Rightarrow 20 > 4k \\Rightarrow k < 5$.',
        analysisSteps: [
          'Gunakan syarat dua akar real berbeda: $D = b^2 - 4ac > 0$.',
          'Hitung $16 - 4(k - 1) > 0$ menjadi $20 - 4k > 0$.',
          'Sederhanakan pertidaksamaan sehingga diperoleh $k < 5$.',
        ],
      },
      {
        id: 'sample-stem-q3',
        categoryId: 'aljabar-kuadrat',
        isOfficialHots: true,
        cognitiveLabel: 'Evaluasi Aplikasi · C5',
        difficulty: 'Menengah',
        prompt:
          'Sebuah bola dilempar ke atas dengan ketinggian $h(t) = 20t - 5t^2$ (dalam meter, $t$ dalam detik). Tinggi maksimum yang dicapai bola tersebut adalah...',
        options: [
          '$20$ meter',
          '$15$ meter',
          '$25$ meter',
          '$10$ meter',
          '$40$ meter',
        ],
        correctIndex: 0,
        dalilRef: 'Titik Puncak Parabola',
        dalilText:
          'Nilai optimum fungsi $h(t) = at^2 + bt + c$ dicapai saat $t = -\\frac{b}{2a}$.',
        explanation:
          'Waktu mencapai puncak adalah $t = -\\frac{20}{2(-5)} = 2$ detik. Maka $h(2) = 20(2) - 5(2)^2 = 40 - 20 = 20$ meter.',
        analysisSteps: [
          'Tentukan koefisien $a = -5$ dan $b = 20$.',
          'Hitung waktu puncak $t = -20 / (-10) = 2$ detik.',
          'Substitusikan $t = 2$ ke $h(t)$ untuk mendapat $20$ meter.',
        ],
      },
      {
        id: 'sample-stem-q4',
        categoryId: 'fisika-energi',
        isOfficialHots: false,
        cognitiveLabel: 'Aplikasi Rumus · C3',
        difficulty: 'Dasar',
        prompt:
          'Sebuah resistor sebesar $R = 12\\ \\Omega$ dialiri arus listrik $I = 2,5\\ \\text{A}$. Berapakah beda potensial ($V$) pada ujung-ujung resistor tersebut?',
        options: [
          '$30\\ \\text{V}$',
          '$14,5\\ \\text{V}$',
          '$4,8\\ \\text{V}$',
          '$24\\ \\text{V}$',
          '$60\\ \\text{V}$',
        ],
        correctIndex: 0,
        dalilRef: 'Hukum Ohm',
        dalilText:
          'Kuat arus listrik sebanding dengan tegangan dan berbanding terbalik dengan hambatan: $V = I \\cdot R$.',
        explanation:
          'Dengan Hukum Ohm $V = I \\cdot R$, diperoleh $V = 2,5\\ \\text{A} \\times 12\\ \\Omega = 30\\ \\text{V}$.',
        analysisSteps: [
          'Catat besaran diketahui: $I = 2,5\\ \\text{A}$ dan $R = 12\\ \\Omega$.',
          'Terapkan persamaan Hukum Ohm $V = I \\cdot R$.',
          'Kalikan $2,5 \\times 12 = 30\\ \\text{V}$.',
        ],
      },
      {
        id: 'sample-stem-q5',
        categoryId: 'fisika-energi',
        isOfficialHots: true,
        cognitiveLabel: 'Analisis Kasus · C4',
        difficulty: 'HOTS C4-C6',
        prompt:
          'Jika kecepatan sebuah mobil bermassa $m$ dinaikkan menjadi **2 kali** kecepatan semula, perbandingan energi kinetik akhir terhadap energi kinetik awal adalah...',
        options: [
          '$4 : 1$',
          '$2 : 1$',
          '$8 : 1$',
          '$1 : 2$',
          '$1 : 4$',
        ],
        correctIndex: 0,
        dalilRef: 'Energi Kinetik',
        dalilText:
          'Energi kinetik benda bermassa $m$ dengan laju $v$ dirumuskan sebagai $E_k = \\frac{1}{2}mv^2$.',
        explanation:
          'Karena $E_k$ sebanding dengan kuadrat kecepatan ($v^2$), ketika $v_2 = 2v_1$ maka $E_{k2} = \\frac{1}{2}m(2v_1)^2 = 4E_{k1}$.',
        analysisSteps: [
          'Tulis hubungan proporsionalitas $E_k \\propto v^2$ pada massa tetap.',
          'Substitusikan $v_2 = 2v_1$ sehingga $(2v_1)^2 = 4v_1^2$.',
          'Simpulkan perbandingan $E_{k2} : E_{k1} = 4 : 1$.',
        ],
      },
      {
        id: 'sample-stem-q6',
        categoryId: 'fisika-energi',
        isOfficialHots: false,
        cognitiveLabel: 'Aplikasi Konsep · C3',
        difficulty: 'Menengah',
        prompt:
          'Benda bermassa $4\\ \\text{kg}$ berada di ketinggian $5\\ \\text{m}$ di atas tanah ($g = 10\\ \\text{m/s}^2$). Energi potensial gravitasi benda tersebut adalah...',
        options: [
          '$200\\ \\text{J}$',
          '$20\\ \\text{J}$',
          '$50\\ \\text{J}$',
          '$100\\ \\text{J}$',
          '$400\\ \\text{J}$',
        ],
        correctIndex: 0,
        dalilRef: 'Energi Potensial Gravitasi',
        dalilText: 'Energi potensial gravitasi dihitung dengan rumus $E_p = m \\cdot g \\cdot h$.',
        explanation:
          'Menggunakan $E_p = mgh = 4 \\times 10 \\times 5 = 200\\ \\text{Joule}$.',
        analysisSteps: [
          'Identifikasi $m = 4\\ \\text{kg}$, $g = 10\\ \\text{m/s}^2$, $h = 5\\ \\text{m}$.',
          'Masukkan ke rumus $E_p = m \\cdot g \\cdot h$.',
          'Hitung $4 \\times 10 \\times 5 = 200\\ \\text{J}$.',
        ],
      },
      {
        id: 'sample-stem-q7',
        categoryId: 'kimia-larutan',
        isOfficialHots: false,
        cognitiveLabel: 'Pemahaman Konsep · C2',
        difficulty: 'Dasar',
        prompt:
          'Larutan asam klorida ($\\text{HCl}$) memiliki konsentrasi $0,01\\ \\text{M}$. Nilai $\\text{pH}$ larutan tersebut pada suhu $25^\\circ\\text{C}$ adalah...',
        options: [
          '$2$',
          '$1$',
          '$3$',
          '$12$',
          '$4$',
        ],
        correctIndex: 0,
        dalilRef: 'Derajat Keasaman (pH)',
        dalilText:
          'Untuk asam kuat monobasa, $[\\text{H}^+] = M_a$ dan $\\text{pH} = -\\log([\\text{H}^+])$.',
        explanation:
          '$\\text{HCl}$ adalah asam kuat valensi 1, sehingga $[\\text{H}^+] = 10^{-2}\\ \\text{M}$ dan $\\text{pH} = -\\log(10^{-2}) = 2$.',
        analysisSteps: [
          'Kenali $\\text{HCl}$ sebagai asam kuat dengan valensi $a = 1$.',
          'Ubah $0,01\\ \\text{M}$ menjadi notasi pangkat $10^{-2}\\ \\text{M}$.',
          'Hitung $\\text{pH} = -\\log(10^{-2}) = 2$.',
        ],
      },
      {
        id: 'sample-stem-q8',
        categoryId: 'kimia-larutan',
        isOfficialHots: true,
        cognitiveLabel: 'Analisis Stoikiometri · C4',
        difficulty: 'HOTS C4-C6',
        prompt:
          'Sebanyak $50\\ \\text{mL}$ larutan $\\text{H}_2\\text{SO}_4\\ 0,05\\ \\text{M}$ terionisasi sempurna dalam air. Konsentrasi ion $\\text{H}^+$ dalam larutan tersebut adalah...',
        options: [
          '$0,10\\ \\text{M}$',
          '$0,05\\ \\text{M}$',
          '$0,025\\ \\text{M}$',
          '$0,20\\ \\text{M}$',
          '$0,50\\ \\text{M}$',
        ],
        correctIndex: 0,
        dalilRef: 'Ionisasi Asam Kuat Poliprotik',
        dalilText:
          'Asam sulfat terionisasi menghasilkan 2 ion hidrogen per molekul: $\\text{H}_2\\text{SO}_4 \\rightarrow 2\\text{H}^+ + \\text{SO}_4^{2-}$.',
        explanation:
          'Karena valensi asam $a = 2$, maka $[\\text{H}^+] = a \\cdot M_a = 2 \\times 0,05\\ \\text{M} = 0,10\\ \\text{M}$. Volume $50\\ \\text{mL}$ tidak mengubah molaritas.',
        analysisSteps: [
          'Perhatikan koefisien ion $\\text{H}^+$ pada $\\text{H}_2\\text{SO}_4$ bernilai $2$.',
          'Gunakan rumus $[\\text{H}^+] = a \\cdot M_a = 2 \\times 0,05\\ \\text{M}$.',
          'Abaikan volume $50\\ \\text{mL}$ karena konsentrasi molar tidak bergantung pada volume cuplikan.',
        ],
      },
      {
        id: 'sample-stem-q9',
        categoryId: 'kimia-larutan',
        isOfficialHots: false,
        cognitiveLabel: 'Aplikasi Stoikiometri · C3',
        difficulty: 'Menengah',
        prompt:
          'Jumlah mol gas $\\text{CO}_2$ ($M_r = 44\\ \\text{g/mol}$) yang terdapat dalam $22\\ \\text{gram}$ cuplikan murni adalah...',
        options: [
          '$0,5\\ \\text{mol}$',
          '$2,0\\ \\text{mol}$',
          '$0,25\\ \\text{mol}$',
          '$1,0\\ \\text{mol}$',
          '$4,4\\ \\text{mol}$',
        ],
        correctIndex: 0,
        dalilRef: 'Konsep Mol Massa',
        dalilText: 'Hubungan massa dan jumlah mol dinyatakan oleh $n = \\frac{m}{M_r}$.',
        explanation:
          'Substitusikan massa $m = 22\\ \\text{g}$ dan $M_r = 44\\ \\text{g/mol}$ ke $n = \\frac{22}{44} = 0,5\\ \\text{mol}$.',
        analysisSteps: [
          'Identifikasi massa zat $m = 22\\ \\text{gram}$ dan massa molar $M_r = 44$.',
          'Terapkan persamaan $n = m / M_r$.',
          'Hitung $22 / 44 = 0,5\\ \\text{mol}$.',
        ],
      },
    ],
    studyModules: [
      {
        id: 'sample-stem-study-1',
        badgeLabel: 'Topik 1',
        title: 'Aljabar & Persamaan Kuadrat',
        kitabPages: 'Matematika Dasar',
        summary:
          'Memahami bentuk umum $ax^2 + bx + c = 0$, penentuan akar melalui pemfaktoran, serta penggunaan diskriminan $D = b^2 - 4ac$ untuk menentukan jenis akar.',
        keyPoints: [
          {
            heading: 'Rumus Akar Kuadrat (ABC)',
            detail:
              'Jika sulit difaktorkan langsung, gunakan rumus $x_{1,2} = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$.',
          },
          {
            heading: 'Sifat Diskriminan ($D$)',
            detail:
              '$D > 0$ menghasilkan dua akar real berbeda; $D = 0$ menghasilkan satu akar kembar; $D < 0$ tidak memiliki akar real.',
          },
        ],
        dalilHighlight: {
          source: 'Intisari Fungsi Kuadrat',
          quote: 'Nilai optimum parabola $f(x) = ax^2 + bx + c$ selalu berada pada sumbu simetri $x = -\\frac{b}{2a}$.',
          takeaway: 'Cek tanda koefisien $a$ terlebih dahulu untuk memastikan puncak maksimum atau minimum.',
        },
      },
      {
        id: 'sample-stem-study-2',
        badgeLabel: 'Topik 2',
        title: 'Fisika: Gerak, Gaya & Listrik',
        kitabPages: 'Fisika Terapan',
        summary:
          'Menghubungkan hukum kekekalan energi mekanik ($E_k + E_p$) dan hubungan tegangan, arus, serta hambatan listrik pada rangkaian sederhana.',
        keyPoints: [
          {
            heading: 'Energi Kinetik & Potensial',
            detail:
              'Gunakan $E_k = \\frac{1}{2}mv^2$ untuk benda bergerak dan $E_p = mgh$ untuk benda pada ketinggian $h$.',
          },
          {
            heading: 'Hukum Ohm ($V = I \\cdot R$)',
            detail:
              'Tegangan berbanding lurus dengan arus listrik pada hambatan tetap.',
          },
        ],
        dalilHighlight: {
          source: 'Analisis Proporsionalitas',
          quote: 'Menggandakan kecepatan benda akan meningkatkan energi kinetiknya menjadi $2^2 = 4$ kali lipat.',
          takeaway: 'Perhatikan pangkat besaran pada rumus sebelum menjawab soal perbandingan.',
        },
      },
      {
        id: 'sample-stem-study-3',
        badgeLabel: 'Topik 3',
        title: 'Kimia: Stoikiometri & Asam Basa',
        kitabPages: 'Kimia Dasar',
        summary:
          'Dasar perhitungan jumlah partikel/mol ($n = \\frac{m}{M_r}$) serta penentuan keasaman larutan kuat dari konsentrasi ion hidrogen.',
        keyPoints: [
          {
            heading: 'Konsentrasi Ion Asam Kuat',
            detail:
              'Hitung $[\\text{H}^+] = a \\cdot M_a$ dengan $a$ adalah jumlah ion $\\text{H}^+$ yang dilepaskan per molekul.',
          },
          {
            heading: 'Skala Logaritma pH',
            detail:
              'Semakin besar konsentrasi $[\\text{H}^+]$, semakin kecil nilai $\\text{pH} = -\\log([\\text{H}^+])$.',
          },
        ],
        dalilHighlight: {
          source: 'Catatan Stoikiometri',
          quote: 'Molaritas adalah sifat intensif larutan yang tidak berubah meskipun volume cuplikan diambil sebagian.',
          takeaway: 'Bedakan antara molaritas ($M$) dan jumlah mol ($n = M \\cdot V$).',
        },
      },
    ],
  },
  {
    id: 'sample-literasi-penalaran',
    title: 'Contoh: Penalaran Logis & Literasi Kritis',
    subtitle: '2 Kategori · 6 Soal · Siap Uji Mode Ujian',
    description:
      'Paket contoh latihan penalaran deduktif dan evaluasi informasi ilmiah untuk melatih ketelitian terhadap pengecoh kalimat dan kesimpulan logis.',
    sourceLabel: 'Paket Contoh Bawaan myQuis',
    referenceLabel: 'Kaidah Logika & Bukti',
    isBuiltIn: false,
    createdAt: '2026-01-01T00:00:01.000Z',
    categories: [
      {
        id: 'silogisme-deduksi',
        code: 'Topik 1',
        title: 'Penalaran Deduktif & Silogisme',
        subtitle: 'Penarikan kesimpulan valid dari premis umum dan khusus',
        chapterRef: 'Bagian 1',
        description: 'Menguji validitas kesimpulan implikasi, negasi, dan ekuivalensi logika.',
        accentColor: 'violet',
      },
      {
        id: 'evaluasi-argumen',
        code: 'Topik 2',
        title: 'Evaluasi Klaim & Data',
        subtitle: 'Membedakan korelasi, kausalitas, dan asumsi tersirat',
        chapterRef: 'Bagian 2',
        description: 'Melatih analisis bukti empiris agar tidak terjebak sesat pikir.',
        accentColor: 'rose',
      },
    ],
    questions: [
      {
        id: 'sample-lit-q1',
        categoryId: 'silogisme-deduksi',
        isOfficialHots: false,
        cognitiveLabel: 'Penalaran Logis · C3',
        difficulty: 'Dasar',
        prompt:
          'Semua peserta seminar yang membawa kartu akses diperbolehkan memasuki aula utama. Sebagian mahasiswa peserta seminar lupa membawa kartu akses. Simpulan yang paling tepat adalah...',
        options: [
          'Sebagian mahasiswa peserta seminar tidak diperbolehkan memasuki aula utama melalui aturan kartu akses tersebut.',
          'Semua mahasiswa peserta seminar dilarang masuk aula utama.',
          'Tidak ada peserta seminar yang membawa kartu akses.',
          'Semua yang membawa kartu akses adalah mahasiswa.',
          'Sebagian orang yang masuk aula bukan peserta seminar.',
        ],
        correctIndex: 0,
        dalilRef: 'Aturan Kuantor Eksistensial',
        dalilText:
          'Jika premis menyebut "sebagian", maka kesimpulan yang sah tidak boleh menggeneralisasi menjadi "semua".',
        explanation:
          'Premis hanya menyatakan sebagian mahasiswa tidak membawa kartu akses, sehingga hanya sebagian tersebut yang tidak memenuhi syarat masuk pada aturan itu.',
        analysisSteps: [
          'Identifikasi syarat masuk: membawa kartu akses.',
          'Perhatikan kata kunci "sebagian mahasiswa" pada premis kedua.',
          'Eliminasi opsi yang memakai kata "semua" atau "tidak ada".',
        ],
      },
      {
        id: 'sample-lit-q2',
        categoryId: 'silogisme-deduksi',
        isOfficialHots: true,
        cognitiveLabel: 'Analisis Ekuivalensi · C4',
        difficulty: 'HOTS C4-C6',
        prompt:
          'Pernyataan: "Jika server mengalami gangguan koneksi, maka proses unggah dokumen gagal." Pernyataan yang **secara logika setara** (kontraposisi) dengan kalimat tersebut adalah...',
        options: [
          'Jika proses unggah dokumen berhasil, maka server tidak mengalami gangguan koneksi.',
          'Jika server tidak mengalami gangguan koneksi, maka proses unggah dokumen berhasil.',
          'Jika proses unggah dokumen gagal, maka server pasti mengalami gangguan koneksi.',
          'Server mengalami gangguan koneksi dan proses unggah dokumen berhasil.',
          'Proses unggah dokumen gagal hanya jika format file salah.',
        ],
        correctIndex: 0,
        dalilRef: 'Hukum Kontraposisi',
        dalilText: 'Implikasi $p \\Rightarrow q$ selalu ekuivalen dengan kontraposisinya $\\sim q \\Rightarrow \\sim p$.',
        explanation:
          'Dengan membalik dan menegasikan kedua bagian ($\\sim q \\Rightarrow \\sim p$), jika unggah tidak gagal (berhasil), maka server tidak mengalami gangguan koneksi.',
        analysisSteps: [
          'Tetapkan $p$: server gangguan koneksi, $q$: unggah gagal.',
          'Bentuk kontraposisi $\\sim q \\Rightarrow \\sim p$.',
          'Cocokkan dengan opsi yang menyatakan "Jika berhasil, maka tidak gangguan".',
        ],
      },
      {
        id: 'sample-lit-q3',
        categoryId: 'silogisme-deduksi',
        isOfficialHots: false,
        cognitiveLabel: 'Pemahaman Argumen · C2',
        difficulty: 'Menengah',
        prompt:
          'Agar lulus sertifikasi, peserta wajib memperoleh nilai teori minimal 75 dan lulus uji praktik. Dina lulus uji praktik, tetapi nilai teorinya 72. Kesimpulan yang sah adalah...',
        options: [
          'Dina belum lulus sertifikasi.',
          'Dina lulus sertifikasi dengan syarat mengulang praktik.',
          'Dina pasti mengulang seluruh program tahun depan.',
          'Nilai praktik dapat menggantikan kekurangan nilai teori.',
          'Dina lulus karena salah satu syarat terpenuhi.',
        ],
        correctIndex: 0,
        dalilRef: 'Konjungsi Syarat Ganda',
        dalilText: 'Syarat bertautan "A dan B" bernilai terpenuhi hanya bila A dan B keduanya benar.',
        explanation:
          'Karena salah satu syarat wajib (nilai teori minimal 75) tidak terpenuhi, syarat gabungan tidak terpenuhi sehingga Dina belum lulus sertifikasi.',
        analysisSteps: [
          'Perhatikan kata penghubung "dan" pada dua syarat kelulusan.',
          'Evaluasi fakta Dina: praktik lulus (Benar), teori 72 (Salah).',
          'Simpulkan bahwa syarat konjungsi belum terpenuhi.',
        ],
      },
      {
        id: 'sample-lit-q4',
        categoryId: 'evaluasi-argumen',
        isOfficialHots: true,
        cognitiveLabel: 'Evaluasi Bukti · C5',
        difficulty: 'HOTS C4-C6',
        prompt:
          'Sebuah survei menemukan bahwa kota dengan jumlah kedai kopi lebih banyak juga memiliki tingkat pengguna transportasi umum yang lebih tinggi. Seorang penulis menyimpulkan bahwa membuka kedai kopi akan mendorong warga beralih ke transportasi umum. Kelemahan utama argumen tersebut adalah...',
        options: [
          'Menyamakan korelasi dua fenomena dengan hubungan sebab-akibat langsung tanpa mempertimbangkan kepadatan penduduk sebagai faktor ketiga.',
          'Tidak mencantumkan harga rata-rata secangkir kopi di setiap kota.',
          'Transportasi umum tidak membutuhkan kedai kopi untuk beroperasi.',
          'Sebagian besar warga kota tidak menyukai kopi.',
          'Survei dilakukan hanya dalam satu tahun kalender.',
        ],
        correctIndex: 0,
        dalilRef: 'Korelasi vs Kausalitas',
        dalilText:
          'Dua variabel dapat bergerak bersamaan karena dipengaruhi variabel perancu (confounding factor), seperti kepadatan kota.',
        explanation:
          'Kota padat penduduk secara alami memiliki banyak kedai kopi sekaligus jaringan transportasi umum yang ramai. Menyimpulkan satu menyebabkan yang lain adalah kekeliruan kausalitas.',
        analysisSteps: [
          'Pisahkan temuan korelasi data dengan klaim sebab-akibat penulis.',
          'Cari faktor ketiga yang menjelaskan kedua fenomena secara bersamaan.',
          'Pilih opsi yang mengkritik loncatan logika korelasi ke kausalitas.',
        ],
      },
      {
        id: 'sample-lit-q5',
        categoryId: 'evaluasi-argumen',
        isOfficialHots: false,
        cognitiveLabel: 'Identifikasi Fakta · C2',
        difficulty: 'Dasar',
        prompt:
          'Manakah pernyataan berikut yang merupakan **opini evaluatif**, bukan fakta yang dapat diukur langsung?',
        options: [
          'Metode belajar dengan kuis interaktif jauh lebih menyenangkan dibanding membaca buku teks biasa.',
          'Berdasarkan catatan, 82 dari 100 peserta menyelesaikan simulasi di bawah 30 menit.',
          'Suhu ruangan tercatat sebesar $24^\\circ\\text{C}$ pada pukul 09.00 WIB.',
          'Dokumen panduan terdiri atas 12 halaman teks dan 3 tabel ringkasan.',
          'Jumlah soal pada paket ini bertambah dari 10 menjadi 15 butir.',
        ],
        correctIndex: 0,
        dalilRef: 'Pembedaan Fakta & Opini',
        dalilText: 'Opini mengandung penilaian subjektif ("lebih menyenangkan", "terbaik") yang bergantung pada preferensi.',
        explanation:
          'Kata "jauh lebih menyenangkan" merupakan penilaian subjektif individu, berbeda dengan empat opsi lainnya yang memuat angka dan pengamatan objektif.',
        analysisSteps: [
          'Cari indikator penilaian subjektif atau kata sifat preferensi.',
          'Verifikasi bahwa opsi lain memuat data terukur.',
          'Tetapkan opsi dengan kata "jauh lebih menyenangkan" sebagai opini.',
        ],
      },
      {
        id: 'sample-lit-q6',
        categoryId: 'evaluasi-argumen',
        isOfficialHots: true,
        cognitiveLabel: 'Analisis Asumsi · C4',
        difficulty: 'Menengah',
        prompt:
          'Sekolah memutuskan memajukan jam masuk 30 menit lebih awal dengan tujuan mengurangi kemacetan di gerbang sekolah. Agar kebijakan ini efektif, asumsi utama yang paling perlu benar adalah...',
        options: [
          'Tidak banyak sekolah atau perkantoran lain di ruas jalan yang sama yang ikut memajukan jam masuk ke waktu tersebut.',
          'Semua siswa sudah sarapan sebelum berangkat dari rumah.',
          'Gedung sekolah memiliki tempat parkir yang luas.',
          'Guru menyukai jadwal pelajaran pagi hari.',
          'Cuaca di pagi hari selalu cerah sepanjang semester.',
        ],
        correctIndex: 0,
        dalilRef: 'Asumsi Tersirat Kebijakan',
        dalilText: 'Asumsi adalah prasyarat tak terucap yang wajib berlaku agar rencana dapat mencapai tujuannya.',
        explanation:
          'Jika kantor dan sekolah sekitar juga ramai pada jam baru tersebut, kemacetan hanya berpindah jam dan tidak berkurang.',
        analysisSteps: [
          'Identifikasi tujuan kebijakan: mengurangi kemacetan di gerbang sekolah.',
          'Uji faktor eksternal lalu lintas yang bisa menggagalkan tujuan.',
          'Pilih asumsi yang memastikan jam baru benar-benar lebih lengang.',
        ],
      },
    ],
    studyModules: [
      {
        id: 'sample-lit-study-1',
        badgeLabel: 'Topik 1',
        title: 'Penalaran Deduktif & Silogisme',
        kitabPages: 'Bagian 1',
        summary:
          'Prinsip penarikan kesimpulan sah berdasarkan aturan kuantor ("semua", "sebagian") dan hukum ekuivalensi implikasi.',
        keyPoints: [
          {
            heading: 'Hukum Kontraposisi',
            detail:
              'Kalimat "Jika $P$, maka $Q$" hanya pasti setara dengan "Jika bukan $Q$, maka bukan $P$", bukan kebalikannya langsung.',
          },
          {
            heading: 'Ketelitian Kuantor',
            detail:
              'Jika salah satu premis bersifat partikular ("sebagian"), kesimpulan sahnya juga bersifat partikular.',
          },
        ],
        dalilHighlight: {
          source: 'Prinsip Deduksi',
          quote: 'Kesimpulan valid hanya bergantung pada struktur premis yang diberikan, bukan asumsi tambahan di luar teks.',
          takeaway: 'Hindari memilih opsi yang melampaui cakupan informasi pada premis.',
        },
      },
      {
        id: 'sample-lit-study-2',
        badgeLabel: 'Topik 2',
        title: 'Evaluasi Klaim & Data',
        kitabPages: 'Bagian 2',
        summary:
          'Cara menguji kekuatan bukti ilmiah, mengenali variabel perancu pada korelasi, serta memisahkan fakta objektif dari opini.',
        keyPoints: [
          {
            heading: 'Waspada Loncatan Kausalitas',
            detail:
              'Keterkaitan dua data tidak otomatis membuktikan salah satunya menjadi penyebab langsung.',
          },
          {
            heading: 'Uji Asumsi Dasar',
            detail:
              'Setiap rekomendasi kebijakan selalu bertumpu pada kondisi pendukung agar dampaknya terwujud.',
          },
        ],
        dalilHighlight: {
          source: 'Literasi Data',
          quote: 'Selalu tanyakan: apakah ada faktor ketiga yang menjelaskan dua data tersebut secara bersamaan?',
          takeaway: 'Membaca data kritis melindungi Anda dari kesimpulan terburu-buru.',
        },
      },
    ],
  },
];
