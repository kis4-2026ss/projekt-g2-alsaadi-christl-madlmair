const world = {
  caveMouth: {
    name: "Hoehleneingang",
    description:
      "Du stehst vor einer alten Hoehle. Kalte Luft kommt aus dem dunklen Spalt im Fels, und irgendwo tropft Wasser in gleichmaessigem Takt.",
    exits: { north: "echoHall" },
    items: ["torch"],
  },
  echoHall: {
    name: "Echogang",
    description:
      "Der Gang verschluckt dein Licht und wirft jedes Geraeusch doppelt zurueck. In den Waenden glitzern feuchte Adern aus Stein.",
    exits: { south: "caveMouth", east: "oldCamp", north: "crystalGrotto" },
    items: [],
  },
  oldCamp: {
    name: "Altes Lager",
    description:
      "Reste eines verlassenen Lagers liegen zwischen flachen Steinen. Eine zerbrochene Kiste steht neben kalter Asche.",
    exits: { west: "echoHall", north: "undergroundLake" },
    items: ["rope"],
  },
  crystalGrotto: {
    name: "Kristallgrotte",
    description:
      "Blaue Kristalle wachsen aus Boden und Decke. Sie summen leise, als wuerden sie auf deine Entscheidungen warten.",
    exits: { south: "echoHall", east: "sealedGate" },
    items: ["crystal"],
  },
  undergroundLake: {
    name: "Unterirdischer See",
    description:
      "Ein schwarzer See liegt still vor dir. Kleine Wellen schlagen gegen einen natuerlichen Steinpier.",
    exits: { south: "oldCamp" },
    items: [],
  },
  sealedGate: {
    name: "Versiegeltes Tor",
    description:
      "Ein schweres Tor blockiert den Weg in die Tiefe. In der Mitte befindet sich eine leere, kristallfoermige Fassung.",
    exits: { west: "crystalGrotto" },
    items: [],
  },
};

const directionAliases = {
  n: "north",
  north: "north",
  s: "south",
  south: "south",
  e: "east",
  east: "east",
  w: "west",
  west: "west",
};

const itemNames = {
  torch: "Fackel",
  rope: "Seil",
  crystal: "Kristall",
};

const initialState = {
  hp: 10,
  energy: 8,
  gold: 2,
  reputation: 0,
  completedQuests: 0,
  location: "caveMouth",
  inventory: [],
  visited: ["caveMouth"],
  history: [],
};

let gameState = structuredClone(initialState);
let roomItems = createRoomItems();
let currentQuest = null;
let isLoadingQuest = false;

const elements = {
  modelPill: document.querySelector("#modelPill"),
  terminal: document.querySelector("#terminalOutput"),
  form: document.querySelector("#commandForm"),
  input: document.querySelector("#commandInput"),
  hp: document.querySelector("#hpValue"),
  energy: document.querySelector("#energyValue"),
  gold: document.querySelector("#goldValue"),
  reputation: document.querySelector("#reputationValue"),
  locationName: document.querySelector("#locationName"),
  exitList: document.querySelector("#exitList"),
  inventoryList: document.querySelector("#inventoryList"),
  questTitle: document.querySelector("#questTitle"),
  questObjective: document.querySelector("#questObjective"),
  lookButton: document.querySelector("#lookButton"),
  questButton: document.querySelector("#questButton"),
  resetButton: document.querySelector("#resetButton"),
};

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const command = elements.input.value.trim();
  if (!command) {
    return;
  }
  elements.input.value = "";
  runCommand(command);
});

elements.lookButton.addEventListener("click", () => runCommand("look"));
elements.questButton.addEventListener("click", () => runCommand("quest"));
elements.resetButton.addEventListener("click", resetGame);

checkHealth();
renderState();
bootGame();

