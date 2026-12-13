"use client";

/**
 * 팀 소식의 한 줄. 팀에 전달된 요청과 제안은 카드로 또렷하게,
 * 재점검 소집과 알림은 한 단계 낮춰 조용하게 보여 준다. 작성자 이름은 어디에도 없다.
 */
import { formatDateTime } from "@/lib/format";
import type { TeamMessageKind, TeamMessageView } from "@/lib/view-types";
import { Chip, cx } from "@/components/ui";

const KIND_LABEL: Record<TeamMessageKind, string> = {
  request: "요청",
  rule: "약속 다시 알림",
  recheck: "계획 다시 짜기",
  system: "알림",
};

const isVoice = (kind: TeamMessageKind): boolean => kind === "request" || kind === "rule";

export function MessageItem({ message }: { message: TeamMessageView }) {
  const isProminent = isVoice(message.kind);

  return (
    <li
      className={cx(
        "animate-rise",
        isProminent
          ? "rounded-card border border-line bg-paper p-5 shadow-card"
          : "rounded-control border border-dashed border-line-strong px-4 py-3.5",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <Chip kind={isProminent ? "leaf" : "plain"}>{KIND_LABEL[message.kind]}</Chip>
        <time dateTime={message.at} className="text-tiny text-ink-faint tabular">
          {formatDateTime(message.at)}
        </time>
      </div>
      <p
        className={cx(
          "mt-3 whitespace-pre-wrap text-pretty",
          isProminent ? "text-body font-medium" : "text-note text-ink-soft",
        )}
      >
        {message.body}
      </p>
    </li>
  );
}
