import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { InlineError } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { useAuth, useCurrentUser } from '@/context/AuthContext';
import { toAppError } from '@/domain/errors';
import { validateName, validatePhone } from '@/domain/validators';
import { authRepository } from '@/repositories/authRepository';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { confirmAction } from '@/utils/dialog';
import { formatDate, maskPhone } from '@/utils/format';

export default function ProfileScreen() {
  const c = useColors();
  const user = useCurrentUser();
  const { session, signOut, setProfile } = useAuth();
  const [name, setName] = useState(user.full_name);
  const [phone, setPhone] = useState(maskPhone(user.phone ?? ''));
  const [errors, setErrors] = useState<{ name?: string | null; phone?: string | null }>({});
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const next = { name: validateName(name), phone: validatePhone(phone) };
    setErrors(next);
    setMessage(null);
    setFormError(null);
    if (next.name || next.phone) return;
    setSaving(true);
    try {
      const updated = await authRepository.updateProfile(user.id, {
        full_name: name.trim(),
        phone: phone.replace(/\D/g, '') || null,
      });
      setProfile(updated);
      setMessage('Dados atualizados com sucesso.');
    } catch (error) {
      setFormError(toAppError(error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    if (await confirmAction('Sair da conta', 'Deseja realmente sair? Os dados salvos neste aparelho serão apagados.', 'Sair')) {
      await signOut();
    }
  }

  return (
    <Screen title="Perfil">
      <Card>
        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: c.primarySoft }]}>
            <Ionicons name={user.role === 'MOTORISTA' ? 'car-sport' : 'person'} size={32} color={c.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.name, { color: c.text }]}>{user.full_name}</Text>
            <Text style={[styles.meta, { color: c.textMuted }]}>{session?.user.email}</Text>
            <Text style={[styles.meta, { color: c.textMuted }]}>
              {user.role === 'MOTORISTA' ? 'Motorista' : 'Passageiro'} desde {formatDate(user.created_at)}
            </Text>
          </View>
        </View>
      </Card>

      <View style={styles.form}>
        <Text style={[styles.section, { color: c.text }]} accessibilityRole="header">
          Editar dados
        </Text>
        <TextField label="Nome completo" value={name} onChangeText={setName} error={errors.name} />
        <TextField
          label="Telefone"
          value={phone}
          onChangeText={(v) => setPhone(maskPhone(v))}
          error={errors.phone}
          keyboardType="phone-pad"
        />
        <InlineError message={formError} />
        {message ? (
          <Text style={[styles.success, { color: c.success }]} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
        <Button label="Salvar alterações" icon="save-outline" onPress={handleSave} loading={saving} />
      </View>

      <Button label="Sair da conta" icon="log-out-outline" variant="secondary" onPress={handleSignOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: fontSize.lg, fontWeight: '800' },
  meta: { fontSize: fontSize.sm },
  form: { gap: spacing.lg },
  section: { fontSize: fontSize.lg, fontWeight: '700' },
  success: { fontSize: fontSize.sm, fontWeight: '600' },
});
