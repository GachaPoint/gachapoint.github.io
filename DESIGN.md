# GachaPoint Web — Design System (Material 3 Dark)

## Главный принцип
Сайт — визуальное продолжение Android-приложения GachaPoint. Палитра и типографика синхронизированы 1-в-1 с `res/values-night/colors.xml` и `themes.xml`: глубокий нейтральный графит и приглушённый синий акцент без лишних украшений.

## Ограничения и чистота интерфейса
1. **Никаких eyebrow-пилюль над заголовками** («Возможности», «История версий», «Документация» и т.д.). Заголовок говорит сам за себя.
2. **Никаких зелёных статус-точек и кислотных бейджей** («Рекомендуется», «Последний релиз»). Всё держится на основной палитре приложения.
3. **Деликатная глубина вместо грубых рамок:** карточки разделяются тональными слоями (`surface` → `surfaceContainer` → `surfaceContainerHigh`), тонким внутренним бликом `ring-1 ring-inset ring-white/[0.08]` и лёгким верхним градиентом `from-white/[0.025] to-transparent`.
4. **Честная раскладка Bento без наезда текста:** в широких карточках используется двухколоночная сетка `grid-cols-1 md:grid-cols-2` (текст слева, скриншот справа), в узких — вертикальный `flex-col justify-between` (текст сверху, скриншот снизу). Никакого `position: absolute` для скриншотов.
5. **Кропнутый веб-логотип:** SVG-иконка обрезана по центральной зоне `viewBox="24 24 60 60"`, чтобы звёзды занимали ~65–70% площади и чётко читались в размере `32px`.

## Поверхности и цвета (из `values-night/colors.xml`)
- `surface` (`background_night`): `#181818` — основной глубокий графитовый фон.
- `surfaceContainerLowest` (`nav_bar_background_night`): `#0D0D0D` — фон футера.
- `surfaceContainerLow` (`card_bg`): `#141414` — подложка скриншотов и вложенных блоков.
- `surfaceContainer` (`card_background_light` night): `#202020` — основные карточки (Bento, релизы, база знаний, RuStore).
- `surfaceContainerHigh` (`grey`): `#282828` — ховер-состояния и приподнятые элементы.
- `primary` (`check`): `#537497` / `onPrimary`: `#FFFFFF` — спокойный синий акцент приложения.
- `primaryContainer` (`accent` / `badge_blue_bg`): `#032D54` / `#152436` — акцентная карточка скачивания и тональные контейнеры.
- `onSurface` (`white`): `#FFFFFF`, `onSurfaceVariant` (`text_secondary`): `#9E9E9E`, `onSurfaceMuted` (`light_grey`): `#BCBCBC`.

## Типографика, формы и анимации
- Текст: `Inter` (заголовки `font-semibold` 600, без перегруженного `extrabold`/`black`), код и версии: `JetBrains Mono`.
- Скругления M3: карточки `rounded-[28px]`, кнопки `rounded-full`, внутренние элементы и пункты навигации `rounded-xl` / `rounded-2xl`.
- Лёгкий `scroll-reveal` через `IntersectionObserver` и тактильный отклик `active:scale-[0.98]` на кнопках с поддержкой `prefers-reduced-motion: reduce`.
