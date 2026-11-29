# PLATFORM STRATEGY — استراتيجية المنصات

كود واجهة واحد (SvelteKit SPA مبني إلى `build/`) يُغلّف لكل منصة. الفروق محصورة في `src/lib/platform/`.

## 1. جدول القدرات

| القدرة | Web | iOS PWA | Android | Android TV | Windows |
|--------|-----|---------|---------|-----------|---------|
| التغليف | متصفح | Safari «إضافة للشاشة الرئيسية» | Capacitor 8 | نفس APK (leanback) | Tauri 2 (WebView2) |
| التوزيع | نطاق الويب | نفس النطاق | APK مباشر (خارج Play) | APK (sideload / متجر لاحقاً) | مثبت NSIS `.exe` |
| التحديث | SW | SW | AppUpdater (APK) | AppUpdater | Tauri updater |
| الإشعارات | Web Push (FCM) | Web Push (iOS ≥ 16.4 بعد التثبيت) | FCM أصلي | FCM (عرض محدود) | داخل التطبيق + إشعار النظام عند الفتح |
| منع الالتقاط | ❌ | ❌ | ✅ FLAG_SECURE | ✅ | ✅ |
| الكاميرا (امتحان ورقي) | `<input capture>` | ✅ | ✅ | ❌ | ملفات/كاميرا ويب |
| دون إنترنت | SW + IndexedDB | SW + IndexedDB (حد ~1GB، قد يُمسح بعد أسابيع دون استخدام) | الأصول مضمنة + IndexedDB | مثل Android | الأصول مضمنة + IndexedDB |
| Google Sign-In | Redirect | Redirect | متصفح خارجي + deep link | QR/رمز من الهاتف (لاحقاً)؛ حالياً بريد/كلمة سر | متصفح النظام + deep link |
| الإدخال | لمس/فأرة | لمس | لمس | D-pad / جهاز تحكم | فأرة/لوحة مفاتيح |

## 2. Android (هاتف)
- `appId = app.t3lime` (يطابق `google-services.json`). `minSdk 24`, `targetSdk 36`.
- مكونات أصلية مخصصة (Java، داخل `android/app/src/main/java/app/t3lime/`):
  - `AppUpdaterPlugin`: تنزيل APK بالاستئناف (Range)، تحقق SHA-256، تحقق تطابق شهادة التوقيع مع التطبيق المثبت، فتح مثبت النظام عبر `FileProvider`، فحص/طلب إذن `REQUEST_INSTALL_PACKAGES`.
  - `SecureScreenPlugin`: تفعيل/تعطيل `FLAG_SECURE` (مفعل افتراضياً في شاشات المحتوى).
- الإشعارات: `@capacitor/push-notifications` + FCM.
- الأذونات: `INTERNET`, `CAMERA` (اختياري)، `POST_NOTIFICATIONS`، `REQUEST_INSTALL_PACKAGES`.
- البيانات تبقى عند التحديث لأن التوقيع واحد و`versionCode` يزيد دائماً.

## 3. Android TV
- نفس APK: `<category android:name="android.intent.category.LEANBACK_LAUNCHER"/>` + `android:banner`
  + `uses-feature touchscreen required=false` + `leanback required=false`.
- الكشف: `UiModeManager` ⇐ `data-tv` على `<html>` (يُمرر عبر plugin) أو `?tv=1` للاختبار.
- تنقل مكاني (Spatial Navigation) بالأسهم في `src/lib/platform/spatial-nav.ts`؛ Back يغلق الطبقات ثم يرجع.
  كل شاشة جديدة (بعد الإقلاع الذي قد يطول، وبعد كل تنقل) تحصل على عنصر مُركّز تلقائياً (`focusScreen`)؛ أول ضغطة سهم دون تركيز تذهب إلى أول عنصر في المحتوى؛
  لا يتوقف التركيز على العناصر الوكيلة (`tabindex=-1`، `aria-hidden`، `inert`)، والمفاتيح ذات الحقل المخفي تُقاس بصندوق `<label>`. يتحقق منه `tests/e2e/tv.e2e.ts`.
- الشاشات المتاحة: الرئيسية، المواد، الدروس (فيديو/PDF)، اللايف، بنك الامتحانات، الألعاب، الإعدادات.
  غير متاحة على TV: تصوير الامتحانات، رفع الوصل (يُوجه المستخدم للهاتف).

## 4. Windows
- Tauri 2، معرف `app.t3lime.desktop`، مثبت NSIS (حسب المستخدم، دون صلاحيات مدير).
- `tauri-plugin-updater` + `tauri-plugin-process` (إعادة التشغيل) + `tauri-plugin-deep-link` (OAuth).
- `setContentProtected(true)` على النافذة الرئيسية.
- متطلبات البناء: Rust stable + MSVC Build Tools + Windows SDK + WebView2 (موجود في Windows 10/11).

## 5. iOS / iPadOS (PWA)
- `manifest.webmanifest` + `apple-touch-icon` + `apple-mobile-web-app-capable`.
- شاشة إرشاد «أضف إلى الشاشة الرئيسية» تظهر في Safari فقط.
- Web Push يعمل فقط بعد التثبيت على الشاشة الرئيسية (iOS ≥ 16.4).
- قيود: لا منع لالتقاط الشاشة؛ Safari قد يحذف التخزين بعد 7 أيام دون فتح التطبيق (غير مثبت) — التطبيق المثبت أكثر ثباتاً؛ يُعرض تنبيه بإعادة التحميل إن فُقدت الملفات.

## 6. Web
- نفس PWA؛ يُستضاف كموقع ثابت (Cloudflare Pages / Netlify / Vercel / Supabase Storage + CDN).
- رأس CSP مقترح في `DEPLOYMENT.md`.

## 7. قواعد الكود متعدد المنصات
- كل استدعاء أصلي خلف واجهة في `src/lib/platform/` مع بديل ويب آمن (no-op أو بديل).
- الكشف: `platform.kind` ∈ `web | ios_pwa | android | android_tv | windows`؛ `platform.can.*` للقدرات.
- لا استعمال مباشر لـ `window.Capacitor` أو `__TAURI__` خارج `src/lib/platform/`.
