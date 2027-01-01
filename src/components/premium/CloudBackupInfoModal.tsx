import { useId } from "react";
import { Dialog } from "../ui/Dialog";
import { IconCloseButton } from "../ui/IconCloseButton";
import { PrivacyPolicyLink } from "../ui/PrivacyPolicyLink";
import { TermsOfServiceLink } from "../ui/TermsOfServiceLink";

interface CloudBackupInfoModalProps {
  onClose: () => void;
}

const policyLinkClass =
  "font-semibold text-red-600 underline decoration-red-200 underline-offset-4 transition-colors hover:text-red-700 dark:text-red-400 dark:decoration-red-900 dark:hover:text-red-300";

const backupPolicies: Array<{ label: string; value: string }> = [
  { label: "용량 제한", value: "암호화 파일 최대 15MB (원본 JSON 30MB)" },
  { label: "일일 횟수", value: "백업과 내려받기 각각 하루 5회" },
  { label: "비밀번호", value: "8자 이상 직접 설정 (서버에 저장하지 않음)" },
];

export function CloudBackupInfoModal({ onClose }: CloudBackupInfoModalProps) {
  const titleId = useId();

  return (
    <Dialog
      labelledBy={titleId}
      onClose={onClose}
      closeLabel="클라우드 백업 안내 바깥 영역 닫기"
      surfaceClassName="max-h-[min(88dvh,calc(100dvh-2rem))] max-w-lg overflow-y-auto rounded-2xl border p-5 sm:p-6"
    >
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.14em] text-red-600 dark:text-red-400">
            CLOUD BACKUP
          </p>
          <h2
            id={titleId}
            className="mt-2 text-lg font-bold text-stone-950 dark:text-stone-100"
          >
            클라우드 백업 이용 안내
          </h2>
        </div>
        <IconCloseButton onClick={onClose} label="클라우드 백업 안내 닫기" />
      </header>

      <div className="mt-5 space-y-4 text-sm leading-6 text-stone-600 dark:text-stone-300">
        <p>
          이 기능을 사용하면 백업과 복구는 물론, 백업한 데이터를 다른 기기에서 복구하는 방식으로 여러 기기 간 오프라인 문제 풀이 데이터 동기화가 가능합니다.
        </p>
        <p>
          데이터는 현재 브라우저에서 자체적으로 압축 및 암호화된 뒤 업로드됩니다. 사용자가 암호화를 위해 설정한 백업 비밀번호와 복호화된 내용은 Law Solver 서버로 전송되지 않으며, 백업 비밀번호를 아는 사용자만 내용을 확인할 수 있습니다.
        </p>
        <dl className="app-subtle-surface app-radius-inset divide-y divide-stone-200/80 rounded-xl border px-4 text-xs dark:divide-stone-800">
          {backupPolicies.map((policy) => (
            <div key={policy.label} className="flex items-center justify-between gap-3 py-2.5">
              <dt className="shrink-0 font-semibold text-stone-700 dark:text-stone-300">{policy.label}</dt>
              <dd className="text-right text-stone-500 dark:text-stone-400">{policy.value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs leading-5 text-stone-500 dark:text-stone-400">
          자세한 내용은 <TermsOfServiceLink className={policyLinkClass} /> 및{" "}
          <PrivacyPolicyLink className={policyLinkClass} />을 참조해 주세요.
        </p>
      </div>

      <footer className="mt-5 flex justify-end border-t border-stone-200 pt-4 dark:border-stone-800">
        <button
          type="button"
          onClick={onClose}
          className="app-button-secondary rounded-lg px-5 py-2.5 text-sm font-semibold"
        >
          닫기
        </button>
      </footer>
    </Dialog>
  );
}
