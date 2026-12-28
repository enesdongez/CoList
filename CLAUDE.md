# CoList — Proje Rehberi

Aile ve gruplar için ortak liste ve harcama takibi uygulaması. Arayüz dili Türkçe.

> **Bu dosyayı güncel tut.** Yeni özellik, yeni komut, sürüm değişikliği, alınan bir karar
> veya uğraştıran bir hata olduğunda aynı işin içinde ilgili bölümü güncelle ve en alttaki
> günlüğe bir satır ekle. Eskiyen bilgiyi sil. Koddan zaten anlaşılan ayrıntıları yazma.

## Genel yapı

İki ayrı uygulama var, kodları ayrı ama aynı Firebase projesini kullanıyorlar.

| | Web | Mobil |
|---|---|---|
| Klasör | kök dizin, `src/` | `mobile/` |
| Teknoloji | React 19, Vite 8, Tailwind 4 | Expo SDK 58, React Native 0.88, Expo Router |
| Firebase ayarı | `firebase-applet-config.json` | `mobile/firebaseConfig.json` |

`lib/api.ts`, `lib/constants.ts` ve `types/models.ts` iki tarafta da ayrı kopya olarak durur.
Ortak bir davranış değişecekse **ikisini de** değiştir.

## Çalıştırma

**Web** (http://localhost:3000)

```powershell
npm install
npm run dev                # aynı ağdaki cihazlara da açar
npx vite --port=3000       # sadece bu bilgisayar
npm run lint               # tip kontrolü
```

**Mobil (Android)** — JDK 17 ve Android SDK gerekir. Yeni Java sürümleri yerine 17 kullan.

```powershell
$env:JAVA_HOME = "$env:USERPROFILE\.jdks\temurin-17"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"

# Play Store'lu emülatörü aç
& "$env:ANDROID_HOME\emulator\emulator.exe" -avd CoList_Play

cd mobile
npm install
npx expo run:android       # geliştirme sürümü; android/ klasörü yoksa üretir
npm run typecheck
```

**iPhone (Expo Go)** — Xcode gerekmez. Telefon ve bilgisayar aynı Wi-Fi'da olmalı.

```bash
cd mobile
npm install
npx expo start --go        # çıkan QR kodu iPhone kamerasıyla okut
```

- Google girişi iPhone'da tarayıcı penceresiyle çalışır, Expo Go'da da açılır. `mobile/firebaseConfig.json` içinde `iosOAuthClientId` dolu olmalı.
- App Store'daki Expo Go tek bir SDK sürümünü açar. SDK'yı yükseltmeden önce hangi sürümü desteklediğine bak.

**App Store / TestFlight** — Bulutta (EAS) derlenir, Xcode gerekmez. Ayarlar `mobile/eas.json` içinde.

```bash
cd mobile
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

**Google Play (AAB)** — Yine EAS'ta derlenir. Komutları `mobile` içinde çalıştır, kökte çalışırsa yanlış bir EAS projesi açar.

```powershell
cd mobile
npx eas-cli@latest build --platform android --profile production
```

**Bağımsız APK** (Metro gerekmez, kod değişince yeniden derlenir)

```powershell
cd mobile\android          # klasör yoksa önce mobile içinde: npx expo prebuild --platform android
.\gradlew.bat -I ..\scripts\windows-kisa-yol.gradle :app:assembleRelease -PreactNativeArchitectures=x86_64
```

- Çıktı: `mobile/android/app/build/outputs/apk/release/app-release.apk`
- `x86_64` emülatör içindir. Gerçek telefon için `arm64-v8a` kullan.

## Neyi nerede değiştiririm? (mobil, `mobile/` altında)

| Konu | Dosya |
|---|---|
| Ekranlar | `app/(auth)/`, `app/(tabs)/` |
| Hangi ekranın açılacağı (giriş, onay, profil) | `app/_layout.tsx` |
| Alt menü ve + düğmesi | `app/(tabs)/_layout.tsx` |
| Liste oluşturma ve ikon seçme | `components/CreateListModal.tsx` |
| Grup oluşturma, davet | `components/GroupModals.tsx` |
| Madde ayrıntısı ve notlar | `components/ItemDetailModal.tsx` |
| Canlı veri ve ortak durum (`useApp()`) | `context/AppContext.tsx` |
| Veritabanına yazma ve silme | `lib/api.ts` |
| Hesap silme | `lib/deleteAccount.ts` |
| Bildirme ve engelleme | `lib/moderation.ts`, `components/ReportModal.tsx` |
| Uygunsuz kelime filtresi | `lib/contentFilter.ts` (web'deki kopyasıyla aynı kalmalı) |
| Google ile giriş | `lib/googleAuth.ts` |
| Apple ile giriş | `lib/appleAuth.ts` |
| Uygulama ikonu ve açılış ekranı | `assets/`, `app.json` |
| Kategoriler, sınırlar, ikon seçenekleri | `lib/constants.ts` |
| Renkler | `lib/theme.ts` |
| Hata mesajları | `lib/firestoreError.ts` |

**Yeni ikon eklemek:** `lib/constants.ts` içindeki `LIST_ICON_OPTIONS`'a adını, `components/ListIcon.tsx`'e
çizimini ekle. Web'de de aynısını yap, yoksa web varsayılan liste ikonunu gösterir.

## Veritabanı (Firestore)

```
users/{uid}                    profil (sadece sahibi okur)
  memberships/{groupId}        kullanıcının grupları ve davetleri
  blocks/{uid}                 kullanıcının engellediği kişiler
reports/{id}                   bildirimler (uygulamadan okunamaz, Firebase Console'dan bakılır)
usernames/{kullanici_adi}      kullanıcı adıyla arama
groups/{groupId}
  members/{uid}
  lists/{listId}
  items/{itemId}               hangi listeye ait olduğu listId alanında
    notes/{noteId}
  expenses/{expenseId}
```

- Veritabanı adı iki ayar dosyasında da `firestoreDatabaseId` alanındadır ve aynı olmalıdır. Yedekleme yok, silinen veritabanı geri gelmez.
- Erişim kuralları `firestore.rules` dosyasında. Dosyayı değiştirmek yetmez, Firebase'e ayrıca yüklenmesi gerekir.
- Yeni alan eklerken kurallardaki `hasOnly([...])` listesini de güncelle, yoksa kayıt reddedilir.

## Firebase ve giriş ayarları

- iOS ve Android uygulama kimliği: `com.enesdongez.colist` (kalıcı karar). Firebase kayıtları buna bağlı.
- Google girişi için APK'yı imzalayan anahtarın SHA-1'i Firebase'de kayıtlı olmalı.
- Web'de Google girişi için `localhost`, Authentication → Settings → Authorized domains listesinde olmalı.
- E-posta/şifre girişi, Authentication → Sign-in method altında açık olmalı.
- Gizlilik ve destek sayfaları `hosting/` klasöründe, adresi https://colist-enesdongez.web.app. Değişince `npx firebase-tools deploy --only hosting` ile yayınla.
- `google-services.json` gerekmiyor, uygulama Firebase JS SDK kullanıyor.

## Kurallar ve kararlar

- **Hazır liste yok (mobil):** Kullanıcı listelerini adını ve ikonunu seçerek kendisi oluşturur.
- **Türkçe metin:** Arama ve karşılaştırmada `toLowerCase()` yerine `foldTurkish()` kullan (İ/I sorunu).
- **Kullanıcı adı** sadece `a-z 0-9 _` içerir. Türkçe harfler `normalizeUsername()` ile çevrilir (ayşe → ayse).
- **`onSnapshot` hata fonksiyonunda hata fırlatma**, uygulama kapanır. Mobilde `logFirestoreListenerError` kullan.
  Ekrandan çağrılan `lib/api.ts` işlemleri ise `handleFirestoreError` ile fırlatır, ekran yakalayıp gösterir.
- **Sunucu onayını bekle:** Yeni üyelik, sunucu onaylamadan aktif sayılmaz. Yoksa grup verisi izin hatası verir.
- **Hesap silme:** Ortak kayıtlar kalır, ad yerine "Silinmiş kullanıcı" yazar. Tek kişilik grup tamamen silinir. Bu ad `firestore.rules` içinde de geçer.
- **Bildirme ve engelleme:** Engelleyen kişiye davet göndermeyi `firestore.rules` engeller. Engellenen kişinin maddeleri ve notları gizlenir, harcamaları toplam bozulmasın diye görünür.
- **Bildirimleri takip et:** Uyarı gelmez. Firebase Console'da `reports` koleksiyonuna her gün bak, kötüye kullananı Authentication sekmesinden devre dışı bırak.
- **İç içe pencere:** Açık bir `Modal` üstüne ikinci pencere açılacaksa onu birincinin içine yerleştir, yoksa iOS'ta görünmez.
- **iPad desteği kapalı:** İlk sürüm yalnızca iPhone için (`supportsTablet: false`). Destekli yayınlanırsa sonradan kaldırılamaz.
- **Klavye:** İçinde yazı alanı olan alttan açılır pencerelerde `components/KeyboardSheet.tsx` kullan. Pencere stilinde `flexShrink: 1`, formda `ScrollView` olmalı.
- **Tam ekran formlar:** `KeyboardAvoidingView` iki platformda da `behavior="padding"` olmalı, yoksa Android'de klavye alanları kapatır.
- **Android izinleri:** Kullanılmayan izinler `app.json` içindeki `blockedPermissions` ile kapalı. Depolama gerektiren bir özellik eklersen oradan çıkar.
- **Alt boşluk:** Ekranın altına sabitlenen öğelerde `useSafeAreaInsets()` kullan.
- `mobile/android/` üretilen klasördür ve git'te yoktur. Kalıcı ayarları `mobile/app.json`'a yaz.

## Sık karşılaşılan sorunlar

| Belirti | Neden ve çözüm |
|---|---|
| "Google girişi Expo Go içinde çalışmaz" (Android) | Native modül Expo Go'da yok. Uygulamanın kendi derlemesini kullan. |
| "won't run without Google Play services" | Cihazda Play yok (ör. Genymotion). `CoList_Play` emülatörünü kullan. |
| `DEVELOPER_ERROR` / "yapılandırılmamış" | Paket adı veya SHA-1 Firebase kaydıyla uyuşmuyor. |
| `auth/unauthorized-domain` | Alan adını Authorized domains listesine ekle. |
| `npm install` ERESOLVE | `--force` kullanma, çakışan paketi uyumlu sürüme çek. |
| iOS derlemesinde `WORKLETS_STABLE_API_TARGET` | `react-native-worklets` / `reanimated` Expo'nun sürümünden yeni. `npx expo install --check` ile düzelt, `mobile/package.json`'dan silme. |
| EAS "Install dependencies" hatası | Kilit dosyası buluttaki npm 10 ile uyumsuz. `mobile` içinde `npx npm@10 install --package-lock-only` çalıştır, yeniden derle. |
| EAS Android derlemesinde Maven `429 Too Many Requests` | Hazır Expo modülleri Maven'e soruluyor. `mobile/package.json` içindeki `autolinking.android.buildFromSource` bunu önler, silme. |
| `query-string` bulunamadı | `expo-router` bunu bildirmeden kullanıyor. `mobile/package.json`'dan silme. |
| `react-dom` ERESOLVE | `mobile/package.json` içindeki `react-dom`, `react` ile aynı sürümde kalmalı. Uygulama kullanmıyor ama silme. |
| Yeni veritabanında "yetkiniz yok" | Kurallar yüklenmemiş. `firestore.rules` içeriğini Firebase'de Rules/Security sekmesine yapıştırıp yayınla. |
| Metro, APK derlenirken çöküyor | Geçici derleme klasörlerini izliyor. Derleme bitince yeniden başlat. |
| Android derlemesinde `Filename longer than 260 characters` veya `ninja: error: mkdir` | Windows yol sınırı. Derlemeye `-I ..\scripts\windows-kisa-yol.gradle` ekle. |
| Gradle `Unable to establish loopback connection` | Java geçici klasörde soket açamıyor. `$env:JAVA_TOOL_OPTIONS = "-Djdk.net.unixdomain.tmpdir=<var olan başka bir klasör>"` ver. |
| Emülatörde Türkçe harf çıkmıyor | Cihazın dilini ve klavyesini Türkçe yap. |

## Yapılacaklar ve bilinen eksikler

- [ ] Web'de yeni grup hâlâ 4 hazır listeyle geliyor (`src/lib/api.ts`, `DEFAULT_LIST_SEEDS`).
- [ ] Mobilde `npm run typecheck` 1 hata veriyor (`app/_layout.tsx`). Çalışmayı engellemiyor.
- [ ] Google Play hazırlığı sürüyor (kod `main` dalında). SDK 58 Android derlemesi emülatörde açılıyor; giriş sonrası ekranlar ve hesap silme Android'de henüz denenmedi.
- [ ] Google incelemesi için Apple'a verilenden ayrı bir örnek hesap aç.
- [ ] Apple, 1.0.0 (derleme 5) için Yönerge 2.1 ile ek bilgi ve gerçek iPhone'da ekran kaydı istedi (27 Aralık 2026). Cevap taslağı `store/apple-inceleme-cevabi.txt`. Yönerge 1.2 için bildirme, engelleme ve kelime filtresi eklendi; sıradaki adımlar: `firestore.rules` ve `hosting/` yayını, yeni iOS derlemesi, gerçek iPhone'da deneme ve ekran kaydı. İnceleme bitene kadar mevcut Firebase projesine, örnek hesaba ve `hosting/` sayfalarına dokunma.
- [ ] Firebase projesi kişisel olmayan bir Google kuruluşuna bağlı. Onaydan sonra kişisel hesapla açılacak yeni projeye taşınacak: ayar dosyaları, kurallar, giriş yöntemleri, hosting adresi ve yeni derleme gerekir.
- [ ] Apple ile giriş Expo Go'da görünmez, TestFlight'ta denenir. Hesap silinirken Apple izninin kalkması için Firebase'deki Apple sağlayıcısına Team ID, Key ID ve özel anahtar girilmeli.
- [ ] Yayın öncesi: APK şu an test anahtarıyla imzalı. Özel imza anahtarı oluştur, SHA-1'ini Firebase'e ekle.
- [ ] Firebase'e `com.enesdongez.colist` ile yeni Android uygulaması ve SHA-1 eklenmeli (iOS eklendi). Yoksa yeni Android derlemesinde Google girişi çalışmaz.
- [ ] Hesap silme gerçek telefonda henüz denenmedi (test hesabıyla dene).
- [ ] Web'de bildirme ve engelleme ekranı yok (kelime filtresi ve davet engeli web'de de geçerli).
- [ ] Web'de hesap silme yok (yalnızca mobilde var).
- [ ] `README.md` hâlâ AI Studio şablonu.

## Değişiklik günlüğü

- **2026-12-28** — Mobile içerik bildirme, kullanıcı engelleme, kelime filtresi ve topluluk kuralları eklendi. Kurallar yerel Firestore emülatöründe test edildi, henüz yayınlanmadı.
- **2026-12-28** — Apple ek bilgi istedi, cevap taslağı `store/apple-inceleme-cevabi.txt` olarak eklendi.
- **2026-12-27** — Google Play hazırlığı başladı: Android SDK 58 ile derlendi (hedef API 36), giriş ve kayıt ekranında klavye düzeltildi, kullanılmayan izinler kapatıldı.
- **2026-12-27** — Mağaza görselleri eklendi (`store/ekran-goruntuleri/`; App Store Connect'in istediği 1206×2622 ölçüsü `yukle/` içinde). Terminalden kopyalanan Türkçe metin App Store Connect'te "invalid character" verir, metni dosyadan veya panodan yapıştır.
- **2026-12-26** — Klavyenin form alanlarını kapatması düzeltildi, klavye üstüne "Bitti" düğmesi eklendi.
- **2026-12-26** — Gizlilik politikası ve destek sayfaları (`hosting/`), mağaza metinleri (`store/`) ve uygulama içi gizlilik bağlantısı eklendi.
- **2026-12-26** — İlk iOS sürümü (1.0.0) EAS ile derlenip App Store Connect'e yüklendi (uygulama no: 6852449847).
- **2026-12-26** — Eski ad her yerden kaldırıldı; `slug`, `scheme` ve depolama anahtarları `colist` oldu.
- **2026-12-26** — Apple ile giriş, EAS derleme ayarları, CoList logosu (ikon, açılış, giriş ekranı, web) eklendi.
- **2026-12-26** — Eski Firestore veritabanları silindi, veriler kayboldu. Uygulama `(default)` veritabanına bağlandı.
- **2026-12-26** — Uygulama kimliği `com.enesdongez.colist` oldu. Mobile hesap silme eklendi, yerel Firestore emülatöründe test edildi.
- **2026-12-26** — iPhone'a tarayıcı penceresiyle Google girişi eklendi, gerçek telefonda çalıştığı doğrulandı.
- **2026-12-26** — Mobil, iPhone'da Expo Go ile açılabilsin diye Expo SDK 58'e yükseltildi (App Store'daki Expo Go yalnızca 58'i açıyor).
- **2026-12-26** — Proje çalışır hale getirildi (paket çakışmaları giderildi). Ad CoList oldu. Mobilde Google girişi eklendi.
  Grup oluştururken çökme düzeltildi. Mobilde hazır listeler kaldırıldı, ikonlu liste oluşturma eklendi.
  Türkçe arama ve kullanıcı adı düzeltildi. Proje GitHub'a yüklendi.
