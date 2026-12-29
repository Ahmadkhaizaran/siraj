'use client';
/* Siraj's glass app (/app) in many languages. Arabic stays the source and the default.
   The app's Arabic text is translated in the page itself: each text node and label whose words are listed here is
   swapped while the app is open in another language. Quran, dhikr and tafsir text are never touched.
   Arabic -> English is kept here; English -> each other language is in /public/i18n/{code}.json. */

export type Lang='ar'|'en'|'tr'|'fa'|'hi'|'id'|'fr'|'it'|'es'|'ru';
export const LANGS:{code:Lang;name:string;dir:'rtl'|'ltr';locale:string}[]=[
 {code:'ar',name:'العربية',dir:'rtl',locale:'ar-LB'},
 {code:'en',name:'English',dir:'ltr',locale:'en-GB'},
 {code:'tr',name:'Türkçe',dir:'ltr',locale:'tr-TR'},
 {code:'fa',name:'فارسی',dir:'rtl',locale:'fa-IR'},
 {code:'hi',name:'हिन्दी',dir:'ltr',locale:'hi-IN'},
 {code:'id',name:'Bahasa Indonesia',dir:'ltr',locale:'id-ID'},
 {code:'fr',name:'Français',dir:'ltr',locale:'fr-FR'},
 {code:'it',name:'Italiano',dir:'ltr',locale:'it-IT'},
 {code:'es',name:'Español',dir:'ltr',locale:'es-ES'},
 {code:'ru',name:'Русский',dir:'ltr',locale:'ru-RU'},
];
/** This update of Siraj. */
export const VERSION={number:'2.0',name:'مِشكاة',latin:'Mishkat'};
let current:Lang='ar';
let DICT:Record<string,string>={};
export const lang=()=>current;
export const langInfo=(l:Lang=current)=>LANGS.find(x=>x.code===l)||LANGS[0];
export const setLang=(l:Lang|undefined)=>{current=l&&LANGS.some(x=>x.code===l)?l:'ar'};
/** Locale for dates, always with Latin digits. */
export const dateLocale=(cal?:'islamic')=>{const base=current==='ar'?'ar-LB':langInfo().locale;return base+'-u-'+(cal?'ca-islamic-umalqura-':'')+'nu-latn'};
const dictCache=new Map<Lang,Promise<Record<string,string>>>();
/** Loads the words for a language other than Arabic and English. */
export function loadLang(l:Lang):Promise<void>{
 if(l==='ar'||l==='en'){DICT={};return Promise.resolve()}
 if(!dictCache.has(l))dictCache.set(l,fetch(`/i18n/${l}.json`).then(r=>r.ok?r.json():{}).catch(()=>({})));
 return dictCache.get(l)!.then(d=>{DICT=d});
}
/** One English phrase in the chosen language (English when no word is listed). */
const say=(en:string)=>current==='en'?en:(DICT[en]||en);
/** A phrase written in Arabic in code, in the chosen language. */
export function t(arabic:string):string{if(current==='ar')return arabic;const e=toEnglish(arabic);return e===null?arabic:e}

export const SURAH_EN=['Al-Fatihah','Al-Baqarah','Aal-Imran','An-Nisa','Al-Maidah','Al-Anam','Al-Araf','Al-Anfal','At-Tawbah','Yunus','Hud','Yusuf','Ar-Rad','Ibrahim','Al-Hijr','An-Nahl','Al-Isra','Al-Kahf','Maryam','Taha','Al-Anbiya','Al-Hajj','Al-Muminun','An-Nur','Al-Furqan','Ash-Shuara','An-Naml','Al-Qasas','Al-Ankabut','Ar-Rum','Luqman','As-Sajdah','Al-Ahzab','Saba','Fatir','Ya-Sin','As-Saffat','Sad','Az-Zumar','Ghafir','Fussilat','Ash-Shura','Az-Zukhruf','Ad-Dukhan','Al-Jathiyah','Al-Ahqaf','Muhammad','Al-Fath','Al-Hujurat','Qaf','Adh-Dhariyat','At-Tur','An-Najm','Al-Qamar','Ar-Rahman','Al-Waqiah','Al-Hadid','Al-Mujadilah','Al-Hashr','Al-Mumtahanah','As-Saff','Al-Jumuah','Al-Munafiqun','At-Taghabun','At-Talaq','At-Tahrim','Al-Mulk','Al-Qalam','Al-Haqqah','Al-Maarij','Nuh','Al-Jinn','Al-Muzzammil','Al-Muddaththir','Al-Qiyamah','Al-Insan','Al-Mursalat','An-Naba','An-Naziat','Abasa','At-Takwir','Al-Infitar','Al-Mutaffifin','Al-Inshiqaq','Al-Buruj','At-Tariq','Al-Ala','Al-Ghashiyah','Al-Fajr','Al-Balad','Ash-Shams','Al-Layl','Ad-Duha','Ash-Sharh','At-Tin','Al-Alaq','Al-Qadr','Al-Bayyinah','Az-Zalzalah','Al-Adiyat','Al-Qariah','At-Takathur','Al-Asr','Al-Humazah','Al-Fil','Quraysh','Al-Maun','Al-Kawthar','Al-Kafirun','An-Nasr','Al-Masad','Al-Ikhlas','Al-Falaq','An-Nas'];

