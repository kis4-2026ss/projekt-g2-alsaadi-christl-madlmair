# AI Cave Quest: KI-gestuetztes Textadventure

## Team

- Alsaadi
- Christl
- Madlmair

## Goal of the Project

The goal of this project is to develop a small browser-based text adventure inspired by classic parser adventure games. The player explores a cave by entering text commands such as `look`, `go north`, `take torch`, `inventory`, and `quest`.

The special feature is that the game uses a local AI model as a dynamic quest master. The cave world, movement system, inventory, and basic game rules are implemented in JavaScript, while the quests and encounters are generated live by an AI model based on the current game state.

The project can be validated by checking whether the generated quests are:

- playable within the current game state
- related to the current location, inventory, and player status
- varied across multiple runs
- returned in a structured JSON format that the game can process

## Relation to the Course

This project is related to AI-assisted software engineering because AI is used in two ways:

1. AI-assisted development:
   AI tools are used during planning, implementation, debugging, prompt design, and documentation.

2. AI as part of the software system:
   A local large language model generates dynamic in-game quests and acts as a text-based game master.

The project focuses especially on prompt engineering, structured AI output, local LLM integration, and the interaction between deterministic software logic and generative AI behavior.

## Used Technologies

- HTML
- CSS
- JavaScript
- Node.js
- Ollama
- Qwen 2.5 7B
- Optional: OpenAI API for model comparison
- GitHub

## System Overview

```mermaid
flowchart TD
    Player["Player"]
    Browser["Browser Game<br>HTML/CSS/JavaScript"]
    GameLogic["Game Logic<br>Parser, Map, Inventory, Status"]
    Backend["Node.js Backend"]
    Ollama["Ollama API"]
    Qwen["Qwen 2.5 7B"]

    Player --> Browser
    Browser --> GameLogic
    GameLogic --> Backend
    Backend --> Ollama
    Ollama --> Qwen
    Qwen --> Ollama
    Ollama --> Backend
    Backend --> GameLogic
    GameLogic --> Browser
```

The browser contains the visible game interface and the deterministic game logic. The Node.js backend connects the game to Ollama. Ollama runs the local Qwen model, which generates quests as structured JSON.

## AI Workflow

When the player enters the command `quest`, the game sends the current game state to the backend. This state includes:

- current location
- available exits
- visible items
- player inventory
- HP, energy, gold, and reputation
- previous quest history

The backend sends this information to Qwen using a prompt that requires valid JSON. The generated quest contains:

- title
- scene text
- objective
- difficulty
- 2 to 3 choices
- effects on player stats

The game validates the AI response and then displays the quest to the player.

## Project Plan

| Task | Responsible | Deadline |
| --- | --- | --- |
| Define project idea and requirements | Alsaadi, Christl, Madlmair | 13.05.2026 |
| Create GitHub repository and proposal | Christl | 13.05.2026 |
| Implement text adventure UI | Alsaadi | 20.05.2026 |
| Implement game logic, parser, map, and inventory | Madlmair | 20.05.2026 |
| Implement Node.js backend and Ollama integration | Christl | 20.05.2026 |
| Design and test AI prompts | Alsaadi, Christl | 27.05.2026 |
| Test gameplay and document results | Madlmair, Alsaadi | 27.05.2026 |
| Prepare final presentation | Alsaadi, Christl, Madlmair | Presentation date |

## Teamwork and Responsibilities

Alsaadi is responsible for the game interface, user experience, and text adventure presentation.

Christl is responsible for the AI integration, Node.js backend, Ollama/Qwen setup, and GitHub repository structure.

Madlmair is responsible for the deterministic game logic, command parser, cave map, inventory system, and gameplay testing.

All team members contribute to prompt engineering, documentation, testing, and the final presentation.

## Expected Result

The final result will be a playable browser-based text adventure where the player explores a cave through text commands. The game will demonstrate how a deterministic game system can be combined with a local AI model that dynamically generates quests.

The project will also document how AI-assisted software engineering tools were used during development.
