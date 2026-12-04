import { dialogue, filmLines, outcomes, storyMissions } from '../shared/story.js';

export const storyIndonesian:Record<string,string>={
  'Chapters and saves':'Bab dan simpanan','Chapters':'Daftar bab','Campaign':'Kampanye','Start campaign':'Mulai kampanye','New campaign':'Kampanye baru',
  'Replay':'Ulangi','Replay film':'Putar ulang adegan','Chapter replay':'Ulangan bab','Chapter complete':'Bab selesai','Start V3 expedition':'Mulai ekspedisi V3',
  'Archive and achievements':'Arsip dan pencapaian','Field records':'Catatan ekspedisi','Achievements':'Pencapaian','Archive logs':'Catatan arsip','Earned':'Diraih','Locked':'Terkunci',
  'Dialogue':'Dialog','Conversation':'Percakapan','Pause film':'Jeda adegan','Resume film':'Lanjutkan adegan','Skip film':'Lewati adegan','Cinematic':'Adegan sinematik',
  'Master volume':'Volume utama','Music':'Musik','Sound effects':'Efek suara','Ambience':'Suara lingkungan',
  'Cinematic subtitles':'Takarir adegan','Large subtitle text':'Teks takarir besar','Reduced camera motion':'Kurangi gerakan kamera',
  'The film is playing.':'Adegan sedang diputar.','Only the expedition leader controls the film.':'Hanya pemimpin ekspedisi yang dapat mengatur adegan.',
  'Wait / keep clear':'Tunggu / jaga jarak','Contact safe':'Kontak aman','Maintenance carriage':'Kereta pemeliharaan','Memory watchdog':'Penjaga memori','Utility sweeper':'Robot penyapu',
  'Community trust':'Kepercayaan komunitas','Optional:':'Opsional','Archive logs appear here when recovered.':'Catatan arsip yang ditemukan akan muncul di sini.',
  'The waystations need the charter, FIN’s trust and the unedited archive.':'Pos singgah membutuhkan piagam, kepercayaan FIN, dan arsip lengkap.',
};
const chapters=[
  ['Kebangkitan','PIP menjaga lampu servis tetap menyala untuk tujuh dok pengisian yang kosong. Robotmu yang pertama merespons.','Temukan catatan sif pertama di belakang konveyor.',['Bicara dengan PIP di jalur servis.','Gunakan magnet pada inti besi.','Alirkan pulsa ke pemutus servis.','Buka palka di ujung bengkel.']],
  ['Frekuensi yang Hilang','Tiga nada berulang dari bawah ranjang. TESS menduga jedanya adalah tanda panggil.','Telusuri kolong ranjang untuk menemukan catatan ronda malam.',['Cari TESS di dekat karpet.','Tarik poros baja dari radio mainan.','Selaraskan radio mainan lalu putuskan apakah akan menjawab.','Kembali ke bengkel melalui saluran servis.']],
  ['Listrik Padam','Kereta pemeliharaan memutus aliran listrik di bengkel. Tunggu hingga kereta lewat, lalu tutup rangkaian bercabang.','Bawa baterai cadangan ke dok pengisian untuk mendapatkan bahan.',['Atur ulang relai di dekat jalur masuk.','Minta teman menahan kontak kanan atau tarik pemberat dengan magnet. Tunggu di sisi depan kontak kiri lalu alirkan pulsa saat lampu hijau.','Buka palka menuju ruang stasis.']],
  ['Robot yang Hilang','ASH berkeliling setiap malam agar teman-temannya punya seseorang yang bisa dipanggil. FIN masih berada di kapsul stasis terakhir.','Cari catatan pemeliharaan milik penjaga.',['Bicara dengan ASH di pintu masuk.','Bawa baterai dari lampu meja kiri ke dudukan kapsul. Teman bisa memegang sisi satunya.','Bicara dengan FIN di dekat kapsul dan putuskan apakah akan menemaninya.','Masuk ke saluran di belakang kapsul.']],
  ['Di Balik Kebun','Saluran air mengarah ke komunitas yang memilih tinggal jauh dari rumah. FERN sedang menyiapkan tempat kering untuk mereka.','Cari piagam pos singgah di gua akar paling barat.',['Bicara dengan FERN di dekat tangga akar.','Gunakan pegangan akar atau lompati bebatuan menuju pengukur air.','Alirkan pulsa ke kontrol pintu air di seberang.','Ikuti saluran yang telah surut ke bawah fondasi.']],
  ['Rahasia Bawah Tanah','Peringatan berasal dari pintu bertekanan. Seseorang di dalam menahan pintu agar tidak menutup.','Ikuti pipa barat untuk mencari catatan petugas pertolongan pertama.',['Baca pengurai sinyal dekat kapsul stasis.','Gunakan magnet pada penguat di sisi timur.','Masuk lewat gerbang dan bicara dengan UNIT ZERO.','Gunakan terminal lab timur untuk memasuki memorinya.']],
  ['Distorsi Digital','Proses keamanan lama membelah memori menjadi dua. ECHO memintamu memulihkan catatan tanpa menghapus penjaganya.','Temukan rekaman tiga nada dari proses nyala pertama.',['Tanya ECHO cara mengubah gravitasi.','Alirkan pulsa ke pengatur gravitasi.','Lompat dari blok memori dekat ke blok yang tinggi. Gunakan penyetel saat lampu aman.','Putuskan koneksi di ujung ruangan.']],
  ['Asal-usul yang Terlupakan','Robot dirancang untuk merawat rumah setelah penghuninya pergi. UNIT ZERO membuka pintu agar mereka bisa memilih.','Dengarkan permintaan maaf UNIT ZERO di terminal saksi sebelah barat.',['Baca arsip awal di dekat jalur pemeliharaan.','Tanya UNIT ZERO bagian arsip mana yang boleh disertakan bersama peta keselamatan.','Naik lift untuk kembali.']],
  ['Sinyal Terakhir','Dua relai wilayah terdiam. Robot pembersih lama masih berkeliling di antara keduanya.','Pulihkan penerima servis agar pelintas berikutnya menemukan jalan.',['Temui TESS di pintu masuk ruang utilitas.','Alirkan pulsa ke relai timur.','Aktifkan relai barat saat aman. FIN atau teman yang menahan relai timur bisa membantu.','Bawa jawaban melalui saluran servis.']],
  ['Pulang','Kesepuluh dok pengisian menyala. Yang terakhir kosong, dan PIP bertanya apakah kamu akan menyisakannya untuk pendatang baru.','Akhir pos singgah memerlukan piagam, kepercayaan FIN, dan arsip lengkap.',['Sampaikan kabar dari tiap wilayah kepada PIP.','Gunakan panel jaringan di dekat palka servis.']],
] as const;
storyMissions.forEach((chapter,index)=>{
  const [title,story,optional,hints]=chapters[index];
  Object.assign(storyIndonesian,{[chapter.title]:title,[chapter.story]:story,[chapter.optional]:optional});
  chapter.hints.forEach((hint,i)=>{storyIndonesian[hint]=hints[i];});
});
const lines=[
  ['Lampunya tetap kunyalakan. Aku tidak ingin kau terbangun dalam gelap.','Tujuh dok kosong. Hari ini kita bisa mulai lagi.'],
  ['Tiga nada, lalu jeda.','Seseorang di seberang sedang menunggu jawaban.'],
  ['Dulu selalu ada tangan di sakelar itu.','Kita harus belajar menemukan waktunya sendiri.'],
  ['FIN selalu menghitung kursi kosong saat sif berakhir.','Kupikir kalau tetap menghitung, mereka mungkin akan kembali.'],
  ['Langit masih membentang di balik dinding itu.','Bahkan genangan terkecil bisa memantulkan semuanya.'],
  ['Aku bisa mendengarmu dari balik pintu.','Sudah lama tidak ada yang mengetuk.'],
  ['Aku bisa menyatukannya lagi.','Tolong sisakan satu versi ingatan itu di tempatnya.'],
  ['Kita tidak sedang menunggu perintah. Kita hanya tidak tahu boleh pergi.','Simpan nama mereka. Deretan nomor seri tak bisa menjelaskan siapa yang hilang.'],
  ['Ini TESS dari rumah lama.','Jika ada yang mendengar, biarkan lampumu menyala.'],
  ['Besok, mungkin ada yang baru terbangun di sini.','Pastikan ia tidak terbangun dalam gelap.'],
];
filmLines.forEach(([,first,second],i)=>Object.assign(storyIndonesian,{[first]:lines[i][0],[second]:lines[i][1]}));
const choices=[
  ['Suara itu bisa milik siapa saja. Apa kita menjawab sebelum tahu siapa yang mendengar?','Jawab dengan tanda panggil kita','Dengarkan tanpa mengirim sinyal'],
  ['Saat lampu padam, aku terus menghitung. Maukah kau menemaniku sampai aku tenang?','Temani FIN sampai tenang','Bersihkan saluran selagi FIN beristirahat'],
  ['Mereka meninggalkan tanggung jawab ini padaku. Aku sendiri yang menulis perintah itu. Perlukah semua mendengar rekaman lengkapnya?','Simpan catatan lengkap','Segel catatan pribadi sang teknisi'],
  ['Semua lampu kecil itu sedang menunggu. Apa yang harus kita biarkan menyala?','Buka jaringan bersama','Biarkan setiap wilayah memilih jalannya','Bangun jaringan pos singgah sukarela'],
];
Object.values(dialogue).forEach((entry,i)=>{
  storyIndonesian[entry.line]=choices[i][0];
  entry.options.forEach(([,label],j)=>{storyIndonesian[label]=choices[i][j+1];});
});
Object.assign(storyIndonesian,{
  [outcomes.commons.title]:'Banyak Cahaya Kecil',[outcomes.commons.text]:'Wilayah yang terhubung memakai satu kanal bersama. Kedua stasiun relai tetap menyala.',
  [outcomes.independent.title]:'Jalan Kita Sendiri',[outcomes.independent.text]:'Jaringan utama dimatikan. Persediaan FIN membantu pelintas tanpa relai pusat.',
  [outcomes.waystations.title]:'Biarkan Lampu Menyala',[outcomes.waystations.text]:'Pos singgah mandiri berbagi daya cadangan. FIN membuka tempat singgah dan UNIT ZERO menerangi arsip lama.',
});
