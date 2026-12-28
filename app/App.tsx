import { StatusBar } from 'expo-status-bar';
import {
  AccessibilityInfo,
  Alert,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Platform,
  View,
} from 'react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { readAsStringAsync, EncodingType } from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './src/theme';
import { matchCards, MatchCard, Profile, SkinType } from './src/data';
import { evaluateCard } from './src/rules';

const EXPLICIT_API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
const IS_GITHUB_PAGES = Platform.OS === 'web'
  && typeof window !== 'undefined'
  && window.location.hostname.endsWith('github.io');
const API_URL = EXPLICIT_API_URL || (IS_GITHUB_PAGES ? '' : 'http://127.0.0.1:8000');
const DEMO_EMAIL = 'demo@dermai.local';
const DEMO_PASSWORD = 'DermAI-Demo-2026';

type Screen =
  | 'auth'
  | 'welcome'
  | 'consent'
  | 'questionnaire'
  | 'camera'
  | 'analysis'
  | 'match'
  | 'detail'
  | 'referral'
  | 'history'
  | 'profile'
  | 'modules'
  | 'genetic'
  | 'pharmacogen'
  | 'formula'
  | 'hormones'
  | 'peptides'
  | 'professionals'
  | 'comparison';

const initialProfile: Profile = {
  skinType: null,
  sensitivity: null,
  reactions: false,
  reactionDetail: '',
  products: [],
  sunExposure: null,
  medications: [],
  pregnancyPossible: null,
  currentRoutine: null,
  diet: null,
  geneticStatus: 'no_disponible',
  pharmacogenomicStatus: 'no_disponible',
  hormonalContext: null,
  personalFormulaConsent: false,
  geneticVariants: [],
  pharmacogeneticMatches: [],
};