/* Whole phrases, as they stand in the app (trimmed). */
const EXACT:Record<string,string>={
 // dock and sections
 'اليوم':'Today','المصحف':'Quran','عباداتي':'My worship','حسابي':'Account','أقسام سراج':'Siraj sections','نور الوقت':'Time light','إغلاق نور الوقت':'Close time light','نور الوقت: عمل هالوقت':'Time light: what to do now','صلوات ما سجّلتها':'prayers not logged yet',
 'سِراج | قرآنك وصلاتك وحلقتك':'Siraj | Your Quran, prayers and circle','انتقل إلى المحتوى':'Skip to content','إغلاق':'Close','سكّر':'Close','إلغاء':'Cancel','تراجع':'Undo','ابدأ':'Start','أكّد':'Confirm','هلّق':'now','بكرا':'tomorrow','بعدها':'Next','أدوات':'Tools',
 // today
 'صباح الخير':'Good morning','مساء الخير':'Good evening','السلام عليكم':'Assalamu alaykum','الصلاة القادمة':'Next prayer','صلواتي اليوم':'My prayers today','بجماعة':'In congregation','صلّيت':'Prayed','سجّل':'Log','لسّا':'Not yet','كبسة وحدة: صلّيت · كبستين: بجماعة':'One tap: prayed · two taps: in congregation',
 'صليتها بجماعة':'prayed in congregation','صليتها':'prayed','ما سجّلتها':'not logged',
 'وِردي':'My wird','أذكار المساء':'Evening adhkar','أذكار الصباح':'Morning adhkar','خلّصتها اليوم':'Done today','ما خلّصتها بعد':'Not done yet','✓ الصباح':'✓ Morning','○ الصباح':'○ Morning','✓ المساء':'✓ Evening','○ المساء':'○ Evening',
 'الصيام':'Fasting','اليوم من الأيام اللي يُستحبّ صيامها.':'Today is a recommended day to fast.','ما في يوم مستحبّ قريب.':'No recommended fasting day soon.','صايم اليوم':'Fasting today','صايم؟':'Fasting?',
 'إنت طالب أو معلّم بمسجد؟':'Are you a student or teacher at a mosque?','ادخل بحساب مسجدك لتتابع حلقتك وتسميعك من نفس التطبيق.':'Sign in with your mosque account to follow your circle and recitation in the same app.',
 'حلقتي':'My circle','مواعيدك، تسميعك، وإنجازك بالحلقة.':'Your sessions, recitation and progress in the circle.','إدارة المنصّة':'Platform admin','افتح لوحة سراج.':'Open the Siraj dashboard.','حلقاتي':'My circles','افتح لوحة المسجد: الحلقات والطلاب.':'Open the mosque dashboard: circles and students.',
 'بدها تقييم':'Needs rating','موعدك القادم':'Your next session','جلسة هلّق':'Session now','موعد التسميع القادم · اليوم':'Next recitation · today','التسميع الفردي':'Individual recitation','ما في مواعيد باقية اليوم':'No sessions left today','سجّل الجلسة':'Log the session','افتح الجلسة':'Open the session','كل المواعيد':'All sessions','طلابي':'My students','بلا تقييم':'Unrated','جلسات اليوم':'Today\u2019s sessions','جلسات بلا تقييم':'Unrated sessions','قيّم':'Rate','لوحة المسجد':'Mosque dashboard','الحلقات، الطلاب، والمواعيد.':'Circles, students and sessions.',
 'أحد':'Sun','إثنين':'Mon','ثلاثاء':'Tue','أربعاء':'Wed','خميس':'Thu','جمعة':'Fri','سبت':'Sat',
 // prayers and places
 'الفجر':'Fajr','الشروق':'Sunrise','الظهر':'Dhuhr','العصر':'Asr','المغرب':'Maghrib','العشاء':'Isha','الضحى':'Duha','الوتر':'Witr','قيام الليل':'Night prayer','سنّة الفجر':'Sunnah of Fajr','سنّة الظهر':'Sunnah of Dhuhr','بعدية المغرب':'After Maghrib','بعدية العشاء':'After Isha',
 'ركعتان قبل الفجر':'Two rakahs before Fajr','أربع ركعات':'Four rakahs','ركعتان':'Two rakahs','بعد الشروق بربع ساعة':'15 min after sunrise','ولو ركعتين':'even two rakahs','ركعة أو أكثر':'One rakah or more',
 'بيروت':'Beirut','صيدا':'Saida','صور':'Tyre','طرابلس':'Tripoli','زحلة':'Zahle','النبطية':'Nabatieh','عكار':'Akkar','موقعك':'Your location','موقعي':'My location','توقيت مسجدك':'Your mosque\u2019s times','توقيت':'Times of','تقريبي':'approximate',
 // moment panel
 'تقبّل الله':'May Allah accept it','تقبّل الله منك':'May Allah accept it from you','صلاة':'Prayer','وقتها مضى. إذا صلّيتها سجّلها، وإلا اقضيها هلّق.':'Its time has passed. Log it if you prayed, or make it up now.','دخل وقتها، سجّلها إذا صلّيت.':'Its time has come in. Log it once you pray.',
 'حصن يومك من أوّله.':'Protect your day from its start.','ختام نهارك بذكر الله.':'Close your day with the remembrance of Allah.','صلاة الضحى':'Duha prayer','وقتها هلّق، ولو ركعتين.':'It is time now, even two rakahs.','صلّيتها':'I prayed it','صلّيته':'I prayed it','الوتر قبل النوم':'Witr before sleep','ركعة أو أكثر تختم فيها ليلك.':'One rakah or more to close your night.','أذكار النوم':'Sleep adhkar',
 'يوم يُستحبّ صيامه، فيك تنويه من هلّق.':'is a recommended fasting day; you can intend it now.','وِردك اليوم':'Today\u2019s wird','كمّل القراءة':'Keep reading','آخر الليل':'Late night','بعد الفجر':'After Fajr','بعد الظهر':'After Dhuhr','بعد العصر':'After Asr','بعد المغرب':'After Maghrib','الليل':'Night',
 'ما شاء الله، يومك مرتّب':'Masha Allah, your day is in order','ما في شي فاتك هلّق. ذكر خفيف بيطيّب الوقت.':'Nothing is pending now. A little dhikr makes the time good.','المسبحة':'Tasbeeh','القبلة':'Qibla',
 // mushaf
 'رواية حفص عن عاصم':'Hafs from Asim','التلاوات':'Recitations','تابع من حيث وقفت':'Continue where you stopped','ابدأ القراءة':'Start reading','طريقة العرض':'View','السور':'Surahs','الأجزاء':'Juz','ابحث عن سورة':'Search for a surah','الجزء':'Juz','آية':'ayahs','الآية':'Ayah','سورة':'Surah','من':'of','و':'and',
 'تعذّر تحميل المصحف':'Could not load the Quran','تعذّر تشغيل التلاوة':'Could not play the recitation','ما في إنترنت، حمّل السورة لتسمعها بلا إنترنت':'No internet. Download the surah to hear it offline.','تصغير الخط':'Smaller text','تكبير الخط':'Bigger text','عم نحمّل المصحف…':'Loading the Quran…',
 'شكل القراءة':'Reading view','صفحات':'Pages','مجوّد':'Tajweed','نص':'Text','ترجمة':'Translation','وصلت لهون':'I stopped here','استمع':'Listen','تفسير':'Tafsir','وقّف التلاوة':'Stop recitation','استمع للسورة':'Listen to the surah','القارئ':'Reciter','وقّف التحميل':'Stop download','السورة محمّلة على جهازك':'Surah saved on your device','حمّل السورة لتسمعها بلا إنترنت':'Download the surah to hear it offline',
 'كبوس على كلمة لتختار آيتها':'Tap a word to pick its ayah','كبوس على آية لتعلّم وقفتك أو تسمعها':'Tap an ayah to mark your place or hear it',
 'ما قدرت حمّل صفحات المصحف، تأكد من الإنترنت':'Could not load the mushaf pages. Check your internet.','ما قدرت حمّل الصفحة، تأكد من الإنترنت':'Could not load the page. Check your internet.','عم نحمّل الصفحة…':'Loading the page…','الصفحة الجاية':'Next page','الصفحة القبل':'Previous page',
 'مصحف المدينة، طبعة ١٤٢١هـ، مجمع الملك فهد · من مكتبة QUL':'Madina Mushaf, 1421H print, King Fahd Complex · from QUL',
 'غنّة':'Ghunnah','إخفاء':'Ikhfa','إدغام بغنّة':'Idgham with ghunnah','إدغام بلا غنّة':'Idgham without ghunnah','إقلاب':'Iqlab','قلقلة':'Qalqalah','مدّ طبيعي':'Natural madd','مدّ واجب أو جائز':'Required or allowed madd','مدّ لازم':'Necessary madd','لا يُلفظ':'Silent',
 'ما قدرت حمّل التجويد، تأكد من الإنترنت':'Could not load the tajweed text. Check your internet.','عم نحمّل التجويد…':'Loading tajweed…','ألوان التجويد':'Tajweed colours','تجويد مجمع الملك فهد (QPC Hafs) · من مكتبة QUL':'King Fahd Complex tajweed (QPC Hafs) · from QUL',
 'عم نحمّل الترجمة…':'Loading the translation…','ما قدرت حمّل الترجمة، تأكد من الإنترنت':'Could not load the translation. Check your internet.','ترجمة صحيح إنترناشيونال (Saheeh International) · من QuranEnc عبر مكتبة QUL':'Saheeh International translation · QuranEnc, via QUL',
 // recitations
 'مرتّل':'Murattal','محمود خليل الحصري':'Mahmoud Khalil Al-Husary','محمد صدّيق المنشاوي':'Muhammad Siddiq Al-Minshawi','علي بن عبد الرحمن الحذيفي':'Ali Al-Hudhaifi','عبد الرحمن السديس':'Abdur-Rahman As-Sudais','سعد الغامدي':'Saad Al-Ghamdi','ماهر المعيقلي':'Maher Al-Muaiqly','ياسر الدوسري':'Yasser Ad-Dossary','أحمد بن علي العجمي':'Ahmad Al-Ajmy','خليفة الطنيجي':'Khalifa At-Tunaiji','عبد الباسط عبد الصمد':'Abdul Basit Abdus-Samad',
 'محمود خليل الحصري (مجوّد)':'Mahmoud Khalil Al-Husary (Mujawwad)','محمد صدّيق المنشاوي (مجوّد)':'Muhammad Siddiq Al-Minshawi (Mujawwad)','عبد الباسط عبد الصمد (مجوّد)':'Abdul Basit Abdus-Samad (Mujawwad)','(مجوّد)':'(Mujawwad)',
 'هالمتصفح ما بيقدر يحفظ التلاوات':'This browser cannot save recitations','التحميل وقف، تأكّد من الإنترنت وجرّب كمان مرّة':'The download stopped. Check your internet and try again.','وقّفت التحميل':'Download stopped','تحمّلت، بتشتغل بلا إنترنت':'Downloaded, it plays offline','ما زبط التحميل':'The download failed',
 'اختار القارئ اللي بتحب تسمعه بالمصحف. إذا حمّلت المصحف كامل، بيشتغل بلا إنترنت على هالجهاز.':'Pick the reciter you like to hear in the mushaf. Download the whole Quran and it plays offline on this device.','محمّل كامل':'fully downloaded','وقّف':'Stop','اسمع':'Listen to','امسح تحميل':'Delete download of','حمّل المصحف كامل بصوت':'Download the whole Quran by',
 'التلاوات من موقع EveryAyah. التحميل الكامل بياخد مساحة كبيرة (مئات الميغابايت)، وخلّي الصفحة مفتوحة لحتى يخلص.':'Recitations from EveryAyah. A full download takes a lot of space (hundreds of MB); keep the page open until it finishes.',
 // tafsir
 'عن السورة':'About the surah','تعذّر تحميل التفسير، تأكّد من الإنترنت':'Could not load the tafsir. Check your internet.','تفسير الآية':'Tafsir of ayah','سكّر التفسير':'Close tafsir','الآية القبل':'Previous ayah','الآية الجاية':'Next ayah','التفسير':'Tafsir','الميسّر':'Al-Muyassar','الطبري':'Al-Tabari','الترجمة':'English','عم نحمّل التفسير…':'Loading tafsir…',
 'ما في تفسير لهالآية بهالكتاب، شوف الآية اللي قبلها أو بعدها.':'This book has no tafsir for this ayah; see the ayah before or after it.','جامع البيان عن تأويل آي القرآن، للإمام الطبري':'Jami al-Bayan by Imam al-Tabari','التفسير الميسّر، مجمع الملك فهد':'Al-Tafsir al-Muyassar, King Fahd Complex','من مكتبة QUL':'from QUL',
 // adhkar, tasbeeh, qibla
 'الصباح':'Morning','المساء':'Evening','بعد الصلاة':'After prayer','النوم':'Sleep','الأذكار':'Adhkar','نوع الأذكار':'Adhkar type','ابدأ من جديد':'Start again','ذكر':'Dhikr','المصدر: أذكاري · مسجدي':'Source: Athkari · Masjidi','خلّصت أذكار':'You finished the adhkar of',
 'سبّح، العدد':'Tasbeeh, count','بلا حدّ':'No limit','صفّر العدّاد':'Reset counter','الرقية العامة':'General ruqyah','الحسد':'Envy','العين':'Evil eye','السحر':'Magic','المس':'Possession','القلق والاكتئاب':'Anxiety and depression','سبحان الله':'Subhan Allah','الحمدلله':'Alhamdulillah','لا اله الا الله':'La ilaha illa Allah','الله أكبر':'Allahu Akbar','لا حول ولا قوة الا بالله':'La hawla wa la quwwata illa billah','اللهم صلي وسلم على نبينا محمد':'Allahumma salli wa sallim ala nabiyyina Muhammad',
 'جهازك ما فيه بوصلة. استعمل الزاوية من الشمال.':'Your device has no compass. Use the angle from north.','لازم تسمح بالحركة لتشتغل البوصلة.':'Allow motion access for the compass to work.','دوّر التلفون لحتى يصير السهم الدهبي لفوق.':'Turn the phone until the gold arrow points up.','ما قدرنا نشغّل البوصلة.':'We could not start the compass.','اتجاه القبلة':'Qibla direction','من الشمال':'from north','ش':'N','شر':'E','ج':'S','غ':'W',
 'إنت باتجاه القبلة، تقبّل الله':'You are facing the qibla, may Allah accept','السهم الدهبي بيدلّ عالقبلة لما يكون أعلى الشاشة للشمال.':'The gold arrow shows the qibla when the top of the screen faces north.','شغّل البوصلة':'Start the compass','بوصلة بتدلّك عالكعبة من مكانك':'A compass that points you to the Kaaba',
 // worship
 'سجلّك محفوظ على هالجهاز':'Your record is saved on this device','العبادات':'Worship','الصلاة':'Prayer','النوافل':'Nawafil','الختمة':'Khatma','صلوات هالأسبوع':'Prayers this week','أيام كاملة متتالية':'Full days in a row','آخر 7 أيام':'Last 7 days',
 'فيك تصحّح أي يوم: كبسة صلّيت، كبستين بجماعة، تلاتة تمسح.':'You can fix any day: one tap prayed, two in congregation, three clears.','نوافل اليوم':'Today\u2019s nawafil','أيام صمتها بآخر 30 يوم':'days fasted in the last 30 days','سجّل صيام اليوم':'Log today\u2019s fast','أيام قادمة يُستحبّ صيامها':'Upcoming recommended fasting days','صيام':'Fast of','آخر 14 يوم':'Last 14 days',
 '10 أيام':'10 days','15 يوم':'15 days','شهر':'1 month','شهرين':'2 months','4 أشهر':'4 months','من الختمة':'of the khatma','علّم وقفتك بالمصحف كل ما تقرأ، وسراج بيحسبلك الختمة.':'Mark your place in the mushaf when you read, and Siraj tracks your khatma.','ختمة كل':'Khatma every','متأكد؟ كبوس كمان مرّة لتبدأ من الفاتحة':'Sure? Tap again to start from Al-Fatihah','ابدأ ختمة جديدة':'Start a new khatma',
 'أول أيام الصيام':'First day of fasting','بداية السنة الهجرية':'Islamic New Year','بداية شهر رمضان':'Start of Ramadan','عيد الأضحى':'Eid al-Adha','عيد الفطر':'Eid al-Fitr','يوم عاشوراء':'Day of Ashura','يوم عرفة':'Day of Arafah','الإثنين':'Monday','الخميس':'Thursday','الأيام البيض':'White days',
 // account
 'طالب':'Student','معلّم':'Teacher','مشرف':'Supervisor','المشرف الأساسي':'Main supervisor','مدير المنصّة':'Platform owner','مشرف المنصّة':'Platform supervisor','جهازك ما بيدعم تحديد الموقع':'Your device does not support location','عم نحدّد موقعك…':'Finding your location…','ما قدرنا نحدّد موقعك. اختار مدينة.':'We could not find your location. Pick a city.',
 'زائر':'Guest','حساب سراج':'Siraj account','عم تتصفّح سراج زائر. سجلّك محفوظ على هالجهاز.':'You are browsing Siraj as a guest. Your record is saved on this device.','لوحة سراج':'Siraj dashboard','حلقاتك وإدارة المسجد':'Your circles and mosque admin','ادخل بحساب مسجدك':'Sign in with your mosque account','لتتابع حلقتك وتسميعك وتاخد مواقيت مسجدك.':'to follow your circle and recitation and get your mosque\u2019s prayer times.',
 'شو منناديك؟':'What should we call you?','اسمك (اختياري)':'Your name (optional)','اسمك':'Your name','مواقيت الصلاة':'Prayer times','المواقيت محسوبة على الجهاز وتقريبية. لما تدخل بحساب مسجدك بتطلعلك مواقيت مسجدك.':'Times are calculated on the device and approximate. Sign in with your mosque account to see your mosque\u2019s times.',
 'متأكد؟ كبوس كمان مرّة، ما بيرجع':'Sure? Tap again, it cannot be undone','امسح سجلّي من هالجهاز':'Clear my record from this device','سِراج · نسخة تجريبية':'Siraj · beta','الأصوات':'Sounds','رنّة لما تخلّص ذكر، أو تثبت عالقبلة':'A chime when you finish a dhikr or lock onto the qibla','انمسح سجلّك من هالجهاز':'Your record was cleared from this device','اللغة':'Language',
 // recitation session
 'الحفظ والثبات':'Memorisation','أحكام التجويد':'Tajweed rules','جودة الأداء':'Delivery','ما انحفظت الجلسة، جرّب كمان مرة':'The session was not saved, try again','ما قدرت حمّل خريطة الحفظ':'Could not load the memorisation map','تغيّر الطالب بهالموعد، سكّر وافتح من جديد':'The student changed for this slot; close and open again','اعتمدت التقييم':'Rating approved','انحفظت الجلسة':'Session saved',
'أكّد وما حضر':'Confirm absent','ما حضر':'Absent','معتمد':'Approved','مقيّم':'Rated','معتذر':'Excused','أكّد الحضور':'Confirm attendance','ما ردّ بعد':'No reply yet','جلسة تسميع':'Recitation session','هالجلسة مسجّلة إنو الطالب ما حضر.':'This session is logged as student absent.','رجّعتها جلسة عادية':'Back to a normal session',
 'هالطالب مش مسند إلك، ما فيك تقيّمه من هون.':'This student is not assigned to you; you cannot rate them here.','بتقدر تقيّم هالجلسة بس يبلّش موعدها.':'You can rate this session once it starts.','هالتقييم معتمد نهائي، تعديله من الإدارة.':'This rating is final; only admins can change it.','التقييم':'Rating','ما تقيّم':'Not rated','من 5':'of 5',
 'شو سمّع':'What was recited','مثلًا: البقرة من 1 لـ 10':'e.g. Al-Baqarah 1 to 10','أحسن أداء بسورة':'Best delivery in surah','(اختياري)':'(optional)','اختار السورة':'Pick the surah','ملاحظات المعلّم':'Teacher\u2019s notes','بتطلع للطالب مع التقييم':'The student sees these with the rating','خريطة الحفظ':'Memorisation map','إذا حفظ شي جديد':'If something new was memorised','جرّب كمان مرة':'Try again','عم حمّل خريطة الحفظ…':'Loading the memorisation map…',
 'احفظ التعديل':'Save changes','احفظ الجلسة':'Save session','أكّد: بعد الاعتماد المعلّم ما بيعدّل':'Confirm: after approval the teacher cannot edit','اعتماد نهائي':'Final approval','سجّلت إنو ما حضر':'Logged as absent','قيّم محور واحد عالأقل لتحفظ.':'Rate at least one area to save.','سمّع':'Recited','ط':'S',
 // added for 2.0: welcome, language, translation
 'أهلا فيك بسِراج':'Welcome to Siraj','قرآنك وصلاتك وأذكارك وحلقتك، بمكان واحد.':'Your Quran, prayers, adhkar and circle, in one place.','اختار لغتك':'Choose your language','عرّفنا عن حالك':'Tell us about yourself','ابدأ بدون حساب':'Start without an account','ملوّن':'Colour','مصحف المدينة الملوّن بأحكام التجويد، مجمع الملك فهد · من مكتبة QUL':'Madina Mushaf in tajweed colours, King Fahd Complex · from QUL','مواعيد اليوم':'sessions today','السبب':'Reason','أقرب يوم يُستحبّ صيامه':'Next recommended fast',
 'بيّن كلمة السر':'Show password','خبّي كلمة السر':'Hide password',
 'الطبري للمتقدّمين':'Tabari (advanced)','تفسير موسّع للمتقدّمين. إذا بعدك عم تبلّش، الميسّر أسهل.':'A detailed tafsir for advanced readers. If you are just starting, Al-Muyassar is easier.',
 'اعمل حساب':'Create account','ادخل':'Sign in','سجلّك على هالجهاز بينحفظ بحسابك، وبيضلّ معك على أي جهاز.':'Your record on this device is saved to your account and goes with you on any device.','الإيميل':'Email','كلمة السر (8 أحرف أو أكثر)':'Password (8 characters or more)','كلمة السر':'Password','ابعتلي رمز التأكيد':'Send me the confirmation code','لحظة…':'One moment…','رمز التأكيد':'Confirmation code','بعتنالك رمز من 6 أرقام عالإيميل.':'We emailed you a 6-digit code.','أكّد الحساب':'Confirm account','ابعت رمز جديد':'Send a new code','رجوع':'Back','ما وصل؟ شوف بالـ Spam.':'Didn’t get it? Check your spam folder.','الإيميل أو اسم المستخدم':'Email or username','حساب مسجد؟ ادخل من صفحة المسجد':'Mosque account? Sign in on the mosque page','بعتنالك رمز جديد.':'We sent you a new code.','صار خطأ. جرّب كمان مرّة.':'Something went wrong. Try again.','حساب بالإيميل، أو حساب مسجدك لتتابع حلقتك.':'An email account, or your mosque account to follow your circle.','حساب بالإيميل وكلمة سر، وسجلّك بيضلّ معك على أي جهاز.':'An account with email and password, and your record stays with you on any device.','حساب شخصي':'Personal account','سجلّك محفوظ بحسابك':'Your record is saved to your account','اطلع':'Sign out','امسح حسابي':'Delete my account','بينمسح الحساب وسجلّك المحفوظ فيه. اكتب كلمة السر لتأكّد.':'This deletes the account and the record saved in it. Type your password to confirm.','امسح الحساب نهائيًا':'Delete account for good','الرمز مش صحيح':'The code is not right','هالإيميل إلو حساب. ادخل فيه.':'This email already has an account. Sign in to it.','تحقّق من الإيميل':'Check the email address','كلمة السر لازم تكون 8 أحرف أو أكثر':'The password needs 8 characters or more','انتهت صلاحية الرمز. اطلب رمز جديد.':'The code has expired. Ask for a new one.','الحساب بالإيميل مش مفعّل بعد.':'Email accounts are not switched on yet.','ما قدرنا نبعت الإيميل هلّق. جرّب بعد شوي.':'We couldn’t send the email just now. Try again shortly.','اسم المستخدم أو كلمة السر غير صحيح':'The username or password is not right','اكتب الرمز من 6 أرقام':'Type the 6-digit code','اكتب اسمك':'Write your name','كلمة السر غلط':'Wrong password','بدون حساب، سجلّك بيضلّ محفوظ على هالجهاز بس.':'Without an account, your record stays on this device only.','ادخل بحسابك':'Sign in','حساب بالإيميل':'Email account','قريبًا':'Coming soon',
 'احفظ سجلّك بحساب':'Save your record in an account','حساب بالإيميل وكلمة سر، وسجلّك بيضلّ معك على أي جهاز. قريبًا.':'An email account with a password keeps your record with you on any device. Coming soon.',
 'سِراج 2.0 «مِشكاة»':'Siraj 2.0 "Mishkat"','من QuranEnc عبر مكتبة QUL':'from QuranEnc via QUL','تابع من':'Continue from','مجموع تسبيحك اليوم':'Your tasbeeh today','تسبيحة، العدد':'Tasbeeh, count',
 'أذكار الاستيقاظ':'Waking adhkar','أذكار الصلاة':'Prayer adhkar','الرقية الشرعية':'Ruqyah','جوامع الدعاء':'Comprehensive duas','الأذكار المطلقة':'General dhikr','أستغفر الله':'Astaghfirullah','تاسوعاء':'Tasua','عاشوراء':'Ashura',
 'إبراهيم ووك':'Ibrahim Walk','ترجمة إنكليزية':'English translation','إبراهيم ووك (ترجمة إنكليزية)':'Ibrahim Walk (English translation)','(ترجمة إنكليزية)':'(English translation)',
};

