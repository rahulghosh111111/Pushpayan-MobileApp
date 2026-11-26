// Small building blocks used by every screen, all theme-aware.
import { type ReactNode, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type RefreshControlProps, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useTheme } from '@/context/ThemeContext';
import { fonts, radius, space, type ThemeColors } from '@/lib/theme';

// ── Text ──────────────────────────────────────────────────────
type TxtVariant = 'body' | 'muted' | 'small' | 'label' | 'title' | 'heading' | 'display';
const TXT: Record<TxtVariant, TextStyle> = {
  body:    { fontFamily: fonts.regular,  fontSize: 15, lineHeight: 21 },
  muted:   { fontFamily: fonts.regular,  fontSize: 14, lineHeight: 20 },
  small:   { fontFamily: fonts.regular,  fontSize: 12, lineHeight: 16 },
  label:   { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  title:   { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 23 },
  heading: { fontFamily: fonts.display,  fontSize: 22, lineHeight: 28 },
  display: { fontFamily: fonts.display,  fontSize: 30, lineHeight: 36 },
};

export function Txt({ variant = 'body', color, style, children, numberOfLines, bold }: {
  variant?: TxtVariant; color?: string; style?: StyleProp<TextStyle>; children: ReactNode;
  numberOfLines?: number; bold?: boolean;
}) {
  const { colors } = useTheme();
  // Big page titles are brand green, like the website's headings
  const defaultColor = variant === 'muted' || variant === 'small' ? colors.textMuted : variant === 'display' ? colors.heading : colors.text;
  return (
    <Text numberOfLines={numberOfLines}
      style={[TXT[variant], { color: color ?? defaultColor }, bold && { fontFamily: fonts.bold }, style]}>
      {children}
    </Text>
  );
}

// ── Button ────────────────────────────────────────────────────
type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, style, size = 'md' }: {
  title: string; onPress?: () => void; variant?: ButtonVariant; loading?: boolean; disabled?: boolean;
  icon?: ReactNode; style?: StyleProp<ViewStyle>; size?: 'sm' | 'md' | 'lg';
}) {
  const { colors } = useTheme();
  const palette: Record<ButtonVariant, { bg: string; pressed: string; fg: string; border: string }> = {
    primary:   { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.onPrimary, border: colors.primary },
    accent:    { bg: colors.accent,  pressed: colors.accentPressed,  fg: colors.onAccent,  border: colors.accent },   // Buy now / Pay
    secondary: { bg: colors.card,    pressed: colors.cardAlt,        fg: colors.text,      border: colors.border },
    ghost:     { bg: 'transparent',  pressed: colors.cardAlt,        fg: colors.primaryText, border: 'transparent' },
    danger:    { bg: colors.danger,  pressed: colors.danger,         fg: '#ffffff',        border: colors.danger },
  };
  const p = palette[variant];
  const pad = size === 'sm' ? { paddingVertical: 8, paddingHorizontal: 12 }
            : size === 'lg' ? { paddingVertical: 15, paddingHorizontal: 20 }
            : { paddingVertical: 12, paddingHorizontal: 16 };
  const off = disabled || loading;
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [styles.btn, pad, { backgroundColor: pressed ? p.pressed : p.bg, borderColor: p.border, opacity: off ? 0.55 : 1 }, style]}>
      {loading ? <ActivityIndicator size="small" color={p.fg} /> : icon}
      <Text style={[styles.btnText, { color: p.fg, fontSize: size === 'sm' ? 13 : 15 }]}>{title}</Text>
    </Pressable>
  );
}

// ── Card ──────────────────────────────────────────────────────
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const { colors } = useTheme();
  const base = [styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}>{children}</Pressable>
  );
}

// ── Badge ─────────────────────────────────────────────────────
export type Tone = 'success' | 'accent' | 'warning' | 'danger' | 'info' | 'neutral' | 'gold';
export function toneColors(tone: Tone, c: ThemeColors) {
  switch (tone) {
    case 'success': return { bg: c.primarySoft, fg: c.primarySoftText };
    case 'accent':  return { bg: c.accentSoft,  fg: c.accentSoftText };
    case 'warning': return { bg: c.warningSoft, fg: c.warning };
    case 'danger':  return { bg: c.dangerSoft,  fg: c.danger };
    case 'info':    return { bg: c.infoSoft,    fg: c.info };
    case 'gold':    return { bg: c.goldSoft,    fg: c.gold };
    default:        return { bg: c.cardAlt,     fg: c.textMuted };
  }
}
export function Badge({ label, tone = 'neutral', style }: { label: string; tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const t = toneColors(tone, colors);
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }, style]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

