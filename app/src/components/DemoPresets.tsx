import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { CharacterDraftResponse, DemoPreset } from "@sim/shared";
import { api } from "../api";
import { colors, radius, space } from "../theme";
import { Button, ErrorText } from "./ui";

const PRESETS: { key: DemoPreset; title: string; detail: string }[] = [
  { key: "fresh", title: "Age 22 · Finding a foothold", detail: "A new city, a first job, one suitcase." },
  { key: "midlife", title: "Age 40 · The climb and its cost", detail: "The title, the hours, the notes on the fridge." },
  { key: "late", title: "Age 60 · What is left to hold", detail: "Three days a week and a lot to hand on." },
  { key: "twilight", title: "Age 70 · The last chapter", detail: "Slow days. Every decision counts." },
];

interface Props {
  onStarted: (started: CharacterDraftResponse) => void;
}

/** Ready-made lives for demo servers. Picking one replaces this device's current life. */
export function DemoPresets({ onStarted }: Props) {
  const [busy, setBusy] = useState<DemoPreset | null>(null);
  const [error, setError] = useState("");

  async function start(preset: DemoPreset) {
    setBusy(preset);
    setError("");
    try {
      onStarted(await api.demoPreset(preset));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start that life.");
      setBusy(null);
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      {PRESETS.map((p) => (
        <Pressable
          key={p.key}
          testID={`demo-preset-${p.key}`}
          accessibilityRole="button"
          accessibilityLabel={p.title}
          disabled={busy !== null}
          onPress={() => start(p.key)}
          style={({ pressed }) => [styles.preset, (pressed || busy === p.key) && { opacity: 0.6 }, busy !== null && busy !== p.key && { opacity: 0.4 }]}
        >
          <Text style={styles.title}>{p.title}</Text>
          <Text style={styles.detail}>{busy === p.key ? "Starting…" : p.detail}</Text>
        </Pressable>
      ))}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** The same list in a sheet, for switching lives from the live view. */
export function DemoPresetsModal({ onStarted, onClose }: Props & { onClose: () => void }) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="demo-presets">
          <Text style={styles.heading}>Start a ready-made life</Text>
          <Text style={styles.warning}>This replaces the life you are watching now.</Text>
          <DemoPresets onStarted={onStarted} />
          <Button variant="ghost" label="Cancel" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  preset: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: space.md, backgroundColor: colors.card },
  title: { fontSize: 15, fontWeight: "700", color: colors.ink },
  detail: { fontSize: 13, color: colors.muted, marginTop: 2 },
  backdrop: { flex: 1, backgroundColor: "#00000080", justifyContent: "center", alignItems: "center", padding: space.lg },
  sheet: { backgroundColor: colors.bg, borderRadius: radius.lg, padding: space.lg, gap: space.sm, width: "100%", maxWidth: 480 },
  heading: { fontSize: 20, fontWeight: "800", color: colors.ink },
  warning: { fontSize: 13, color: colors.danger, marginBottom: space.sm },
});