function bootGame() {
  writeLine("AI Cave Quest");
  writeLine("Ein kleines Parser-Adventure: erkunde die Hoehle, sammle Dinge und frage Qwen nach KI-Quests.");
  writeLine("Tippe help fuer Befehle.");
  writeLine("");
  describeRoom();
  elements.input.focus();
}

async function checkHealth() {
  try {
    const response = await fetch("/api/health");
    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.detail || "KI nicht bereit");
    }

    elements.modelPill.textContent = `${data.provider}: ${data.model}`;
    elements.modelPill.className = "model-pill ready";
  } catch {
    elements.modelPill.textContent = "KI nicht verbunden";
    elements.modelPill.className = "model-pill error";
  }
}

async function runCommand(rawCommand) {
  const command = rawCommand.toLowerCase();
  writeLine(`> ${rawCommand}`, "command-line");

  if (isLoadingQuest) {
    writeLine("Warte kurz, Qwen schreibt gerade die Begegnung.", "muted-line");
    return;
  }

  if (/^(help|hilfe|\?)$/.test(command)) {
    showHelp();
    return;
  }

  if (/^(look|l|schau|ansehen)$/.test(command)) {
    describeRoom();
    return;
  }

  if (/^(inventory|inv|i|inventar)$/.test(command)) {
    showInventory();
    return;
  }

  if (/^(stats|status)$/.test(command)) {
    writeLine(formatStats());
    return;
  }

  if (/^(quest|ki|ai|ask ai|frage ki)$/.test(command)) {
    await requestQuest();
    return;
  }

  if (/^(reset|restart|neustart)$/.test(command)) {
    resetGame();
    return;
  }

  const chooseMatch = command.match(/^(choose|choice|waehle|wahl)?\s*([123])$/);
  if (chooseMatch) {
    chooseQuestOption(Number(chooseMatch[2]) - 1);
    return;
  }

  const goMatch = command.match(/^(go|walk|move|geh|gehe)\s+(.+)$/);
  if (goMatch) {
    movePlayer(goMatch[2]);
    return;
  }

  if (directionAliases[command]) {
    movePlayer(command);
    return;
  }

  const takeMatch = command.match(/^(take|get|nimm|nehme)\s+(.+)$/);
  if (takeMatch) {
    takeItem(takeMatch[2]);
    return;
  }

  const useMatch = command.match(/^(use|benutze|nutze)\s+(.+)$/);
  if (useMatch) {
    useItem(useMatch[2]);
    return;
  }

  writeLine("Das versteht der Parser noch nicht. Tippe help fuer die wichtigsten Befehle.", "muted-line");
}

function showHelp() {
  writeLine("Befehle: look, go north/south/east/west, n/s/e/w, take <item>, use <item>, inventory, stats, quest.");
  writeLine("Wenn eine KI-Quest aktiv ist, waehle mit 1, 2 oder 3 eine Antwort.");
}

function describeRoom() {
  const room = currentRoom();
  writeLine(room.name, "room-title");
  writeLine(room.description);

  const items = roomItems[gameState.location] || [];
  if (items.length > 0) {
    writeLine(`Hier liegt: ${items.map(displayItem).join(", ")}.`);
  }

  writeLine(`Ausgaenge: ${Object.keys(room.exits).join(", ")}.`);
}

function movePlayer(rawDirection) {
  const direction = directionAliases[rawDirection.trim()] || rawDirection.trim();
  const room = currentRoom();
  const nextLocation = room.exits[direction];

  if (!nextLocation) {
    writeLine("In diese Richtung kommst du hier nicht weiter.", "muted-line");
    return;
  }

  gameState.location = nextLocation;
  gameState.energy = clamp(gameState.energy - 1, 0, 15);

  if (!gameState.visited.includes(nextLocation)) {
    gameState.visited.push(nextLocation);
  }

  renderState();
  describeRoom();

  if (gameState.energy === 0) {
    writeLine("Du bist voellig erschoepft. Eine KI-Quest kann dir helfen, Energie oder Ruf zurueckzugewinnen.", "muted-line");
  }
}

