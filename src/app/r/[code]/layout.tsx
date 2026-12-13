import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RoomShell } from "@/components/room/RoomShell";

export const metadata: Metadata = { title: "우리 팀 방" };

type RoomLayoutProps = {
  children: ReactNode;
  params: Promise<{ code: string }>;
};

export default async function RoomLayout({ children, params }: RoomLayoutProps) {
  const { code } = await params;
  return <RoomShell code={code}>{children}</RoomShell>;
}
