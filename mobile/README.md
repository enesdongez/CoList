# CoList — React Native (Expo) Mobil Uygulama

Bu klasör, **CoList** uygulamasının baştan yazılmış gerçek **React Native (Expo Router + TypeScript + Firebase Auth & Firestore)** mobil sürümüdür. Hiçbir Gemini/AI npm paketi içermez; web önizlemesiyle aynı Firebase veritabanına (`firebaseConfig.json`) ve aynı güvenlik kurallarına (`/firestore.rules`) bağlanır.

## Çalıştırma Adımları

```bash
cd mobile
npm install
npx expo start
```

QR kodu **Expo Go** (iOS veya Android) ile okutarak gerçek cihazda açabilir, ya da `a` (Android Emulator) / `i` (iOS Simulator) tuşlarına basabilirsiniz.

## E-posta / Şifre Girişi

Firebase Console → **Authentication → Sign-in method → Email/Password** seçeneğini etkinleştirdiğinizden emin olun. İlk kayıt sonrası doğrulama e-postası gönderilir; doğrulama tamamlanınca benzersiz `@kullanici_adi` profil ekranına geçilir.
