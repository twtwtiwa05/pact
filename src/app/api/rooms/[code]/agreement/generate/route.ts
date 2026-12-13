import { DAILY_LIMIT_GLOBAL, MAX_AI_CALLS_PER_ROOM } from "@/lib/config";
import type { JobKind, Room } from "@/lib/types";
import { draftAgreement, recheckAgreement, reviseAgreement } from "@/lib/server/ai/calls";
import { requireMember } from "@/lib/server/auth";
import { AppError } from "@/lib/server/errors";
import { handle, limitPerDay, ok, originOf } from "@/lib/server/http";
import { describeError, log } from "@/lib/server/log";
import { notifyMembers } from "@/lib/server/mail";
import type { DraftContent } from "@/lib/server/room/mutations";
import { addDraft, failJob, lockJob, ownsJob, reserveAiCall, revisionRequests } from "@/lib/server/room/mutations";
import { isJobRunning, nextJobKind } from "@/lib/server/room/stage";
import { buildRoomView } from "@/lib/server/room/view";
import { changeRoom, updateRoom } from "@/lib/server/store";

/** 합의안 생성은 수십 초가 걸린다 */
export const maxDuration = 300;

type Context = { params: Promise<{ code: string }> };
type Ticket = { kind: JobKind; startedAt: string };

const GENERIC_FAILURE = "합의안을 만드는 중에 문제가 생겼어요. 다시 시도해 주세요.";
const BUDGET_FAILURE = "이 방에서 AI를 부를 수 있는 횟수를 모두 썼어요.";

function produce(room: Room, kind: JobKind): Promise<DraftContent> {
  if (kind === "agreement") return draftAgreement(room);
  if (kind === "recheck") return recheckAgreement(room);
  return reviseAgreement(room, revisionRequests(room));
}

/**
 * 작업을 잡는다. 지금 만들 것이 없거나 다른 요청이 이미 돌리고 있으면 null.
 * 잡을 때 AI 호출 횟수도 함께 센다.
 */
function acquire(current: Room): { room: Room; result: Ticket | null } {
  const kind = nextJobKind(current);
  if (!kind || isJobRunning(current)) return { room: current, result: null };
  if (current.aiCalls >= MAX_AI_CALLS_PER_ROOM) return { room: failJob(current, kind, BUDGET_FAILURE), result: null };
  const startedAt = new Date().toISOString();
  return { room: lockJob(reserveAiCall(current), kind, startedAt), result: { kind, startedAt } };
}

/**
 * 합의안 생성 / 수정 반영 / 재점검 합의안.
 * 전원이 이야기를 마쳤거나 수정 요청이 들어왔을 때 화면이 부른다. 여러 명이 동시에 불러도
 * 잠금(job)을 먼저 잡은 한 요청만 실제로 모델을 부르고, 나머지는 현재 상태만 돌려받는다.
 * 결과는 "내가 잡은 작업이 아직 그대로일 때만" 저장한다 — 늦게 끝난 요청이 새 초안을 덮어쓰지 못한다.
 */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const { member } = await requireMember(code);

    const { room: locked, result: ticket } = await updateRoom<Ticket | null>(code, acquire);
    if (!ticket) return ok(buildRoomView(locked, member.id));

    try {
      await limitPerDay("ai:all", DAILY_LIMIT_GLOBAL.ai, "지금은 이용이 많아요. 잠시 뒤에 다시 시도해 주세요.");
      // 합의안은 비싼 모델을 쓰므로 하루 횟수를 따로 한 번 더 센다
      await limitPerDay("ai:quality", DAILY_LIMIT_GLOBAL.aiQuality, "오늘은 합의안을 더 만들 수 없어요. 내일 다시 시도해 주세요.");
      const content = await produce(locked, ticket.kind);
      const { room: saved, result: didSave } = await updateRoom(code, (current) => {
        const isMine = ownsJob(current, ticket.startedAt) && nextJobKind(current) === ticket.kind;
        return isMine ? { room: addDraft(current, content), result: true } : { room: current, result: false };
      });
      if (didSave) {
        await notifyMembers(saved, ticket.kind === "revision" ? "revised" : "agreement", originOf(request));
      }
      return ok(buildRoomView(saved, member.id));
    } catch (error) {
      const message = error instanceof AppError ? error.message : GENERIC_FAILURE;
      if (!(error instanceof AppError)) log.error("job.failed", { kind: ticket.kind, error: describeError(error) });
      // 실패를 방에 적어 두면 모든 팀원의 화면에 "다시 시도하기"가 나온다. 내 작업일 때만 적는다
      const failed = await changeRoom(code, (current) =>
        ownsJob(current, ticket.startedAt) ? failJob(current, ticket.kind, message) : current,
      );
      return ok(buildRoomView(failed, member.id));
    }
  });
}