// ── Input ─────────────────────────────────────────────────────
export function Input({ label, error, hint, style, ...props }: TextInputProps & { label?: string; error?: string; hint?: string }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label && <Txt variant="label">{label}</Txt>}
      <TextInput
        placeholderTextColor={colors.textFaint}
        {...props}
        onFocus={e => { setFocused(true); props.onFocus?.(e); }}
        onBlur={e => { setFocused(false); props.onBlur?.(e); }}
        style={[styles.input, {
          color: colors.text, backgroundColor: colors.card,
          borderColor: error ? colors.danger : focused ? colors.primaryText : colors.border,
        }, props.multiline && { minHeight: 90, textAlignVertical: 'top' }, style]}
      />
      {error ? <Txt variant="small" color={colors.danger}>{error}</Txt>
             : hint ? <Txt variant="small">{hint}</Txt> : null}
    </View>
  );
}

// ── Chip (filter pill) ────────────────────────────────────────
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!selected }}
      style={[styles.chip, {
        backgroundColor: selected ? colors.primary : colors.card,
        borderColor: selected ? colors.primary : colors.border,
      }]}>
      <Text style={[styles.chipText, { color: selected ? colors.onPrimary : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

// ── Segmented control ─────────────────────────────────────────
export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: colors.cardAlt }]}>
      {options.map(o => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: active }}
            style={[styles.segmentItem, active && { backgroundColor: colors.card, shadowOpacity: 0.08 }]}>
            <Text style={[styles.segmentText, { color: active ? colors.text : colors.textMuted }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Screen wrapper ────────────────────────────────────────────
export function Screen({ children, scroll = true, refreshControl, contentStyle, edges = [] }: {
  children: ReactNode; scroll?: boolean; refreshControl?: React.ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>; edges?: Edge[];
}) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      {scroll ? (
        <ScrollView refreshControl={refreshControl} keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.screenContent, contentStyle]}>
          <View style={styles.maxWidth}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

// ── States ────────────────────────────────────────────────────
export function Loading({ label }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primaryText} />
      {label && <Txt variant="muted" style={{ marginTop: 12 }}>{label}</Txt>}
    </View>
  );
}

export function EmptyState({ emoji = '🪴', title, message, actionLabel, onAction, secondaryLabel, onSecondary }: {
  emoji?: string; title: string; message?: string; actionLabel?: string; onAction?: () => void;
  secondaryLabel?: string; onSecondary?: () => void;
}) {
  return (
    <View style={[styles.center, { paddingVertical: 48 }]}>
      <Text style={{ fontSize: 46, marginBottom: 12 }}>{emoji}</Text>
      <Txt variant="heading" style={{ textAlign: 'center' }}>{title}</Txt>
      {message && <Txt variant="muted" style={{ textAlign: 'center', marginTop: 6, maxWidth: 320 }}>{message}</Txt>}
      <View style={{ gap: 10, marginTop: 20, minWidth: 220 }}>
        {actionLabel && <Button title={actionLabel} onPress={onAction} />}
        {secondaryLabel && <Button title={secondaryLabel} onPress={onSecondary} variant="secondary" />}
      </View>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <EmptyState emoji="⚠️" title="Couldn't load this" message={message} actionLabel={onRetry ? 'Try again' : undefined} onAction={onRetry} />;
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: space.md }} />;
}

export function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Txt variant={strong ? 'title' : 'muted'}>{label}</Txt>
      <Txt variant={strong ? 'title' : 'body'} bold={strong}>{value}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  btn:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.md, borderWidth: 1 },
  btnText:       { fontFamily: fonts.semibold },
  card:          { borderRadius: radius.lg, borderWidth: 1, padding: space.lg },
  badge:         { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill },
  badgeText:     { fontFamily: fonts.semibold, fontSize: 11 },
  input:         { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 11, fontFamily: fonts.regular, fontSize: 15 },
  chip:          { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1 },
  chipText:      { fontFamily: fonts.medium, fontSize: 13 },
  segment:       { flexDirection: 'row', padding: 4, borderRadius: radius.md },
  segmentItem:   { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: radius.sm, shadowColor: '#000', shadowOpacity: 0, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  segmentText:   { fontFamily: fonts.semibold, fontSize: 13 },
  screenContent: { padding: space.lg, paddingBottom: 40, alignItems: 'center' },
  maxWidth:      { width: '100%', maxWidth: 720, gap: space.lg },
  center:        { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  row:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
});
