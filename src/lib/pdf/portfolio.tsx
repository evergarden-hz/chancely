import "server-only";
import path from "node:path";
import { Document, Font, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { BRAND } from "../brand";
import { formatDate } from "../format";
import { achievementsOf } from "../portfolio";
import { todayInTashkent } from "../schemas/common";
import { translator } from "../translator";
import type { Achievement, AppUser, Locale } from "../types";

// DejaVu Sans covers Latin (incl. Uzbek oʻ/gʻ), Cyrillic and common symbols. Bundled with the app
// (see next.config.ts outputFileTracingIncludes) so the PDF works offline and on Vercel.
let registered = false;
function registerFonts() {
  if (registered) return;
  const dir = path.join(process.cwd(), "assets", "fonts");
  Font.register({
    family: "DejaVu",
    fonts: [
      { src: path.join(dir, "DejaVuSans.ttf") },
      { src: path.join(dir, "DejaVuSans-Bold.ttf"), fontWeight: "bold" },
    ],
  });
  Font.registerHyphenationCallback((w) => [w]);
  registered = true;
}

const styles = StyleSheet.create({
  page: { fontFamily: "DejaVu", fontSize: 10, padding: 40, color: "#0f172a" },
  header: { borderBottomWidth: 2, borderBottomColor: "#18533f", paddingBottom: 10, marginBottom: 16 },
  name: { fontSize: 20, fontWeight: "bold" },
  sub: { fontSize: 10, color: "#475569", marginTop: 4 },
  h2: { fontSize: 13, fontWeight: "bold", marginBottom: 8, color: "#18533f" },
  item: { marginBottom: 10, paddingBottom: 8, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  row: { flexDirection: "row", justifyContent: "space-between" },
  title: { fontSize: 11, fontWeight: "bold", maxWidth: "75%" },
  meta: { fontSize: 9, color: "#64748b", marginTop: 2 },
  result: { fontSize: 10, fontWeight: "bold", color: "#047857" },
  desc: { marginTop: 4, lineHeight: 1.4 },
  footer: { position: "absolute", bottom: 24, left: 40, right: 40, fontSize: 8, color: "#94a3b8", textAlign: "center" },
});

export interface PdfLabels {
  heading: string;
  subtitle: string;
  footer: string;
  meta: (a: Achievement) => string;
}

export async function renderPortfolioPdf(user: AppUser, items: Achievement[], labels: PdfLabels): Promise<Buffer> {
  registerFonts();
  const doc = (
    <Document title={labels.heading} author={user.first_name ?? undefined} creator="GoChance" producer="GoChance">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>{user.first_name ?? ""}</Text>
          <Text style={styles.sub}>{labels.subtitle}</Text>
        </View>
        <Text style={styles.h2}>{labels.heading}</Text>
        {items.map((a) => (
          <View key={a.id} style={styles.item} wrap={false}>
            <View style={styles.row}>
              <Text style={styles.title}>{a.title}</Text>
              {a.result ? <Text style={styles.result}>{a.result}</Text> : null}
            </View>
            <Text style={styles.meta}>{labels.meta(a)}</Text>
            {a.description ? <Text style={styles.desc}>{a.description}</Text> : null}
          </View>
        ))}
        <Text style={styles.footer} fixed render={({ pageNumber, totalPages }) => `${labels.footer} · ${pageNumber}/${totalPages}`} />
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}

/** The user's portfolio as a PDF in the given language (site download and the Mini App's "send to chat"). */
export async function portfolioPdfFor(user: AppUser, locale: Locale): Promise<Buffer> {
  const t = translator(locale);
  const items = await achievementsOf(user.id);
  return renderPortfolioPdf(user, items, {
    heading: t("portfolio.pdfTitle"),
    subtitle: [user.grade ? t("catalog.gradeN", { grade: user.grade }) : null, user.region ? t(`region.${user.region}`) : null].filter(Boolean).join(" · "),
    footer: t("portfolio.pdfGenerated", { brand: BRAND, date: formatDate(todayInTashkent(), locale) }),
    meta: (a) => [t(`achievementType.${a.type}`), a.level ? t(`level.${a.level}`) : null, a.date ? formatDate(a.date, locale) : null].filter(Boolean).join(" · "),
  });
}
