import { useState, useMemo } from "react";

const BALUSTER_DIAMETER = 0.75;
const CENTER_SPACING = 4;
const MAX_CLEAR_GAP = 4;
const MIN_BORDER = 1.5;
const MAX_BORDER = 3.5;
const IDEAL_BORDER = (MIN_BORDER + MAX_BORDER) / 2; // 2.5"
const DENOMINATOR_OPTIONS = [2, 4, 8, 16, 32];

function toFractionString(val) {
  const denominators = [2, 4, 8, 16, 32];
  const whole = Math.floor(val);
  const decimal = val - whole;
  if (Math.abs(decimal) < 0.0001) return `${whole}"`;
  for (const d of denominators) {
    const num = Math.round(decimal * d);
    if (Math.abs(num / d - decimal) < 0.0005) {
      const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
      const g = gcd(num, d);
      const n = num / g, den = d / g;
      return whole > 0 ? `${whole} ${n}/${den}"` : `${n}/${den}"`;
    }
  }
  return `${val.toFixed(3)}"`;
}

function inchesToFeetInches(val) {
  const ft = Math.floor(val / 12);
  const inches = val % 12;
  const inStr = toFractionString(inches);
  return ft > 0 ? `${ft}' ${inStr}` : inStr;
}

// Calculate border margin for N balusters
function borderForN(length, n) {
  const usedSpan = (n - 1) * CENTER_SPACING;
  return (length - usedSpan) / 2;
}

// Score how close a border is to the ideal (lower = better)
function balanceScore(border) {
  return Math.abs(border - IDEAL_BORDER);
}

function calcResult(length) {
  if (length < BALUSTER_DIAMETER) return { error: "Span is too short." };

  const maxN = Math.floor((length - BALUSTER_DIAMETER) / CENTER_SPACING) + 1;
  if (maxN < 1) return { error: "Span is too short for even one baluster." };

  // Gather candidates: maxN and maxN-1 (dropping one)
  const candidates = [maxN];
  if (maxN > 1) candidates.push(maxN - 1);

  // Find the best valid candidate (border within min/max)
  // If none are valid, pick the one closest to ideal
  let best = null;
  let bestScore = Infinity;
  let dropped = false;

  for (const n of candidates) {
    const border = borderForN(length, n);
    const inRange = border >= MIN_BORDER && border <= MAX_BORDER;
    const score = balanceScore(border);

    if (inRange && score < bestScore) {
      best = n;
      bestScore = score;
      dropped = n < maxN;
    }
  }

  // If no candidate was in range, fall back to whichever is closest to ideal
  if (best === null) {
    for (const n of candidates) {
      const score = balanceScore(borderForN(length, n));
      if (score < bestScore) {
        best = n;
        bestScore = score;
        dropped = n < maxN;
      }
    }
  }

  const totalBalusters = best;
  const borderDistance = borderForN(length, totalBalusters);
  const clearGap = CENTER_SPACING - BALUSTER_DIAMETER;
  const passesCode = clearGap <= MAX_CLEAR_GAP && borderDistance >= BALUSTER_DIAMETER / 2;

  // Warning flags
  const borderTooTight = borderDistance < MIN_BORDER;
  const borderTooWide = borderDistance > MAX_BORDER;

  const positions = Array.from({ length: totalBalusters }, (_, i) =>
    borderDistance + i * CENTER_SPACING
  );

  return {
    totalBalusters,
    borderDistance,
    clearGap,
    passesCode,
    positions,
    length,
    dropped,
    borderTooTight,
    borderTooWide,
    maxN,
  };
}

