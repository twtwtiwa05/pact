"use client";

/**
 * 데모 방에서만 나오는 화면 아래 띠.
 * 심사위원 혼자서 네 명의 역할을 체험할 수 있게 하는 버튼을 여기에만 모은다.
 * 실제 방에는 나오지 않는다(RoomView.demo 가 null).
 */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { demoAction } from "@/lib/api-client";
import { DEMO_SKIP_DAYS } from "@/lib/config";
import { cx, Spinner } from "@/components/ui";
import { useAction, useRoom } from "./RoomShell";

const BAR_HEIGHT = "6.5rem";

export function DemoBar() {
  const { room, href, notify } = useRoom();
  const { run, isPending, error } = useAction();
  const router = useRouter();
  const demo = room.demo;

  // 아래에 붙는 버튼 영역(Screen footer)이 띠에 가리지 않게 높이를 알려 준다
  useEffect(() => {
    document.documentElement.style.setProperty("--demo-bar", BAR_HEIGHT);
    return () => {
      document.documentElement.style.removeProperty("--demo-bar");
    };
  }, []);

  useEffect(() => {
    if (error) notify(error);
  }, [error, notify]);

  if (!demo) return null;

  const handleSwitch = async (memberId: string) => {
    if (memberId === room.me.id || isPending) return;
    const next = await run(() => demoAction(room.code, { action: "switch", memberId }));
    if (next) {
      notify(`${next.me.name} 화면이에요`);
      router.push(href());
    }
  };

  const handleApprove = async () => {
    const next = await run(() => demoAction(room.code, { action: "approve-others" }));
    if (next) notify("나머지 팀원이 동의했어요");
  };

  const handleSkip = async () => {
    const next = await run(() => demoAction(room.code, { action: "skip-week" }));
    if (next) {
      notify(`${DEMO_SKIP_DAYS}일이 지났어요. 할 일을 확인해 보세요`);
      router.push(href("board"));
    }
  };

  return (
    <aside
      className="fixed inset-x-0 bottom-0 z-40 border-t border-night-line bg-night text-night-ink"
      style={{ height: BAR_HEIGHT }}
      aria-label="데모용 도구"
    >
      <div className="column flex h-full flex-col justify-center gap-2 py-2">
        <div className="flex items-center gap-2">
          <span className="shrink-0 rounded-[0.4rem] bg-night-leaf px-1.5 py-0.5 text-[0.6875rem] font-bold text-night">
            데모용
          </span>
          <span className="shrink-0 text-[0.75rem] text-night-soft">다른 팀원으로 보기</span>
          <div className="-mr-2 flex flex-1 gap-1 overflow-x-auto pr-2 [scrollbar-width:none]">
            {room.members.map((member) => (
              <button
                key={member.id}
                type="button"
                onClick={() => handleSwitch(member.id)}
                disabled={isPending}
                aria-pressed={member.isMe}
                className={cx(
                  "h-8 shrink-0 rounded-full px-2.5 text-tiny font-semibold transition-colors",
                  member.isMe
                    ? "bg-night-ink text-night"
                    : "border border-night-line text-night-soft hover:border-night-soft hover:text-night-ink",
                )}
              >
                {member.name}
                {member.id === demo.visitorId && "·나"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <DemoButton onClick={handleApprove} isDisabled={!demo.canApproveOthers || isPending}>
            나머지 팀원 동의
          </DemoButton>
          <DemoButton onClick={handleSkip} isDisabled={!demo.canSkipWeek || isPending}>
            일주일 뒤로
          </DemoButton>
          {isPending && (
            <span className="text-night-soft">
              <Spinner size={16} />
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}

type DemoButtonProps = {
  onClick: () => void;
  isDisabled: boolean;
  children: string;
};

function DemoButton({ onClick, isDisabled, children }: DemoButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      className="h-9 flex-1 rounded-[0.7rem] border border-night-line bg-night-raised px-2 text-tiny font-semibold text-night-ink transition-[opacity,border-color] hover:border-night-soft disabled:opacity-35"
    >
      {children}
    </button>
  );
}
