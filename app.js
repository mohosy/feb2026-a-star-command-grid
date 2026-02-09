const ROWS = 24;
const COLS = 40;

const gridEl = document.getElementById("grid");
const statusEl = document.getElementById("status");
const runBtn = document.getElementById("run");
const clearBtn = document.getElementById("clear");
const randomBtn = document.getElementById("randomize");
const modeButtons = [...document.querySelectorAll(".mode")];

const state = {
  mode: "wall",
  mouseDown: false,
  locked: false,
  start: { r: 2, c: 2 },
  end: { r: ROWS - 3, c: COLS - 3 },
  walls: new Set(),
  cells: []
};

function key(r, c) {
  return `${r},${c}`;
}

function inBounds(r, c) {
  return r >= 0 && c >= 0 && r < ROWS && c < COLS;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function clearClasses(cell) {
  cell.classList.remove("wall", "start", "end", "visited", "path");
}

function paintCell(r, c) {
  const cell = state.cells[r][c];
  clearClasses(cell);

  const cellKey = key(r, c);
  if (state.start.r === r && state.start.c === c) {
    cell.classList.add("start");
    return;
  }

  if (state.end.r === r && state.end.c === c) {
    cell.classList.add("end");
    return;
  }

  if (state.walls.has(cellKey)) {
    cell.classList.add("wall");
  }
}

function paintAll() {
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      paintCell(r, c);
    }
  }
}

function applyEdit(r, c) {
  if (state.locked || !inBounds(r, c)) {
    return;
  }

  const cellKey = key(r, c);
  if (state.mode === "start" && !(state.end.r === r && state.end.c === c)) {
    state.start = { r, c };
  } else if (state.mode === "end" && !(state.start.r === r && state.start.c === c)) {
    state.end = { r, c };
  } else if (state.mode === "wall") {
    if (!(state.start.r === r && state.start.c === c) && !(state.end.r === r && state.end.c === c)) {
      state.walls.add(cellKey);
    }
  } else if (state.mode === "erase") {
    state.walls.delete(cellKey);
  }

  paintAll();
}

function setMode(mode) {
  state.mode = mode;
  for (const btn of modeButtons) {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  }
  setStatus(`Mode: ${mode}`);
}

function setupGrid() {
  gridEl.style.setProperty("--cols", COLS.toString());
  for (let r = 0; r < ROWS; r += 1) {
    const row = [];
    for (let c = 0; c < COLS; c += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.r = r.toString();
      cell.dataset.c = c.toString();

      cell.addEventListener("pointerdown", () => {
        state.mouseDown = true;
        applyEdit(r, c);
      });

      cell.addEventListener("pointerenter", () => {
        if (state.mouseDown && ["wall", "erase"].includes(state.mode)) {
          applyEdit(r, c);
        }
      });

      gridEl.appendChild(cell);
      row.push(cell);
    }
    state.cells.push(row);
  }

  window.addEventListener("pointerup", () => {
    state.mouseDown = false;
  });

  paintAll();
}

function neighbors(r, c) {
  return [
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1]
  ].filter(([nr, nc]) => inBounds(nr, nc));
}

function heuristic(r, c) {
  return Math.abs(state.end.r - r) + Math.abs(state.end.c - c);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runAStar() {
  if (state.locked) {
    return;
  }

  state.locked = true;
  setStatus("Running A* search...");

  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      state.cells[r][c].classList.remove("visited", "path");
    }
  }

  const startKey = key(state.start.r, state.start.c);
  const goalKey = key(state.end.r, state.end.c);

  const open = [{ r: state.start.r, c: state.start.c, f: heuristic(state.start.r, state.start.c) }];
  const cameFrom = new Map();
  const gScore = new Map([[startKey, 0]]);
  const closed = new Set();

  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift();
    const currentKey = key(current.r, current.c);

    if (closed.has(currentKey)) {
      continue;
    }

    closed.add(currentKey);

    if (currentKey !== startKey && currentKey !== goalKey) {
      state.cells[current.r][current.c].classList.add("visited");
      await sleep(6);
    }

    if (currentKey === goalKey) {
      const path = [];
      let step = currentKey;
      while (cameFrom.has(step)) {
        path.push(step);
        step = cameFrom.get(step);
      }

      path.reverse();
      for (const stepKey of path) {
        if (stepKey === startKey || stepKey === goalKey) {
          continue;
        }
        const [r, c] = stepKey.split(",").map(Number);
        state.cells[r][c].classList.remove("visited");
        state.cells[r][c].classList.add("path");
        await sleep(14);
      }

      setStatus(`Path found with ${path.length} steps.`);
      state.locked = false;
      return;
    }

    for (const [nr, nc] of neighbors(current.r, current.c)) {
      const nKey = key(nr, nc);
      if (state.walls.has(nKey) || closed.has(nKey)) {
        continue;
      }

      const tentativeG = (gScore.get(currentKey) ?? Infinity) + 1;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, currentKey);
        gScore.set(nKey, tentativeG);
        open.push({ r: nr, c: nc, f: tentativeG + heuristic(nr, nc) });
      }
    }
  }

  setStatus("No path found. Try removing some walls.");
  state.locked = false;
}

for (const btn of modeButtons) {
  btn.addEventListener("click", () => setMode(btn.dataset.mode));
}

runBtn.addEventListener("click", runAStar);

clearBtn.addEventListener("click", () => {
  if (state.locked) {
    return;
  }
  state.walls.clear();
  paintAll();
  setStatus("Grid cleared.");
});

randomBtn.addEventListener("click", () => {
  if (state.locked) {
    return;
  }

  state.walls.clear();
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if ((r === state.start.r && c === state.start.c) || (r === state.end.r && c === state.end.c)) {
        continue;
      }
      if (Math.random() < 0.24) {
        state.walls.add(key(r, c));
      }
    }
  }
  paintAll();
  setStatus("Random wall field generated.");
});

setupGrid();
setMode("wall");