export default function BalusterCalculator() {
  const [entryMode, setEntryMode] = useState("fraction");
  const [decimalInput, setDecimalInput] = useState("");
  const [wholeInput, setWholeInput] = useState("");
  const [numeratorInput, setNumeratorInput] = useState("");
  const [denominatorInput, setDenominatorInput] = useState("2");

  const { parsed, inputError, hasInput } = useMemo(() => {
    if (entryMode === "decimal") {
      const value = decimalInput.trim();
      if (!value) return { parsed: NaN, inputError: "", hasInput: false };
      if (!/^\d*\.?\d*$/.test(value)) {
        return { parsed: NaN, inputError: "Use digits and a decimal point only.", hasInput: true };
      }

      const parsedValue = parseFloat(value);
      if (!isFinite(parsedValue) || parsedValue <= 0) {
        return { parsed: NaN, inputError: "Enter a decimal value greater than 0.", hasInput: true };
      }
      return { parsed: parsedValue, inputError: "", hasInput: true };
    }

    const whole = wholeInput.trim();
    const numerator = numeratorInput.trim();
    const hasFractionInput = whole !== "" || numerator !== "";
    if (!hasFractionInput) return { parsed: NaN, inputError: "", hasInput: false };

    if ((whole && !/^\d+$/.test(whole)) || (numerator && !/^\d+$/.test(numerator))) {
      return { parsed: NaN, inputError: "Whole inches and numerator must be whole numbers.", hasInput: true };
    }

    const denominator = Number(denominatorInput);
    if (!DENOMINATOR_OPTIONS.includes(denominator)) {
      return { parsed: NaN, inputError: "Invalid denominator selected.", hasInput: true };
    }

    const wholeValue = whole ? Number(whole) : 0;
    const numeratorValue = numerator ? Number(numerator) : 0;
    if (numeratorValue >= denominator && numeratorValue !== 0) {
      return { parsed: NaN, inputError: "Numerator must be less than denominator.", hasInput: true };
    }

    const parsedValue = wholeValue + numeratorValue / denominator;
    if (!isFinite(parsedValue) || parsedValue <= 0) {
      return { parsed: NaN, inputError: "Enter a value greater than 0.", hasInput: true };
    }

    return { parsed: parsedValue, inputError: "", hasInput: true };
  }, [entryMode, decimalInput, wholeInput, numeratorInput, denominatorInput]);

  const isValidInput = hasInput && !inputError && !isNaN(parsed) && parsed > 0;
  const result = useMemo(() => isValidInput ? calcResult(parsed) : null, [parsed, isValidInput]);

  const inputBorderColor = hasInput
    ? isValidInput ? "#8B6914" : "#8a3a3a"
    : "#8B6914";

  return (
    <div style={{ minHeight: "100vh", background: "#1a1208", fontFamily: "'Georgia', serif", color: "#f5e6c8", overflowX: "hidden" }}>

      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #2c1a06 0%, #3d2510 50%, #2c1a06 100%)",
        borderBottom: "3px solid #8B6914",
        padding: "32px 24px 24px",
        textAlign: "center",
        position: "relative",
        overflow: "hidden",
      }}>
        <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(139,105,20,0.04) 10px, rgba(139,105,20,0.04) 20px)" }} />
        <div style={{ fontSize: "11px", letterSpacing: "6px", color: "#8B6914", marginBottom: "8px", textTransform: "uppercase" }}>Deck & Railing</div>
        <h1 style={{ margin: 0, fontSize: "clamp(24px, 6vw, 38px)", fontWeight: "normal", color: "#f5e6c8", letterSpacing: "2px", lineHeight: 1.1 }}>
          Baluster Spacing
          <span style={{ color: "#c9941a", display: "block", fontSize: "0.65em", letterSpacing: "4px", marginTop: "4px" }}>CALCULATOR</span>
        </h1>
        <div style={{ width: "60px", height: "2px", background: "#8B6914", margin: "16px auto 0" }} />
      </div>

      <div style={{ maxWidth: "520px", margin: "0 auto", padding: "32px 20px" }}>

        {/* Specs badges */}
        <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap", marginBottom: "32px" }}>
          {[
            { label: "Baluster Ø", value: '¾"' },
            { label: "Centre–Centre", value: '4" fixed' },
            { label: "Border Range", value: '1½"–3½"' },
          ].map(s => (
            <div key={s.label} style={{ background: "rgba(139,105,20,0.15)", border: "1px solid rgba(139,105,20,0.4)", borderRadius: "6px", padding: "8px 16px", textAlign: "center", minWidth: "90px" }}>
              <div style={{ fontSize: "16px", fontWeight: "bold", color: "#c9941a" }}>{s.value}</div>
              <div style={{ fontSize: "10px", letterSpacing: "2px", color: "#8B8070", textTransform: "uppercase", marginTop: "2px" }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Input */}
        <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(139,105,20,0.3)", borderRadius: "12px", padding: "24px", marginBottom: "24px" }}>
          <label style={{ display: "block", fontSize: "11px", letterSpacing: "3px", color: "#8B6914", textTransform: "uppercase", marginBottom: "12px" }}>
            Total Rail Length (inches)
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "14px" }}>
            {[
              { id: "fraction", label: "Fraction Mode" },
              { id: "decimal", label: "Decimal Mode" },
            ].map(mode => (
              <button
                key={mode.id}
                onClick={() => setEntryMode(mode.id)}
                style={{
                  background: entryMode === mode.id ? "rgba(139,105,20,0.32)" : "rgba(139,105,20,0.1)",
                  border: `1px solid ${entryMode === mode.id ? "#8B6914" : "rgba(139,105,20,0.25)"}`,
                  borderRadius: "8px",
                  color: entryMode === mode.id ? "#f5e6c8" : "#c9941a",
                  fontSize: "12px",
                  letterSpacing: "1px",
                  padding: "10px 12px",
                  cursor: "pointer",
                  fontFamily: "'Georgia', serif",
                }}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {entryMode === "decimal" ? (
            <input
              type="text"
              inputMode="decimal"
              value={decimalInput}
              onChange={e => setDecimalInput(e.target.value)}
              placeholder='e.g. 96 or 47.75'
              style={{
                width: "100%",
                background: "rgba(0,0,0,0.4)",
                border: `2px solid ${inputBorderColor}`,
                borderRadius: "8px",
                color: "#f5e6c8",
                fontSize: "28px",
                padding: "14px 16px",
                outline: "none",
                fontFamily: "'Georgia', serif",
                boxSizing: "border-box",
                textAlign: "center",
                letterSpacing: "2px",
                transition: "border-color 0.2s",
              }}
            />
          ) : (
            <div style={{
              border: `2px solid ${inputBorderColor}`,
              borderRadius: "8px",
              padding: "12px",
              background: "rgba(0,0,0,0.35)",
            }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr auto 1fr", gap: "8px", alignItems: "center" }}>
                <input
                  type="text"
                  inputMode="numeric"
                  value={wholeInput}
                  onChange={e => setWholeInput(e.target.value)}
                  placeholder="Whole"
                  style={{
                    width: "100%",
                    background: "rgba(0,0,0,0.25)",
                    border: "1px solid rgba(139,105,20,0.35)",
                    borderRadius: "6px",
                    color: "#f5e6c8",
                    fontSize: "18px",
                    padding: "10px 8px",
                    outline: "none",
                    textAlign: "center",
                    fontFamily: "'Georgia', serif",
                    boxSizing: "border-box",
                  }}
                />
                <span style={{ color: "#8B8070", fontSize: "16px" }}>+</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={numeratorInput}
                  onChange={e => setNumeratorInput(e.target.value)}
                  placeholder="Num"
                  style={{
                    width: "100%",
                    background: "rgba(0,0,0,0.25)",
                    border: "1px solid rgba(139,105,20,0.35)",
                    borderRadius: "6px",
                    color: "#f5e6c8",
                    fontSize: "18px",
                    padding: "10px 8px",
                    outline: "none",
                    textAlign: "center",
                    fontFamily: "'Georgia', serif",
                    boxSizing: "border-box",
                  }}
                />
                <span style={{ color: "#8B8070", fontSize: "16px" }}>/</span>
                <select
                  value={denominatorInput}
                  onChange={e => setDenominatorInput(e.target.value)}
                  style={{
                    width: "100%",
                    background: "rgba(0,0,0,0.25)",
                    border: "1px solid rgba(139,105,20,0.35)",
                    borderRadius: "6px",
                    color: "#f5e6c8",
                    fontSize: "18px",
                    padding: "10px 8px",
                    outline: "none",
                    textAlign: "center",
                    fontFamily: "'Georgia', serif",
                    boxSizing: "border-box",
                  }}
                >
                  {DENOMINATOR_OPTIONS.map(d => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ textAlign: "center", marginTop: "8px", color: "#8B8070", fontSize: "11px", letterSpacing: "1px" }}>
                Whole inches + fractional inches
              </div>
            </div>
          )}

          <div style={{ textAlign: "center", marginTop: "10px", minHeight: "20px" }}>
            {hasInput && isValidInput && (
              <span style={{ color: "#8B8070", fontSize: "13px" }}>
                = <strong style={{ color: "#c9941a" }}>{parsed.toFixed(4)}"</strong>
                &nbsp;({inchesToFeetInches(parsed)})
              </span>
            )}
            {hasInput && !isValidInput && (
              <span style={{ color: "#e07070", fontSize: "12px" }}>
                ⚠ {inputError}
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center", marginTop: "14px" }}>
            {(entryMode === "fraction"
              ? [
                  { label: "33 1/2", whole: "33", numerator: "1", denominator: "2" },
                  { label: "47 3/4", whole: "47", numerator: "3", denominator: "4" },
                  { label: "96", whole: "96", numerator: "0", denominator: "2" },
                  { label: "120 1/8", whole: "120", numerator: "1", denominator: "8" },
                ]
              : [
                  { label: "33.5", decimal: "33.5" },
                  { label: "47.75", decimal: "47.75" },
                  { label: "96", decimal: "96" },
                  { label: "120.125", decimal: "120.125" },
                ]
            ).map(ex => (
              <button
                key={ex.label}
                onClick={() => {
                  if (entryMode === "fraction") {
                    setWholeInput(ex.whole);
                    setNumeratorInput(ex.numerator);
                    setDenominatorInput(ex.denominator);
                  } else {
                    setDecimalInput(ex.decimal);
                  }
                }}
                style={{
                background: "rgba(139,105,20,0.15)",
                border: "1px solid rgba(139,105,20,0.35)",
                borderRadius: "20px",
                color: "#c9941a",
                fontSize: "12px",
                padding: "4px 12px",
                cursor: "pointer",
                fontFamily: "'Georgia', serif",
              }}>
                {ex.label}"
              </button>
            ))}
          </div>
        </div>

        {/* Results */}
        {result && !result.error && (
          <div>

            {/* Dropped baluster notice */}
            {result.dropped && (
              <div style={{
                background: "rgba(70,50,10,0.4)",
                border: "1px solid #8B6914",
                borderRadius: "10px",
                padding: "12px 16px",
                marginBottom: "16px",
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
              }}>
                <span style={{ fontSize: "18px", flexShrink: 0 }}>⚖️</span>
                <div style={{ fontSize: "13px", color: "#c9941a", lineHeight: 1.5 }}>
                  <strong>Balanced layout applied</strong> — one baluster was dropped
                  ({result.maxN} → {result.totalBalusters}) to give a better border margin of{" "}
                  <strong>{toFractionString(result.borderDistance)}</strong> on each side.
                </div>
              </div>
            )}

            {/* Border warning if still outside range */}
            {(result.borderTooTight || result.borderTooWide) && (
              <div style={{
                background: "rgba(80,50,10,0.3)",
                border: "1px solid #a07020",
                borderRadius: "10px",
                padding: "12px 16px",
                marginBottom: "16px",
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
              }}>
                <span style={{ fontSize: "18px", flexShrink: 0 }}>⚠️</span>
                <div style={{ fontSize: "13px", color: "#d4a040", lineHeight: 1.5 }}>
                  {result.borderTooTight
                    ? `Border margin of ${toFractionString(result.borderDistance)} is tighter than the ideal 1½" minimum — consider adjusting your rail length slightly.`
                    : `Border margin of ${toFractionString(result.borderDistance)} is wider than the ideal 3½" maximum — consider adjusting your rail length slightly.`}
                </div>
              </div>
            )}

            {/* Code compliance */}
            <div style={{
              background: result.passesCode ? "rgba(34,85,34,0.25)" : "rgba(120,30,30,0.25)",
              border: `1px solid ${result.passesCode ? "#4a8a4a" : "#8a3a3a"}`,
              borderRadius: "10px",
              padding: "14px 20px",
              marginBottom: "20px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}>
              <span style={{ fontSize: "22px" }}>{result.passesCode ? "✅" : "⚠️"}</span>
              <div>
                <div style={{ fontWeight: "bold", color: result.passesCode ? "#7dca7d" : "#e07070", fontSize: "14px" }}>
                  {result.passesCode ? "Passes Code" : "Fails Code — Gap Too Wide"}
                </div>
                <div style={{ fontSize: "12px", color: "#8B8070", marginTop: "2px" }}>
                  Clear gap: <strong style={{ color: "#f5e6c8" }}>{toFractionString(result.clearGap)}</strong> (max 4")
                </div>
              </div>
            </div>

            {/* Key numbers */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
              {[
                { label: "Number of Balusters", value: result.totalBalusters, big: true },
                { label: "Border Margin (each side)", value: toFractionString(result.borderDistance), sub: `${result.borderDistance.toFixed(4)}"` },
                { label: "Centre-to-Centre (fixed)", value: '4"' },
                { label: "Clear Gap Between", value: toFractionString(result.clearGap), sub: `${result.clearGap.toFixed(3)}"` },
              ].map(item => (
                <div key={item.label} style={{
                  background: item.big ? "rgba(139,105,20,0.2)" : "rgba(255,255,255,0.04)",
                  border: `1px solid ${item.big ? "#8B6914" : "rgba(139,105,20,0.2)"}`,
                  borderRadius: "10px",
                  padding: "16px",
                  textAlign: "center",
                }}>
                  <div style={{ fontSize: item.big ? "40px" : "22px", fontWeight: "bold", color: item.big ? "#c9941a" : "#f5e6c8", lineHeight: 1 }}>
                    {item.value}
                  </div>
                  {item.sub && <div style={{ fontSize: "11px", color: "#8B8070", marginTop: "4px" }}>{item.sub}</div>}
                  <div style={{ fontSize: "10px", letterSpacing: "1.5px", color: "#8B8070", textTransform: "uppercase", marginTop: "6px" }}>
                    {item.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Visual diagram */}
            <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(139,105,20,0.3)", borderRadius: "12px", padding: "20px", marginBottom: "20px" }}>
              <div style={{ fontSize: "10px", letterSpacing: "3px", color: "#8B6914", textTransform: "uppercase", marginBottom: "16px", textAlign: "center" }}>
                Visual Layout
              </div>
              <div style={{ position: "relative", height: "60px", marginBottom: "8px" }}>
                <div style={{ position: "absolute", top: "28px", left: "0", right: "0", height: "4px", background: "#5a3e1b", borderRadius: "2px" }} />
                {result.positions.map((pos, i) => (
                  <div key={i} style={{
                    position: "absolute",
                    left: `${(pos / result.length) * 100}%`,
                    top: "8px",
                    transform: "translateX(-50%)",
                    width: "8px",
                    height: "44px",
                    background: "#9aadbd",
                    borderRadius: "2px",
                    border: "1px solid #c5d5e0",
                  }} />
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#8B8070" }}>
                <span>|◀ {toFractionString(result.borderDistance)} ▶|</span>
                <span>|◀ {toFractionString(result.borderDistance)} ▶|</span>
              </div>
            </div>

            {/* Position list */}
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(139,105,20,0.2)", borderRadius: "12px", padding: "20px" }}>
              <div style={{ fontSize: "10px", letterSpacing: "3px", color: "#8B6914", textTransform: "uppercase", marginBottom: "14px" }}>
                Centre Positions from Left Edge
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "8px" }}>
                {result.positions.map((pos, i) => (
                  <div key={i} style={{
                    background: "rgba(0,0,0,0.3)",
                    border: "1px solid rgba(139,105,20,0.25)",
                    borderRadius: "6px",
                    padding: "8px 10px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "6px",
                  }}>
                    <span style={{ fontSize: "10px", color: "#8B8070", flexShrink: 0 }}>#{i + 1}</span>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "13px", color: "#f5e6c8", fontWeight: "bold" }}>{toFractionString(pos)}</div>
                      <div style={{ fontSize: "10px", color: "#5a4a35" }}>{pos.toFixed(3)}"</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {result?.error && (
          <div style={{ background: "rgba(120,30,30,0.3)", border: "1px solid #8a3a3a", borderRadius: "10px", padding: "16px", color: "#e07070", textAlign: "center" }}>
            ⚠️ {result.error}
          </div>
        )}

        {!hasInput && (
          <div style={{ textAlign: "center", color: "#5a4a35", fontSize: "14px", marginTop: "8px" }}>
            Enter your rail length above to calculate
          </div>
        )}
      </div>
    </div>
  );
}
