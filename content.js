// ================== Helpers ==================
function getProblemSlug() {
  const match = window.location.pathname.match(/\/problems\/([^/n]+)\//);
  return match ? match[1] : null;
}

function getProblemTitle() {
  const h1 = document.querySelector("h1");
  return h1 ? h1.innerText.trim() : "";
}

// ================== Notification System (matches CSS) ==================
function showNotification(message, type = "info") {
  const id = "leetcoach-notification";
  let el = document.getElementById(id);

  if (!el) {
    el = document.createElement("div");
    el.id = id;
    document.body.appendChild(el);
  }

  // Reset classes
  el.className = "";
  el.textContent = message;

  // Add type class + show class
  if (type === "success") el.classList.add("lc-notification-success");
  else if (type === "error") el.classList.add("lc-notification-error");
  else if (type === "warning") el.classList.add("lc-notification-warning");
  else el.classList.add("lc-notification-info");

  // Trigger show transition
  requestAnimationFrame(() => {
    el.classList.add("lc-notification-show");
  });

  // Hide after 3 seconds
  setTimeout(() => {
    el.classList.remove("lc-notification-show");
  }, 3000);
}

// ================== Storage ==================
function loadLeetCoachStorage() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(["leetcoach"], (res) => {
      resolve(res.leetcoach || {});
    });
  });
}

function saveLeetCoachStorage(data) {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ leetcoach: data }, () => resolve());
  });
}

function getOrInitProblemData(slug, title, storage) {
  if (!storage[slug]) {
    storage[slug] = {
      slug,
      title: title || "",
      testCases: [],
      patterns: {
        difficulty: "",
        tags: [],
        notes: "",
      },
      hints: [],
      attempts: [],
    };
  } else {
    const p = storage[slug];
    if (!Array.isArray(p.testCases)) p.testCases = [];
    if (!p.patterns || typeof p.patterns !== "object") {
      p.patterns = { difficulty: "", tags: [], notes: "" };
    } else {
      if (!Array.isArray(p.patterns.tags))
        p.patterns.tags = p.patterns.tags || [];
      if (typeof p.patterns.difficulty !== "string") p.patterns.difficulty = "";
      if (typeof p.patterns.notes !== "string")
        p.patterns.notes = p.patterns.notes || "";
    }
    if (!Array.isArray(p.hints)) p.hints = [];
    if (!Array.isArray(p.attempts)) p.attempts = [];
  }
  return storage[slug];
}

