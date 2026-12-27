# فتح ريلز إنستغرام فوق شاشة الصف

هذا تكامل اختياري داخل تطبيق الهاتف في حال كان يرسل الروابط الخارجية إلى متصفح منفصل. لا يحتاجه الموقع إذا كانت نافذة الصف الحالية تعرض إنستغرام كما هو مطلوب. نشر مشروع الويب وحده لا يثبّت أي كود في تطبيق الهاتف.

## مسار التشغيل

1. أبقِ شاشة الخدمة على عنوان التشغيل المسجّل `https://reels.elsai.space/launch`. بعد نجاح تبادل الدخول، يحوّل الخادم إلى `/#ig`. تزيل الصفحة الجزء الأخير وتطلب فتح `https://www.instagram.com/reels/` في النافذة نفسها. يفتح زر إكسبلور `https://www.instagram.com/explore/`.
2. إن كان التطبيق يفتح هذه الروابط خارجياً، عالج هذين العنوانين فقط قبل معالج الروابط الخارجية. استخدم هوية الخدمة المسجلة في التطبيق، وتأكد أن الطلب من المستند الرئيسي للخدمة. اترك سياسة بقية الروابط والخدمات كما هي. لا تتدخّل في تشغيل المقاطع داخل الإطارات.
3. اعرض متصفح النظام داخل التطبيق، بدون جسر JavaScript أو تمرير ترويسات الصف أو بيانات الدخول. اجعل إغلاقه يعيد نفس شاشة الخدمة. لا تعِد تبادل الرمز عند الإغلاق. إذا تعذّر العرض أظهر رسالة مع خيار إعادة المحاولة. جلسة إنستغرام مستقلة وقد يطلب الموقع تسجيل الدخول.
4. على iOS استخدم [InstagramBrowser.swift](InstagramBrowser.swift) من متحكم الشاشة الظاهر. على Android ضع [InstagramBrowser.kt](InstagramBrowser.kt) ضمن حزمة التطبيق مع اعتماد AndroidX Browser. أضف الاستعلام التالي داخل عنصر `queries` في ملف AndroidManifest إذا لم يكن موجوداً.

```xml
<intent>
  <action android:name="android.support.customtabs.action.CustomTabsService" />
</intent>
```

## مثال لمضيف JavaScript

توفّر [safreels.js](safreels.js) سياسة التوجيه القابلة للاختبار. أنشئ نسخة واحدة مع كل فتح للخدمة. في Expo مثلاً يمكن تمرير `openBrowserAsync` من `expo-web-browser` إلى الدالة. لا تحقن هذا الكود داخل صفحة الويب.

```js
const reels = createSafReels({
  registeredLaunchUrl: miniApp.launchUrl,
  present: url => WebBrowser.openBrowserAsync(url, {
    toolbarColor: '#17181f', controlsColor: '#b4bfff', dismissButtonStyle: 'close'
  }),
  onError: () => showMessage('تعذّر فتح إنستغرام. جرّب مرة ثانية.')
})

function shouldStartNavigation(request) {
  // Derive these booleans from trusted host navigation events.
  if (reels.intercept({
    url: request.url,
    topLevel: request.isTopFrame,
    userInitiated: request.hasGesture || request.navigationType === 'click',
    afterExchange: isFirstNavigationAfterSuccessfulExchange()
  })) return false
  return normalNavigationPolicy(request)
}
```

قد تختلف إشارات الإطار الرئيسي وإيماءة المستخدم حسب المكتبة. إذا لم تتوفر، نفّذ التحقق في طبقة المنصة. لا تفترض أن أي إطار فرعي هو الإطار الرئيسي. تأكد من حصر إشارة نجاح التبادل بعملية فتح الخدمة الحالية.

## التحقق على الجهاز

- افتح من حساب طالب على Android وiOS. تحقّق من فتح الريلز مرة واحدة، ومن ظهور عنوان إنستغرام الرسمي عند طلب الدخول. لا تسجل روابط الإطلاق.
- أغلق الريلز وافتح إكسبلور، ثم أعد فتح المختارات. تأكد من عدم تكرار الفتح عند الرجوع ومن عدم تغطية شريط النظام للأزرار.
- اختبر إلغاء تسجيل الدخول، وانقطاع الاتصال، وعدم وجود متصفح يدعم Custom Tabs، وفتح خدمة أخرى. تبقى الروابط الأخرى خاضعة لسلوك المضيف السابق.

[Apple Safari Services](https://developer.apple.com/documentation/safariservices/sfsafariviewcontroller) · [Android Custom Tabs](https://developer.chrome.com/docs/android/custom-tabs/guide-get-started/) · [Expo WebBrowser](https://docs.expo.dev/versions/latest/sdk/webbrowser/)
