import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { getDeviceId, type DeviceRow } from "../api/devices";
import { loadDeviceListWithStatus } from "../components/DevicePicker";
import {
  getPushRegistrationStatus,
  registerAlarmPush,
  type PushRegistrationStatus,
} from "../push/registerPush";
import type { AlarmSeverityFilter } from "../utils/alarmFilters";
import { AlarmDetailsScreen } from "./AlarmDetailsScreen";
import { AlarmsScreen } from "./AlarmsScreen";
import { DeviceDetailScreen } from "./DeviceDetailScreen";
import { DevicesListScreen } from "./DevicesListScreen";
import { DashboardListScreen } from "./DashboardListScreen";
import { DashboardViewScreen } from "./DashboardViewScreen";
import { SummaryScreen } from "./SummaryScreen";

type Tab = "home" | "devices" | "dashboards" | "alarms";

function pushStatusLabel(status: PushRegistrationStatus): string | null {
  if (!status.enabled || !status.platform) return null;
  if (status.permission === "denied") {
    return "Notifications blocked — enable in system settings for alarm push.";
  }
  if (status.lastUploadOk === false && status.lastError) {
    return `Push registration issue: ${status.lastError}`;
  }
  if (status.permission === "granted" && status.lastUploadOk === true) {
    return null;
  }
  if (status.permission === "granted" && !status.tokenPresent) {
    return "Waiting for push token…";
  }
  return null;
}