function takeItem(rawItemName) {
  const item = findItemKey(rawItemName);
  const items = roomItems[gameState.location] || [];

  if (!item || !items.includes(item)) {
    writeLine("Das findest du hier nicht.", "muted-line");
    return;
  }

  roomItems[gameState.location] = items.filter((roomItem) => roomItem !== item);
  gameState.inventory.push(item);
  writeLine(`Du nimmst ${displayItem(item)}.`);
  renderState();
}

function useItem(rawItemName) {
  const item = findItemKey(rawItemName);
  if (!item || !gameState.inventory.includes(item)) {
    writeLine("Das hast du nicht im Inventar.", "muted-line");
    return;
  }

  if (item === "crystal" && gameState.location === "sealedGate") {
    gameState.reputation = clamp(gameState.reputation + 2, -10, 20);
    gameState.gold = clamp(gameState.gold + 3, 0, 99);
    gameState.history.unshift({
      quest: "Versiegeltes Tor",
      choice: "Kristall eingesetzt",
      result: "Das Tor oeffnet sich einen Spalt. Dahinter wartet die naechste Tiefe der Hoehle.",
      effects: { hp: 0, energy: 0, gold: 3, reputation: 2 },
    });
    writeLine("Der Kristall passt in die Fassung. Das Tor summt und oeffnet sich einen Spalt.");
    writeLine("Du hast einen kleinen Schatz und viel Ruf gewonnen.", "effect-line");
    renderState();
    return;
  }

  if (item === "torch") {
    writeLine("Die Fackel hilft dir, Details im Stein zu erkennen. Ein guter Moment fuer look oder quest.");
    return;
  }

  if (item === "rope") {
    writeLine("Das Seil gibt dir Sicherheit an Abgruenden. Qwen kann es in einer Quest beruecksichtigen.");
    return;
  }

  writeLine("Du findest gerade keine sinnvolle Verwendung dafuer.", "muted-line");
}

async function requestQuest() {
  isLoadingQuest = true;
  setControlsDisabled(true);
  currentQuest = null;
  renderState();
  writeLine("Qwen uebernimmt kurz die Rolle des Spielleiters...", "muted-line");

  try {
    const response = await fetch("/api/quest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameState: buildAiGameState() }),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || data.hint || "KI-Quest konnte nicht erzeugt werden.");
    }

    currentQuest = data.quest;
    writeLine(currentQuest.title, "quest-title");
    writeLine(currentQuest.scene);
    writeLine(`Ziel: ${currentQuest.objective}`, "objective-line");

    currentQuest.choices.forEach((choice, index) => {
      writeLine(`${index + 1}. ${choice.label}`);
    });

    writeLine("Waehle mit 1, 2 oder 3.", "muted-line");
    gameState.history.unshift({
      quest: currentQuest.title,
      choice: "KI-Quest gestartet",
      result: currentQuest.objective,
      effects: { hp: 0, energy: 0, gold: 0, reputation: 0 },
    });
    gameState.history = gameState.history.slice(0, 8);
    renderState();
  } catch (error) {
    writeLine(`KI nicht erreichbar: ${error.message}`, "error-line");
    writeLine("Es wird keine Ersatzquest erzeugt, damit der KI-Anteil ehrlich bleibt.", "muted-line");
  } finally {
    isLoadingQuest = false;
    setControlsDisabled(false);
    checkHealth();
  }
}

function chooseQuestOption(index) {
  if (!currentQuest) {
    writeLine("Es ist gerade keine KI-Quest aktiv. Tippe quest.", "muted-line");
    return;
  }

  const choice = currentQuest.choices[index];
  if (!choice) {
    writeLine("Diese Wahl gibt es nicht.", "muted-line");
    return;
  }

  applyEffects(choice.effects);
  gameState.completedQuests += 1;
  gameState.history.unshift({
    quest: currentQuest.title,
    choice: choice.label,
    result: choice.result,
    effects: choice.effects,
  });
  gameState.history = gameState.history.slice(0, 8);

  writeLine(choice.result);
  writeLine(`Auswirkung: ${formatEffects(choice.effects)}`, "effect-line");
  currentQuest = null;
  renderState();
}

