const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
const ARABIC_PREFIX = "([وفبلك]?(?:ال)?)?"

type Script = "arabic" | "cyrillic" | "greek" | "devanagari" | "bengali" | "hebrew" | "katakana" | "hangul" | "other"

const ARABIC_TERMS: Record<string, string> = {
  "تايب سكريبت": "TypeScript",
  "جافا سكريبت": "JavaScript",
  "جافاسكريبت": "JavaScript",
  "نود جي اس": "Node.js",
  "نكست جي اس": "Next.js",
  "رياكت جي اس": "React",
  "رياكت": "React",
  "فيو جي اس": "Vue",
  "فيو": "Vue",
  "أوبن كود": "OpenCode",
  "جيت هاب": "GitHub",
  "جيت لاب": "GitLab",
  "بوست جريس": "PostgreSQL",
  "بوستجريس": "PostgreSQL",
  "بوستجرس": "PostgreSQL",
  "ماي اس كيو ال": "MySQL",
  "ماي سيكويل": "MySQL",
  "مونجو دي بي": "MongoDB",
  "مونجو": "MongoDB",
  "ريديس": "Redis",
  "دوكر": "Docker",
  "كوبرنيتس": "Kubernetes",
  "كوبيرنيتيس": "Kubernetes",
  "لينكس": "Linux",
  "لينوكس": "Linux",
  "ويندوز": "Windows",
  "ماك": "macOS",
  "اندرويد": "Android",
  "بايثون": "Python",
  "بيثون": "Python",
  "جافا": "Java",
  "كوتلن": "Kotlin",
  "سويفت": "Swift",
  "رست": "Rust",
  "جولانج": "Go",
  "سي شارب": "C#",
  "سي بلس بلس": "C++",
  "اتش تي ام ال": "HTML",
  "سي اس اس": "CSS",
  "جيسون": "JSON",
  "يامل": "YAML",
  "اكس ام ال": "XML",
  "اس كيو ال": "SQL",
  "سيكويل": "SQL",
  "نو اس كيو ال": "NoSQL",
  "ايه بي اي": "API",
  "يو ار ال": "URL",
  "يو ار اي": "URI",
  "اتش تي تي بي": "HTTP",
  "اتش تي تي بي اس": "HTTPS",
  "سيرفر": "server",
  "كلينت": "client",
  "داتابيز": "database",
  "كاش": "cache",
  "كويري": "query",
  "تيبل": "table",
  "فيلد": "field",
  "ريكورد": "record",
  "ادمن": "admin",
  "اوث": "auth",
  "توكن": "token",
  "سيكريت": "secret",
  "باسورد": "password",
  "يوزرنيم": "username",
  "يوزر": "user",
  "لوغين": "login",
  "لوجين": "login",
  "ساين ان": "sign in",
  "ساين اب": "sign up",
  "اب لوود": "upload",
  "داون لوود": "download",
  "انستال": "install",
  "انستول": "install",
  "اب ديت": "update",
  "ابديت": "update",
  "ديبلوي": "deploy",
  "ديبج": "debug",
  "تست": "test",
  "فايل": "file",
  "فولدر": "folder",
  "باث": "path",
  "بروجكت": "project",
  "برودكت": "product",
  "كومبوننت": "component",
  "فانكشن": "function",
  "فاريابل": "variable",
  "كلاس": "class",
  "موديل": "model",
  "برانتش": "branch",
  "برانش": "branch",
  "كوميت": "commit",
  "ميرج": "merge",
  "ريبو": "repo",
  "ريبوزيتوري": "repository",
  "فرونت اند": "frontend",
  "باك اند": "backend",
  "فول ستاك": "full stack",
  "ديفوبس": "DevOps",
  "سي اي": "CI",
  "سي دي": "CD",
  "بي ار": "PR",
  "اس دي كي": "SDK",
  "اي دي اي": "IDE",
  "سي ال اي": "CLI",
  "يو اي": "UI",
  "يو اكس": "UX",
  "جي بي تي": "GPT",
  "ال ال ام": "LLM",
  "ن بي ام": "npm",
  "بون": "Bun",
  "دينو": "Deno",
  "جيت": "Git",
  "كلاود": "cloud",
  "لوج": "log",
  "ايرور": "error",
  "وورننج": "warning",
  "انفو": "info",
  "ريد مي": "README",
  "مارك داون": "Markdown",
  "كود": "code",
  "باگ": "bug",
  "بيلد": "build",
  "تاسك": "task",
  "ايفنت": "event",
  "روت": "route",
  "كونفيج": "config",
  "ايسو": "issue",
  "بول ريكوست": "pull request",
  "بير ريكويست": "pull request",
  "او سي اكس": "OCX",
  "سي بي يو": "CPU",
  "جي بي يو": "GPU",
  "رام": "RAM",
  "لوكال": "local",
  "ريموت": "remote",
  "الغوريتم": "algorithm",
  "فريمورك": "framework",
  "لايبراري": "library",
  "باكاج": "package",
  "موديول": "module",
  "انترفيس": "interface",
  "ميثود": "method",
  "باراميتر": "parameter",
  "ريتيرن": "return",
  "كول باك": "callback",
  "اسينك": "async",
}

