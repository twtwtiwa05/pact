/**
 * 방 만들기 화면이 들고 있는 임시 입력값과, 그 검증·변환 함수.
 * 작업의 선후 관계는 화면에서는 key 로 들고 있다가(삭제해도 어긋나지 않게) 보낼 때 순번으로 바꾼다.
 */
import {
  MAX_BRIEF_LENGTH,
  MAX_MEMBERS,
  MAX_NAME_LENGTH,
  MAX_PDF_BYTES,
  MAX_ROOM_NAME_LENGTH,
  MAX_WORK_ITEMS,
  MIN_MEMBERS,
  MIN_WORK_ITEMS,
} from "@/lib/config";
import { isValidYmd } from "@/lib/format";
import type { AnalysisResult, CreateRoomInput, Effort } from "@/lib/view-types";

export type DraftItem = {
  key: string;
  title: string;
  detail: string;
  effort: Effort;
  dependsOn: string[];
};

export type DraftMember = {
  key: string;
  name: string;
  email: string;
};

export type BriefDraft = {
  mode: "text" | "pdf";
  text: string;
  file: File | null;
};

let keyCounter = 0;

/** 목록 항목용 key. crypto.randomUUID 는 http 환경에서 없을 수 있어 쓰지 않는다 */
export function newKey(prefix: string): string {
  keyCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${keyCounter}`;
}

export function emptyMember(): DraftMember {
  return { key: newKey("member"), name: "", email: "" };
}

export function emptyItem(): DraftItem {
  return { key: newKey("item"), title: "", detail: "", effort: "M", dependsOn: [] };
}

/** 분석 결과(순번 기준 선후 관계)를 화면용 항목(key 기준)으로 바꾼다 */
export function toDraftItems(workItems: AnalysisResult["workItems"]): DraftItem[] {
  const keys = workItems.map(() => newKey("item"));
  return workItems.map((item, index) => ({
    key: keys[index],
    title: item.title,
    detail: item.detail,
    effort: item.effort,
    dependsOn: item.dependsOn.filter((order) => order !== index && order >= 0 && order < keys.length).map((order) => keys[order]),
  }));
}

/** 화면용 항목을 서버로 보낼 모양(순번 기준)으로 바꾼다. 지워진 작업을 가리키는 선후 관계는 버린다 */
export function toWorkItems(items: DraftItem[]): CreateRoomInput["workItems"] {
  const orderOf = new Map(items.map((item, index) => [item.key, index]));
  return items.map((item) => ({
    title: item.title.trim(),
    detail: item.detail.trim(),
    effort: item.effort,
    dependsOn: item.dependsOn.flatMap((key) => {
      const order = orderOf.get(key);
      return order === undefined ? [] : [order];
    }),
  }));
}

export function briefForRoom(brief: BriefDraft): string {
  if (brief.mode === "pdf" && brief.file) return `(PDF로 올린 안내문: ${brief.file.name})`;
  return brief.text.trim();
}

// ── 검증: 문제가 있으면 해요체 문장을, 없으면 null 을 돌려준다 ─────────────

export function validateBasics(name: string, deadline: string, today: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "과제 이름을 적어 주세요";
  if (trimmed.length > MAX_ROOM_NAME_LENGTH) return `과제 이름은 ${MAX_ROOM_NAME_LENGTH}자 안으로 적어 주세요`;
  if (!deadline || !isValidYmd(deadline)) return "최종 마감일을 골라 주세요";
  if (deadline < today) return "이미 지난 날짜예요. 오늘이나 그 뒤로 골라 주세요.";
  return null;
}

const HWP_PATTERN = /\.(hwp|hwpx)$/i;
const PDF_PATTERN = /\.pdf$/i;

/** 고른 파일을 받아도 되는지 확인한다 */
export function validateFile(file: File): string | null {
  if (HWP_PATTERN.test(file.name)) return "한글(hwp) 파일은 못 읽어요. PDF로 저장해서 올려 주세요.";
  if (!PDF_PATTERN.test(file.name) && file.type !== "application/pdf") return "PDF 파일만 올릴 수 있어요";
  if (file.size > MAX_PDF_BYTES) {
    const limitMb = Math.floor(MAX_PDF_BYTES / (1024 * 1024));
    return `파일이 ${limitMb}MB보다 커요. 글로 붙여 넣거나 더 작은 PDF를 올려 주세요.`;
  }
  return null;
}

const MIN_BRIEF_LENGTH = 20;

export function validateBrief(brief: BriefDraft): string | null {
  if (brief.mode === "pdf") {
    return brief.file ? null : "안내문 PDF를 올려 주세요";
  }
  const length = brief.text.trim().length;
  if (length === 0) return "안내문을 붙여 넣어 주세요";
  if (length < MIN_BRIEF_LENGTH) return "안내문이 너무 짧아요. 내야 하는 것과 조건이 보이게 더 붙여 넣어 주세요.";
  if (length > MAX_BRIEF_LENGTH) return `안내문이 너무 길어요. ${MAX_BRIEF_LENGTH.toLocaleString()}자 안으로 줄여 주세요.`;
  return null;
}

export function validateItems(items: DraftItem[]): string | null {
  if (items.length < MIN_WORK_ITEMS) return `할 일이 ${MIN_WORK_ITEMS}개는 있어야 나눌 수 있어요`;
  if (items.length > MAX_WORK_ITEMS) return `할 일은 ${MAX_WORK_ITEMS}개까지예요. 비슷한 것끼리 합쳐 주세요.`;
  if (items.some((item) => !item.title.trim())) return "이름이 빈 할 일이 있어요. 적거나 지워 주세요.";
  return null;
}

/** 서버(create.ts)와 같은 기준: 이름은 두 글자 이상 */
const MIN_NAME_LENGTH = 2;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateMembers(members: DraftMember[]): string | null {
  if (members.length < MIN_MEMBERS) return `팀원은 ${MIN_MEMBERS}명부터예요`;
  if (members.length > MAX_MEMBERS) return `팀원은 ${MAX_MEMBERS}명까지예요`;
  const names = members.map((member) => member.name.trim());
  if (names.some((name) => !name)) return "이름이 빈 칸이 있어요. 적거나 지워 주세요.";
  if (names.some((name) => name.length < MIN_NAME_LENGTH)) return `이름은 ${MIN_NAME_LENGTH}글자 이상으로 적어 주세요`;
  if (names.some((name) => name.length > MAX_NAME_LENGTH)) return `이름은 ${MAX_NAME_LENGTH}자 안으로 적어 주세요`;
  if (new Set(names).size !== names.length) return "같은 이름이 두 번 있어요. 구분되게 고쳐 주세요.";
  const badEmail = members.find((member) => member.email.trim() && !EMAIL_PATTERN.test(member.email.trim()));
  if (badEmail) return `${badEmail.name.trim()} 님의 이메일을 다시 확인해 주세요`;
  return null;
}
