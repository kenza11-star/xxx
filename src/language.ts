import { v5Indonesian } from './v5-language.js';
import { storyIndonesian } from './story-language.js';
const id:Record<string,string>={
  'Play':'Mulai','Continue':'Lanjut','Multiplayer':'Mabar','Settings':'Pengaturan','Main menu':'Menu utama',
  'Controls':'Kontrol','CONTROLS':'KONTROL','Close':'Tutup','Game HUD':'Antarmuka permainan','Little Units 3D world':'Dunia 3D Little Units',
  'SOLO AVAILABLE OFFLINE':'SOLO OFFLINE','The Workshop':'Bengkel','The Bedroom':'Kamar Tidur','The Kitchen':'Dapur','The Backyard':'Halaman Belakang','The Underground':'Ruang Bawah Tanah','The Digital World':'Dunia Digital',
  'Workshop':'Bengkel','Bedroom':'Kamar Tidur','Kitchen':'Dapur','Backyard':'Halaman Belakang','Underground':'Ruang Bawah Tanah','Digital World':'Dunia Digital',
  'SERVICE FLOOR':'RUANG SERVIS','SOFT COUNTRY':'AREA MAINAN','UTILITY CIRCUIT':'JALUR LISTRIK','RAIN CHANNEL':'SALURAN AIR','FOUNDATION LEVEL':'LANTAI BAWAH','MEMORY BUS':'JALUR MEMORI',
  'A light in the machine':'Cahaya dalam mesin','The signal beneath the bed':'Sinyal di bawah ranjang','A current through copper':'Arus di kabel tembaga',
  'Where the rain goes':'Ke mana air hujan mengalir','Machines beneath machines':'Mesin di bawah rumah','Inside the missing minute':'Di dalam menit yang hilang',
  'Awakening':'Terbangun','Lost Frequency':'Frekuensi yang Hilang','Power Failure':'Listrik Padam','The Giant Garden':'Taman Raksasa','Missing Units':'Robot yang Hilang','Digital Escape':'Kabur dari Dunia Digital','Forgotten Origins':'Asal-usul yang Terlupakan','Homecoming':'Pulang',
  'Speak to PIP beside the service lane.':'Bicara dengan PIP di tepi jalur servis.',
  'Use Magnet on the iron core.':'Gunakan Magnet pada inti besi.',
  'Pulse the service breaker.':'Alirkan listrik ke pemutus arus.',
  'Open the hatch at the end of the workshop.':'Buka pintu di ujung bengkel.',
  'Find TESS beside the rug.':'Temui TESS di sisi karpet.',
  'Pull the track axle with Magnet.':'Tarik as lintasan mainan dengan Magnet.',
  'Pulse the toy radio.':'Nyalakan radio mainan.',
  'Enter the kitchen duct.':'Masuk ke saluran menuju dapur.',
  'Pulse the counter relay.':'Nyalakan relai meja dapur.',
  'Magnet the counterweight onto the second plate, or ask a friend to stand on it.':'Tarik pemberat ke pelat kedua, atau minta teman berdiri di atasnya.',
  'Open the garden vent.':'Buka ventilasi menuju halaman.',
  'Speak to FERN at the edge of the channel.':'Bicara dengan FERN di tepi saluran air.',
  'Jump the stepping stones on the left and read the tide gauge.':'Lompati batu pijakan di kiri dan baca pengukur air.',
  'Follow the channel to the drain entrance.':'Ikuti saluran air sampai pintu drainase.',
  'Find ASH by the entrance.':'Temui ASH di dekat pintu masuk.',
  'Dodge the surveyor and pulse the stasis bus.':'Hindari robot patroli, lalu nyalakan sistem stasis.',
  'Read the maintenance terminal.':'Baca terminal pemeliharaan.',
  'Speak to the echo.':'Bicara dengan ECHO.',
  'Pulse the gravity register.':'Nyalakan pengatur gravitasi.',
  'Jump from the near bank to the high memory bank.':'Lompat dari platform rendah ke platform memori.',
  'Disconnect at the far end.':'Putuskan sambungan di ujung ruangan.',
  'Read the origin archive.':'Baca arsip asal-usul.',
  'Use the fabricator to build a relay shelter. Collect nearby spare plates if needed.':'Rakit Pos Relai. Ambil pelat cadangan di sekitar jika komponen kurang.',
  'Take the return lift.':'Naik lift untuk kembali.',
  'Tell PIP what you found.':'Ceritakan temuanmu kepada PIP.',
  'Choose what to do with the network.':'Tentukan masa depan jaringan robot.',
  'Iron core':'Inti besi','Service breaker':'Pemutus arus','Service hatch':'Pintu servis','Discarded fasteners':'Baut bekas',
  'Archive · First Light':'Arsip · Cahaya Pertama','Charging dock':'Dok pengisian','Bench trials':'Uji lintasan bengkel',
  'Transit crate':'Peti dorong','Spare battery':'Baterai cadangan','Battery socket':'Soket baterai',
  'Socket set':'Set kunci sok','Toy gears':'Roda gigi mainan','Track axle':'As lintasan','Toy radio':'Radio mainan','Duct to the kitchen':'Saluran ke dapur','RC cart':'Mobil RC',
  'RC Cart':'Mobil RC','Battery Cup':'Piala Baterai','Archive · House Rules':'Arsip · Aturan Rumah','Toy motor':'Motor mainan',
  'Counter relay':'Relai meja','Twin pressure plate':'Pelat tekanan ganda','Counterweight':'Pemberat','Garden vent':'Ventilasi halaman',
  'Archive · The Blackout':'Arsip · Listrik Padam','Copper contact':'Kontak tembaga','Repair terminal':'Terminal perbaikan',
  'Tide gauge':'Pengukur air','Drain entrance':'Pintu drainase','Archive · Rain Watch':'Arsip · Pantauan Hujan','Washer in the reeds':'Ring baut di rerumputan',
  'Rain Run':'Balapan Hujan','Dry shelter':'Tempat berteduh','Root handholds':'Pegangan akar','Stasis bus':'Sistem stasis',
  'Maintenance terminal':'Terminal pemeliharaan','Origin archive':'Arsip asal-usul','Fabricator':'Mesin perakit',
  'Return lift':'Lift pulang','Archive · Unit Zero':'Arsip · Unit Nol','Spare plates':'Pelat cadangan','Med bay':'Pos reparasi',
  'Gravity register':'Pengatur gravitasi','Memory bank':'Bank memori','Disconnect':'Putus sambungan','Archive · Three Notes':'Arsip · Tiga Nada',
  'Spare register':'Register cadangan','Network switch':'Sakelar jaringan',
  'You’re awake. Pull the iron core onto the contacts and the old exit will have power again.':'Kamu sudah bangun. Tarik inti besi ke kontak tembaga agar pintu lama mendapat listrik.',
  'The iron core locks into the copper contacts.':'Inti besi sudah terpasang pada kontak tembaga.',
  'Current is steady. I’m opening the service hatch.':'Arusnya stabil. Aku buka pintu servis.',
  'Beyond the wall, a radio repeats the same three notes.':'Di balik dinding, sebuah radio mengulang tiga nada yang sama.',
  'Log 01. Seven units woke when the engineer left.':'Catatan 01. Tujuh robot terbangun setelah teknisi pergi.',
  'Battery replenished.':'Baterai terisi.',
  'The crate rolls clear, revealing spare fasteners.':'Peti bergeser dan baut cadangan terlihat.',
  'Take this battery to the charging dock on the far side.':'Bawa baterai ini ke dok pengisian di seberang ruangan.',
  'Battery seated. The dock releases 3 scrap and tops up your charge.':'Baterai terpasang. Kamu mendapat 3 komponen dan isi baterai.',
  'The signal is bouncing off the toy track. The relay’s shutter is held shut by that steel axle.':'Sinyalnya memantul di lintasan mainan. As baja itu mengunci penutup relai.',
  'The shutter unhooks.':'Pengunci penutup terlepas.',
  'Three notes, then a warning. The kitchen relay lost power.':'Tiga nada, lalu peringatan. Relai dapur kehilangan daya.',
  'Log 02. Protect life. A quiet machine can still make a choice.':'Catatan 02. Lindungi kehidupan. Mesin yang diam pun bisa memilih.',
  'Circuit is stable. The garden vent needs two pressure contacts closed.':'Rangkaian stabil. Ventilasi halaman perlu dua pelat tekanan aktif.',
  'Both contacts closed. The vent opens.':'Kedua kontak tersambung. Ventilasi terbuka.',
  'Counterweight set on the second contact.':'Pemberat sudah di atas pelat kedua.',
  'Log 03. Someone deliberately isolated the underground supply.':'Catatan 03. Seseorang sengaja memutus pasokan ruang bawah tanah.',
  'The rain took their trail. Climb the stepping stones to the tide gauge. Stay clear of the deep channel.':'Jejaknya hilang tersapu hujan. Naiki batu pijakan menuju pengukur air dan hindari saluran yang dalam.',
  'A maintenance channel runs beneath the garden.':'Ada saluran pemeliharaan di bawah halaman.',
  'Log 04. Every rain cycle, the machines count the stars reflected in the puddles.':'Catatan 04. Setiap hujan, mesin menghitung bintang yang terpantul di genangan.',
  'Climbed the root to the first stone.':'Kamu naik lewat akar ke batu pertama.',
  'The missing units are in stasis. Bypass the surveyor and wake the life-support bus.':'Robot yang hilang sedang tertidur. Lewati robot patroli dan nyalakan sistem penunjang hidup.',
  'Three seats powered. Those readings are real. They’re alive.':'Tiga kapsul aktif. Pembacaannya jelas. Mereka hidup.',
  'The surveyor sends you its memory before powering down.':'Robot patroli mengirim memorinya sebelum mati.',
  'We were built to keep the house habitable when nobody was left to do it. The network needs a decision.':'Kita dibuat untuk merawat rumah saat tak ada lagi yang bisa melakukannya. Sekarang kita harus memilih nasib jaringan ini.',
  'Fabricated a relay shelter.':'Pos Relai berhasil dirakit.',
  'Log 06. Unit Zero left the doors open so the others could choose.':'Catatan 06. Unit Nol membiarkan pintunya terbuka agar yang lain bisa memilih.',
  'Gravity is held in a register. Flip it at the switch and jump across the memory banks.':'Gravitasi dikendalikan oleh register. Ubah pengaturannya, lalu lompati platform memori.',
  'Low-gravity mode engaged.':'Mode gravitasi rendah aktif.',
  'Unit Zero hid the origin archive in the vault beneath the house.':'Unit Nol menyembunyikan arsip asal-usul di ruang penyimpanan bawah rumah.',
  'Log 05. Signal identified. A lullaby encoded as a boot sequence.':'Catatan 05. Sinyal dikenali. Sebuah lagu pengantar tidur disimpan sebagai urutan untuk membangunkan sistem.',
  'You found them. Tell me something, unit. Would you rather have a voice in the network or a path of your own?':'Kamu menemukan mereka. Katakan padaku, apa kamu ingin bersuara di jaringan ini atau menempuh jalanmu sendiri?',
  'Many Little Lights':'Banyak Cahaya Kecil','The House Goes Quiet':'Rumah Menjadi Hening',
  'You reconnect the network as a commons. Each unit can listen, answer, or go quiet. On the first evening, every lamp in the house blinks three times.':'Kamu menyambungkan kembali jaringan untuk semua robot. Setiap robot boleh mendengar, menjawab, atau diam. Malam pertama, semua lampu rumah berkedip tiga kali.',
  'You turn the old instructions off. The units carry lamps into the garden and chart paths of their own. PIP hums three familiar notes.':'Kamu mematikan perintah lama. Para robot membawa lampu ke halaman dan membuat jalur sendiri. PIP menyenandungkan tiga nada yang kamu kenal.',
  'Talk':'Bicara','Use':'Gunakan','Magnet':'Magnet','Pulse':'Alirkan daya','Close circuit':'Sambungkan arus','Recover':'Ambil','Choose':'Pilih','Start race':'Mulai lomba','Fabricate':'Rakit','Drive':'Kendarai','Repair':'Perbaiki','Climb':'Panjat','Rest':'Istirahat','Push':'Dorong','Pick up':'Angkat','Insert battery':'Pasang baterai','Exit cart':'Keluar dari mobil',
  'ACT':'AKSI','RUN':'LARI','EXIT':'KELUAR','PULL':'TARIK','PULSE':'DAYA','Interact':'Aksi','Sprint':'Lari','Jump':'Lompat',
  'Swipe up or down to zoom':'Usap ke atas atau bawah untuk zoom','Movement joystick':'Tuas gerak','World map':'Peta rumah','Mission journal':'Jurnal misi','Pause':'Jeda','Battery':'Baterai','Inventory':'Inventaris','Preset signals':'Isyarat',
  'Expedition':'Ekspedisi','Paused':'Dijeda','System setup':'Pengaturan sistem','Expedition network':'Koneksi ekspedisi','House survey':'Denah rumah','Mission records':'Catatan misi','Journal':'Jurnal',
  'Equipment bay':'Perlengkapan','Display calibration':'Tampilan robot','Customize':'Sesuaikan','Short-range comms':'Komunikasi','Signals':'Isyarat','Field manual':'Panduan','Final decision':'Pilihan akhir','The network':'Jaringan','Campaign complete':'Cerita selesai','Solo checkpoint':'Simpanan solo','New expedition':'Ekspedisi baru',
  'Language':'Bahasa','Frame rate':'Batas FPS','Unlimited':'Tanpa batas','Low':'Rendah','Medium':'Sedang','High':'Tinggi','Ultra':'Ultra',
  'Graphics preset':'Kualitas grafis','Camera sensitivity':'Sensitivitas kamera','Audio volume':'Volume audio','Left-handed touch layout':'Susunan kontrol kidal',
  'Customize robot':'Sesuaikan robot','View controls':'Lihat kontrol','Display color':'Warna layar','Screen expression':'Ekspresi layar',
  'Ice':'Es','Amber':'Jingga','Mint':'Mint','Lilac':'Ungu muda','Auto':'Otomatis','Happy':'Senang','Sad':'Sedih','Surprised':'Kaget','Confused':'Bingung','Sleepy':'Mengantuk','Angry':'Marah','Low battery':'Baterai lemah','Scanning':'Memindai',
  'Resume':'Lanjutkan','Copy room code':'Salin kode ruang','Save checkpoint':'Simpan progres','Load checkpoint':'Muat progres','Checkpoint saved.':'Progres disimpan.',
  'Your solo expedition is paused.':'Ekspedisi solo dijeda.','Checkpoint saved on this device.':'Progres disimpan di perangkat ini.',
  'No checkpoint yet.':'Belum ada simpanan.','Could not read the checkpoint.':'Simpanan tidak bisa dibuka.',
  'Room code copied.':'Kode ruang disalin.','Room code':'Kode ruang','Join room':'Gabung','Host nearby game':'Buat ruang','List paired phones':'Lihat HP yang dipasangkan','Paired phone':'HP yang dipasangkan',
  'Connect both phones to the same Wi-Fi or hotspot. The host shares its room code from Pause.':'Hubungkan semua HP ke Wi-Fi atau hotspot yang sama. Pembuat ruang bisa membagikan kode dari menu Jeda.',
  'Pair the phones in Android Bluetooth settings before joining. The host creates the room first.':'Pasangkan HP lewat pengaturan Bluetooth Android. Buat ruang di satu HP, lalu pilih HP itu di daftar perangkat pada HP lain.',
  'nearby-code':'Periksa kembali kode ruang yang diberikan temanmu.',
  'nearby-connection':'Koneksi gagal. Periksa jaringan atau Bluetooth dan pastikan ruang masih terbuka.',
  'nearby-disconnected':'Koneksi terputus. Pastikan pembuat ruang masih membuka game, lalu gabung kembali.',
  'nearby-timeout':'Koneksi terlalu lama. Periksa jaringan atau pastikan ruang sudah dibuka.',
  'nearby-no-devices':'Belum ada perangkat. Nyalakan Bluetooth dan pasangkan kedua HP di pengaturan Android.',
  'nearby-permission':'Izinkan akses Perangkat di Sekitar untuk menggunakan Bluetooth.',
  'nearby-wifi':'Hubungkan HP ke jaringan Wi-Fi atau aktifkan hotspot terlebih dahulu.',
  'nearby-bluetooth':'Nyalakan Bluetooth terlebih dahulu.',
  'nearby-unavailable':'Koneksi lokal ini tersedia di aplikasi Android.',
  'Connecting…':'Menyambungkan…','RECONNECTING…':'MENYAMBUNG ULANG…','CHAPTER':'BAB','CODE':'KODE',
  'A miniature adventure':'','Waking up the workshop…':'Menyiapkan bengkel…','SOLO · CO-OP':'SOLO · MABAR',
  'Read ending':'Baca akhir cerita','Explore beyond the marked route to find archive logs.':'Cari catatan arsip di luar jalur misi.',
  'Expedition complete. Revisit districts from the world map.':'Ekspedisi selesai. Kamu bisa mengunjungi kembali daerah lewat peta.',
  'Race times':'Waktu balapan','Find a race flag to set a time.':'Cari bendera mulai untuk mengikuti balapan.','Carrying a spare battery.':'Sedang membawa baterai cadangan.',
  'Send a preset signal or change your robot’s pose.':'Kirim isyarat atau ubah pose robot.',
  'Wave':'Lambaikan tangan','Thanks':'Terima kasih','Over here':'Di sini','Need help':'Butuh bantuan','Ready':'Siap',
  'The house can share a network again, or each unit can go its own way. What will you choose?':'Rumah bisa memakai jaringan bersama lagi, atau tiap robot bisa memilih jalan sendiri. Apa pilihanmu?',
  'Reconnect the network':'Sambungkan jaringan','Let the units go free':'Bebaskan para robot','Keep exploring':'Terus menjelajah',
  'Starting again will replace the local solo checkpoint.':'Memulai lagi akan mengganti simpanan solo di perangkat ini.','Start new game':'Mulai dari awal','Keep checkpoint':'Simpan progres lama',
  'Finish the current objective first.':'Selesaikan tujuan saat ini terlebih dahulu.','Already completed.':'Sudah selesai.','Already recovered.':'Sudah diambil.',
  'Move closer and use the indicated action.':'Dekati objek dan tekan aksi yang ditampilkan.','The relay shelter needs 3 scrap.':'Pos Relai perlu 3 komponen.',
  'Repairs need 2 scrap.':'Perbaikan perlu 2 komponen.','All battery upgrades installed.':'Semua peningkatan baterai sudah terpasang.',
  'Hold the second plate with a friend or the counterweight.':'Minta teman berdiri di pelat kedua atau letakkan pemberat di atasnya.',
  'Recovered at the last safe checkpoint.':'Kamu kembali ke titik aman terakhir.','Race started. Follow the amber gates.':'Balapan dimulai. Ikuti gerbang oranye.',
  'A unit is already carrying the battery.':'Ada robot lain yang sedang membawa baterai.','Bring the spare battery from beside the task lamp.':'Ambil baterai cadangan di dekat lampu meja.',
  'Back on foot.':'Kembali berjalan kaki.','Exit the cart to use this.':'Turun dari mobil untuk menggunakan ini.','Deliver the battery before driving.':'Antar baterainya sebelum naik mobil.',
  'Cart engaged. Sprint boosts the motor.':'Mobil aktif. Tekan Lari untuk melaju lebih cepat.',
  'Battery capacity and impact resistance upgraded.':'Kapasitas dan ketahanan baterai meningkat.',
  'Move:':'Gerak:','Look:':'Kamera:','Jump:':'Lompat:','Touch:':'Sentuh:','Use the nearby action:':'Aksi di sekitar:','Field panels:':'Menu:',
  'WASD or arrow keys. Hold Shift to sprint.':'WASD atau tombol panah. Tahan Shift untuk lari.',
  'Drag to orbit, scroll to zoom, or press C to reset.':'Seret untuk memutar kamera, gulir untuk zoom, atau tekan C untuk mengatur ulang.',
  'activates the indicated tool, terminal, or conversation.':'untuk menggunakan alat atau terminal, atau mengajak robot bicara.',
  'Use the stick to move and drag the right side to look. Pinch or swipe the zoom bar to change distance.':'Pakai tuas untuk bergerak dan seret bagian kanan untuk melihat. Cubit layar atau usap kontrol zoom untuk mengatur jarak.',
  'M map, J journal, I inventory, R signals, Esc pause.':'M peta, J jurnal, I inventaris, R isyarat, Esc jeda.',
  'World map (M)':'Peta rumah (M)','Mission journal (J)':'Jurnal misi (J)','Inventory (I)':'Inventaris (I)','Preset signals (R)':'Isyarat (R)',
  'Your unit':'Robotmu','Squad unit':'Teman','Objective':'Tujuan','How to complete it':'Cara menyelesaikan','Mission':'Misi',
};