/* Sentences with numbers or names in them. The English is the template that each language translates. */
const PATTERNS:[RegExp,string][]=[
 [/^الآية (\d+)$/,'Ayah $1'],[/^(\d[\d,]*) آية$/,'$1 ayahs'],[/^الجزء (\d+)$/,'Juz $1'],[/^صفحة (\d+)$/,'Page $1'],[/^(\d+) من 5$/,'$1 of 5'],[/^(\d[\d,]*) آية باليوم$/,'$1 ayahs a day'],[/^(\d+)٪$/,'$1%'],[/^من (\d[\d,]*)$/,'of $1'],
 [/^بعد (\d+) دقيقة$/,'in $1 min'],[/^بعد ساعة و(\d+) دقيقة$/,'in 1 h $1 min'],[/^بعد ساعتين و(\d+) دقيقة$/,'in 2 h $1 min'],[/^بعد (\d+) ساعات و(\d+) دقيقة$/,'in $1 h $2 min'],[/^بعد ساعة$/,'in 1 hour'],[/^بعد ساعتين$/,'in 2 hours'],[/^بعد (\d+) ساعات$/,'in $1 hours'],
 [/^باقيلك (\d[\d,]*) آية لتخلّص وردك\.$/,'$1 ayahs left to finish your wird.'],[/^علّمت وقفتك عند الآية (\d+)$/,'Your place is marked at ayah $1'],
 [/^قرأت (\d[\d,]*) آية من (\d[\d,]*)\. إذا ضلّيت (\d[\d,]*) آية باليوم بتختم بعد (\d[\d,]*) يوم\.$/,'You have read $1 of $2 ayahs. At $3 ayahs a day you will finish in $4 days.'],
 [/^تحمّلوا كلّهن إلا (\d[\d,]*) آية، جرّب كمان مرّة لتكمّلهن$/,'All downloaded except $1 ayahs; try again to finish them'],[/^محمّل (\d+)%$/,'$1% downloaded'],
 [/^تفسير الآية (\d+)$/,'Tafsir of ayah $1'],[/^(\d+) صلوات ما سجّلتها$/,'$1 prayers not logged yet'],[/^ذكر (\d+) من (\d+)$/,'Dhikr $1 of $2'],[/^من (\d+) يوم$/,'of $1 days'],
 [/^سورة (\S.*)$/,'Surah $1'],[/^تقبّل الله، صلاة (\S+) بجماعة$/,'May Allah accept: $1 in congregation'],[/^تقبّل الله، سجّلت صلاة (\S+)$/,'May Allah accept: $1 logged'],
 [/^ترجمة معاني القرآن: (\S.*)$/,'Translation of the meanings: $1'],[/^تسبيحة، العدد (\d+)$/,'Tasbeeh, count $1'],[/^سبّح، العدد (\d+)$/,'Tasbeeh, count $1'],[/^(\S+): (\d+)$/,'$1 $2'],
 [/^خلّصت أذكار (\S.*)$/,'You finished the $1 adhkar'],[/^توقيت (\S.*)$/,'Times of $1'],[/^صيام (\S.*)$/,'Fast of $1'],
];
const H24=new Set<Lang>(['tr','fa','id','fr','it','es','ru']);

