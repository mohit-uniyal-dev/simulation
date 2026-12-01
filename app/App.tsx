import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import type { Character, CharacterDraftResponse } from "@sim/shared";
import { api } from "./src/api";
import { Button } from "./src/components/ui";
import { Live } from "./src/screens/Live";
import { Onboarding } from "./src/screens/Onboarding";
import { StoryPreview } from "./src/screens/StoryPreview";
import { colors, space } from "./src/theme";

type Screen =
  | { name: "loading" }
  | { name: "error"; message: string }
  | { name: "onboarding" }
  | { name: "preview"; draft: CharacterDraftResponse }
  | { name: "live"; character: Character };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: "loading" });

  /** On launch: go straight to the live view if this user already has a life in progress. */
  const boot = useCallback(async () => {
    setScreen({ name: "loading" });
    try {
      const { user } = await api.session();
      if (user.activeCharacterId) {
        const { character } = await api.character(user.activeCharacterId);
        setScreen({ name: "live", character });
      } else {
        setScreen({ name: "onboarding" });
      }
    } catch (e) {
      setScreen({ name: "error", message: e instanceof Error ? e.message : "Could not start." });
    }
  }, []);

  useEffect(() => {
    boot();
  }, [boot]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {screen.name === "loading" && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}
      {screen.name === "error" && (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Could not connect</Text>
          <Text style={styles.errorText}>{screen.message}</Text>
          <Button label="Try again" onPress={boot} />
        </View>
      )}
      {screen.name === "onboarding" && (
        <Onboarding onDraft={(draft) => setScreen({ name: "preview", draft })} />
      )}
      {screen.name === "preview" && (
        <StoryPreview
          draft={screen.draft}
          onBack={() => setScreen({ name: "onboarding" })}
          onConfirmed={(character) => setScreen({ name: "live", character })}
        />
      )}
      {screen.name === "live" && (
        <Live character={screen.character} onNewLife={() => setScreen({ name: "onboarding" })} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Rough status-bar clearance on phones. Swap for react-native-safe-area-context before release.
  root: { flex: 1, backgroundColor: colors.bg, paddingTop: Platform.select({ ios: 50, android: 32, default: 0 }) },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.xl },
  errorTitle: { fontSize: 20, fontWeight: "800", color: colors.ink },
  errorText: { fontSize: 14, color: colors.muted, textAlign: "center" },
});