function buildAiGameState() {
  const room = currentRoom();
  return {
    hp: gameState.hp,
    energy: gameState.energy,
    gold: gameState.gold,
    reputation: gameState.reputation,
    completedQuests: gameState.completedQuests,
    location: {
      id: gameState.location,
      name: room.name,
      description: room.description,
      exits: Object.keys(room.exits),
      items: (roomItems[gameState.location] || []).map(displayItem),
    },
    inventory: gameState.inventory.map(displayItem),
    visited: gameState.visited.map((roomId) => world[roomId].name),
    history: gameState.history.slice(0, 6),
  };
}

function applyEffects(effects) {
  gameState.hp = clamp(gameState.hp + Number(effects.hp || 0), 0, 20);
  gameState.energy = clamp(gameState.energy + Number(effects.energy || 0), 0, 15);
  gameState.gold = clamp(gameState.gold + Number(effects.gold || 0), 0, 99);
  gameState.reputation = clamp(gameState.reputation + Number(effects.reputation || 0), -10, 20);
}

function renderState() {
  const room = currentRoom();
  elements.hp.textContent = gameState.hp;
  elements.energy.textContent = gameState.energy;
  elements.gold.textContent = gameState.gold;
  elements.reputation.textContent = gameState.reputation;
  elements.locationName.textContent = room.name;
  elements.exitList.textContent = `Ausgaenge: ${Object.keys(room.exits).join(", ")}`;
  elements.inventoryList.textContent =
    gameState.inventory.length > 0 ? gameState.inventory.map(displayItem).join(", ") : "leer";
  elements.questTitle.textContent = currentQuest ? currentQuest.title : "Keine";
  elements.questObjective.textContent = currentQuest
    ? currentQuest.objective
    : "Tippe quest, um Qwen als Spielleiter zu fragen.";
}

function resetGame() {
  gameState = structuredClone(initialState);
  roomItems = createRoomItems();
  currentQuest = null;
  isLoadingQuest = false;
  elements.terminal.replaceChildren();
  renderState();
  bootGame();
}

function createRoomItems() {
  return Object.fromEntries(Object.entries(world).map(([roomId, room]) => [roomId, [...room.items]]));
}

function currentRoom() {
  return world[gameState.location];
}

function showInventory() {
  writeLine(gameState.inventory.length > 0 ? `Inventar: ${gameState.inventory.map(displayItem).join(", ")}.` : "Inventar: leer.");
}

function formatStats() {
  return `HP ${gameState.hp}, Energie ${gameState.energy}, Gold ${gameState.gold}, Ruf ${gameState.reputation}.`;
}

function formatEffects(effects) {
  return Object.entries(effects)
    .filter(([, value]) => Number(value) !== 0)
    .map(([key, value]) => `${key} ${Number(value) > 0 ? "+" : ""}${value}`)
    .join(", ") || "keine Statusaenderung";
}

function findItemKey(value) {
  const normalized = value.trim().toLowerCase();
  return Object.keys(itemNames).find(
    (key) => key === normalized || itemNames[key].toLowerCase() === normalized,
  );
}

function displayItem(item) {
  return itemNames[item] || item;
}

function writeLine(text, className = "") {
  const line = document.createElement("p");
  line.textContent = text;
  if (className) {
    line.className = className;
  }
  elements.terminal.append(line);
  elements.terminal.scrollTop = elements.terminal.scrollHeight;
}

function setControlsDisabled(isDisabled) {
  elements.input.disabled = isDisabled;
  elements.questButton.disabled = isDisabled;
  elements.lookButton.disabled = isDisabled;
  elements.resetButton.disabled = isDisabled;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
