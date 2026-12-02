import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { InlineError } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { useAuth } from '@/context/AuthContext';
import { toAppError } from '@/domain/errors';
import type { UserRole } from '@/domain/types';
import {
  validateEmail,
  validateName,
  validatePassword,
  validatePasswordConfirmation,
  validatePhone,
} from '@/domain/validators';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { showMessage } from '@/utils/dialog';
import { maskPhone } from '@/utils/format';
import { goBackOr } from '@/utils/navigation';

type Field = 'name' | 'email' | 'phone' | 'password' | 'confirm' | 'role';

export default function RegisterScreen() {
  const c = useColors();
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState<UserRole | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string | null>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    const next = {
      name: validateName(name),
      email: validateEmail(email),
      phone: validatePhone(phone),
      password: validatePassword(password),
      confirm: validatePasswordConfirmation(password, confirm),
      role: role ? null : 'Selecione o tipo de usuário',
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean) || !role) return;

    setLoading(true);
    try {
      const active = await signUp({
        fullName: name,
        email,
        password,
        role,
        phone: phone.replace(/\D/g, '') || null,
      });
      if (!active) {
        showMessage('Confirme seu e-mail', 'Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, faça login.');
        router.replace('/login');
      }
    } catch (error) {
      setFormError(toAppError(error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen title="Criar conta" subtitle="Cadastre-se para começar a usar o Drive-To-PUC" edges={['top', 'bottom']}>
      <View style={styles.form}>
        <TextField label="Nome completo" value={name} onChangeText={setName} error={errors.name} autoComplete="name" />
        <TextField
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <TextField
          label="Telefone (opcional)"
          value={phone}
          onChangeText={(v) => setPhone(maskPhone(v))}
          error={errors.phone}
          keyboardType="phone-pad"
          hint="Exibido para quem compartilha a carona com você"
          placeholder="(62) 99999-9999"
        />
        <TextField label="Senha" value={password} onChangeText={setPassword} error={errors.password} password />
        <TextField label="Confirmar senha" value={confirm} onChangeText={setConfirm} error={errors.confirm} password />

        <View style={styles.roleBlock} accessibilityRole="radiogroup" accessibilityLabel="Tipo de usuário">
          <Text style={[styles.roleTitle, { color: c.text }]}>Tipo de usuário</Text>
          <View style={styles.roleRow}>
            <Chip label="Motorista" selected={role === 'MOTORISTA'} onPress={() => setRole('MOTORISTA')} />
            <Chip label="Passageiro" selected={role === 'PASSAGEIRO'} onPress={() => setRole('PASSAGEIRO')} />
          </View>
          <Text style={[styles.roleHint, { color: errors.role ? c.danger : c.textMuted }]}>
            {errors.role ??
              (role === 'MOTORISTA'
                ? 'Motoristas cadastram veículos e oferecem caronas.'
                : role === 'PASSAGEIRO'
                  ? 'Passageiros buscam e reservam caronas.'
                  : 'O tipo não pode ser alterado depois.')}
          </Text>
        </View>

        <InlineError message={formError} />
        <Button label="Criar conta" icon="person-add-outline" onPress={handleRegister} loading={loading} />
        <Button label="Já possui uma conta? Entrar" variant="ghost" onPress={() => goBackOr('/login')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  roleBlock: { gap: spacing.sm },
  roleTitle: { fontSize: fontSize.sm, fontWeight: '700' },
  roleRow: { flexDirection: 'row', gap: spacing.sm },
  roleHint: { fontSize: fontSize.xs },
});
