import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { DEFAULT_LOCALE, DEFAULT_PROFESSION, LOCALE_CHOICES, packFor, presentationOf, professionInfo, type Avatar as AvatarData, type CharacterDraftResponse, type Profession, type Traits } from "@sim/shared";
import { api } from "../api";
import { Avatar } from "../components/Avatar";
import { DemoPresets } from "../components/DemoPresets";
import { ProfessionPicker } from "../components/ProfessionPicker";
import { Button, Card, Chip, ChipRow, ErrorText, Scale, SectionTitle } from "../components/ui";
import { ACCESSORIES, BODY, DEFAULT_AVATAR, DEFAULT_HAIR, FACIAL_HAIR, GENDERS, HAIR_COLOR, HAIR_STYLES, MAX_INTERESTS, MAX_VALUES, OUTFIT, SCALES, SKIN } from "../options";
import { colors, fonts, radius, space } from "../theme";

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

/** One scrolling form: where they live, who they are, their personality, and how they look. */
export function Onboarding({ onDraft, onDemoStart }: Props) {
  const [locale, setLocale] = useState(DEFAULT_LOCALE);
  const pack = packFor(locale);
  const [profession, setProfession] = useState<Profession>(DEFAULT_PROFESSION);
  const [name, setName] = useState("");
  const [gender, setGender] = useState(GENDERS[0]!);
  const [scales, setScales] = useState({ temperament: 3, ambition: 3, sociability: 3, riskTolerance: 3, healthHabits: 3 });
  const [values, setValues] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [backgroundIndex, setBackgroundIndex] = useState(0);
  const [avatar, setAvatar] = useState<AvatarData>(DEFAULT_AVATAR);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Each country has its own lists, so picks that do not exist in the new one are dropped.
  function pickLocale(code: string) {
    const next = packFor(code).onboarding;
    setLocale(code);
    setValues((l) => l.filter((v) => next.values.includes(v)));
    setInterests((l) => l.filter((v) => next.interests.includes(v)));
  }

  const background = pack.onboarding.backgrounds[backgroundIndex] ?? pack.onboarding.backgrounds[0]!;
  const missing = !name.trim() ? "Give your character a name." : values.length === 0 ? "Pick at least one value." : interests.length === 0 ? "Pick at least one interest." : "";

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const traits: Traits = { ...scales, values, interests, background };
      onDraft(await api.createCharacter({ name: name.trim(), gender, locale, profession, traits, avatar }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const look = (patch: Partial<AvatarData>) => setAvatar((a) => ({ ...a, ...patch }));
  // Each gender starts from its own hairstyle; every part can still be changed below.
  function pickGender(g: string) {
    setGender(g);
    const next = presentationOf(g);
    look({ hair: DEFAULT_HAIR[next], facialHair: next === "female" ? null : avatar.facialHair });
  }
  const showFacialHair = presentationOf(gender) !== "female";

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <Avatar avatar={avatar} gender={gender} size={150} gear={professionInfo(profession).gear} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Create a life</Text>
          <Text style={styles.lead}>Describe someone. We write their story, then they live it, with or without you watching.</Text>
        </View>
      </View>

      {onDemoStart && (
        <Card>
          <SectionTitle hint="Demo">Quick start</SectionTitle>
          <Text style={styles.quick}>Skip the setup and step into a life that is already written.</Text>
          <DemoPresets onStarted={onDemoStart} />
        </Card>
      )}

      <Card>
        <SectionTitle>Where do they live?</SectionTitle>
        <ChipRow>
          {LOCALE_CHOICES.map((c) => (
            <Chip key={c.code} testID={`locale-${c.code}`} label={c.country} selected={locale === c.code} onPress={() => pickLocale(c.code)} />
          ))}
        </ChipRow>
        <Text style={styles.note}>
          {locale === "GLOBAL" ? "A harbour city that could be anywhere. Money in dollars." : `${pack.cities.join(", ")}. Money in ${pack.currency.symbol}, and a life that feels local.`}
        </Text>
      </Card>

      <Card>
        <SectionTitle>What do they do?</SectionTitle>
        <ProfessionPicker idPrefix="profession" value={profession} onChange={setProfession} locale={locale} />
      </Card>

      <Card>
        <SectionTitle>Who are they?</SectionTitle>
        <TextInput
          testID="name-input"
          accessibilityLabel="Character name"
          value={name}
          onChangeText={setName}
          placeholder={`Name, like ${pack.onboarding.nameSuggestions.slice(0, 2).join(" or ")}`}
          placeholderTextColor={colors.muted}
          maxLength={60}
          style={styles.input}
        />
        <ChipRow>
          {GENDERS.map((g) => (
            <Chip key={g} testID={`gender-${presentationOf(g)}`} label={g} selected={gender === g} onPress={() => pickGender(g)} />
          ))}
        </ChipRow>
      </Card>

      <Card>
        <SectionTitle>Personality</SectionTitle>
        {SCALES.map((s) => (
          <Scale key={s.key} title={s.title} low={s.low} high={s.high} value={scales[s.key]} onChange={(v) => setScales((prev) => ({ ...prev, [s.key]: v }))} />
        ))}
      </Card>

      <Card>
        <SectionTitle hint={`Up to ${MAX_VALUES}`}>What matters most</SectionTitle>
        <ChipRow>
          {pack.onboarding.values.map((v) => (
            <Chip key={v} label={v} selected={values.includes(v)} onPress={() => setValues((l) => toggle(l, v, MAX_VALUES))} />
          ))}
        </ChipRow>
      </Card>

      <Card>
        <SectionTitle hint={`Up to ${MAX_INTERESTS}`}>Interests</SectionTitle>
        <ChipRow>
          {pack.onboarding.interests.map((v) => (
            <Chip key={v} label={v} selected={interests.includes(v)} onPress={() => setInterests((l) => toggle(l, v, MAX_INTERESTS))} />
          ))}
        </ChipRow>
      </Card>

      <Card>
        <SectionTitle>Where they come from</SectionTitle>
        {pack.onboarding.backgrounds.map((b, i) => (
          <Pressable
            key={b}
            accessibilityRole="button"
            accessibilityState={{ selected: backgroundIndex === i }}
            onPress={() => setBackgroundIndex(i)}
            style={[styles.option, backgroundIndex === i && styles.optionSelected]}
          >
            <Text style={styles.optionText}>{b}</Text>
          </Pressable>
        ))}
      </Card>

      <Card>
        <SectionTitle>How they look</SectionTitle>
        <View style={styles.preview}>
          <Avatar avatar={avatar} gender={gender} size={170} />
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
            <Chip key={k} testID={`hair-${k}`} label={cap(k)} selected={avatar.hair === k} onPress={() => look({ hair: k })} />
          ))}
        </ChipRow>
        <Text style={styles.group}>Hair colour</Text>
        <ChipRow>
          {Object.entries(HAIR_COLOR).map(([k, hex]) => (
            <Chip key={k} label={cap(k)} swatch={hex} selected={avatar.hairColor === k} onPress={() => look({ hairColor: k })} />
          ))}
        </ChipRow>
        {showFacialHair && (
          <>
            <Text style={styles.group}>Facial hair</Text>
            <ChipRow>
              {FACIAL_HAIR.map((k) => (
                <Chip
                  key={k}
                  testID={`facial-hair-${k}`}
                  label={cap(k)}
                  selected={(avatar.facialHair ?? "none") === k}
                  onPress={() => look({ facialHair: k === "none" ? null : k })}
                />
              ))}
            </ChipRow>
          </>
        )}
        <Text style={styles.group}>Outfit</Text>
        <ChipRow>
          {Object.entries(OUTFIT).map(([k, o]) => (
            <Chip key={k} label={cap(k)} swatch={o.top} selected={avatar.outfit === k} onPress={() => look({ outfit: k })} />
          ))}
        </ChipRow>
        <Text style={styles.group}>Accessory</Text>
        <ChipRow>
          {ACCESSORIES.map((k) => (
            <Chip key={k} label={cap(k)} selected={(avatar.accessory ?? "none") === k} onPress={() => look({ accessory: k === "none" ? null : k })} />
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
  hero: { flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: colors.inkDeep, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingTop: space.lg, overflow: "hidden" },
  title: { fontSize: 30, lineHeight: 36, fontFamily: fonts.display, color: "#FFFFFF" },
  lead: { fontSize: 14, lineHeight: 20, fontFamily: fonts.body, color: colors.onGlassMuted, marginBottom: space.lg },
  quick: { fontSize: 14, fontFamily: fonts.body, color: colors.muted, marginBottom: space.md },
  note: { fontSize: 13, lineHeight: 19, fontFamily: fonts.body, color: colors.muted, marginTop: space.sm },
  input: { borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontFamily: fonts.body, color: colors.ink, backgroundColor: colors.card, marginBottom: space.md },
  option: { borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.sm, padding: space.md, marginBottom: space.sm },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionText: { fontSize: 14, lineHeight: 20, fontFamily: fonts.body, color: colors.ink },
  preview: { alignItems: "center", paddingTop: space.md, backgroundColor: colors.primarySoft, borderRadius: radius.md, marginBottom: space.sm, overflow: "hidden" },
  group: { fontSize: 13, fontFamily: fonts.bodyMedium, color: colors.muted, marginTop: space.md, marginBottom: 6 },
  missing: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, textAlign: "center" },
});