const sessionStore = {
  get: async (key: string) => {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    }
    return SecureStore.getItemAsync(key);
  },
  set: async (key: string, value: string) => {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  remove: async (key: string) => {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};

export default function App() {
  const [screen, setScreen] = useState<Screen>('auth');
  const [screenHistory, setScreenHistory] = useState<Screen[]>([]);
  const [consentPhotos, setConsentPhotos] = useState(false);
  const [consentHealth, setConsentHealth] = useState(false);
  const [consentGenetics, setConsentGenetics] = useState(false);
  const [consentTraining, setConsentTraining] = useState(false);
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [photoMessage, setPhotoMessage] = useState('');
  const [selectedCard, setSelectedCard] = useState<MatchCard>(matchCards[0]);
  const [savedCards, setSavedCards] = useState<MatchCard[]>([]);
  const [dismissedCards, setDismissedCards] = useState<string[]>([]);
  const [actionFeedback, setActionFeedback] = useState<{ kind: 'saved' | 'dismissed'; label: string } | null>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const heroEntrance = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);
  const [geneticCsv, setGeneticCsv] = useState('');
  const [geneticFileName, setGeneticFileName] = useState('');
  const [geneticFormat, setGeneticFormat] = useState<'csv' | 'pdf' | null>(null);
  const [geneticBase64, setGeneticBase64] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [liveMessage, setLiveMessage] = useState('');
  const [matchCardIndex, setMatchCardIndex] = useState(0);
  const [geneticMessage, setGeneticMessage] = useState('');
  const [hormonalNote, setHormonalNote] = useState('');

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => setReduceMotion(false));
  }, []);

  useEffect(() => {
    sessionStore.get('dermai_auth_token')
      .then((token) => {
        if (token) setScreen('welcome');
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (IS_GITHUB_PAGES) {
      setAuthEmail(DEMO_EMAIL);
      setAuthPassword(DEMO_PASSWORD);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = 'es-MX';
      document.title = 'DermAI';
    }
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      heroEntrance.setValue(1);
      return;
    }
    heroEntrance.setValue(0);
    Animated.timing(heroEntrance, {
      toValue: 1,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [heroEntrance, reduceMotion, screen]);

  const blockedCards = useMemo(
    () =>
      matchCards
        .map((card) => {
          let adjustedScore = card.score;

          if (card.type === 'protector') {
            if (profile.skinType === 'mixta' || profile.skinType === 'sensible') adjustedScore += 3;
            if (profile.sunExposure === 'alta') adjustedScore += 5;
            if (profile.sensitivity === 'alta') adjustedScore += 2;
          } else if (card.type === 'retinol') {
            if (profile.reactions) adjustedScore -= 20;
            if (profile.sensitivity === 'alta') adjustedScore -= 8;
            if (profile.currentRoutine === 'sencilla') adjustedScore -= 2;
          }

          return {
            card: { ...card, score: Math.max(0, Math.min(100, adjustedScore)) },
            result: evaluateCard(card, profile),
          };
        })
        .sort((a, b) => b.card.score - a.card.score),
    [profile],
  );

  const navigateTo = (nextScreen: Screen) => {
    if (nextScreen === screen) return;
    setScreenHistory((current) => [...current, screen]);
    setScreen(nextScreen);
  };

  const goBack = () => {
    if (screenHistory.length === 0) {
      setScreen('welcome');
      return;
    }
    const previousScreen = screenHistory[screenHistory.length - 1];
    setScreenHistory((current) => current.slice(0, -1));
    setScreen(previousScreen);
  };

  const goMatch = () => navigateTo('match');

  const renderHeader = (title?: string) => (
    <View style={styles.header}>
      {screen !== 'welcome' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={goBack}
          style={styles.headerIcon}
        >
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
      ) : (
        <View style={styles.headerIcon} />
      )}
      <Text style={styles.brandTitle}>{title || 'DermAI'}</Text>
      <View style={styles.headerIcon} />
    </View>
  );

  const ConsentRow = ({
    title,
    description,
    value,
    onChange,
    disabled = false,
  }: {
    title: string;
    description: string;
    value: boolean;
    onChange: (value: boolean) => void;
    disabled?: boolean;
  }) => (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled }}
      onPress={() => !disabled && onChange(!value)}
      disabled={disabled}
      style={[styles.consentCard, value && styles.consentCardSelected, disabled && styles.consentCardDisabled]}
    >
      <View style={[styles.checkbox, value && styles.checkboxSelected]}>
        {value ? <Ionicons name="checkmark" size={16} color={colors.white} /> : null}
      </View>
      <View style={styles.consentCopy}>
        <Text style={styles.consentTitle}>{title}</Text>
        <Text style={styles.bodySmall}>{description}</Text>
      </View>
    </Pressable>
  );

  const submitAuth = async () => {
    setAuthMessage('');
    if (!authEmail.includes('@') || authPassword.length < 8) {
      setAuthMessage('Usa un correo válido y una contraseña de al menos 8 caracteres.');
      return;
    }
    if (IS_GITHUB_PAGES) {
      if (authEmail.trim().toLowerCase() !== DEMO_EMAIL || authPassword !== DEMO_PASSWORD) {
        setAuthMessage('En GitHub Pages usa el correo y la contraseña de demostración que aparecen debajo.');
        return;
      }
      await sessionStore.set('dermai_auth_token', 'github-pages-demo-session');
      await sessionStore.set('dermai_user_email', DEMO_EMAIL);
      setAuthPassword('');
      setScreen('welcome');
      return;
    }
    try {
      const response = await fetch(`${API_URL}/auth/${authMode === 'register' ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });
      const data = await response.json();
      if (!response.ok) {
        setAuthMessage(data.detail || 'No pudimos iniciar sesión.');
        return;
      }
      await sessionStore.set('dermai_auth_token', data.token);
      await sessionStore.set('dermai_user_email', data.email);
      setAuthPassword('');
      setScreen('welcome');
    } catch {
      setAuthMessage('No fue posible conectar con la API local.');
    }
  };

  const renderAuth = () => (
    <ScrollView contentContainerStyle={styles.authPage}>
      <View style={styles.authBrand}>
        <Ionicons name="sparkles" size={26} color={colors.white} />
        <Text style={styles.authBrandText}>DermAI</Text>
      </View>
      <View style={styles.authCard}>
        <Text style={styles.eyebrow}>{authMode === 'register' ? 'CREA TU CUENTA' : 'BIENVENIDA DE NUEVO'}</Text>
        <Text style={styles.authTitle}>{authMode === 'register' ? 'Protege tu perfil' : 'Inicia sesión'}</Text>
        <Text style={styles.authCopy}>
          Tus datos se guardan con controles de privacidad. Nunca compartimos tus resultados automáticamente.
        </Text>
        {IS_GITHUB_PAGES ? (
          <View style={styles.authMessage}>
            <Ionicons name="shield-checkmark" size={18} color={colors.teal} />
            <Text style={styles.authMessageText}>
              Acceso demo: {DEMO_EMAIL} / {DEMO_PASSWORD}
            </Text>
          </View>
        ) : null}
        <Text style={styles.inputLabel}>Correo electrónico</Text>
        <TextInput
          value={authEmail}
          onChangeText={setAuthEmail}
          accessibilityLabel="Correo electrónico"
          accessibilityHint="Escribe tu dirección de correo"
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="nombre@correo.com"
          style={styles.authInput}
        />
        <Text style={styles.inputLabel}>Contraseña</Text>
        <TextInput
          value={authPassword}
          onChangeText={setAuthPassword}
          accessibilityLabel="Contraseña"
          accessibilityHint="Debes usar al menos ocho caracteres"
          secureTextEntry
          placeholder="Mínimo 8 caracteres"
          style={styles.authInput}
        />
        {authMessage ? (
          <View style={styles.authMessage}>
            <Ionicons name="information-circle" size={18} color={colors.red} />
            <Text style={styles.authMessageText}>{authMessage}</Text>
          </View>
        ) : null}
        <PrimaryButton
          label={authMode === 'register' ? 'Crear cuenta segura' : 'Entrar'}
          icon={authMode === 'register' ? 'person-add' : 'log-in'}
          onPress={submitAuth}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAuthMode((current) => current === 'login' ? 'register' : 'login');
            setAuthMessage('');
          }}
          style={styles.authSwitch}
        >
          <Text style={styles.authSwitchText}>
            {authMode === 'login' ? '¿Primera vez? Crear una cuenta' : 'Ya tengo una cuenta'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );

  const renderWelcome = () => (
    <ScrollView contentContainerStyle={styles.welcomeContent}>
      <View style={styles.welcomeTop}>
        <View style={styles.brandMark}>
          <Ionicons name="sparkles" size={18} color={colors.white} />
          <Text style={styles.brandMarkText}>DermAI</Text>
        </View>
        <View style={styles.welcomeStatus}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>TU ESPACIO DE CUIDADO</Text>
        </View>
      </View>
      <Animated.View
        style={[
          styles.heroVisual,
          {
            opacity: heroEntrance,
            transform: [
              {
                translateY: heroEntrance.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, 0],
                }),
              },
              {
                rotate: heroEntrance.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['-1deg', '0deg'],
                }),
              },
            ],
          },
        ]}
      >
        <View style={[styles.skinOrb, styles.skinOrbOne]} />
        <View style={[styles.skinOrb, styles.skinOrbTwo]} />
        <View style={styles.halftoneLeft}>
          {[0, 1, 2, 3, 4].map((row) => (
            <View key={row} style={styles.halftoneRow}>
              {[0, 1, 2, 3, 4, 5].map((dot) => (
                <View
                  key={dot}
                  style={[
                    styles.halftoneDot,
                    (row + dot) % 2 === 0 && styles.halftoneDotLarge,
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={styles.posterSticker}>
          <Text style={styles.posterStickerText}>SKIN</Text>
          <Text style={styles.posterStickerTextSmall}>MATCH 01</Text>
        </View>
        <View style={styles.heroGlow} />
        <View style={styles.productBottle}>
          <View style={styles.productCap}>
            <View style={styles.productCapShine} />
          </View>
          <View style={styles.productBottleBody}>
            <View style={styles.productBottleShine} />
            <Ionicons name="sparkles" size={34} color={colors.white} />
            <Text style={styles.productBottleText}>DERM</Text>
          </View>
        </View>
        <View style={[styles.floatingIcon, styles.floatingIconLeft]}>
          <Ionicons name="shield-checkmark" size={22} color={colors.teal} />
        </View>
        <View style={[styles.floatingIcon, styles.floatingIconRight]}>
          <Ionicons name="heart" size={20} color={colors.coral} />
        </View>
        <View style={styles.heroArc} />
        <View style={styles.matchBadge}>
          <Ionicons name="sparkles" size={28} color={colors.teal} />
        </View>
      </Animated.View>
      <Text style={styles.eyebrow}>BIENVENIDA A TU</Text>
      <View style={styles.displayTitleWrap}>
        <Text style={styles.displayTitleShadow}>MATCH</Text>
        <Text style={styles.displayTitle}>MATCH</Text>
      </View>
      <Text style={styles.heroTitle}>Tu piel tiene una historia.</Text>
      <Text style={styles.heroText}>
        Orientación educativa sobre tu piel, basada en ciencia revisada y diseñada
        para ayudarte a decidir con seguridad.
      </Text>
      <View style={styles.featureRow}>
        <Feature icon="camera-outline" label="Foto guiada" />
        <Feature icon="color-filter-outline" label="Tu perfil" />
        <Feature icon="heart-outline" label="Match seguro" />
      </View>
      <PrimaryButton label="Encontrar mi match" onPress={() => navigateTo('consent')} />
      <Text style={styles.disclaimer}>
        Esto es orientación educativa, no reemplaza a un dermatólogo.
      </Text>
    </ScrollView>
  );

  const renderConsent = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Antes de comenzar')}
      <Text style={styles.pageTitle}>Tu privacidad va primero</Text>
      <Text style={styles.pageText}>
        Elige qué información quieres compartir. Puedes cambiarlo después.
      </Text>
      <ConsentRow
        title="Fotos"
        description="Usar fotos para orientación educativa temporal."
        value={consentPhotos}
        onChange={setConsentPhotos}
      />
      <ConsentRow
        title="Datos de salud"
        description="Sensibilidad, reacciones y otros antecedentes."
        value={consentHealth}
        onChange={setConsentHealth}
      />
      <ConsentRow
        title="Datos genéticos"
        description="Reserva autorización para una futura integración con laboratorios certificados."
        value={consentGenetics}
        onChange={setConsentGenetics}
      />
      <ConsentRow
        title="Mejorar el modelo"
        description="Consentimiento opcional para uso anonimizado. No es obligatorio."
        value={consentTraining}
        onChange={setConsentTraining}
      />
      <View style={styles.infoBox}>
        <Ionicons name="shield-checkmark-outline" size={22} color={colors.teal} />
        <Text style={styles.infoText}>
          DermAI no diagnostica, no prescribe medicamentos y no reemplaza atención médica.
        </Text>
      </View>
      <PrimaryButton
        label="Continuar"
        disabled={!consentHealth}
        onPress={() => navigateTo('questionnaire')}
      />
    </ScrollView>
  );

  const questions = [
    {
      title: '¿Cómo describirías tu piel hoy?',
      options: [
        ['seca', 'Seca'],
        ['mixta', 'Mixta'],
        ['grasa', 'Grasa'],
        ['sensible', 'Sensible'],
      ] as const,
    },
    {
      title: '¿Qué nivel de sensibilidad percibes?',
      options: [
        ['baja', 'Baja'],
        ['media', 'Media'],
        ['alta', 'Alta'],
      ] as const,
    },
    {
      title: '¿Has tenido una reacción o irritación previa?',
      options: [
        ['no', 'No la recuerdo'],
        ['leve', 'Sí, leve'],
        ['alta', 'Sí, importante'],
      ] as const,
    },
    {
      title: '¿Tomas medicamentos recetados o estás embarazada?',
      options: [
        ['no', 'No'],
        ['medicamentos', 'Sí, medicamentos'],
        ['embarazo', 'Sí, embarazo posible'],
        ['no_indica', 'Prefiero no indicar'],
      ] as const,
    },
    {
      title: '¿Cómo describirías tu rutina actual?',
      options: [
        ['sencilla', 'Sencilla'],
        ['activa', 'Uso varios activos'],
        ['ninguna', 'Casi ninguna'],
      ] as const,
    },
    {
      title: '¿Cómo describirías tus hábitos de alimentación?',
      options: [
        ['balanceada', 'Balanceada'],
        ['variable', 'Variable'],
        ['no_indica', 'Prefiero no indicar'],
      ] as const,
    },
    {
      title: '¿Cuánta exposición solar tienes habitualmente?',
      options: [
        ['baja', 'Baja'],
        ['media', 'Media'],
        ['alta', 'Alta'],
      ] as const,
    },
  ];

  const answerQuestion = (value: string) => {
    if (questionIndex === 0) {
      setProfile((current) => ({ ...current, skinType: value as SkinType }));
    } else if (questionIndex === 1) {
      setProfile((current) => ({
        ...current,
        sensitivity: value as 'baja' | 'media' | 'alta',
      }));
    } else if (questionIndex === 2) {
      setProfile((current) => ({
        ...current,
        reactions: value !== 'no',
        reactionDetail: value === 'alta'
          ? 'Reacción previa importante'
          : value === 'leve'
            ? 'Reacción previa leve'
            : '',
      }));
    } else if (questionIndex === 3) {
      setProfile((current) => ({
        ...current,
        pregnancyPossible: value === 'no_indica'
          ? null
          : value === 'embarazo',
        medications: value === 'medicamentos'
          ? ['Medicamento recetado declarado']
          : [],
      }));
    } else if (questionIndex === 4) {
      setProfile((current) => ({
        ...current,
        currentRoutine: value as Profile['currentRoutine'],
      }));
    } else if (questionIndex === 5) {
      setProfile((current) => ({
        ...current,
        diet: value as Profile['diet'],
      }));
    } else if (questionIndex === 6) {
      setProfile((current) => ({
        ...current,
        sunExposure: value as 'baja' | 'media' | 'alta',
      }));
    }

    if (questionIndex < questions.length - 1) {
      setQuestionIndex((current) => current + 1);
    } else {
      navigateTo('camera');
    }
  };

  const renderQuestionnaire = () => {
    const question = questions[questionIndex];
    return (
      <ScrollView contentContainerStyle={styles.pageContent}>
        {renderHeader('Cuéntanos de tu piel')}
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
            { width: `${((questionIndex + 1) / questions.length) * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.stepText}>Paso {questionIndex + 1} de {questions.length}</Text>
        <Text style={styles.pageTitle}>{question.title}</Text>
        <View style={styles.optionsGrid}>
          {question.options.map(([value, label]) => (
            <OptionButton
              key={value}
              label={label}
              selected={(
                (questionIndex === 0 && profile.skinType === value) ||
                (questionIndex === 1 && profile.sensitivity === value) ||
                (questionIndex === 2 && (
                  (value === 'no' && !profile.reactions) ||
                  (value === 'leve' && profile.reactionDetail.includes('leve')) ||
                  (value === 'alta' && profile.reactionDetail.includes('importante'))
                )) ||
                (questionIndex === 3 && (
                  (value === 'medicamentos' && profile.medications.length > 0) ||
                  (value === 'embarazo' && profile.pregnancyPossible === true) ||
                  (value === 'no' && profile.medications.length === 0 && profile.pregnancyPossible === false) ||
                  (value === 'no_indica' && profile.medications.length === 0 && profile.pregnancyPossible === null)
                )) ||
                (questionIndex === 4 && profile.currentRoutine === value) ||
                (questionIndex === 5 && profile.diet === value) ||
                (questionIndex === 6 && profile.sunExposure === value)
              )}
              onPress={() => answerQuestion(value)}
            />
          ))}
        </View>
      </ScrollView>
    );
  };

  const takePhoto = async () => {
    if (!cameraPermission?.granted) {
      const response = await requestCameraPermission();
      if (!response.granted) {
        setPhotoMessage('Activa la cámara o elige una foto de tu biblioteca.');
        return;
      }
    }

    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.6 });
      if (photo?.uri) {
        setPhotoMessage('Foto válida. Podemos continuar.');
        setTimeout(() => navigateTo('analysis'), 500);
      }
    } catch {
      setPhotoMessage('No pudimos procesar la foto. Intenta de nuevo.');
    }
  };

  const pickGeneticFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['text/csv', 'application/pdf'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return;

    const asset = result.assets[0];
    const name = asset.name.toLowerCase();
    if (!name.endsWith('.csv') && !name.endsWith('.pdf')) {
      setGeneticMessage('Formato no admitido. Selecciona un archivo CSV o PDF.');
      return;
    }

    setGeneticFileName(asset.name);
    setGeneticMessage('');
    setGeneticFormat(name.endsWith('.pdf') ? 'pdf' : 'csv');

    try {
      if (name.endsWith('.csv')) {
        const content = Platform.OS === 'web'
          ? await (await fetch(asset.uri)).text()
          : await readAsStringAsync(asset.uri, { encoding: EncodingType.UTF8 });
        setGeneticCsv(content);
      } else {
        let content: string;
        if (Platform.OS === 'web') {
          const bytes = new Uint8Array(await (await fetch(asset.uri)).arrayBuffer());
          let binary = '';
          const chunkSize = 0x8000;
          for (let index = 0; index < bytes.length; index += chunkSize) {
            binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
          }
          content = btoa(binary);
        } else {
          content = await readAsStringAsync(asset.uri, { encoding: EncodingType.Base64 });
        }
        setGeneticBase64(content);
        setGeneticCsv('');
      }
    } catch {
      setGeneticMessage('No pudimos leer el archivo. Intenta seleccionar otro.');
    }
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.6,
    });
    if (!result.canceled) {
      setPhotoMessage('Foto válida. Podemos continuar.');
      setTimeout(() => navigateTo('analysis'), 500);
    }
  };

  const renderCamera = () => (
    <View style={styles.cameraPage}>
      {renderHeader('Foto guiada')}
      {cameraPermission?.granted ? (
        <CameraView ref={cameraRef} style={styles.camera} facing="front">
          <View style={styles.cameraGuide}>
            <Text style={styles.cameraGuideText}>Mantén el rostro dentro del óvalo</Text>
          </View>
        </CameraView>
      ) : (
        <View style={[styles.camera, styles.cameraFallback]}>
          <Ionicons name="person-circle-outline" size={140} color={colors.tealLight} />
          <Text style={styles.cameraFallbackText}>Necesitamos acceso a tu cámara</Text>
        </View>
      )}
      <View style={styles.cameraControls}>
        <Text style={styles.cameraHint}>Usa luz uniforme y mantén el teléfono quieto.</Text>
        {photoMessage ? (
          <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.statusMessage}>
            <Text style={styles.photoMessage}>{photoMessage}</Text>
          </View>
        ) : null}
        <View style={styles.cameraButtons}>
          <SecondaryButton label="Elegir foto" onPress={pickPhoto} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tomar foto"
            accessibilityHint="Activa el control de calidad y toma una foto si está disponible"
            onPress={takePhoto}
            style={styles.captureButton}
          >
            <View style={styles.captureInner} />
          </Pressable>
        </View>
      </View>
    </View>
  );

  const renderAnalysis = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Tu análisis')}
      <View style={styles.resultCard}>
        <View style={styles.resultTop}>
          <View>
            <Text style={styles.eyebrow}>COMPATIBILIDAD ESTIMADA</Text>
            <Text style={styles.scoreText}>78%</Text>
          </View>
          <View style={styles.confidencePill}>
            <Text style={styles.confidenceText}>Confianza media</Text>
          </View>
        </View>
        <Text style={styles.resultTitle}>Tu perfil muestra posibilidades claras</Text>
        <Text style={styles.bodyCopy}>
          Una protección solar ligera y una rutina sencilla podrían adaptarse mejor a tu
          objetivo. Este resultado no identifica una enfermedad.
        </Text>
        <View style={styles.resultTags}>
          <Text style={styles.tag}>Piel {profile.skinType || 'por definir'}</Text>
          <Text style={styles.tag}>Sensibilidad {profile.sensitivity || 'media'}</Text>
        </View>
        <View style={styles.factorsGrid}>
          <View style={styles.factorItem}>
            <Ionicons name="leaf-outline" size={18} color={colors.teal} />
            <Text style={styles.factorText}>
              Rutina: {profile.currentRoutine === 'activa' ? 'activa' : profile.currentRoutine || 'por definir'}
            </Text>
          </View>
          <View style={styles.factorItem}>
            <Ionicons name="sunny-outline" size={18} color={colors.coral} />
            <Text style={styles.factorText}>
              Sol: {profile.sunExposure || 'por definir'}
            </Text>
          </View>
        </View>
        {profile.geneticVariants.length > 0 ? (
          <View style={styles.researchFactorCard}>
            <View style={styles.researchFactorHeader}>
              <Ionicons name="flask" size={18} color={colors.ink} />
              <Text style={styles.researchFactorTitle}>Datos de investigación considerados</Text>
            </View>
            {profile.pharmacogeneticMatches.length > 0 ? (
              profile.pharmacogeneticMatches.map((match) => (
                <Text key={`${match.farmaco}-${match.alelo_o_genotipo}`} style={styles.researchFactorText}>
                  • HLA-B{match.alelo_o_genotipo}: referencia educativa con {match.farmaco}. Consulta a tu médico antes de cambiar tratamientos.
                </Text>
              ))
            ) : (
              <Text style={styles.researchFactorText}>
                • No apareció una regla farmacogenética validada para las variantes cargadas.
              </Text>
            )}
            <Text style={styles.researchFactorSource}>
              Datos de prueba · Fuente visible en cada coincidencia
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.infoBox}>
        <Ionicons name="git-network-outline" size={22} color={colors.teal} />
        <Text style={styles.infoText}>
          Admisión preparada para resultados certificados de ADN y farmacogenómica. Mientras no exista una integración clínica validada, no inferimos datos genéticos, hormonales ni reacciones garantizadas.
        </Text>
      </View>
      <View style={styles.infoBox}>
        <Ionicons name="information-circle-outline" size={22} color={colors.teal} />
        <Text style={styles.infoText}>
          Comparte esta orientación con un profesional si tienes dudas o antecedentes.
        </Text>
      </View>
      <PrimaryButton label="Ver opciones compatibles" onPress={goMatch} />
      <Text style={styles.disclaimer}>
        Esto es orientación educativa, no reemplaza a un dermatólogo.
      </Text>
    </ScrollView>
  );

  const saveCard = (card: MatchCard) => {
    const alreadySaved = savedCards.some((item) => item.id === card.id);
    if (alreadySaved) {
      setSavedCards((current) => current.filter((item) => item.id !== card.id));
      setActionFeedback({ kind: 'dismissed', label: 'Quitado de favoritos' });
      setLiveMessage(`${card.name} quitado de favoritos.`);
    } else {
      setSavedCards((current) => [...current, card]);
      setActionFeedback({ kind: 'saved', label: 'Guardado en favoritos' });
      setLiveMessage(`${card.name} guardado en favoritos.`);
    }
    setTimeout(() => setActionFeedback(null), 1800);
  };

  const openCard = (card: MatchCard) => {
    setSelectedCard(card);
    setLiveMessage(`Abriendo detalles de ${card.name}.`);
    navigateTo('detail');
  };

  const renderMatch = () => (
    <View style={styles.matchPage}>
      {renderHeader('Tu match')}
      {actionFeedback ? (
        <View
          accessibilityRole="status"
          accessibilityLiveRegion="polite"
          style={[
            styles.actionFeedback,
            actionFeedback.kind === 'saved' ? styles.actionFeedbackSaved : styles.actionFeedbackDismissed,
          ]}
        >
          <Ionicons
            name={actionFeedback.kind === 'saved' ? 'heart' : 'close-circle'}
            size={20}
            color={colors.white}
          />
          <Text style={styles.actionFeedbackText}>{actionFeedback.label}</Text>
        </View>
      ) : null}
      <Text style={styles.matchCount}>
        {blockedCards.filter(({ card }) => !dismissedCards.includes(card.id)).length} opciones encontradas
      </Text>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cardList}
        onScroll={(event) => {
          const width = 338;
          const nextIndex = Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width));
          if (nextIndex !== matchCardIndex) {
            setMatchCardIndex(nextIndex);
            const card = blockedCards[nextIndex]?.card;
            if (card) setLiveMessage(`Tarjeta ${nextIndex + 1} de ${blockedCards.length}: ${card.name}.`);
          }
        }}
        scrollEventThrottle={16}
      >
        {blockedCards
          .filter(({ card }) => !dismissedCards.includes(card.id))
          .map(({ card, result }) => (
          <View key={card.id} style={styles.matchCard}>
            <View style={styles.exampleBadgeCard}>
              <Text style={styles.exampleBadgeCardText}>DATOS DE PRUEBA</Text>
            </View>
            {profile.pharmacogeneticMatches.length > 0 ? (
              <View style={styles.researchCardBadge}>
                <Ionicons name="flask-outline" size={12} color={colors.ink} />
                <Text style={styles.researchCardBadgeText}>PERFIL CONSIDERADO</Text>
              </View>
            ) : null}
            {savedCards.some((item) => item.id === card.id) ? (
              <View style={styles.savedStamp}>
                <Ionicons name="heart" size={16} color={colors.white} />
                <Text style={styles.savedStampText}>GUARDADO</Text>
              </View>
            ) : (
              <View style={styles.matchStamp}>
              <Text style={styles.matchStampText}>MATCH</Text>
              </View>
            )}
            <View
              style={[
                styles.cardVisual,
                card.type === 'retinol' ? styles.cardVisualRetinol : styles.cardVisualSun,
              ]}
            >
              <View style={styles.visualOrbOuter} />
              <View style={styles.visualOrbInner} />
              <View style={styles.visualPod}>
                <View style={styles.visualPodShine} />
              <Ionicons
                name={card.type === 'retinol' ? 'flask-outline' : 'sunny-outline'}
                size={58}
                color={colors.white}
              />
              </View>
              <View style={styles.scoreBadge}>
                <Text style={styles.scoreBadgeText}>{card.score}%</Text>
              </View>
            </View>
            <Text style={styles.cardCategory}>{card.category}</Text>
            <Text style={styles.cardTitle}>{card.name}</Text>
            <Text style={styles.cardReason}>{card.reason}</Text>
            <View style={[styles.cautionBox, !result.allowed && styles.cautionBlocked]}>
              <Ionicons
                name={!result.allowed ? 'alert-circle-outline' : 'shield-checkmark-outline'}
                size={20}
                color={!result.allowed ? colors.red : colors.teal}
              />
              <Text style={styles.cautionText}>
                {!result.allowed ? result.reason : card.caution}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => openCard(card)}
              style={styles.sourceRow}
            >
              <Text style={styles.sourceText}>{card.source}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.teal} />
            </Pressable>
            <View style={styles.cardActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="No me sirve"
                accessibilityHint="Descarta esta opción y muestra la siguiente tarjeta"
                style={[styles.actionButton, styles.actionNo]}
                onPress={() => {
                  setDismissedCards((current) =>
                    current.includes(card.id) ? current : [...current, card.id],
                  );
                  setActionFeedback({ kind: 'dismissed', label: 'Descartado' });
                  setLiveMessage(`${card.name} descartado.`);
                  setTimeout(() => setActionFeedback(null), 1800);
                }}
              >
                <Ionicons name="close" size={26} color={colors.red} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  savedCards.some((item) => item.id === card.id)
                    ? 'Quitar de favoritos'
                    : 'Guardar en favoritos'
                }
                accessibilityHint="Alterna si esta opción queda guardada"
                accessibilityState={{
                  selected: savedCards.some((item) => item.id === card.id),
                  disabled: !result.allowed,
                }}
                disabled={!result.allowed}
                style={[
                  styles.actionButton,
                  styles.actionYes,
                  savedCards.some((item) => item.id === card.id) && styles.actionSaved,
                  !result.allowed && styles.actionDisabled,
                ]}
                onPress={() => saveCard(card)}
              >
                <Ionicons
                  name={savedCards.some((item) => item.id === card.id) ? 'heart' : 'heart-outline'}
                  size={24}
                  color={colors.white}
                />
              </Pressable>
            </View>
            {!result.allowed ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => navigateTo('referral')}
                style={styles.referralLink}
              >
                <Text style={styles.referralLinkText}>Consultar a un profesional</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );

  const renderDetail = () => {
    const result = evaluateCard(selectedCard, profile);
    return (
      <ScrollView contentContainerStyle={styles.pageContent}>
        {renderHeader(selectedCard.category)}
        <View
          style={[
            styles.detailVisual,
            selectedCard.type === 'retinol'
              ? styles.cardVisualRetinol
              : styles.cardVisualSun,
          ]}
        >
          <View style={styles.visualOrbOuter} />
          <View style={styles.visualOrbInner} />
          <View style={styles.visualPod}>
            <View style={styles.visualPodShine} />
          <Ionicons
            name={selectedCard.type === 'retinol' ? 'flask-outline' : 'sunny-outline'}
            size={64}
            color={colors.white}
          />
          </View>
        </View>
        <Text style={styles.pageTitle}>{selectedCard.name}</Text>
        <View style={styles.detailScoreRow}>
          <Text style={styles.detailScore}>{selectedCard.score}% compatible</Text>
          <Text style={styles.detailConfidence}>Confianza: {result.confidence}</Text>
        </View>
        <Text style={styles.sectionTitle}>¿Por qué?</Text>
        <Text style={styles.bodyCopy}>{selectedCard.reason}</Text>
        <Text style={styles.sectionTitle}>Contradicaciones y precauciones</Text>
        <Text style={styles.bodyCopy}>{selectedCard.caution}</Text>
        <Text style={styles.sectionTitle}>Fuente y versión</Text>
        <Text style={styles.bodyCopy}>
          {selectedCard.source} · Versión {selectedCard.version}
        </Text>
        <Text style={styles.bodySmall}>
          Consulta: {selectedCard.fecha_consulta} · URL: {selectedCard.url}
        </Text>
        <View style={styles.evidenceCard}>
          <View style={styles.evidenceHeader}>
            <Ionicons name="ribbon-outline" size={22} color={colors.teal} />
            <Text style={styles.evidenceTitle}>Fundamentos visibles</Text>
          </View>
          <Text style={styles.bodySmall}>
            Motivo: {selectedCard.reason}
          </Text>
          <Text style={styles.bodySmall}>
            Nivel de confianza: {result.confidence}. Es una orientación basada en datos declarados, no una garantía clínica.
          </Text>
          <Text style={styles.bodySmall}>
            ADN, farmacogenómica y hormonas no sustituyen evaluación médica. Se requieren fuentes clínicas validadas y pruebas independientes antes de personalizar fórmulas.
          </Text>
          {profile.pharmacogeneticMatches.length > 0 ? (
            profile.pharmacogeneticMatches.map((match) => (
              <View key={`detail-${match.farmaco}-${match.alelo_o_genotipo}`} style={styles.researchDetailRow}>
                <Ionicons name="flask-outline" size={18} color={colors.teal} />
                <Text style={styles.researchDetailText}>
                  Perfil considerado: HLA-B{match.alelo_o_genotipo} con referencia a {match.farmaco}. Esta coincidencia no significa que esta opción requiera el mismo manejo.
                  {'\n'}Fuente: {match.fuente} · {match.url}
                </Text>
              </View>
            ))
          ) : profile.geneticVariants.length > 0 ? (
            <Text style={styles.bodySmall}>
              Perfil considerado: no apareció una regla farmacogenética validada para las variantes cargadas.
            </Text>
          ) : null}
        </View>
        {!result.allowed ? (
          <PrimaryButton label="Consultar a un profesional" onPress={() => navigateTo('referral')} />
        ) : (
          <PrimaryButton
            label={savedCards.some((item) => item.id === selectedCard.id) ? 'Quitar de favoritos' : 'Guardar en favoritos'}
            icon={savedCards.some((item) => item.id === selectedCard.id) ? 'heart' : 'heart-outline'}
            onPress={() => {
              saveCard(selectedCard);
            }}
          />
        )}
        <Text style={styles.disclaimer}>
          Esto es orientación educativa, no reemplaza a un dermatólogo.
        </Text>
      </ScrollView>
    );
  };

  const renderReferral = () => (
    <ScrollView
      contentContainerStyle={styles.referralPage}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
    >
      {renderHeader('Atención recomendada')}
      <View style={styles.alertIcon}>
        <Ionicons name="alert-circle" size={58} color={colors.red} />
      </View>
      <Text style={styles.referralTitle}>Esta señal requiere atención profesional</Text>
      <Text style={styles.referralText}>
        DermAI no puede confirmar qué ocurre ni indicar un tratamiento. Contacta a un
        dermatólogo o farmacéutico para una evaluación.
      </Text>
      <View style={styles.emergencyBox}>
        <Text style={styles.emergencyTitle}>Busca atención urgente si hay:</Text>
        <Text style={styles.emergencyItem}>• Sangrado o una lesión que cambia rápidamente</Text>
        <Text style={styles.emergencyItem}>• Hinchazón grave o dificultad para respirar</Text>
        <Text style={styles.emergencyItem}>• Fiebre con erupción o reacción severa</Text>
      </View>
      <PrimaryButton
        label="Continuar con orientación"
        variant="danger"
        onPress={() => navigateTo('analysis')}
      />
    </ScrollView>
  );

  const renderHistory = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Tu historial')}
      <Text style={styles.pageTitle}>Seguimiento</Text>
      <View style={styles.timelineItem}>
        <View style={styles.timelineDot} />
        <View style={styles.timelineCopy}>
          <Text style={styles.timelineDate}>Hoy</Text>
          <Text style={styles.timelineTitle}>Perfil actualizado</Text>
          <Text style={styles.bodySmall}>
            {profile.skinType || 'Sin tipo definido'} · sensibilidad {profile.sensitivity || 'por definir'}
          </Text>
        </View>
      </View>
      {savedCards.map((card) => (
        <View key={card.id} style={styles.timelineItem}>
          <View style={styles.timelineDot} />
          <View style={styles.timelineCopy}>
            <Text style={styles.timelineDate}>Hoy</Text>
            <Text style={styles.timelineTitle}>Guardaste {card.name}</Text>
            <Text style={styles.bodySmall}>{card.score}% compatible</Text>
          </View>
        </View>
      ))}
      {savedCards.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="time-outline" size={42} color={colors.teal} />
          <Text style={styles.emptyTitle}>Aquí aparecerán tus matches</Text>
          <Text style={styles.bodySmall}>Guarda una opción para comenzar tu seguimiento.</Text>
        </View>
      ) : null}
    </ScrollView>
  );

  const renderProfile = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Perfil')}
      <View style={styles.profileHeader}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={34} color={colors.white} />
        </View>
        <View>
          <Text style={styles.profileName}>Tu perfil de piel</Text>
          <Text style={styles.bodySmall}>Datos administrados por ti</Text>
        </View>
      </View>
      <ProfileRow icon="camera-outline" title="Consentimientos" onPress={() => navigateTo('consent')} />
      <ProfileRow icon="grid-outline" title="Módulos de investigación" onPress={() => navigateTo('modules')} />
      <ProfileRow icon="shield-checkmark-outline" title="Privacidad y datos" onPress={() => Alert.alert('Privacidad', 'Puedes revocar permisos y eliminar tu cuenta desde esta sección.')} />
      <ProfileRow icon="accessibility-outline" title="Accesibilidad" onPress={() => Alert.alert('Accesibilidad', 'DermAI admite lectura en voz alta, contrastes y botones sin gestos.')} />
      <ProfileRow icon="log-out-outline" title="Cerrar sesión" onPress={async () => {
        try {
          const token = await sessionStore.get('dermai_auth_token');
          if (token) {
            await fetch(`${API_URL}/auth/logout`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
            });
          }
        } finally {
          await sessionStore.remove('dermai_auth_token');
          await sessionStore.remove('dermai_user_email');
          setScreen('auth');
        }
      }} />
      <ProfileRow icon="trash-outline" title="Eliminar datos locales" danger onPress={() => {
        setProfile(initialProfile);
        setSavedCards([]);
        setDismissedCards([]);
        setConsentPhotos(false);
        setConsentHealth(false);
        setConsentGenetics(false);
        setConsentTraining(false);
        Alert.alert('Datos eliminados', 'Los datos locales de esta demostración fueron eliminados.');
      }} />
    </ScrollView>
  );

  const modules = [
    ['genetic', 'flask-outline', 'Análisis de ADN', 'Consentimiento y carga estructurada'],
    ['pharmacogen', 'color-filter-outline', 'Farmacogenética', 'Cruce educativo de variantes'],
    ['formula', 'beaker-outline', 'Lista de ingredientes', 'Restricciones, sin fabricación'],
    ['hormones', 'pulse-outline', 'Contexto hormonal', 'Notas informativas'],
    ['peptides', 'leaf-outline', 'Péptidos y organismos', 'Glosario no validado'],
    ['professionals', 'medkit-outline', 'Profesionales', 'Directorio verificable'],
    ['comparison', 'swap-horizontal-outline', 'Natural vs farmacéutico', 'Comparación con fuentes'],
  ] as const;

  const renderModules = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Módulos')}
      <Text style={styles.pageTitle}>Explora los prototipos</Text>
      <Text style={styles.pageText}>Datos de prueba. Ningún módulo sustituye evaluación clínica.</Text>
      {modules.map(([target, icon, title, subtitle], index) => (
        <Pressable
          key={target}
          accessibilityRole="button"
          onPress={() => navigateTo(target)}
          style={[styles.moduleCard, { transform: [{ rotate: index % 2 ? '0.4deg' : '-0.4deg' }] }]}
        >
          <View style={styles.moduleIcon}>
            <Ionicons name={icon} size={24} color={colors.white} />
          </View>
          <View style={styles.consentCopy}>
            <Text style={styles.consentTitle}>{title}</Text>
            <Text style={styles.bodySmall}>{subtitle}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.ink} />
        </Pressable>
      ))}
      <Text style={styles.disclaimer}>Esto es orientación educativa, no reemplaza a un dermatólogo.</Text>
    </ScrollView>
  );

  const renderGenetic = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Análisis de ADN')}
      <Text style={styles.pageTitle}>Carga seudonimizada</Text>
      <View style={styles.exampleBadge}><Text style={styles.exampleBadgeText}>Datos de prueba</Text></View>
      <Text style={styles.pageText}>
        Carga un CSV estructurado o un PDF de resultados. Se rechazan nombre, CURP y fecha de nacimiento completa.
      </Text>
      {Platform.OS === 'web' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Descargar archivo CSV de prueba"
          onPress={() => {
            const content = 'pseudonimo,gen,alelo_o_genotipo\nDERM-TEST-001,HLA-B,*58:01\n';
            const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'dermai-test-genetic.csv';
            link.click();
            URL.revokeObjectURL(url);
          }}
          style={({ pressed }) => [styles.testFileButton, pressed && styles.testFileButtonPressed]}
        >
          <Ionicons name="download-outline" size={20} color={colors.ink} />
          <Text style={styles.testFileButtonText}>Descargar CSV de prueba</Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={pickGeneticFile}
        style={({ pressed }) => [
          styles.fileDropZone,
          pressed && styles.fileDropZonePressed,
          geneticFileName ? styles.fileDropZoneLoaded : null,
        ]}
      >
        <View style={styles.fileIcon}>
          <Ionicons
            name={geneticFormat === 'pdf' ? 'document-text' : geneticFormat === 'csv' ? 'grid' : 'cloud-upload'}
            size={28}
            color={colors.white}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.fileTitle}>
            {geneticFileName || 'Elegir archivo CSV o PDF'}
          </Text>
          <Text style={styles.fileSubtitle}>
            {geneticFileName ? 'Archivo listo para validar' : 'Toca para abrir tus documentos'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.ink} />
      </Pressable>
      <TextInput
        value={geneticCsv}
        onChangeText={setGeneticCsv}
        accessibilityLabel="Contenido CSV genético"
        accessibilityHint="Ingresa columnas gen y alelo_o_genotipo"
        placeholder={'gen,alelo_o_genotipo\nHLA-B,*58:01'}
        multiline
        style={styles.geneticInput}
      />
      <PrimaryButton
        label="Validar carga"
        icon="shield-checkmark"
        disabled={!consentGenetics || (!geneticCsv.trim() && !geneticBase64)}
        onPress={async () => {
          try {
            const response = await fetch(`${API_URL}/genetic/upload`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                format: geneticFormat || 'csv',
                content: geneticFormat === 'pdf' ? geneticBase64 : geneticCsv,
                pseudonym: 'DERM-DEMO-1',
              }),
            });
            const data = await response.json();
            if (!response.ok) {
              setGeneticMessage(data.detail || 'No se pudo validar el archivo.');
              return;
            }

            const variants = data.variants || [];
            const interpretationResponse = await fetch(`${API_URL}/pharmacogen/interpret`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ variants, population: 'no_informada' }),
            });
            const interpretation = await interpretationResponse.json();
            const matches = interpretation.matches || [];
            setProfile((current) => ({
              ...current,
              geneticStatus: 'disponible',
              pharmacogenomicStatus: matches.length > 0 ? 'disponible' : 'no_disponible',
              geneticVariants: variants,
              pharmacogeneticMatches: matches.map((match: {
                farmaco: string;
                alelo_o_genotipo: string;
                recomendacion_resumida: string;
                fuente: string;
                url: string;
                es_ejemplo: boolean;
              }) => match),
            }));
            setGeneticMessage(
              matches.length > 0
                ? `Archivo válido. Se encontraron ${matches.length} coincidencia(s) educativa(s) que se consideran en tus resultados.`
                : 'Archivo válido. No se encontró una regla validada; las recomendaciones no cambian por este perfil genético.',
            );
          } catch {
            setGeneticMessage('No fue posible conectar con la API local.');
          }
        }}
      />
      {geneticMessage ? <View style={styles.infoBox}><Text style={styles.infoText}>{geneticMessage}</Text></View> : null}
      <Text style={styles.bodySmall}>Fuente: Ley Federal de Protección de Datos Personales · HL7 FHIR R4</Text>
      <Text style={styles.disclaimer}>Esto es orientación educativa, no reemplaza a un dermatólogo.</Text>
    </ScrollView>
  );

  const renderPharmacogen = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Farmacogenética')}
      <Text style={styles.pageTitle}>Reglas CPIC</Text>
      <View style={styles.exampleBadge}><Text style={styles.exampleBadgeText}>Datos de prueba</Text></View>
      <Text style={styles.pageText}>
        HLA-B*58:01 aparece como referencia de riesgo con alopurinol. HLA-B*15:02 aparece con carbamazepina.
      </Text>
      <View style={styles.warningCard}>
        <Ionicons name="alert-circle-outline" size={22} color={colors.red} />
        <Text style={styles.warningText}>
          Estas reglas están pendientes de verificación exacta contra la guía CPIC original.
        </Text>
      </View>
      <Text style={styles.sectionTitle}>Interpretación educativa</Text>
      <Text style={styles.bodyCopy}>
        Tu perfil genético puede aparecer en una guía de riesgo. Consulta a tu médico antes de cambiar cualquier tratamiento.
      </Text>
      <Text style={styles.bodySmall}>Fuente: Tsukagoshi et al., 2021 · DOI 10.3389/fmed.2021.644154</Text>
      <Text style={styles.disclaimer}>Esto es orientación educativa, no reemplaza a un dermatólogo.</Text>
    </ScrollView>
  );

  const renderFormula = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Lista de ingredientes')}
      <Text style={styles.pageTitle}>Filtro orientativo</Text>
      <View style={styles.exampleBadge}><Text style={styles.exampleBadgeText}>Datos de prueba</Text></View>
      <Text style={styles.pageText}>
        Catálogo de ejemplo: Niacinamida, Glicerina y Fragancia.
      </Text>
      <View style={styles.infoBox}>
        <Ionicons name="information-circle-outline" size={22} color={colors.teal} />
        <Text style={styles.infoText}>
          La lista excluye únicamente restricciones declaradas. No genera dosis, mezclas ni productos personalizados.
        </Text>
      </View>
      <Text style={styles.bodySmall}>Fuente: Cofepris · https://www.gob.mx/cofepris</Text>
      <Text style={styles.disclaimer}>
        Esta lista es orientativa. No es un producto personalizado ni una prescripción.
      </Text>
    </ScrollView>
  );

  const renderHormones = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Contexto hormonal')}
      <Text style={styles.pageTitle}>Nota informativa</Text>
      <View style={styles.exampleBadge}><Text style={styles.exampleBadgeText}>Datos de prueba</Text></View>
      <Text style={styles.pageText}>Sin predicciones ni niveles hormonales inferidos.</Text>
      <TextInput
        value={hormonalNote}
        onChangeText={setHormonalNote}
        accessibilityLabel="Nota de contexto hormonal"
        accessibilityHint="Describe cambios percibidos sin incluir información clínica sensible innecesaria"
        placeholder="Describe cambios percibidos en tu ciclo"
        style={styles.geneticInput}
      />
      <PrimaryButton
        label="Guardar como contexto"
        disabled={!consentHealth}
        onPress={() => Alert.alert('Contexto guardado', 'Registraste una nota informativa. No se realizó ninguna inferencia hormonal.')}
      />
      <Text style={styles.bodySmall}>Fuente temporal: OMS · https://www.who.int/ · pendiente revisión de texto exacto</Text>
      <Text style={styles.disclaimer}>Esto es orientación educativa, no reemplaza a un dermatólogo.</Text>
    </ScrollView>
  );

  const renderPeptides = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Glosario')}
      <Text style={styles.pageTitle}>Péptidos y organismos vivos</Text>
      {[
        ['Péptido', 'Cadena corta de aminoácidos utilizada en contextos de investigación.'],
        ['Probiótico tópico', 'Organismo vivo o derivado usado en investigación cutánea; no implica beneficio probado.'],
      ].map(([term, definition]) => (
        <View key={term} style={styles.moduleCard}>
          <View style={styles.consentCopy}>
            <View style={styles.exampleBadge}><Text style={styles.exampleBadgeText}>Datos de prueba</Text></View>
            <Text style={styles.consentTitle}>{term}</Text>
            <Text style={styles.bodySmall}>{definition}</Text>
            <Text style={styles.pendingText}>Investigación en curso, sin uso recomendado</Text>
          </View>
        </View>
      ))}
      <Text style={styles.disclaimer}>Esto es orientación educativa, no reemplaza a un dermatólogo.</Text>
    </ScrollView>
  );

  const renderProfessionals = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Profesionales')}
      <Text style={styles.pageTitle}>Directorio verificado</Text>
      <View style={styles.emptyState}>
        <Ionicons name="medkit-outline" size={42} color={colors.teal} />
        <Text style={styles.emptyTitle}>El directorio de profesionales se está verificando</Text>
        <Text style={styles.bodySmall}>Solo se mostrarán perfiles con verificación oficial.</Text>
      </View>
      <Text style={styles.bodySmall}>Fuente de verificación prevista: Secretaría de Educación Pública de México · https://www.gob.mx/sep</Text>
    </ScrollView>
  );

  const renderComparison = () => (
    <ScrollView contentContainerStyle={styles.pageContent}>
      {renderHeader('Comparación')}
      <Text style={styles.pageTitle}>Farmacéutico vs natural</Text>
      <View style={styles.exampleBadge}><Text style={styles.exampleBadgeText}>Datos de prueba</Text></View>
      {[
        ['Evidencia clínica', 'Depende del producto y autorización', 'Sin información validada'],
        ['Regulación', 'Registro verificable según categoría', 'Depende de la categoría'],
        ['Interacciones', 'Ver prospecto', 'Sin información validada'],
        ['Costo', 'Rango variable', 'Rango variable'],
      ].map(([criterion, pharma, natural]) => (
        <View key={criterion} style={styles.comparisonRow}>
          <Text style={styles.comparisonCriterion}>{criterion}</Text>
          <Text style={styles.comparisonCell}>{pharma}</Text>
          <Text style={[styles.comparisonCell, { color: colors.red }]}>{natural}</Text>
        </View>
      ))}
      <View style={styles.warningCard}>
        <Ionicons name="warning-outline" size={22} color={colors.red} />
        <Text style={styles.warningText}>
          Un producto natural no es automáticamente más seguro. Consulta antes de combinarlo con medicamentos.
        </Text>
      </View>
      <Text style={styles.bodySmall}>Fuente: Cofepris · https://www.gob.mx/cofepris</Text>
    </ScrollView>
  );

  const renderScreen = () => {
    if (screen === 'auth') return renderAuth();
    if (screen === 'welcome') return renderWelcome();
    if (screen === 'consent') return renderConsent();
    if (screen === 'questionnaire') return renderQuestionnaire();
    if (screen === 'camera') return renderCamera();
    if (screen === 'analysis') return renderAnalysis();
    if (screen === 'match') return renderMatch();
    if (screen === 'detail') return renderDetail();
    if (screen === 'referral') return renderReferral();
    if (screen === 'history') return renderHistory();
    if (screen === 'modules') return renderModules();
    if (screen === 'genetic') return renderGenetic();
    if (screen === 'pharmacogen') return renderPharmacogen();
    if (screen === 'formula') return renderFormula();
    if (screen === 'hormones') return renderHormones();
    if (screen === 'peptides') return renderPeptides();
    if (screen === 'professionals') return renderProfessionals();
    if (screen === 'comparison') return renderComparison();
    return renderProfile();
  };

  const showBottomNav =
    screen === 'analysis' ||
    screen === 'match' ||
    screen === 'history' ||
    screen === 'profile';

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={styles.srOnly}
      >
        <Text>{liveMessage}</Text>
      </View>
      {renderScreen()}
      {showBottomNav ? (
        <View style={styles.bottomNav}>
          <NavItem icon="home-outline" label="Inicio" active={screen === 'analysis'} onPress={() => navigateTo('analysis')} />
          <NavItem icon="heart-outline" label="Match" active={screen === 'match'} onPress={goMatch} />
          <NavItem icon="time-outline" label="Historial" active={screen === 'history'} onPress={() => navigateTo('history')} />
          <NavItem icon="person-outline" label="Perfil" active={screen === 'profile'} onPress={() => navigateTo('profile')} />
        </View>
      ) : null}
    </View>
  );
}

