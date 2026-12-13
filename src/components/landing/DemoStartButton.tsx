"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createDemo, errorMessage } from "@/lib/api-client";
import { Button, Notice } from "@/components/ui";

type Props = {
  variant?: "primary" | "secondary";
};

/** 예시 방을 새로 복제하고, 방문자를 네 번째 팀원으로 바로 들여보낸다 */
export function DemoStartButton({ variant = "secondary" }: Props) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { code } = await createDemo();
      router.push(`/r/${code}`);
      // 이동이 끝날 때까지 로딩을 유지한다
    } catch (caught) {
      setError(errorMessage(caught));
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      <Button variant={variant} isLoading={isLoading} onClick={handleClick}>
        {isLoading ? "예시 방을 만들고 있어요" : "데모 체험하기"}
      </Button>
      {error && (
        <Notice kind="error" actionLabel="다시 시도하기" onAction={handleClick}>
          {error}
        </Notice>
      )}
    </div>
  );
}
