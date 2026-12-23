// BATIK DOSYA: NOVA PELAGOS — Bölüm 1: "Sismik Yalan"
// 6 Batık Delil Bölgesi, Adli Raporlar, Kırmızı İp Çıkarım Çiftleri ve Kriz Olayları

export const BUILDING_TYPES = {
  hub: {
    id: 'hub',
    name: 'Merkez Kubbe',
    short: 'Merkez',
    desc: 'Koloninin komuta ve yaşam çekirdeği. ROV dronlarını ve ana sonar dizisini barındırır.',
    cost: 0,
    power: 15,
    o2: 12,
    crew: 8,
    income: 10,
    radius: 6.5,
    color: 0x38bdf8,
    buildable: false
  },
  geothermal: {
    id: 'geothermal',
    name: 'Jeotermal Türbin',
    short: 'Enerji',
    desc: 'Hidrotermal bacalardan yüksek voltajlı enerji üretir. Turuncu lav yarıklarının yanına kurulursa +%60 verim sağlar.',
    cost: 60,
    power: 28,
    o2: -2,
    crew: 0,
    income: 0,
    radius: 4.0,
    color: 0xf97316,
    buildable: true,
    hotkey: '1'
  },
  o2: {
    id: 'o2',
    name: 'Elektroliz O2 Ünitesi',
    short: 'Oksijen',
    desc: 'Deniz suyunu ayrıştırarak koloniye yüksek basınçlı oksijen sağlar.',
    cost: 55,
    power: -10,
    o2: 24,
    crew: 0,
    income: 0,
    radius: 3.8,
    color: 0x22d3ee,
    buildable: true,
    hotkey: '2'
  },
  habitat: {
    id: 'habitat',
    name: 'Yaşam Kapsülü',
    short: 'Yaşam',
    desc: 'Mühendis ve arkeologları barındırır. Kredi gelirini artırır ve derin kazı ekibi sağlar.',
    cost: 80,
    power: -12,
    o2: -10,
    crew: 12,
    income: 18,
    radius: 4.6,
    color: 0xfbbf24,
    buildable: true,
    hotkey: '3'
  },
  excavator: {
    id: 'excavator',
    name: 'Kazı & Arkeoloji Kulesi',
    short: 'Kazı',
    desc: 'Sonar ile tespit edilen batık enkazların yakınına kurulur. ROV dronlarıyla fiziksel delilleri yüzeye çıkarır.',
    cost: 95,
    power: -14,
    o2: -6,
    crew: 0,
    income: 4,
    radius: 4.2,
    color: 0xa855f7,
    buildable: true,
    hotkey: '4'
  },
  sonar: {
    id: 'sonar',
    name: 'Derin Sonar Kulesi',
    short: 'Sonar',
    desc: 'Sonar tarama menzilini genişletir, uzak batık bölgelerdeki gömülü delilleri görünür kılar.',
    cost: 75,
    power: -10,
    o2: -2,
    crew: 0,
    income: 0,
    radius: 3.5,
    color: 0x10b981,
    buildable: true,
    hotkey: '5'
  }
};

