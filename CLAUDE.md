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
| Teknoloji | React 19, Vite 8, Tailwind 4 | Expo SDK 53, React Native 0.79, Expo Router |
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

**Bağımsız APK** (Metro gerekmez, kod değişince yeniden derlenir)

```powershell
cd mobile\android          # klasör yoksa önce mobile içinde: npx expo prebuild --platform android
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=x86_64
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
| Google ile giriş | `lib/googleAuth.ts` |
| Kategoriler, sınırlar, ikon seçenekleri | `lib/constants.ts` |
| Renkler | `lib/theme.ts` |
| Hata mesajları | `lib/firestoreError.ts` |

**Yeni ikon eklemek:** `lib/constants.ts` içindeki `LIST_ICON_OPTIONS`'a adını, `components/ListIcon.tsx`'e
çizimini ekle. Web'de de aynısını yap, yoksa web varsayılan liste ikonunu gösterir.

## Veritabanı (Firestore)

```
users/{uid}                    profil (sadece sahibi okur)
  memberships/{groupId}        kullanıcının grupları ve davetleri
usernames/{kullanici_adi}      kullanıcı adıyla arama
groups/{groupId}
  members/{uid}
  lists/{listId}
  items/{itemId}               hangi listeye ait olduğu listId alanında
    notes/{noteId}
  expenses/{expenseId}
```

- Erişim kuralları `firestore.rules` dosyasında. Dosyayı değiştirmek yetmez, Firebase'e ayrıca yüklenmesi gerekir.
- Yeni alan eklerken kurallardaki `hasOnly([...])` listesini de güncelle, yoksa kayıt reddedilir.

## Firebase ve giriş ayarları

- Android paket adı: `com.company.colist`. Firebase kaydı buna bağlı; değişirse yeni Android uygulaması eklenmeli.
- Google girişi için APK'yı imzalayan anahtarın SHA-1'i Firebase'de kayıtlı olmalı.
- Web'de Google girişi için `localhost`, Authentication → Settings → Authorized domains listesinde olmalı.
- E-posta/şifre girişi, Authentication → Sign-in method altında açık olmalı.
- `google-services.json` gerekmiyor, uygulama Firebase JS SDK kullanıyor.

## Kurallar ve kararlar

- **Hazır liste yok (mobil):** Kullanıcı listelerini adını ve ikonunu seçerek kendisi oluşturur.
- **Türkçe metin:** Arama ve karşılaştırmada `toLowerCase()` yerine `foldTurkish()` kullan (İ/I sorunu).
- **Kullanıcı adı** sadece `a-z 0-9 _` içerir. Türkçe harfler `normalizeUsername()` ile çevrilir (ayşe → ayse).
- **`onSnapshot` hata fonksiyonunda hata fırlatma**, uygulama kapanır. Mobilde `logFirestoreListenerError` kullan.
  Ekrandan çağrılan `lib/api.ts` işlemleri ise `handleFirestoreError` ile fırlatır, ekran yakalayıp gösterir.
- **Sunucu onayını bekle:** Yeni üyelik, sunucu onaylamadan aktif sayılmaz. Yoksa grup verisi izin hatası verir.
- **Alt boşluk:** Ekranın altına sabitlenen öğelerde `useSafeAreaInsets()` kullan.
- `mobile/android/` üretilen klasördür ve git'te yoktur. Kalıcı ayarları `mobile/app.json`'a yaz.
- `yuvam` geçen `slug`, `scheme` ve depolama anahtarları eski addan kalma. Bilerek değiştirilmedi.

## Sık karşılaşılan sorunlar

| Belirti | Neden ve çözüm |
|---|---|
| "Google girişi Expo Go içinde çalışmaz" | Native modül Expo Go'da yok. Uygulamanın kendi derlemesini kullan. |
| "won't run without Google Play services" | Cihazda Play yok (ör. Genymotion). `CoList_Play` emülatörünü kullan. |
| `DEVELOPER_ERROR` / "yapılandırılmamış" | Paket adı veya SHA-1 Firebase kaydıyla uyuşmuyor. |
| `auth/unauthorized-domain` | Alan adını Authorized domains listesine ekle. |
| `npm install` ERESOLVE | `--force` kullanma, çakışan paketi uyumlu sürüme çek. |
| `query-string` bulunamadı | `expo-router` 5.1 bunu bildirmeden kullanıyor. `mobile/package.json`'dan silme. |
| Metro, APK derlenirken çöküyor | Geçici derleme klasörlerini izliyor. Derleme bitince yeniden başlat. |
| Emülatörde Türkçe harf çıkmıyor | Cihazın dilini ve klavyesini Türkçe yap. |

## Yapılacaklar ve bilinen eksikler

- [ ] Web'de yeni grup hâlâ 4 hazır listeyle geliyor (`src/lib/api.ts`, `DEFAULT_LIST_SEEDS`).
- [ ] Mobilde `npm run typecheck` 7 hata veriyor (`lib/api.ts`, `app/_layout.tsx`). Çalışmayı engellemiyor.
- [ ] iOS'ta Google girişi yok. iOS OAuth istemcisi ve URL scheme gerekiyor.
- [ ] Yayın öncesi: APK şu an test anahtarıyla imzalı. Özel imza anahtarı oluştur, SHA-1'ini Firebase'e ekle.
- [ ] Yayın öncesi: `com.company.colist` şablon gibi duruyor, yayından sonra değiştirilemez. Kalıcı ada karar ver.
- [ ] Uygulama ikonu ve açılış ekranı yok.
- [ ] `README.md` hâlâ AI Studio şablonu.

## Değişiklik günlüğü

- **2026-12-26** — Proje çalışır hale getirildi (paket çakışmaları giderildi). Ad CoList oldu. Mobilde Google girişi eklendi.
  Grup oluştururken çökme düzeltildi. Mobilde hazır listeler kaldırıldı, ikonlu liste oluşturma eklendi.
  Türkçe arama ve kullanıcı adı düzeltildi. Proje GitHub'a yüklendi.
