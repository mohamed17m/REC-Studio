import { useState } from 'react';
import {
  DURATION_PRESETS,
  addHoursToTimeInput,
  computeDurationHours,
  formatDurationArabic,
  formatHours,
  getCairoNowTimeInput,
} from './bookingUtils';

/**
 * Shared time / fractional-duration selector supporting 0.25h, 0.5h, 0.75h, and custom hours
 * alongside standard start/end time pickers.
 */
export default function DurationTimeSelector({
  startTime = '',
  endTime = '',
  onChangeTimes,
  mode: controlledMode,
  onChangeMode,
  customHours: controlledHours,
  onChangeCustomHours,
  startLabel = '⏰ وقت البداية',
  endLabel = '⏱️ وقت النهاية',
  showDurationModeToggle = true,
  allowPresets = true,
}) {
  const [internalMode, setInternalMode] = useState('time_range');
  const [internalHours, setInternalHours] = useState(() => {
    const d = computeDurationHours(startTime, endTime);
    return d > 0 ? formatHours(d) : '';
  });

  const mode = controlledMode ?? internalMode;
  const setMode = (nextMode) => {
    if (onChangeMode) onChangeMode(nextMode);
    else setInternalMode(nextMode);
  };

  const computedHours = computeDurationHours(startTime, endTime);
  const hoursValue = controlledHours !== undefined ? controlledHours : (internalHours || (computedHours > 0 ? formatHours(computedHours) : ''));

  const setHoursValue = (val) => {
    if (onChangeCustomHours) onChangeCustomHours(val);
    else setInternalHours(val);
  };

  const applyPreset = (presetHours) => {
    const baseStart = startTime || getCairoNowTimeInput();
    const nextEnd = addHoursToTimeInput(baseStart, presetHours);
    setHoursValue(formatHours(presetHours));
    onChangeTimes(baseStart, nextEnd);
  };

  const handleStartChange = (nextStart) => {
    if (mode === 'hours') {
      const h = Number(hoursValue);
      const nextEnd = nextStart && h > 0 ? addHoursToTimeInput(nextStart, h) : endTime;
      onChangeTimes(nextStart, nextEnd);
      return;
    }
    onChangeTimes(nextStart, endTime);
  };

  const handleEndChange = (nextEnd) => {
    const nextDur = computeDurationHours(startTime, nextEnd);
    if (nextDur > 0) setHoursValue(formatHours(nextDur));
    onChangeTimes(startTime, nextEnd);
  };

  const handleHoursInput = (rawVal) => {
    setHoursValue(rawVal);
    const h = Number(rawVal);
    if (h > 0) {
      const baseStart = startTime || getCairoNowTimeInput();
      const nextEnd = addHoursToTimeInput(baseStart, h);
      onChangeTimes(baseStart, nextEnd);
    }
  };

  const activeHours = mode === 'hours' ? Number(hoursValue || 0) : computedHours;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
      {showDurationModeToggle && (
        <div className="payment-mode-pills">
          <button
            type="button"
            className={`payment-mode-pill ${mode === 'time_range' ? 'active' : ''}`}
            onClick={() => setMode('time_range')}
          >
            ⏱️ من ساعة إلى ساعة
          </button>
          <button
            type="button"
            className={`payment-mode-pill ${mode === 'hours' ? 'active' : ''}`}
            onClick={() => {
              if (computedHours > 0) setHoursValue(formatHours(computedHours));
              setMode('hours');
            }}
          >
            🔢 بالمدة (ربع / نص / ساعات)
          </button>
        </div>
      )}

      {mode === 'time_range' ? (
        <div className="form-row">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">{startLabel}</label>
            <input
              type="time"
              className="form-input"
              value={startTime}
              onChange={(e) => handleStartChange(e.target.value)}
              dir="ltr"
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">{endLabel}</label>
            <input
              type="time"
              className="form-input"
              value={endTime}
              onChange={(e) => handleEndChange(e.target.value)}
              dir="ltr"
            />
          </div>
        </div>
      ) : (
        <div className="form-row">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">{startLabel}</label>
            <input
              type="time"
              className="form-input"
              value={startTime}
              onChange={(e) => handleStartChange(e.target.value)}
              dir="ltr"
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">⏱️ المدة بالساعات</label>
            <input
              type="number"
              step="0.25"
              min="0.25"
              className="form-input"
              placeholder="0.25 / 0.5 / 0.75 / 1"
              value={hoursValue}
              onChange={(e) => handleHoursInput(e.target.value)}
              dir="ltr"
            />
          </div>
        </div>
      )}

      {allowPresets && (
        <div className="duration-presets-row">
          {DURATION_PRESETS.map((preset) => {
            const isSelected = activeHours > 0 && Math.abs(activeHours - preset.hours) < 0.01;
            return (
              <button
                key={preset.hours}
                type="button"
                className={`duration-preset-chip ${isSelected ? 'active' : ''}`}
                onClick={() => applyPreset(preset.hours)}
              >
                <span>{preset.label}</span>
                <span className="duration-preset-hours" dir="ltr">({preset.hours} س)</span>
              </button>
            );
          })}
        </div>
      )}

      {activeHours > 0 && (
        <div className="duration-live-badge">
          <span>⏱️ المدة المحتسبة:</span>
          <strong>{formatDurationArabic(activeHours)}</strong>
          {startTime && endTime && (
            <span dir="ltr" style={{ marginRight: 'auto', opacity: 0.85, fontSize: '12px' }}>
              {startTime} → {endTime}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