export const EVIDENCE_SITES = [
  {
    id: 'ev_seismograph',
    code: 'DELİL-01',
    title: 'Saat Kulesi Sismograf Rulosu',
    district: 'Saat Kulesi Meydanı',
    pos: { x: 24, z: -16 },
    depth: '418m',
    excavationTime: 14,
    summary: '14 Ekim 1962 gecesi 02:14:00 kayıtlı kâğıt sismograf. Resmi rapor "7.4 doğal deprem" diyor ancak P-dalgası öncüsü yok.',
    forensicDetail: 'Sismograf iğnesi sıfırdan aniden maksimum genliğe sıçramış. Bu imza tektonik bir depreme değil, 0.3 saniye arayla patlatılan üç ayrı yüksek şiddetli su altı patlayıcısına ait.',
    tag: 'SİSMİK ANOMALİ'
  },
  {
    id: 'ev_valve',
    code: 'DELİL-02',
    title: 'İçten Kesilmiş Baraj Valfi',
    district: 'Eski Liman Barajı',
    pos: { x: -30, z: -22 },
    depth: '426m',
    excavationTime: 16,
    summary: 'Ana deniz duvarının 4 numaralı tahliye vanası. Çelik civatalar dış basınçla kopmamış; içeriden oksijen kaynağıyla kesilmiş.',
    forensicDetail: 'Valf odasının kapısı dışarıdan kilitli değil, içeriden "Bakım Mührü #09" ile açılmış. Valfin üzerindeki seri numarası Liman İdaresi değil, doğrudan Valilik Özel Güvenlik envanterine kayıtlı.',
    tag: 'SABOTAJ İZİ'
  },
  {
    id: 'ev_telegram',
    code: 'DELİL-03',
    title: 'Vali\'nin Şifreli Telgraf Silindiri',
    district: 'Valilik Arşivi',
    pos: { x: -26, z: 28 },
    depth: '434m',
    excavationTime: 18,
    summary: 'Su geçirmez pirinç tüp içinde bulunmuş, felaketten 6 saat önce gönderilmiş şifreli telgraf.',
    forensicDetail: 'Çözülen metin: "KORSAN PROJESİ ONAYLANDI. SİGORTA POLİÇESİ 00:00\'DA YÜRÜRLÜĞE GİRER. TAHLİYE GEMİSİ SADECE A-LİSTESİNİ ALACAK. — V. KARAHAN"',
    tag: 'EMİR ZİNCİRİ'
  },
  {
    id: 'ev_insurance',
    code: 'DELİL-04',
    title: 'Sıra Dışı Deniz Sigortası Poliçesi',
    district: 'Ticaret Borsası Enkazı',
    pos: { x: 32, z: 24 },
    depth: '429m',
    excavationTime: 17,
    summary: 'Nova Pelagos Altyapı Konsorsiyumu\'nun çöküşten sadece 48 saat önce yenilediği 400 milyon dolarlık poliçe.',
    forensicDetail: 'Poliçeye son anda eklenen 14. Madde: "Doğal sismik çöküş halinde tüm borçlar silinir ve tazminat İsviçre\'deki Pelagos Vakfı hesabına aktarılır." Sabotaj kapsam dışı bırakılmış.',
    tag: 'FİNANSAL MOTİF'
  },
  {
    id: 'ev_blackbox',
    code: 'DELİL-05',
    title: 'Baş Mühendis K. Alkan\'ın Ses Makarası',
    district: 'Eski Liman Barajı',
    pos: { x: -42, z: 4 },
    depth: '441m',
    excavationTime: 20,
    summary: 'Baraj kontrol odasından çıkarılan manyetik teyp kaydı. Son 40 saniyesi su baskını sesleriyle kesiliyor.',
    forensicDetail: 'Ses dökümü: "Beni dinleyin! Deprem falan yok! 4 numaralı valfe patlayıcı yerleştirdiler! Vali Karahan tünelleri mühürledi, alarmı kestiler— (şiddetli patlama ve su sesi)"',
    tag: 'TANIK KAYDI'
  },
  {
    id: 'ev_manifest',
    code: 'DELİL-06',
    title: 'Kayıp Tahliye Gemisi Manifestosu',
    district: 'Kuzey İskelesi',
    pos: { x: 4, z: -38 },
    depth: '437m',
    excavationTime: 19,
    summary: '"SS Borealis" gemisinin 13 Ekim 23:30 çıkışlı gizli yolcu ve altın külçe manifestosu.',
    forensicDetail: 'Şehir halkına tahliye emri verilmeden 3 saat önce Vali Karahan, Konsorsiyum üyeleri ve Merkez Bankası rezervleri gizlice limandan ayrılmış. İmzada "Onay: V. Karahan" mührü var.',
    tag: 'KAÇIŞ KANITI',
    chapter: 1
  },
  // === BÖLÜM II: DERİN ÇUKUR (SS BOREALIS ENKAZI) ===
  {
    id: 'ev_logbook',
    code: 'DELİL-07',
    title: 'SS Borealis Kaptan Köşkü Seyir Defteri',
    district: 'Derin Çukur · Borealis Pruvası',
    pos: { x: 14, z: -48 },
    depth: '774m',
    excavationTime: 18,
    summary: 'Kuzey İskelesi açıklarındaki batık yük gemisi SS Borealis\'in kaptan köşkünden çıkarılan su geçirmez seyir defteri.',
    forensicDetail: 'Son kayıt (14 Ekim 01:10): "Kargo ambarındaki gizli misafirimiz sintine vanalarını kilitledi. Gemiyi kendi eliyle batırıyor! Filikayı tek başına indirdi — kod adı: KORAL."',
    tag: 'GEMİ SABOTAJI',
    chapter: 2
  },
  {
    id: 'ev_fakegold',
    code: 'DELİL-08',
    title: 'Kurşun Dolu Sahte Altın Kasaları',
    district: 'Derin Çukur · Borealis Ambarı',
    pos: { x: -12, z: -50 },
    depth: '782m',
    excavationTime: 19,
    summary: 'Merkez Bankası altın rezervlerini taşıdığı iddia edilen zırhlı kasa enkazı.',
    forensicDetail: 'Külçelerin dış kaplaması ince altın varak, içi tamamen kurşun! Gerçek altınlar gemi batırılmadan önce başka bir denizaltıya aktarılmış; batık enkaz sadece iz kaybettirmek için kullanılmış.',
    tag: 'SAHTE REZERV',
    chapter: 2
  },
  {
    id: 'ev_seal',
    code: 'DELİL-09',
    title: 'Pelagos Vakfı İsviçre Şifre Mührü',
    district: 'Derin Çukur · Kanyon Tabanı',
    pos: { x: 36, z: -44 },
    depth: '795m',
    excavationTime: 20,
    summary: 'Kanyon dibinde bulunmuş, Ajan M. Koral\'ın parmak izini taşıyan şifreli banka aktarım mührü.',
    forensicDetail: 'Mühürdeki hesap numarası İsviçre Pelagos Vakfı\'na ait. İmza bloğunda iki isim var: "V. Karahan (Eski Vali)" ve "M. Koral (Yüzey Müfettişi — Operasyon Şefi)".',
    tag: 'NİHAİ KANIT',
    chapter: 2
  }
];

