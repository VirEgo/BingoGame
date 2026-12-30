import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CircleAlert,
  CircleHelp,
  Heart,
  Link2,
  LoaderCircle,
  LockKeyhole,
  LogIn,
  Plus,
  Sparkles,
  Star,
} from 'lucide-react';
import { Brand } from '../components/Brand';
import { ItemArt } from '../components/ItemArt';
import { RulesDialog } from '../components/RulesDialog';
import { SoundToggle } from '../components/SoundToggle';
import { createGameSocket } from '../lib/socket';
import {
  ROOM_CODE_LENGTH,
  loadName,
  normalizeCode,
  saveName,
  saveRoomSession,
} from '../lib/storage';

const HERO_TILES = [
  { id: 'ghost', tint: 'lilac', place: 'one' },
  { id: 'pumpkin', tint: 'peach', place: 'two' },
  { id: 'moon', tint: 'butter', place: 'three' },
  { id: 'candy', tint: 'rose', place: 'four' },
  { id: 'star', tint: 'sky', place: 'five' },
] as const;

const HOW_STEPS = [
  {
    title: 'Позовите своего',
    text: 'Создайте комнату и отправьте ссылку. Второй игрок просто введёт имя — без регистрации и лишних кнопок.',
  },
  {
    title: 'Открывайте карточки',
    text: 'По очереди открывайте карточки из общей колоды. Выпавший предмет оба игрока ищут на своём поле и отмечают за десять секунд.',
  },
  {
    title: 'Соберите пять в ряд',
    text: 'Горизонталь или вертикаль — и победа ваша. Диагонали не считаем. Если ряд совпал у обоих, это ничья.',
  },
];

const PERKS = [
  { icon: <LockKeyhole size={15} aria-hidden="true" />, label: 'Только вы двое' },
  { icon: <Link2 size={15} aria-hidden="true" />, label: 'Одна ссылка' },
  { icon: <Star size={15} aria-hidden="true" />, label: 'Пять в ряд' },
];

type EntryMode = 'create' | 'join';

