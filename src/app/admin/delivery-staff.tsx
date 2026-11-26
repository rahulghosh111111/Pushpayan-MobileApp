// Admin: the delivery staff list. Each person signs in with their email
// (Google, or Gmail + password) to see their deliveries. Customers only ever
// see the name and mobile number, never the email.
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { adminApi } from '@/api/services';
import { Badge, Button, Card, EmptyState, Input, Loading, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { confirmAsync } from '@/lib/dialogs';
import { EMAIL_RE } from '@/lib/format';
import { space } from '@/lib/theme';
import type { DeliveryPerson } from '@/lib/types';

export default function DeliveryStaffScreen() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [people, setPeople] = useState<DeliveryPerson[] | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try { setPeople(await adminApi.people()); }
    catch (err) { showToast(errorMessage(err, 'Could not load delivery staff'), 'error'); setPeople([]); }
  }, [showToast]);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  const add = async () => {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = 'Enter the name';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email';
    if (!/^\+?[\d\s-]{10,16}$/.test(form.phone.trim())) e.phone = 'Enter a valid mobile number';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await adminApi.addPerson({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() });
      showToast(`${form.name.trim()} added to delivery staff 🚚`);
      setForm({ name: '', email: '', phone: '' });
      load();
    } catch (err) {
      showToast(errorMessage(err, 'Could not add'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: DeliveryPerson) => {
    const note = p.activeOrders > 0 ? ` Their ${p.activeOrders} open order(s) will become unassigned.` : '';
    if (!(await confirmAsync(`Remove ${p.name}?`, `They will no longer see deliveries.${note}`, 'Remove', true))) return;
    try {
      await adminApi.removePerson(p.id);
      showToast(`${p.name} removed`, 'info');
      load();
    } catch (err) {
      showToast(errorMessage(err, 'Could not remove'), 'error');
    }
  };

  if (!isAdmin) return <Screen><EmptyState emoji="🔒" title="Admins only" /></Screen>;
  if (!people) return <Loading />;

  return (
    <Screen>
      <Card style={{ gap: space.sm }}>
        <Txt variant="title">Add a delivery person</Txt>
        <Input label="Name" value={form.name} onChangeText={v => setForm({ ...form, name: v })} error={errors.name} placeholder="Raju Das" />
        <Input label="Email (only admins see it)" value={form.email} onChangeText={v => setForm({ ...form, email: v })} error={errors.email}
          placeholder="raju@gmail.com" keyboardType="email-address" autoCapitalize="none" />
        <Input label="Mobile" value={form.phone} onChangeText={v => setForm({ ...form, phone: v })} error={errors.phone}
          placeholder="+91 98765 43210" keyboardType="phone-pad" />
        <Button title="+ Add" loading={saving} onPress={add} />
        <Txt variant="small">They sign in with this email to see their deliveries and mark them delivered.</Txt>
      </Card>

      {people.length === 0 ? (
        <Card><Txt variant="muted">No delivery staff yet.</Txt></Card>
      ) : people.map(p => (
        <Card key={p.id} style={{ gap: 4 }}>
          <View style={styles.between}>
            <Txt variant="title">{p.name}</Txt>
            <Badge label={p.hasAccount ? '✓ Can sign in' : 'Not signed up yet'} tone={p.hasAccount ? 'success' : 'warning'} />
          </View>
          <Txt variant="muted">{p.phone}</Txt>
          <Txt variant="small">{p.email}</Txt>
          <View style={styles.between}>
            <Txt variant="small">{p.activeOrders} open order{p.activeOrders === 1 ? '' : 's'}</Txt>
            <Button title="Remove" variant="secondary" size="sm" onPress={() => remove(p)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
});
