import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DEFAULT_LOCALE, DEFAULT_PROFESSION, LOCALE_CHOICES, PROFESSIONS, PROFESSION_INFO, formatMoney, professionMoney, type CharacterDraftResponse, type DemoPreset, type Profession } from "@sim/shared";
import { api } from "../api";
import { Icon } from "../art/Icons";
import { PROFESSION_ICON } from "./ProfessionPicker";
import { colors, fonts, radius, shadow, space } from "../theme";
import { Chip, ErrorText } from "./ui";

const PRESETS: { key: DemoPreset; age: number; title: string; detail: string }[] = [
  { key: "fresh", age: 22, title: "Finding a foothold", detail: "A new city, a first job, one suitcase." },
  { key: "midlife", age: 40, title: "The climb and its cost", detail: "The title, the hours, the notes on the fridge." },
  { key: "late", age: 60, title: "What is left to hold", detail: "Three days a week and a lot to hand on." },
  { key: "twilight", age: 70, title: "The last chapter", detail: "Slow days. Every decision counts." },
];

interface Props {
  onStarted: (started: CharacterDraftResponse) => void;
}

/** Ready-made lives for demo servers, in India or the Global setting. Picking one replaces this device's current life. */
export function DemoPresets({ onStarted }: Props) {
  const [locale, setLocale] = useState(DEFAULT_LOCALE);
  const [profession, setProfession] = useState<Profession>(DEFAULT_PROFESSION);
  const [gender, setGender] = useState<"female" | "male">("female");
  const [busy, setBusy] = useState<DemoPreset | null>(null);
  const info = PROFESSION_INFO[profession];
  const money = professionMoney(profession, locale);
  const [error, setError] = useState("");

  async function start(preset: DemoPreset) {
    setBusy(preset);
    setError("");
    try {
      onStarted(await api.demoPreset(preset, locale, profession, gender));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start that life.");
      setBusy(null);
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.toggle}>
        <Text style={styles.toggleLabel}>Play as</Text>
        <Chip testID="quick-gender-female" label="Female" selected={gender === "female"} onPress={() => setGender("female")} />
        <Chip testID="quick-gender-male" label="Male" selected={gender === "male"} onPress={() => setGender("male")} />
      </View>
      <View style={styles.toggle}>
        <Text style={styles.toggleLabel}>Set in</Text>
        {LOCALE_CHOICES.map((c) => (
          <Chip key={c.code} testID={`quick-locale-${c.code}`} label={c.country} selected={locale === c.code} onPress={() => setLocale(c.code)} />
        ))}
      </View>
      <View style={styles.jobs}>
        {PROFESSIONS.map((key) => {
          const selected = key === profession;
          return (
            <Pressable
              key={key}
              testID={`quick-profession-${key}`}
              accessibilityRole="button"
              accessibilityLabel={PROFESSION_INFO[key].label}
              accessibilityState={{ selected }}
              aria-selected={selected}
              onPress={() => setProfession(key)}
              style={[styles.job, selected && styles.jobSelected]}
            >
              <Icon name={PROFESSION_ICON[key]} size={20} color={selected ? "#FFFFFF" : colors.primaryDark} />
              <Text style={[styles.jobLabel, selected && { color: "#FFFFFF" }]} numberOfLines={1}>
                {PROFESSION_INFO[key].label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.jobNote} testID="quick-profession-note">
        {info.vibe}. {formatMoney(money.monthlyPay, locale)} a month ({info.payLabel}); starts at {info.startAgeYears} with {formatMoney(money.startingMoney, locale)}.
      </Text>
      {PRESETS.map((p) => (
        <Pressable
          key={p.key}
          testID={`demo-preset-${p.key}`}
          accessibilityRole="button"
          accessibilityLabel={`Age ${p.key === "fresh" ? info.startAgeYears : p.age}. ${p.title}`}
          disabled={busy !== null}
          onPress={() => start(p.key)}
          style={({ pressed }) => [styles.preset, (pressed || busy === p.key) && { opacity: 0.6 }, busy !== null && busy !== p.key && { opacity: 0.4 }]}
        >
          <View style={styles.age}>
            <Text style={styles.ageText}>{p.key === "fresh" ? info.startAgeYears : p.age}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{p.title}</Text>
            <Text style={styles.detail}>{busy === p.key ? "Starting…" : p.detail}</Text>
          </View>
        </Pressable>
      ))}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** The same list in a sheet, for switching lives from the live view. */
export function DemoPresetsModal({ onStarted, onClose }: Props & { onClose: () => void }) {
  return (
    <View style={styles.layer}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Cancel" />
      <View style={styles.sheet} testID="demo-presets">
        <Text style={styles.heading}>Start a ready-made life</Text>
        <Text style={styles.warning}>This replaces the life you are watching now.</Text>
        <DemoPresets onStarted={onStarted} />
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={styles.cancel}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: 2 },
  toggleLabel: { fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.muted, width: 48 },
  jobs: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  job: { flexBasis: "30%", flexGrow: 1, alignItems: "center", gap: 3, paddingVertical: 9, paddingHorizontal: 4, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  jobSelected: { backgroundColor: colors.primary },
  jobLabel: { fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.primaryDark },
  jobNote: { fontSize: 12, lineHeight: 17, fontFamily: fonts.body, color: colors.muted, marginBottom: 2 },
  preset: { flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md, borderBottomWidth: 3, borderBottomColor: colors.line },
  age: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  ageText: { fontSize: 18, fontFamily: fonts.display, color: "#FFFFFF" },
  title: { fontSize: 15, fontFamily: fonts.bodyMedium, color: colors.ink },
  detail: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, marginTop: 1 },
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 60, justifyContent: "center", padding: space.lg },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(21,18,43,0.6)" },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, gap: space.sm, maxWidth: 460, width: "100%", alignSelf: "center", ...shadow(3) },
  heading: { fontSize: 21, fontFamily: fonts.display, color: colors.ink },
  warning: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, marginBottom: 4 },
  cancel: { alignSelf: "center", minHeight: 40, justifyContent: "center", paddingHorizontal: space.lg },
  cancelText: { fontSize: 15, fontFamily: fonts.bodyMedium, color: colors.primaryDark },
});