Object.assign(id,{
  'Blackout':'Listrik Padam','Missing Unit':'Robot yang Hilang','Giant Garden':'Taman Raksasa','Unknown Signal':'Sinyal Misterius',
  'Close the twin pressure circuit.':'Sambungkan rangkaian dua pelat tekanan.',
  'Find the foundation access.':'Cari akses ke fondasi.',
  'Speak to ASH by the entrance.':'Bicara dengan ASH di pintu masuk.',
  'Carry a reserve cell to the stasis cradle.':'Bawa sel daya cadangan ke dudukan stasis.',
  'Check on FIN-06.':'Periksa keadaan FIN-06.','Enter the drain passage.':'Masuk ke lorong drainase.',
  'Power the sluice lock.':'Nyalakan pengunci pintu air.','Descend through the laboratory drain.':'Turun melalui drainase laboratorium.',
  'Decode the signal.':'Uraikan sinyal.','Move the amplifier core to the gate.':'Pindahkan inti penguat ke gerbang.',
  'Speak to UNIT ZERO in the lab.':'Bicara dengan UNIT ZERO di lab.','Choose what to transmit.':'Pilih pesan yang akan disiarkan.',
  'Foundation access':'Akses fondasi','Reserve power cell':'Sel daya cadangan','Stasis cradle':'Dudukan stasis',
  'Drain passage':'Lorong drainase','Sluice lock':'Pengunci pintu air','Laboratory drain':'Drainase laboratorium',
  'Signal decoder':'Pengurai sinyal','Amplifier core':'Inti penguat','Signal transmitter':'Pemancar sinyal',
  'Service kart':'Kart servis','Garage Sprint':'Sprint Garasi','Circuit Trial':'Uji Rangkaian','Twin Relay':'Estafet Ganda','Washer Survey':'Perburuan Ring',
  'Activate checkpoint':'Aktifkan pos','Release grip':'Lepas pegangan','Starter gate':'Gerbang pembuka','Squad gate':'Gerbang rekan',
  'Amber marks your current objective.':'Penanda jingga menunjukkan tujuan misi.',
  'Track on map':'Lacak di peta','Track objective':'Lacak tujuan misi','Optional activity':'Kegiatan opsional',
  'FIN-06 needs power before it can talk.':'FIN-06 perlu daya sebelum bisa bicara.',
  'Open the service gate first.':'Buka gerbang servis terlebih dahulu.',
  'Grip released.':'Pegangan dilepas.',
  'Bring both carriers to the cradle, or release the other grip.':'Ajak kedua pembawa ke dudukan, atau lepaskan salah satu pegangan.',
  'Approach the active circuit checkpoint.':'Dekati pos rangkaian yang aktif.',
  'Challenge expired. Return to the flag to replay.':'Waktu habis. Kembali ke bendera untuk mengulang.',
  'Circuit Trial · Activate the marked checkpoints in order.':'Uji Rangkaian · Aktifkan pos yang ditandai secara berurutan.',
  'Twin Relay · The starter and teammates alternate gates.':'Estafet Ganda · Pembuka dan rekan bergantian melewati gerbang.',
  'Washer Survey · Follow the markers and collect five washers.':'Perburuan Ring · Ikuti penanda dan kumpulkan lima ring.',
  'Follow the striped lane to PIP.':'Ikuti jalur bergaris menuju PIP.',
  'The blue and orange core sits left of the lane. Pull it onto the copper contacts.':'Inti biru-jingga ada di kiri jalur. Tarik ke kontak tembaga.',
  'Follow the copper cable to the breaker on the right.':'Ikuti kabel tembaga menuju pemutus arus di kanan.',
  'Use the orange hatch at the back wall.':'Gunakan pintu jingga di dinding belakang.',
  'Use the lit relay to the left of the entry lane.':'Gunakan relai yang menyala di kiri jalur masuk.',
  'Use either the counterweight, TESS near the entry, or a teammate on the right copper contact. Close the left plate.':'Gunakan pemberat, TESS dekat pintu masuk, atau rekan di pelat tembaga kanan. Lalu aktifkan pelat kiri.',
  'Use the far vent console to reach the foundation.':'Gunakan panel di ujung ventilasi untuk mencapai fondasi.',
  'Find ASH beside the entry.':'Temui ASH di sisi pintu masuk.',
  'Pick up the reserve cell to the left. In co-op another unit can take the second grip. Deliver it to the cradle left of center.':'Ambil sel daya cadangan di kiri. Rekan mabar bisa memegang sisi kedua. Bawa ke dudukan di kiri tengah ruangan.',
  'Talk to FIN at the cradle after it wakes.':'Bicara dengan FIN di dudukan setelah ia bangun.',
  'Go around the pods to the panel on the rear wall.':'Kelilingi kapsul menuju panel di dinding belakang.',
  'Find FERN near the first stepping stone.':'Temui FERN di dekat batu pijakan pertama.',
  'Use the root grips or jump up the stones on the left to reach the gauge.':'Gunakan pegangan akar atau lompati batu di kiri untuk mencapai pengukur air.',
  'Follow the far bank to the blue sluice controls on the right.':'Ikuti tepi seberang menuju pengendali pintu air biru di kanan.',
  'Enter the newly opened drain at the rear wall.':'Masuk ke drainase yang baru terbuka di dinding belakang.',
  'Power the decoder near the stasis pods.':'Nyalakan pengurai sinyal di dekat kapsul stasis.',
  'Pull the blue amplifier core just before the east-side gate.':'Tarik inti penguat biru sebelum gerbang di sisi timur.',
  'Enter the hidden lab and talk to UNIT ZERO.':'Masuk ke lab tersembunyi dan bicara dengan UNIT ZERO.',
  'Use the transmitter at the signal wall and choose who hears the call.':'Gunakan pemancar di dinding sinyal dan tentukan siapa yang boleh mendengar panggilan.',
  'I’ll take the right contact. Close the other one when my light turns green.':'Aku akan ke pelat kanan. Aktifkan pelat kiri saat lampuku berubah hijau.',
  'I’m holding the right plate. You can close the left one.':'Aku menahan pelat kanan. Aktifkan pelat kiri.',
  'Power is stable. The missing unit’s beacon is coming from the foundation.':'Daya stabil. Suar robot yang hilang berasal dari fondasi.',
  'TESS stays behind to keep the house lights on.':'TESS tetap di sini untuk menjaga lampu rumah menyala.',
  'A unit is trapped in the stasis bay. Bring a reserve cell to the cradle before the surveyor drains your charge.':'Ada robot terjebak di ruang stasis. Bawa sel cadangan ke dudukan sebelum patroli menguras dayamu.',
  'Reserve cell secured. A teammate can grip the other side.':'Sel cadangan terangkat. Rekan bisa memegang sisi lainnya.',
  'The cradle lights up. FIN-06 opens its eyes.':'Dudukan menyala. FIN-06 membuka matanya.',
  'I’m all right. I heard the signal coming from under the garden. Take the drain passage.':'Aku baik-baik saja. Kudengar sinyal dari bawah halaman. Lewati lorong drainase.',
  'I’ll stay near the cradle while my charge recovers.':'Aku akan tetap di dekat dudukan sampai dayaku pulih.',
  'The old passage opens into daylight.':'Lorong lama terbuka, menghadap cahaya matahari.',
  'The sluice opens. A lab access light flickers beneath the drain.':'Pintu air terbuka. Lampu akses lab berkedip di bawah drainase.',
  'Water falls away to reveal a cable running down the passage.':'Air surut dan memperlihatkan kabel yang mengarah ke dalam lorong.',
  'The signal was a call for help. Restore the amplifier and you can decide whether the network should carry it.':'Sinyal itu panggilan minta bantuan. Pulihkan penguat untuk menentukan apakah jaringan akan menyiarkannya.',
  'Coordinates recovered. A service gate on the east side is responding.':'Koordinat ditemukan. Gerbang servis di sisi timur merespons.',
  'The core slides into the gate contacts. The lab opens.':'Inti bergeser ke kontak gerbang. Lab terbuka.',
  'Go ahead. The transmitter is by the signal wall.':'Silakan lanjut. Pemancar ada di dekat dinding sinyal.',
});

