---
title: 'Импорт и экспорт круток'
description: 'Подробное руководство по переносу истории круток с ПК и Android по временной ссылке getGachaLog или через файлы UIGF / SRGF, склейка с ручными записями и безопасность.'
cardDescription: 'Загрузка по ссылке getGachaLog, файлы UIGF/SRGF и склейка.'
category: 'usage'
order: 1
readingTime: '7 мин'
---

Начиная с версии **0.4.0**, в GachaPoint можно автоматически загрузить историю круток по временной ссылке из игры или перенести архив файлом из других трекеров. Функция работает для **Genshin Impact**, **Honkai: Star Rail** и **Zenless Zone Zero**.

> **Для Zenless Zone Zero** используйте **GachaPoint 0.4.1 или новее** — в нём добавлена поддержка нового адреса `getGachaLogV3` и обработка параметра `begin_id`.

> **Важно про Honkai Impact 3rd:** для HI3 по-прежнему доступен только ручной учёт. Игра не отдаёт временную ссылку на историю поставок и не входит в открытые стандарты UIGF/SRGF.

---

## Что важно знать перед началом

Серверы HoYoverse накладывают несколько технических ограничений на выгрузку истории:

- **Срок хранения истории — около 6–12 месяцев** (зависит от конкретной игры). Более старые крутки сервер просто не отдаёт — их можно восстановить только через JSON-файл, если вы раньше вели учёт в другом трекере (например, Paimon.moe или Star Rail Station).
- **Задержка обновления — ~30–60 минут.** Свежие крутки, сделанные только что, не появляются в API мгновенно. Если вы только что крутили баннер, подождите около получаса перед импортом.
- **Время жизни ссылки — около 24 часов.** Параметр `authkey` внутри ссылки истекает примерно через сутки после открытия окна истории в игре. Если при загрузке приложение пишет, что срок действия ссылки истёк, просто откройте историю в игре заново и скопируйте новую ссылку.

---

## Способ 1 — По ссылке на ПК (Windows)

Перед тем как искать ссылку, **обязательно запустите игру, откройте окно истории молитв / прыжков / поиска сигнала и пролистайте 1–2 страницы**. В этот момент игровой клиент записывает актуальный URL с токеном в локальный кеш.

### Вариант А: через PowerShell (без сторонних скриптов)

В сети часто советуют команды вроде `irm ... | iex`, которые скачивают и запускают чужой код с удалённого сервера. Гораздо безопаснее выполнить полностью локальную команду, которая ничего не скачивает из интернета и безопасно читает заблокированный игрой файл кеша.

1. Нажмите `Win + X` и откройте **Терминал** или **Windows PowerShell**.
2. Выберите свою игру ниже, вставьте и выполните команду (она сама найдёт папку игры на любом диске по логам или реестру HoYoPlay, прочитает свежий кеш `data_2` и скопирует ссылку в буфер обмена):

<details>
<summary><b>Genshin Impact</b></summary>

