import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { categories, type Article } from "../lib/types";
import { sources } from "../lib/sources";
import { normalizePublicArticle } from "../lib/news-utils";
import { buildBrief } from "../lib/brief";
const date = "2026-12-28T12:00:00Z";
const make = (id: string, title: string, publishedAt = date, url = "https://example.test/" + id): Article => ({ id, title, url, sourceId: "source-"+id, source: "مصدر", summary: null, content: null, publishedAt, retrievedAt: date, updatedAt: date, category: "econ", entity: "جهة عامة", kind: "report", dateOnly: false, language: "ar" });
test("independent brand excludes old logo, source, filter and title", () => {
  const main = readFileSync("components/dashboard.tsx","utf8");
  const layout = readFileSync("app/layout.tsx","utf8");
  assert.doesNotMatch(main+layout, /نجم|najm/i);
  assert.match(main, /تطوير إبراهيم اللهيدي/);
  assert.equal(existsSync("public/images/najm-logo.png"), false);
  assert.ok(!sources.some(s=>s.id==="najm"));
  assert.equal(Object.keys(categories).includes("najm"), false);
});
test("legacy cached article and its related coverage retain facts and use neutral category", () => {
  const old = {...make("old","خبر عام"), category:"najm"} as unknown as Article;
  const result = normalizePublicArticle({...old, related:[old]});
  assert.equal(result.category,"sector");
  assert.equal(result.related?.[0].category,"sector");
  assert.equal(result.title,old.title);
  assert.equal(old.category as string,"najm");
});
test("editorial categories preserve source title, exclude unsourced and urgent-looking unrelated stories",()=>{
  const a = [
    make("rate","البنك المركزي يخفض أسعار الفائدة"),
    make("reg","هيئة التأمين تقر ضوابط المطالبات"),
    make("market","مؤشر السوق الرئيسية يرتفع"),
    make("insurance","ارتفاع تعويضات التأمين على المركبات"),
    make("company","التعاونية تعلن نتائجها المالية"),
    make("sports","نجم كرة القدم يعلن انتقاله إلى فريق جديد"),
    make("undated","البنك المركزي يرفع أسعار الفائدة",""),
    make("bad","هيئة التأمين تعلن قرارًا جديدًا",date,"javascript:alert(1)"),
    make("old","هيئة التأمين تصدر لائحة في السوق","2026-10-01"),
  ];
  const brief = buildBrief(a,Date.parse("2026-12-29T12:00:00Z"));
  assert.equal(brief.items.length,5);
  assert.equal(new Set(brief.items.map(i=>i.topic)).size,5);
  assert.ok(brief.items.every(i=>i.fact===a.find(x=>x.id===i.articleId)?.title && i.fact===i.evidence));
  assert.ok(brief.items.every(i=>i.watch && i.watch.includes("متابعة") || i.watch.includes("مراجعة")));
  assert.ok(!brief.items.some(i=>["sports","undated","bad","old"].includes(i.articleId)));
});

test("local material is prioritized, regulatory disclosures and forecasts are labelled accurately", () => {
  const now=Date.parse("2026-12-29T12:00:00Z");
  const articles=[make("international","البنك المركزي الكوري يتوقع ارتفاع التضخم"),
    make("local","هيئة السوق السعودية تعتمد الأحكام التنظيمية المرتبطة برفع مستوى الإفصاح"),
    make("local-rate","البنك المركزي السعودي يعلن تعديل أسعار الفائدة")];
  const brief=buildBrief(articles,now);
  assert.notEqual(brief.items[0].articleId,"international");
  assert.equal(brief.items.find(i=>i.articleId==="local")?.topic,"التنظيم والرقابة");
  assert.equal(brief.items.find(i=>i.articleId==="international")?.kind,"forecast");
});