const PERSIAN_TERMS: Record<string, string> = {
  "تایپ اسکریپت": "TypeScript",
  "تایپاسکریپت": "TypeScript",
  "جاوا اسکریپت": "JavaScript",
  "جاوااسکریپت": "JavaScript",
  "ری اکت": "React",
  "ریاکت": "React",
  "نود جی اس": "Node.js",
  "گیت هاب": "GitHub",
  "گیتهاب": "GitHub",
  "پستگرس": "PostgreSQL",
  "پستگرسکیوال": "PostgreSQL",
  "مای اسکیوال": "MySQL",
  "مونگو دی بی": "MongoDB",
  "داکر": "Docker",
  "کوبرنتیز": "Kubernetes",
  "لینوکس": "Linux",
  "ویندوز": "Windows",
  "پایتون": "Python",
  "جاوا": "Java",
  "کاتلین": "Kotlin",
  "گولنگ": "Go",
  "سی شارپ": "C#",
  "سی پلاس پلاس": "C++",
  "اچ تی ام ال": "HTML",
  "سی اس اس": "CSS",
  "جیسون": "JSON",
  "یامل": "YAML",
  "ای پی آی": "API",
  "یو آر ال": "URL",
  "سرور": "server",
  "کلاینت": "client",
  "دیتابیس": "database",
  "فایل": "file",
  "کامیت": "commit",
  "برنچ": "branch",
  "دیپلوی": "deploy",
  "تست": "test",
  "لاگین": "login",
  "ان پی ام": "npm",
}

const URDU_TERMS: Record<string, string> = {
  "ٹائپ اسکرپٹ": "TypeScript",
  "ٹائپسکرپٹ": "TypeScript",
  "جاوا اسکرپٹ": "JavaScript",
  "ری ایکٹ": "React",
  "نوڈ جے ایس": "Node.js",
  "گٹ ہب": "GitHub",
  "گٹہب": "GitHub",
  "پوسٹگریس": "PostgreSQL",
  "مائی ایس کیو ایل": "MySQL",
  "ڈاکر": "Docker",
  "کوبرنیٹیز": "Kubernetes",
  "لینکس": "Linux",
  "ونڈوز": "Windows",
  "پائتھون": "Python",
  "جاوا": "Java",
  "کوٹلن": "Kotlin",
  "گولنگ": "Go",
  "سی شارپ": "C#",
  "سی پلس پلس": "C++",
  "ایچ ٹی ایم ایل": "HTML",
  "سی ایس ایس": "CSS",
  "جے سون": "JSON",
  "وائی ایم ایل": "YAML",
  "اے پی آئی": "API",
  "یو آر ایل": "URL",
  "سرور": "server",
  "کلائنٹ": "client",
  "ڈیٹا بیس": "database",
  "فائل": "file",
  "کمٹ": "commit",
  "برانچ": "branch",
  "ڈپلائے": "deploy",
  "ٹیسٹ": "test",
  "لاگ ان": "login",
  "این پی ایم": "npm",
}

const CYRILLIC_TERMS: Record<string, string> = {
  "тайпскрипт": "TypeScript",
  "тайп скрипт": "TypeScript",
  "джаваскрипт": "JavaScript",
  "джава скрипт": "JavaScript",
  "реакт": "React",
  "нод": "Node.js",
  "ноджс": "Node.js",
  "гитхаб": "GitHub",
  "гит хаб": "GitHub",
  "постгрес": "PostgreSQL",
  "постгресql": "PostgreSQL",
  "майскул": "MySQL",
  "докер": "Docker",
  "кубернетес": "Kubernetes",
  "питон": "Python",
  "джава": "Java",
  "котлин": "Kotlin",
  "раст": "Rust",
  "голанг": "Go",
  "си шарп": "C#",
  "си плюс плюс": "C++",
  "джейсон": "JSON",
  "ямл": "YAML",
  "апи": "API",
  "урл": "URL",
  "хттп": "HTTP",
  "сервер": "server",
  "клиент": "client",
  "кэш": "cache",
  "файл": "file",
  "коммит": "commit",
  "бранч": "branch",
  "мерж": "merge",
  "деплой": "deploy",
  "дебаг": "debug",
  "тест": "test",
  "логин": "login",
  "токен": "token",
}