// ================== Test Cases Tab ==================
function renderTestCasesTab(container, problemData, storage) {
  const cases = Array.isArray(problemData.testCases)
    ? problemData.testCases
    : [];

  container.innerHTML = `
    <div>
      <div class="lc-section">
        <div class="lc-section-header">
          <h4>Add Test Case</h4>
          <button id="lc-tc-auto" class="lc-btn-icon" title="Auto-detect from LeetCode testcase input">⚡</button>
        </div>
        <textarea
          id="lc-tc-input"
          class="lc-textarea"
          placeholder="Write or paste your test input here..."
        ></textarea>

        <div class="lc-row-inline">
          <input
            id="lc-tc-name"
            class="lc-input"
            placeholder="Name (e.g., edge case 1)"
          />
          <button id="lc-tc-save" class="lc-btn lc-btn-primary">Save</button>
        </div>
        <p class="lc-help">
          Test cases are stored locally per problem. Use “Copy” to paste into any input box on LeetCode.
        </p>
      </div>

      <div class="lc-section">
        <h4>Saved Test Cases</h4>
        ${
          cases.length === 0
            ? `
              <div class="lc-empty-state">
                <span class="lc-empty-icon">📋</span>
                <p>No test cases yet. Add one above.</p>
              </div>`
            : `
              <div class="lc-list">
                ${cases
                  .map(
                    (c, i) => `
                  <div class="lc-item">
                    <div class="lc-item-header">
                      <strong>${c.name || `Test Case ${i + 1}`}</strong>
                    </div>
                    <pre>${c.input}</pre>
                    <div class="lc-list-actions">
                      <button class="lc-btn-sm lc-btn-copy-tc" data-idx="${i}">Copy</button>
                      <button class="lc-btn-sm lc-btn-delete-tc" data-idx="${i}">Delete</button>
                    </div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
        }
      </div>
    </div>
  `;

  const slug = problemData.slug;
  const inputField = container.querySelector("#lc-tc-input");
  const nameField = container.querySelector("#lc-tc-name");
  const saveBtn = container.querySelector("#lc-tc-save");
  const autoBtn = container.querySelector("#lc-tc-auto");

  // Auto detect from LeetCode's testcase textarea (if any)
  if (autoBtn) {
    autoBtn.addEventListener("click", () => {
      // Current LeetCode often uses this data attribute for custom test case textarea
      const lcTextarea =
        document.querySelector("textarea[data-track-load='testcase_input']") ||
        document.querySelector("textarea");

      if (lcTextarea && lcTextarea.value.trim()) {
        inputField.value = lcTextarea.value.trim();
        showNotification("Test case auto-detected from page", "success");
      } else {
        showNotification("No testcase input detected on page", "warning");
      }
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener("click", async () => {
      const text = inputField.value.trim();
      const name = nameField.value.trim();

      if (!text) {
        showNotification("Please enter test input", "error");
        return;
      }

      const storageAll = await loadLeetCoachStorage();
      const problem = getOrInitProblemData(slug, problemData.title, storageAll);

      problem.testCases.push({
        name: name || `Case ${problem.testCases.length + 1}`,
        input: text,
        createdAt: Date.now(),
      });

      await saveLeetCoachStorage(storageAll);
      showNotification("Test case saved", "success");

      inputField.value = "";
      nameField.value = "";

      renderTestCasesTab(container, problem, storageAll);
    });
  }

  // Copy / delete handlers
  container.querySelectorAll(".lc-btn-copy-tc").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.getAttribute("data-idx"));
      if (!cases[idx]) return;
      try {
        await navigator.clipboard.writeText(cases[idx].input);
        showNotification("Test case copied to clipboard", "success");
      } catch {
        showNotification("Could not copy to clipboard", "error");
      }
    });
  });

  container.querySelectorAll(".lc-btn-delete-tc").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.getAttribute("data-idx"));
      const storageAll = await loadLeetCoachStorage();
      const problem = getOrInitProblemData(slug, problemData.title, storageAll);

      if (!problem.testCases[idx]) return;
      problem.testCases.splice(idx, 1);
      await saveLeetCoachStorage(storageAll);
      showNotification("Test case deleted", "info");
      renderTestCasesTab(container, problem, storageAll);
    });
  });
}

// ================== Patterns Tab (unique patterns tracker) ==================
const AVAILABLE_PATTERNS = [
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "BFS / DFS",
  "Dynamic Programming",
  "Backtracking",
  "Greedy",
  "Divide & Conquer",
  "Tree Traversal",
  "Graph",
  "Trie",
  "Union Find",
  "Heap / Priority Queue",
  "Stack",
  "Queue",
  "Hash Table",
  "Linked List",
  "Monotonic Stack/Queue",
  "Bit Manipulation",
  "Math / Number Theory",
];