/* Month and day names from Arabic dates that slipped through; each is swapped one by one. */
const WORDS:[string,string][]=[
 ['كانون الثاني','January'],['شباط','February'],['آذار','March'],['نيسان','April'],['أيار','May'],['حزيران','June'],['تموز','July'],['آب','August'],['أيلول','September'],['تشرين الأول','October'],['تشرين الثاني','November'],['كانون الأول','December'],
 ['الأحد','Sunday'],['الإثنين','Monday'],['الاثنين','Monday'],['الثلاثاء','Tuesday'],['الأربعاء','Wednesday'],['الخميس','Thursday'],['الجمعة','Friday'],['السبت','Saturday'],
 ['محرّم','Muharram'],['محرم','Muharram'],['صفر','Safar'],['ربيع الأول','Rabi I'],['ربيع الآخر','Rabi II'],['جمادى الأولى','Jumada I'],['جمادى الآخرة','Jumada II'],['رجب','Rajab'],['شعبان','Shaban'],['رمضان','Ramadan'],['شوّال','Shawwal'],['شوال','Shawwal'],['ذو القعدة','Dhu al-Qadah'],['ذو الحجة','Dhu al-Hijjah'],
 ['هـ','AH'],['بكرا','tomorrow'],['أيام','days'],['يوم','days'],
];

