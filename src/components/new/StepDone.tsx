"use client";

import { inviteText } from "@/lib/share-text";
import { CheckIcon, CopyButton, LinkButton } from "@/components/ui";
import { useOrigin } from "@/components/home/useOrigin";

type Props = {
  code: string;
  name: string;
};

const NOTES = ["링크를 아는 사람만 들어올 수 있어요", "나도 팀원이에요. 들어가서 내 상황부터 말해 주세요."] as const;

/** 방 만들기 마지막: 링크가 곧 초대장이다 */
export function StepDone({ code, name }: Props) {
  const origin = useOrigin();
  const url = `${origin}/r/${code}`;

  return (
    <div className="flex flex-col gap-6">
      <span className="inline-flex size-14 items-center justify-center rounded-full bg-leaf text-paper animate-stamp" aria-hidden="true">
        <CheckIcon size={26} />
      </span>

      <div>
        <h1 className="text-title font-bold text-balance">방을 만들었어요</h1>
        <p className="mt-2.5 text-body text-ink-soft">단톡에 올리면 팀원이 각자 들어와요</p>
      </div>

      <div className="rounded-card bg-paper p-5 shadow-card">
        <p className="text-tiny font-semibold text-ink-faint">‘{name}’ 방 링크</p>
        <p className="mt-1.5 select-all break-all text-note font-medium">{url}</p>
        <div className="mt-3 -ml-3">
          <CopyButton text={url} label="링크만 복사하기" variant="quiet" isInline />
        </div>
      </div>

      <ul className="border-t border-line text-note text-ink-soft">
        {NOTES.map((note) => (
          <li key={note} className="border-b border-line py-3.5">
            {note}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 완료 화면 아래 버튼: 주 버튼은 단톡용 글 복사 하나, 방으로 가는 버튼은 그 아래 */
export function StepDoneActions({ code, name }: Props) {
  const origin = useOrigin();

  return (
    <>
      <CopyButton text={inviteText(origin, code, name)} label="단톡용 글 복사하기" variant="primary" />
      <LinkButton href={`/r/${code}`} variant="secondary">
        방으로 들어가기
      </LinkButton>
    </>
  );
}
