# Kırmataş Operasyon ve Şoför Panelleri

React, TypeScript, Vite, React Router ve Leaflet ile hazırlanmış ofis ve mobil şoför arayüzleri.

## Windows'ta çalıştırma

Node.js 22.22.0 veya üzeri ile proje klasöründe PowerShell açın. 

```powershell
npm.cmd ci
npm.cmd run dev
```

Terminalde **Local** yanında görünen adresi açın. Üretim derlemesi için `npm.cmd run build`, kod kontrolü için `npm.cmd run lint` kullanın.

## Deneme akışı

1. **Yeni Talep** ekranında müşteri ve beton sınıfı seçin. Miktar ve teslim zamanını girin. Adres önerilerinden konum seçin veya adresi elle yazıp haritada işaretleyin. Araçlar sadece müsait, aktif ve bağlı şoförü uygun olan kayıtlardan seçilir. Önizlemeyi onaylayın.
2. **Talepler** ekranında kaydı açın. Bilgileri düzenleyin, miktarı gerekçeyle güncelleyin, seçilen mikserin kapasitesine kadar sefer planlayın veya başlamamış görevde araç değiştirin. Sefer miktarı planlanmamış bakiyeyi aşarsa talep toplamını gerekçeyle onaylayarak artırın. İptalde gerekçe zorunludur. Başlamamış görevler iptal edilir. Fiziksel olarak başlamış görevler ve teslimat geçmişi korunur.
3. Dolum örneği için **TR-2026-0414** kaydını açın. **42 DEF 456 · Tesiste** bölümünde planlanan miktarı aşmadan dolum kaydedin.
4. **Müşteriler**, **Araçlar** ve **Şoförler** ekranlarında kayıtları yönetin. Şoför ve araç eşleşmesini iki ekrandan da değiştirebilirsiniz. Aktif görevdeki atamalar kilitlidir. Şoförü silince bağlı araç boşa çıkar.
5. **Arızalar** ekranından arıza bildirin. Örnek **42 KRM 06** onarımını onaylayabilir veya gerekçeyle reddedebilirsiniz. Ofis tarafından bildirilen arızayı **Onarıldı · Arızayı Kapat** ile kapatın. Açık arızalı araç atamaya kapatılır. Onarım onayı araçtaki aktif görevi kapatmaz.

## Şoför panelini deneme

1. Operasyon sayfasının üstündeki **Şoför Paneli** bağlantısına tıklayın veya `/sofor` adresini açın. Deneme şoförü seçicisinden Mehmet Kaya’yı seçip **TR-2026-0413** görevini açın. **Tesisteyim** düğmesine basın.
2. **Operasyon Paneli** bağlantısıyla dönün, aynı talebi açın ve **42 ABC 123 · Tesiste** görevinde dolumu kaydedin. Aynı sekmede şoför paneline dönüp çıkış, varış, teslimat, dönüş ve kapanış adımlarını izleyin. Teslim edilen miktar ofis özeti ve sevkiyat tablosuna yansır.
3. Pompa akışı için **Mikser ve Pompa** hizmetiyle talep açıp müsait bir pompa atayın. Atanan şoförde çıkış, varış, hizmet başlangıcı, bitiş ve dönüş işlemlerini deneyin.
4. Şoförde **Profil → Arıza ve Onarım** üzerinden arıza ve onarım bildirimi gönderin. Operasyon panelinin **Arızalar** ekranında onayı verin veya gerekçeyle reddedin. Onaylanan arıza kesintiye uğramış bir görevi otomatik kapatmaz.

## Deneme verisi ve entegrasyon

- Kayıtlar bu tarayıcının yerel depolamasında saklanır. Aynı adreste yenileme sonrası korunur. Deneme akışını tek sekmede çalıştırın. İlk verilere dönmek için tarayıcıda bu siteye ait yerel verileri temizleyin.
- Harita zemini OpenStreetMap ağ bağlantısı gerektirir. Teslimat koordinatları elle de girilebilir. Deneme panelinde gün ve geçmiş etiketleri için İstanbul saat dilimi kullanılır.
- Adres önerileri için Photon kullanılır ve Türkiye sonuçlarında Konya çevresine öncelik verilir. İsteğe bağlı olarak `VITE_ADDRESS_SEARCH_URL` ile Photon uyumlu adres arama uç noktası tanımlanabilir.
- Bu sürümde iş verileri için API bağlantısı ve gerçek oturum açma yoktur. `docs/openapi.yaml`, `docs/BUSINESS_RULES.md`, `docs/FRONTEND_GUIDE.md` ve `docs/mock-data.json` entegrasyon referanslarıdır. Tarayıcıdaki deneme kayıtları bağımsız, tutarlı bir senaryo oluşturmak için hazırlanmıştır.
- Ofis ve şoför ekranları aynı tarayıcıdaki görev ve arıza kayıtlarını kullanır. Deneme şoförü seçicisi, cihazlar arası senkronizasyon ve gerçek yetkilendirme için backend entegrasyonu beklendiği sürece yerel denemeye yöneliktir.
- Canlı GPS, bildirimler, ileri tarihli araç rezervasyonu ve kesintiden sonra yüklü betonun fiziksel kapanışı için API ve iş kuralları gerekir.
