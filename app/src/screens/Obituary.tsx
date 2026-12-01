import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import type { CauseOfDeath, Character, ObituaryResponse } from "@sim/shared";
import { api } from "../api";
import { SceneProp } from "../art/SceneProps";
import { Avatar } from "../components/Avatar";
import { Button, Card, SectionTitle } from "../components/ui";
import { colors, fonts, radius, space } from "../theme";

interface Props {
  character: Character;
  onNewLife: () => void;
}

const KEEPSAKE_ART: Record<string, string> = { photo: "keepPhoto", planter: "keepPlanter", lamp: "keepLamp", trophy: "keepTrophy", coin_jar: "keepJar", journals: "keepJournals" };

const CAUSE_LABEL: Record<CauseOfDeath["category"], string> = {
  old_age: "Old age",
  illness: "Illness",
  accident: "Accident",
  neglect: "Exhaustion and neglect",
  risky_decision: "A risk that went wrong",
  story_event: "A sudden turn of events",
};

/** The end of a life: how it ended, the obituary, the moments that mattered, and a way to begin again. */
export function Obituary({ character, onNewLife }: Props) {
  const [data, setData] = useState<ObituaryResponse | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await api.obituary(character.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the obituary.");
    }
  }, [character.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <View style={styles.loading} testID="obituary-loading">
        {error ? (
          <>
            <Text style={styles.muted}>{error}</Text>
            <Button label="Try again" onPress={load} />
            <Button variant="ghost" label="Start a new life" onPress={onNewLife} />
          </>
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
      </View>
    );
  }

  const { endingSummary: summary, causeOfDeath, ageAtDeath } = data;
  const keepsakes = data.keepsakes ?? [];
  const traits = data.traits ?? [];
  return (
    <View style={{ gap: space.md }} testID="obituary">
      <View style={styles.hero}>
        <View style={{ opacity: 0.75 }}>
          <Avatar avatar={character.avatar} gender={character.gender} age={ageAtDeath} size={104} animated={false} />
        </View>
        <Text style={styles.inMemory}>In memory of</Text>
        <Text style={styles.name}>{character.name}</Text>
        <Text style={styles.years} testID="obituary-age">
          Lived to {ageAtDeath}
        </Text>
      </View>

      <Card>
        <SectionTitle>How it ended</SectionTitle>
        <Text style={styles.causeTag} testID="cause-of-death">
          {CAUSE_LABEL[causeOfDeath.category]}
        </Text>
        <Text style={styles.body}>{causeOfDeath.description}</Text>
      </Card>

      <Card>
        <SectionTitle>{summary.headline}</SectionTitle>
        <Text style={styles.body} testID="obituary-text">
          {summary.obituary}
        </Text>
      </Card>

      <Card>
        <SectionTitle>A life in moments</SectionTitle>
        {summary.highlights.map((h, i) => (
          <View key={i} style={styles.moment} testID="obituary-highlight">
            <Text style={styles.momentAge}>{h.ageYears}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.momentTitle}>{h.title}</Text>
              <Text style={styles.momentText}>{h.text}</Text>
            </View>
          </View>
        ))}
      </Card>

      {(keepsakes.length > 0 || traits.length > 0) && (
        <Card>
          <SectionTitle>What they kept</SectionTitle>
          {traits.length > 0 && (
            <Text style={styles.body} testID="obituary-traits">
              Known as: {traits.join(", ")}.
            </Text>
          )}
          {keepsakes.map((k) => (
            <View key={k.key} style={styles.moment} testID="obituary-keepsake">
              <SceneProp name={KEEPSAKE_ART[k.kind] ?? "keepJar"} size={30} />
              <View style={{ flex: 1 }}>
                <Text style={styles.momentTitle}>{k.name}</Text>
                <Text style={styles.momentText}>
                  Day {k.day + 1} · {k.from}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      <Card>
        <SectionTitle>In numbers</SectionTitle>
        <Stat label="Years lived" value={String(summary.stats.yearsLived)} />
        <Stat label="Work" value={summary.stats.careers.join(", ") || "—"} />
        <Stat label="Closest to" value={summary.stats.closestPerson} />
        <Stat label="Biggest risk" value={summary.stats.biggestRisk} />
        <Text style={styles.legacy}>{summary.legacyHook}</Text>
      </Card>

      <Button testID="new-life-button" label="Start a New Life" onPress={onNewLife} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: "center", gap: space.md, padding: space.xl },
  muted: { color: colors.muted, fontSize: 14, fontFamily: fonts.body, textAlign: "center" },
  hero: { alignItems: "center", backgroundColor: "#E4DED6", borderRadius: radius.lg, paddingVertical: space.xl, paddingHorizontal: space.lg },
  inMemory: { fontSize: 12, fontFamily: fonts.bodyMedium, color: colors.muted, textTransform: "uppercase", letterSpacing: 1, marginTop: space.md },
  name: { fontSize: 28, fontFamily: fonts.display, color: colors.ink },
  years: { fontSize: 15, fontFamily: fonts.body, color: colors.muted, marginTop: 2 },
  causeTag: { alignSelf: "flex-start", fontSize: 13, fontFamily: fonts.bodyMedium, color: "#FFFFFF", backgroundColor: colors.ink, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: "hidden", marginBottom: space.sm },
  body: { fontSize: 15, fontFamily: fonts.body, lineHeight: 23, color: colors.ink },
  moment: { flexDirection: "row", gap: space.md, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  momentAge: { width: 30, fontSize: 16, fontFamily: fonts.display, color: colors.primary, fontVariant: ["tabular-nums"] },
  momentTitle: { fontSize: 14, fontFamily: fonts.bodyMedium, color: colors.ink },
  momentText: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, lineHeight: 19 },
  stat: { flexDirection: "row", gap: space.md, paddingVertical: 5 },
  statLabel: { width: 96, fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.muted },
  statValue: { flex: 1, fontSize: 14, fontFamily: fonts.body, color: colors.ink },
  legacy: { fontSize: 14, fontFamily: fonts.body, fontStyle: "italic", color: colors.muted, marginTop: space.md, lineHeight: 20 },
});
