import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import type { RecapResponse } from "@sim/shared";
import { colors, radius, space } from "../theme";
import { Button } from "./ui";

interface Props {
  recap: RecapResponse;
  characterName: string;
  onClose: () => void;
}

/** "While you were away": the highlights of the days nobody was watching. */
export function RecapModal({ recap, characterName, onClose }: Props) {
  const days = recap.toSimDay - recap.fromSimDay + 1;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="recap">
          <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }}>
            <Text style={styles.kicker}>While you were away</Text>
            <Text style={styles.headline} testID="recap-headline">
              {recap.headline}
            </Text>
            <Text style={styles.range}>
              {days} {days === 1 ? "day" : "days"} of {characterName}'s life · Day {recap.fromSimDay + 1} to {recap.toSimDay + 1}
            </Text>
            {recap.highlights.map((h, i) => (
              <View key={i} style={styles.highlight} testID="recap-highlight">
                <Text style={styles.day}>Day {h.simDay + 1}</Text>
                <Text style={styles.title}>{h.title}</Text>
                <Text style={styles.text}>{h.text}</Text>
              </View>
            ))}
            <Button testID="recap-continue" label={`Back to ${characterName}`} onPress={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#00000080", justifyContent: "center", alignItems: "center", padding: space.lg },
  sheet: { backgroundColor: colors.bg, borderRadius: radius.lg, maxHeight: "90%", width: "100%", maxWidth: 520 },
  kicker: { fontSize: 13, fontWeight: "700", color: colors.primary, textTransform: "uppercase", letterSpacing: 0.6 },
  headline: { fontSize: 22, fontWeight: "800", color: colors.ink, lineHeight: 28 },
  range: { fontSize: 13, color: colors.muted },
  highlight: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: space.md, gap: 2 },
  day: { fontSize: 11, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  title: { fontSize: 15, fontWeight: "700", color: colors.ink },
  text: { fontSize: 14, color: colors.muted, lineHeight: 20 },
});