export function HomePage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const [mode, setMode] = useState<EntryMode>('create');
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [socket] = useState(createGameSocket);
  const active = useRef(false);
  const submitting = useRef(false);
  useEffect(() => {
    active.current = true;
    socket.connect();
    return () => {
      active.current = false;
      socket.disconnect();
    };
  }, [socket]);
  const [error, setError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const switchMode = (next: EntryMode) => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;

    const cleanName = name.trim().slice(0, 18) || 'Гость';

    if (mode === 'join') {
      const normalized = normalizeCode(code);
      if (normalized.length !== ROOM_CODE_LENGTH) {
        setError('Код комнаты состоит из пяти символов. Проверьте, нет ли опечатки.');
        return;
      }
      setError(null);
      saveName(cleanName);
      navigate(`/room/${normalized}`);
      return;
    }

    // Let the first click wait for the initial handshake; Socket.IO removes
    // this route-local packet from its buffer if the acknowledgement times out.
    if (!socket.connected) socket.connect();
    submitting.current = true;
    setPending(true);
    setError(null);
    saveName(cleanName);

    try {
      const response = await socket.timeout(9000).emitWithAck('room:create', { name: cleanName });
      if (!active.current) return;
      if (!response.ok) {
        setError(response.error);
        return;
      }
      saveRoomSession(response.room.code, { token: response.token, playerId: response.playerId });
      navigate(`/room/${response.room.code}`);
    } catch {
      if (active.current) setError('Не получилось связаться с сервером. Проверьте соединение и попробуйте ещё раз.');
    } finally {
      submitting.current = false;
      if (active.current) setPending(false);
    }
  };

  const squiggleInitial = reduce ? { pathLength: 1 } : { pathLength: 0 };

  return (
    <div className="home">
      <header className="site-header container">
        <Brand />
        <div className="site-header__actions">
          <SoundToggle />
          <button
            type="button"
            className="btn btn--ghost btn--small site-header__help"
            onClick={() => setRulesOpen(true)}
            aria-label="Как играть"
          >
            <CircleHelp size={18} aria-hidden="true" />
            <span className="site-header__help-text">Как играть</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero container" aria-labelledby="hero-title">
          <div className="hero__copy">
            <span className="eyebrow eyebrow--pill">
              <Sparkles size={14} aria-hidden="true" />
              Игра на двоих по приватной ссылке
            </span>

            <h1 id="hero-title" className="hero__title">
              Тихое{' '}
              <span className="hero__title-accent">
                бинго
                <svg
                  className="hero__squiggle"
                  viewBox="0 0 210 20"
                  aria-hidden="true"
                  focusable="false"
                >
                  <motion.path
                    d="M5 13 C 42 3, 82 17, 122 8 S 180 5, 205 11"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    initial={squiggleInitial}
                    animate={{ pathLength: 1 }}
                    transition={
                      reduce ? { duration: 0 } : { duration: 0.9, delay: 0.45, ease: 'easeOut' }
                    }
                  />
                </svg>
              </span>
            </h1>

            <p className="hero__lead">
              Пять картинок в ряд, тёплый свет и немного осенней магии. Позовите близкого
              человека — и устройте тихий вечер, который запомнится.
            </p>

            <ul className="hero__perks" aria-label="Коротко об игре">
              {PERKS.map((perk) => (
                <li key={perk.label}>
                  {perk.icon}
                  {perk.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="hero-art" aria-hidden="true">
            <div className="moon-window">
              <div className="moon-window__glass">
                <div className="moon-window__sky">
                  <span className="sky-star sky-star--1" />
                  <span className="sky-star sky-star--2" />
                  <span className="sky-star sky-star--3" />
                  <span className="sky-star sky-star--4" />
                  <span className="sky-star sky-star--5" />
                  <span className="sky-star sky-star--6" />
                  <span className="moon-window__moon" />
                  <svg
                    className="moon-window__hills"
                    viewBox="0 0 300 100"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0 68 C 46 42, 88 58, 132 70 C 178 82, 224 46, 300 64 L 300 100 L 0 100 Z"
                      fill="#7D70A9"
                      opacity=".58"
                    />
                    <path
                      d="M0 82 C 58 64, 102 82, 160 86 C 218 90, 260 74, 300 80 L 300 100 L 0 100 Z"
                      fill="#564C7D"
                      opacity=".78"
                    />
                  </svg>
                </div>
              </div>
              <span className="moon-window__sill" />
            </div>

            {HERO_TILES.map((tile) => (
              <span
                key={tile.id}
                className={`float-tile float-tile--${tile.place} tone--${tile.tint}`}
              >
                <ItemArt id={tile.id} />
              </span>
            ))}

            <span className="hero-art__note">
              <Star size={14} fill="currentColor" />
              5 в ряд — и вечер ваш
            </span>
          </div>

          <motion.div
            className="hero__form"
            initial={reduce ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <form className="entry-card" onSubmit={handleSubmit} noValidate>
              <div className="entry-card__head">
                <span className="entry-card__icon" aria-hidden="true">
                  <Sparkles size={20} />
                </span>
                <div>
                  <p className="entry-card__title">Начнём вечер</p>
                  <p className="entry-card__subtitle">
                    {mode === 'create'
                      ? 'Комната создаётся за пару секунд.'
                      : 'Введите код из пяти символов.'}
                  </p>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="home-name">
                  Как вас называть?
                </label>
                <input
                  id="home-name"
                  className="text-input"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={18}
                  autoComplete="nickname"
                  placeholder="Например, Саша"
                />
              </div>

              <AnimatePresence initial={false}>
                {mode === 'join' && (
                  <motion.div
                    className="entry-code"
                    initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
                    transition={reduce ? { duration: 0.1 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="field-group entry-code__inner">
                      <label className="field-label" htmlFor="home-code">
                        Код комнаты
                      </label>
                      <input
                        id="home-code"
                        className="text-input text-input--code"
                        type="text"
                        value={code}
                        onChange={(event) => {
                          setCode(normalizeCode(event.target.value));
                          setError(null);
                        }}
                        maxLength={ROOM_CODE_LENGTH}
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        placeholder="ABC12"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {error && (
                <p className="form-error" role="alert">
                  <CircleAlert size={16} aria-hidden="true" />
                  <span>{error}</span>
                </p>
              )}

              <button type="submit" className="btn btn--primary btn--wide entry-submit" disabled={pending}>
                {pending ? (
                  <LoaderCircle className="spin" size={18} aria-hidden="true" />
                ) : mode === 'create' ? (
                  <ArrowRight size={18} aria-hidden="true" />
                ) : (
                  <LogIn size={18} aria-hidden="true" />
                )}
                {pending ? 'Создаём комнату…' : mode === 'create' ? 'Создать комнату' : 'Войти в комнату'}
              </button>

              <p className="entry-switch">
                {mode === 'create' ? (
                  <>
                    Уже есть код комнаты?{' '}
                    <button type="button" className="link-button" disabled={pending} onClick={() => switchMode('join')}>
                      Войти по коду
                    </button>
                  </>
                ) : (
                  <>
                    Хотите позвать своего человека?{' '}
                    <button
                      type="button"
                      className="link-button"
                      disabled={pending}
                      onClick={() => switchMode('create')}
                    >
                      <Plus size={14} aria-hidden="true" />
                      Создать комнату
                    </button>
                  </>
                )}
              </p>
            </form>

            <p className="entry-note">
              <LockKeyhole size={14} aria-hidden="true" />
              Без регистрации — только имя и ссылка для второго игрока.
            </p>
          </motion.div>
        </section>

        <section className="how container" aria-labelledby="how-title">
          <div className="how__head">
            <div>
              <p className="eyebrow">Три шага до ряда</p>
              <h2 id="how-title">Как проходит тихий вечер</h2>
            </div>
            <p className="how__lead">
              Между ходами можно не спешить. За столом только вы, соперник и 36 картинок, которые ждут своей
              очереди.
            </p>
          </div>

          <ol className="how__grid">
            {HOW_STEPS.map((step, index) => (
              <li key={step.title} className="how-card">
                <span className="how-card__number" aria-hidden="true">
                  {index + 1}
                </span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="site-footer container">
        <Brand compact />
        <p className="site-footer__text">
          <Heart size={14} aria-hidden="true" />
          Сделано для тихих вечеров
        </p>
      </footer>

      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