Object.assign(id,{
  'Mechanical Rush':'Kejaran Mesin','Garden Expedition':'Ekspedisi Kebun','Lost Cargo':'Kargo Hilang','Signal Below':'Sinyal dari Bawah','Digital Distortion':'Distorsi Digital','Home Builders':'Membangun Markas','Sky Journey':'Perjalanan Udara',
  'Climb the service stairs and activate the conveyor switch.':'Naiki tangga servis lalu aktifkan sakelar konveyor.',
  'Cross the moving belt and open the service hatch.':'Seberangi konveyor dan buka pintu servis.',
  'Recover a survey lens inside the rock passage.':'Ambil lensa survei di lorong batu.',
  'Take the skiff out to the pond beacon.':'Bawa perahu ke suar kolam.',
  'Ask TESS about the missing cargo.':'Tanyakan kargo yang hilang kepada TESS.',
  'Drive the trail truck to the loading hook.':'Kendarai truk ke kait muat.',
  'Deliver the equipment to the garage crane.':'Antar peralatan ke derek garasi.',
  'Speak to ASH at the entrance.':'Bicara dengan ASH di pintu masuk.',
  'Power the old signal panel.':'Nyalakan panel sinyal lama.',
  'Move the amplifier core into the hidden gate.':'Pindahkan inti penguat ke gerbang tersembunyi.',
  'Read the service record in the hidden laboratory.':'Baca catatan servis di laboratorium tersembunyi.',
  'Use the low-gravity route to reach the orbit sensor.':'Gunakan jalur gravitasi rendah menuju sensor orbit.',
  'Open the circuit exit.':'Buka pintu keluar rangkaian.',
  'Talk to TESS near the entry.':'Bicara dengan TESS dekat pintu masuk.',
  'Register the workbench beside the construction grid.':'Daftarkan meja kerja di samping kisi bangunan.',
  'Craft an Energy Module, then place a charger on the grid.':'Rakit Modul Energi lalu letakkan Pengisi Daya pada kisi.',
  'Use the service lift when the new base is ready.':'Gunakan lift servis setelah markas siap.',
  'Ask PIP how to repair the aircraft.':'Tanyakan cara memperbaiki pesawat kepada PIP.',
  'Craft a Flight Coupler at the bench, then connect it at the launch stand.':'Rakit Kopling Terbang di meja kerja, lalu pasang di landasan.',
  'Pilot the aircraft through the raised signal gate.':'Terbangkan pesawat melewati gerbang sinyal di atas.',
  'Land and use the flight recorder to finish the expedition.':'Mendaratlah lalu gunakan perekam penerbangan.',
  'Move up the striped lane to PIP.':'Ikuti jalur bergaris menuju PIP.',
  'Workshop':'Bengkel','Vehicle garage':'Garasi kendaraan','Photo mode':'Mode foto','Exit photo mode':'Keluar dari mode foto','Save photo':'Simpan foto',
  'Copy invitation':'Salin undangan','Invitation copied.':'Undangan disalin.',
  'Energy module':'Modul energi','Magnet coil':'Kumparan magnet','Survey scanner':'Pemindai survei','Repair kit':'Kit perbaikan','Suspension pack':'Paket suspensi','Flight Coupler':'Kopling terbang',
  'Charger':'Pengisi daya','Storage crate':'Peti penyimpanan','Repair table':'Meja perbaikan','Kart garage':'Garasi kart','Workbench':'Meja kerja','Rest seat':'Bangku',
  'Construction grid':'Kisi bangunan','Module':'Modul','Rotation':'Rotasi','Empty tile':'Petak kosong','Place module':'Letakkan modul','Reclaim tile':'Ambil kembali modul','Expand grid':'Perluas kisi',
  'Equipment recipes':'Resep peralatan','Craft':'Rakit','Equipped':'Terpasang','Locked':'Terkunci','Process scrap':'Olah komponen','Use repair kit':'Gunakan kit perbaikan',
  'Team can spend':'Tim boleh memakai bahan','Host can spend':'Hanya host yang boleh memakai bahan','Store alloy':'Simpan logam','Withdraw alloy':'Ambil logam',
  'alloy':'logam','fiber':'serat','circuit':'sirkuit','Football':'Sepak bola','Best football score':'Skor sepak bola terbaik','Kick':'Tendang','KICK':'TENDANG',
  'Vehicle engaged. Sprint boosts the motor.':'Kendaraan siap. Tekan Lari untuk menambah kecepatan.','Passenger seated.':'Penumpang sudah masuk.',
  'Move closer to a workbench.':'Dekati meja kerja.','Not enough materials.':'Bahan belum cukup.','This tile is occupied.':'Petak ini sudah terisi.',
  'Service kart':'Kart servis','Trail truck':'Truk lintas medan','Hoverboard':'Papan layang','Tin skiff':'Perahu kaleng','Survey drone':'Drone survei',
});

