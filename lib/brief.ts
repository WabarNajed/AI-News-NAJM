import { dedupe, safeUrl } from "./news-utils";
import type { Article, Brief } from "./types";
const normalize = (text: string) => text.replace(/[\u064b-\u065f\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const tokens = (title: string) => new Set(normalize(title).split(/\s+/).filter((word) => word.length > 2 && !["تعلن", "تصدر", "صدور", "عدد"].includes(word)));
function similar(a: string, b: string) {
  const left = tokens(a), right = tokens(b);
  const intersection = [...left].filter((word) => right.has(word)).length;
  return intersection / Math.max(1, Math.min(left.size, right.size)) >= 0.75;
}
const topics = [
  { label: "السياسة النقدية والسيولة", watch: "متابعة تكلفة التمويل والعوائد وأسعار الفائدة.", rank: 10, pattern: /سعر (?:الفائدة|اعادة الشراء)|اسعار الفائدة|البنك المركزي.*(?:فائدة|ريبو|سيولة|نقد)|(?:ساما|الفيدرالي).*الفائدة|التضخم|السياسة النقدية|(?:ضخ|سحب|ادارة) السيولة/ },
  { label: "التنظيم والرقابة", watch: "مراجعة نطاق القرار ومتطلبات الامتثال ومواعيد النفاذ.", rank: 9, pattern: /(?:هيئة التامين|هيئة السوق المالية|هيئة السوق السعودية|نظام التامين|لائحة.*التامين|تنظيم.*التامين).*(?:قرار|لائحة|ترخيص|تراخيص|اعتماد|قواعد|ضوابط|نظام|تعديل|الزام|رقابة|مخالف|حماية|اندماج|استحواذ|افصاح|احكام|حوكمة|متطلبات)/ },
  { label: "التأمين والمطالبات", watch: "متابعة تطورات الطلب والمطالبات وإدارة المخاطر في القطاع.", rank: 8, pattern: /تامين (?:على )?(?:المركبات|السيارات|ضد الغير)|(?:مركبات|سيارات).*التامين|السلامة المرورية|السلامة على الطرق|سلامة الطرق|سلامة المرور|الحوادث المرورية|تقرير (?:الحادث|الحوادث)|مباشرة الحوادث|(?:مطالبات|تعويضات).*(?:تامين|مركبات|حوادث|سيارات)|(?:تامين|مركبات|حوادث|سيارات).*(?:مطالبات|تعويضات)|تسوية مطالبات الحوادث/ },
  { label: "نتائج الشركات والائتمان", watch: "متابعة الربحية والملاءة والمخاطر الائتمانية؛ الرجوع للإفصاح.", rank: 8, pattern: /(?:شركة|شركات|قطاع التامين|التعاونية|ميدغلف|بوبا العربية|تكافل الراجحي|الاعادة السعودية|جي اي جي).*(?:ارباح|خسائر|نتائج|صافي الدخل|اقساط|اندماج|استحواذ|راس مال|ملاءة|تصنيف ائتماني|عقد|اتفاقية|مطالبات|تعويضات)|(?:نتائج|ارباح|خسائر|استثمارات|ملاءة|تصنيف ائتماني).*(?:قطاع التامين|التعاونية|شركة|ميدغلف|بوبا|التامين|الاعادة السعودية)/ },
  { label: "الأسواق والاستثمار", watch: "متابعة حركة الأسواق والتسعير والسيولة دون افتراض اتجاه العائد.", rank: 7, pattern: /مؤشر (?:السوق|تاسي)|(?:^| )تاسي(?: |$)|مؤشرات الاسواق|البورصة|اسواق الاسهم|(?:اسعار|خام) النفط|عوائد (?:السندات|الصكوك|الودائع)|(?:طرح|اصدار|استحقاق) (?:صكوك|سندات)|(?:الناتج المحلي|النمو الاقتصادي|الميزان التجاري|الاقتصاد السعودي)/ },
] as const;
export function classifyBrief(title: string) {
  const text = normalize(title);
  if (/كرة القدم|مباراة|نادي|لاعب|فنان|ممثل/.test(text)) return null;
  // Administrative training and routine fund approvals are not executive developments.
  if (/برامج.*(?:تدريب|تطوير)|حديثي التخرج|(?:طرح وحدات|طرح صندوق|ترخيص مستشار|ممارسة اعمال المشورة)|صندوق تامين استثماري/.test(text)) return null;
  const topic = topics.find((item) => item.pattern.test(text));
  return topic ? { label: topic.label, watch: topic.watch, rank: topic.rank } : null;
}
export function isMarketRelevant(title: string): boolean { return classifyBrief(title) !== null; }
export function buildBrief(articles: Article[], now = Date.now()): Brief {
  const eligible = dedupe(articles.filter((article) => {
    const date = Date.parse(article.publishedAt ?? "");
    return Number.isFinite(date) && date <= now && now - date <= 30 * 86400000 && /[\u0600-\u06ff]/.test(article.title) && safeUrl(article.url) && isMarketRelevant(article.title);
  }));
  const score = (a: Article) => {
    const ageDays = (now - Date.parse(a.publishedAt!)) / 86400000;
    const local = /السعودي|السعودية|ساما|هيئة السوق المالية|هيئة التامين|تاسي|الرياض/.test(normalize(a.title)) || ["ia", "cma", "sama"].includes(a.sourceId);
    return classifyBrief(a.title)!.rank + (a.kind === "announcement" ? 2 : 0) + (local ? 4 : 0) - ageDays;
  };
  eligible.sort((a, b) => score(b) - score(a) || b.publishedAt!.localeCompare(a.publishedAt!) || a.id.localeCompare(b.id));
  const selected: Article[] = [];
  // Ensure diverse material when available, then fill by rank without padding.
  for (const diverse of [true, false]) {
    for (const sourceLimit of [2, 5]) {
      for (const article of eligible) {
        if (selected.length === 5) break;
        if (selected.filter((old) => old.sourceId === article.sourceId).length >= sourceLimit) continue;
        if (selected.some((old) => old.id === article.id || similar(old.title, article.title))) continue;
        if (diverse && selected.some((old) => classifyBrief(old.title)!.label === classifyBrief(article.title)!.label)) continue;
        selected.push(article);
      }
    }
  }
  return {
    status: selected.length ? "ready" : "insufficient",
    generatedAt: selected.length ? new Date(now).toISOString() : null,
    items: selected.map((a) => ({ articleId: a.id, fact: a.title, evidence: a.title, url: a.url, source: a.source, publishedAt: a.publishedAt, topic: classifyBrief(a.title)!.label, watch: classifyBrief(a.title)!.watch, kind: a.kind === "report" && /(?:^| )(?:يتوقع|تتوقع|توقعات|متوقع)(?: |$)/.test(normalize(a.title)) ? "forecast" : a.kind })),
    ...(selected.length === 0 ? { message: "لا توجد مستجدات عربية حديثة مسندة في موضوعات السوق المختارة خلال آخر ٣٠ يومًا." } : selected.length < 3 ? { message: "المستجدات الموثقة أقل من ثلاثة؛ لا نضيف أخبارًا غير مرتبطة لإكمال العدد." } : {}),
  };
}
