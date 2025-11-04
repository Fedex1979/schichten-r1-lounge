import React, { useState, useEffect } from "react";

// OfficeShiftScheduler.jsx — Büro & IT-Lounge (JS, ohne TypeScript)
// - 5 Kollegen: Klaus, Matthias, Federico, Ioannis, Uwe
// - Büro-Dienst = Name sichtbar in der Zelle (mit „Büro R1“)
// - IT-Lounge = nur Farbe als oberer Balken (ohne Text)
// - Matthias fix am Dienstag/Donnerstag für Büro
// - Wochen werden immer vollständig angezeigt (Tage des Vor-/Folgemonats füllen die Wochen)
// - Persistenz in localStorage, CSV-Export, Auto-Zuweisung

const COLLEAGUES = ["Klaus", "Matthias", "Federico", "Ioannis", "Uwe"];

const COLORS = {
  Klaus: "#1e90ff",
  Matthias: "#2e7d32",
  Federico: "#f57c00",
  Ioannis: "#f2c94c",
  Uwe: "#8e44ad",
};

// 0=So,1=Mo,...,6=Sa
const DEFAULT_BY_WEEKDAY = {
  1: "Klaus",     // Montag
  2: "Matthias",  // Dienstag
  3: "Federico",  // Mittwoch
  4: "Matthias",  // Donnerstag
  5: "Uwe",       // Freitag
};