const errors:Record<string,string>={
  'nearby-code':'Check the complete room code from the host.',
  'nearby-connection':'Connection failed. Check Wi-Fi or Bluetooth and keep the room open.',
  'nearby-disconnected':'Connection lost. Rejoin after the host opens the room again.',
  'nearby-timeout':'Connection timed out. Check that the host room is open.',
  'nearby-no-devices':'Turn on Bluetooth and pair both phones in Android settings.',
  'nearby-permission':'Allow Nearby Devices to use Bluetooth.',
  'nearby-wifi':'Connect to Wi-Fi or turn on your hotspot first.',
  'nearby-bluetooth':'Turn on Bluetooth first.',
  'nearby-unavailable':'Nearby play is available in the Android app.',
};

const pairs=[
  [
    ['Follow the striped path ahead. Approach the robot on the right and press Act when Talk appears.','Ikuti jalur bergaris. Dekati robot di kanan, lalu tekan Aksi saat opsi Bicara muncul.'],
    ['Turn left from PIP. Find the blue crate with orange bands near the workbench, then press Pull.','Dari PIP, belok kiri. Cari peti biru bergaris oranye dekat meja kerja dan tekan Tarik.'],
    ['Follow the copper wire from the socket to the lit breaker on the right. Press Act to send electricity.','Ikuti kabel tembaga dari soket ke pemutus arus yang menyala di kanan. Tekan Aksi untuk mengalirkan listrik.'],
    ['Walk straight to the orange hatch at the back wall. Stand at the console in front and press Act.','Berjalan ke pintu oranye di dinding belakang. Berdiri di depan panel dan tekan Aksi.'],
  ],[
    ['TESS is on the left edge of the rug near where you enter. Approach and talk.','TESS ada di tepi kiri karpet dekat pintu masuk. Dekati dan ajak bicara.'],
    ['Find the axle on the right side of the toy track. Use the context action to pull it off the relay cover.','Cari as di kanan lintasan mainan. Gunakan aksi Tarik untuk melepasnya dari penutup relai.'],
    ['Head to the left lane beyond the rug. Pulse the console under the ON AIR sign.','Ke jalur kiri di ujung karpet. Alirkan daya ke panel di bawah papan ON AIR.'],
    ['Walk to the far wall and use the console in front of the air duct.','Berjalan ke dinding belakang dan gunakan panel di depan saluran udara.'],
  ],[
    ['The counter relay is the lit panel to the left shortly after entering. Stand next to it and press Act.','Relai meja adalah panel menyala di kiri dekat pintu masuk. Berdiri di sampingnya dan tekan Aksi.'],
    ['The two copper plates are on the right. For solo, pull the blue weight onto the right plate. In co-op a friend can stand there. Then activate the left plate.','Kedua pelat tembaga ada di kanan. Saat solo, tarik pemberat biru ke pelat kanan. Saat mabar, teman bisa berdiri di sana. Lalu aktifkan pelat kiri.'],
    ['Continue past the plates to the large vent on the rear wall. Use the console to enter the yard.','Lewati pelat menuju ventilasi besar di dinding belakang. Gunakan panel untuk masuk ke halaman.'],
  ],[
    ['Walk toward the stream. FERN is waiting to the right of the first stone.','Berjalan ke arah saluran air. FERN menunggu di kanan batu pertama.'],
    ['Use the root grips on the left or jump to the first stone. Jump to each higher stone and press Act at the gauge on top.','Gunakan pegangan akar di kiri atau lompat ke batu pertama. Lompat ke tiap batu yang lebih tinggi, lalu tekan Aksi di pengukur air.'],
    ['Go past the stones toward the far bank and interact with the drain entrance.','Lewati batu menuju tepi seberang dan gunakan pintu drainase.'],
  ],[
    ['ASH stands to the right of the entrance near the equipment bays.','ASH berdiri di kanan pintu masuk dekat area peralatan.'],
    ['Stay along the left side of the patrol route. The stasis bus is the console left of center. Use its Pulse action.','Tetap di sisi kiri jalur patroli. Panel stasis ada di kiri tengah ruangan. Gunakan aksi Daya.'],
    ['Go around the glass pods and use the console at the back of the vault.','Kelilingi kapsul kaca, lalu gunakan panel di belakang ruang penyimpanan.'],
  ],[
    ['ECHO is the green-eyed robot on the left of the entry lane.','ECHO adalah robot bermata hijau di kiri jalur masuk.'],
    ['Turn right and power the console before the platforms. This gives your jumps more reach.','Belok kanan dan nyalakan panel di depan platform agar lompatanmu lebih tinggi dan jauh.'],
    ['Jump onto the low platform left of center, then sprint and jump toward the taller platform. Use the memory console on top.','Lompat ke platform rendah di kiri tengah. Lalu lari dan lompat ke platform yang lebih tinggi. Gunakan panel memori di atasnya.'],
    ['Drop down on the far side and use the console under the network exit sign.','Turun di sisi seberang dan gunakan panel di bawah tanda keluar jaringan.'],
  ],[
    ['Walk left from the entrance to the origin console, ahead of the glass pods.','Dari pintu masuk, berjalan ke kiri menuju panel asal-usul di depan kapsul kaca.'],
    ['You need three scrap. Spare plates lie to the right near the entrance. Take them to the fabricator on the right and press Build.','Kamu perlu 3 komponen. Pelat cadangan ada di kanan dekat pintu masuk. Bawa ke mesin perakit di kanan dan tekan Rakit.'],
    ['Once the shelter appears, go around the pods and use the lift console at the rear wall.','Setelah pos terpasang, kelilingi kapsul dan gunakan panel lift di dinding belakang.'],
  ],[
    ['Return to PIP beside the striped service lane near the workshop entrance.','Temui PIP lagi di jalur servis bergaris dekat pintu masuk bengkel.'],
    ['Find the network console before the service hatch. Select whether the units stay connected or choose separate paths.','Cari panel jaringan sebelum pintu servis. Pilih apakah para robot tetap terhubung atau menempuh jalan masing-masing.'],
  ],
];
for(const notes of pairs)for(const [english,indonesian] of notes)id[english]=indonesian;
export const missionNotes=pairs.map(notes=>notes.map(([english])=>english));