function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
  variant = 'primary',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'danger';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryButton,
        variant === 'danger' && styles.dangerButton,
        disabled && styles.primaryButtonDisabled,
        pressed && !disabled && styles.primaryButtonPressed,
      ]}
    >
      {icon ? <Ionicons name={icon} size={20} color={variant === 'danger' ? colors.white : colors.ink} /> : null}
      <Text style={[styles.primaryButtonText, variant === 'danger' && styles.dangerButtonText]}>{label}</Text>
      <View style={styles.primaryButtonArrow}>
        <Ionicons name="arrow-forward" size={18} color={colors.ink} />
      </View>
    </Pressable>
  );
}

function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, pressed && styles.secondaryButtonPressed]}
    >
      <Text style={styles.secondaryButtonText}>{label}</Text>
      <Ionicons name="image-outline" size={18} color={colors.white} />
    </Pressable>
  );
}

function Feature({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.feature}>
      <Ionicons name={icon} size={22} color={colors.teal} />
      <Text style={styles.featureText}>{label}</Text>
    </View>
  );
}

function OptionButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionButton,
        selected && styles.optionButtonSelected,
        pressed && styles.optionButtonPressed,
      ]}
    >
      {selected ? (
        <View style={styles.optionCheck}>
          <Ionicons name="checkmark" size={14} color={colors.white} />
        </View>
      ) : null}
      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function NavItem({
  icon,
  label,
  active,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="tab" onPress={onPress} style={styles.navItem}>
      <Ionicons name={icon} size={22} color={active ? colors.coral : colors.white} />
      <Text style={[styles.navText, active && styles.navTextActive]}>{label}</Text>
    </Pressable>
  );
}

