# Drive-To-PUC

Aplicativo de caronas solidárias para a comunidade da PUC Goiás. Motoristas oferecem caronas para os campus
(Áreas I a V) e dividem o custo da viagem; passageiros buscam, reservam e acompanham suas viagens.

Projeto Integrador – ADS – PUC Goiás – 2026/2.

## Pilha tecnológica

| Camada | Tecnologia |
|---|---|
| Aplicativo | React Native + Expo SDK 58 (TypeScript), Expo Router |
| Backend | Supabase (PostgreSQL, Auth, Row Level Security) |
| Persistência local | AsyncStorage (cache das consultas + fila de sincronização offline) |
| Integração externa | API ViaCEP (endereço pelo CEP) |
| Recursos nativos | Geolocalização (`expo-location`) e notificações locais (`expo-notifications`) |
| Distribuição | EAS Build (gera o APK na nuvem, sem Android Studio) |

O app Java nativo original (pasta `app/`) foi substituído pelo projeto Expo em `mobile/`. Assim o desenvolvimento
fica mais leve (VS Code + navegador/Expo Go), com um único código-fonte que roda no celular e no navegador.

## Estrutura

```
mobile/                    Aplicativo Expo
  src/app/                 Telas (rotas do Expo Router)
    (auth)/                Login e cadastro
    (app)/(tabs)/          Abas: Início, Buscar, Reservas, Caronas, Veículos, Perfil
    (app)/carona/          Detalhes e formulário de carona
    (app)/veiculo/         Formulário de veículo
  src/domain/              Tipos, regras de negócio, validações, filtros e estatísticas
  src/repositories/        Acesso a dados (Supabase + cache local)
  src/services/            Supabase, ViaCEP, localização, notificações, conectividade
  src/storage/             Cache local e fila offline
  src/context/             Sessão do usuário e estado de conexão
  src/components/          Componentes de interface reutilizáveis
supabase/
  migrations/              Schema, regras de negócio (triggers) e RLS
  seed.sql                 Contas e dados de teste
```

## Como executar

Pré-requisito: Node.js 20 ou superior.

```bash
cd mobile
npm install
cp .env.example .env        # preencha com a URL e a chave pública do Supabase
npm run web                 # abre no navegador (layout de celular)
npm start                   # QR Code para abrir no celular pelo app Expo Go
```

### Banco de dados (Supabase)

1. Crie um projeto em https://supabase.com.
2. No **SQL Editor**, execute em ordem os arquivos de `supabase/migrations/`.
3. Execute `supabase/seed.sql` para criar as contas de teste.
4. Em **Authentication → Sign In / Providers**, desative **Confirm email** (seção User Signups) para que novos
   cadastros entrem direto (o envio de e-mail padrão do Supabase só funciona para membros da organização).
5. Copie **Project URL** e a **publishable key** (Project Settings → API) para o `.env`.

## Gerar o APK (sem Android Studio)

```bash
cd mobile
npx eas-cli@latest login            # conta gratuita em expo.dev
npx eas-cli@latest build -p android --profile preview
```

Ao final o EAS mostra um link/QR Code para baixar o `.apk` e instalar no celular.
As variáveis do `.env` precisam ser cadastradas no EAS (`npx eas-cli@latest env:create`) ou no painel do expo.dev.

## Credenciais de teste

| Perfil | E-mail | Senha |
|---|---|---|
| Motorista | motorista@drivetopuc.test | Teste123! |
| Passageiro | passageiro@drivetopuc.test | Teste123! |

## Regras de negócio

| Código | Regra | Onde é verificada |
|---|---|---|
| RN01 | Reserva não pode exceder as vagas livres (com bloqueio de linha contra reservas simultâneas) | `domain/rules.ts` e trigger `apply_booking` |
| RN02 | Passageiro não reserva carona própria, indisponível, nem duas caronas com menos de 1 h de diferença | `domain/rules.ts` e trigger `apply_booking` |
| RN03 | Carona exige veículo do motorista, saída com ≥ 30 min de antecedência, vagas ≤ lugares − 1 e sem outra carona ativa a menos de 1 h | `domain/rules.ts` e trigger `validate_ride` |
| RN04 | Carona com reservas não pode ser excluída nem ter vagas reduzidas abaixo do reservado; ao cancelar, as reservas são canceladas | `domain/rules.ts` e triggers `validate_ride`, `prevent_ride_delete_with_bookings`, `cascade_ride_cancel` |
| RN05 | Reserva só pode ser cancelada até 1 h antes da saída | `domain/rules.ts` e trigger `apply_booking` |
| RN06 | Valor por passageiro limitado a R$ 50,00 (rateio de custos, sem lucro) | `domain/rules.ts` e `check` na tabela `rides` |

## Mapeamento dos requisitos R1–R14

| Req. | Atendimento | Onde verificar |
|---|---|---|
| R1 | 11 telas: login, cadastro, início, buscar, reservas, caronas, veículos, perfil, detalhes da carona, formulário de carona e de veículo | `mobile/src/app` |
| R2 | Cadastro/login com Supabase Auth; perfis Motorista e Passageiro com abas e permissões distintas (RLS) | `(tabs)/_layout.tsx`, `migrations/*` |
| R3 | CRUD completo de Veículo e Carona; Reserva com criar, consultar, cancelar e excluir | `repositories/*`, `veiculo/form.tsx`, `carona/form.tsx` |
| R4 | RN01–RN06 | tabela acima |
| R5 | Cache local de todas as consultas, aviso de offline e fila de sincronização de veículos | `storage/*`, `cachedQuery.ts`, `OfflineBanner.tsx` |
| R6 | Supabase com sincronização da fila ao reconectar | `ConnectivityContext.tsx`, `vehicleRepository.ts` |
| R7 | ViaCEP | `services/viaCepService.ts` |
| R8 | GPS para o ponto de partida e lembrete por notificação 30 min antes | `locationService.ts`, `notificationService.ts` |
| R9 | Busca com filtros (campus, dia, preço), busca textual e ordenação; painel com indicadores e gráfico por campus | `buscar.tsx`, `domain/rideFilters.ts`, `domain/stats.ts` |
| R10 | Estados de carregamento, lista vazia, erro com "tentar novamente" e mensagens traduzidas | `StateViews.tsx`, `domain/errors.ts` |
| R11 | Contraste AA, áreas de toque ≥ 48 dp, rótulos de acessibilidade, tema claro/escuro | `theme/theme.ts`, `components/*` |
| R12 | Camadas `app → repositories → services/storage`, regras em `domain`, credenciais em `.env` | `mobile/src` |
| R13 | Git com branches e PRs; este README | repositório |
| R14 | APK via EAS Build | seção "Gerar o APK" |

## Uso de inteligência artificial

Parte do código e da documentação foi produzida com o auxílio do Claude (Anthropic). Isso precisa constar no
relatório final, conforme a seção 9.1 do documento norteador.