function startOfMonth(year, month) {
  return new Date(year, month, 1);
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function formatDateKey(d) {
  // YYYY-MM-DD (UTC-sicher)
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
    .toISOString()
    .slice(0, 10);
}

function withAlpha(hex, alpha) {
  if (!hex) return `rgba(0,0,0,${alpha})`;
  const clean = hex.replace('#', '');
  let r, g, b;
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (clean.length === 6) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else {
    return `rgba(0,0,0,${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// pure helper for tests/auto-assign
function computeAutoAssignments(days, order) {
  const result = {};
  let idx = 0;
  for (const d of days) {
    const wk = d.getDay();
    const key = formatDateKey(d);
    if (wk === 0 || wk === 6) continue; // skip weekend
    if (wk === 2 || wk === 4) { // Tue/Thu fixed Matthias
      result[key] = "Matthias";
      continue;
    }
    result[key] = order[idx % order.length];
    idx++;
  }
  return result;
}

export default function OfficeShiftScheduler({ initialYear = 2025, initialMonth = 10 }) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth); // 0=Jan
  const [assignments, setAssignments] = useState(() => {
    try {
      const raw = localStorage.getItem("office_shifts_assignments_v3");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [lounge, setLounge] = useState(() => {
    try {
      const raw = localStorage.getItem("office_shifts_lounge_v3");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [selectedDate, setSelectedDate] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Secret key "E" toggles edit mode (cleanup returns a function — no JSX here)
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'e' || e.key === 'E') {
        setEditMode((m) => !m);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    localStorage.setItem("office_shifts_assignments_v3", JSON.stringify(assignments));
  }, [assignments]);

  useEffect(() => {
    localStorage.setItem("office_shifts_lounge_v3", JSON.stringify(lounge));
  }, [lounge]);

  useEffect(() => {
    applyWeeklyDefaultsAndMatthiasFixed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  function applyWeeklyDefaultsAndMatthiasFixed() {
    const total = daysInMonth(year, month);
    const next = { ...assignments };
    for (let d = 1; d <= total; d++) {
      const dt = new Date(year, month, d);
      const wk = dt.getDay();
      const key = formatDateKey(dt);
      if (!next[key] && DEFAULT_BY_WEEKDAY[wk]) {
        next[key] = DEFAULT_BY_WEEKDAY[wk];
      }
      if (wk === 2 || wk === 4) {
        next[key] = "Matthias";
      }
    }
    setAssignments(next);
  }

  function daysArrayForMonth() {
    const total = daysInMonth(year, month);
    const days = [];
    for (let d = 1; d <= total; d++) days.push(new Date(year, month, d));
    return days;
  }

  function autoAssignOffice() {
    const days = daysArrayForMonth();
    const auto = computeAutoAssignments(days, COLLEAGUES);
    setAssignments(auto);
  }

  function openAssignModal(date) {
    setSelectedDate(date);
    setShowModal(true);
  }

  // Büro
  function setAssignment(date, person) {
    const key = formatDateKey(date);
    setAssignments((prev) => ({ ...prev, [key]: person }));
  }
  function clearAssignment(date) {
    const key = formatDateKey(date);
    setAssignments((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  // IT-Lounge
  function setLoungePerson(date, person) {
    const key = formatDateKey(date);
    setLounge((prev) => ({ ...prev, [key]: person }));
  }
  function clearLounge(date) {
    const key = formatDateKey(date);
    setLounge((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  function prevMonth() {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else setMonth((m) => m - 1);
  }
  function nextMonth() {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else setMonth((m) => m + 1);
  }

  function buildCSV(rows) {
    return rows
      .map((r) => r.map((v) => `"${String(v).replace(/\"/g, '""')}"`).join(","))
      .join("\n");
  }

  function exportCSV() {
    const days = daysArrayForMonth();
    const rows = [
      ["Datum", "Büro (Name)", "IT-Lounge (Kollege)", ...COLLEAGUES],
      ...days.map((dt) => {
        const key = formatDateKey(dt);
        const office = assignments[key] || "";
        const l = lounge[key] || "";
        const row = [key, office, l];
        for (const c of COLLEAGUES) row.push(office === c ? "X" : "");
        return row;
      }),
    ];
    const csv = buildCSV(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dienstplan-${year}-${String(month + 1).padStart(2, "0")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function renderWeekdayHeader() {
    const labels = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    return (
      <div className="grid grid-cols-7 gap-1 text-sm">
        {labels.map((l) => (
          <div key={l} className="text-center font-medium py-1">
            {l}
          </div>
        ))}
      </div>
    );
  }

  function renderCalendarGrid() {
    const first = startOfMonth(year, month);
    const offset = first.getDay(); // 0=So
    const total = daysInMonth(year, month);
    const cells = [];

    // leading days from previous month (same style, no edit)
    for (let i = 0; i < offset; i++) {
      const prevDate = new Date(year, month, 1 - (offset - i));
      const d = prevDate.getDate();
      const key = formatDateKey(prevDate);
      cells.push(
        <div key={`prev-${key}`} className="p-2 min-h-[100px] text-xs">
          <div className="opacity-70">{d}</div>
        </div>
      );
    }

    // days of current month
    for (let d = 1; d <= total; d++) {
      const dt = new Date(year, month, d);
      const key = formatDateKey(dt);
      const officePerson = assignments[key];
      const loungePerson = lounge[key];
      const wk = dt.getDay();
      const isMatthiasFixed = wk === 2 || wk === 4;

      const officeColor = officePerson ? COLORS[officePerson] : undefined;
      const cellStyle = {};
      if (officeColor) {
        cellStyle.backgroundColor = withAlpha(officeColor, 0.10);
        cellStyle.border = `1px solid ${withAlpha(officeColor, 0.35)}`;
      }

      cells.push(
        <div
          key={key}
          style={cellStyle}
          className="relative rounded-xl p-2 min-h-[100px] cursor-pointer hover:shadow-sm flex flex-col justify-between transition-shadow"
          onClick={() => { if (!editMode) return; openAssignModal(dt); }}
        >
          {loungePerson && (
            <div
              className="absolute left-0 right-0 top-0 h-3 rounded-t-xl"
              style={{ backgroundColor: COLORS[loungePerson] }}
              title={`IT-Lounge: ${loungePerson}`}
            />
          )}

          <div className="text-xs opacity-70">{d}</div>

          <div className="mt-2 space-y-1">
            {officePerson ? (
              <div
                className="text-sm font-semibold text-ellipsis overflow-hidden whitespace-nowrap"
                title={`Büro: ${officePerson} Büro R1`}
              >
                {officePerson} Büro R1
              </div>
            ) : (
              <div className="text-xs italic opacity-60">— frei —</div>
            )}
          </div>

          {isMatthiasFixed && (
            <div className="absolute top-2 right-2 text-[10px] px-1 py-[2px] rounded bg-indigo-100 text-indigo-800">Mat</div>
          )}
        </div>
      );
    }

    // trailing days from next month (same style, no edit)
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const nextDate = new Date(year, month + 1, nextDay);
      const d = nextDate.getDate();
      const key = formatDateKey(nextDate);
      cells.push(
        <div key={`next-${key}`} className="p-2 min-h-[100px] text-xs">
          <div className="opacity-70">{d}</div>
        </div>
      );
      nextDay++;
    }

    return <div className="grid grid-cols-7 gap-2">{cells}</div>;
  }

  const monthLabel = new Date(year, month, 1).toLocaleString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="max-w-5xl mx-auto p-4">
      {/* Admin-Badge sichtbar nur im Edit-Modus */}
      {editMode && (
        <div className="fixed top-3 right-3 z-50 bg-green-600 text-white text-sm px-2 py-1 rounded-lg shadow flex items-center gap-1">
          <span>🔓</span> Admin
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Dienstplan — Büro & IT-Lounge</h1>
          <div className="text-sm text-gray-600">Kollegen: {COLLEAGUES.join(", ")}</div>
        </div>

        <div className="space-x-2">
          <button className="px-3 py-2 rounded bg-gray-100 hover:bg-gray-200" onClick={prevMonth}>← Vormonat</button>
          <button className="px-3 py-2 rounded bg-gray-100 hover:bg-gray-200" onClick={nextMonth}>Nächster Monat →</button>
        </div>
      </div>

      {/* Legende Farben für IT-Lounge */}
      <div className="bg-white p-4 rounded shadow-sm mb-4">
        <div className="font-semibold mb-2">Farben der Kollegen für die IT-Lounge</div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {COLLEAGUES.map((c) => (
            <div key={c} className="flex items-center gap-2">
              <span className="inline-block w-4 h-4 rounded" style={{ backgroundColor: COLORS[c] }} />
              <span className="text-sm">{c}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-4 rounded shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="text-lg font-semibold">{monthLabel}</div>
          <div className="flex items-center gap-2">
            {editMode && (
              <>
                <button className="px-3 py-2 rounded bg-green-600 text-white mr-2" onClick={autoAssignOffice}>Auto-Zuweisen</button>
                <button className="px-3 py-2 rounded bg-blue-600 text-white" onClick={exportCSV}>CSV exportieren</button>
                <button
                  className="px-3 py-2 rounded bg-gray-200"
                  onClick={() => {
                    const total = daysInMonth(year, month);
                    const reset = { ...assignments };
                    for (let d = 1; d <= total; d++) {
                      const dt = new Date(year, month, d);
                      const wk = dt.getDay();
                      const key = formatDateKey(dt);
                      if (DEFAULT_BY_WEEKDAY[wk]) reset[key] = DEFAULT_BY_WEEKDAY[wk];
                      if (wk === 2 || wk === 4) reset[key] = "Matthias";
                    }
                    setAssignments(reset);
                  }}
                >
                  Büro-Plan zurücksetzen
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mb-2">{renderWeekdayHeader()}</div>
        {renderCalendarGrid()}

        <div className="mt-4 text-sm text-gray-600 space-y-1">
          <div>• Klick auf einen Tag, um Büro (Name) und IT-Lounge (Farbe) zu bearbeiten.</div>
          <div>• Dienstag und Donnerstag ist Büro fest für Matthias reserviert.</div>
        </div>
      </div>

      {/* Modal */}
      {showModal && selectedDate && (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowModal(false)} />
          <div className="relative bg-white rounded-lg p-4 w-[420px] shadow-lg">
            <div className="flex justify-between items-center mb-3">
              <div>
                <div className="text-sm text-gray-500">Tag bearbeiten</div>
                <div className="font-semibold">{selectedDate.toDateString()}</div>
              </div>
              <button className="text-gray-500" onClick={() => setShowModal(false)}>✕</button>
            </div>

            {/* Büro */}
            <div className="mb-4">
              <div className="text-sm font-semibold mb-2">Büro (Name)</div>
              <div className="grid grid-cols-1 gap-2">
                {COLLEAGUES.map((c) => {
                  const wk = selectedDate.getDay();
                  const disabled = c !== "Matthias" && (wk === 2 || wk === 4);
                  const isMatDay = c === "Matthias" && (wk === 2 || wk === 4);
                  return (
                    <button
                      key={c}
                      className={`w-full text-left px-3 py-2 rounded border flex items-center gap-2 ${
                        disabled && !isMatDay ? "opacity-60 cursor-not-allowed bg-gray-50" : "hover:bg-gray-50"
                      }`}
                      onClick={() => {
                        if (disabled && !isMatDay) return;
                        setAssignment(selectedDate, c);
                      }}
                    >
                      <span className="inline-block w-4 h-4 rounded" style={{ backgroundColor: withAlpha(COLORS[c], 0.9) }} />
                      {c} {isMatDay && <span className="text-xs text-gray-500">(fix)</span>}
                    </button>
                  );
                })}

                <button className="w-full text-left px-3 py-2 rounded border hover:bg-red-50 text-red-700" onClick={() => clearAssignment(selectedDate)}>
                  Büro löschen
                </button>
              </div>
            </div>

            {/* IT-Lounge */}
            <div>
              <div className="text-sm font-semibold mb-2">IT-Lounge (nur Farbe)</div>
              <div className="grid grid-cols-2 gap-2">
                {COLLEAGUES.map((c) => (
                  <button
                    key={c}
                    className="w-full text-left px-3 py-2 rounded border hover:bg-gray-50 flex items-center gap-2"
                    onClick={() => setLoungePerson(selectedDate, c)}
                    title={`IT-Lounge: ${c}`}
                  >
                    <span className="inline-block w-4 h-4 rounded" style={{ backgroundColor: COLORS[c] }} />
                    <span className="text-sm">{c}</span>
                  </button>
                ))}
                <button className="w-full text-left px-3 py-2 rounded border hover:bg-red-50 text-red-700 col-span-2" onClick={() => clearLounge(selectedDate)}>
                  IT-Lounge löschen
                </button>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button className="px-3 py-2 rounded bg-blue-600 text-white" onClick={() => setShowModal(false)}>
                Fertig
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ===== einfache Dev-Tests (Konsole) =====
(function runDevTests() {
  try {
    // withAlpha tests
    console.assert(withAlpha('#000', 0.5) === 'rgba(0, 0, 0, 0.5)', 'withAlpha #000');
    console.assert(withAlpha('#fff', 1) === 'rgba(255, 255, 255, 1)', 'withAlpha #fff');
    console.assert(withAlpha('#1e90ff', 0.1) === 'rgba(30, 144, 255, 0.1)', 'withAlpha #1e90ff');

    // computeAutoAssignments tests
    const testDays = [new Date(2025, 10, 3), new Date(2025, 10, 4), new Date(2025, 10, 5), new Date(2025, 10, 6)];
    const auto = computeAutoAssignments(testDays, COLLEAGUES);
    console.assert(auto['2025-11-03'] === COLLEAGUES[0], 'AutoAssign Montag erster Kollege');
    console.assert(auto['2025-11-04'] === 'Matthias', 'AutoAssign Dienstag Matthias');
    console.assert(auto['2025-11-06'] === 'Matthias', 'AutoAssign Donnerstag Matthias');

    // buildCSV tests
    const rows = [
      ['Datum', 'Büro (Name)', 'IT-Lounge (Kollege)', ...COLLEAGUES],
      ['2025-11-01', 'Klaus', 'Ioannis', 'X', '', '', '', ''],
      ['2025-11-02', 'He said "Hi"', '', '', '', '', '', ''],
    ];
    const built = rows.map(r => r.map(v => `"${String(v).replace(/\"/g, '""')}"`).join(",")).join("\n");
    console.assert(typeof built === 'string' && built.includes('2025-11-01'), 'CSV build string');
    console.assert(built.split("\n").length === rows.length, 'CSV Zeilenanzahl korrekt');
    console.assert(built.includes('He said ""Hi""'), 'CSV quotes escaped');
  } catch (e) {
    console.warn('Dev-Tests Warnung:', e);
  }
})();