const GREEK_TERMS: Record<string, string> = {
  "τάιπσκριπτ": "TypeScript",
  "τζάβασκριπτ": "JavaScript",
  "ρίακτ": "React",
  "γκίτχαμπ": "GitHub",
  "πόστγκρες": "PostgreSQL",
  "ντόκερ": "Docker",
  "κουμπερνέτες": "Kubernetes",
  "πάιθον": "Python",
  "τζάβα": "Java",
  "κότλιν": "Kotlin",
  "ράστ": "Rust",
  "γκο": "Go",
  "σίσαρπ": "C#",
  "σίπλαςπλας": "C++",
  "τζέισον": "JSON",
  "γιάμλ": "YAML",
  "άπι": "API",
  "γιουάρελ": "URL",
  "σέρβερ": "server",
  "κλίεντ": "client",
  "κάσε": "cache",
  "φάιλ": "file",
  "κόμμιτ": "commit",
  "μπραντς": "branch",
  "μερτζ": "merge",
  "ντεπλόι": "deploy",
  "ντεμπάγκ": "debug",
  "τεστ": "test",
}

const DEVANAGARI_TERMS: Record<string, string> = {
  "टाइपस्क्रिप्ट": "TypeScript",
  "जावास्क्रिप्ट": "JavaScript",
  "रिएक्ट": "React",
  "नोड जेएस": "Node.js",
  "गिटहब": "GitHub",
  "पोस्टग्रेएसक्यूएल": "PostgreSQL",
  "माईएसक्यूएल": "MySQL",
  "डॉकर": "Docker",
  "कुबरनेटीज": "Kubernetes",
  "पायथन": "Python",
  "जावा": "Java",
  "कोटलिन": "Kotlin",
  "रस्ट": "Rust",
  "गोलांग": "Go",
  "सी शार्प": "C#",
  "सी प्लस प्लस": "C++",
  "जेसन": "JSON",
  "यामल": "YAML",
  "एपीआई": "API",
  "यूआरएल": "URL",
  "सर्वर": "server",
  "क्लाइंट": "client",
  "कैश": "cache",
  "फाइल": "file",
  "कमिट": "commit",
  "ब्रांच": "branch",
  "मर्ज": "merge",
  "डिप्लॉय": "deploy",
  "डीबग": "debug",
  "टेस्ट": "test",
  "लॉगिन": "login",
}

const BENGALI_TERMS: Record<string, string> = {
  "টাইপস্ক্রিপ্ট": "TypeScript",
  "জাভাস্ক্রিপ্ট": "JavaScript",
  "রিঅ্যাক্ট": "React",
  "গিটহাব": "GitHub",
  "পোস্টগ্রেস": "PostgreSQL",
  "ডকার": "Docker",
  "পাইথন": "Python",
}

const HEBREW_TERMS: Record<string, string> = {
  "טייפסקריפט": "TypeScript",
  "ג'אווהסקריפט": "JavaScript",
  "ריאקט": "React",
  "גיטהאב": "GitHub",
  "פוסטגרס": "PostgreSQL",
  "דוקר": "Docker",
  "פייטון": "Python",
}

const KATAKANA_TERMS: Record<string, string> = {
  "タイプスクリプト": "TypeScript",
  "ジャバスクリプト": "JavaScript",
  "リアクト": "React",
  "ギットハブ": "GitHub",
  "ポストグレス": "PostgreSQL",
  "ドッカー": "Docker",
  "パイソン": "Python",
  "ノード": "Node.js",
  "ジェイソン": "JSON",
  "エーピーアイ": "API",
  "サーバー": "server",
  "クライアント": "client",
  "ファイル": "file",
  "コミット": "commit",
  "ブランチ": "branch",
  "マージ": "merge",
  "デプロイ": "deploy",
  "デバッグ": "debug",
  "テスト": "test",
}

const HANGUL_TERMS: Record<string, string> = {
  "타입스크립트": "TypeScript",
  "자바스크립트": "JavaScript",
  "리액트": "React",
  "깃허브": "GitHub",
  "포스트그레스": "PostgreSQL",
  "도커": "Docker",
  "파이썬": "Python",
  "노드": "Node.js",
  "제이슨": "JSON",
  "서버": "server",
  "클라이언트": "client",
  "파일": "file",
  "커밋": "commit",
  "브랜치": "branch",
  "머지": "merge",
  "디플로이": "deploy",
  "디버그": "debug",
  "테스트": "test",
}

const BUILTIN: readonly { readonly key: string; readonly value: string }[] = [
  ...Object.entries(ARABIC_TERMS),
  ...Object.entries(PERSIAN_TERMS),
  ...Object.entries(URDU_TERMS),
  ...Object.entries(CYRILLIC_TERMS),
  ...Object.entries(GREEK_TERMS),
  ...Object.entries(DEVANAGARI_TERMS),
  ...Object.entries(BENGALI_TERMS),
  ...Object.entries(HEBREW_TERMS),
  ...Object.entries(KATAKANA_TERMS),
  ...Object.entries(HANGUL_TERMS),
].map(([key, value]) => ({ key, value }))

