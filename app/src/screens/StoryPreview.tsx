import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { MAX_REROLLS, type Character, type CharacterDraftResponse, type LifeStory } from "@sim/shared";
import { api } from "../api";
import { Avatar } from "../components/Avatar";
import { Button, Card, ErrorText, SectionTitle } from "../components/ui";
import { colors, fonts, radius, space } from "../theme";

interface Props {
  draft: CharacterDraftResponse;
  onConfirmed: (character: Character, story: LifeStory) => void;
  onBack: () => void;
}

/** Shows the generated life story. The player can re-roll it a limited number of times, then start. */
export function StoryPreview({ draft, onConfirmed, onBack }: Props) {
  const { character } = draft;
  const [story, setStory] = useState(draft.lifeStory);
  const [rerollsLeft, setRerollsLeft] = useState(MAX_REROLLS - character.rerollsUsed);
  const [busy, setBusy] = useState<"reroll" | "confirm" | null>(null);
  const [error, setError] = useState("");

  async function run(kind: "reroll" | "confirm") {
    setBusy(kind);
    setError("");
    try {
      if (kind === "reroll") {
        const res = await api.reroll(character.id);
        setStory(res.lifeStory);
        setRerollsLeft(res.rerollsLeft);
      } else {
        const res = await api.confirm(character.id);
        onConfirmed(res.character, story);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  const { facts } = story;
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.hero}>
        <Avatar avatar={character.avatar} gender={character.gender} age={character.startAgeYears} size={120} />
        <Text style={styles.name}>{character.name}</Text>
        <Text style={styles.sub}>
          {character.startAgeYears} · {facts.occupation} · {facts.city}
        </Text>
      </View>

      <Card>
        <SectionTitle>{story.chapter}</SectionTitle>
        <Text testID="backstory" style={styles.backstory}>
          {story.backstory}
        </Text>
      </Card>

      <Card>
        <SectionTitle>Their life right now</SectionTitle>
        <Fact label="Work" value={facts.employer ? `${facts.occupation} at ${facts.employer}` : facts.occupation} />
        <Fact label="Home" value={`${facts.home}, ${facts.city}`} />
        {facts.goals.length > 0 && <Fact label="Wants" value={facts.goals.join("; ")} />}
        {facts.fears.length > 0 && <Fact label="Fears" value={facts.fears.join("; ")} />}
        {facts.routines.length > 0 && <Fact label="Habits" value={facts.routines.join("; ")} />}
      </Card>

      <Button testID="confirm-button" label="Start this life" onPress={() => run("confirm")} busy={busy === "confirm"} disabled={busy !== null} />
      <Button
        testID="reroll-button"
        variant="secondary"
        label={rerollsLeft > 0 ? `Write a different story (${rerollsLeft} left)` : "No re-rolls left"}
        onPress={() => run("reroll")}
        busy={busy === "reroll"}
        disabled={busy !== null || rerollsLeft <= 0}
      />
      <Button variant="ghost" label="Back to editing" onPress={onBack} disabled={busy !== null} />
      <ErrorText>{error}</ErrorText>
    </ScrollView>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.md, paddingBottom: 48, maxWidth: 560, width: "100%", alignSelf: "center" },
  hero: { alignItems: "center", paddingVertical: space.xl, backgroundColor: colors.primarySoft, borderRadius: radius.lg },
  name: { fontSize: 26, fontFamily: fonts.display, color: colors.ink, marginTop: space.md },
  sub: { fontSize: 14, fontFamily: fonts.body, color: colors.muted, marginTop: 2, textAlign: "center", paddingHorizontal: space.lg },
  backstory: { fontSize: 15, fontFamily: fonts.body, lineHeight: 23, color: colors.ink },
  fact: { flexDirection: "row", gap: space.md, paddingVertical: 6 },
  factLabel: { width: 60, fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.muted },
  factValue: { flex: 1, fontSize: 14, fontFamily: fonts.body, color: colors.ink, lineHeight: 20 },
});
