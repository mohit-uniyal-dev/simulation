import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Avatar as AvatarData, CharacterDraftResponse, Traits } from "@sim/shared";
import { api } from "../api";
import { Avatar } from "../components/Avatar";
import { DemoPresets } from "../components/DemoPresets";
import { Button, Card, Chip, ChipRow, ErrorText, Scale, SectionTitle } from "../components/ui";
import {
  ACCESSORIES,
  BACKGROUNDS,
  BODY,
  DEFAULT_AVATAR,
  GENDERS,
  HAIR_COLOR,
  HAIR_STYLES,
  INTERESTS,
  MAX_INTERESTS,
  MAX_VALUES,
  OUTFIT,
  SCALES,
  SKIN,
  VALUES,
} from "../options";
import { colors, radius, space } from "../theme";

interface Props {
  onDraft: (draft: CharacterDraftResponse) => void;
  /** Demo servers: offer ready-made lives that start straight away. */
  onDemoStart?: (started: CharacterDraftResponse) => void;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function toggle(list: string[], item: string, max: number): string[] {
  if (list.includes(item)) return list.filter((x) => x !== item);
  return list.length >= max ? list : [...list, item];
}

/** One scrolling form: who the character is, their personality, and how they look. */
export function Onboarding({ onDraft, onDemoStart }: Props) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState(GENDERS[0]!);
  const [scales, setScales] = useState({ temperament: 3, ambition: 3, sociability: 3, riskTolerance: 3, healthHabits: 3 });
  const [values, setValues] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [background, setBackground] = useState(BACKGROUNDS[0]!);
  const [avatar, setAvatar] = useState<AvatarData>(DEFAULT_AVATAR);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const missing = !name.trim()
    ? "Give your character a name."
    : values.length === 0
      ? "Pick at least one value."
      : interests.length === 0
        ? "Pick at least one interest."
        : "";

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const traits: Traits = { ...scales, values, interests, background };
      onDraft(await api.createCharacter({ name: name.trim(), gender, traits, avatar }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const look = (patch: Partial<AvatarData>) => setAvatar((a) => ({ ...a, ...patch }));

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Create a life</Text>
      <Text style={styles.lead}>
        Describe someone. We will write their story, and then they live it, with or without you watching.
      </Text>

      {onDemoStart && (
        <Card>
          <SectionTitle hint="Demo">Quick start</SectionTitle>
          <Text style={styles.quick}>Skip the setup and step into a life that is already written.</Text>
          <DemoPresets onStarted={onDemoStart} />
        </Card>
      )}

      <Card>
        <SectionTitle>Who are they?</SectionTitle>
        <TextInput
          testID="name-input"
          accessibilityLabel="Character name"
          value={name}
          onChangeText={setName}
          placeholder="Name"
          placeholderTextColor={colors.muted}
          maxLength={60}
          style={styles.input}
        />
        <ChipRow>
          {GENDERS.map((g) => (
            <Chip key={g} label={g} selected={gender === g} onPress={() => setGender(g)} />
          ))}
        </ChipRow>
      </Card>

      <Card>
        <SectionTitle>Personality</SectionTitle>
        {SCALES.map((s) => (
          <Scale
            key={s.key}
            title={s.title}
            low={s.low}
            high={s.high}
            value={scales[s.key]}
            onChange={(v) => setScales((prev) => ({ ...prev, [s.key]: v }))}
          />
        ))}
      </Card>

      <Card>
        <SectionTitle hint={`Up to ${MAX_VALUES}`}>What matters most</SectionTitle>
        <ChipRow>
          {VALUES.map((v) => (
            <Chip key={v} label={v} selected={values.includes(v)} onPress={() => setValues((l) => toggle(l, v, MAX_VALUES))} />
          ))}
        </ChipRow>
      </Card>

      <Card>
        <SectionTitle hint={`Up to ${MAX_INTERESTS}`}>Interests</SectionTitle>
        <ChipRow>
          {INTERESTS.map((v) => (
            <Chip key={v} label={v} selected={interests.includes(v)} onPress={() => setInterests((l) => toggle(l, v, MAX_INTERESTS))} />
          ))}
        </ChipRow>
      </Card>

      <Card>
        <SectionTitle>Where they come from</SectionTitle>
        {BACKGROUNDS.map((b) => (
          <Pressable
            key={b}
            accessibilityRole="button"
            accessibilityState={{ selected: background === b }}
            onPress={() => setBackground(b)}
            style={[styles.option, background === b && styles.optionSelected]}
          >
            <Text style={styles.optionText}>{b}</Text>
          </Pressable>
        ))}
      </Card>

      <Card>
        <SectionTitle>How they look</SectionTitle>
        <View style={styles.preview}>
          <Avatar avatar={avatar} size={130} />
        </View>
        <Text style={styles.group}>Build</Text>
        <ChipRow>
          {Object.keys(BODY).map((k) => (
            <Chip key={k} label={cap(k)} selected={avatar.body === k} onPress={() => look({ body: k })} />
          ))}
        </ChipRow>
        <Text style={styles.group}>Skin</Text>
        <ChipRow>
          {Object.entries(SKIN).map(([k, hex]) => (
            <Chip key={k} label={cap(k)} swatch={hex} selected={avatar.skin === k} onPress={() => look({ skin: k })} />
          ))}
        </ChipRow>
        <Text style={styles.group}>Hair</Text>
        <ChipRow>
          {HAIR_STYLES.map((k) => (
            <Chip key={k} label={cap(k)} selected={avatar.hair === k} onPress={() => look({ hair: k })} />
          ))}
        </ChipRow>
        <Text style={styles.group}>Hair colour</Text>
        <ChipRow>
          {Object.entries(HAIR_COLOR).map(([k, hex]) => (
            <Chip key={k} label={cap(k)} swatch={hex} selected={avatar.hairColor === k} onPress={() => look({ hairColor: k })} />
          ))}
        </ChipRow>
        <Text style={styles.group}>Outfit</Text>
        <ChipRow>
          {Object.entries(OUTFIT).map(([k, o]) => (
            <Chip key={k} label={cap(k)} swatch={o.top} selected={avatar.outfit === k} onPress={() => look({ outfit: k })} />
          ))}
        </ChipRow>
        <Text style={styles.group}>Accessory</Text>
        <ChipRow>
          {ACCESSORIES.map((k) => (
            <Chip
              key={k}
              label={cap(k)}
              selected={(avatar.accessory ?? "none") === k}
              onPress={() => look({ accessory: k === "none" ? null : k })}
            />
          ))}
        </ChipRow>
      </Card>

      <Button testID="create-button" label="Write their life story" onPress={submit} disabled={!!missing} busy={busy} />
      {missing ? <Text style={styles.missing}>{missing}</Text> : null}
      <ErrorText>{error}</ErrorText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.md, paddingBottom: 48, maxWidth: 560, width: "100%", alignSelf: "center" },
  title: { fontSize: 30, fontWeight: "800", color: colors.ink, marginTop: space.md },
  lead: { fontSize: 15, color: colors.muted, lineHeight: 21, marginBottom: space.sm },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.ink,
    marginBottom: space.md,
    backgroundColor: "#FFFFFF",
  },
  option: { padding: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, marginBottom: space.sm },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionText: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  preview: { alignItems: "center", paddingVertical: space.lg, backgroundColor: colors.bg, borderRadius: radius.md },
  group: { fontSize: 13, fontWeight: "600", color: colors.muted, marginTop: space.md, marginBottom: 6 },
  missing: { fontSize: 13, color: colors.muted, textAlign: "center" },
  quick: { fontSize: 14, color: colors.muted, lineHeight: 20, marginBottom: space.md },
});
