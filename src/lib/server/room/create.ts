import { z } from "zod";
import {
  MAX_BRIEF_LENGTH,
  MAX_MEMBERS,
  MAX_NAME_LENGTH,
  MAX_ROOM_NAME_LENGTH,
  MAX_WORK_ITEMS,
  MIN_MEMBERS,
  MIN_WORK_ITEMS,
} from "@/lib/config";
import { diffDays, isValidYmd, toKstDate } from "@/lib/format";
import type { Member, Room, WorkItem } from "@/lib/types";
import { badInput } from "../errors";
import { newId, newRoomCode } from "../ids";

const MAX_DEADLINE_DAYS = 365;

export const CreateRoomSchema = z.object({
  name: z.string().trim().min(1, "과제명을 적어 주세요.").max(MAX_ROOM_NAME_LENGTH, "과제명이 너무 길어요."),
  deadline: z.string().refine(isValidYmd, "마감일을 골라 주세요."),
  brief: z.string().max(MAX_BRIEF_LENGTH, "안내문이 너무 길어요.").default(""),
  deliverables: z.array(z.string().trim().max(80)).max(8).default([]),
  workItems: z
    .array(
      z.object({
        title: z.string().trim().min(1, "작업 이름을 적어 주세요.").max(40, "작업 이름이 너무 길어요."),
        detail: z.string().trim().max(200).default(""),
        effort: z.enum(["S", "M", "L"]),
        dependsOn: z.array(z.number().int().min(0)).max(MAX_WORK_ITEMS).default([]),
      }),
    )
    .min(MIN_WORK_ITEMS, `작업은 ${MIN_WORK_ITEMS}개 이상 있어야 해요.`)
    .max(MAX_WORK_ITEMS, `작업은 ${MAX_WORK_ITEMS}개까지 둘 수 있어요.`),
  members: z
    .array(
      z.object({
        name: z.string().trim().min(2, "팀원 이름은 두 글자 이상으로 적어 주세요.").max(MAX_NAME_LENGTH, "이름이 너무 길어요."),
        email: z.union([z.literal(""), z.email("이메일 주소를 다시 확인해 주세요.")]).default(""),
      }),
    )
    .min(MIN_MEMBERS, `팀원은 ${MIN_MEMBERS}명 이상이어야 해요.`)
    .max(MAX_MEMBERS, `팀원은 ${MAX_MEMBERS}명까지 넣을 수 있어요.`),
});

export type CreateRoomData = z.infer<typeof CreateRoomSchema>;

export function newMember(name: string, email: string, isOwner: boolean): Member {
  return {
    id: newId("m"),
    name,
    email,
    isOwner,
    pinSalt: null,
    pinHash: null,
    sessionHashes: [],
    failedPins: 0,
    lockCount: 0,
    lockedUntil: null,
  };
}

/** 순번으로 받은 선후 관계를 작업 id 로 바꾼다. 자기보다 앞의 작업만 가리킬 수 있다 */
export function toWorkItems(items: CreateRoomData["workItems"]): WorkItem[] {
  const ids = items.map((_, index) => `w${index + 1}`);
  return items.map((item, index) => ({
    id: ids[index],
    title: item.title,
    detail: item.detail,
    effort: item.effort,
    dependsOn: [...new Set(item.dependsOn)].filter((target) => target < index).map((target) => ids[target]),
  }));
}

export function buildRoom(data: CreateRoomData): Room {
  const today = toKstDate(new Date());
  const daysLeft = diffDays(today, data.deadline);
  if (daysLeft < 1) throw badInput("마감일은 내일 이후로 골라 주세요.");
  if (daysLeft > MAX_DEADLINE_DAYS) throw badInput("마감일이 너무 멀어요. 1년 안으로 골라 주세요.");

  const names = data.members.map((member) => member.name);
  if (new Set(names).size !== names.length) {
    throw badInput("같은 이름이 두 번 있어요. 구분할 수 있게 적어 주세요. (예: 김민지, 이민지)");
  }

  const now = new Date().toISOString();
  return {
    code: newRoomCode(),
    version: 1,
    name: data.name,
    deadline: data.deadline,
    brief: data.brief,
    deliverables: data.deliverables.filter(Boolean),
    workItems: toWorkItems(data.workItems),
    status: "collecting",
    round: 1,
    members: data.members.map((member, index) => newMember(member.name, member.email, index === 0)),
    conversations: [],
    vents: [],
    agreements: [],
    approvals: [],
    tasks: [],
    messages: [],
    job: null,
    demo: null,
    aiCalls: 0,
    createdAt: now,
    updatedAt: now,
  };
}