function ProfileRow({
  icon,
  title,
  onPress,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.profileRow}>
      <Ionicons name={icon} size={22} color={danger ? colors.red : colors.teal} />
      <Text style={[styles.profileRowText, danger && { color: colors.red }]}>{title}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  statusMessage: { minWidth: '80%', borderRadius: 8, borderWidth: 1, borderColor: colors.tealLight, paddingHorizontal: 12, paddingVertical: 8 },
  authPage: { flexGrow: 1, minHeight: '100%', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 48, backgroundColor: colors.ink },
  authBrand: { height: 54, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.coral, borderRadius: 12, borderWidth: 2, borderColor: colors.white, paddingHorizontal: 18, marginBottom: 20, transform: [{ rotate: '-2deg' }] },
  authBrandText: { color: colors.white, fontSize: 22, fontWeight: '900' },
  authCard: { width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: colors.paper, borderRadius: 12, borderWidth: 2, borderColor: colors.coral, padding: 22, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 0, elevation: 8 },
  authTitle: { color: colors.ink, fontSize: 34, lineHeight: 40, fontWeight: '900', letterSpacing: -1, marginTop: 6 },
  authCopy: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 16 },
  inputLabel: { color: colors.ink, fontSize: 12, fontWeight: '900', marginTop: 10, marginBottom: 6 },
  authInput: { height: 52, borderWidth: 1.5, borderColor: colors.ink, borderRadius: 8, backgroundColor: colors.white, paddingHorizontal: 14, color: colors.ink, marginBottom: 4 },
  authMessage: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: colors.redLight, borderWidth: 1, borderColor: colors.red, borderRadius: 8, padding: 10, marginVertical: 10 },
  authMessageText: { flex: 1, color: colors.ink, fontSize: 13, lineHeight: 19 },
  authSwitch: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  authSwitchText: { color: colors.tealDark, fontSize: 14, fontWeight: '900', textDecorationLine: 'underline' },
  header: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  brandTitle: { color: colors.ink, fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  welcomeContent: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 24, paddingBottom: 30 },
  welcomeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  brandMark: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.ink, borderRadius: 12, paddingHorizontal: 12, transform: [{ rotate: '-2deg' }] },
  brandMarkText: { color: colors.white, fontSize: 15, fontWeight: '900' },
  welcomeStatus: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#67B88A' },
  statusText: { color: colors.muted, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  heroVisual: { height: 270, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  halftoneLeft: { position: 'absolute', left: 8, top: 18, width: 70, height: 70, transform: [{ rotate: '-8deg' }] },
  halftoneRow: { flexDirection: 'row', height: 10 },
  halftoneDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.coral, marginRight: 5, opacity: 0.72 },
  halftoneDotLarge: { width: 7, height: 7, marginTop: -1 },
  posterSticker: { position: 'absolute', right: 12, top: 22, width: 78, height: 78, borderRadius: 39, backgroundColor: colors.ink, borderWidth: 3, borderColor: colors.paper, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '10deg' }], zIndex: 5 },
  posterStickerText: { color: colors.white, fontSize: 16, lineHeight: 17, fontWeight: '900', letterSpacing: 1 },
  posterStickerTextSmall: { color: colors.coral, fontSize: 8, lineHeight: 10, fontWeight: '900', letterSpacing: 0.8, marginTop: 2 },
  skinOrb: { position: 'absolute', borderRadius: 999 },
  skinOrbOne: { width: 220, height: 220, backgroundColor: colors.tealLight, left: 38, transform: [{ rotate: '-10deg' }] },
  skinOrbTwo: { width: 132, height: 132, backgroundColor: colors.sand, right: 26, bottom: 24, transform: [{ rotate: '12deg' }] },
  heroGlow: { position: 'absolute', width: 178, height: 178, borderRadius: 89, backgroundColor: 'rgba(255,255,255,0.78)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' },
  productBottle: { width: 96, height: 190, alignItems: 'center', zIndex: 3, transform: [{ rotate: '-5deg' }] },
  productCap: { width: 58, height: 44, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.navy, borderBottomWidth: 5, borderBottomColor: '#102633', alignItems: 'center', justifyContent: 'center' },
  productCapShine: { width: 34, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)' },
  productBottleBody: { width: 82, height: 142, borderRadius: 24, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#3D8C86', shadowColor: '#1A5F5A', shadowOpacity: 0.25, shadowRadius: 12, elevation: 8 },
  productBottleShine: { position: 'absolute', left: 9, top: 18, width: 10, height: 86, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.24)' },
  productBottleText: { color: colors.white, fontSize: 11, fontWeight: '900', letterSpacing: 2, marginTop: 8 },
  floatingIcon: { position: 'absolute', width: 48, height: 48, borderRadius: 24, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', zIndex: 4, borderWidth: 1, borderColor: colors.border, elevation: 5, shadowColor: '#1A302E', shadowOpacity: 0.12, shadowRadius: 10 },
  floatingIconLeft: { left: 32, top: 82, transform: [{ rotate: '-8deg' }] },
  floatingIconRight: { right: 28, top: 54, transform: [{ rotate: '8deg' }] },
  heroArc: { position: 'absolute', width: 250, height: 250, borderRadius: 125, borderWidth: 1, borderColor: 'rgba(47,125,120,0.22)', bottom: -38, transform: [{ scaleX: 1.25 }] },
  matchBadge: {
    position: 'absolute',
    right: 52,
    bottom: 18,
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  eyebrow: { color: colors.teal, fontSize: 12, fontWeight: '900', letterSpacing: 2.4 },
  displayTitleWrap: { height: 68, marginTop: 2, justifyContent: 'center' },
  displayTitleShadow: { position: 'absolute', left: 5, top: 5, color: colors.coral, fontSize: 58, lineHeight: 62, fontWeight: '900', letterSpacing: -3 },
  displayTitle: { color: colors.paper, fontSize: 58, lineHeight: 62, fontWeight: '900', letterSpacing: -3, textShadowColor: colors.ink, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0 },
  heroTitle: { color: colors.ink, fontSize: 24, lineHeight: 30, fontWeight: '900', marginTop: 0, letterSpacing: -0.4 },
  heroText: { color: colors.muted, fontSize: 17, lineHeight: 25, marginTop: 12 },
  featureRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 24 },
  feature: { width: '31%', alignItems: 'center', backgroundColor: colors.white, paddingVertical: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.ink, shadowColor: '#18364B', shadowOpacity: 0.08, shadowRadius: 0, elevation: 2 },
  featureText: { color: colors.ink, fontSize: 12, fontWeight: '700', marginTop: 6 },
  primaryButton: { minHeight: 56, borderRadius: 8, backgroundColor: colors.coral, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, borderWidth: 2, borderColor: colors.ink, shadowColor: colors.ink, shadowOpacity: 0.16, shadowRadius: 0, elevation: 4, transform: [{ rotate: '-0.4deg' }] },
  primaryButtonPressed: { transform: [{ translateY: 3 }, { rotate: '0deg' }], shadowOpacity: 0, elevation: 1, backgroundColor: '#E64E58' },
  primaryButtonArrow: { position: 'absolute', right: 8, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.ink },
  primaryButtonDisabled: { opacity: 0.45 },
  dangerButton: { backgroundColor: colors.red },
  primaryButtonText: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  dangerButtonText: { color: colors.white },
  disclaimer: { color: colors.muted, textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 14 },
  pageContent: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 44, paddingBottom: 100 },
  pageTitle: { color: colors.ink, fontSize: 34, lineHeight: 40, fontWeight: '900', marginTop: 10, letterSpacing: -1 },
  pageText: { color: colors.muted, fontSize: 16, lineHeight: 24, marginTop: 8, marginBottom: 18 },
  consentCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: 8, borderWidth: 1.5, borderColor: colors.ink, padding: 16, marginBottom: 12, shadowColor: colors.ink, shadowOpacity: 0.06, shadowRadius: 0, elevation: 2 },
  consentCardSelected: { borderColor: colors.teal, backgroundColor: '#F7FBFA' },
  consentCardDisabled: { opacity: 0.62 },
  checkbox: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  checkboxSelected: { backgroundColor: colors.teal, borderColor: colors.teal },
  consentCopy: { flex: 1 },
  consentTitle: { color: colors.ink, fontSize: 16, fontWeight: '800', marginBottom: 4 },
  bodySmall: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  bodyCopy: { color: colors.ink, fontSize: 16, lineHeight: 24 },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.tealLight, borderRadius: 16, padding: 14, marginTop: 10, marginBottom: 18, gap: 10 },
  infoText: { flex: 1, color: colors.ink, fontSize: 14, lineHeight: 21 },
  progressTrack: { height: 6, backgroundColor: colors.border, borderRadius: 3, marginTop: 12, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: colors.teal, borderRadius: 3 },
  stepText: { color: colors.muted, fontSize: 13, marginTop: 10 },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 24 },
  optionButton: { width: '47%', minHeight: 96, borderRadius: 8, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-0.5deg' }] },
  optionButtonSelected: { borderColor: colors.ink, backgroundColor: colors.coralLight, transform: [{ rotate: '0.5deg' }] },
  optionButtonPressed: { transform: [{ scale: 0.97 }, { rotate: '0deg' }], backgroundColor: colors.sand },
  optionCheck: { position: 'absolute', right: 8, top: 8, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  optionText: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  optionTextSelected: { color: colors.tealDark },
  cameraPage: { flex: 1, backgroundColor: colors.ink },
  camera: { flex: 1, minHeight: 420, width: '100%', justifyContent: 'center', alignItems: 'center' },
  cameraFallback: { backgroundColor: '#34444D' },
  cameraFallbackText: { color: colors.white, fontSize: 16, marginTop: 10 },
  cameraGuide: { width: 230, height: 320, borderRadius: 115, borderWidth: 3, borderColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 28 },
  cameraGuideText: { color: colors.white, backgroundColor: 'rgba(36,49,58,0.7)', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, overflow: 'hidden', fontSize: 12 },
  cameraControls: { backgroundColor: colors.ink, paddingHorizontal: 20, paddingBottom: 24, alignItems: 'center' },
  cameraHint: { color: colors.white, fontSize: 13, marginBottom: 8 },
  photoMessage: { color: colors.tealLight, fontSize: 13, marginBottom: 8 },
  cameraButtons: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  captureButton: { width: 74, height: 74, borderRadius: 37, borderWidth: 4, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  captureInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.white },
  secondaryButton: { minHeight: 44, borderRadius: 8, borderWidth: 2, borderColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 },
  secondaryButtonPressed: { backgroundColor: 'rgba(255,255,255,0.18)', transform: [{ scale: 0.96 }] },
  secondaryButtonText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  resultCard: { backgroundColor: colors.white, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 20, marginTop: 16 },
  resultTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  scoreText: { color: colors.teal, fontSize: 48, lineHeight: 52, fontWeight: '900' },
  confidencePill: { backgroundColor: colors.tealLight, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  confidenceText: { color: colors.tealDark, fontSize: 12, fontWeight: '800' },
  resultTitle: { color: colors.ink, fontSize: 22, lineHeight: 28, fontWeight: '800', marginTop: 14 },
  resultTags: { flexDirection: 'row', gap: 8, marginTop: 18 },
  tag: { backgroundColor: colors.sand, color: colors.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12, overflow: 'hidden' },
  factorsGrid: { flexDirection: 'row', gap: 8, marginTop: 12 },
  factorItem: { flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.paper, borderRadius: 14, paddingHorizontal: 10 },
  factorText: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: '700' },
  researchFactorCard: { backgroundColor: '#EDF8F5', borderWidth: 1, borderColor: colors.teal, borderRadius: 8, padding: 12, marginTop: 12, gap: 5 },
  researchFactorHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 3 },
  researchFactorTitle: { color: colors.ink, fontSize: 14, fontWeight: '900' },
  researchFactorText: { color: colors.ink, fontSize: 12, lineHeight: 18 },
  researchFactorSource: { color: colors.tealDark, fontSize: 10, fontWeight: '800', marginTop: 3 },
  matchPage: { flex: 1, backgroundColor: colors.paper, paddingTop: 44 },
  matchCount: { color: colors.muted, textAlign: 'center', fontSize: 13, marginBottom: 8 },
  cardList: { paddingHorizontal: 18, paddingBottom: 90 },
  matchCard: { width: '86%', maxWidth: 330, minHeight: 550, backgroundColor: colors.white, borderRadius: 12, borderWidth: 2, borderColor: colors.ink, padding: 14, marginHorizontal: 4, transform: [{ rotate: '-1deg' }], shadowColor: colors.ink, shadowOpacity: 0.14, shadowRadius: 0, elevation: 5 },
  exampleBadgeCard: { position: 'absolute', left: 12, top: 12, zIndex: 9, backgroundColor: colors.white, borderRadius: 999, borderWidth: 1, borderColor: colors.coral, paddingHorizontal: 8, paddingVertical: 5 },
  exampleBadgeCardText: { color: colors.red, fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  researchCardBadge: { position: 'absolute', left: 12, top: 48, zIndex: 9, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.sand, borderRadius: 999, borderWidth: 1, borderColor: colors.ink, paddingHorizontal: 7, paddingVertical: 4 },
  researchCardBadgeText: { color: colors.ink, fontSize: 8, fontWeight: '900', letterSpacing: 0.4 },
  matchStamp: { position: 'absolute', right: -10, top: 18, zIndex: 8, width: 82, height: 38, borderRadius: 19, backgroundColor: colors.coral, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '8deg' }] },
  matchStampText: { color: colors.white, fontSize: 12, fontWeight: '900', letterSpacing: 1.2 },
  cardVisual: { height: 190, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardVisualSun: { backgroundColor: '#EDF5E7' },
  cardVisualRetinol: { backgroundColor: '#F2E8DC' },
  visualOrbOuter: { position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.48)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' },
  visualOrbInner: { position: 'absolute', width: 112, height: 112, borderRadius: 56, borderWidth: 1, borderColor: 'rgba(47,125,120,0.18)' },
  visualPod: { width: 82, height: 82, borderRadius: 41, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center', shadowColor: '#173F3C', shadowOpacity: 0.22, shadowRadius: 12, elevation: 8, zIndex: 2, transform: [{ rotate: '-6deg' }] },
  visualPodShine: { position: 'absolute', left: 12, top: 10, width: 10, height: 45, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.22)' },
  scoreBadge: { position: 'absolute', top: 12, right: 12, backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  scoreBadgeText: { color: colors.teal, fontWeight: '900' },
  cardCategory: { color: colors.teal, fontSize: 12, fontWeight: '800', marginTop: 14 },
  cardTitle: { color: colors.ink, fontSize: 24, fontWeight: '800', marginTop: 4 },
  cardReason: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 8 },
  cautionBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: colors.tealLight, borderRadius: 14, padding: 12, marginTop: 12 },
  cautionBlocked: { backgroundColor: colors.redLight },
  cautionText: { flex: 1, color: colors.ink, fontSize: 13, lineHeight: 18 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  sourceText: { color: colors.teal, fontSize: 13, fontWeight: '700' },
  cardActions: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 4 },
  actionButton: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', borderWidth: 1, elevation: 2, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8 },
  actionNo: { backgroundColor: colors.white, borderColor: colors.border },
  actionYes: { backgroundColor: colors.teal, borderColor: colors.teal },
  actionSaved: { backgroundColor: colors.coral, borderColor: colors.ink, transform: [{ scale: 1.06 }] },
  actionDisabled: { opacity: 0.4 },
  actionFeedback: { position: 'absolute', top: 112, alignSelf: 'center', zIndex: 20, height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 22, borderWidth: 2, borderColor: colors.ink, paddingHorizontal: 16, elevation: 8, shadowColor: colors.ink, shadowOpacity: 0.18, shadowRadius: 8 },
  actionFeedbackSaved: { backgroundColor: colors.teal },
  actionFeedbackDismissed: { backgroundColor: colors.red },
  actionFeedbackText: { color: colors.white, fontSize: 14, fontWeight: '900' },
  savedStamp: { position: 'absolute', right: -10, top: 18, zIndex: 8, height: 38, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 19, backgroundColor: colors.coral, borderWidth: 2, borderColor: colors.ink, paddingHorizontal: 10, transform: [{ rotate: '8deg' }] },
  savedStampText: { color: colors.white, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  referralLink: { alignItems: 'center', paddingVertical: 8 },
  referralLinkText: { color: colors.red, fontSize: 13, fontWeight: '800' },
  detailVisual: { height: 210, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  detailScoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 16 },
  detailScore: { color: colors.teal, fontSize: 18, fontWeight: '800' },
  detailConfidence: { color: colors.muted, fontSize: 13 },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: '800', marginTop: 18, marginBottom: 6 },
  evidenceCard: { backgroundColor: colors.white, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 14, marginTop: 18, gap: 8 },
  evidenceHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  evidenceTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  researchDetailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#EDF8F5', borderRadius: 8, padding: 10 },
  researchDetailText: { flex: 1, color: colors.ink, fontSize: 12, lineHeight: 18 },
  moduleCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: 8, borderWidth: 1.5, borderColor: colors.ink, padding: 14, marginBottom: 10 },
  moduleIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  exampleBadge: { alignSelf: 'flex-start', backgroundColor: colors.coralLight, borderRadius: 999, borderWidth: 1, borderColor: colors.coral, paddingHorizontal: 9, paddingVertical: 5, marginBottom: 8 },
  exampleBadgeText: { color: '#9F3038', fontSize: 11, fontWeight: '900', letterSpacing: 0.6 },
  geneticInput: { minHeight: 128, borderWidth: 1.5, borderColor: colors.ink, borderRadius: 8, backgroundColor: colors.white, padding: 14, color: colors.ink, textAlignVertical: 'top', marginBottom: 12 },
  fileDropZone: { minHeight: 92, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.ink, borderRadius: 8, backgroundColor: colors.white, padding: 14, marginBottom: 12 },
  fileDropZonePressed: { transform: [{ scale: 0.98 }], backgroundColor: colors.coralLight },
  fileDropZoneLoaded: { borderStyle: 'solid', backgroundColor: '#F4FBF8' },
  fileIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.ink },
  fileTitle: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  fileSubtitle: { color: colors.muted, fontSize: 12, marginTop: 4 },
  testFileButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 8, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.sand, paddingHorizontal: 12, marginBottom: 12 },
  testFileButtonPressed: { transform: [{ scale: 0.98 }], backgroundColor: colors.coralLight },
  testFileButtonText: { color: colors.ink, fontSize: 14, fontWeight: '900' },
  warningCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: colors.redLight, borderRadius: 8, borderWidth: 1, borderColor: colors.red, padding: 14, marginVertical: 12 },
  warningText: { flex: 1, color: colors.ink, fontSize: 14, lineHeight: 21, fontWeight: '700' },
  pendingText: { color: colors.red, fontSize: 12, fontWeight: '900', marginTop: 8 },
  comparisonRow: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 12 },
  comparisonCriterion: { color: colors.ink, fontSize: 13, fontWeight: '900', marginBottom: 6 },
  comparisonCell: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  referralPage: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 44, paddingBottom: 40, backgroundColor: colors.redLight },
  alertIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 30 },
  referralTitle: { color: colors.ink, fontSize: 31, lineHeight: 38, fontWeight: '900', textAlign: 'center', marginTop: 20 },
  referralText: { color: colors.ink, fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 12 },
  emergencyBox: { backgroundColor: colors.white, borderRadius: 18, padding: 16, marginTop: 22, marginBottom: 22 },
  emergencyTitle: { color: colors.ink, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  emergencyItem: { color: colors.ink, fontSize: 14, lineHeight: 22 },
  timelineItem: { flexDirection: 'row', minHeight: 100, marginTop: 20 },
  timelineDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.teal, marginRight: 14, marginTop: 4 },
  timelineCopy: { flex: 1, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: 18 },
  timelineDate: { color: colors.teal, fontSize: 12, fontWeight: '800' },
  timelineTitle: { color: colors.ink, fontSize: 17, fontWeight: '800', marginTop: 4 },
  emptyState: { minHeight: 180, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', padding: 20, marginTop: 20 },
  emptyTitle: { color: colors.ink, fontSize: 17, fontWeight: '800', marginTop: 10, marginBottom: 4 },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 20 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  profileName: { color: colors.ink, fontSize: 20, fontWeight: '800' },
  profileRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  profileRowText: { flex: 1, color: colors.ink, fontSize: 16, fontWeight: '700' },
  bottomNav: { position: 'absolute', alignSelf: 'center', width: '100%', maxWidth: 520, left: 0, right: 0, bottom: 0, height: 76, backgroundColor: colors.ink, borderTopWidth: 2, borderTopColor: colors.coral, flexDirection: 'row', alignItems: 'center', paddingBottom: 8 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  navText: { color: colors.white, opacity: 0.72, fontSize: 11, marginTop: 3 },
  navTextActive: { color: colors.coral, fontWeight: '900', opacity: 1 },
});
