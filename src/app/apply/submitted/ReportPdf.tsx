/**
 * The Gender Spectrum report as a PDF (PRD 4.4): drawn in the browser from
 * the report in the submit response, A4, laid out as the two design pages
 * (docs/design/report/): page 1 position and categories, page 2 next steps,
 * case study and "About this report". Header and footer on every page, with
 * page numbers. Poppins is embedded from our own copies (public/fonts/poppins,
 * SIL Open Font Licence). No report text here: it is all in `report`.
 *
 * Loaded only when the applicant clicks Download PDF (@react-pdf/renderer
 * is large).
 */
import { Document, Font, Image, Page, Polygon, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { ComponentProps } from "react";
import { fillPage, type Report, type ReportLevel } from "@/lib/report/report";

const C = {
  blue: "#284B63",
  ink: "#353535",
  helper: "#5C5C5C",
  line: "#D9D9D9",
  cream: "#EDE8DC",
  whiteSoft: "#E8EFF4",
  white: "#FFFFFF",
  /** White at 15% over brand blue, for the levels you are not at. */
  blueLight: "#48667A",
  /** White at 25% over brand blue, for the rule in the position box. */
  blueRule: "#5E788A",
};

let fontsReady = false;
function registerFonts(origin: string) {
  if (fontsReady) return;
  Font.register({
    family: "Poppins",
    fonts: [
      { src: `${origin}/fonts/poppins/Poppins-Regular.ttf`, fontWeight: 400 },
      { src: `${origin}/fonts/poppins/Poppins-Medium.ttf`, fontWeight: 500 },
      { src: `${origin}/fonts/poppins/Poppins-SemiBold.ttf`, fontWeight: 600 },
      { src: `${origin}/fonts/poppins/Poppins-Bold.ttf`, fontWeight: 700 },
    ],
  });
  // Whole words only: no hyphenation.
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

const s = StyleSheet.create({
  page: { fontFamily: "Poppins", fontSize: 10, color: C.ink, paddingTop: 28, paddingHorizontal: 42, paddingBottom: 52 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 10,
    borderBottomWidth: 0.75,
    borderBottomColor: C.line,
    marginBottom: 14,
  },
  logo: { height: 30, width: 156 },
  headerRight: { fontSize: 8.5, color: C.helper },
  eyebrow: { fontSize: 7.5, fontWeight: 700, letterSpacing: 1.6, textTransform: "uppercase", color: C.blue },
  title: { fontSize: 20, fontWeight: 700, marginTop: 3 },
  submitted: { fontSize: 9.5, color: C.helper, marginTop: 2 },
  box: { backgroundColor: C.blue, paddingHorizontal: 21, paddingVertical: 15, marginTop: 12 },
  headline: { fontSize: 18, fontWeight: 700, color: C.white, marginTop: 6, width: 280, lineHeight: 1.25 },
  meaning: {
    fontSize: 11,
    color: C.white,
    marginTop: 11,
    paddingTop: 11,
    borderTopWidth: 0.75,
    borderTopColor: C.blueRule,
    lineHeight: 1.5,
  },
  h3: { fontSize: 13, fontWeight: 700, textTransform: "uppercase" },
  intro: { fontSize: 9.5, lineHeight: 1.45, marginTop: 3, marginBottom: 6 },
  row: { borderTopWidth: 0.75, borderTopColor: C.line, paddingVertical: 6 },
  rowTop: { flexDirection: "row", alignItems: "center" },
  code: { width: 24, fontSize: 8, fontWeight: 700, color: C.blue },
  catTitle: { fontSize: 11, fontWeight: 600 },
  badge: {
    marginLeft: 8,
    backgroundColor: C.whiteSoft,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    fontSize: 6.5,
    fontWeight: 700,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: C.blue,
  },
  levelLabel: { marginLeft: "auto", fontSize: 10, fontWeight: 600 },
  bar: { flexDirection: "row", marginTop: 5 },
  seg: { flex: 1, height: 6 },
  chose: { fontSize: 9, marginTop: 4, lineHeight: 1.35 },
  step: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 11, borderTopWidth: 0.75, borderTopColor: C.line },
  circle: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.blue, alignItems: "center", justifyContent: "center" },
  circleText: { fontSize: 8.5, fontWeight: 700, color: C.white },
  stepText: { fontSize: 11, marginLeft: 18, flex: 1, lineHeight: 1.5 },
  caseBox: { backgroundColor: C.cream, padding: 20, marginTop: 20 },
  company: { fontSize: 19, fontWeight: 700, marginTop: 8 },
  caseIntro: { fontSize: 10.5, lineHeight: 1.5, marginTop: 8 },
  card: { flex: 1, backgroundColor: C.white, borderTopWidth: 2.5, borderTopColor: C.blue, padding: 11 },
  cardText: { fontSize: 9.5, lineHeight: 1.5, marginTop: 5 },
  bullet: { flexDirection: "row", marginTop: 3 },
  bulletText: { fontSize: 9.5, lineHeight: 1.5, flex: 1 },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 42,
    right: 42,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 0.75,
    borderTopColor: C.line,
    paddingTop: 10,
    fontSize: 8.5,
    color: C.helper,
  },
});