export function HomeScreen() {
  const { email, logout } = useAuth();
  const [tab, setTab] = useState<Tab>("home");
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [devicesError, setDevicesError] = useState("");
  const [detailDeviceId, setDetailDeviceId] = useState<string | null>(null);
  const [detailDashboardId, setDetailDashboardId] = useState<string | null>(
    null
  );
  const [detailAlarmId, setDetailAlarmId] = useState<string | null>(null);
  const [alarmsSeverity, setAlarmsSeverity] =
    useState<AlarmSeverityFilter>("all");
  const [alarmsDeviceId, setAlarmsDeviceId] = useState<string | undefined>();
  const [highlightAlarmId, setHighlightAlarmId] = useState<string | undefined>();
  const [pushBanner, setPushBanner] = useState<string | null>(null);
  function openAlarmDetails(alarmId: string) {
    const id = String(alarmId || "").trim();
    if (!id) return;
    setDetailAlarmId(id);
    setHighlightAlarmId(id);
    setAlarmsDeviceId(undefined);
    setAlarmsSeverity("all");
    setTab("alarms");
    setDetailDeviceId(null);
    setDetailDashboardId(null);
  }

  useEffect(() => {
    const hash = window.location.hash || "";
    const alarm = hash.match(/alarm=([^&]+)/);
    if (alarm?.[1]) {
      openAlarmDetails(decodeURIComponent(alarm[1]));
    }
    void registerAlarmPush({
      onOpenAlarm: ({ alarmId }) => {
        if (alarmId) openAlarmDetails(alarmId);
        else {
          // Clear any device-scoped filter so the tapped alarm is visible.
          setAlarmsDeviceId(undefined);
          setAlarmsSeverity("all");
          setTab("alarms");
          setDetailDeviceId(null);
          setDetailDashboardId(null);
          setDetailAlarmId(null);
        }
      },
    })
      .then((status) => {
        setPushBanner(pushStatusLabel(status));
      })
      .catch(() => {
        setPushBanner(pushStatusLabel(getPushRegistrationStatus()));
      });
    void reloadDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only deep link + push
  }, []);

  function reloadDevices() {
    setDevicesLoading(true);
    loadDeviceListWithStatus()
      .then(({ devices: list, error }) => {
        setDevicesError(error || "");
        setDevices(list);
      })
      .finally(() => setDevicesLoading(false));
  }

  const detailFallback = useMemo(
    () =>
      detailDeviceId
        ? devices.find((d) => getDeviceId(d) === detailDeviceId)
        : undefined,
    [devices, detailDeviceId]
  );

  function openDevice(deviceId: string) {
    setDetailDeviceId(deviceId);
  }

  function openAlarms(opts?: {
    severity?: AlarmSeverityFilter;
    deviceId?: string;
  }) {
    setAlarmsSeverity(opts?.severity ?? "all");
    setAlarmsDeviceId(opts?.deviceId);
    setTab("alarms");
    setDetailDeviceId(null);
    setDetailDashboardId(null);
    setDetailAlarmId(null);
  }

  if (detailAlarmId) {
    return (
      <div className="app-shell">
        <AlarmDetailsScreen
          alarmId={detailAlarmId}
          onBack={() => setDetailAlarmId(null)}
        />
      </div>
    );
  }

  if (detailDashboardId) {
    return (
      <div className="app-shell">
        <DashboardViewScreen
          dashboardId={detailDashboardId}
          devices={devices}
          onBack={() => setDetailDashboardId(null)}
        />
      </div>
    );
  }

  if (detailDeviceId) {
    return (
      <div className="app-shell">
        <DeviceDetailScreen
          deviceId={detailDeviceId}
          fallback={detailFallback}
          onBack={() => setDetailDeviceId(null)}
          onViewAllAlarms={(id) => openAlarms({ deviceId: id })}
          onOpenAlarm={openAlarmDetails}
        />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1 className="app-title">Autoconnecto</h1>
          {email ? <p className="muted small">{email}</p> : null}
        </div>
        <button
          type="button"
          className="btn small secondary"
          onClick={() => void logout()}
        >
          Sign out
        </button>
      </header>

      {pushBanner ? (
        <p className="banner warn small center" role="status">
          {pushBanner}
        </p>
      ) : null}

      <nav className="tab-bar">
        <button
          type="button"
          className={`tab ${tab === "home" ? "active" : ""}`}
          onClick={() => setTab("home")}
        >
          Home
        </button>
        <button
          type="button"
          className={`tab ${tab === "devices" ? "active" : ""}`}
          onClick={() => setTab("devices")}
        >
          Devices
        </button>
        <button
          type="button"
          className={`tab tab-compact ${tab === "dashboards" ? "active" : ""}`}
          onClick={() => setTab("dashboards")}
        >
          Boards
        </button>
        <button
          type="button"
          className={`tab ${tab === "alarms" ? "active" : ""}`}
          onClick={() => setTab("alarms")}
        >
          Alarms
        </button>
      </nav>

      <main className="app-main">
        {devicesError ? (
          <p className="error center tab-screen">{devicesError}</p>
        ) : null}
        {tab === "home" ? (
          <SummaryScreen
            devices={devices}
            loading={devicesLoading}
            onOpenDevices={() => setTab("devices")}
            onOpenAlarms={(opts) =>
              openAlarms({
                severity:
                  opts?.severity === "critical" ||
                  opts?.severity === "major"
                    ? opts.severity
                    : "all",
              })
            }
            onOpenDevice={openDevice}
          />
        ) : null}
        {tab === "devices" ? (
          <DevicesListScreen
            devices={devices}
            loading={devicesLoading}
            onSelectDevice={openDevice}
            onDevicesChanged={reloadDevices}
          />
        ) : null}
        {tab === "dashboards" ? (
          <DashboardListScreen
            onOpenDashboard={(id) => {
              setDetailDashboardId(id);
              setDetailDeviceId(null);
            }}
          />
        ) : null}
        {tab === "alarms" ? (
          <AlarmsScreen
            initialSeverity={alarmsSeverity}
            deviceIdFilter={alarmsDeviceId}
            highlightAlarmId={highlightAlarmId}
            onHighlightConsumed={() => setHighlightAlarmId(undefined)}
            onOpenAlarm={openAlarmDetails}
          />
        ) : null}
      </main>
    </div>
  );
}
