import { LockIcon } from "@/components/ui";

type Props = {
  children?: string;
};

/** 대화 화면에 항상 떠 있는 한 줄: 이 대화는 나와 AI만 본다 */
export function PrivacyLine({ children = "나와 AI만 봐요" }: Props) {
  return (
    <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-leaf-wash py-1.5 pr-3.5 pl-2.5 text-tiny font-semibold text-leaf-deep">
      <LockIcon size={14} />
      {children}
    </p>
  );
}