function renderPatternsTab(container, problemData, storage) {
  const slug = problemData.slug;
  const patterns = problemData.patterns || {
    difficulty: "",
    tags: [],
    notes: "",
  };

  const selectedTags = new Set(patterns.tags || []);

  container.innerHTML = `
    <div>
      <div class="lc-section">
        <h4>Difficulty</h4>
        <div class="lc-difficulty-selector">
          <button class="lc-difficulty-btn ${
            patterns.difficulty === "Easy" ? "lc-difficulty-active" : ""
          }" data-difficulty="Easy">
            <span class="lc-difficulty-icon">🟢</span>
            <span>Easy</span>
          </button>
          <button class="lc-difficulty-btn ${
            patterns.difficulty === "Medium" ? "lc-difficulty-active" : ""
          }" data-difficulty="Medium">
            <span class="lc-difficulty-icon">🟡</span>
            <span>Medium</span>
          </button>
          <button class="lc-difficulty-btn ${
            patterns.difficulty === "Hard" ? "lc-difficulty-active" : ""
          }" data-difficulty="Hard">
            <span class="lc-difficulty-icon">🔴</span>
            <span>Hard</span>
          </button>
        </div>
      </div>

      <div class="lc-section">
        <h4>Patterns used</h4>
        <div class="lc-tags">
          ${AVAILABLE_PATTERNS.map((p) => {
            const active = selectedTags.has(p) ? "lc-pattern-chip-active" : "";
            return `<button class="lc-pattern-chip ${active}" data-pattern="${p}">
              ${p}
            </button>`;
          }).join("")}
        </div>
        <p class="lc-help">Mark the actual patterns you used, not just the problem tags.</p>
      </div>

      <div class="lc-section">
        <h4>Your approach notes</h4>
        <textarea
          id="lc-pattern-notes"
          class="lc-textarea"
          placeholder="Write your strategy: intuition, transitions, edge cases, mistakes..."
        >${patterns.notes || ""}</textarea>
        <button id="lc-pattern-save" class="lc-btn lc-btn-primary">Save Notes</button>
      </div>
    </div>
  `;

  // Difficulty buttons
  container.querySelectorAll(".lc-difficulty-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const diff = btn.getAttribute("data-difficulty");
      const storageAll = await loadLeetCoachStorage();
      const p = getOrInitProblemData(slug, problemData.title, storageAll);

      p.patterns.difficulty = diff;
      await saveLeetCoachStorage(storageAll);

      container
        .querySelectorAll(".lc-difficulty-btn")
        .forEach((b) => b.classList.remove("lc-difficulty-active"));
      btn.classList.add("lc-difficulty-active");

      showNotification(`Difficulty set to ${diff}`, "success");
    });
  });

  // Pattern chips
  container.querySelectorAll(".lc-pattern-chip").forEach((chip) => {
    chip.addEventListener("click", async () => {
      const pattern = chip.getAttribute("data-pattern");
      const storageAll = await loadLeetCoachStorage();
      const p = getOrInitProblemData(slug, problemData.title, storageAll);

      if (!Array.isArray(p.patterns.tags)) p.patterns.tags = [];

      const idx = p.patterns.tags.indexOf(pattern);
      if (idx >= 0) {
        p.patterns.tags.splice(idx, 1);
        chip.classList.remove("lc-pattern-chip-active");
      } else {
        p.patterns.tags.push(pattern);
        chip.classList.add("lc-pattern-chip-active");
      }

      await saveLeetCoachStorage(storageAll);
    });
  });

  // Notes save
  const notesField = container.querySelector("#lc-pattern-notes");
  const saveBtn = container.querySelector("#lc-pattern-save");

  if (saveBtn && notesField) {
    saveBtn.addEventListener("click", async () => {
      const storageAll = await loadLeetCoachStorage();
      const p = getOrInitProblemData(slug, problemData.title, storageAll);
      p.patterns.notes = notesField.value.trim();
      await saveLeetCoachStorage(storageAll);
      showNotification("Pattern notes saved", "success");
    });
  }
}

// ================== Hints Tab (unique hint ladder) ==================
const HINT_LEVELS = [
  {
    value: "idea",
    label: "Idea",
    icon: "💡",
    description: "High-level insight",
  },
  {
    value: "pattern",
    label: "Pattern",
    icon: "🧩",
    description: "Data structure / algorithm",
  },
  {
    value: "outline",
    label: "Outline",
    icon: "📐",
    description: "Step-by-step solution outline",
  },
];

