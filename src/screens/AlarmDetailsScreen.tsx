import { useCallback, useEffect, useState } from "react";
import {
  ackAlarm,
  clearAlarm,
  fetchAlarmEvents,
  fetchAlarmOne,
  type AlarmEventRow,
  type AlarmRow,
} from "../api/alarms";
import { formatTs } from "../utils/format";

type Props = {
  alarmId: string;
  onBack: () => void;
};

function severityClass(severity?: string) {
  const s = (severity || "").toLowerCase();
  if (s === "critical") return "severity-critical";
  if (s === "major") return "severity-major";
  if (s === "minor") return "severity-minor";
  return "severity-default";
}

function prettyValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function eventLabel(type?: string): string {
  const t = String(type || "").toUpperCase();
  if (t === "CREATED") return "Created";
  if (t === "ESCALATED") return "Escalated";
  if (t === "ACKNOWLEDGED") return "Acknowledged";
  if (t === "CLEARED") return "Cleared";
  if (t === "ASSIGNED") return "Assigned";
  if (t === "COMMENT") return "Comment";
  return t || "Event";
}

export function AlarmDetailsScreen({ alarmId, onBack }: Props) {
  const [alarm, setAlarm] = useState<AlarmRow | null>(null);
  const [events, setEvents] = useState<AlarmEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [one, ev] = await Promise.all([
        fetchAlarmOne(alarmId),
        fetchAlarmEvents(alarmId).catch(() => [] as AlarmEventRow[]),
      ]);
      setAlarm(one);
      setEvents(ev);
    } catch (err) {
      if ((err as { isUnauthorized?: boolean })?.isUnauthorized) return;
      setError(
        err instanceof Error ? err.message : "Failed to load alarm details"
      );
    } finally {
      setLoading(false);
    }
  }, [alarmId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  async function onAck() {
    setBusy(true);
    try {
      await ackAlarm(alarmId);
      await load();
    } catch {
      setError("Ack failed");
    } finally {
      setBusy(false);
    }
  }

  async function onClear() {
    setBusy(true);
    try {
      await clearAlarm(alarmId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Clear failed");
    } finally {
      setBusy(false);
    }
  }

  const title =
    alarm?.rule_name || alarm?.triggerKey || alarm?.alarm_id || "Alarm";

  return (
    <div className="detail-screen">
      <header className="detail-header">
        <button type="button" className="btn small secondary" onClick={onBack}>
          Back
        </button>
        <div className="detail-title-wrap">
          <h2 className="detail-title">{title}</h2>
          <p className="detail-meta muted small">{alarmId}</p>
        </div>
      </header>

      <div className="tab-screen">
        {loading ? <p className="muted center">Loading…</p> : null}
        {error ? <p className="error center">{error}</p> : null}

        {!loading && alarm ? (
          <>
            <div className="card alarm-card">
              <div className="card-row">
                <span className={`badge ${severityClass(alarm.severity)}`}>
                  {alarm.severity || "alarm"}
                </span>
                <span className="card-meta">{alarm.status || "—"}</span>
              </div>
              <p className="card-title">{title}</p>
              <p className="card-meta">
                Device: {alarm.device_name || alarm.device_id || "—"}
              </p>
              {alarm.triggerKey ? (
                <p className="card-meta">Key: {alarm.triggerKey}</p>
              ) : null}
              {alarm.triggerValue !== undefined &&
              alarm.triggerValue !== null ? (
                <p className="card-value">
                  Value: {prettyValue(alarm.triggerValue)}
                </p>
              ) : null}
              <p className="card-meta">Started: {formatTs(alarm.startTs)}</p>
              <p className="card-meta">Updated: {formatTs(alarm.updatedTs)}</p>
              <p className="card-meta">
                Acknowledged: {alarm.acknowledged ? "Yes" : "No"}
              </p>
              <div className="card-actions">
                {!alarm.acknowledged ? (
                  <button
                    type="button"
                    className="btn small"
                    disabled={busy}
                    onClick={() => void onAck()}
                  >
                    Acknowledge
                  </button>
                ) : (
                  <span className="badge acked">Acked</span>
                )}
                <button
                  type="button"
                  className="btn small secondary"
                  disabled={busy}
                  onClick={() => void onClear()}
                >
                  Clear
                </button>
              </div>
            </div>

            <h3 className="section-heading">Activity</h3>
            {events.length === 0 ? (
              <p className="muted small">No timeline events yet.</p>
            ) : (
              <ul className="card-list">
                {events.map((ev) => (
                  <li key={ev.event_id} className="card">
                    <div className="card-row">
                      <span className="badge severity-default">
                        {eventLabel(ev.event_type)}
                      </span>
                      <span className="card-meta">{formatTs(ev.eventTs)}</span>
                    </div>
                    {ev.actor_name ? (
                      <p className="card-meta">By {ev.actor_name}</p>
                    ) : null}
                    {ev.payload_json != null ? (
                      <p className="card-value muted small">
                        {prettyValue(ev.payload_json)}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}

        {!loading && !alarm && !error ? (
          <p className="muted center">Alarm not found.</p>
        ) : null}
      </div>
    </div>
  );
}
