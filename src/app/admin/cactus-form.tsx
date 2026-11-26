// Add or edit a product (admin only). Photos come from the phone's gallery.
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { errorMessage } from '@/api/client';
import { adminApi, catalogApi } from '@/api/services';
import { Button, Card, Chip, EmptyState, Input, Loading, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { radius, space } from '@/lib/theme';
import type { Category } from '@/lib/types';

const MAX_PHOTOS = 5;

export default function CactusFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editId = id ? Number(id) : null;
  const { colors } = useTheme();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(!!editId);
  const [saving, setSaving]   = useState(false);
  const [errors, setErrors]   = useState<Record<string, string>>({});
  const [photos, setPhotos]   = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [replacePhotos, setReplacePhotos] = useState(false);
  const [form, setForm] = useState({
    name: '', description: '', categoryId: 0, basePrice: '', videoUrl: '',
    forAuction: false, startPrice: '', bidIncrement: '50', auctionHours: '48',
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    catalogApi.categories().then(setCategories).catch(() => {});
    if (!editId) return;
    catalogApi.detail(editId)
      .then(c => setForm(f => ({ ...f, name: c.name, description: c.description ?? '', categoryId: c.categoryId, basePrice: String(c.basePrice) })))
      .catch(err => showToast(errorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [editId, showToast]);

  if (!isAdmin) return <Screen><EmptyState emoji="🔒" title="Admins only" /></Screen>;
  if (loading) return <Loading />;

  const pickPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.8,
    });
    if (!result.canceled && result.assets) setPhotos(p => [...p, ...result.assets].slice(0, MAX_PHOTOS));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.categoryId) e.categoryId = 'Choose a category';
    const price = parseFloat(form.basePrice);
    if (isNaN(price) || price < 0) e.basePrice = 'Enter a valid price';
    if (!editId && form.forAuction && isNaN(parseFloat(form.startPrice || form.basePrice))) e.startPrice = 'Starting price required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('description', form.description.trim());
      fd.append('categoryId', String(form.categoryId));
      fd.append('basePrice', form.basePrice);
      if (form.videoUrl.trim()) fd.append('videoUrl', form.videoUrl.trim());
      if (!editId) {
        fd.append('forAuction', String(form.forAuction));
        if (form.forAuction) {
          fd.append('startPrice', form.startPrice || form.basePrice);
          fd.append('bidIncrement', form.bidIncrement || '50');
          fd.append('auctionHours', form.auctionHours || '48');
        }
      } else if (photos.length) {
        fd.append('replaceImages', String(replacePhotos));
      }
      for (const [i, p] of photos.entries()) {
        const name = p.fileName ?? `photo-${i + 1}.jpg`;
        const type = p.mimeType ?? 'image/jpeg';
        if (Platform.OS === 'web') {
          // In the browser the picker returns a blob/data URL: turn it into a real file
          const blob = p.file ?? await (await fetch(p.uri)).blob();
          fd.append('images', blob, name);
        } else {
          // React Native's FormData uploads files described by { uri, name, type }
          fd.append('images', { uri: p.uri, name, type } as unknown as Blob);
        }
      }
      if (editId) await adminApi.updateCactus(editId, fd);
      else await adminApi.createCactus(fd);
      showToast(editId ? 'Product updated' : '🪴 Product added!');
      router.back();
    } catch (err) {
      showToast(errorMessage(err, 'Save failed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Stack.Screen options={{ title: editId ? 'Edit product' : 'Add product' }} />

        <Card style={{ gap: space.md }}>
          <Input label="Name *" value={form.name} onChangeText={v => set('name', v)} error={errors.name} placeholder="Grafted Alphonso Mango Sapling" />
          <View style={{ gap: 6 }}>
            <Txt variant="label">Category *</Txt>
            <View style={styles.wrap}>
              {categories.map(c => <Chip key={c.id} label={c.name} selected={form.categoryId === c.id} onPress={() => set('categoryId', c.id)} />)}
            </View>
            {errors.categoryId && <Txt variant="small" color={colors.danger}>{errors.categoryId}</Txt>}
          </View>
          <Input label="Price (₹) *" value={form.basePrice} onChangeText={v => set('basePrice', v.replace(/[^0-9.]/g, ''))}
            error={errors.basePrice} placeholder="499" keyboardType="decimal-pad" />
          <Input label="Description" value={form.description} onChangeText={v => set('description', v)} multiline
            placeholder="Light, water and size notes…" />
          <Input label="Video URL (optional)" value={form.videoUrl} onChangeText={v => set('videoUrl', v)}
            placeholder="https://www.youtube.com/watch?v=…" autoCapitalize="none" keyboardType="url" />
        </Card>

        <Card style={{ gap: space.md }}>
          <View style={styles.between}>
            <Txt variant="title">Photos ({photos.length}/{MAX_PHOTOS})</Txt>
            <Button title="Choose photos" size="sm" variant="secondary" disabled={photos.length >= MAX_PHOTOS}
              icon={<Ionicons name="images-outline" size={16} color={colors.text} />} onPress={pickPhotos} />
          </View>
          {photos.length > 0 ? (
            <View style={styles.wrap}>
              {photos.map((p, i) => (
                <Pressable key={p.uri + i} onPress={() => setPhotos(ps => ps.filter((_, j) => j !== i))} accessibilityLabel={`Remove photo ${i + 1}`}>
                  <Image source={{ uri: p.uri }} style={styles.photo} />
                  <View style={[styles.removeDot, { backgroundColor: colors.danger }]}><Ionicons name="close" size={12} color="#fff" /></View>
                  {i === 0 && <Txt variant="small" style={styles.mainLabel} color="#fff">MAIN</Txt>}
                </Pressable>
              ))}
            </View>
          ) : (
            <Txt variant="small">{editId ? 'Existing photos are kept unless you add new ones.' : 'The first photo becomes the main picture.'}</Txt>
          )}
          {editId && photos.length > 0 && (
            <View style={styles.between}>
              <Txt variant="muted" style={{ flex: 1 }}>Replace existing photos (otherwise new ones are added)</Txt>
              <Switch value={replacePhotos} onValueChange={setReplacePhotos} trackColor={{ true: colors.primary }} />
            </View>
          )}
        </Card>

        {!editId && (
          <Card style={{ gap: space.md }}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Txt variant="title">Put up for auction</Txt>
                <Txt variant="small">Buyers bid instead of buying at a fixed price.</Txt>
              </View>
              <Switch value={form.forAuction} onValueChange={v => set('forAuction', v)} trackColor={{ true: colors.primary }} />
            </View>
            {form.forAuction && (
              <>
                <Input label="Starting price" value={form.startPrice} onChangeText={v => set('startPrice', v.replace(/[^0-9.]/g, ''))}
                  error={errors.startPrice} placeholder={form.basePrice || '499'} keyboardType="decimal-pad" hint="Defaults to the price above" />
                <View style={{ flexDirection: 'row', gap: space.md }}>
                  <View style={{ flex: 1 }}><Input label="Bid increment (₹)" value={form.bidIncrement} keyboardType="decimal-pad"
                    onChangeText={v => set('bidIncrement', v.replace(/[^0-9.]/g, ''))} /></View>
                  <View style={{ flex: 1 }}><Input label="Duration (hours)" value={form.auctionHours} keyboardType="number-pad"
                    onChangeText={v => set('auctionHours', v.replace(/\D/g, ''))} /></View>
                </View>
              </>
            )}
          </Card>
        )}

        <Button title={editId ? 'Save changes' : 'Add product'} size="lg" loading={saving} onPress={save} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap:      { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  between:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  photo:     { width: 76, height: 76, borderRadius: radius.md },
  removeDot: { position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mainLabel: { position: 'absolute', bottom: 0, left: 0, right: 0, textAlign: 'center', backgroundColor: 'rgba(45,116,37,0.9)', borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
});
