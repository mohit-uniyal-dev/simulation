import { Pressable, StyleSheet, Text, View } from "react-native";
import { PROFESSIONS, PROFESSION_INFO, formatMoney, professionMoney, type Profession } from "@sim/shared";
import { Icon, type IconName } from "../art/Icons";
import { colors, fonts, radius, space } from "../theme";

export const PROFESSION_ICON: Record<Profession, IconName> = {
  student: "cap",
  teacher: "board",
  doctor: "stethoscope",
  scientist: "flask",
  construction: "hardhat",
  designer: "pen",
};

interface Props {
  value: Profession;
  onChange: (profession: Profession) => void;
  locale: string;
  /** Prefix for test ids, so two pickers can be on one screen. */
  idPrefix: string;
}

/** Six cards, one per starter profession: an icon, what the days are like, and what it pays. */
export function ProfessionPicker({ value, onChange, locale, idPrefix }: Props) {
  return (
    <View style={styles.grid}>
      {PROFESSIONS.map((key) => {
        const info = PROFESSION_INFO[key];
        const money = professionMoney(key, locale);
        const selected = key === value;
        return (
          <Pressable
            key={key}
            testID={`${idPrefix}-${key}`}
            accessibilityRole="button"
            accessibilityLabel={`${info.label}. ${info.vibe}.`}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(key)}
            style={({ pressed }) => [styles.card, selected && styles.cardSelected, pressed && { opacity: 0.8 }]}
          >
            <View style={styles.top}>
              <View style={[styles.icon, selected && { backgroundColor: colors.primary }]}>
                <Icon name={PROFESSION_ICON[key]} size={20} color={selected ? "#FFFFFF" : colors.primaryDark} />
              </View>
              {selected && (
                <View style={styles.tick}>
                  <Icon name="check" size={12} color="#FFFFFF" />
                </View>
              )}
            </View>
            <Text style={styles.label}>{info.label}</Text>
            <Text style={styles.vibe}>{info.vibe}</Text>
            <Text style={styles.pay}>
              {formatMoney(money.monthlyPay, locale)}
              <Text style={styles.payUnit}> a month · {info.payLabel}</Text>
            </Text>
            <Text style={styles.start}>
              Starts at {info.startAgeYears} with {formatMoney(money.startingMoney, locale)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  card: { flexBasis: "47%", flexGrow: 1, backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md, borderWidth: 2, borderColor: "transparent", borderBottomWidth: 4, borderBottomColor: colors.line, gap: 2 },
  cardSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderBottomColor: colors.primaryDark },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 16, fontFamily: fonts.display, color: colors.ink },
  vibe: { fontSize: 12, lineHeight: 17, fontFamily: fonts.body, color: colors.muted, minHeight: 34 },
  pay: { fontSize: 14, fontFamily: fonts.display, color: colors.ink, marginTop: 4, fontVariant: ["tabular-nums"] },
  payUnit: { fontSize: 11, fontFamily: fonts.body, color: colors.muted },
  start: { fontSize: 11, fontFamily: fonts.body, color: colors.primaryDark, fontVariant: ["tabular-nums"] },
});
