# Mentör değerlendirmesi (31.12.2026)

**Amaç:** Mentörün onayını veya kararını bekleyen FoodLoop maddeleri.

Bu dosya karar kaydı değildir. Mentör tarafından onaylanan veya karara bağlanan maddeler toplantı sonrasında ilgili gereksinim, backlog ve karar kayıtlarına işlenir. 
Yeni karar gerektiren konular [decisions.md](./decisions.md) dosyasına bir sonraki kullanılabilir DR numarasıyla eklenir. Buradaki yanıtlar kayıtlara işlenene kadar onaylanmış gereksinim veya kesinleşmiş teknik karar sayılmaz.

Okuma sırası: bu PR, ardından [#11](https://github.com/suedaculfa/FoodLoop/pull/11),
[#12](https://github.com/suedaculfa/FoodLoop/pull/12) ve [#13](https://github.com/suedaculfa/FoodLoop/pull/13).

## Nasıl yanıtlanır

* **Onay bekleyenler:** "Mentör yanıtı" satırına "Onaylıyorum" veya "Değişiklik istiyorum" yazmanız yeterli.
* **Kararlar:** "Mentör kararı" satırına seçtiğiniz harfi yazın. Seçenekler uymuyorsa "Diğer" yazıp notunuzu ekleyin.

## Onay bekleyenler

Bunlar proje sahibinin kararıyla ilerleyen, mentör onayı olmayan maddelerdir.

1. **DR-34, Donor yetki matrisi:** Mevcut koddaki yetkiler olduğu gibi kabul edildi. Ayrıntı: [decisions.md](./decisions.md).

   **Mentör yanıtı:**

2. **BL-FE-02, tasarım temeli ve AppShell:** Sıralamada öne alındı. Ayrıntı: [backlog.md](./backlog.md).

   **Mentör yanıtı:**

3. **BL-FE-03, Recipient rezervasyon ekranı:** Sıralamada öne alındı. Ayrıntı: [#13](https://github.com/suedaculfa/FoodLoop/pull/13).

   **Mentör yanıtı:**

4. **BL-TEST-03 kapsamı:** "Load more" testleri BL-FR-08'e, Admin kullanıcı seçimi testleri BL-FR-09'a, DR-38 sınır testi BL-TEST-04'e ayrıldı. Ayrıntı: [#11](https://github.com/suedaculfa/FoodLoop/pull/11).

   **Mentör yanıtı:**

## Karar verilmesi gerekenler

### 1. BL-FR-05: Tekrar rezervasyon

Aynı alıcının aynı ilanda birden fazla aktif rezervasyonu varsa hangisi düzenlenecek? DR-28, veritabanına tekillik kısıtı eklemeden tekrar denemeyi düzenlemeye yönlendirir; birden fazla aktif kayıt varsa hangisinin açılacağını belirtmez. Ayrıntı: [backlog.md](./backlog.md).

* **A:** En son oluşturulan rezervasyon açılır.
* **B:** Alım saati en yakın olan rezervasyon açılır.
* **C:** Aktif rezervasyonlar listelenir, alıcı seçer.

Birden fazla aktif rezervasyona hiç izin verilmemesi isteniyorsa "Diğer" yazın; bu, DR-28'de değişiklik gerektirir.

**Mentör kararı:**

### 2. DR-26: Bildirim kanalı

DR-26 gereği bildirim, ilanın saati değiştiğinde etkilenen her alıcıya gider. Hangi kanalla gönderilecek? İlgili iptal kuralı: FR-REC-03.

* **A:** Yalnızca uygulama içi uyarı.
* **B:** Yalnızca e-posta. Onaylı altyapıda olmayan bir e-posta servisi gerekir.
* **C:** Uygulama içi uyarı ve e-posta. Aynı e-posta servisi gerekir.

**Mentör kararı:**

### 3. BL-API-02: Konum araması

Arama, Türkçe karakter ve aksan farkını yok saymalı mı? Örneğin "Kadikoy"
araması "Kadıköy" ilanlarını getirmeli mi? Ayrıntı: [#12 dalındaki backlog](https://github.com/suedaculfa/FoodLoop/blob/feature/bl-fr-08-recipient-listings/docs/backlog.md).

* **A:** Evet, fark yok sayılır.
* **B:** Hayır, mevcut davranış korunur.

A seçilirse teknik yöntem (aksana duyarsız collation veya normalize edilmiş
arama kolonu) ayrıca belirlenir; noktalı ve noktasız "i" test edilir.

**Mentör kararı:**

### 4. BL-FE-04: İlan fotoğrafı

Gerçek ilan fotoğrafı yükleme MVP kapsamına girecek mi? Ayrıntı: [#13 dalındaki backlog](https://github.com/suedaculfa/FoodLoop/blob/feature/recipient-reservations/docs/backlog.md).

* **A:** MVP'ye girer. Yeni bir Azure depolama kaynağı, depolama maliyeti ve yükleme, doğrulama, güvenlik ve erişim işleri eklenir.
* **B:** Post-MVP'ye ertelenir, kategori bantları kalır.
* **C:** Yükleme yapılmaz; kaynağı ve lisansı doğrulanmış sabit kategori görselleri kullanılır.

**Mentör kararı:**

### 5. FR-AI-REC-07: Öneriden rezervasyona geçiş

Bu madde MVP kapsamındaki Recipient AI'ya aittir (DR-16) ve kısmen onaylıdır; ertelenen Donor AI kapsamında değildir. Alıcı bir öneriyi seçince ne olacak? Her iki seçenekte de normal rezervasyon kuralları geçerlidir.

* **A:** Mevcut rezervasyon penceresi doğrudan açılır.
* **B:** Normal listedeki ilana gidilir, alıcı rezervasyonu oradan başlatır.

**Mentör kararı:**

### 6. BL-CORE-01: Sıralama istisnası

İstisna yalnızca BL-CORE-01 içindir: BL-TEST-02 sonrasında yerel geliştirme ve yerel SQL Server testleri, dev deployment tamamlanmadan yapılabilir mi? Ayrıntı: [ADR-001](./adr/ADR-001-dev-deployment-topology.md).

* **A:** İstisna onaylanır; BL-CORE-01 yine deployment doğrulamasından sonra kapatılır.
* **B:** ADR-001 sırası korunur: önce dev deployment yapılır.

**Mentör kararı:**

### 7. AI sağlayıcısı

Recipient AI için hangi sağlayıcı kullanılacak? Bu karar yalnızca sağlayıcıyı kapsar; model, kota doğrulandıktan sonra ayrıca seçilir. Aşağıdaki nota bakınız.

* **A:** Azure OpenAI. Onaylı altyapıya yeni bir kaynak eklenir.
* **B:** Mevcut Gemini entegrasyonu korunur.
* **C:** Kota ve model uygunluğu doğrulanana kadar Gemini kalır, sonra yeniden karar verilir.

**Mentör kararı:**

## AI sağlayıcısı notu

Azure OpenAI seçeneği bir mimari değişikliktir ve yeni bir DR gerektirir.

* Kullanım token bazında ücretlendirilir ve Azure for Students kredisinden düşer.
* Aboneliğimizde model kotası ve bölge uygunluğu henüz doğrulanmadı. [Microsoft kota sayfasına](https://learn.microsoft.com/en-us/azure/foundry/openai/quotas-limits) göre Free tier (Tier 0) abonelikler kota artışı isteyemez.
* Model seçilmedi. gpt-4.1-mini önerilmiyor: [Microsoft emeklilik takviminde](https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule) "Deprecated" durumunda, emeklilik tarihi 14.04.2027.
* DR-14 gereği sağlayıcının veri saklama koşulları yeniden doğrulanmalıdır. DR-36 koşulları aynen geçerlidir.
* Onaylanırsa AI çağrısı tek bir arayüzün arkasına alınır ve anahtar Container Apps secret olarak tutulur.