export function normalizeArabic(text: string) {
  return text
    .normalize("NFKC")
    .replace(ARABIC_DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىیے]/g, "ي")
    .replace(/[ةہھ]/g, "ه")
    .replace(/ک/g, "ك")
    .replace(/ٹ/g, "ت")
    .replace(/ڈ/g, "د")
    .replace(/ڑ/g, "ر")
    .replace(/ں/g, "ن")
    .trim()
}

// Rewrites known technical loanwords from the major scripts into Latin script.
// Custom mappings cover languages or spellings outside the built-in dictionary.
// Ordinary prose is never translated, and the review dialog remains final.
export function normalizeMixedLanguage(text: string, custom: Record<string, string> = {}) {
  let result = text
  const entries = [
    ...Object.entries(custom).map(([key, value]) => ({ key, value })),
    ...BUILTIN,
  ].sort((a, b) => normalizeKey(b.key).length - normalizeKey(a.key).length)
  for (const entry of entries) {
    const script = scriptOf(entry.key)
    result = result.replace(patternFor(entry.key, script), (_, prefix: string | undefined) => {
      if (script !== "arabic") return entry.value
      // A Latin term does not take the Arabic definite article: "الكود"
      // becomes "code", while a conjunction such as "وال" keeps its "و".
      return `${(prefix ?? "").replace(/ال$/, "")}${entry.value}`
    })
  }
  return result
}

function normalizeKey(key: string) {
  const normalized = key.normalize("NFKC")
  return scriptOf(normalized) === "arabic" ? normalizeArabic(normalized) : normalized
}

function patternFor(key: string, script: Script) {
  const words = normalizeKey(key).split(/\s+/).filter(Boolean)
  const parts = words.map((word) =>
    [...word]
      .map((char) => {
        if (script === "arabic") {
          return `${variants(char)}[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*`
        }
        return escape(char)
      })
      .join(""),
  )
  const prefix = script === "arabic" ? ARABIC_PREFIX : ""
  const flags = script === "cyrillic" || script === "greek" || script === "other" ? "giu" : "gu"
  return new RegExp(`${boundary(script, "start")}${prefix}${parts.join("\\s+")}${boundary(script, "end")}`, flags)
}

function boundary(script: Script, side: "start" | "end") {
  const range: Partial<Record<Script, string>> = {
    arabic: "\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF",
    cyrillic: "\\u0400-\\u04FF",
    greek: "\\u0370-\\u03FF",
    devanagari: "\\u0900-\\u097F",
    bengali: "\\u0980-\\u09FF",
    hebrew: "\\u0590-\\u05FF",
    katakana: "\\u30A0-\\u30FF",
    hangul: "\\uAC00-\\uD7AF",
  }
  const value = range[script]
  if (!value) return side === "start" ? "(?<![\\p{L}\\p{N}])" : "(?![\\p{L}\\p{N}])"
  return side === "start" ? `(?<![${value}])` : `(?![${value}])`
}

function scriptOf(text: string): Script {
  const char = [...text].find((value) => /[\p{L}\p{N}]/u.test(value))
  if (!char) return "other"
  const code = char.codePointAt(0) ?? 0
  if ((code >= 0x0600 && code <= 0x06ff) || (code >= 0x0750 && code <= 0x077f) || (code >= 0x08a0 && code <= 0x08ff))
    return "arabic"
  if (code >= 0x0400 && code <= 0x04ff) return "cyrillic"
  if (code >= 0x0370 && code <= 0x03ff) return "greek"
  if (code >= 0x0900 && code <= 0x097f) return "devanagari"
  if (code >= 0x0980 && code <= 0x09ff) return "bengali"
  if (code >= 0x0590 && code <= 0x05ff) return "hebrew"
  if (code >= 0x30a0 && code <= 0x30ff) return "katakana"
  if (code >= 0xac00 && code <= 0xd7af) return "hangul"
  return "other"
}

function variants(char: string) {
  if (char === "ا") return "[اأإآٱ]"
  if (char === "ي") return "[يىیے]"
  if (char === "ه") return "[هةہھ]"
  if (char === "ك") return "[كک]"
  if (char === "ت") return "[تٹ]"
  if (char === "د") return "[دڈ]"
  if (char === "ر") return "[رڑ]"
  if (char === "ن") return "[نں]"
  return escape(char)
}

function escape(char: string) {
  return "\\^$.*+?()[]{}|".includes(char) ? `\\${char}` : char
}
