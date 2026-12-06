# Google Drive sync for your own build

[Türkçe](#türkçe)

The official Passlune builds sign in to Google with clients of our Google Cloud project. Those are not in this repository, so a build from source starts without Google:

Passlune 1.0.5 and newer use a small OAuth relay, so the extension never contains a Web client secret. Builds from 1.0.4 and older embedded one; do not publish those.

- **Android and Windows app:** everything works (vault, autofill, encrypted backups, folder sync) except "Sync with Google Drive", which stays hidden.
- **Browser extensions:** they keep the vault only on Google Drive, so they need the steps below.

It is free and takes about 20 minutes. You only need the parts for the platforms you use.

## 1. Create a project and turn on the Drive API

1. Open https://console.cloud.google.com and sign in with your Google account.
2. In the project picker at the top, choose **New project**, give it any name (for example "My Passlune") and click **Create**. Make sure the new project is selected at the top.
3. Open the menu (☰) → **APIs & Services** → **Library**, search for **Google Drive API**, open it and click **Enable**.

## 2. Set up the sign-in screen

1. Menu (☰) → **Google Auth Platform**. If you see **Get started**, click it.
2. **App information:** an app name (if you publish your build, don't call it "Passlune") and your e-mail as the support e-mail. **Next**.
3. **Audience:** choose **External**. **Next**.
4. **Contact information:** your e-mail. **Next**, agree to the policy, **Create**.
5. On the left, **Data Access** → **Add or remove scopes**. Type `drive.appdata` in the filter, tick `.../auth/drive.appdata` and click **Update**, then **Save**.
6. On the left, **Audience** → **Publish app** → **Confirm**. The status becomes **In production**.

Why step 6: while the app is "Testing", only the test users you add can sign in, and every sign-in expires after 7 days. `drive.appdata` is a non-sensitive scope, so publishing needs no review by Google.

## 3. Which clients you need

| You use | Client type to create | Where its values go |
|---|---|---|
| Android app | **Android** and **Web application** | Web client ID → `lib/config.dart` (`googleWebClientId`) |
| Windows app | **Desktop app** | `lib/config.dart` (`googleDesktopClientId`, `googleDesktopClientSecret`) |
| Firefox extension | **Web application** + relay | Web client ID + relay URL → `extension/firefox/lib/config.js` |
| Edge extension | **Web application** + relay | Web client ID + relay URL → `extension/chrome/lib/config.js` |
| Chrome extension | **Chrome Extension** | `extension/chrome/manifest.json` (`oauth2.client_id`) |

One Web application client serves Android, Firefox and Edge together. Firefox and Edge also need the small relay in section 4.1, because the extension itself must not contain the client secret.

Clients are created under menu (☰) → **Google Auth Platform** → **Clients** → **Create client**.

## 4. Web application client (Android, Firefox, Edge)

1. **Create client** → Application type **Web application** → any name → **Create**. Leave "Authorized redirect URIs" empty for now (Firefox and Edge add theirs in steps 7 and 8).
2. Copy the **Client ID** and the **Client secret** shown in the dialog. You can open the client later to see them again.
3. The **Client secret** is only for the relay in section 4.1. Never put it in `extension/*/lib/config.js` or any extension package; that is exactly what Google flags.

### 4.1 Deploy the OAuth relay (Firefox and Edge)

The relay is the small Cloudflare Worker in `broker/`. It keeps the client secret on the server and forwards only the token exchange. It stores nothing and logs nothing.

1. Install Node.js 18+ and run the commands from the `broker/` folder:
   ```bash
   cd broker
   npx wrangler login
   ```
2. Edit `broker/wrangler.toml`:
   - `GOOGLE_CLIENT_ID` = your **Web application** client ID.
   - `ALLOWED_REDIRECTS` = the exact redirect address(es) from steps 7 and 8 (comma-separated). You can add them after you read them from the popup.
   - `ALLOWED_ORIGINS` = your Edge origin, for example `chrome-extension://abcdefghijklmnop`. Firefox `moz-extension://` origins are accepted automatically.
3. Put the client secret in the Worker (never in a file):
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
4. Deploy and copy the printed `https://passlune-oauth.<account>.workers.dev` address:
   ```bash
   npx wrangler deploy
   ```
5. Use that address as `brokerUrl` in the extension config. After you add redirect addresses to `wrangler.toml`, run `npx wrangler deploy` again.

## 5. Android

1. Run `flutter pub get` once in the project folder, then in a terminal:
   ```bash
   cd android
   gradlew signingReport
   ```
   (`./gradlew signingReport` on macOS/Linux.) Copy the **SHA1** line under `Variant: debug`. If you also make release builds with your own `android/key.properties`, copy the SHA1 under `Variant: release` too.
2. If you will publish your build, first change `applicationId = "app.passlune"` in `android/app/build.gradle.kts` to your own (for example `com.yourname.passwords`). Leave `namespace` as it is.
3. **Create client** → **Android** → **Package name** = the application ID (`app.passlune` if you didn't change it) → **SHA-1** = the value from step 1 → **Create**. Create one more Android client for the release SHA1 if you have one. There is nothing to copy from Android clients; Google recognises the app by package name and SHA-1.
4. In `lib/config.dart` set `googleWebClientId` to the **Web application** client ID from step 4.

## 6. Windows

1. **Create client** → **Desktop app** → any name → **Create**.
2. Copy its Client ID and Client secret into `lib/config.dart`: `googleDesktopClientId` and `googleDesktopClientSecret`.

Nothing else is needed: the app signs in through your browser and catches the answer on `http://127.0.0.1`.

## 7. Firefox

1. If you will publish the add-on yourself, change `"id": "passlune@passlune.app"` in `extension/firefox/manifest.json` to your own (for example `passwords@yourname.example`). The sign-in address below depends on it.
2. In `extension/firefox/lib/config.js` set `webClientId` to the **Web application** client ID from step 4 and `brokerUrl` to the relay address from step 4.1. Do **not** add a client secret to this file.
3. In Firefox open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → choose `extension/firefox/manifest.json`.
4. Click the Passlune toolbar button → **Show this browser's redirect address** and copy it. It looks like `https://0123456789abcdef.extensions.allizom.org/`.
5. In Google Cloud open your **Web application** client → **Authorized redirect URIs** → **Add URI** → paste → **Save**. Also add the same URI to `ALLOWED_REDIRECTS` in `broker/wrangler.toml` and run `npx wrangler deploy` again. Give it a few minutes.
6. Back in the Passlune popup: **Connect with Google**.

A temporary add-on disappears when Firefox restarts. To keep it, sign it as an unlisted add-on on addons.mozilla.org (free).

## 8. Edge

1. In `extension/chrome/lib/config.js` set `webClientId` to the **Web application** client ID from step 4 and `brokerUrl` to the relay address from step 4.1. Do **not** add a client secret to this file.
2. Open `edge://extensions` → turn on **Developer mode** → **Load unpacked** → choose the `extension/chrome` folder.
3. Passlune toolbar button → **Show this browser's redirect address**, copy it (`https://<extension id>.chromiumapp.org/`).
4. Add it to the **Web application** client's **Authorized redirect URIs** in Google Cloud and **Save**. Also add it to `ALLOWED_REDIRECTS` in `broker/wrangler.toml`, set `ALLOWED_ORIGINS` to `chrome-extension://<extension id>`, and run `npx wrangler deploy` again.
5. Passlune popup → **Connect with Google**.

The extension keeps the same ID as long as its folder stays in the same place. If you move the folder, add the new address too.

## 9. Chrome

Chrome signs in with the Google account of the Chrome profile, through its own client type.

1. Open `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → choose the `extension/chrome` folder. Copy the **ID** shown on the Passlune card.
2. In Google Cloud: **Create client** → **Chrome Extension** → **Item ID** = that ID → **Create**. Copy the **Client ID**.
3. In `extension/chrome/manifest.json`, under `"oauth2"`, replace `YOUR_CHROME_EXTENSION_CLIENT_ID.apps.googleusercontent.com` with it.
4. Back in `chrome://extensions`, click the reload arrow on the Passlune card, then in the popup **Connect with Google**.

Same as Edge: keep the folder where it is, or the ID changes.

## 10. Build and connect

- App: `flutter run` (or a release build), then Settings → **Sync with Google Drive**.
- On a second device, use **Get my vault from Google Drive** on the first screen and unlock with the same master password.

## If something goes wrong

| Message | Cause and fix |
|---|---|
| `redirect_uri_mismatch` | The extension's redirect address isn't in the Web application client yet (steps 7 and 8), or it was added minutes ago: wait and retry. |
| `redirect_uri is not registered` | Add the same address to `ALLOWED_REDIRECTS` in `broker/wrangler.toml` and run `npx wrangler deploy` again. |
| `invalid_client` | The relay's `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is wrong, or belongs to another client type. |
| `forbidden_origin` | The browser origin is not in `ALLOWED_ORIGINS` in the relay. |
| `not_configured` | The relay is missing `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, or `ALLOWED_REDIRECTS`. |
| `access_denied` / "has not completed the Google verification process" | The app is still in **Testing** (step 2.6), or your account isn't a test user. |
| Android: sign-in window closes at once, nothing happens | The Android client's package name or SHA-1 doesn't match the build you installed (step 5), or `googleWebClientId` is empty. |
| Firefox/Edge ask to connect again after 7 days | The app is still in **Testing** (step 2.6). |
| Chrome: "OAuth2 request failed" / "bad client id" | `oauth2.client_id` in the manifest isn't a **Chrome Extension** client made for this extension's ID (step 9). |

Every user signs in with their own Google account. The vault goes to that account's hidden app folder (`drive.appdata`), still encrypted; you, as the owner of the Google project, can't read it.

---

## Türkçe

Resmi Passlune sürümleri Google'a, bizim Google Cloud projemizin istemcileriyle bağlanır. Bunlar bu depoda yoktur, bu yüzden kaynaktan derlenen bir sürüm Google olmadan başlar:

Passlune 1.0.5 ve sonrası, eklentide Web istemci sırrı taşımamak için küçük bir OAuth aktarıcısı kullanır. 1.0.4 ve öncesi sürümler sır gömüyordu; onları yayınlamayın.

- **Android ve Windows uygulaması:** "Google Drive ile senkronize et" dışında her şey çalışır (kasa, otomatik doldurma, şifreli yedek, klasör senkronu). O düğme gizli kalır.
- **Tarayıcı eklentileri:** kasayı yalnızca Google Drive'da tuttukları için aşağıdaki adımlar gerekir.

Ücretsizdir ve yaklaşık 20 dakika sürer. Yalnızca kullandığınız platformların adımlarını yapmanız yeterli.

### 1. Proje açın ve Drive API'yi etkinleştirin

1. https://console.cloud.google.com adresini açın ve Google hesabınızla giriş yapın.
2. Üstteki proje seçicide **New project** deyin, bir ad verin (örneğin "Benim Passlune'um") ve **Create**'e basın. Üstte yeni projenin seçili olduğundan emin olun.
3. Menü (☰) → **APIs & Services** → **Library**, **Google Drive API** aratın, açın ve **Enable**'a basın.

### 2. Giriş ekranını kurun

1. Menü (☰) → **Google Auth Platform**. **Get started** görürseniz basın.
2. **App information:** bir uygulama adı (sürümünüzü yayınlayacaksanız "Passlune" demeyin) ve destek e-postası olarak kendi adresiniz. **Next**.
3. **Audience:** **External** seçin. **Next**.
4. **Contact information:** e-postanız. **Next**, politikayı onaylayın, **Create**.
5. Solda **Data Access** → **Add or remove scopes**. Filtreye `drive.appdata` yazın, `.../auth/drive.appdata` satırını işaretleyip **Update**, sonra **Save**.
6. Solda **Audience** → **Publish app** → **Confirm**. Durum **In production** olur.

6. adımın nedeni: uygulama "Testing" durumundayken yalnızca eklediğiniz test kullanıcıları giriş yapabilir ve her giriş 7 gün sonra düşer. `drive.appdata` hassas olmayan bir kapsamdır; yayına almak Google incelemesi gerektirmez.

### 3. Hangi istemcilere ihtiyacınız var

| Kullandığınız | Oluşturulacak istemci türü | Değerlerin gideceği yer |
|---|---|---|
| Android uygulaması | **Android** ve **Web application** | Web client ID → `lib/config.dart` (`googleWebClientId`) |
| Windows uygulaması | **Desktop app** | `lib/config.dart` (`googleDesktopClientId`, `googleDesktopClientSecret`) |
| Firefox eklentisi | **Web application** + relay | Web client ID + relay URL → `extension/firefox/lib/config.js` |
| Edge eklentisi | **Web application** + relay | Web client ID + relay URL → `extension/chrome/lib/config.js` |
| Chrome eklentisi | **Chrome Extension** | `extension/chrome/manifest.json` (`oauth2.client_id`) |

Tek bir Web application istemcisi Android, Firefox ve Edge için birlikte kullanılır. Firefox ve Edge ayrıca 4.1. bölümdeki küçük relay'e ihtiyaç duyar; çünkü istemci sırrı eklentinin içinde olmamalıdır.

İstemciler menü (☰) → **Google Auth Platform** → **Clients** → **Create client** ile oluşturulur.

### 4. Web application istemcisi (Android, Firefox, Edge)

1. **Create client** → Application type **Web application** → bir ad → **Create**. "Authorized redirect URIs" şimdilik boş kalsın (Firefox ve Edge kendi adreslerini 7. ve 8. adımda ekler).
2. Pencerede görünen **Client ID** ve **Client secret** değerlerini kopyalayın. Sonradan istemciyi açıp yeniden görebilirsiniz.
3. **Client secret** yalnızca 4.1. bölümdeki relay içindir. `extension/*/lib/config.js` dosyasına veya herhangi bir eklenti paketine **asla** koymayın; Google'ın uyarıya yol açtığı şey tam olarak budur.

### 4.1 OAuth relay'ini kurun (Firefox ve Edge)

Relay, `broker/` klasöründeki küçük Cloudflare Worker'dır. İstemci sırrını sunucuda tutar ve yalnızca token takasını iletir. Hiçbir şey saklamaz, log tutmaz.

1. Node.js 18+ kurun ve `broker/` klasöründe şu komutları çalıştırın:
   ```bash
   cd broker
   npx wrangler login
   ```
2. `broker/wrangler.toml` dosyasını düzenleyin:
   - `GOOGLE_CLIENT_ID` = **Web application** istemcinizin Client ID'si.
   - `ALLOWED_REDIRECTS` = 7. ve 8. adımdaki tam yönlendirme adresleri (virgülle ayrılmış). Adresleri popup'tan okuduktan sonra da ekleyebilirsiniz.
   - `ALLOWED_ORIGINS` = Edge origin'iniz, örneğin `chrome-extension://abcdefghijklmnop`. Firefox `moz-extension://` origin'leri otomatik kabul edilir.
3. İstemci sırrını Worker'a girin (dosyaya yazmayın):
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
4. Deploy edin ve yazdırılan `https://passlune-oauth.<hesap>.workers.dev` adresini kopyalayın:
   ```bash
   npx wrangler deploy
   ```
5. Bu adresi eklenti yapılandırmasında `brokerUrl` olarak kullanın. `wrangler.toml` içine yönlendirme adresi ekledikçe `npx wrangler deploy` komutunu tekrar çalıştırın.

### 5. Android

1. Proje klasöründe bir kez `flutter pub get` çalıştırın, sonra bir terminalde:
   ```bash
   cd android
   gradlew signingReport
   ```
   (macOS/Linux'ta `./gradlew signingReport`.) `Variant: debug` altındaki **SHA1** satırını kopyalayın. Kendi `android/key.properties` dosyanızla release build de alıyorsanız `Variant: release` altındaki SHA1'i de alın.
2. Sürümünüzü yayınlayacaksanız önce `android/app/build.gradle.kts` içindeki `applicationId = "app.passlune"` satırını kendinize ait bir kimlikle değiştirin (örneğin `com.adiniz.sifreler`). `namespace` satırına dokunmayın.
3. **Create client** → **Android** → **Package name** = uygulama kimliği (değiştirmediyseniz `app.passlune`) → **SHA-1** = 1. adımdaki değer → **Create**. Release SHA1'iniz varsa onun için bir Android istemcisi daha oluşturun. Android istemcisinden kopyalanacak bir değer yoktur; Google uygulamayı paket adı ve SHA-1 ile tanır.
4. `lib/config.dart` içinde `googleWebClientId` değerine 4. adımdaki **Web application** istemcisinin Client ID'sini yazın.

### 6. Windows

1. **Create client** → **Desktop app** → bir ad → **Create**.
2. Client ID ve Client secret değerlerini `lib/config.dart` içindeki `googleDesktopClientId` ve `googleDesktopClientSecret` satırlarına yazın.

Başka bir şey gerekmez: uygulama tarayıcınız üzerinden giriş yapar ve cevabı `http://127.0.0.1` üzerinden alır.

### 7. Firefox

1. Eklentiyi kendiniz yayınlayacaksanız `extension/firefox/manifest.json` içindeki `"id": "passlune@passlune.app"` değerini kendinize ait bir kimlikle değiştirin (örneğin `sifreler@adiniz.example`). Aşağıdaki giriş adresi bu kimliğe bağlıdır.
2. `extension/firefox/lib/config.js` içinde `webClientId` değerine 4. adımdaki **Web application** istemcisinin Client ID'sini, `brokerUrl` değerine 4.1. adımdaki relay adresini yazın. Bu dosyaya client secret **eklemeyin**.
3. Firefox'ta `about:debugging#/runtime/this-firefox` → **Geçici Eklenti Yükle…** → `extension/firefox/manifest.json` dosyasını seçin.
4. Araç çubuğundaki Passlune düğmesine basın → **Bu tarayıcının yönlendirme adresini göster** ve adresi kopyalayın. `https://0123456789abcdef.extensions.allizom.org/` gibi görünür.
5. Google Cloud'da **Web application** istemcinizi açın → **Authorized redirect URIs** → **Add URI** → yapıştırın → **Save**. Aynı adresi `broker/wrangler.toml` içindeki `ALLOWED_REDIRECTS` listesine de ekleyip `npx wrangler deploy` komutunu tekrar çalıştırın. Birkaç dakika bekleyin.
6. Passlune penceresinde **Google ile bağlan**.

Geçici eklenti Firefox yeniden başlayınca kaybolur. Kalıcı olması için addons.mozilla.org'da liste dışı (unlisted) olarak ücretsiz imzalatabilirsiniz.

### 8. Edge

1. `extension/chrome/lib/config.js` içinde `webClientId` değerine 4. adımdaki **Web application** istemcisinin Client ID'sini, `brokerUrl` değerine 4.1. adımdaki relay adresini yazın. Bu dosyaya client secret **eklemeyin**.
2. `edge://extensions` açın → **Geliştirici modu**'nu açın → **Paketlenmemiş öğe yükle** → `extension/chrome` klasörünü seçin.
3. Passlune düğmesi → **Bu tarayıcının yönlendirme adresini göster**, adresi kopyalayın (`https://<eklenti kimliği>.chromiumapp.org/`).
4. Google Cloud'da **Web application** istemcisinin **Authorized redirect URIs** listesine ekleyip **Save** deyin. Aynı adresi `broker/wrangler.toml` içindeki `ALLOWED_REDIRECTS` listesine, `ALLOWED_ORIGINS` değerine de `chrome-extension://<eklenti kimliği>` yazıp `npx wrangler deploy` komutunu tekrar çalıştırın.
5. Passlune penceresinde **Google ile bağlan**.

Klasör aynı yerde kaldıkça eklentinin kimliği değişmez. Klasörü taşırsanız yeni adresi de ekleyin.

### 9. Chrome

Chrome, Chrome profilindeki Google hesabıyla ve kendine ait bir istemci türüyle giriş yapar.

1. `chrome://extensions` açın → **Geliştirici modu**'nu açın → **Paketlenmemiş öğe yükle** → `extension/chrome` klasörünü seçin. Passlune kartında görünen **Kimlik** (ID) değerini kopyalayın.
2. Google Cloud'da: **Create client** → **Chrome Extension** → **Item ID** = bu kimlik → **Create**. **Client ID**'yi kopyalayın.
3. `extension/chrome/manifest.json` içinde `"oauth2"` altındaki `YOUR_CHROME_EXTENSION_CLIENT_ID.apps.googleusercontent.com` değerini bununla değiştirin.
4. `chrome://extensions` sayfasında Passlune kartındaki yenile okuna basın, sonra Passlune penceresinde **Google ile bağlan**.

Edge'deki gibi: klasörü yerinde tutun, yoksa kimlik değişir.

### 10. Derleyin ve bağlanın

- Uygulama: `flutter run` (ya da release build), sonra Ayarlar → **Google Drive ile senkronize et**.
- İkinci cihazda ilk ekranda **Google Drive'daki kasayı al** deyip aynı ana şifreyle kilidi açın.

### Bir şey ters giderse

| Mesaj | Neden ve çözüm |
|---|---|
| `redirect_uri_mismatch` | Eklentinin yönlendirme adresi Web application istemcisine henüz eklenmemiş (7. ve 8. adım) ya da birkaç dakika önce eklendi: bekleyip tekrar deneyin. |
| `redirect_uri is not registered` | Aynı adresi `broker/wrangler.toml` içindeki `ALLOWED_REDIRECTS` listesine ekleyip `npx wrangler deploy` komutunu tekrar çalıştırın. |
| `invalid_client` | Relay'in `GOOGLE_CLIENT_ID` ya da `GOOGLE_CLIENT_SECRET` değeri yanlış veya başka türde bir istemciye ait. |
| `forbidden_origin` | Tarayıcı origin'i relay'in `ALLOWED_ORIGINS` listesinde değil. |
| `not_configured` | Relay'de `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` ya da `ALLOWED_REDIRECTS` eksik. |
| `access_denied` / "Google doğrulama sürecini tamamlamadı" | Uygulama hâlâ **Testing** durumunda (2.6. adım) ya da hesabınız test kullanıcısı değil. |
| Android: giriş penceresi hemen kapanıyor, bir şey olmuyor | Android istemcisinin paket adı ya da SHA-1'i kurduğunuz build'le eşleşmiyor (5. adım) ya da `googleWebClientId` boş. |
| Firefox/Edge 7 gün sonra yeniden bağlanmak istiyor | Uygulama hâlâ **Testing** durumunda (2.6. adım). |
| Chrome: "OAuth2 request failed" / "bad client id" | Manifest'teki `oauth2.client_id`, bu eklentinin kimliği için oluşturulmuş bir **Chrome Extension** istemcisi değil (9. adım). |

Her kullanıcı kendi Google hesabıyla giriş yapar. Kasa o hesabın gizli uygulama klasörüne (`drive.appdata`) şifreli olarak gider; Google projesinin sahibi olarak siz bile onu okuyamazsınız.
