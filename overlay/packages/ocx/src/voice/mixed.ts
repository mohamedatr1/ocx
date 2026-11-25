const DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
const ARABIC = /[\u0621-\u064A]/

// Common English/technical terms that Whisper often returns in Arabic script.
// The dictionary is intentionally conservative: it only rewrites known loanwords
// and never translates ordinary Arabic words.
const TERMS: Record<string, string> = {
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
}

const ENTRIES = Object.entries(TERMS)
  .map(([key, value]) => ({ key: normalizeArabic(key), value, pattern: patternFor(key) }))
  .filter((entry) => entry.key.length > 0)
  .sort((a, b) => b.key.length - a.key.length)

export function normalizeArabic(text: string) {
  return text
    .normalize("NFKC")
    .replace(DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim()
}

// Rewrites known Arabic-script technical loanwords into their Latin form while
// leaving ordinary Arabic prose untouched. The transcript review dialog remains
// the final authority: nothing is submitted automatically.
export function normalizeMixedLanguage(text: string) {
  let result = text
  for (const entry of ENTRIES) {
    result = result.replace(entry.pattern, (_, prefix: string | undefined) => `${prefix ?? ""}${entry.value}`)
  }
  return result
}

function patternFor(key: string) {
  const words = normalizeArabic(key).split(/\s+/).filter(Boolean)
  const parts = words.map((word) =>
    [...word]
      .map((char) => `${variants(char)}[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*`)
      .join(""),
  )
  return new RegExp(
    `(?<![\\u0621-\\u064A])([وفبلك]?(?:ال)?)?${parts.join("\\s+")}(?![\\u0621-\\u064A])`,
    "g",
  )
}

function variants(char: string) {
  if (char === "ا") return "[اأإآٱ]"
  if (char === "ي") return "[يى]"
  if (char === "ه") return "[هة]"
  if ("\\^$.*+?()[]{}|".includes(char)) return `\\${char}`
  return char
}

export function isArabicText(text: string) {
  return ARABIC.test(text)
}
