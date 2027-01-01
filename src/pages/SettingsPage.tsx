import { useState } from "react";
import { Link } from "react-router-dom";
import { AppFooter } from "../components/ui/AppFooter";
import { CloudBackupSection } from "../components/premium/CloudBackupSection";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DashboardHeaderTitle } from "../components/ui/DashboardHeaderTitle";
import { ReturnLinkLabel } from "../components/ui/ReturnLinkLabel";
import { TabContentMotion } from "../components/ui/TabContentMotion";
import { ThemeSelect } from "../components/ui/ThemeSelect";
import { FontFamily, useSettingsStore } from "../store/useSettingsStore";
import { useTestStore } from "../store/useTestStore";
import {
  DashboardBackupValidationError,
  parseDashboardBackupJson,
} from "../lib/dashboardBackup";
import { CLOUD_BACKUP_MAX_PLAINTEXT_BYTES } from "../lib/cloudBackupCrypto";
import { getOfflineDataStorageMessage } from "../lib/offlineDataStorage";
import { normalizePrecedentLinkProvider, PRECEDENT_LINK_OPTIONS } from "../lib/precedentLinks";

type SettingsTab = "appearance" | "data";

type DialogState = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "danger" | "success";
  onConfirm: () => void;
  onCancel?: () => void;
};

const fontOptions: Array<{ id: FontFamily; label: string; className: string }> = [
  { id: "pretendard", label: "기본 (Pretendard)", className: "font-pretendard" },
  { id: "noto-sans-kr", label: "Noto Sans KR", className: "font-noto-sans-kr" },
  { id: "nanum-gothic", label: "나눔고딕", className: "font-nanum-gothic" },
  { id: "nanum-myeongjo", label: "나눔명조", className: "font-nanum-myeongjo" },
];