export function translator(value:string,language:'id'|'en'):string {
  if(language==='en')return errors[value]??value;
  if(Object.hasOwn(v5Indonesian,value))return v5Indonesian[value];
  if(Object.hasOwn(storyIndonesian,value))return storyIndonesian[value];
  if(Object.hasOwn(id,value))return id[value];
  if(value.startsWith('Recovered · '))return 'Diambil · '+translator(value.slice(12),language);
  if(value.startsWith('Signal sent · '))return 'Isyarat dikirim · '+translator(value.slice(14),language);
  if(value.startsWith('Room code: '))return 'Kode ruang: '+value.slice(11);
  if(value.startsWith('Room '))return 'Ruang '+value.slice(5).replace(' · The expedition keeps running.',' · Ekspedisi masih berjalan.');
  if(value.startsWith('Archive logs '))return 'Catatan arsip '+value.slice(13);
  if(value.endsWith(' SCRAP'))return value.replace(' SCRAP',' KOMPONEN');
  if(value.endsWith(' UPGRADES'))return value.replace(' UPGRADES',' PENINGKATAN');
  if(value.endsWith(' activated.'))return translator(value.slice(0,-11),language)+' diaktifkan.';
  if(value.startsWith('Returning to '))return 'Kembali ke '+translator(value.slice(13,-1),language)+'.';
  if(value.startsWith('Travel to '))return 'Pergi ke '+translator(value.slice(10),language);
  if(value.startsWith('Gate '))return 'Gerbang '+value.slice(5);
  if(value.startsWith('Finish · '))return value.replace('Finish','Finis').replace('record time','rekor waktu');
  if(value.endsWith(' floor plan'))return 'Denah '+translator(value.slice(0,-11),language);
  return value;
}
const sourceText=new WeakMap<Node,string>();
const sourceAttributes=new WeakMap<Element,Map<string,string>>();
export function translateTree(root:HTMLElement,tr:(value:string)=>string,attributesOnly=false){
  if(!attributesOnly){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const original=sourceText.get(node)??node.nodeValue??'';
      sourceText.set(node,original);
      const copy=original.trim();
      if(copy)node.nodeValue=original.replace(copy,()=>tr(copy));
    }
  }
  for(const element of [root,...root.querySelectorAll('[aria-label],[title]')]){
    const attrs=sourceAttributes.get(element)??new Map();
    sourceAttributes.set(element,attrs);
    for(const name of ['aria-label','title']){
      const attr=attrs.get(name)??element.getAttribute(name);
      if(attr){attrs.set(name,attr);element.setAttribute(name,tr(attr));}
    }
  }
}
