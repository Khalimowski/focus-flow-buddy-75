import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Settings as SettingsIcon, Moon, Sun, Calendar, Sparkles, GraduationCap, Vibrate, Mail, CalendarCheck, Unlink, Languages, LayoutGrid, MoonStar, ListTodo } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useI18nStore, useTranslation, publishGooglePrefs, type TourId, type VibrationType } from "@/lib/i18n";
import { usePremium } from "@/lib/premium";
import { notify } from "@/lib/notifications";
import { APP_VERSION } from "@/lib/changelog";
import { WHATS_NEW_OPEN_EVENT } from "@/components/WhatsNew";
import {
  isNative,
  ensureCalendarPermission,
  updateStatusBar,
  syncAllToCalendar,
  applyVibrationSetting,
  refreshEndOfDayPrompt,
  refreshWeeklyTodoPrompt,
  getWidgetPinState,
  requestWidgetPin,
  type WidgetPinState,
} from "@/lib/native";
import {
  isGoogleConfigured,
  getGoogleConnection,
  connectGoogle,
  disconnectGoogle,
  ensureGoogleToken,
  syncAllTasksToGoogleCalendar,
  syncAllHabitsToGoogleCalendar,
} from "@/lib/google";
import { loadJSON, STORAGE_KEYS } from "@/lib/storage";
import { AI_COACH_OPEN_EVENT } from "@/components/AICoach";
import { AccountSync, SignedInAs } from "@/components/AccountSync";
import { PremiumSection } from "@/components/Premium";
import { TimePicker } from "@/components/TimePicker";