```powershell
$logs = @(
  "$env:USERPROFILE\AppData\LocalLow\miHoYo\Genshin Impact\output_log.txt",
  "$env:USERPROFILE\AppData\LocalLow\miHoYo\Genshin Impact\output_log.txt.last",
  "$env:USERPROFILE\AppData\LocalLow\miHoYo\Genshin Impact\Player.log",
  "$env:USERPROFILE\AppData\LocalLow\miHoYo\原神\output_log.txt"
)
$dataNames = @('GenshinImpact_Data', 'YuanShen_Data')
$hypKey = 'hk4e'
$urlPattern = 'https://[^\x00-\x20\x7F-\xFF"''<>`\\]+getGachaLog[^\x00-\x20\x7F-\xFF"''<>`\\]*[?&]authkey=[^\x00-\x20\x7F-\xFF"''<>`\\]+'

$dirs = [System.Collections.Generic.List[string]]::new()
$dataRegex = "([A-Za-z]:[\\/][^\r\n:""'<>|*?]*?(?:$($dataNames -join '|')))"
foreach ($lp in $logs) {
  if (Test-Path -LiteralPath $lp) {
    $txt = Get-Content -LiteralPath $lp -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
    if ($txt) {
      [regex]::Matches($txt, $dataRegex) | ForEach-Object {
        $d = $_.Groups[1].Value -replace '[\\/]+', '\'
        if ((Test-Path -LiteralPath $d) -and ($dirs -notcontains $d)) { $dirs.Add($d) }
      }
    }
  }
}
foreach ($regRoot in @('HKCU:\Software\Cognosphere\HYP', 'HKCU:\Software\miHoYo\HYP')) {
  Get-ChildItem -LiteralPath $regRoot -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.PSChildName -match $hypKey) {
      $p = (Get-ItemProperty -LiteralPath $_.PSPath -Name GameInstallPath -ErrorAction SilentlyContinue).GameInstallPath
      if ($p) {
        foreach ($dn in $dataNames) {
          $d = Join-Path $p $dn
          if ((Test-Path -LiteralPath $d) -and ($dirs -notcontains $d)) { $dirs.Add($d) }
        }
      }
    }
  }
}

$files = foreach ($d in $dirs) {
  $wc = Join-Path $d 'webCaches'
  if (Test-Path -LiteralPath $wc) {
    Get-ChildItem -LiteralPath $wc -Filter 'data_2' -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'Cache_Data' }
  }
}

$found = $false
foreach ($f in ($files | Sort-Object LastWriteTime -Descending)) {
  $fs = $null; $sr = $null
  try {
    $fs = [System.IO.FileStream]::new($f.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, ([System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete))
    $sr = [System.IO.StreamReader]::new($fs, [System.Text.Encoding]::GetEncoding('ISO-8859-1'))
    $raw = $sr.ReadToEnd()
  } catch { continue } finally {
    if ($sr) { $sr.Dispose() }
    if ($fs) { $fs.Dispose() }
  }
  $ms = [regex]::Matches($raw, $urlPattern)
  if ($ms.Count -gt 0) {
    $best = $ms | ForEach-Object -Begin { $i = 0 } -Process {
      $u = $_.Value
      $ts = if ($u -match '[?&]timestamp=(\d+)') { [long]$Matches[1] } else { 0L }
      [PSCustomObject]@{ Url = $u; Ts = $ts; Idx = $i++ }
    } | Sort-Object Ts, Idx -Descending | Select-Object -First 1
    $best.Url | Set-Clipboard
    Write-Host "Кеш: $($f.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss')) | $($f.DirectoryName)" -ForegroundColor Cyan
    Write-Host "Ссылка Genshin Impact скопирована в буфер обмена!" -ForegroundColor Green
    $found = $true
    break
  }
}
if (-not $found) { Write-Host "Ссылка не найдена. Откройте историю молитв в игре, пролистайте 1-2 страницы и повторите." -ForegroundColor Yellow }
```

</details>

<details>
<summary><b>Honkai: Star Rail</b></summary>

```powershell
$logs = @(
  "$env:USERPROFILE\AppData\LocalLow\Cognosphere\Star Rail\Player.log",
  "$env:USERPROFILE\AppData\LocalLow\Cognosphere\Star Rail\Player-prev.log",
  "$env:USERPROFILE\AppData\LocalLow\miHoYo\崩坏：星穹铁道\Player.log"
)
$dataNames = @('StarRail_Data')
$hypKey = 'hkrpg'
$urlPattern = 'https://[^\x00-\x20\x7F-\xFF"''<>`\\]+get(?:Ld)?GachaLog[^\x00-\x20\x7F-\xFF"''<>`\\]*[?&]authkey=[^\x00-\x20\x7F-\xFF"''<>`\\]+'

$dirs = [System.Collections.Generic.List[string]]::new()
$dataRegex = "([A-Za-z]:[\\/][^\r\n:""'<>|*?]*?(?:$($dataNames -join '|')))"
foreach ($lp in $logs) {
  if (Test-Path -LiteralPath $lp) {
    $txt = Get-Content -LiteralPath $lp -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
    if ($txt) {
      [regex]::Matches($txt, $dataRegex) | ForEach-Object {
        $d = $_.Groups[1].Value -replace '[\\/]+', '\'
        if ((Test-Path -LiteralPath $d) -and ($dirs -notcontains $d)) { $dirs.Add($d) }
      }
    }
  }
}
foreach ($regRoot in @('HKCU:\Software\Cognosphere\HYP', 'HKCU:\Software\miHoYo\HYP')) {
  Get-ChildItem -LiteralPath $regRoot -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.PSChildName -match $hypKey) {
      $p = (Get-ItemProperty -LiteralPath $_.PSPath -Name GameInstallPath -ErrorAction SilentlyContinue).GameInstallPath
      if ($p) {
        foreach ($dn in $dataNames) {
          $d = Join-Path $p $dn
          if ((Test-Path -LiteralPath $d) -and ($dirs -notcontains $d)) { $dirs.Add($d) }
        }
      }
    }
  }
}

$files = foreach ($d in $dirs) {
  $wc = Join-Path $d 'webCaches'
  if (Test-Path -LiteralPath $wc) {
    Get-ChildItem -LiteralPath $wc -Filter 'data_2' -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'Cache_Data' }
  }
}

$found = $false
foreach ($f in ($files | Sort-Object LastWriteTime -Descending)) {
  $fs = $null; $sr = $null
  try {
    $fs = [System.IO.FileStream]::new($f.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, ([System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete))
    $sr = [System.IO.StreamReader]::new($fs, [System.Text.Encoding]::GetEncoding('ISO-8859-1'))
    $raw = $sr.ReadToEnd()
  } catch { continue } finally {
    if ($sr) { $sr.Dispose() }
    if ($fs) { $fs.Dispose() }
  }
  $ms = [regex]::Matches($raw, $urlPattern)
  if ($ms.Count -gt 0) {
    $best = $ms | ForEach-Object -Begin { $i = 0 } -Process {
      $u = $_.Value
      $ts = if ($u -match '[?&]timestamp=(\d+)') { [long]$Matches[1] } else { 0L }
      [PSCustomObject]@{ Url = $u; Ts = $ts; Idx = $i++ }
    } | Sort-Object Ts, Idx -Descending | Select-Object -First 1
    $best.Url | Set-Clipboard
    Write-Host "Кеш: $($f.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss')) | $($f.DirectoryName)" -ForegroundColor Cyan
    Write-Host "Ссылка Honkai: Star Rail скопирована в буфер обмена!" -ForegroundColor Green
    $found = $true
    break
  }
}
if (-not $found) { Write-Host "Ссылка не найдена. Откройте историю прыжков в игре, пролистайте 1-2 страницы и повторите." -ForegroundColor Yellow }
```

</details>

<details>
<summary><b>Zenless Zone Zero</b></summary>

```powershell
$logs = @(
  "$env:USERPROFILE\AppData\LocalLow\HoYoverse\ZenlessZoneZero\Player.log",
  "$env:USERPROFILE\AppData\LocalLow\HoYoverse\ZenlessZoneZero\Player-prev.log",
  "$env:USERPROFILE\AppData\LocalLow\miHoYo\ZenlessZoneZero\Player.log",
  "$env:USERPROFILE\AppData\LocalLow\miHoYo\绝区零\Player.log"
)
$dataNames = @('ZenlessZoneZero_Data')
$hypKey = 'nap'
$urlPattern = 'https://[^\x00-\x20\x7F-\xFF"''<>`\\]+getGachaLog(?:V3)?[^\x00-\x20\x7F-\xFF"''<>`\\]*[?&]authkey=[^\x00-\x20\x7F-\xFF"''<>`\\]+'

$dirs = [System.Collections.Generic.List[string]]::new()
$dataRegex = "([A-Za-z]:[\\/][^\r\n:""'<>|*?]*?(?:$($dataNames -join '|')))"
foreach ($lp in $logs) {
  if (Test-Path -LiteralPath $lp) {
    $txt = Get-Content -LiteralPath $lp -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
    if ($txt) {
      [regex]::Matches($txt, $dataRegex) | ForEach-Object {
        $d = $_.Groups[1].Value -replace '[\\/]+', '\'
        if ((Test-Path -LiteralPath $d) -and ($dirs -notcontains $d)) { $dirs.Add($d) }
      }
    }
  }
}
foreach ($regRoot in @('HKCU:\Software\Cognosphere\HYP', 'HKCU:\Software\miHoYo\HYP')) {
  Get-ChildItem -LiteralPath $regRoot -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.PSChildName -match $hypKey) {
      $p = (Get-ItemProperty -LiteralPath $_.PSPath -Name GameInstallPath -ErrorAction SilentlyContinue).GameInstallPath
      if ($p) {
        foreach ($dn in $dataNames) {
          $d = Join-Path $p $dn
          if ((Test-Path -LiteralPath $d) -and ($dirs -notcontains $d)) { $dirs.Add($d) }
        }
      }
    }
  }
}

$files = foreach ($d in $dirs) {
  $wc = Join-Path $d 'webCaches'
  if (Test-Path -LiteralPath $wc) {
    Get-ChildItem -LiteralPath $wc -Filter 'data_2' -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'Cache_Data' }
  }
}

$found = $false
foreach ($f in ($files | Sort-Object LastWriteTime -Descending)) {
  $fs = $null; $sr = $null
  try {
    $fs = [System.IO.FileStream]::new($f.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, ([System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete))
    $sr = [System.IO.StreamReader]::new($fs, [System.Text.Encoding]::GetEncoding('ISO-8859-1'))
    $raw = $sr.ReadToEnd()
  } catch { continue } finally {
    if ($sr) { $sr.Dispose() }
    if ($fs) { $fs.Dispose() }
  }
  $ms = [regex]::Matches($raw, $urlPattern)
  if ($ms.Count -gt 0) {
    $best = $ms | ForEach-Object -Begin { $i = 0 } -Process {
      $u = $_.Value
      $ts = if ($u -match '[?&]timestamp=(\d+)') { [long]$Matches[1] } else { 0L }
      [PSCustomObject]@{ Url = $u; Ts = $ts; Idx = $i++ }
    } | Sort-Object Ts, Idx -Descending | Select-Object -First 1
    $best.Url | Set-Clipboard
    Write-Host "Кеш: $($f.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss')) | $($f.DirectoryName)" -ForegroundColor Cyan
    Write-Host "Ссылка Zenless Zone Zero скопирована в буфер обмена!" -ForegroundColor Green
    $found = $true
    break
  }
}
if (-not $found) { Write-Host "Ссылка не найдена. Откройте историю сигналов в игре, пролистайте 1-2 страницы и повторите." -ForegroundColor Yellow }
```

</details>

3. Перешлите скопированную ссылку себе на телефон (например, в «Избранное» в Telegram) и вставьте её в GachaPoint: **Журнал → Иконка импорта/экспорта → По ссылке из игры**.

### Вариант Б: вручную без скриптов

Если не хочется пользоваться терминалом, ссылку можно достать через текстовый редактор:

1. Откройте папку с игрой (`GenshinImpact_Data`, `StarRail_Data` или `ZenlessZoneZero_Data`).
2. Перейдите в `webCaches` → папка с наибольшим номером версии → `Cache` → `Cache_Data`.
3. Откройте файл `data_2` в **Notepad++** или **VS Code** (обычный «Блокнот» часто ломает бинарный файл или зависает на большом кеше; если файл занят игрой, предварительно закройте игру или скопируйте `data_2` на рабочий стол).
4. Нажмите `Ctrl + F` и найдите `getGachaLog` (в ZZZ — `getGachaLogV3`, в HSR для коллаб-баннеров может встречаться `getLdGachaLog`). Перейдите к **самому последнему вхождению** с параметром `authkey=` (обычно у него наибольшее значение `timestamp=`).
5. Скопируйте ссылку целиком — начиная с `https://` и до первого пробела или нечитаемого спецсимвола.

> **Учитывайте особенность кеша:** блоки внутри `data_2` могут переиспользоваться браузером игры. Если ссылка выглядит обрезанной или старой, пролистайте в игре ещё 1–2 страницы истории и проверьте все вхождения `getGachaLog` ближе к концу файла.

---

## Способ 2 — На телефоне (Android)

### Почему GachaPoint не забирает ссылку сам?

В Android действует строгая изоляция приложений: одно приложение не имеет права читать кеш и системные каталоги другой игры. Кроме того, попытки вмешиваться в файлы сторонних клиентов нарушают правила Google Play и RuStore и создают риски для аккаунта. Поэтому GachaPoint не трогает файлы игр и работает только со ссылкой, которую вы передали сами.

### Как перенести историю на Android

- **Основной способ — пересылка ссылки с ПК:** если у вас есть доступ к ПК-версии игры, получите временную ссылку по инструкции выше и отправьте её себе на телефон.
- **Если ПК под рукой нет:** на чистом Android без root-прав **безопасного универсального способа автоматически вытащить ссылку из кеша игры нет**. Мы намеренно не рекомендуем устанавливать локальные HTTPS-снифферы с корневыми сертификатами (root CA): перехват и расшифровка трафика игры нарушают требования безопасности устройства и могут противоречить правилам игрового клиента.
- Вместо этого вы можете начать учёт за минуту с текущего гаранта по инструкции [Быстрый старт](/kb/getting-started) или загрузить готовый JSON-архив из другого трекера ([Способ 3 ниже](#способ-3--импорт-и-экспорт-файлов-uigf--srgf)).

---

## Способ 3 — Импорт и экспорт файлов (UIGF / SRGF)

Если у вас сохранился архив старых круток из другого трекера или вы хотите сделать читаемую копию истории, используйте вкладку **«Из файла»**:

- **Импорт из Paimon.moe и других трекеров:** поддерживается **UIGF v2.2–v3.0** (Genshin Impact) и **UIGF v4.0** (Genshin Impact, Honkai: Star Rail, Zenless Zone Zero).
- **Импорт из Star Rail Station:** поддерживается стандарт **SRGF v1.0** для Honkai: Star Rail (а также UIGF v4.0).
- **Экспорт из GachaPoint:** откройте **Журнал → Иконка импорта/экспорта → Из файла → Экспортировать JSON**. Приложение выгрузит историю выбранной игры в открытый JSON-формат: `UIGF v3.0` для Genshin Impact, `SRGF v1.0` для Honkai: Star Rail и `UIGF v4.0` для Zenless Zone Zero.

> **Важно про Paimon.moe:** внутренний бэкап сайта (`paimon-moe-local-data.json`) **не поддерживается** — его структура отличается от стандартов. Для переноса нужен файл именно в формате **UIGF v2.2–v3.0** или **UIGF v4.0**.

---

## Как работает склейка с уже вбитыми вручную крутками

При импорте по ссылке или из файла GachaPoint сначала показывает экран **предпросмотра**: сколько всего круток найдено, сколько из них новых и сколько уже есть в журнале.

Если раньше вы вели учёт вручную, на этом экране появится галочка **«Заменить ручные записи за этот период»**:

- **По умолчанию галочка выключена**, чтобы вы случайно не удалили свою старую историю. Дубликаты с тем же `recordId` пропускаются автоматически.
- **Когда галочку стоит включить:** если за последние месяцы вы заносили крутки вручную, а теперь хотите заменить их точными данными с сервера HoYoverse (с точными датами и ID записей).
- **Что именно удалится:** приложение удалит ручные записи **только внутри диапазона дат импортируемого файла** и **только по тем баннерам**, которые есть в импорте. Более свежие ручные крутки, сделанные позже загруженной истории, останутся нетронутыми. После склейки GachaPoint автоматически пересчитает счётчики гаранта и статусы `50/50`.

> **Совет для тех, кто вносил старый архив одной датой:** если при первом знакомстве с приложением вы вбили сотни прошлых круток за один день под текущей датой, автоматический диапазон дат из JSON не совпадёт со старой датой этих записей. В таком случае лучше сначала сделать резервную копию `.db` в [Настройках](/kb/backup-and-migration), очистить старые записи и затем импортировать чистый JSON.

---

## Безопасность, приватность и отказ от ответственности

- **Никому не пересылайте полную ссылку** с параметром `authkey=`: пока она действует (~24 часа), любой человек с этой ссылкой сможет прочитать вашу историю круток. После завершения импорта **удалите сообщение со ссылкой из «Избранного»** или другого чата, через который вы её передавали.
- GachaPoint **никогда не запрашивает** логин, пароль или cookies от учётной записи HoYoverse.
- Временный токен `authkey` из вставленной ссылки используется **исключительно в оперативной памяти** устройства на время постраничной загрузки истории и сразу очищается — он не сохраняется в базе данных, настройках или логах. Проверить логику обработки `authkey` можно в открытом исходном коде: [`GachaLogApiClient.java`](https://github.com/GachaPoint/GachaPoint/blob/master/app/src/main/java/ru/menshovanton/gachapoint/data/network/GachaLogApiClient.java).
- **Дисклеймер:** импорт по временной ссылке не является официальным публичным API HoYoverse для сторонних приложений и используется вами добровольно на свой страх и риск. Подробнее о подходе к приватности читайте в статье [Безопасность и интернет](/kb/security-and-offline).