const AR=/[\u0600-\u06FF]/;
const NAMES=new Map<string,number>();
export function setSurahNames(names:readonly {name:string}[]){names.forEach((s,i)=>NAMES.set(s.name,i))}
/** A surah's name in the chosen language: Latin letters, or Arabic for Persian. */
const surahName=(ar:string)=>{const i=NAMES.get(ar);return i===undefined?null:current==='fa'?ar:SURAH_EN[i]};
const swapDigits=(s:string)=>s.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
function clock(h:number,m:string,pm:boolean){const H=(h%12)+(pm?12:0);return H24.has(current)?String(H).padStart(2,'0')+':'+m:(H%12||12)+':'+m+(pm?' PM':' AM')}
function core(t:string):string|null{
 if(t in EXACT)return say(EXACT[t]);
 const sn=surahName(t);if(sn)return sn;
 const tm=/^(\d{1,2}):(\d{2}) ([صم])$/.exec(t);if(tm)return clock(+tm[1],tm[2],tm[3]==='م');
 for(const [re,rep] of PATTERNS){const m=re.exec(t);if(!m)continue;
  const args=m.slice(1).map(v=>surahName(v)??(v in EXACT?say(EXACT[v]):v));
  const out=say(rep).replace(/\$(\d)/g,(_,n)=>args[+n-1]??'');return AR.test(out)&&current!=='fa'?null:out}
 const two=t.split(' ');if(two.length===2&&two.every(w=>w in EXACT))return two.map(w=>say(EXACT[w])).join(' ');
 if(current==='fa')return null;
 let w=swapDigits(t);for(const [a,b] of WORDS)w=w.split(a).join(say(b));
 return AR.test(w)?null:w;
}
/** A piece of the app's Arabic text in the chosen language, or null when it is not listed. (Named for English, its first language.) */
export function toEnglish(s:string):string|null{
 if(current==='ar'||!AR.test(s))return null;
 const whole=s.trim(),at=s.indexOf(whole);
 if(whole in EXACT)return s.slice(0,at)+say(EXACT[whole])+s.slice(at+whole.length);
 for(const [re,rep] of PATTERNS)if(re.test(whole)){const out=core(whole);if(out!==null)return s.slice(0,at)+out+s.slice(at+whole.length)}
 const m=/^([\s·:،,(\-–○✓]*)([\s\S]*?)([\s·:،,).\-–]*)$/.exec(s);if(!m)return null;
 const [,pre,body,post]=m;if(!body)return null;
 const parts=body.split(/\s+·\s+/);
 const done=parts.map(p=>core(p.trim()));if(done.some(d=>d===null))return null;
 const comma=current==='fa'?'،':',';
 return pre.replace(/،/g,comma)+done.join(' · ')+post.replace(/،/g,comma);
}

