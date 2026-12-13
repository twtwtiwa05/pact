import { DAILY_LIMIT_GLOBAL, DAILY_LIMIT_PER_IP, MAX_BRIEF_LENGTH, MAX_PDF_BYTES, MAX_ROOM_NAME_LENGTH } from "@/lib/config";
import { isValidYmd, toKstDate } from "@/lib/format";
import { analyzeBrief } from "@/lib/server/ai/calls";
import { badInput } from "@/lib/server/errors";
import { clientIp, handle, limitPerDay, ok } from "@/lib/server/http";

export const maxDuration = 120;

const MIN_TEXT_LENGTH = 10;
const PDF_MAGIC = "%PDF-";
const HWP_PATTERN = /\.(hwp|hwpx)$/i;

async function readPdf(file: File): Promise<string> {
  if (HWP_PATTERN.test(file.name)) throw badInput("한글(hwp) 파일은 받지 못해요. PDF로 저장해서 올려 주세요.");
  if (file.size > MAX_PDF_BYTES) throw badInput("파일이 너무 커요. 4MB 이하의 PDF로 올려 주세요.");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, PDF_MAGIC.length).toString("latin1") !== PDF_MAGIC) {
    throw badInput("PDF 파일만 올릴 수 있어요. 다른 형식이라면 PDF로 저장해서 올려 주세요.");
  }
  return bytes.toString("base64");
}

/** 과제 안내문(글 또는 PDF)에서 산출물과 작업 목록을 뽑는다 */
export async function POST(request: Request): Promise<Response> {
  return handle(request, async () => {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw badInput("요청을 읽지 못했어요. 파일이 너무 크지 않은지 확인해 주세요.");
    }

    const name = String(form.get("name") ?? "").trim().slice(0, MAX_ROOM_NAME_LENGTH);
    const deadline = String(form.get("deadline") ?? "");
    const text = String(form.get("text") ?? "").trim();
    const file = form.get("file");
    const hasFile = file instanceof File && file.size > 0;

    if (!name) throw badInput("과제명을 먼저 적어 주세요.");
    if (!isValidYmd(deadline)) throw badInput("마감일을 먼저 골라 주세요.");
    if (!hasFile && text.length < MIN_TEXT_LENGTH) throw badInput("과제 안내문을 붙여넣거나 PDF를 올려 주세요.");
    if (text.length > MAX_BRIEF_LENGTH) throw badInput("안내문이 너무 길어요. 핵심 부분만 붙여넣어 주세요.");

    const pdfBase64 = hasFile ? await readPdf(file) : null;

    await limitPerDay(`analyze:${clientIp(request)}`, DAILY_LIMIT_PER_IP.analyze, "오늘은 안내문을 너무 많이 분석했어요. 내일 다시 시도해 주세요.");
    await limitPerDay("analyze:all", DAILY_LIMIT_GLOBAL.analyze, "지금은 이용이 많아요. 잠시 뒤에 다시 시도해 주세요.");

    const result = await analyzeBrief({
      name,
      deadline,
      today: toKstDate(new Date()),
      text: pdfBase64 ? null : text,
      pdfBase64,
    });
    return ok(result);
  });
}