function renderHintsTab(container, problemData, storage) {
  const slug = problemData.slug;
  const hints = Array.isArray(problemData.hints) ? problemData.hints : [];

  container.innerHTML = `
    <div>
      <div class="lc-section">
        <h4>Add hint for your future self</h4>
        <div class="lc-row-inline">
          <select id="lc-hint-level" class="lc-input">
            ${HINT_LEVELS.map(
              (l) => `<option value="${l.value}">${l.icon} ${l.label}</option>`
            ).join("")}
          </select>
        </div>
        <textarea
          id="lc-hint-input"
          class="lc-textarea"
          placeholder="Write a hint that helps without giving away the full solution..."
        ></textarea>
        <button id="lc-hint-save" class="lc-btn lc-btn-primary">Add Hint</button>
      </div>

      <div class="lc-section">
        <h4>Hint ladder</h4>
        ${
          hints.length === 0
            ? `
              <div class="lc-empty-state">
                <span class="lc-empty-icon">💡</span>
                <p>No hints yet. Add hints from weakest to strongest.</p>
              </div>`
            : `
              <div class="lc-list">
                ${hints
                  .map((h, i) => {
                    const levelMeta =
                      HINT_LEVELS.find((l) => l.value === h.level) ||
                      HINT_LEVELS[0];
                    return `
                    <div class="lc-hint-info">
                      <div class="lc-hint-icon">${levelMeta.icon}</div>
                      <div style="flex:1;">
                        <div class="lc-hint-header">
                          <span class="lc-hint-badge">${i + 1}</span>
                          <span>${levelMeta.label}</span>
                          <span class="lc-date">${new Date(
                            h.createdAt || Date.now()
                          ).toLocaleString()}</span>
                        </div>
                        <div class="lc-hint-text">${h.text}</div>
                      </div>
                      <button class="lc-btn-sm lc-btn-delete-hint" data-idx="${i}">Delete</button>
                    </div>
                    `;
                  })
                  .join("")}
              </div>`
        }
      </div>
    </div>
  `;

  const saveBtn = container.querySelector("#lc-hint-save");
  const inputField = container.querySelector("#lc-hint-input");
  const levelSelect = container.querySelector("#lc-hint-level");

  if (saveBtn && inputField && levelSelect) {
    saveBtn.addEventListener("click", async () => {
      const text = inputField.value.trim();
      const level = levelSelect.value;

      if (!text) {
        showNotification("Please enter a hint", "error");
        return;
      }

      const storageAll = await loadLeetCoachStorage();
      const p = getOrInitProblemData(slug, problemData.title, storageAll);

      p.hints.push({
        level,
        text,
        createdAt: Date.now(),
      });

      await saveLeetCoachStorage(storageAll);
      showNotification("Hint added", "success");

      inputField.value = "";
      renderHintsTab(container, p, storageAll);
    });
  }

  container.querySelectorAll(".lc-btn-delete-hint").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.getAttribute("data-idx"));
      const storageAll = await loadLeetCoachStorage();
      const p = getOrInitProblemData(slug, problemData.title, storageAll);

      if (!p.hints[idx]) return;
      p.hints.splice(idx, 1);
      await saveLeetCoachStorage(storageAll);
      showNotification("Hint deleted", "info");
      renderHintsTab(container, p, storageAll);
    });
  });
}

// ================== Performance Tab ==================
function tryCaptureRuntimeFromPage() {
  const text = document.body.innerText || "";
  const runtimeMatch = text.match(/Runtime\s+(\d+)\s*ms/i);
  const memoryMatch = text.match(/Memory\s+([\d.]+)\s*MB/i);

  const result = {
    runtimeMs: runtimeMatch ? Number(runtimeMatch[1]) : null,
    memoryMB: memoryMatch ? Number(memoryMatch[1]) : null,
  };

  return result;
}