/* Text that is Quran, dhikr or tafsir stays as it is. */
const KEEP='.sj-dhikr > p,.sj-dhikr small,.sj-ayahs,.sj-mpage-lines,.sj-tafsir-text p,.sj-tafsir-ayah,.sj-basmala,blockquote,.sj-phrase,.sj-adhkar-text,.sj-tr,[data-keep]';
const ATTRS=['aria-label','placeholder','title'];
/** Translate the app in place while it shows in English. Returns a stop function. */
export function translateDom(root:HTMLElement):()=>void{
 const done=new WeakMap<Node,string>();
 const fixText=(n:Text)=>{const p=n.parentElement;if(!p||p.closest(KEEP))return;const v=n.nodeValue||'';if(done.get(n)===v)return;const sn=p.closest('.sj-surah-name,[data-surah]')&&current!=='ar'?surahName(v.trim()):null;const e=sn?v.replace(v.trim(),sn):toEnglish(v);if(e!==null&&e!==v){done.set(n,e);n.nodeValue=e}};
 const fixEl=(el:Element)=>{if(el.closest(KEEP))return;for(const a of ATTRS){const v=el.getAttribute(a);if(v){const e=toEnglish(v);if(e!==null&&e!==v)el.setAttribute(a,e)}}
  if(el instanceof HTMLOptionElement){const e=toEnglish(el.text);if(e!==null)el.text=e}};
 const walk=(node:Node)=>{if(node.nodeType===3){fixText(node as Text);return}if(node.nodeType!==1)return;const el=node as Element;fixEl(el);
  const tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n:Node|null;while((n=tw.nextNode())){if(n.nodeType===3)fixText(n as Text);else fixEl(n as Element)}};
 walk(root);
 const obs=new MutationObserver(list=>{for(const m of list){if(m.type==='characterData')fixText(m.target as Text);else if(m.type==='attributes')fixEl(m.target as Element);else m.addedNodes.forEach(walk)}});
 obs.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
 return()=>obs.disconnect();
}
