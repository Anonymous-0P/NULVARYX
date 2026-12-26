import { Workspace } from "@/components/workspace";
export default async function Page({
  params,
}: {
  params: Promise<{ lesson: string }>;
}) {
  const { lesson } = await params;
  return <Workspace id={lesson} key={lesson} />;
}