const keyboardShortcuts: Array<{ label: string; keys: string[]; range?: boolean }> = [
  { label: "OX 선지 선택 (O, X)", keys: ["1", "2"] },
  { label: "5지선다 선지 선택", keys: ["1", "5"], range: true },
  { label: "다음 문제 이동", keys: ["Enter", "→"] },
  { label: "이전 문제 이동", keys: ["←"] },
  { label: "정답/해설 보기 및 숨기기", keys: ["Q"] },
  { label: "책갈피 추가 및 해제", keys: ["W"] },
];

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("appearance");
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [dataOperation, setDataOperation] = useState<"restore" | "reset" | null>(null);
  const {
    darkMode, toggleDarkMode, fontFamily, setFontFamily,
    problemSortKey, problemSortDirection, setProblemSortKey, setProblemSortDirection,
    precedentLinkProvider, setPrecedentLinkProvider,
  } = useSettingsStore();
  const sessions = useTestStore((state) => state.sessions);
  const subjects = useTestStore((state) => state.subjects);
  const problemSets = useTestStore((state) => state.problemSets);
  const resetSessions = useTestStore((state) => state.resetSessions);
  const importDashboardData = useTestStore((state) => state.importDashboardData);
  const getDashboardBackupData = useTestStore((state) => state.getDashboardBackupData);

  const handleBackup = () => {
    const data = JSON.stringify(getDashboardBackupData(), null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `law-solver-backup-${new Date().toISOString().split("T")[0]}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        if (file.size > CLOUD_BACKUP_MAX_PLAINTEXT_BYTES) {
          throw new DashboardBackupValidationError("백업 JSON 파일은 30MB까지 불러올 수 있습니다.");
        }
        const data = parseDashboardBackupJson(await file.text());
        setDialog({
          title: "오프라인 문제 풀이 데이터를 불러올까요?",
          description:
            "현재 브라우저의 오프라인 문제 풀이 데이터가 백업 파일 내용으로 모두 교체됩니다.",
          confirmLabel: "불러오기",
          variant: "danger",
          onCancel: () => setDialog(null),
          onConfirm: async () => {
            setDataOperation("restore");
            try {
              await importDashboardData(data);
              setDialog({
                title: "불러오기가 완료되었습니다.",
                description: "백업 파일의 오프라인 문제 풀이 데이터가 이 브라우저에 반영되었습니다.",
                confirmLabel: "확인",
                variant: "success",
                onConfirm: () => setDialog(null),
              });
            } catch (error) {
              setDialog({
                title: "데이터를 저장하지 못했습니다.",
                description: `${getOfflineDataStorageMessage(error)} 기존 데이터는 변경하지 않았습니다.`,
                confirmLabel: "확인",
                onConfirm: () => setDialog(null),
              });
            } finally {
              setDataOperation(null);
            }
          },
        });
      } catch (error) {
        setDialog({
          title: "파일을 읽지 못했습니다.",
          description: error instanceof DashboardBackupValidationError
            ? error.message
            : "JSON 파일이 손상되었거나 읽을 수 없는 형식입니다.",
          confirmLabel: "확인",
          onConfirm: () => setDialog(null),
        });
      }
    };
    input.click();
  };

  const handleReset = () => {
    setDialog({
      title: "오프라인 문제 풀이 데이터를 초기화할까요?",
      description:
        "이 브라우저에 저장된 오프라인 문제 풀이 데이터가 모두 삭제됩니다. 이 작업은 되돌릴 수 없습니다.",
      confirmLabel: "초기화",
      variant: "danger",
      onCancel: () => setDialog(null),
      onConfirm: async () => {
        setDataOperation("reset");
        try {
          await resetSessions();
          setDialog({
            title: "초기화가 완료되었습니다.",
            description: "이 브라우저의 오프라인 문제 풀이 데이터가 삭제되었습니다.",
            confirmLabel: "확인",
            variant: "success",
            onConfirm: () => setDialog(null),
          });
        } catch (error) {
          setDialog({
            title: "초기화하지 못했습니다.",
            description: `${getOfflineDataStorageMessage(error)} 기존 데이터는 변경하지 않았습니다.`,
            confirmLabel: "확인",
            onConfirm: () => setDialog(null),
          });
        } finally {
          setDataOperation(null);
        }
      },
    });
  };

  return (
    <div className="app-page px-4 py-8 transition-colors duration-300 md:px-6">
      <div className="mx-auto max-w-6xl">
        <DashboardHeaderTitle
          title="환경설정"
          logoTo="/home"
          logoLabel="홈으로 이동"
        >
          <Link
            to="/home"
            className="app-button-secondary rounded-xl px-3 py-2 text-center text-sm font-semibold sm:px-4"
          >
            <ReturnLinkLabel>홈으로</ReturnLinkLabel>
          </Link>
        </DashboardHeaderTitle>

        <div className="app-content-enter app-card rounded-2xl border p-2">
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="환경설정 분류">
            {[
              ["appearance", "화면 설정"],
              ["data", "오프라인 문제 풀이 데이터"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id as SettingsTab)}
                className={[
                  "app-radius-control rounded-xl px-4 py-3 text-sm font-semibold transition-colors duration-150",
                  activeTab === id
                    ? "bg-red-600 text-white shadow-sm"
                    : "text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800",
                ].join(" ")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <TabContentMotion activeIndex={activeTab === "appearance" ? 0 : 1} className="mt-4">
          {activeTab === "appearance" ? (
            <section role="tabpanel" className="app-content-stagger grid gap-4 lg:grid-cols-2">
              <article className="app-card rounded-2xl border p-5 sm:p-6">
                <p className="text-xs font-bold tracking-[0.14em] text-red-600 dark:text-red-400">THEME</p>
                <h2 className="mt-2 text-xl font-bold text-stone-950 dark:text-stone-100">테마</h2>
                <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                  화면을 라이트 또는 다크 테마로 전환합니다.
                </p>
                <div className="app-subtle-surface mt-5 flex items-center justify-between rounded-xl border p-4">
                  <div>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">다크 모드</p>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-500">
                      현재 {darkMode ? "다크" : "라이트"} 테마
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={darkMode}
                    aria-label="다크 모드"
                    onClick={toggleDarkMode}
                    className={[
                      "relative inline-flex h-7 w-12 shrink-0 rounded-full border-2 border-transparent outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-red-300 focus-visible:ring-offset-2",
                      darkMode ? "bg-red-600" : "bg-stone-300 dark:bg-stone-700",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-150",
                        darkMode ? "translate-x-5" : "translate-x-0",
                      ].join(" ")}
                    />
                  </button>
                </div>
              </article>

              <article className="app-card rounded-2xl border p-5 sm:p-6">
                <p className="text-xs font-bold tracking-[0.14em] text-red-600 dark:text-red-400">TYPOGRAPHY</p>
                <h2 className="mt-2 text-xl font-bold text-stone-950 dark:text-stone-100">글꼴</h2>
                <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                  문제, 선택지와 해설에 사용할 글꼴을 변경합니다.
                </p>
                <div className="mt-5 grid gap-2">
                  {fontOptions.map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => setFontFamily(font.id)}
                      className={[
                        "app-radius-control flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-colors duration-150",
                        fontFamily === font.id
                          ? "border-red-500 bg-red-50 text-red-700 dark:border-red-700 dark:bg-red-950/30 dark:text-red-300"
                          : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800",
                        font.className,
                      ].join(" ")}
                    >
                      <span>{font.label}</span>
                      <span aria-hidden="true" className="text-xs font-bold">
                        {fontFamily === font.id ? "●" : "가"}
                      </span>
                    </button>
                  ))}
                </div>
              </article>
              <article className="app-card rounded-2xl border p-5 sm:p-6">
                <p className="text-xs font-bold tracking-[0.14em] text-red-600 dark:text-red-400">PROBLEM ORDER</p>
                <h2 className="mt-2 text-xl font-bold text-stone-950 dark:text-stone-100">문제 정렬 순서</h2>
                <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                  오프라인 과목 안의 문제 목록에 적용됩니다. 선택한 순서는 이 브라우저에 자동으로 저장됩니다.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-stone-700 dark:text-stone-300">정렬 기준</p>
                    <ThemeSelect ariaLabel="문제 정렬 기준" value={problemSortKey}
                      options={[{ value: "title", label: "제목 순서" }, { value: "created_at", label: "등록 순서" }]}
                      onChange={(value) => setProblemSortKey(value === "title" ? "title" : "created_at")} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-stone-700 dark:text-stone-300">정렬 방향</p>
                    <ThemeSelect ariaLabel="문제 정렬 방향" value={problemSortDirection}
                      options={[{ value: "asc", label: "오름차순" }, { value: "desc", label: "내림차순" }]}
                      onChange={(value) => setProblemSortDirection(value === "asc" ? "asc" : "desc")} />
                  </div>
                </div>
              </article>
              <article className="app-card rounded-2xl border p-5 sm:p-6">
                <p className="text-xs font-bold tracking-[0.14em] text-red-600 dark:text-red-400">PRECEDENT LINKS</p>
                <h2 className="mt-2 text-xl font-bold text-stone-950 dark:text-stone-100">자동 하이퍼링크</h2>
                <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                  해설과 출처의 판례번호를 누르면 선택한 사이트를 새 탭으로 엽니다. 설정은 이 브라우저에 자동으로 저장됩니다.
                </p>
                <div className="mt-5">
                  <ThemeSelect
                    ariaLabel="자동 하이퍼링크"
                    value={precedentLinkProvider}
                    options={PRECEDENT_LINK_OPTIONS}
                    onChange={(value) => setPrecedentLinkProvider(normalizePrecedentLinkProvider(value))}
                  />
                </div>
              </article>
              <article className="app-card rounded-2xl border p-5 sm:p-6">
                <p className="text-xs font-bold tracking-[0.14em] text-red-600 dark:text-red-400">SHORTCUTS</p>
                <h2 className="mt-2 text-xl font-bold text-stone-950 dark:text-stone-100">키보드 단축키</h2>
                <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                  문제 풀이와 복습 화면에서 사용할 수 있는 단축키 목록입니다.
                </p>
                <dl className="app-subtle-surface app-radius-inset mt-5 divide-y divide-stone-200/80 rounded-xl border px-4 dark:divide-stone-800">
                  {keyboardShortcuts.map((shortcut) => (
                    <div key={shortcut.label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <dt className="text-stone-700 dark:text-stone-300">{shortcut.label}</dt>
                      <dd className="flex shrink-0 items-center gap-1.5">
                        {shortcut.range ? (
                          <>
                            <kbd className="app-neutral-box app-radius-tag inline-flex min-w-7 items-center justify-center px-2 py-0.5 font-mono text-xs font-semibold text-stone-800 dark:text-stone-200">
                              {shortcut.keys[0]}
                            </kbd>
                            <span className="text-xs text-stone-400 dark:text-stone-500">~</span>
                            <kbd className="app-neutral-box app-radius-tag inline-flex min-w-7 items-center justify-center px-2 py-0.5 font-mono text-xs font-semibold text-stone-800 dark:text-stone-200">
                              {shortcut.keys[1]}
                            </kbd>
                          </>
                        ) : (
                          shortcut.keys.map((keyLabel) => (
                            <kbd
                              key={keyLabel}
                              className="app-neutral-box app-radius-tag inline-flex min-w-7 items-center justify-center px-2 py-0.5 font-mono text-xs font-semibold text-stone-800 dark:text-stone-200"
                            >
                              {keyLabel}
                            </kbd>
                          ))
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            </section>
          ) : (
            <section role="tabpanel" className="app-content-stagger space-y-4">
              <article className="app-card rounded-2xl border p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-bold tracking-[0.14em] text-red-600 dark:text-red-400">LOCAL DATA</p>
                    <h2 className="mt-2 text-xl font-bold text-stone-950 dark:text-stone-100">브라우저 데이터 관리</h2>
                    <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                      이 브라우저에 저장된 오프라인 과목, 문제와 풀이 기록을 파일로 백업하거나 복구합니다.
                    </p>
                  </div>
                  <div className="app-neutral-box app-radius-inset grid shrink-0 grid-cols-3 overflow-hidden rounded-xl text-center">
                    <div className="border-r border-stone-200 px-4 py-2.5 dark:border-stone-700">
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">과목</p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-stone-900 dark:text-stone-100">{subjects.length}</p>
                    </div>
                    <div className="border-r border-stone-200 px-4 py-2.5 dark:border-stone-700">
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">문제</p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-stone-900 dark:text-stone-100">{problemSets.length}</p>
                    </div>
                    <div className="px-4 py-2.5">
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">세션</p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-stone-900 dark:text-stone-100">{sessions.length}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="app-subtle-surface app-radius-inset flex flex-col justify-between gap-4 rounded-xl border p-4">
                    <div>
                      <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">파일로 백업</h3>
                      <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                        현재 데이터를 JSON 파일로 저장합니다.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleBackup}
                      className="app-button-secondary w-full rounded-xl px-4 py-2.5 text-sm font-semibold"
                    >
                      백업 파일로 저장
                    </button>
                  </div>
                  <div className="app-subtle-surface app-radius-inset flex flex-col justify-between gap-4 rounded-xl border p-4">
                    <div>
                      <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">백업 파일 복구</h3>
                      <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                        백업 JSON 파일로 현재 데이터를 교체합니다.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRestore}
                      className="app-button-secondary w-full rounded-xl px-4 py-2.5 text-sm font-semibold"
                    >
                      백업 파일 선택
                    </button>
                  </div>
                  <div className="app-subtle-surface app-radius-inset flex flex-col justify-between gap-4 rounded-xl border p-4">
                    <div>
                      <h3 className="text-sm font-bold text-red-700 dark:text-red-400">전체 초기화</h3>
                      <p className="mt-1 text-xs leading-5 text-stone-500 dark:text-stone-400">
                        이 브라우저의 오프라인 데이터를 모두 삭제합니다.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="app-radius-control w-full rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/50"
                    >
                      문제 풀이 데이터 초기화
                    </button>
                  </div>
                </div>
              </article>

              <CloudBackupSection />
            </section>
          )}
        </TabContentMotion>

        <AppFooter />
      </div>

      {dialog ? (
        <ConfirmDialog
          title={dialog.title}
          description={dialog.description}
          confirmLabel={dialog.confirmLabel}
          cancelLabel={dialog.cancelLabel}
          variant={dialog.variant}
          onConfirm={dialog.onConfirm}
          onCancel={dialog.onCancel}
          pending={Boolean(dataOperation)}
          pendingLabel={dataOperation === "reset" ? "초기화하는 중" : "저장하는 중"}
        />
      ) : null}
    </div>
  );
}