function renderPerformanceTab(container, problemData, storage) {
  const slug = problemData.slug;
  const attempts = Array.isArray(problemData.attempts)
    ? problemData.attempts
    : [];

  const total = attempts.length;
  const solved = attempts.filter((a) => a.status === "Solved").length;
  const avgTime =
    total > 0
      ? Math.round(
          attempts.reduce((sum, a) => sum + (a.timeSpent || 0), 0) / total
        )
      : 0;
  const bestRuntime =
    attempts.length > 0 && attempts.some((a) => a.runtimeMs != null)
      ? Math.min(
          ...attempts.filter((a) => a.runtimeMs != null).map((a) => a.runtimeMs)
        )
      : null;

  container.innerHTML = `
    <div>
      <div class="lc-section">
        <h4>Quick stats</h4>
        <div class="lc-stats-grid">
          <div class="lc-stat-card">
            <div class="lc-stat-value">${total}</div>
            <div class="lc-stat-label">Total Attempts</div>
          </div>
          <div class="lc-stat-card">
            <div class="lc-stat-value">${solved}</div>
            <div class="lc-stat-label">Solved</div>
          </div>
          <div class="lc-stat-card">
            <div class="lc-stat-value">${avgTime}m</div>
            <div class="lc-stat-label">Avg Time</div>
          </div>
          <div class="lc-stat-card">
            <div class="lc-stat-value">${
              bestRuntime != null ? bestRuntime + "ms" : "N/A"
            }</div>
            <div class="lc-stat-label">Best Runtime</div>
          </div>
        </div>
      </div>

      <div class="lc-section">
        <div class="lc-section-header">
          <h4>Log attempt</h4>
          <button id="lc-perf-auto" class="lc-btn-icon" title="Try to capture runtime & memory from page">⚡</button>
        </div>
        <div class="lc-row-inline">
          <select id="lc-perf-status" class="lc-input">
            <option value="Solved">✅ Solved</option>
            <option value="Attempted">⏱️ Attempted</option>
            <option value="Stuck">❌ Stuck</option>
          </select>
          <input
            id="lc-perf-time"
            class="lc-input"
            type="number"
            placeholder="Time (min)"
          />
        </div>
        <div class="lc-row-inline">
          <input
            id="lc-perf-runtime"
            class="lc-input"
            type="number"
            placeholder="Runtime (ms)"
          />
          <input
            id="lc-perf-memory"
            class="lc-input"
            type="number"
            placeholder="Memory (MB)"
          />
        </div>
        <button id="lc-perf-save" class="lc-btn lc-btn-primary">Log Attempt</button>
        <p class="lc-help">
          Use “⚡” after a submission to auto-fill runtime / memory (best effort). Then save.
        </p>
      </div>

      <div class="lc-section">
        <button class="lc-collapse-toggle" data-target="lc-attempts-content">
          <span class="lc-collapse-icon">▼</span>
          Attempt history
        </button>
        <div id="lc-attempts-content" class="lc-collapse-content">
          ${
            attempts.length === 0
              ? `
                <div class="lc-empty-state">
                  <span class="lc-empty-icon">📊</span>
                  <p>No attempts logged yet.</p>
                </div>`
              : `
                <div class="lc-table-wrapper">
                  <table class="lc-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Time</th>
                        <th>Runtime</th>
                        <th>Memory</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${attempts
                        .map((a) => {
                          const d = new Date(
                            a.createdAt || a.date || Date.now()
                          );
                          return `
                            <tr>
                              <td><span class="lc-date">${d.toLocaleString()}</span></td>
                              <td>${a.status}</td>
                              <td>${a.timeSpent || "-"}m</td>
                              <td>${
                                a.runtimeMs != null ? a.runtimeMs + " ms" : "-"
                              }</td>
                              <td>${
                                a.memoryMB != null ? a.memoryMB + " MB" : "-"
                              }</td>
                            </tr>
                          `;
                        })
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      </div>
    </div>
  `;

  const autoBtn = container.querySelector("#lc-perf-auto");
  const statusField = container.querySelector("#lc-perf-status");
  const timeField = container.querySelector("#lc-perf-time");
  const runtimeField = container.querySelector("#lc-perf-runtime");
  const memoryField = container.querySelector("#lc-perf-memory");
  const saveBtn = container.querySelector("#lc-perf-save");
  const collapseToggle = container.querySelector(".lc-collapse-toggle");
  const collapseContent = container.querySelector("#lc-attempts-content");
  const collapseIcon = container.querySelector(".lc-collapse-icon");

  if (autoBtn && runtimeField && memoryField) {
    autoBtn.addEventListener("click", () => {
      const { runtimeMs, memoryMB } = tryCaptureRuntimeFromPage();
      if (runtimeMs == null && memoryMB == null) {
        showNotification(
          "Could not detect runtime/memory. Submit a solution first.",
          "warning"
        );
      } else {
        if (runtimeMs != null) runtimeField.value = runtimeMs;
        if (memoryMB != null) memoryField.value = memoryMB;
        showNotification("Captured from page", "success");
      }
    });
  }

  if (collapseToggle && collapseContent && collapseIcon) {
    collapseToggle.addEventListener("click", () => {
      const isHidden = collapseContent.style.display === "none";
      collapseContent.style.display = isHidden ? "block" : "none";
      collapseIcon.textContent = isHidden ? "▲" : "▼";
    });
    // default open
    collapseContent.style.display = "block";
  }

  if (saveBtn && statusField && timeField) {
    saveBtn.addEventListener("click", async () => {
      const status = statusField.value || "Attempted";
      const timeSpent = Number(timeField.value) || 0;
      const runtimeMs = runtimeField.value ? Number(runtimeField.value) : null;
      const memoryMB = memoryField.value ? Number(memoryField.value) : null;

      const storageAll = await loadLeetCoachStorage();
      const p = getOrInitProblemData(slug, problemData.title, storageAll);

      p.attempts.push({
        status,
        timeSpent,
        runtimeMs,
        memoryMB,
        createdAt: Date.now(),
      });

      await saveLeetCoachStorage(storageAll);
      showNotification("Attempt logged", "success");
      renderPerformanceTab(container, p, storageAll);
    });
  }
}

// ================== Launcher & Panel ==================
function createLauncher() {
  if (document.querySelector(".lc-launcher")) return;

  const launcher = document.createElement("div");
  launcher.id = "lc-launcher";
  launcher.className = "lc-launcher";
  launcher.textContent = "🎓";
  launcher.title = "Open LeetCoach";

  launcher.addEventListener("click", () => {
    togglePanel();
  });

  document.body.appendChild(launcher);
}

async function togglePanel() {
  const existing = document.getElementById("leetcoach-panel");
  if (existing) {
    existing.style.display =
      existing.style.display === "none" ? "flex" : "none";
    return;
  }

  const slug = getProblemSlug();
  if (!slug) return;

  const title = getProblemTitle();
  const storageAll = await loadLeetCoachStorage();
  const problemData = getOrInitProblemData(slug, title, storageAll);

  const panel = document.createElement("div");
  panel.id = "leetcoach-panel";
  panel.className = "lc-coach-panel";
  panel.style.display = "flex";

  panel.innerHTML = `
    <div class="lc-header">
      <h3>LeetCoach</h3>
      <button id="lc-minimize" class="lc-btn-sm">−</button>
    </div>
    <div class="lc-body">
      <div class="lc-tabs">
        <button class="lc-tab lc-tab-active" data-tab="testcases">Test Cases</button>
        <button class="lc-tab" data-tab="patterns">Patterns</button>
        <button class="lc-tab" data-tab="hints">Hints</button>
        <button class="lc-tab" data-tab="performance">Performance</button>
      </div>
      <div id="lc-content" class="lc-content"></div>
    </div>
  `;

  document.body.appendChild(panel);

  const content = panel.querySelector("#lc-content");

  // Initial tab
  renderTestCasesTab(content, problemData, storageAll);

  // Tab switching
  panel.querySelectorAll(".lc-tab").forEach((tab) => {
    tab.addEventListener("click", async () => {
      panel
        .querySelectorAll(".lc-tab")
        .forEach((t) => t.classList.remove("lc-tab-active"));
      tab.classList.add("lc-tab-active");

      const tabName = tab.getAttribute("data-tab");
      const storageRefreshed = await loadLeetCoachStorage();
      const p = getOrInitProblemData(slug, title, storageRefreshed);

      if (tabName === "testcases") {
        renderTestCasesTab(content, p, storageRefreshed);
      } else if (tabName === "patterns") {
        renderPatternsTab(content, p, storageRefreshed);
      } else if (tabName === "hints") {
        renderHintsTab(content, p, storageRefreshed);
      } else if (tabName === "performance") {
        renderPerformanceTab(content, p, storageRefreshed);
      }
    });
  });

  // Minimize / expand panel body
  const minimizeBtn = panel.querySelector("#lc-minimize");
  const body = panel.querySelector(".lc-body");
  if (minimizeBtn && body) {
    minimizeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const collapsed = body.classList.toggle("lc-body-collapsed");
      body.style.display = collapsed ? "none" : "block";
      minimizeBtn.textContent = collapsed ? "+" : "−";
    });
  }

  // Make panel draggable via header
  const header = panel.querySelector(".lc-header");
  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;

  header.addEventListener("mousedown", (e) => {
    if (e.target.tagName === "BUTTON") return;
    isDragging = true;
    const rect = panel.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    panel.style.transition = "none";
    e.preventDefault();
  });

  document.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    const x = e.clientX - offsetX;
    const y = e.clientY - offsetY;
    panel.style.left = `${x}px`;
    panel.style.top = `${y}px`;
    panel.style.right = "auto";
    panel.style.bottom = "auto";
  });

  document.addEventListener("mouseup", () => {
    isDragging = false;
  });
}

// ================== Init ==================
if (window.location.pathname.includes("/problems/")) {
  window.addEventListener("load", () => {
    setTimeout(() => {
      createLauncher();
    }, 1000);
  });
}