type ViewStyle = ComponentProps<typeof View>["style"];

type Tone = { fill: string; text: string; stroke?: string };

/** The four levels as chevrons. */
function Strip({
  levels,
  tone,
  width,
  above,
  below,
  markColor,
}: {
  levels: ReportLevel[];
  tone: (n: number) => Tone;
  width: number;
  above?: Record<number, string>;
  below?: Record<number, string>;
  markColor: string;
}) {
  const gap = 3;
  const w = (width - gap * 3) / 4;
  const h = 30;
  const d = 10;
  const marks = (m: Record<number, string> | undefined, style: ViewStyle) =>
    m && (
      <View style={[{ flexDirection: "row" }, ...(Array.isArray(style) ? style : [style])]}>
        {levels.map((l, i) => (
          <Text
            key={l.value}
            style={{ width: w, marginLeft: i ? gap : 0, textAlign: "center", ...s.eyebrow, color: markColor }}
          >
            {m[l.value] ?? ""}
          </Text>
        ))}
      </View>
    );
  return (
    <View style={{ marginTop: 12 }}>
      {marks(above, { marginBottom: 6 })}
      <View style={{ flexDirection: "row" }}>
        {levels.map((l, i) => {
          const t = tone(l.value);
          const pts = i === 0 ? `0,0 ${w - d},0 ${w},${h / 2} ${w - d},${h} 0,${h}` : `0,0 ${w - d},0 ${w},${h / 2} ${w - d},${h} 0,${h} ${d},${h / 2}`;
          return (
            <View key={l.value} style={{ width: w, height: h, marginLeft: i ? gap : 0, justifyContent: "center" }}>
              <Svg width={w} height={h} style={{ position: "absolute", top: 0, left: 0 }}>
                <Polygon points={pts} fill={t.fill} stroke={t.stroke ?? t.fill} strokeWidth={t.stroke ? 1 : 0} />
              </Svg>
              <Text style={{ fontSize: 8, fontWeight: 600, color: t.text, textAlign: "center", paddingHorizontal: 14, lineHeight: 1.3 }}>
                {`${l.value} ${l.label}`}
              </Text>
            </View>
          );
        })}
      </View>
      {marks(below, { marginTop: 5 })}
    </View>
  );
}

function Chrome({ report, siteOrigin }: { report: Report; siteOrigin: string }) {
  return (
    <>
      <View style={s.header} fixed>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- a PDF image has no alt attribute */}
        <Image src={`${siteOrigin}/brand/logo_white_bg.png`} style={s.logo} />
        <Text
          style={s.headerRight}
          render={({ pageNumber }) => (pageNumber === 1 ? report.header.page1 : report.header.otherPages)}
        />
      </View>
      <View style={s.footer} fixed>
        <Text>{report.footer.left}</Text>
        <Text render={({ pageNumber, totalPages }) => fillPage(report.footer.right, pageNumber, totalPages)} />
      </View>
    </>
  );
}

const CONTENT_WIDTH = 595.28 - 84;