export const DEDUCTIONS = [
  {
    id: 'ded_sabotage',
    chapter: 1,
    pair: ['ev_seismograph', 'ev_valve'],
    title: 'Çıkarım I: Kontrollü Patlatma',
    conclusion: 'Nova Pelagos bir depremle batmadı. Baraj valfleri içeriden kesildi ve üç eşzamanlı patlayıcıyla "deprem süsü" verilerek şehir kasıtlı olarak sulara gömüldü.',
    rewardCredits: 120
  },
  {
    id: 'ded_motive',
    chapter: 1,
    pair: ['ev_telegram', 'ev_insurance'],
    title: 'Çıkarım II: 400 Milyon Dolarlık Sigorta Kumpası',
    conclusion: 'İflasın eşiğindeki Konsorsiyum ve Vali Karahan, borçları silip 400 milyon dolarlık tazminatı almak için felaketin "doğal deprem" olarak kayıtlara geçmesini planladı.',
    rewardCredits: 140
  },
  {
    id: 'ded_coverup',
    chapter: 1,
    pair: ['ev_blackbox', 'ev_manifest'],
    title: 'Çıkarım III: Kasıtlı İhanet ve Kaçış',
    conclusion: 'Baş Mühendis Alkan sabotajı fark edip alarm vermek istediğinde tüneller mühürlendi; o sırada Vali ve seçkinler rezervlerle birlikte SS Borealis gemisiyle çoktan kaçmıştı.',
    rewardCredits: 160
  },
  {
    id: 'ded_borealis_scuttled',
    chapter: 2,
    pair: ['ev_logbook', 'ev_fakegold'],
    title: 'Çıkarım IV: Hayalet Kargo ve Kasıtlı Batırma',
    conclusion: 'SS Borealis fırtınada batmadı; gerçek altınlar denizde aktarıldıktan sonra içi kurşun dolu sahte kasalarla birlikte tanık bırakmamak için bilerek batırıldı.',
    rewardCredits: 180
  },
  {
    id: 'ded_mastermind',
    chapter: 2,
    pair: ['ev_logbook', 'ev_seal'],
    title: 'Çıkarım V: İçerideki Köstebek — Ajan Koral',
    conclusion: 'Yüzeyden koloniyi denetlemeye gönderilen Müfettiş M. Koral, aslında 1962 gecesi SS Borealis\'i batıran ve Pelagos Vakfı adına altınları kaçıran operasyon şefidir!',
    rewardCredits: 220
  }
];

