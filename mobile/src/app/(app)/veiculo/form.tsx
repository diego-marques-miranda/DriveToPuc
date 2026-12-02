import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { InlineError, LoadingState } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { useCurrentUser } from '@/context/AuthContext';
import { toAppError } from '@/domain/errors';
import { normalizePlate, validatePlate, validateRequired, validateVehicleSeats } from '@/domain/validators';
import { vehicleRepository } from '@/repositories/vehicleRepository';
import { spacing } from '@/theme/theme';
import { confirmAction, showMessage } from '@/utils/dialog';
import { goBackOr } from '@/utils/navigation';

type Field = 'brand' | 'model' | 'color' | 'plate' | 'seats';

export default function VehicleFormScreen() {
  const user = useCurrentUser();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const [loading, setLoading] = useState(isEdit);
  const [values, setValues] = useState<Record<Field, string>>({ brand: '', model: '', color: '', plate: '', seats: '5' });
  const [errors, setErrors] = useState<Partial<Record<Field, string | null>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    vehicleRepository
      .listMine(user.id)
      .then(({ data }) => {
        const vehicle = data.find((v) => v.id === id);
        if (!vehicle) {
          setFormError('Veículo não encontrado.');
          return;
        }
        setValues({
          brand: vehicle.brand,
          model: vehicle.model,
          color: vehicle.color,
          plate: vehicle.plate,
          seats: String(vehicle.seats),
        });
      })
      .catch((error) => setFormError(toAppError(error).message))
      .finally(() => setLoading(false));
  }, [id, user.id]);

  const set = (field: Field) => (text: string) => setValues((v) => ({ ...v, [field]: text }));

  function afterWrite(queued: boolean, successMessage: string) {
    if (queued) {
      showMessage('Salvo no aparelho', 'Você está offline. A alteração será enviada assim que a conexão voltar.');
    } else {
      showMessage('Pronto', successMessage);
    }
    goBackOr('/veiculos');
  }

  async function handleSave() {
    const next = {
      brand: validateRequired(values.brand, 'a marca'),
      model: validateRequired(values.model, 'o modelo', 1),
      color: validateRequired(values.color, 'a cor', 3),
      plate: validatePlate(values.plate),
      seats: validateVehicleSeats(values.seats),
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      const input = { ...values, seats: Number(values.seats) };
      const result = id
        ? await vehicleRepository.update(user.id, id, input)
        : await vehicleRepository.create(user.id, input);
      afterWrite(result.queued, id ? 'Veículo atualizado.' : 'Veículo cadastrado.');
    } catch (error) {
      setFormError(toAppError(error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!id) return;
    const confirmed = await confirmAction(
      'Excluir veículo',
      'Esta ação não pode ser desfeita. Veículos usados em caronas não podem ser excluídos.',
      'Excluir',
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      const result = await vehicleRepository.remove(user.id, id);
      afterWrite(result.queued, 'Veículo excluído.');
    } catch (error) {
      setFormError(toAppError(error).message);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <LoadingState />;

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: isEdit ? 'Editar veículo' : 'Novo veículo' }} />
      <View style={styles.form}>
        <TextField label="Marca" value={values.brand} onChangeText={set('brand')} error={errors.brand} placeholder="Ex.: Chevrolet" />
        <TextField label="Modelo" value={values.model} onChangeText={set('model')} error={errors.model} placeholder="Ex.: Onix" />
        <TextField label="Cor" value={values.color} onChangeText={set('color')} error={errors.color} placeholder="Ex.: Prata" />
        <TextField
          label="Placa"
          value={values.plate}
          onChangeText={(t) => set('plate')(normalizePlate(t).slice(0, 7))}
          error={errors.plate}
          autoCapitalize="characters"
          placeholder="ABC1D23"
        />
        <TextField
          label="Lugares (incluindo o motorista)"
          value={values.seats}
          onChangeText={(t) => set('seats')(t.replace(/\D/g, '').slice(0, 1))}
          error={errors.seats}
          keyboardType="number-pad"
          hint="Você poderá oferecer no máximo lugares - 1 vagas por carona."
        />
        <InlineError message={formError} />
        <Button label={isEdit ? 'Salvar alterações' : 'Cadastrar veículo'} icon="save-outline" onPress={handleSave} loading={saving} />
        {isEdit ? (
          <Button label="Excluir veículo" icon="trash-outline" variant="danger" onPress={handleDelete} loading={deleting} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
});
