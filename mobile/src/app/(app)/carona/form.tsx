import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, InlineError, LoadingState } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { useCurrentUser } from '@/context/AuthContext';
import { CAMPUS_OPTIONS } from '@/domain/campus';
import { toAppError } from '@/domain/errors';
import { canSaveRide, MAX_PRICE } from '@/domain/rules';
import type { Campus, Ride, RideInput } from '@/domain/types';
import { onlyDigits, parseMoney, validateCep, validateRequired } from '@/domain/validators';
import { rideRepository } from '@/repositories/rideRepository';
import { vehicleRepository, type VehicleItem } from '@/repositories/vehicleRepository';
import { getCurrentPlace } from '@/services/locationService';
import { scheduleRideReminder } from '@/services/notificationService';
import { fetchAddressByCep, formatCepAddress } from '@/services/viaCepService';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { showMessage } from '@/utils/dialog';
import { maskCep, maskDate, maskTime, parseDateTime, toDateInput, toTimeInput } from '@/utils/format';

interface FormState {
  vehicleId: string | null;
  cep: string;
  address: string;
  lat: number | null;
  lng: number | null;
  destination: Campus | null;
  date: string;
  time: string;
  seats: number;
  price: string;
  notes: string;
}

type ErrorKey = 'vehicle' | 'cep' | 'address' | 'destination' | 'date' | 'price';

const EMPTY: FormState = {
  vehicleId: null,
  cep: '',
  address: '',
  lat: null,
  lng: null,
  destination: null,
  date: '',
  time: '',
  seats: 1,
  price: '',
  notes: '',
};

function Label({ children }: { children: string }) {
  const c = useColors();
  return <Text style={[styles.label, { color: c.text }]}>{children}</Text>;
}