export function Settings() {
  const [open, setOpen] = useState(false);
  const {
    language, setLanguage,
    theme, setTheme,
    calendarSync, setCalendarSync,
    habitCalendarSync, setHabitCalendarSync,
    vibrationType, setVibrationType,
    eodReview, setEodReview,
    eodTime, setEodTime,
    todoWeekly, setTodoWeekly,
    todoWeeklyDay, setTodoWeeklyDay,
    todoWeeklyTime, setTodoWeeklyTime,
    googleGmail, setGoogleGmail,
    googleCalendarSync, setGoogleCalendarSync,
    googleHabitSync, setGoogleHabitSync,
    setTutorialCompleted, resetTour
  } = useI18nStore();
  const { t } = useTranslation();
  const entitlement = usePremium();
  // Which follow-up tour this device can replay: the phone shows the one about
  // what a purchase unlocked, the browser the one about its own screen. Neither
  // is offered where it wouldn't have anything to point at.
  const featureTour: TourId | null = isNative()
    ? entitlement && entitlement.source !== "free"
      ? "premium"
      : null
    : entitlement
      ? "web"
      : null;
  const [googleEmail, setGoogleEmail] = useState<string | null>(() => getGoogleConnection()?.email ?? null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [widgetPin, setWidgetPin] = useState<WidgetPinState>({ supported: false, added: false });
  const [widgetHint, setWidgetHint] = useState(false);

  // Re-read on every open: the widget may have been added or removed from the
  // home screen since last time.
  useEffect(() => {
    if (!open) return;
    setWidgetHint(false);
    void getWidgetPinState().then(setWidgetPin);
  }, [open]);

  const handleAddWidget = async () => {
    const opened = await requestWidgetPin();
    setWidgetHint(!opened);
  };

  useEffect(() => {
    // Sync with HTML class for tailwind dark mode
    const root = window.document.documentElement;
    if (theme === "dark") {
      root.classList.remove("light");
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
    }

    // Update native status bar icons
    void updateStatusBar(theme);
  }, [theme]);

  // Handle Android Back Button via History API (most reliable for Capacitor)
  useEffect(() => {
    if (!open) return;

    // Push a dummy state to history when settings open.
    // Keep TanStack Router's internal keys (__TSR_*) — replacing them with a
    // bare object leaves an entry the router can't resolve (white screen when
    // the WebView navigates onto it via back/forward swipe gestures).
    window.history.pushState({ ...window.history.state, settings: true }, "");

    const handlePopState = (e: PopStateEvent) => {
      // If we go back and the state is gone, close settings
      setOpen(false);
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      // If menu is closed manually (not via back button), remove the dummy state
      if (window.history.state?.settings) {
        window.history.back();
      }
    };
  }, [open]);

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  const handleVibrationChange = (type: VibrationType) => {
    setVibrationType(type);
    // Move already-scheduled notifications onto the matching channel (no-op on web)
    void applyVibrationSetting();
  };

  // Both the in-app prompt and the habit that brings the user to it read these,
  // so re-arm the notification as soon as either changes (no-op on web).
  const handleEodReviewChange = (enabled: boolean) => {
    setEodReview(enabled);
    void refreshEndOfDayPrompt();
  };

  const handleEodTimeChange = (value: string) => {
    // Clearing the time field would leave the check-in with no cut-off
    if (!value) return;
    setEodTime(value);
    void refreshEndOfDayPrompt();
  };

  // Weekly to-do reminder: every change re-arms the notification (no-op on web).
  const handleTodoWeeklyChange = (enabled: boolean) => {
    setTodoWeekly(enabled);
    void refreshWeeklyTodoPrompt();
  };

  const handleTodoWeeklyDayChange = (value: string) => {
    setTodoWeeklyDay(Number(value));
    void refreshWeeklyTodoPrompt();
  };

  const handleTodoWeeklyTimeChange = (value: string) => {
    // An empty time field would leave the reminder with no hour
    if (!value) return;
    setTodoWeeklyTime(value);
    void refreshWeeklyTodoPrompt();
  };

  // Monday first; values use JS numbering (0 = Sunday). 2024-01-07 was a Sunday.
  const weekdayOptions = [1, 2, 3, 4, 5, 6, 0].map((day) => {
    const name = new Intl.DateTimeFormat(language, { weekday: "long" }).format(
      new Date(2024, 0, 7 + day),
    );
    return { day, name: name.charAt(0).toUpperCase() + name.slice(1) };
  });

  const handleCalendarSyncChange = async (enabled: boolean) => {
    // Optimistically update so the toggle moves immediately
    setCalendarSync(enabled);

    if (!enabled) return;

    try {
      const granted = await ensureCalendarPermission();
      if (!granted) {
        setCalendarSync(false); // revert
        notify({
          title: t('permission_denied'),
          body: t('calendar_permission_tasks_body'),
          kind: "info"
        });
        return;
      }

      const tasks = loadJSON(STORAGE_KEYS.tasks, []);
      const reminders = loadJSON(STORAGE_KEYS.reminders, []);
      syncAllToCalendar(tasks, reminders).catch(e => console.error("[Settings] Sync failed", e));

      notify({
        title: t('calendar_sync_enabled'),
        body: t('calendar_sync_enabled_body'),
        kind: "info"
      });
    } catch (err) {
      console.error("[Settings] Sync enable failed", err);
      setCalendarSync(false); // revert
      notify({
        title: t('sync_error'),
        body: t('calendar_sync_error_body'),
        kind: "info"
      });
    }
  };

  const handleHabitCalendarSyncChange = async (enabled: boolean) => {
    // Optimistically update so the toggle moves immediately
    setHabitCalendarSync(enabled);

    if (!enabled) return;

    try {
      const granted = await ensureCalendarPermission();
      if (!granted) {
        setHabitCalendarSync(false); // revert
        notify({
          title: t('permission_denied'),
          body: t('calendar_permission_habits_body'),
          kind: "info"
        });
        return;
      }

      const tasks = loadJSON(STORAGE_KEYS.tasks, []);
      const reminders = loadJSON(STORAGE_KEYS.reminders, []);
      syncAllToCalendar(tasks, reminders).catch(e => console.error("[Settings] Habit sync failed", e));

      notify({
        title: t('habit_sync_enabled'),
        body: t('habit_sync_enabled_body'),
        kind: "info"
      });
    } catch (err) {
      console.error("[Settings] Habit sync enable failed", err);
      setHabitCalendarSync(false); // revert
      notify({
        title: t('sync_error'),
        body: t('habit_sync_error_body'),
        kind: "info"
      });
    }
  };

  const handleGoogleConnect = async () => {
    setGoogleBusy(true);
    try {
      const conn = await connectGoogle();
      setGoogleEmail(conn.email);
    } catch (err) {
      console.error("[Settings] Google connect failed", err);
      notify({ title: t('sync_error'), body: t('google_connect_failed'), kind: "info" });
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleDisconnect = async () => {
    setGoogleBusy(true);
    try {
      await disconnectGoogle();
    } finally {
      setGoogleEmail(null);
      // Deliberately not published: the connection this drops is device-local,
      // so the user's other devices keep syncing with their own.
      setGoogleGmail(false);
      setGoogleCalendarSync(false);
      setGoogleHabitSync(false);
      setGoogleBusy(false);
    }
  };

  const handleGoogleGmailChange = (enabled: boolean) => {
    setGoogleGmail(enabled);
    publishGooglePrefs();
  };

  const handleGoogleCalendarSyncChange = async (enabled: boolean) => {
    // Optimistically update so the toggle moves immediately
    setGoogleCalendarSync(enabled);
    if (!enabled) {
      publishGooglePrefs();
      return;
    }

    try {
      await ensureGoogleToken();
      publishGooglePrefs(); // only once we know this device can honour it
      const tasks = loadJSON(STORAGE_KEYS.tasks, []);
      syncAllTasksToGoogleCalendar(tasks).catch(e => console.error("[Settings] Google Calendar sync failed", e));
      notify({
        title: t('google_calendar_sync_enabled'),
        body: t('google_calendar_sync_enabled_body'),
        kind: "info"
      });
    } catch (err) {
      console.error("[Settings] Google Calendar sync enable failed", err);
      setGoogleCalendarSync(false); // revert, unpublished — a failure here is local
      notify({ title: t('sync_error'), body: t('google_connect_failed'), kind: "info" });
    }
  };

  const handleGoogleHabitSyncChange = async (enabled: boolean) => {
    // Optimistically update so the toggle moves immediately
    setGoogleHabitSync(enabled);
    if (!enabled) {
      publishGooglePrefs();
      return;
    }

    try {
      await ensureGoogleToken();
      publishGooglePrefs(); // only once we know this device can honour it
      const reminders = loadJSON(STORAGE_KEYS.reminders, []);
      syncAllHabitsToGoogleCalendar(reminders).catch(e => console.error("[Settings] Google habit sync failed", e));
      notify({
        title: t('google_habit_sync_enabled'),
        body: t('google_habit_sync_enabled_body'),
        kind: "info"
      });
    } catch (err) {
      console.error("[Settings] Google habit sync enable failed", err);
      setGoogleHabitSync(false); // revert, unpublished — a failure here is local
      notify({ title: t('sync_error'), body: t('google_connect_failed'), kind: "info" });
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="rounded-full border-border bg-card shadow-sm hover:bg-secondary">
          <SettingsIcon className="size-6 text-primary" />
          <span className="sr-only">{t('settings')}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full max-w-full border-l-0 sm:w-[400px] sm:max-w-[400px] sm:border-l pt-safe-top overflow-y-auto pb-safe-ad">
        <SheetHeader>
          <SheetTitle>{t('settings')}</SheetTitle>
          <SheetDescription>
            {t('settings_desc')}
          </SheetDescription>
        </SheetHeader>

        <SignedInAs />

        <div className="mt-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {theme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
              <Label htmlFor="dark-mode" className="text-sm font-medium">
                {theme === "dark" ? t('dark_mode') : t('light_mode')}
              </Label>
            </div>
            <Switch
              id="dark-mode"
              checked={theme === "dark"}
              onCheckedChange={toggleTheme}
            />
          </div>

          {/* Device-calendar sync runs through the Capacitor calendar plugin, which
              has no browser equivalent — the toggles would just bounce back with a
              permission error on web. Google Calendar sync below covers that case. */}
          {isNative() && (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Calendar className="size-4" />
                  <div className="flex flex-col">
                    <Label htmlFor="calendar-sync" className="text-sm font-medium">
                      {t('sync_calendar')}
                    </Label>
                  </div>
                </div>
                <Switch
                  id="calendar-sync"
                  checked={calendarSync}
                  onCheckedChange={handleCalendarSyncChange}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Calendar className="size-4 opacity-70" />
                  <div className="flex flex-col">
                    <Label htmlFor="habit-calendar-sync" className="text-sm font-medium">
                      {t('sync_habits_calendar')}
                    </Label>
                  </div>
                </div>
                <Switch
                  id="habit-calendar-sync"
                  checked={habitCalendarSync}
                  onCheckedChange={handleHabitCalendarSyncChange}
                />
              </div>
            </>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <MoonStar className="size-4" />
                <div className="flex flex-col">
                  <Label htmlFor="eod-review" className="text-sm font-medium">
                    {t('eod_setting')}
                  </Label>
                  <span className="text-xs text-muted-foreground">{t('eod_setting_desc')}</span>
                </div>
              </div>
              <Switch
                id="eod-review"
                checked={eodReview}
                onCheckedChange={handleEodReviewChange}
              />
            </div>
            {eodReview && (
              <div className="flex items-center justify-between pl-7">
                <Label htmlFor="eod-time" className="text-xs text-muted-foreground">
                  {t('eod_time_label')}
                </Label>
                <TimePicker
                  id="eod-time"
                  value={eodTime}
                  onChange={handleEodTimeChange}
                  className="w-28 justify-center"
                />
              </div>
            )}
          </div>

          {/* Android only: the reminder is a native notification, so on the web
              the switch would do nothing. */}
          {isNative() && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ListTodo className="size-4" />
                  <div className="flex flex-col">
                    <Label htmlFor="todo-weekly" className="text-sm font-medium">
                      {t('todo_weekly_setting')}
                    </Label>
                    <span className="text-xs text-muted-foreground">{t('todo_weekly_setting_desc')}</span>
                  </div>
                </div>
                <Switch
                  id="todo-weekly"
                  checked={todoWeekly}
                  onCheckedChange={handleTodoWeeklyChange}
                />
              </div>
              {todoWeekly && (
                <>
                  <div className="flex items-center justify-between pl-7">
                    <Label htmlFor="todo-weekly-day" className="text-xs text-muted-foreground">
                      {t('todo_weekly_day_label')}
                    </Label>
                    <Select value={String(todoWeeklyDay)} onValueChange={handleTodoWeeklyDayChange}>
                      <SelectTrigger id="todo-weekly-day" className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {weekdayOptions.map(({ day, name }) => (
                          <SelectItem key={day} value={String(day)}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between pl-7">
                    <Label htmlFor="todo-weekly-time" className="text-xs text-muted-foreground">
                      {t('todo_weekly_time_label')}
                    </Label>
                    <TimePicker
                      id="todo-weekly-time"
                      value={todoWeeklyTime}
                      onChange={handleTodoWeeklyTimeChange}
                      className="w-28 justify-center"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Vibrate className="size-4" />
              <Label className="text-sm font-medium">
                {t('vibration')}
              </Label>
            </div>
            <Select
              value={vibrationType}
              onValueChange={(val) => handleVibrationChange(val as VibrationType)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="long">{t('vibration_long')}</SelectItem>
                <SelectItem value="short">{t('vibration_short')}</SelectItem>
                <SelectItem value="double">{t('vibration_double')}</SelectItem>
                <SelectItem value="off">{t('vibration_off')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Languages className="size-4" />
              <Label className="text-sm font-medium">
                {t('language')}
              </Label>
            </div>
            <Select
              value={language}
              onValueChange={(val: "en" | "pl") => setLanguage(val)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t('select_language')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="pl">Polski</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(widgetPin.supported || widgetPin.added) && (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <LayoutGrid className="size-4" />
                <Label className="text-sm font-medium">{t('widget_section')}</Label>
              </div>
              <Button
                variant="outline"
                className="w-full"
                disabled={widgetPin.added}
                onClick={() => void handleAddWidget()}
              >
                {widgetPin.added ? t('widget_added') : t('widget_add')}
              </Button>
              {widgetHint && (
                <p className="text-[11px] text-muted-foreground">{t('widget_manual_hint')}</p>
              )}
            </div>
          )}

          {isGoogleConfigured() && (
            <div className="pt-4 border-t space-y-4">
              <div className="flex flex-col gap-0.5">
                <span className="font-serif text-base leading-tight">{t('google_integrations')}</span>
                {googleEmail && (
                  <span className="text-[11px] text-muted-foreground">
                    {t('google_connected_as')} {googleEmail}
                  </span>
                )}
              </div>

              {!googleEmail ? (
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={googleBusy}
                  onClick={handleGoogleConnect}
                >
                  <Mail className="mr-2 size-4" /> {t('google_connect')}
                </Button>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Mail className="size-4" />
                      <Label htmlFor="google-gmail" className="text-sm font-medium">
                        {t('google_gmail_toggle')}
                      </Label>
                    </div>
                    <Switch
                      id="google-gmail"
                      checked={googleGmail}
                      onCheckedChange={handleGoogleGmailChange}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CalendarCheck className="size-4" />
                      <Label htmlFor="google-calendar-sync" className="text-sm font-medium">
                        {t('google_calendar_toggle')}
                      </Label>
                    </div>
                    <Switch
                      id="google-calendar-sync"
                      checked={googleCalendarSync}
                      onCheckedChange={handleGoogleCalendarSyncChange}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CalendarCheck className="size-4 opacity-70" />
                      <Label htmlFor="google-habit-sync" className="text-sm font-medium">
                        {t('google_habit_toggle')}
                      </Label>
                    </div>
                    <Switch
                      id="google-habit-sync"
                      checked={googleHabitSync}
                      onCheckedChange={handleGoogleHabitSyncChange}
                    />
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-muted-foreground"
                    disabled={googleBusy}
                    onClick={handleGoogleDisconnect}
                  >
                    <Unlink className="mr-2 size-3.5" /> {t('google_disconnect')}
                  </Button>
                </>
              )}
            </div>
          )}

          <div className="pt-4 border-t">
            <PremiumSection />
          </div>

          <div className="pt-4 border-t">
            <AccountSync />
          </div>

          <div className="pt-4 border-t space-y-3">
            <Button
              className="w-full"
              onClick={() => {
                setOpen(false);
                // Let the sheet close animation finish before showing the coach
                setTimeout(() => window.dispatchEvent(new Event(AI_COACH_OPEN_EVENT)), 300);
              }}
            >
              <Sparkles className="mr-2 size-4" /> {t('settings_suggest_tasks')}
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setOpen(false);
                // Let the sheet close before the tour overlay appears
                setTimeout(() => setTutorialCompleted(false), 300);
              }}
            >
              <GraduationCap className="mr-2 size-4" />
              {t('replay_tutorial')}
            </Button>
            {featureTour && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setOpen(false);
                  setTimeout(() => resetTour(featureTour), 300);
                }}
              >
                <Sparkles className="mr-2 size-4" />
                {t('replay_feature_tour')}
              </Button>
            )}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setOpen(false);
                // Let the sheet close before the dialog opens over it
                setTimeout(() => window.dispatchEvent(new Event(WHATS_NEW_OPEN_EVENT)), 300);
              }}
            >
              <Sparkles className="mr-2 size-4" />
              {t('whats_new_title')}
            </Button>
          </div>
        </div>

        <div className="mt-8 text-center text-[10px] text-muted-foreground">
          <Link
            to="/privacy"
            onClick={() => setOpen(false)}
            className="underline-offset-2 hover:underline"
          >
            {t('privacy_policy')}
          </Link>
          <div className="mt-1">
            {t('version')} {APP_VERSION} · {__BUILD_TIME__}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
