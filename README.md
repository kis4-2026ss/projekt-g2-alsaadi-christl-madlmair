[![Review Assignment Due Date](https://classroom.github.com/assets/deadline-readme-button-22041afd0340ce965d47ae6ef1cefeee28c7c493a6346c4f15d667ab976d596c.svg)](https://classroom.github.com/a/kz4Hl53G)

# AI Quest Minigame

Ein kleines textbasiertes Browsergame, bei dem neue Quests verpflichtend von einem KI-Modell erzeugt werden.

## Start

Am einfachsten per Doppelklick:

```text
start-all.cmd
```

Oder manuell:

```powershell
cd ai-quest-minigame
node server.js
```

Danach im Browser öffnen:

```text
http://localhost:3000
```

## Lokales Modell mit Ollama

Das Spiel erwartet standardmäßig Ollama auf `http://127.0.0.1:11434` und das Modell `qwen2.5:7b`.

```powershell
ollama pull qwen2.5:7b
ollama serve
```

Optional kann ein anderes Modell gesetzt werden:

```powershell
$env:OLLAMA_MODEL="qwen2.5:7b"
node server.js
```

## Optional: OpenAI API

```powershell
$env:AI_PROVIDER="openai"
$env:OPENAI_API_KEY="dein-key"
$env:OPENAI_MODEL="gpt-5-nano"
node server.js
```

Ohne erreichbares KI-Modell erzeugt das Spiel keine Ersatzquests. Das ist Absicht, damit der KI-Anteil klar nachweisbar bleibt.

## Spielprinzip

Das Spiel funktioniert wie ein kleines Parser-Adventure. Du gibst Befehle in das Terminal ein:

```text
look
go north
take torch
inventory
quest
1
```

Die Hoehlenwelt und Navigation sind im Spiel fest definiert. Die Begegnungen/Quests werden aber live von Qwen erzeugt und passen zum aktuellen Ort, Inventar und Spielverlauf.