export const SUSPECTS = [
  {
    id: 'sus_selim',
    chapter: 1,
    name: 'Kaptan Selim D.',
    role: 'Emekli Liman Kılavuzu',
    avatar: '⚓',
    statement: '"13 Ekim gecesi limanda tek bir gemi bile hareket etmedi Müfettiş. O gece fener kulesi elektrik arızasından kapandı, sonra da o lanet deprem şehri yuttu. Benim saklayacak hiçbir şeyim yok."',
    contradictIds: ['ev_manifest', 'ev_seismograph'],
    hintText: 'Kaptan Selim\'in "hiçbir gemi çıkmadı" veya "doğal deprem" yalanını DELİL-06 (Manifesto) ya da DELİL-01 (Sismograf) ile çürütün.',
    confession: '"Tamam, dur! Söyleyeceğim... 23:00\'te Valilikten iki silahlı adam gelip bana bir kese altın verdi ve feneri kapatmamı emretti. SS Borealis karanlıkta Kuzey İskelesi\'nden süzülüp Derin Çukur yönüne gitti!"',
    rewardCredits: 80
  },
  {
    id: 'sus_leyla',
    chapter: 1,
    name: 'Dr. Leyla V.',
    role: 'Eski Konsorsiyum Jeoloğu',
    avatar: '🔬',
    statement: '"Sismograf raporunu bizzat imzaladım, çünkü o gece gerçekten 7.4\'lük bir tektonik kırılma oldu! Barajda sabotaj falan yoktu, Konsorsiyum\'un bu felaketten tek kuruş çıkarı olmadı."',
    contradictIds: ['ev_insurance', 'ev_blackbox', 'ev_valve'],
    hintText: 'Dr. Leyla\'nın "Konsorsiyum\'un çıkarı yoktu / sabotaj yoktu" iddiasını DELİL-04 (Sigorta), DELİL-05 (Ses Makarası) veya DELİL-02 (Baraj Valfi) ile çürütün.',
    confession: '"Ailemi tehdit ettiler! 400 milyonluk poliçe için raporu \'doğal deprem\' diye imzalamaya zorlandım. Ama unutma Müfettiş: yüzeyden sana gelen Müfettiş Koral\'a sakın güvenme... O gece gemideydi!"',
    rewardCredits: 95
  },
  {
    id: 'sus_koral',
    chapter: 2,
    name: 'Ajan M. Koral',
    role: 'Yüzey Denizcilik Müfettişi',
    avatar: '🕵️',
    statement: '"Derin Çukur kazısını derhal durdurun! SS Borealis sadece talihsiz bir kaza sonucu battı ve ambarındaki altınlar okyanus dibinde kayboldu. Pelagos Vakfı ile hiçbir bağım yok!"',
    contradictIds: ['ev_seal', 'ev_logbook', 'ev_fakegold'],
    hintText: 'Ajan Koral\'ın yalanını Bölüm II delillerinden biriyle (DELİL-07 Seyir Defteri, DELİL-08 Sahte Altın veya DELİL-09 İsviçre Mührü) yüzüne vurun!',
    confession: '"Lanet olsun... O mührü kanyon dibinden nasıl çıkardın?! Evet, Borealis\'i ben batırdım! Ama tek başıma değilim — yüzeydeki tüm konsey bu altından pay aldı. Bu dosyayı yayınlarsan hepimiz batarız!"',
    rewardCredits: 150
  }
];

export const CRISIS_EVENTS = [
  {
    id: 'ev_pressure_surge',
    title: 'ABİSAL BASINÇ DALGASI',
    tag: 'KRİZ UYARISI',
    body: '420 metre derinlikte ani bir termoklin kayması kubbe contalarını zorluyor. Hızlı karar vermezseniz gövde bütünlüğü düşecek.',
    choices: [
      {
        label: 'Acil Yedek Güçle Contaları Mühürle (-45 Kredi, Gövde +%10)',
        effect: { credits: -45, hull: 10, o2: 0 },
        log: 'Hidrolik contalar güçlendirildi. Gövde bütünlüğü sabitlendi.'
      },
      {
        label: 'Oksijen Basıncını Dengeleyerek Dayan (-15 O2, Gövde -%6)',
        effect: { credits: 0, hull: -6, o2: -15 },
        log: 'Basınç oksijen rezervinden dengelendi; küçük sızıntılar oluştu.'
      }
    ]
  },
  {
    id: 'ev_mystery_signal',
    title: 'TANIMSIZ HİDROFON SİNYALİ',
    tag: 'GİZEMLİ TEMAS',
    body: 'Valilik Arşivi enkazından şifreli bir mors sinyali geldi: "KAZIYI DURDUR. YÜZEYDEKİLER İZLİYOR." Mürettebat tedirgin.',
    choices: [
      {
        label: 'Sinyali Kaydet ve Kazıya Devam Et (+50 Kredi fon, Gövde -%5)',
        effect: { credits: 50, hull: -5, o2: 0 },
        log: 'Sinyal şifre ekibine aktarıldı. Yüzeydeki gizli sponsor araştırma fonu gönderdi.'
      },
      {
        label: 'Sonar Sessizliğine Geç (Güvenli, -30 Kredi)',
        effect: { credits: -30, hull: 5, o2: 5 },
        log: 'Koloni 2 saat sessiz moda geçti; mürettebat morali ve gövde kontrolü toparlandı.'
      }
    ]
  },
  {
    id: 'ev_hydro_vent',
    title: 'HİDROTERMAL BACA PATLAMASI',
    tag: 'JEOLOJİK OLAY',
    body: 'Sıcak su yarıklarından biri yüksek basınçlı mineral bulutu püskürttü. Türbinler aşırı yüklenebilir ama nadir maden toplanabilir.',
    choices: [
      {
        label: 'ROV Dronlarıyla Nadir Mineral Topla (+85 Kredi, Gövde -%8)',
        effect: { credits: 85, hull: -8, o2: 0 },
        log: 'ROV ekibi yüksek saflıkta hidrotermal cevher çıkardı!'
      },
      {
        label: 'Türbinleri Korumaya Al (Gövde +%6, +10 O2)',
        effect: { credits: 0, hull: 6, o2: 10 },
        log: 'Kalkan vanaları kapatıldı; sistem hasarsız atlattı.'
      }
    ]
  }
];
