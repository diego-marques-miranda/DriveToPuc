import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { InlineError } from '@/components/StateViews';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { useAuth } from '@/context/AuthContext';
import { toAppError } from '@/domain/errors';
import { validateEmail, validatePassword } from '@/domain/validators';
import { fontSize, spacing, useColors } from '@/theme/theme';

export default function LoginScreen() {
  const c = useColors();
  const { signIn } = useAuth();
  const passwordRef = useRef<TextFieldRef>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    const next = { email: validateEmail(email), password: validatePassword(password) };
    setErrors(next);
    setFormError(null);
    if (next.email || next.password) return;

    setLoading(true);
    try {
      await signIn(email, password);
    } catch (error) {
      setFormError(toAppError(error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <View style={styles.brand}>
        <View style={[styles.logo, { backgroundColor: c.primary }]}>
          <Ionicons name="car-sport" size={40} color={c.primaryText} />
        </View>
        <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
          Drive-To-PUC
        </Text>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>Mobilidade mais fácil para a PUC Goiás</Text>
      </View>

      <View style={styles.form}>
        <TextField
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          placeholder="seu.email@pucgo.edu.br"
        />
        <TextField
          ref={passwordRef}
          label="Senha"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          password
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={handleLogin}
        />
        <InlineError message={formError} />
        <Button label="Entrar" icon="log-in-outline" onPress={handleLogin} loading={loading} />
      </View>

      <View style={styles.footer}>
        <Text style={[styles.prompt, { color: c.textMuted }]}>Ainda não possui uma conta?</Text>
        <Button label="Cadastre-se" variant="ghost" onPress={() => router.push('/cadastro')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center', paddingVertical: spacing.xxl },
  brand: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg },
  logo: { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontWeight: '800' },
  subtitle: { fontSize: fontSize.md, textAlign: 'center' },
  form: { gap: spacing.lg },
  footer: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.lg },
  prompt: { fontSize: fontSize.sm },
});