export function ReportDocument({ report, siteOrigin }: { report: Report; siteOrigin: string }) {
  registerFonts(siteOrigin);
  const { position, categories, nextSteps, caseStudy, about } = report;
  return (
    <Document title={report.title} author={report.footer.left} language="en-GB">
      <Page size="A4" style={s.page}>
        <Chrome report={report} siteOrigin={siteOrigin} />
        <Text style={s.eyebrow}>{report.eyebrow}</Text>
        <Text style={s.title}>{report.title}</Text>
        <Text style={s.submitted}>{report.submittedLine}</Text>

        <View style={s.box}>
          <Text style={{ ...s.eyebrow, color: C.white }}>{position.eyebrow}</Text>
          <Text style={s.headline}>{position.headline}</Text>
          <Strip
            levels={report.levels}
            width={CONTENT_WIDTH - 42}
            tone={(n) => (n === position.overall ? { fill: C.white, text: C.blue } : { fill: C.blueLight, text: C.white })}
            below={{ [position.overall]: position.youAreHere }}
            markColor={C.white}
          />
          <Text style={s.meaning}>{position.meaning}</Text>
        </View>

        <View style={{ marginTop: 16 }}>
          <Text style={s.h3}>{categories.title}</Text>
          <Text style={s.intro}>{categories.intro}</Text>
          {categories.rows.map((row) => (
            <View key={row.code} style={s.row} wrap={false}>
              <View style={s.rowTop}>
                <Text style={s.code}>{row.code}</Text>
                <Text style={{ ...s.catTitle, color: row.level ? C.ink : C.helper }}>{row.title}</Text>
                {row.strongestBadge && <Text style={s.badge}>{row.strongestBadge}</Text>}
                <Text style={{ ...s.levelLabel, color: row.level ? C.blue : C.helper }}>{row.levelLabel}</Text>
              </View>
              {row.level !== null && (
                <View style={s.bar}>
                  {[1, 2, 3, 4].map((n) => (
                    <View key={n} style={{ ...s.seg, marginLeft: n > 1 ? 1.5 : 0, backgroundColor: n <= row.level! ? C.blue : C.line }} />
                  ))}
                </View>
              )}
              {row.youChose && <Text style={s.chose}>{row.youChose}</Text>}
            </View>
          ))}
        </View>
      </Page>

      <Page size="A4" style={s.page}>
        <Chrome report={report} siteOrigin={siteOrigin} />
        <Text style={s.eyebrow}>{nextSteps.eyebrow}</Text>
        <Text style={{ ...s.h3, fontSize: 17, marginTop: 6, marginBottom: 10 }}>{nextSteps.title}</Text>
        <View style={{ borderBottomWidth: 0.75, borderBottomColor: C.line }}>
          {nextSteps.steps.map((step, i) => (
            <View key={i} style={s.step} wrap={false}>
              <View style={s.circle}>
                <Text style={s.circleText}>{i + 1}</Text>
              </View>
              <Text style={s.stepText}>{step}</Text>
            </View>
          ))}
        </View>

        {caseStudy && (
          <View style={s.caseBox} wrap={false}>
            <Text style={s.eyebrow}>{caseStudy.eyebrow}</Text>
            <Text style={s.company}>{caseStudy.company}</Text>
            <Text style={s.caseIntro}>{caseStudy.intro}</Text>
            <Strip
              levels={report.levels}
              width={CONTENT_WIDTH - 40}
              tone={(n) =>
                n === caseStudy.from
                  ? { fill: C.whiteSoft, text: C.blue, stroke: C.blue }
                  : n === caseStudy.to
                    ? { fill: C.blue, text: C.white }
                    : { fill: C.white, text: C.ink }
              }
              above={{ [caseStudy.from]: caseStudy.beforeLabel, [caseStudy.to]: caseStudy.afterLabel }}
              markColor={C.blue}
            />
            <View style={{ flexDirection: "row", marginTop: 12 }}>
              {caseStudy.items.map((item, i) => (
                <View key={item.label} style={{ ...s.card, marginLeft: i ? 9 : 0 }}>
                  <Text style={s.eyebrow}>{item.label}</Text>
                  <Text style={s.cardText}>{item.text}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={{ marginTop: 22 }} wrap={false}>
          <Text style={s.h3}>{about.title}</Text>
          {about.bullets.map((b) => (
            <View key={b} style={s.bullet}>
              <Text style={{ fontSize: 9.5, width: 10 }}>•</Text>
              <Text style={s.bulletText}>{b}</Text>
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
}
