"use client";

import { MessageItem } from "@/components/news/MessageItem";
import { useRoom } from "@/components/room/RoomShell";
import { EmptyState, Heading, LinkButton, Screen } from "@/components/ui";

export default function NewsPage() {
  const { room, href } = useRoom();
  // 서버는 오래된 순으로 준다. 최신 소식이 위로 오게 뒤집는다
  const messages = [...room.messages].sort((a, b) => b.at.localeCompare(a.at));

  const footer =
    room.status === "active" ? (
      <LinkButton href={href("recheck")} variant="secondary">
        계획 다시 짜기
      </LinkButton>
    ) : room.status === "rechecking" ? (
      <LinkButton href={href("recheck")} variant="secondary">
        진행 상황 보기
      </LinkButton>
    ) : undefined;

  return (
    <Screen backHref={href()} eyebrow={room.name} footer={footer}>
      <Heading
        title="팀 소식"
        description="AI가 다듬은 문장만 올라와요. 누가 보냈는지는 표시하지 않아요"
      />

      {messages.length === 0 ? (
        <EmptyState
          title="아직 소식이 없어요"
          description="팀에 보낸 말과 알림이 여기에 올라와요"
        >
          <LinkButton href={href("vent")} variant="secondary">
            솔직한 마음 전하기
          </LinkButton>
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {messages.map((message) => (
            <MessageItem key={message.id} message={message} />
          ))}
        </ul>
      )}
    </Screen>
  );
}
