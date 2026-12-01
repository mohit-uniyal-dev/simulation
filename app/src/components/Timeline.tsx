import { StyleSheet, Text, View } from "react-native";
import { formatSimClock, type SimEvent } from "@sim/shared";
import { ACTIVITY_ICON } from "../scenes";
import { colors, radius, space } from "../theme";
import { Button } from "./ui";

interface Props {
  events: SimEvent[];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}

function iconFor(e: SimEvent): string {
  if (e.kind === "death") return "🕊️";
  if (e.kind === "decision_result") return "🔀";
  if (e.kind === "notable") return "⭐";
  return (e.activityType && ACTIVITY_ICON[e.activityType]) || "•";
}

/** The journal: newest first, grouped by game day. */
export function Timeline({ events, hasMore, loadingMore, onLoadMore }: Props) {
  if (events.length === 0) {
    return <Text style={styles.empty}>Nothing has happened yet. Give it a moment.</Text>;
  }

  let lastDay = -1;
  return (
    <View testID="timeline">
      {events.map((e) => {
        const header = e.simDay !== lastDay;
        lastDay = e.simDay;
        const big = e.importance >= 3;
        return (
          <View key={e.id}>
            {header && <Text style={styles.day}>Day {e.simDay + 1}</Text>}
            <View style={[styles.item, big && styles.itemBig, e.kind === "death" && styles.itemDeath]}>
              <Text style={styles.icon}>{iconFor(e)}</Text>
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, big && styles.titleBig]}>{e.title}</Text>
                  <Text style={styles.time}>{formatSimClock(e.simMinutes)}</Text>
                </View>
                {e.narrative ? <Text style={styles.narrative}>{e.narrative}</Text> : null}
              </View>
            </View>
          </View>
        );
      })}
      {hasMore && (
        <View style={{ marginTop: space.sm }}>
          <Button variant="secondary" label="Show earlier entries" onPress={onLoadMore} busy={loadingMore} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { color: colors.muted, fontSize: 14, paddingVertical: space.lg, textAlign: "center" },
  day: { fontSize: 12, fontWeight: "700", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.6, marginTop: space.md, marginBottom: 6 },
  item: { flexDirection: "row", gap: space.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  itemBig: { backgroundColor: colors.primarySoft, borderRadius: radius.sm, paddingHorizontal: 10, borderBottomWidth: 0, marginVertical: 4 },
  itemDeath: { backgroundColor: "#ECE7E1" },
  icon: { fontSize: 20, width: 28, textAlign: "center" },
  titleRow: { flexDirection: "row", justifyContent: "space-between", gap: space.sm },
  title: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
  titleBig: { fontSize: 15, fontWeight: "700" },
  time: { fontSize: 12, color: colors.muted, fontVariant: ["tabular-nums"] },
  narrative: { fontSize: 13, color: colors.muted, lineHeight: 19, marginTop: 2 },
});
