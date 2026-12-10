/**
 * schema.org data for search engines and AI assistants (2026-12-10). Every
 * value is read from the same source the page reads (PROGRAM, courseOutline,
 * the module list); nothing here is typed by hand, and nothing claims a
 * rating, a review or a credential.
 */
import { PROGRAM } from "@/content/curriculum";
import type { CourseOutline } from "@/lib/curriculum";
import { SITE_URL } from "@/lib/site";

const ORG_ID = `${SITE_URL}/#organization`;
const minutesIso = (minutes: number) => `PT${Math.max(1, Math.round(minutes))}M`;

export function organizationData() {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "@id": ORG_ID,
    name: "錢途 Finline",
    alternateName: ["錢途", "Finline"],
    url: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
    description: PROGRAM.promise,
    areaServed: "TW",
  };
}

export function courseData(outline: CourseOutline) {
  const url = `${SITE_URL}/line/${outline.line.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    "@id": `${url}#course`,
    url,
    name: outline.line.name,
    description: outline.page.promise,
    courseCode: outline.info.code,
    inLanguage: "zh-Hant-TW",
    isAccessibleForFree: true,
    educationalLevel: "高中",
    teaches: outline.info.objectives,
    timeRequired: minutesIso(outline.totals.minutes),
    provider: { "@id": ORG_ID },
    offers: { "@type": "Offer", price: 0, priceCurrency: "TWD", category: "Free" },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: minutesIso(outline.totals.minutes) },
  };
}

export function lessonData({ slug, lineName, n, title, description, minutes }: { slug: string; lineName: string; n: number; title: string; description: string; minutes: number }) {
  const url = `${SITE_URL}/line/${slug}/course/${n}`;
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    "@id": `${url}#lesson`,
    url,
    name: title,
    description,
    learningResourceType: "文章",
    inLanguage: "zh-Hant-TW",
    isAccessibleForFree: true,
    timeRequired: minutesIso(minutes),
    isPartOf: { "@type": "Course", "@id": `${SITE_URL}/line/${slug}#course`, name: lineName },
    publisher: { "@id": ORG_ID },
  };
}