export default function RideFormScreen() {
  const c = useColors();
  const user = useCurrentUser();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [vehicles, setVehicles] = useState<VehicleItem[]>([]);
  const [myRides, setMyRides] = useState<Ride[]>([]);
  const [editingRide, setEditingRide] = useState<Ride | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string | null>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [helper, setHelper] = useState<string | null>(null);

  const patch = (p: Partial<FormState>) => setForm((f) => ({ ...f, ...p }));

  useEffect(() => {
    async function load() {
      try {
        const [vehicleResult, ridesResult] = await Promise.all([
          vehicleRepository.listMine(user.id),
          rideRepository.listByDriver(user.id),
        ]);
        const synced = vehicleResult.data.filter((v) => !v.pendingSync);
        setVehicles(synced);
        setMyRides(ridesResult.data);

        if (id) {
          const ride = (await rideRepository.getById(id)).data;
          setEditingRide(ride);
          setForm({
            vehicleId: ride.vehicle_id,
            cep: ride.origin_cep ? maskCep(ride.origin_cep) : '',
            address: ride.origin_address,
            lat: ride.origin_lat,
            lng: ride.origin_lng,
            destination: ride.destination,
            date: toDateInput(ride.departure_at),
            time: toTimeInput(ride.departure_at),
            seats: ride.seats_offered,
            price: ride.price.toFixed(2).replace('.', ','),
            notes: ride.notes ?? '',
          });
        } else if (synced.length === 1) {
          patch({ vehicleId: synced[0].id });
        }
      } catch (error) {
        setLoadError(toAppError(error).message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, user.id]);

  const vehicle = vehicles.find((v) => v.id === form.vehicleId) ?? null;
  const maxSeats = vehicle ? vehicle.seats - 1 : 1;

  async function handleCepLookup() {
    const cepError = validateCep(form.cep);
    if (cepError || !form.cep) {
      setErrors((e) => ({ ...e, cep: cepError ?? 'Informe o CEP' }));
      return;
    }
    setErrors((e) => ({ ...e, cep: null }));
    setCepLoading(true);
    setHelper(null);
    try {
      const address = await fetchAddressByCep(form.cep);
      patch({ address: formatCepAddress(address), lat: null, lng: null });
      setHelper('Endereço preenchido pelo CEP. Complete com o número ou ponto de referência.');
    } catch (error) {
      setErrors((e) => ({ ...e, cep: toAppError(error).message }));
    } finally {
      setCepLoading(false);
    }
  }

  async function handleUseLocation() {
    setGpsLoading(true);
    setHelper(null);
    try {
      const place = await getCurrentPlace();
      patch({
        address: place.address,
        lat: place.latitude,
        lng: place.longitude,
        cep: place.postalCode ? maskCep(place.postalCode) : form.cep,
      });
      setHelper('Endereço preenchido pela sua localização atual.');
      setErrors((e) => ({ ...e, address: null }));
    } catch (error) {
      setFormError(toAppError(error).message);
    } finally {
      setGpsLoading(false);
    }
  }

  function setQuickDate(daysAhead: number) {
    const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    patch({ date: toDateInput(d.toISOString()) });
  }

  async function handleSave() {
    const departure = parseDateTime(form.date, form.time);
    const price = parseMoney(form.price || '0');
    const next = {
      vehicle: form.vehicleId ? null : 'Selecione o veículo',
      cep: validateCep(form.cep),
      address: validateRequired(form.address, 'o ponto de partida', 3),
      destination: form.destination ? null : 'Selecione o campus de destino',
      date: departure ? null : 'Informe data (DD/MM/AAAA) e horário (HH:MM) válidos',
      price: form.price && Number.isNaN(price) ? 'Valor inválido' : null,
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean) || !departure || !form.destination || !form.vehicleId) return;

    const rule = canSaveRide({
      departureAt: departure,
      seatsOffered: form.seats,
      price,
      vehicle,
      myActiveRides: myRides,
      editingRide,
    });
    if (!rule.ok) {
      setFormError(rule.message);
      return;
    }

    const input: RideInput = {
      vehicle_id: form.vehicleId,
      origin_cep: onlyDigits(form.cep) || null,
      origin_address: form.address.trim(),
      origin_lat: form.lat,
      origin_lng: form.lng,
      destination: form.destination,
      departure_at: departure.toISOString(),
      seats_offered: form.seats,
      price,
      notes: form.notes.trim() || null,
    };

    setSaving(true);
    try {
      const saved = id ? await rideRepository.update(id, input) : await rideRepository.create(user.id, input);
      const reminder = await scheduleRideReminder(saved);
      showMessage(
        id ? 'Carona atualizada' : 'Carona publicada',
        reminder ? 'Você receberá um lembrete 30 minutos antes da saída.' : 'Os passageiros já podem reservar.',
      );
      router.replace(`/carona/${saved.id}`);
    } catch (error) {
      setFormError(toAppError(error).message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState />;
  if (loadError) return <ErrorState message={loadError} onRetry={() => router.replace(id ? `/carona/form?id=${id}` : '/carona/form')} />;
  if (vehicles.length === 0) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="car-sport-outline"
          title="Cadastre um veículo primeiro"
          message="RN03: para oferecer carona é preciso ter um veículo cadastrado e sincronizado."
          actionLabel="Cadastrar veículo"
          onAction={() => router.replace('/veiculo/form')}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: id ? 'Editar carona' : 'Oferecer carona' }} />

      <View style={styles.group}>
        <Label>Veículo</Label>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {vehicles.map((v) => (
            <Chip
              key={v.id}
              label={`${v.model} · ${v.plate}`}
              selected={form.vehicleId === v.id}
              onPress={() => patch({ vehicleId: v.id, seats: Math.min(form.seats, v.seats - 1) })}
            />
          ))}
        </ScrollView>
        {errors.vehicle ? <Text style={[styles.error, { color: c.danger }]}>{errors.vehicle}</Text> : null}
      </View>

      <View style={styles.group}>
        <Label>Ponto de partida</Label>
        <View style={styles.cepRow}>
          <View style={styles.flex}>
            <TextField
              label="CEP (opcional)"
              value={form.cep}
              onChangeText={(t) => patch({ cep: maskCep(t) })}
              error={errors.cep}
              keyboardType="number-pad"
              placeholder="74000-000"
            />
          </View>
          <Button label="Buscar CEP" compact variant="secondary" onPress={handleCepLookup} loading={cepLoading} style={styles.cepButton} />
        </View>
        <Button
          label="Usar minha localização"
          icon="locate-outline"
          variant="secondary"
          onPress={handleUseLocation}
          loading={gpsLoading}
          accessibilityHint="Preenche o endereço com a localização atual do aparelho"
        />
        <TextField
          label="Endereço / ponto de encontro"
          value={form.address}
          onChangeText={(t) => patch({ address: t, lat: null, lng: null })}
          error={errors.address}
          hint={helper ?? undefined}
          placeholder="Ex.: Praça do Sol, Setor Oeste"
        />
      </View>

      <View style={styles.group}>
        <Label>Destino na PUC Goiás</Label>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {CAMPUS_OPTIONS.map((o) => (
            <Chip key={o.value} label={o.label} selected={form.destination === o.value} onPress={() => patch({ destination: o.value })} />
          ))}
        </ScrollView>
        {errors.destination ? <Text style={[styles.error, { color: c.danger }]}>{errors.destination}</Text> : null}
      </View>

      <View style={styles.group}>
        <Label>Data e horário de saída</Label>
        <View style={styles.chips}>
          <Chip label="Hoje" selected={form.date === toDateInput(new Date().toISOString())} onPress={() => setQuickDate(0)} />
          <Chip
            label="Amanhã"
            selected={form.date === toDateInput(new Date(Date.now() + 86400000).toISOString())}
            onPress={() => setQuickDate(1)}
          />
        </View>
        <View style={styles.twoCols}>
          <View style={styles.flex}>
            <TextField
              label="Data"
              value={form.date}
              onChangeText={(t) => patch({ date: maskDate(t) })}
              keyboardType="number-pad"
              placeholder="DD/MM/AAAA"
            />
          </View>
          <View style={styles.flex}>
            <TextField
              label="Horário"
              value={form.time}
              onChangeText={(t) => patch({ time: maskTime(t) })}
              keyboardType="number-pad"
              placeholder="HH:MM"
            />
          </View>
        </View>
        {errors.date ? <Text style={[styles.error, { color: c.danger }]}>{errors.date}</Text> : null}
      </View>

      <View style={styles.group}>
        <Label>{`Vagas oferecidas (máx. ${maxSeats})`}</Label>
        <View style={styles.stepper}>
          <Button
            label="−"
            variant="secondary"
            onPress={() => patch({ seats: Math.max(1, form.seats - 1) })}
            disabled={form.seats <= 1}
            style={styles.stepButton}
          />
          <Text style={[styles.stepValue, { color: c.text }]} accessibilityLabel={`${form.seats} vagas`} accessibilityLiveRegion="polite">
            {form.seats}
          </Text>
          <Button
            label="+"
            variant="secondary"
            onPress={() => patch({ seats: Math.min(maxSeats, form.seats + 1) })}
            disabled={form.seats >= maxSeats}
            style={styles.stepButton}
          />
        </View>
      </View>

      <TextField
        label="Valor por passageiro (R$)"
        value={form.price}
        onChangeText={(t) => patch({ price: t.replace(/[^0-9,]/g, '') })}
        error={errors.price}
        keyboardType="decimal-pad"
        placeholder="0,00"
        hint={`Rateio de combustível. Máximo R$ ${MAX_PRICE},00 (RN06). Deixe vazio para carona gratuita.`}
      />
      <TextField
        label="Observações (opcional)"
        value={form.notes}
        onChangeText={(t) => patch({ notes: t })}
        multiline
        numberOfLines={3}
        maxLength={280}
        placeholder="Ex.: Saio pontualmente, aceito Pix."
      />

      <InlineError message={formError} />
      <Button label={id ? 'Salvar alterações' : 'Publicar carona'} icon="checkmark-circle-outline" onPress={handleSave} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: spacing.sm },
  label: { fontSize: fontSize.sm, fontWeight: '700' },
  chips: { flexDirection: 'row', gap: spacing.sm, paddingRight: spacing.sm },
  error: { fontSize: fontSize.xs },
  cepRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  cepButton: { marginBottom: 0, minHeight: 48 },
  twoCols: { flexDirection: 'row', gap: spacing.md },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  stepButton: { width: 56 },
  stepValue: { fontSize: fontSize.xl, fontWeight: '800', minWidth: 32, textAlign: 'center' },
});
